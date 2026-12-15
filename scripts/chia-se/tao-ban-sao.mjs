#!/usr/bin/env node
// `node scripts/chia-se/tao-ban-sao.mjs [--tu <commit>] [--ra <thư mục>] [--moi] [--thu]`
// Tạo «bản sao chia sẻ» (ADR-0269 Đ2′): MỘT lần lưu không kèm lịch sử, chỉ gồm tệp lọt danh sách trắng ở scripts/chia-se/luat-loc.mjs, cộng tệp riêng
// của bản sao (README, bộ chạy bài kiểm gọn, package.json đã bớt lệnh, .gitignore đã bớt dòng) và vài tệp được che chữ. Mã sản phẩm đi; bộ luật, quyết
// định, cách làm với AI, vận hành ở lại.
//
// Lệnh này KHÔNG đẩy đi đâu. Nó chỉ tạo một lần lưu trong kho ở máy, ghi vào dấu `refs/chia-se/ban-sao` (dấu này không bao giờ lên GitHub của kho gốc),
// rồi in lệnh để CHỦ DỰ ÁN tự đẩy sang kho bản sao (CLAUDE.md §8: AI không chạy git push).
//
//   --tu <commit>    bản chính lấy làm gốc; mặc định `origin/main` (bản đang có trên GitHub, không lấy việc chưa nhập).
//   --ra <thư mục>   xuất thêm cây tệp của bản sao ra một thư mục TRỐNG để chạy thử (npm ci, typecheck, npm test) trước khi đẩy.
//   --moi            bắt đầu chuỗi mới (không nối vào lần tạo trước). Mặc định: nối tiếp, để người dùng bản sao gộp bản mới như thường.
//   --thu            chạy thử: làm đủ mọi bước và mọi lớp chặn nhưng KHÔNG ghi dấu, không in lệnh đẩy. Dùng cùng `--ra` để kiểm trước.
//
// Dừng với mã 1, không tạo gì, nếu: một tệp «chốt» lọt vào bản sao; một tệp văn bản mô tả chưa rà đi theo; một tệp của bản sao chứa tên cấm (sau khi che);
// một lệnh nhập khẩu của bản sao trỏ tới tệp ở lại; có tệp mồ côi trong vùng phải có tên. Chạy thật (không `--thu`) còn đòi thư mục công cụ không có
// chỗ sửa dở, vì tệp riêng của bản sao đọc từ thư mục đó.
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  BAI_KIEM_GOC_DI,
  CHE,
  CHOT_PHAI_O_LAI,
  TEP_BIEN_DOI,
  TEP_PHU,
  VAN_BAN_DA_RA,
  che,
  demDauVet,
  duocChiaSe,
  duongDanToiTepOLai,
  laNhiPhan,
  laTaiLieu,
  maCsdlThat,
  nhapKhauThieu,
  tepMoCoi,
  timTenCam,
  wranglerConTroThat,
} from "./luat-loc.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const DAU = "refs/chia-se/ban-sao";
// Kho bản sao trên GitHub. Tên cũ `tourdaobooking-ban-sao`; chủ dự án đổi thành `Tdbooking` ngày 15/12/2026 (GitHub còn dẫn tên cũ về đây, nhưng lệnh
// gửi phải dùng đúng tên mới: nếu sau này có kho khác mang tên cũ thì lệnh gửi theo tên cũ sẽ tới nhầm kho).
const TEN_KHO_BAN_SAO = "Cong-ty-TNHH-Tour-Dao-Island-Tour/Tdbooking";
const KHO_BAN_SAO = `https://github.com/${TEN_KHO_BAN_SAO}.git`;
// Hai nhánh dài hạn của bản sao. Từ tối 14/12/2026 bản sao là bản chép MỘT CHIỀU từ bản chính: cả hai nhánh chỉ nhận các lần làm mới, luôn cùng một
// lần lưu; người dùng bản sao làm ở nhánh riêng và gửi yêu cầu nhập, không ai gộp ở bản sao (việc được nhận đi vào bản chính rồi về lại ở lần làm mới).
// Nhờ vậy mỗi thay đổi vào `main` của bản sao đúng một lần, và lệnh gửi dưới đây luôn tiến thẳng được.
const NHANH_GOC = "tu-ban-chinh"; // bản đối chiếu
const NHANH_CHINH = "main"; // nhánh mặc định: nơi tách nhánh việc và nhắm yêu cầu nhập
// Lần lưu của bản sao mang một danh tính trung tính, không mang tên và email của người chạy lệnh.
const DANH_TINH = { GIT_AUTHOR_NAME: "Bản chính Tour Đảo Booking", GIT_AUTHOR_EMAIL: "ban-chinh@tourdao.invalid", GIT_COMMITTER_NAME: "Bản chính Tour Đảo Booking", GIT_COMMITTER_EMAIL: "ban-chinh@tourdao.invalid" };

