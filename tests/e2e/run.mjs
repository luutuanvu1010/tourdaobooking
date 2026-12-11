// Chạy toàn bộ e2e trên D1 local TẠM (không đụng .wrangler/state của máy) với wrangler dev riêng — mỗi NHÓM một D1 + một wrangler dev (xem "Chạy song song theo NHÓM" dưới).
// Dùng: npm run test:e2e                 — mọi kịch bản
//       npm run test:e2e -- orders catalog — chỉ các kịch bản chỉ định
// Cần mạng: admin.mjs và catalog.mjs đọc Google Sheet thật (quyết định của chủ dự án 2026-09-19).
import { execFile, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { cpSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { availableParallelism, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { insertStaffSql } from "../../scripts/staff-lib.mjs";
import { apMigrationNhanh } from "../../scripts/d1-tam.mjs";
import { ACCOUNTS, TRO_LY_DAU, TRO_LY_KHOA, TURNSTILE_TEST, cauNgungTaiKhoanKieuCu } from "./lib.mjs";
import { CAU_GIEO_CAP_NGUOI_MUA_MOI } from "../audit/gieo-cap-mua-moi.mjs";
import { GHI_NHIEU_LAN } from "../../src/shared/lan-gui-no.ts";

const execFileAsync = promisify(execFile);
const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, "..", "..");
// Danh sách kịch bản `ALL`, thứ tự ràng buộc giữa các kịch bản và bảng giờ chia nhóm: tests/e2e/danh-sach.mjs (một nguồn với bảng chia phần của GitHub).
import { ALL, chiaNhom, laLoiTrungCong, SO_LAN_BAT_TOI_DA } from "./danh-sach.mjs";
import { phanCuaMay, phanE2e } from "../../scripts/kiem-phan.mjs";

// `--phan <k>` (ADR-0179 Đ1.2): chạy ĐÚNG phần k của bảng chia (scripts/kiem-phan.mjs) trên MỘT D1 tạm + MỘT wrangler dev, và VẪN chạy
// `audit-invariants --strict` cuối phần như chạy đủ bộ (chạy lẻ theo tên thì không). `--ket-qua <tệp>`: ghi báo cáo máy đọc (giây thật từng kịch bản, kết quả
// audit) cho bước gom của GitHub. Không có hai cờ này thì y như cũ.
const argv = process.argv.slice(2);
const layCo = (ten) => {
  const i = argv.indexOf(ten);
  if (i === -1) return undefined;
  const v = argv[i + 1];
  if (v === undefined || v.startsWith("--")) throw new Error(`Thiếu giá trị sau ${ten}`);
  argv.splice(i, 2);
  return v;
};
const phanCo = layCo("--phan");
const tepKetQua = layCo("--ket-qua");
// `--may r --ket-qua-thu-muc <thư mục>` (rút lượt kiểm 25/11/2026): máy GitHub thứ r chạy CÁC PHẦN của nó (phanCuaMay ở scripts/kiem-phan.mjs) CÙNG LÚC — mỗi
// phần vẫn là một nhóm riêng: một D1 tạm + một wrangler dev + audit-invariants --strict cuối phần + các bước kiểm log của riêng máy chủ đó (ADR-0179 Đ1.2), báo cáo
// riêng từng phần `<thư mục>/e2e-<k>.json` như chạy `--phan k`. Máy chủ bật LẦN LƯỢT (đua ghi public/js — xem batMayChu).
const mayCo = layCo("--may");
const thuMucKetQua = layCo("--ket-qua-thu-muc");
if (mayCo !== undefined && (phanCo !== undefined || argv.length || !thuMucKetQua)) throw new Error("--may cần --ket-qua-thu-muc và không đi cùng --phan / tên kịch bản.");
const cacPhan = mayCo !== undefined ? phanCuaMay(Number(mayCo)) : null;
const phan = phanCo === undefined ? null : Number(phanCo);
if (phanCo !== undefined && argv.length) throw new Error("--phan không đi cùng tên kịch bản (phần đã xác định danh sách).");
const picked = argv;
const scripts = cacPhan ? cacPhan.flatMap((k) => phanE2e(k)) : phan !== null ? phanE2e(phan) : picked.length ? picked : ALL;
for (const s of scripts) if (!ALL.includes(s)) throw new Error(`Không có kịch bản "${s}" (có: ${ALL.join(", ")})`);
/** Chạy đủ bộ hoặc một PHẦN của bảng chia ⇒ có audit-invariants cuối (chạy lẻ theo tên có thể để dữ liệu dở nên không). */
const coAudit = cacPhan !== null || phan !== null || !picked.length;

// ── Chạy song song theo NHÓM (chủ dự án chọn 30/9, phương án A: "nhanh gần gấp đôi, không bỏ bớt bài kiểm nào") ──
// Mỗi nhóm có D1 tạm + `wrangler dev` + cổng + máy OpenAI giả RIÊNG — không chia sẻ trạng thái nào giữa các nhóm (chế độ bảo trì, tài khoản dùng chung,
// chính sách điều phối, công ty chủ… của nhóm này không bao giờ lọt sang nhóm kia). Trong MỘT nhóm, kịch bản chạy LẦN LƯỢT theo đúng thứ tự của `ALL`
// ở trên: mỗi nhóm là một DÃY CON của `ALL`, nên mọi ràng buộc thứ tự đã ghi (feedback trước maintenance, passkey cuối…) vẫn đúng trong từng nhóm —
// bỏ bớt kịch bản đứng trước chỉ làm D1 "sạch hơn", giống chạy lẻ `npm run test:e2e -- <tên>` (vốn phải chạy được trên D1 mới).
// `E2E_SONG_SONG=<số nhóm>`; `E2E_SONG_SONG=1` = chạy tuần tự như cũ trên MỘT máy chủ (đầu ra kịch bản in thẳng, để dò lỗi). Mặc định theo số CPU.
const cpu = availableParallelism();
const MAC_DINH = Math.max(1, Math.min(3, Math.floor(cpu / 3)));
// Một PHẦN (--phan) = đúng một D1 tạm + một wrangler dev (ADR-0179 Đ1.2): ép một nhóm.
const songSong = cacPhan ? String(cacPhan.length) : phan !== null ? "1" : (process.env.E2E_SONG_SONG ?? String(MAC_DINH));
if (!/^[1-9]\d*$/.test(songSong)) throw new Error(`E2E_SONG_SONG phải là số nguyên ≥ 1 (đang là "${songSong}")`);
const soNhom = cacPhan ? cacPhan.length : Math.min(Number(songSong), scripts.length);


// Chạy theo máy: nhóm k = ĐÚNG phần cacPhan[k] của bảng chia (không chia lại).
const nhomList = cacPhan ? cacPhan.map((k) => phanE2e(k)) : chiaNhom(scripts, soNhom);
const nhan = (k) => (cacPhan ? ` · phần ${cacPhan[k]}` : soNhom > 1 ? ` · nhóm ${k + 1}` : "");

const freePort = () =>
  new Promise((resolve, reject) => {
    const srv = createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });

const wranglerEnv = { ...process.env, CI: "1" };
const wrangler = (args) => execFileAsync("npx", ["wrangler", ...args], { cwd: ROOT, encoding: "utf8", env: wranglerEnv, maxBuffer: 64 * 1024 * 1024 });

/** Chạy một tiến trình con. `stream` = in thẳng (chế độ một nhóm, như cũ); ngược lại gom đầu ra (stdout + stderr) để in LIỀN MỘT KHỐI khi xong. */
function chay(cmd, args, { env, stream }) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { cwd: ROOT, env, stdio: stream ? "inherit" : ["ignore", "pipe", "pipe"] });
    let out = "";
    if (!stream) {
      child.stdout.on("data", (d) => (out += d));
      child.stderr.on("data", (d) => (out += d));
    }
    child.on("error", (e) => resolve({ ok: false, out: out + String(e) }));
    child.on("close", (code) => resolve({ ok: code === 0, out }));
  });
}

