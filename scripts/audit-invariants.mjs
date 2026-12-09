// Kiểm toán bất biến dữ liệu N1 (đặc tả N1 §6) trên D1 — CHỈ ĐỌC (chỉ SELECT/PRAGMA), an toàn để chạy trên remote.
// Dùng: node scripts/audit-invariants.mjs --db local|remote [--persist-to <thư mục>] [--strict]
//   --strict: coi tài khoản chưa có hồ sơ (R-N1-1) và các kiểm mức 'warn-unless-strict' là VI PHẠM. Không có --strict, chúng chỉ là CẢNH BÁO (khoảng giữa hai lần phát hành N1).
//   Kiểm mức "warn" (R-DSP-2b) là cảnh báo VĨNH VIỄN: không bao giờ làm hỏng kiểm, kể cả --strict (một tình trạng nghiệp vụ hợp lệ, vd người phụ trách đã nghỉ).
// Danh sách kiểm (câu SQL, mức) nằm ở scripts/audit-checks.mjs — tệp thuần để `src/audit-invariants.test.ts` chạy đúng các câu đó trên SQLite thật.
// Mỗi kiểm = một câu SQL trả SỐ dòng vi phạm (0 = đạt), hoặc dòng thô cho hàm đếm `dem` (sổ đại lý đợt 2). Thoát mã 1 nếu có vi phạm.
// Chia CHECKS thành vài lượt gọi wrangler theo độ dài thật của lệnh (scripts/audit-luot.mjs — trần 131.072 byte một đối số của Linux); một lượt hỏng ⇒ thoát 2.
// Thoát mã 2 = không chạy được (D1 chưa áp đủ migration — vd chưa có bảng dsp_* của 0014 —, mất mạng, sai --db): KHÔNG có nghĩa là dữ liệu sạch.
import { execFileSync } from "node:child_process";
import { cauLenh, chiaLuot } from "./audit-luot.mjs";
// Nạp ĐỘNG (không `import` tĩnh): audit-checks.mjs nạp hàm thuần của máy chủ (src/**/*.ts — sổ đại lý đợt 2); nạp hỏng thì node thoát mã 1 = «vi phạm» sai nghĩa.
// Bắt lỗi ⇒ thoát 2 (không chạy được), đúng quy ước của script.
let CHECKS, GHI_CHU, demViPham;
try {
  ({ CHECKS, GHI_CHU, demViPham } = await import("./audit-checks.mjs"));
} catch (e) {
  console.error(`Không nạp được danh sách kiểm (scripts/audit-checks.mjs): ${String(e?.message ?? e).slice(0, 600)}`);
  process.exit(2);
}

const args = process.argv.slice(2);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const db = opt("--db");
const persist = opt("--persist-to");
const strict = args.includes("--strict");
if (!["local", "remote"].includes(db)) {
  console.error("Dùng: node scripts/audit-invariants.mjs --db local|remote [--persist-to thư-mục] [--strict]");
  process.exit(1);
}

const DEFAULT_NOTE = "cảnh báo: khoảng giữa hai lần phát hành N1; dùng --strict sau lần phát hành 2";

const tienTo = ["d1", "execute", "tourdao-sales-db", `--${db}`, "--json", ...(persist ? ["--persist-to", persist] : [])];
const sqls = CHECKS.map(({ sql }) => sql);
let results = [];
try {
  for (const ds of chiaLuot(sqls, tienTo)) {
    const phan = JSON.parse(execFileSync("npx", ["wrangler", ...tienTo, "--command", ds.map((i) => cauLenh(sqls[i])).join(" ")], { encoding: "utf8", env: { ...process.env, CI: "1" }, stdio: ["ignore", "pipe", "pipe"] }));
    if (!Array.isArray(phan) || phan.length !== ds.length) {
      console.error(`Kết quả một lượt không khớp số câu (${phan?.length} ≠ ${ds.length}).`);
      process.exit(2);
    }
    results.push(...phan);
  }
} catch (e) {
  // stderr rỗng ("") thì lùi về e.message — lần nhập 3.88 đỏ với thông báo trống vì `??` không lùi khi chuỗi rỗng.
  const loi = String(e?.stderr ?? "").trim() || String(e?.message ?? e);
  console.error(`Không chạy được truy vấn trên D1 (${db}): ${loi.slice(0, 600)}`);
  process.exit(2);
}
if (!Array.isArray(results) || results.length !== CHECKS.length) {
  console.error(`Kết quả không khớp số kiểm (${results?.length} ≠ ${CHECKS.length}).`);
  process.exit(2);
}

let failed = 0;
let warned = 0;
CHECKS.forEach(({ code, what, level, note }, i) => {
  const n = demViPham(CHECKS[i], results[i].results ?? []); // MỘT hàm đếm với bài kiểm (kiểm có `dem` đếm bằng hàm thuần của máy chủ — sổ đại lý đợt 2)
  const bad = n > 0;
  const isFail = bad && (level === "fail" || (strict && level === "warn-unless-strict"));
  if (isFail) failed++;
  else if (bad) warned++;
  const text = note ?? (level === "warn" ? "cảnh báo, không làm hỏng kiểm: cần người rà soát" : DEFAULT_NOTE);
  console.log(`${isFail ? "✗" : bad ? "⚠" : "✓"} ${code.padEnd(8)} ${what}${bad ? ` — ${n} vi phạm${isFail ? "" : ` (${text})`}` : ""}`);
});
for (const { code, text } of GHI_CHU) console.log(`· ${code.padEnd(8)} ${text}`);
console.log(`\n${failed ? `${failed} bất biến BỊ VI PHẠM` : "Mọi bất biến đạt"}${warned ? `, ${warned} cảnh báo` : ""} (D1 ${db}${strict ? ", --strict" : ""}).`);
process.exit(failed ? 1 : 0);