const git = (args, opts = {}) => execFileSync("git", ["-C", ROOT, ...args], { encoding: "utf8", maxBuffer: 1 << 30, ...opts });
const thamSo = (ten) => { const i = process.argv.indexOf(ten); return i > 0 ? process.argv[i + 1] : null; };
const loi = (m) => { console.error(`✘ ${m}`); process.exit(1); };

const tu = thamSo("--tu") ?? "origin/main";
const ra = thamSo("--ra");
const chuoiMoi = process.argv.includes("--moi");
const chayThu = process.argv.includes("--thu");

// 0. Kiểm đầu vào TRƯỚC khi tạo hay ghi bất cứ thứ gì.
if (ra && existsSync(ra) && readdirSync(ra).length) loi(`Thư mục «${ra}» không trống; chọn thư mục trống.`);
if (!chayThu && git(["status", "--porcelain", "--", "scripts/chia-se"]).trim()) loi("Thư mục scripts/chia-se đang có chỗ sửa chưa lưu; lưu hoặc bỏ đi rồi chạy lại (tệp riêng của bản sao đọc từ thư mục này).");
let goc;
try { goc = git(["rev-parse", "--verify", `${tu}^{commit}`]).trim(); } catch { loi(`Không tìm thấy lần lưu «${tu}».`); }

// 1. Chia tệp của bản chính thành «đi» và «ở lại».
const banGhi = git(["ls-tree", "-r", "-l", "-z", goc]).split("\0").filter(Boolean).map((d) => {
  const tab = d.indexOf("\t");
  const [mode, loai, sha, co] = d.slice(0, tab).split(/ +/);
  return { mode, loai, sha, co: Number(co) || 0, tep: d.slice(tab + 1) };
});
const laTepThuong = (b) => b.loai === "blob" && (b.mode === "100644" || b.mode === "100755");
const di = banGhi.filter((b) => duocChiaSe(b.tep));
const oLai = banGhi.filter((b) => !duocChiaSe(b.tep));
const tenDi = new Set(di.map((b) => b.tep));
const theoTen = new Map(banGhi.map((b) => [b.tep, b]));

const daDoc = new Map();
const docByte = (sha) => { if (!daDoc.has(sha)) daDoc.set(sha, execFileSync("git", ["-C", ROOT, "cat-file", "blob", sha], { maxBuffer: 1 << 30 })); return daDoc.get(sha); };
const docTep = (p) => che(p, docByte(theoTen.get(p).sha).toString("utf8")); // nội dung như sẽ nằm trong bản sao

// 2. Các lớp chặn trước khi tạo bất cứ thứ gì.
const la = di.filter((b) => !laTepThuong(b));
if (la.length) loi(`Bản sao chỉ nhận tệp thường; gặp liên kết hoặc kho con: ${la.map((b) => b.tep).join(", ")}`);

const chotLot = CHOT_PHAI_O_LAI.filter((p) => tenDi.has(p));
if (chotLot.length) loi(`Tệp chốt lọt vào bản sao: ${chotLot.join(", ")} — luật lọc hỏng, không tạo.`);