// Dựng D1 tạm cho nhóm đầu: áp migration + nạp tài khoản test (các nhóm sau chép bản này — xem chỗ gọi).
async function dungD1(may) {
  may.persist = mkdtempSync(join(tmpdir(), "tourdao-e2e-"));
  // Gộp migration thành vài khối, mỗi khối một lệnh `d1 execute` (scripts/d1-tam.mjs) thay `migrations apply` (~66 giây trên máy GitHub). Tương đương được
  // bài src/d1-tam.test.ts kiểm trong mỗi lượt kiểm (dựng cả hai cách, so schema + dữ liệu).
  await apMigrationNhanh(ROOT, may.persist, wrangler);
  const seed = join(may.persist, "seed.sql");
  // ADR-0250: cấp cho người mua mới (đơn thử mặc định có bên đặt «Khách lẻ» — tests/e2e/lib.mjs `orderInput`).
  writeFileSync(seed, [...(await Promise.all(Object.values(ACCOUNTS).map((a) => insertStaffSql({ name: a.name, phone: a.phone, pin: a.pin, permissions: a.permissions })))), CAU_GIEO_CAP_NGUOI_MUA_MOI].join("\n"));
  await wrangler(["d1", "execute", "tourdao-sales-db", "--local", "--persist-to", may.persist, "--file", seed]);
  console.log(`D1 tạm${nhan(may.k)}: ${may.persist}`);
}

