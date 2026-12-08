// Bằng chứng cho ADR-0245 «Xong khi» mục 4, làm trên bản thử: sau khi áp tệp xoá, Nền tảng còn lập đơn, xác nhận, ghi thu, cấp vé, điều xe được không?
// Bật `wrangler dev` trên MỘT thư mục D1 local có sẵn (bản `chay-thu.mjs --giu` chép ra) rồi chạy lại các kịch bản e2e có tên. Cùng bộ biến như tests/e2e/run.mjs.
// Dùng: node docs/evidence/2026-12-08-xoa-don-thu-lan-hai/chay-lai-sau-xoa.mjs <thư mục D1 local> <kịch bản> [kịch bản…]
// Thư mục D1 bị GHI (kịch bản tạo dữ liệu mới): đưa một bản chép. Cần mạng (Turnstile thử). Thoát 0 = mọi kịch bản xanh.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createServer } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { TRO_LY_KHOA, TURNSTILE_TEST } from "../../../tests/e2e/lib.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const [persist, ...kichBan] = process.argv.slice(2);
if (!persist || kichBan.length === 0) { console.error("Dùng: chay-lai-sau-xoa.mjs <thư mục D1 local> <kịch bản>…"); process.exit(2); }
const freePort = () => new Promise((res, rej) => { const s = createServer(); s.unref(); s.on("error", rej); s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => res(port)); }); });
const [port, inspector, openaiPort] = [await freePort(), await freePort(), await freePort()];
const base = `http://127.0.0.1:${port}`;
const secret = randomBytes(48).toString("base64url"), mfaKey = randomBytes(32).toString("base64");
const bien = { SESSION_SECRET: secret, LAN_GUI_SECRET: randomBytes(48).toString("base64url"), TURNSTILE_SITE_KEY: TURNSTILE_TEST.siteKey, TURNSTILE_SECRET_KEY: TURNSTILE_TEST.secret,
  PASSKEY_RP_ID: "127.0.0.1", PASSKEY_ORIGIN: base, BANG_TIN_HAN_GIAY: "20", VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "", OPENAI_API_KEY: TRO_LY_KHOA, OPENAI_BASE_URL: `http://127.0.0.1:${openaiPort}`, MFA_ENCRYPTION_KEY: mfaKey };
const server = spawn("npx", ["wrangler", "dev", "--port", String(port), "--ip", "127.0.0.1", "--inspector-port", String(inspector), "--persist-to", persist, "--test-scheduled", ...Object.entries(bien).flatMap(([k, v]) => ["--var", `${k}:${v}`])],
  { cwd: ROOT, detached: true, stdio: ["ignore", "pipe", "pipe"], env: { ...process.env, CI: "1" } });
let log = "";
server.stdout.on("data", (d) => (log += d));
server.stderr.on("data", (d) => (log += d));
const tat = () => { try { process.kill(-server.pid, "SIGKILL"); } catch { /* đã tắt */ } };
process.on("SIGINT", () => { tat(); process.exit(130); });
process.on("SIGTERM", () => { tat(); process.exit(143); });
let do_ = 0;
try {
  for (const han = Date.now() + 90_000; ; ) {
    const r = await fetch(`${base}/api/auth/me`).catch(() => null);
    if (r?.status === 401) break;
    if (Date.now() > han || server.exitCode !== null) throw new Error(`wrangler dev không lên được:\n${log.slice(-2000)}`);
    await new Promise((res) => setTimeout(res, 500));
  }
  const env = { ...process.env, E2E_BASE_URL: base, E2E_PERSIST_TO: persist, E2E_OPENAI_PORT: String(openaiPort), E2E_MFA_KEY: mfaKey, E2E_SESSION_SECRET: secret };
  for (const ten of kichBan) {
    const batDau = Date.now();
    const kq = await new Promise((res) => {
      const con = spawn("node", [join(ROOT, "tests", "e2e", `${ten}.mjs`)], { cwd: ROOT, env, stdio: ["ignore", "pipe", "pipe"] });
      let out = "";
      con.stdout.on("data", (d) => (out += d));
      con.stderr.on("data", (d) => (out += d));
      con.on("close", (ma) => res({ ok: ma === 0, out }));
    });
    console.log(`${kq.ok ? "✔" : "✘"} ${ten} (${((Date.now() - batDau) / 1000).toFixed(1)}s)`);
    if (!kq.ok) { do_++; console.log(kq.out.split("\n").filter((l) => /✘|Error|FAIL|expected|assert/i.test(l)).slice(0, 12).join("\n")); }
  }
} finally {
  tat();
}
console.log(do_ ? `${do_}/${kichBan.length} kịch bản ĐỎ` : `${kichBan.length}/${kichBan.length} kịch bản xanh`);
process.exit(do_ ? 1 : 0);
