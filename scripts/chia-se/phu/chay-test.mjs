// `npm test` của bản sao: sinh lại các tệp do máy sinh, rồi chạy mọi bài kiểm `src/**/*.test.ts` song song. Thoát khác 0 nếu có bài đỏ.
import { spawnSync } from "node:child_process";
import { globSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");

// Bước 0: sinh lại sơ đồ trang và các tệp đi kèm trước khi chạy bài, để bài luôn chạy trên bản khớp mã.
let sinhLoi = null;
let sinhDoi = [];
try {
  const { ghiTatCa } = await import("./sinh-so-do-trang.mjs");
  sinhDoi = ghiTatCa();
  console.log(sinhDoi.length ? `▶ Bước 0 — đã sinh lại: ${sinhDoi.join(", ")}` : "▶ Bước 0 — tệp do máy sinh khớp mã");
} catch (e) {
  sinhLoi = e instanceof Error ? e.message : String(e);
  console.error(`✘ Bước 0 — bộ sinh lỗi: ${sinhLoi}`);
}

const tep = globSync("src/**/*.test.ts", { cwd: ROOT }).map((f) => f.split("\\").join("/")).sort();
console.log(`▶ Bước 1/2 — bộ kiểm (${tep.length} tệp, song song)`);
const r = spawnSync(process.execPath, ["--test", "--test-timeout=600000", ...tep], { cwd: ROOT, stdio: "inherit" });
const ma = r.status === null ? 1 : r.status;

console.log(`\n▶ Bước 2/2 — tổng kết: bộ kiểm thoát ${ma}`);
if (sinhLoi) {
  console.error(`✘ npm test ĐỎ vì bộ sinh lỗi (bước 0): ${sinhLoi}`);
  process.exit(1);
}
if (sinhDoi.length) {
  console.error(`✘ npm test ĐỎ: đã sinh lại ${sinhDoi.join(", ")} — tệp trong kho đang cũ so với mã. Lưu các tệp này rồi chạy lại.`);
  process.exit(1);
}
process.exit(ma);