const vanBanLa = di.filter((b) => laTaiLieu(b.tep) && !VAN_BAN_DA_RA.includes(b.tep)).map((b) => b.tep);
if (vanBanLa.length) loi(`Tệp văn bản mô tả chưa rà mà đi vào bản sao: ${vanBanLa.join(", ")} — đọc rồi ghi tên vào VAN_BAN_DA_RA, hoặc cho ở lại.`);

for (const p of Object.keys(CHE)) if (tenDi.has(p) && docTep(p) === docByte(theoTen.get(p).sha).toString("utf8")) loi(`Mục che của ${p} không còn khớp chữ nào; sửa CHE ở luat-loc.mjs.`);

const tenCam = [];
for (const b of di) {
  for (const t of timTenCam(b.tep)) tenCam.push(`${b.tep} (tên tệp) «${t.ten}»`);
  if (laNhiPhan(docByte(b.sha))) continue;
  for (const t of timTenCam(docTep(b.tep))) tenCam.push(`${b.tep}:${t.dong} «${t.ten}» — ${t.trich}`);
}
if (tenCam.length) loi(`Tệp của bản sao chứa tên cấm (${tenCam.length} chỗ):\n  ${tenCam.slice(0, 30).join("\n  ")}\nSửa chữ ở bản chính, thêm mục che, hoặc cho tệp đó ở lại (scripts/chia-se/luat-loc.mjs).`);

const tatCaTen = banGhi.map((b) => b.tep);
const thieu = nhapKhauThieu(tatCaTen, docTep);
if (thieu.length) loi(`Bản sao sẽ gãy: ${thieu.length} lệnh nhập khẩu trỏ tới tệp ở lại:\n  ${thieu.slice(0, 30).map((t) => `${t.tu} → ${t.den}`).join("\n  ")}`);
const docOLai = duongDanToiTepOLai(tatCaTen, docTep);
if (docOLai.length) loi(`Mã được đi mang đường dẫn tới tệp ở lại (có thể đọc tệp đó lúc chạy), chưa có trong DUONG_DAN_DA_RA:\n  ${docOLai.slice(0, 30).map((t) => `${t.tu} → ${t.den}`).join("\n  ")}`);