// Bật `wrangler dev` cho một nhóm và chờ sẵn sàng. Các máy chủ bật LẦN LƯỢT (máy sau chỉ bật khi máy trước đã sẵn sàng) và TRƯỚC khi kịch bản nào chạy:
// mỗi lần bật, wrangler tự chạy `npm run build:web` ghi đè public/js + public/sw.js — hai lần build chồng nhau, hay một lần build giữa lúc `pwa.mjs` đang
// đọc sw.js, là đua ghi tệp.
async function batMayChu(may) {
  for (let lan = 1; ; lan++) {
    try {
      return await batMotLan(may);
    } catch (e) {
      if (lan >= SO_LAN_BAT_TOI_DA || !laLoiTrungCong(may.log)) throw e;
      console.log(`wrangler dev${nhan(may.k)}: trùng cổng (lần ${lan}/${SO_LAN_BAT_TOI_DA}) — tắt, chọn cổng mới, bật lại`);
      try {
        if (may.server?.pid) process.kill(-may.server.pid, "SIGKILL");
      } catch {
        /* đã tắt */
      }
      may.server?.stdout?.destroy();
      may.server?.stderr?.destroy();
    }
  }
}

async function batMotLan(may) {
  const [port, inspector, openaiPort] = [await freePort(), await freePort(), await freePort()];
  const base = `http://127.0.0.1:${port}`;
  const secret = randomBytes(48).toString("base64url"); // phiên chỉ sống trong lần chạy này
  may.sessionSecret = secret; // đăng ký đối tác (tests/e2e/dang-ky.mjs): gieo mã email băm có khoá như route xin mã — không có đường lộ mã nào trong mã sản phẩm
  // Bảo mật hai lớp (ADR-0074): khoá AES-GCM GIẢ riêng cho lần chạy (base64 của 32 byte) — kịch bản hai-lop.mjs đọc lại qua E2E_MFA_KEY để gieo yếu tố TOTP.
  may.mfaKey = randomBytes(32).toString("base64");
  const server = spawn(
    "npx",
    [
      "wrangler", "dev", "--port", String(port), "--ip", "127.0.0.1", "--inspector-port", String(inspector), "--persist-to", may.persist, "--test-scheduled",
      "--var", `SESSION_SECRET:${secret}`,
      // Lớp chống ghi trùng (ADR-0094 đ4): khoá HMAC giả riêng cho lần chạy — thiếu thì mọi API trả 500.
      "--var", `LAN_GUI_SECRET:${randomBytes(48).toString("base64url")}`,
      // Bật Turnstile bằng khoá THỬ của Cloudflare (luôn đạt) — lib.mjs login() gửi token thử; đặt tường minh để không phụ thuộc .dev.vars của máy.
      "--var", `TURNSTILE_SITE_KEY:${TURNSTILE_TEST.siteKey}`,
      "--var", `TURNSTILE_SECRET_KEY:${TURNSTILE_TEST.secret}`,
      // Bật Face ID (passkey, ADR-0016) cho server e2e — riêng cho lần chạy này, không lệ thuộc `vars` production của wrangler.jsonc.
      "--var", "PASSKEY_RP_ID:127.0.0.1",
      "--var", `PASSKEY_ORIGIN:${base}`,
      // Bảng tin (ADR-0022, KN-1): rút ngắn hạn sống kết nối cho e2e (mặc định production 900 giây) — đủ dài cho mỗi ca (kết nối mới mỗi ca)
      // mà ca "hạn sống" (Task 7 ca 8) chỉ cần chờ ~23 giây; đừng nới mốc "< 2 giây" (KN-2) nếu tăng số này.
      "--var", "BANG_TIN_HAN_GIAY:20",
      // Web Push (ADR-0036): ép khoá VAPID RỖNG — e2e không phụ thuộc .dev.vars của máy và KHÔNG BAO GIỜ gõ cửa dịch vụ đẩy thật bằng địa chỉ giả.
      "--var", "VAPID_PUBLIC_KEY:",
      "--var", "VAPID_PRIVATE_KEY:",
      // Trợ lý Hỗ trợ (ADR-0066): khoá GIẢ + địa chỉ máy OpenAI GIẢ do tests/e2e/tro-ly.mjs dựng — e2e KHÔNG BAO GIỜ gọi OpenAI thật, không lệ thuộc .dev.vars.
      "--var", `OPENAI_API_KEY:${TRO_LY_KHOA}`,
      "--var", `OPENAI_BASE_URL:http://127.0.0.1:${openaiPort}`,
      "--var", `MFA_ENCRYPTION_KEY:${may.mfaKey}`,
    ],
    { cwd: ROOT, detached: true, stdio: ["ignore", "pipe", "pipe"], env: wranglerEnv },
  );
  Object.assign(may, { server, base, openaiPort, log: "" });
  server.stdout.on("data", (d) => (may.log += d));
  server.stderr.on("data", (d) => (may.log += d));

  // Sẵn sàng khi /api/auth/me trả 401 (chưa đăng nhập).
  const deadline = Date.now() + 90_000;
  for (;;) {
    const r = await fetch(`${base}/api/auth/me`).catch(() => null);
    if (r?.status === 401) break;
    if (Date.now() > deadline || server.exitCode !== null || laLoiTrungCong(may.log)) throw new Error(`wrangler dev${nhan(may.k)} không lên được:\n${may.log.slice(-3000)}`);
    await new Promise((res) => setTimeout(res, 500));
  }
  console.log(`wrangler dev${nhan(may.k)}: ${base}`);
}

