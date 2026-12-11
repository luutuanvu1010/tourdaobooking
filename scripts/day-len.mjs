#!/usr/bin/env node
// `npm run day-len [-- <nhánh>]` — CHỦ DỰ ÁN tự gõ trong terminal (AI không được chạy: CLAUDE.md §8, hook guard-remote chặn).
// Gộp tiến thẳng <nhánh> vào main (nếu có), HỎI HẾT ngay đầu (lý do đổi luật / quy trình kiểm, tóm tắt, câu c/x/k — ADR-0215), đẩy đúng commit lên nhánh
// chờ kiểm `cho-kiem/<mã>`, chờ GitHub kiểm đủ bộ (ADR-0179), ghi bản ghi kết luận vào .git/tourdao-kiem/, rồi đẩy ĐÚNG mã đã kiểm lên main
// (`git push origin <mã>:refs/heads/main`, không theo tên `main` — sự cố 2026-11-21: hai lệnh nhập chồng nhau).
// Chọn `c`: lệnh tự chạy tới khi xong, giữ máy thức (caffeinate) và báo bằng thông báo macOS. Đặc tả: docs/superpowers/specs/2026-11-16-kiem-nhanh-a-b.md.
// Chọn `n` (ADR-0261, chỉ khi không có migration mới và không đổi luật / bộ máy kiểm): đẩy main NGAY, GitHub kiểm ở nền, bộ theo dõi nền báo kết quả.
// Logic: scripts/release-lib.mjs.
import { spawn } from "node:child_process";
import { openSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { dayLen } from "./release-lib.mjs";
import { ROOT, ask, isTTY, log, run } from "./release-shell.mjs";
import { giuThuc, thongBao } from "./thong-bao-may.mjs";

/**
 * ADR-0261 — khởi chạy bộ theo dõi nền TÁCH RỜI (sống tiếp khi lệnh này thoát, kể cả khi đóng cửa sổ Terminal): chờ lượt kiểm của bản vừa nhập ngay rồi báo.
 * Lời của nó ghi vào một tệp trong thư mục tạm. Lỗi khởi chạy chỉ in cảnh báo: bản đã ở bản chính, chủ tự chạy `npm run theo-doi-kiem` được.
 */
function theoDoiNen(sha, goc) {
  const tep = join(tmpdir(), `tourdao-theo-doi-${sha.slice(0, 8)}.log`);
  try {
    const ra = openSync(tep, "a");
    const p = spawn(process.execPath, [fileURLToPath(new URL("./theo-doi-kiem.mjs", import.meta.url)), sha, goc], { cwd: ROOT, stdio: ["ignore", ra, ra], detached: true });
    p.on("error", () => {});
    p.unref();
    log(`Bộ theo dõi lượt kiểm đang chạy ngầm (lời ghi ở ${tep}).`);
  } catch (e) {
    log(`Chưa khởi chạy được bộ theo dõi lượt kiểm (${e instanceof Error ? e.message : String(e)}). Tự chạy: npm run theo-doi-kiem -- ${sha} ${goc}`);
  }
}

const args = process.argv.slice(2).filter((a) => a !== "--");
if (args.length > 1) {
  log("Dùng: npm run day-len [-- <tên-nhánh>]");
  process.exit(1);
}
process.exitCode = await dayLen({ run, ask, isTTY, log, target: args[0], thongBao, giuThuc, theoDoiNen });