// 3. Tệp riêng của bản sao. Tệp phủ thuộc về CÔNG CỤ: đọc từ thư mục của công cụ đang chạy, nên chép được cả những lần lưu của bản chính có trước
//    khi công cụ này vào bản chính. Tệp biến đổi và tệp che thì tính từ đúng lần lưu gốc.
const ghiBlob = (noiDung) => execFileSync("git", ["-C", ROOT, "hash-object", "-w", "--stdin"], { input: noiDung, encoding: "utf8" }).trim();
const rieng = [];
for (const [den, nguon] of Object.entries(TEP_PHU)) {
  if (!existsSync(join(ROOT, nguon))) loi(`Thiếu tệp phủ ${nguon}.`);
  rieng.push({ mode: "100644", loai: "blob", tep: den, noiDung: readFileSync(join(ROOT, nguon), "utf8"), kieu: "phủ" });
}
for (const [p, ham] of Object.entries(TEP_BIEN_DOI)) {
  if (!theoTen.has(p)) loi(`Lần lưu gốc thiếu ${p}.`);
  rieng.push({ mode: "100644", loai: "blob", tep: p, noiDung: ham(docByte(theoTen.get(p).sha).toString("utf8")), kieu: "đổi" });
}
for (const p of Object.keys(CHE)) if (tenDi.has(p)) rieng.push({ mode: theoTen.get(p).mode, loai: "blob", tep: p, noiDung: docTep(p), kieu: "che" });
for (const r of rieng) {
  for (const t of timTenCam(r.noiDung)) loi(`Tệp riêng ${r.tep} chứa tên cấm «${t.ten}» (dòng ${t.dong}).`);
  r.sha = ghiBlob(r.noiDung);
}
// Tệp cấu hình của bản sao không được còn trỏ vào bản chạy thật, và mã cơ sở dữ liệu thật không được nằm ở bất kỳ tệp nào của bản sao.
const wrGoc = docByte(theoTen.get("wrangler.jsonc").sha).toString("utf8");
const conTro = wranglerConTroThat(rieng.find((r) => r.tep === "wrangler.jsonc").noiDung);
if (conTro.length) loi(`wrangler.jsonc của bản sao còn trỏ vào bản chạy thật:\n  ${conTro.join("\n  ")}\nSửa wranglerBanSao ở luat-loc.mjs.`);
const maThat = maCsdlThat(wrGoc);
const conMa = [];
for (const b of di) {
  const r = rieng.find((x) => x.tep === b.tep);
  const nd = r ? r.noiDung : laNhiPhan(docByte(b.sha)) ? "" : docByte(b.sha).toString("utf8");
  if (maThat.some((m) => nd.includes(m))) conMa.push(b.tep);
}
if (conMa.length) loi(`Mã cơ sở dữ liệu của bản chạy thật còn nằm trong: ${conMa.join(", ")}`);
const pkgBanSao = rieng.find((r) => r.tep === "package.json").noiDung;
const moCoi = tepMoCoi(tatCaTen, docTep, Object.values(JSON.parse(pkgBanSao).scripts).join("\n"));
if (moCoi.length) loi(`Tệp mồ côi trong vùng phải có tên (được đi mà không tệp được đi nào nhắc tới):\n  ${moCoi.join("\n  ")}\nCho ở lại, hoặc ghi vào CONG_CU_TAY nếu là công cụ chạy tay.`);

// 4. Dựng cây tệp bằng một bảng chỉ mục tạm: không đụng thư mục làm việc, không đụng bảng chỉ mục thật.
const tam = mkdtempSync(join(tmpdir(), "ban-sao-"));
const moiTruong = { ...process.env, GIT_INDEX_FILE: join(tam, "index") };
const tenRieng = new Set(rieng.map((p) => p.tep));
const dong = [...di.filter((b) => !tenRieng.has(b.tep)), ...rieng].map((b) => `${b.mode} ${b.loai} ${b.sha}\t${b.tep}`).join("\0") + "\0";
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
const lanLuu = execFileSync("git", ["-C", ROOT, "commit-tree", cay, ...(truoc ? ["-p", truoc] : []), "-m", loiLuu], { encoding: "utf8", env: { ...process.env, ...DANH_TINH } }).trim();

// 6. Xuất ra thư mục để chạy thử (tuỳ chọn), rồi mới ghi dấu.
if (ra) {
  mkdirSync(ra, { recursive: true });
  const tar = execFileSync("git", ["-C", ROOT, "archive", "--format=tar", cay], { maxBuffer: 1 << 30 });
  const r = spawnSync("tar", ["-x", "-C", ra], { input: tar });
  if (r.status !== 0) loi(`Không xuất được ra «${ra}»: ${String(r.stderr).slice(0, 300)}`);
}
if (!chayThu) git(["update-ref", DAU, lanLuu]);