/** ADR-0185 kế hoạch K12: ngưng ĐÚNG các tài khoản kiểu cũ bộ thử đã dựng trên D1 tạm này (câu ở `cauNgungTaiKhoanKieuCu` của lib.mjs). Trả số tài khoản đã ngưng. */
async function ngungTaiKhoanKieuCu(persist) {
  const n = cauNgungTaiKhoanKieuCu(persist);
  if (!n) return 0;
  await wrangler(["d1", "execute", "tourdao-sales-db", "--local", "--persist-to", persist, "--command", n.cau]);
  return n.so;
}

// Chạy các kịch bản của MỘT nhóm, lần lượt, rồi các bước kiểm cuối trên chính máy chủ / D1 của nhóm đó.
async function chayNhom(may) {
  const { k } = may;
  const stream = soNhom === 1;
  const env = { ...process.env, E2E_BASE_URL: may.base, E2E_PERSIST_TO: may.persist, E2E_OPENAI_PORT: String(may.openaiPort), E2E_MFA_KEY: may.mfaKey, E2E_SESSION_SECRET: may.sessionSecret };
  // Đợt D Task 6 (F-4b): MỘT kịch bản đỏ không được che khuất các kịch bản PHÍA SAU nó — ghi từng bộ vào `ketQua` để in đủ tên trước khi thoát.
  for (const name of may.ten) {
    const started = Date.now();
    console.log(`▶ ${name}${nhan(k)}`);
    const r = await chay("node", [join(HERE, `${name}.mjs`)], { env, stream });
    const giay = ((Date.now() - started) / 1000).toFixed(1);
    // Chế độ nhiều nhóm: in đầu ra của kịch bản LIỀN MỘT KHỐI (không xen với nhóm khác), rồi dòng "✔/✘ <tên>" mà scripts/release-lib.mjs đọc.
    if (!stream && r.out) process.stdout.write(`── đầu ra ${name}${nhan(k)} ──\n${r.out}${r.out.endsWith("\n") ? "" : "\n"}`);
    console.log(`${r.ok ? "✔" : "✘"} ${name} (${giay}s)${nhan(k)}\n`);
    may.ketQua.push({ name, ok: r.ok, giay: Number(giay) });
    // Phòng một kịch bản hạ luôn `wrangler dev` của nhóm: MỌI kịch bản còn lại của nhóm chắc chắn đỏ vì không kết nối được — dừng nhóm đó và ghi rõ
    // "chưa chạy", đừng để chúng biến thành N dòng "✘" trông như N lỗi độc lập. Các nhóm khác (máy chủ riêng) vẫn chạy tiếp.
    if (may.server.exitCode !== null) {
      console.log(`⚠ wrangler dev${nhan(k)} đã thoát (mã ${may.server.exitCode}) — dừng nhóm này, không chạy tiếp các kịch bản còn lại của nhóm.\n`);
      for (const skipped of may.ten.slice(may.ten.indexOf(name) + 1)) may.ketQua.push({ name: skipped, ok: null });
      may.chet = true;
      return;
    }
  }
  // Sau mọi kịch bản: bất biến dữ liệu N1 phải còn nguyên trên D1 tạm CỦA NHÓM (chỉ khi chạy đủ bộ — chạy lẻ có thể để dữ liệu dở).
  // ADR-0185 (K12): trước đó ngưng các tài khoản kiểu cũ bộ thử tự dựng — R-LC-1c (mức fail) đếm đúng chúng; tài khoản Nền tảng tự sinh sai vẫn bị bắt.
  if (coAudit) console.log(`▶ ngưng ${await ngungTaiKhoanKieuCu(may.persist)} tài khoản kiểu cũ do bộ thử dựng${nhan(k)}`);
  if (coAudit) {
    console.log(`▶ audit-invariants${nhan(k)}`);
    const r = await chay("node", [join(ROOT, "scripts", "audit-invariants.mjs"), "--db", "local", "--persist-to", may.persist, "--strict"], { env: process.env, stream });
    if (!stream) process.stdout.write(`── đầu ra audit-invariants${nhan(k)} ──\n${r.out}`);
    console.log(`${r.ok ? "✔" : "✘"} audit-invariants${nhan(k)}\n`);
    may.audit = r.ok;
  }
  // Trợ lý Hỗ trợ (ADR-0066 điều 7): nội dung câu hỏi (mang dấu TRO_LY_DAU của tro-ly.mjs) KHÔNG BAO GIỜ được xuất hiện trong log máy chủ.
  // Đo 30/9: `wrangler dev` (CI=1) KHÔNG in console của Worker ra stdout — soi `log` không bao giờ đỏ (đột biến console.log(câu hỏi) vẫn xanh). Console của
  // Worker nằm ở bảng `logs` của Local Explorer (`/cdn-cgi/local/explorer/api/local/observability/query`, chỉ đọc) — hỏi ở đó; bảng rỗng / không hỏi được = ĐỎ
  // (không để bài kiểm rỗng thành "sạch"). Chỉ trên máy chủ của nhóm có chạy kịch bản tro-ly.
  // LỚP CHỐNG GHI TRÙNG (ADR-0094, kế hoạch L10, L12) — đọc log Worker ở Local Explorer (cùng nguồn với bài trợ lý dưới):
  //  - H5: lệnh ghi > 1 lần (`lan_gui_ghi_nhieu_lan`) chỉ được ở route có tên trong danh sách nợ GHI_NHIEU_LAN (src/shared/lan-gui-no.ts);
  //  - `lan_gui_loi_la` (lỗi chạm bảng vé mà không khớp mẫu "đụng vé") phải = 0; `lan_gui_dung_ve` đếm để thấy mẫu chữ lỗi D1 khớp thật (N2);
  //  - `thieu_ma_lan_gui` (lệnh không vé — giai đoạn 1 cho qua) đếm theo route để rà trước bản siết.
  try {
    const hoi = async (sqlText) => {
      const r = await fetch(`${may.base}/cdn-cgi/local/explorer/api/local/observability/query`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sql: sqlText }) });
      return (await r.json()).result.rows;
    };
    const duongCua = (rows) => rows.map((r) => /duong\\*"\s*:\s*\\*"([^"\\]+)/.exec(String(r[0]))?.[1] ?? "?");
    may.ghiNhieuLan = new Set(duongCua(await hoi("SELECT message FROM logs WHERE message LIKE '%lan_gui_ghi_nhieu_lan%'")));
    const thieu = duongCua(await hoi("SELECT message FROM logs WHERE message LIKE '%thieu_ma_lan_gui%'"));
    may.loiLa = (await hoi("SELECT count(*) FROM logs WHERE message LIKE '%lan_gui_loi_la%'"))[0][0];
    const dungVe = (await hoi("SELECT count(*) FROM logs WHERE message LIKE '%lan_gui_dung_ve%'"))[0][0];
    const demThieu = [...thieu.reduce((m, d) => m.set(d, (m.get(d) ?? 0) + 1), new Map())].sort((a, b) => b[1] - a[1]);
    console.log(`ℹ lớp vé${nhan(k)}: ghi nhiều lần ở ${may.ghiNhieuLan.size} route [${[...may.ghiNhieuLan].join("; ")}]; đụng vé ${dungVe} lần; lỗi lạ ${may.loiLa}; thiếu vé ${thieu.length} lần${demThieu.length ? ` (${demThieu.map(([d, n]) => `${d} ×${n}`).join("; ")})` : ""}`);
  } catch (e) {
    may.ghiNhieuLan = null;
    console.log(`⚠ không đọc được log Worker cho lớp vé${nhan(k)}: ${e}`);
  }
  if (may.ten.includes("tro-ly")) {
    const hoiLog = async (sqlText) => {
      const r = await fetch(`${may.base}/cdn-cgi/local/explorer/api/local/observability/query`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ sql: sqlText }) });
      return (await r.json()).result.rows[0][0];
    };
    may.troLy = false;
    try {
      const tong = await hoiLog("SELECT count(*) FROM logs");
      const lo = await hoiLog(`SELECT count(*) FROM logs WHERE message LIKE '%${TRO_LY_DAU}%'`);
      may.troLy = tong > 0 && lo === 0 && !may.log.includes(TRO_LY_DAU);
      if (!may.troLy) console.log(`⚠ log Worker${nhan(k)}: ${tong} dòng, ${lo} dòng chứa nội dung câu hỏi trợ lý`);
    } catch (e) {
      console.log(`⚠ không đọc được log Worker${nhan(k)} (Local Explorer): ${e}`);
    }
  }
}

/** Gộp một bước kiểm chạy trên nhiều máy chủ thành MỘT dòng tóm tắt: xanh khi mọi nhóm có chạy đều xanh; tên giữ nguyên ở đầu, nêu nhóm đỏ phía sau. */
function gop(name, cacMay, lay) {
  const co = cacMay.filter((m) => lay(m) !== undefined);
  if (!co.length) return null;
  const hong = co.filter((m) => lay(m) !== true).map((m) => m.k + 1);
  return { name: soNhom > 1 && hong.length ? `${name} (đỏ ở nhóm ${hong.join(", ")})` : name, ok: hong.length === 0 };
}

const cacMay = nhomList.map((ten, k) => ({ k, ten, ketQua: [] }));
let failed = 0;
let total = scripts.length;
const batDau = Date.now();
// Ctrl-C / SIGTERM (kiểm độc lập I-1, 2026-10-01): `finally` KHÔNG chạy khi Node bị tín hiệu giết, còn máy chủ `detached` sống tiếp (mồ côi, ppid 1) → dọn
// ĐỒNG BỘ ngay tại đây: giết nhóm tiến trình của mọi máy chủ + xoá mọi D1 tạm, rồi thoát 130 / 143.
function donKhiBiNgat(tin, ma) {
  process.on(tin, () => {
    console.log(`\n${tin}: dừng e2e — tắt ${cacMay.filter((m) => m.server?.pid).length} máy chủ, xoá D1 tạm.`);
    for (const m of cacMay) {
      try {
        if (m.server?.pid) process.kill(-m.server.pid, "SIGKILL");
      } catch {
        /* đã tắt */
      }
      try {
        if (m.persist && !process.env.E2E_GIU_D1) rmSync(m.persist, { recursive: true, force: true });
      } catch {
        /* bỏ qua */
      }
    }
    process.exit(ma);
  });
}
donKhiBiNgat("SIGINT", 130);
donKhiBiNgat("SIGTERM", 143);
try {
  if (soNhom > 1) console.log(`Chạy song song ${soNhom} nhóm, mỗi nhóm một D1 tạm + wrangler dev riêng (E2E_SONG_SONG=1: tuần tự như cũ):\n${cacMay.map((m) => `  nhóm ${m.k + 1}: ${m.ten.join(", ")}`).join("\n")}\n`);
  // Rút lượt kiểm 25/11/2026: dựng D1 cho nhóm ĐẦU (migration + tài khoản thử), các nhóm sau CHÉP nguyên thư mục D1 đó (bản giống từng byte, rồi mỗi
  // nhóm chạy trên bản riêng của mình — không chia sẻ trạng thái nào). Dựng D1 trên máy GitHub (wrangler 4.135, 12 khối) tốn ~30 giây; chép < 1 giây.
  await dungD1(cacMay[0]);
  for (const m of cacMay.slice(1)) {
    m.persist = mkdtempSync(join(tmpdir(), "tourdao-e2e-"));
    cpSync(cacMay[0].persist, m.persist, { recursive: true });
    console.log(`D1 tạm${nhan(m.k)}: ${m.persist} (chép từ D1 của${nhan(0)})`);
  }
  for (const m of cacMay) await batMayChu(m);
  console.log("");

  await Promise.all(cacMay.map((m) => chayNhom(m)));

  const theoTen = new Map(cacMay.flatMap((m) => m.ketQua).map((x) => [x.name, x]));
  const results = scripts.map((name) => theoTen.get(name));
  // Nhóm có máy chủ đã thoát không chạy được audit — kịch bản "chưa chạy" của nhóm đó đã tính là đỏ ở trên.
  const audit = gop("audit-invariants", cacMay.filter((m) => !m.chet), (m) => m.audit);
  if (audit) results.push(audit);
  // Web Push (ADR-0036): khoá VAPID bị ép rỗng → không lượt gửi nào được chạy, nên log máy chủ (MỌI nhóm) KHÔNG được có dòng `day_loi` (gửi hỏng/lỗi lô).
  results.push(gop("không có day_loi (thiếu khoá VAPID thì không gửi)", cacMay, (m) => !m.log.includes('"event":"day_loi"')));
  // ADR-0094 H5: route ghi nhiều lần ngoài danh sách nợ có tên ⇒ ĐỎ (nêu tên route). Không đọc được log ⇒ ĐỎ (không để bài rỗng thành "sạch").
  const ngoaiNo = (m) => (m.ghiNhieuLan ? [...m.ghiNhieuLan].filter((d) => !GHI_NHIEU_LAN.some((x) => x.duong === d)) : ["(không đọc được log)"]);
  for (const m of cacMay) if (m.ghiNhieuLan !== undefined && ngoaiNo(m).length) console.log(`✘ H5${nhan(m.k)}: route ghi > 1 lần mỗi lệnh mà không có tên trong GHI_NHIEU_LAN: ${ngoaiNo(m).join("; ")}`);
  results.push(gop("H5: ghi nhiều lần chỉ ở route có tên trong danh sách nợ (src/shared/lan-gui-no.ts)", cacMay, (m) => (m.ghiNhieuLan === undefined ? undefined : ngoaiNo(m).length === 0)));
  results.push(gop("không có lỗi lạ chạm bảng vé (lan_gui_loi_la)", cacMay, (m) => (m.loiLa === undefined ? undefined : m.loiLa === 0)));
  const troLy = gop("không có nội dung câu hỏi trợ lý trong log Worker", cacMay, (m) => m.troLy);
  if (troLy) results.push(troLy);
  console.log("── Tóm tắt từng bộ ──");
  for (const x of results) console.log(`${x.ok === true ? "✔" : x.ok === false ? "✘" : "⏭ chưa chạy (wrangler dev của nhóm đã thoát)"} ${x.name}`);
  failed = results.filter((x) => x.ok !== true).length;
  total = results.length;
} finally {
  for (const m of cacMay) {
    if (m.server?.pid) {
      try {
        process.kill(-m.server.pid, "SIGTERM");
      } catch {
        /* đã tắt */
      }
    }
  }
  await new Promise((res) => setTimeout(res, 1000));
  for (const m of cacMay) {
    // Buông ống đọc log của máy chủ đã tắt để vòng sự kiện tự kết thúc (xem ghi chú mã thoát ở cuối tệp).
    m.server?.stdout?.destroy();
    m.server?.stderr?.destroy();
    m.server?.unref();
    if (m.persist && !process.env.E2E_GIU_D1) rmSync(m.persist, { recursive: true, force: true });
  }
}
console.log(`Thời gian e2e: ${((Date.now() - batDau) / 1000).toFixed(0)} giây (${soNhom} nhóm)`);
console.log(failed ? `E2E: ${failed}/${total} kịch bản LỖI` : `E2E: ${total}/${total} kịch bản xanh`);
// KHÔNG `process.exit()`: khi đầu ra đi qua ống (vd `npm run trien-khai` đọc bằng tee), stdout của Node trên macOS ghi bất đồng bộ — thoát ngay có thể
// cắt mất phần đuôi (tóm tắt + dòng "E2E:") sau khi vừa chuyển hàng trăm KB đầu ra kịch bản. Đặt mã thoát rồi để tiến trình tự kết thúc khi ghi xong.
// Báo cáo máy đọc cho bước gom của GitHub (ADR-0179 Đ1.3–Đ1.4): danh sách kịch bản ĐÃ CHẠY kèm giây thật, kết quả audit (null = không chạy), tổng xanh/đỏ.
// Chạy theo máy: một báo cáo cho MỖI phần, xanh khi mọi kịch bản của phần xanh, audit của phần xanh và mọi bước kiểm log của máy chủ phần đó xanh.
if (cacPhan && thuMucKetQua) {
  for (const m of cacMay) {
    const ngoai = m.ghiNhieuLan ? [...m.ghiNhieuLan].filter((d) => !GHI_NHIEU_LAN.some((x) => x.duong === d)) : ["(không đọc được log)"];
    const kiemLog = !m.log?.includes('"event":"day_loi"') && ngoai.length === 0 && m.loiLa === 0 && (!m.ten.includes("tro-ly") || m.troLy === true);
    const daChay = m.ketQua.map((x) => ({ ten: x.name, ok: x.ok === true, giay: x.giay ?? null }));
    const ok = !m.chet && daChay.length === m.ten.length && daChay.every((x) => x.ok) && m.audit === true && kiemLog;
    writeFileSync(join(thuMucKetQua, `e2e-${cacPhan[m.k]}.json`), `${JSON.stringify({ loai: "e2e", phan: cacPhan[m.k], kichBan: daChay, audit: m.audit ?? null, ok }, null, 1)}\n`);
  }
}
if (tepKetQua) {
  const daChay = cacMay.flatMap((m) => m.ketQua).map((x) => ({ ten: x.name, ok: x.ok === true, giay: x.giay ?? null }));
  const audit = cacMay.every((m) => m.audit === undefined) ? null : cacMay.every((m) => m.audit === true);
  writeFileSync(tepKetQua, `${JSON.stringify({ loai: "e2e", phan, kichBan: daChay, audit, ok: failed === 0 && total > 0 }, null, 1)}\n`);
}
process.exitCode = failed ? 1 : 0;