// 7. Tóm tắt và lệnh cho chủ dự án.
const demGoc = (ds) => { const m = new Map(); for (const b of ds) { const k = b.tep.includes("/") ? `${b.tep.split("/")[0]}/` : b.tep; m.set(k, (m.get(k) ?? 0) + 1); } return [...m].sort().map(([k, n]) => (n > 1 ? `${k} ${n}` : k)).join(", "); };
const co = (ds) => (ds.reduce((s, b) => s + b.co, 0) / 1048576).toFixed(1);
const gocChuaXep = oLai.filter((b) => /^src\/[^/]+\.test\.ts$/.test(b.tep) && !BAI_KIEM_GOC_DI.has(b.tep)).length;
console.log(`Bản chính ${goc.slice(0, 12)}: ${banGhi.length} tệp. Đi ${di.length} tệp (${co(di)} MB), ở lại ${oLai.length} tệp.`);
console.log(`  Đi:    ${demGoc(di)}`);
console.log(`  Ở lại: ${demGoc(oLai)}`);
console.log(`  Tệp riêng của bản sao: ${rieng.map((p) => `${p.tep} (${p.kieu})`).join(", ")}`);
console.log(`  Bài kiểm ở gốc src không có tên trong danh sách đi (ở lại): ${gocChuaXep}`);
// Dấu vết của cách làm trong ghi chú mã: không chặn (ADR-0269 Đ2′ điều 9), chỉ báo để người chạy xem tệp mới hay tệp vừa đổi trước khi đẩy.
const shaCuoi = new Map([...di.map((b) => [b.tep, b.sha]), ...rieng.map((r) => [r.tep, r.sha])]);
const noiDungCuoi = (p) => (tenRieng.has(p) ? rieng.find((r) => r.tep === p).noiDung : docByte(theoTen.get(p).sha).toString("utf8"));
const coDauVet = [...shaCuoi.keys()].filter((p) => tenRieng.has(p) || !laNhiPhan(docByte(theoTen.get(p).sha))).map((p) => [p, demDauVet(noiDungCuoi(p))]).filter(([, n]) => n > 0);
console.log(`  Dấu vết cách làm trong ghi chú mã (không chặn): ${coDauVet.reduce((s, [, n]) => s + n, 0)} dòng ở ${coDauVet.length} tệp.`);
if (truoc) {
  const cu = new Map(git(["ls-tree", "-r", "-z", truoc]).split("\0").filter(Boolean).map((d) => { const tab = d.indexOf("\t"); return [d.slice(tab + 1), d.slice(0, tab).split(/ +/)[2]]; }));
  const moi = coDauVet.filter(([p, n]) => n >= 3 && cu.get(p) !== shaCuoi.get(p)).sort((a, b) => b[1] - a[1]).slice(0, 12);
  if (moi.length) console.log(`  Tệp MỚI hoặc VỪA ĐỔI so với lần tạo trước có từ 3 dòng dấu vết, nên xem trước khi đẩy:\n    ${moi.map(([p, n]) => `${p} (${n} dòng)`).join("\n    ")}`);
}
console.log(`  Các lớp chặn đạt: không tệp chốt nào lọt, không tệp văn bản mô tả chưa rà, không tên cấm, không lệnh nhập khẩu trỏ tới tệp ở lại, không tệp mồ côi.`);
console.log(`Lần lưu của bản sao: ${lanLuu}${truoc ? ` (nối sau ${truoc.slice(0, 12)})` : " (lần đầu, không có lịch sử)"}${ra ? `\nĐã xuất ra: ${ra}` : ""}`);
if (chayThu) {
  console.log(`\nCHẠY THỬ: chưa ghi dấu, chưa có gì để đẩy. Bỏ --thu để tạo bản thật.`);
  process.exit(0);
}
console.log(`\nLệnh để CHỦ DỰ ÁN tự chạy (đứng trong thư mục của kho):`);
if (!truoc) console.log(`  gh repo create ${TEN_KHO_BAN_SAO} --private`);
console.log(`  git push ${KHO_BAN_SAO} ${lanLuu}:refs/heads/${NHANH_GOC} ${lanLuu}:refs/heads/${NHANH_CHINH}`);
console.log(`Lệnh gửi CÙNG một lần lưu vào cả hai nhánh. Nếu GitHub từ chối một nhánh («rejected», không tiến thẳng được) thì đã có người ghi vào nhánh đó`);
console.log(`của bản sao: KHÔNG thêm --force; xem lần lưu lạ là gì (ai ghi, ghi gì) rồi chủ dự án mới quyết cách đưa nhánh về đúng bản làm mới.`);
