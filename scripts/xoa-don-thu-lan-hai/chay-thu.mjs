// Chạy thử tệp xoá của ADR-0245 trên một D1 TRÊN MÁY (ADR-0245 Đ3 điều 3). KHÔNG chạm production: không lệnh nào ở đây mang `--remote`.
//   Chủ dự án, bước «chạy thử trên bản sao lưu» (đứng ở thư mục gốc dự án):
//     node scripts/xoa-don-thu-lan-hai/chay-thu.mjs --sao-luu "<tệp .tar.gz.enc vừa sao lưu>"
//   AI, trên dữ liệu mẫu (thư mục D1 mà `E2E_GIU_D1=1 npm run test:e2e` để lại):
//     node scripts/xoa-don-thu-lan-hai/chay-thu.mjs --d1 <thư mục D1 local> --tran-theo-ban-thu [--giu <thư mục đích>]
//     node scripts/xoa-don-thu-lan-hai/chay-thu.mjs --d1 <thư mục D1 local> --tran-thap      (quan sát chốt chặn dừng thật, P16)
// Việc làm: dựng bản thử trong một thư mục tạm (giải mã rồi nạp ba tệp của bản sao lưu, hoặc chép thư mục D1 mẫu) → đếm và soát bất biến TRƯỚC →
// áp tệp xoá bằng đúng lệnh `wrangler d1 migrations apply` mà chủ sẽ chạy thật (chỉ khác `--local`) → đếm và soát bất biến SAU → so (scripts/xoa-don-thu-lan-hai/doc.mjs `soSanh`).
// Cuối cùng XOÁ thư mục tạm: dữ liệu chưa mã hoá không ở lại trên đĩa (như scripts/dien-tap-khoi-phuc.mjs; kịch bản đó không bị sửa).
// Mặc định áp ĐÚNG tệp đang lưu trong kho (trần thật). `--tran-theo-ban-thu` / `--tran-thap` sinh một tệp tạm có trần theo chính bản thử; chỉ cho dữ liệu mẫu, không dùng với `--sao-luu`.
// In một khối «DÁN CHO AI» không có dữ liệu khách. Thoát 0 = ĐẠT, 1 = CHƯA ĐẠT, 2 = không chạy được.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { THAM_SO_OPENSSL, BIEN_MAT_KHAU, TEP_D1, KEYCHAIN } from "../sao-luu-lib.mjs";
import { DAU_CHOT, TEN_TEP, THU_MUC_XOA, docTran, sinhTepXoa } from "./sinh-tep-xoa.mjs";
import { chiDoc, chupDem, soSanh } from "./doc.mjs";

const GOC = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const args = process.argv.slice(2);
const opt = (ten) => (args.includes(ten) ? args[args.indexOf(ten) + 1] : undefined);
const saoLuu = opt("--sao-luu"), d1Mau = opt("--d1"), giu = opt("--giu");
const tranTheoBanThu = args.includes("--tran-theo-ban-thu"), tranThap = args.includes("--tran-thap");
const batDau = Date.now();
const log = (s) => console.log(`[${Math.round((Date.now() - batDau) / 1000)}s] ${s}`);
const chay = (cmd, argv, opts = {}) => spawnSync(cmd, argv, { cwd: GOC, encoding: "utf8", env: { ...process.env, CI: "1" }, maxBuffer: 1 << 27, ...opts });

const saiCachDung = (!saoLuu) === (!d1Mau) || (saoLuu && (tranTheoBanThu || tranThap || giu)) || (tranTheoBanThu && tranThap) || (giu && tranThap)
  || (saoLuu && !existsSync(saoLuu)) || (d1Mau && !existsSync(d1Mau)) || (giu !== undefined && (!giu || giu.startsWith("--") || existsSync(giu)));
if (saiCachDung) {
  console.error('Dùng: node scripts/xoa-don-thu-lan-hai/chay-thu.mjs --sao-luu "<tệp .tar.gz.enc>"\n  hoặc (dữ liệu mẫu): --d1 <thư mục D1 local> [--tran-theo-ban-thu [--giu <thư mục chưa có>] | --tran-thap]');
  process.exit(2);
}

const tam = mkdtempSync(join(tmpdir(), "tourdao-chay-thu-xoa-"));
// Bị dừng bằng Ctrl-C hay bị tắt: vẫn xoá thư mục tạm (dữ liệu đã giải mã) rồi mới thoát; `finally` không chạy khi tiến trình bị tín hiệu giết.
for (const tin of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(tin, () => { rmSync(tam, { recursive: true, force: true }); process.exit(130); });
const db = join(tam, "d1");
const ketQua = { nguon: saoLuu ? `bản sao lưu ${basename(saoLuu)}` : "thư mục D1 mẫu", cheDo: tranThap ? "trần thấp hơn số thật (thử chốt chặn)" : tranTheoBanThu ? "trần theo bản thử" : "tệp thật đang lưu trong kho" };
let dat = false;
let khongChayDuoc = false;

/** Mọi câu đọc đi qua `chiDoc` (chỉ SELECT) như doc.mjs; luôn `--local --persist-to` thư mục tạm. */
const doc = (sql) => {
  const r = chay("npx", ["wrangler", "d1", "execute", "tourdao-sales-db", "--local", "--persist-to", db, "--json", "--command", chiDoc(sql)]);
  if (r.status !== 0) throw new Error(`đọc bản thử lỗi: ${String(r.stderr || r.stdout).slice(-500)}`);
  return JSON.parse(r.stdout).map((x) => x.results ?? []);
};
const soat = () => {
  const r = chay("node", ["scripts/audit-invariants.mjs", "--db", "local", "--persist-to", db, "--strict"]);
  if (r.status === 2) throw new Error(`soát bất biến không chạy được: ${String(r.stderr || r.stdout).slice(-400)}`);
  return { ma: r.status, viPham: r.stdout.split("\n").filter((l) => l.startsWith("✗")).map((l) => l.split(/\s+/)[1]), dongCuoi: r.stdout.trim().split("\n").pop() ?? "" };
};

try {
  // 1. Dựng bản thử.
  if (saoLuu) {
    const kc = spawnSync("security", ["find-generic-password", "-s", KEYCHAIN.dichVu, "-a", KEYCHAIN.taiKhoan, "-w"], { encoding: "utf8" });
    const mk = process.env[BIEN_MAT_KHAU] || (kc.status === 0 ? kc.stdout.replace(/\n$/, "") : undefined);
    const thamSo = mk ? THAM_SO_OPENSSL : THAM_SO_OPENSSL.slice(0, -2); // không có mật khẩu sẵn ⇒ openssl hỏi
    const giai = spawnSync("sh", ["-c", `openssl ${thamSo.join(" ")} -d -in "$1" | tar -xzf - -C "$2"`, "sh", saoLuu, tam], { stdio: "inherit", env: { ...process.env, ...(mk ? { [BIEN_MAT_KHAU]: mk } : {}) } });
    const thuMuc = readdirSync(tam).find((d) => d.startsWith("tourdao-"));
    if (giai.status !== 0 || !thuMuc) throw new Error("không giải mã được (sai mật khẩu hoặc tệp hỏng)");
    ketQua.coMb = (statSync(saoLuu).size / 1e6).toFixed(1);
    for (const t of TEP_D1) {
      const r = chay("npx", ["wrangler", "d1", "execute", "tourdao-sales-db", "--local", "--persist-to", db, `--file=${join(tam, thuMuc, t)}`]);
      if (r.status !== 0) throw new Error(`nạp ${t} lỗi: ${String(r.stderr || r.stdout).slice(-500)}`);
    }
    log(`đã giải mã và nạp ${thuMuc}`);
  } else {
    cpSync(d1Mau, db, { recursive: true });
    log("đã chép thư mục D1 mẫu vào thư mục tạm");
  }

  // 2. Đếm và soát TRƯỚC.
  const truoc = chupDem(doc, "bản thử");
  ketQua.chotTruoc = truoc.chot;
  const soatTruoc = soat();
  ketQua.soatTruoc = `${soatTruoc.dongCuoi} (mã thoát ${soatTruoc.ma})`;
  log(`trước khi xoá: ${JSON.stringify(truoc.chot)}; soát: ${soatTruoc.dongCuoi}`);
  // Bản thử rỗng (tệp sao lưu hỏng, nạp thiếu) thì «đạt» không chứng minh gì: phải có tài khoản, hồ sơ và ít nhất một đơn.
  if (!(truoc.bang.staff > 0 && truoc.bang.pty_party > 0 && truoc.chot.don > 0)) throw new Error("bản thử không có tài khoản, hồ sơ hoặc đơn nào: không dùng được để chạy thử");

  // 3. Chọn tệp xoá: tệp thật trong kho, hoặc tệp tạm có trần theo bản thử.
  let cauHinh = join(THU_MUC_XOA, "wrangler.jsonc");
  const tepThat = readFileSync(join(THU_MUC_XOA, "migrations", TEN_TEP), "utf8");
  let tran = docTran(tepThat);
  if (tranTheoBanThu || tranThap) {
    tran = { ...truoc.chot, ...(tranThap ? { don: Math.max(0, truoc.chot.don - 1) } : {}) };
    if (tranThap && truoc.chot.don === 0) throw new Error("bản thử không có đơn nào: không thử được chốt chặn");
    const thuMucTam = join(tam, "cau-hinh");
    mkdirSync(join(thuMucTam, "migrations"), { recursive: true });
    cpSync(cauHinh, join(thuMucTam, "wrangler.jsonc"));
    writeFileSync(join(thuMucTam, "migrations", TEN_TEP), sinhTepXoa({ tran }).sql);
    cauHinh = join(thuMucTam, "wrangler.jsonc");
  }
  ketQua.tran = tran;

  // 4. Áp tệp xoá bằng đúng lệnh chủ sẽ chạy thật, chỉ khác `--local --persist-to`.
  const ap = chay("npx", ["wrangler", "d1", "migrations", "apply", "tourdao-sales-db", "--local", "--persist-to", db, "--config", cauHinh]);
  const chuAp = `${ap.stdout}\n${ap.stderr}`;
  const chotDung = chuAp.includes(DAU_CHOT);
  ketQua.apTep = ap.status === 0 ? "chạy hết" : chotDung ? `chốt chặn dừng: ${(/CHOT_CHAN_ADR_0245[^'\n]*/.exec(chuAp) ?? [""])[0]}` : `LỖI KHÁC: ${chuAp.trim().slice(-400)}`;
  log(`áp tệp xoá: ${ketQua.apTep}`);

  // 5. Đếm và soát SAU, rồi so.
  const sau = chupDem(doc, "bản thử");
  ketQua.chotSau = sau.chot;
  const khoaNgoai = chay("npx", ["wrangler", "d1", "execute", "tourdao-sales-db", "--local", "--persist-to", db, "--json", "--command", "PRAGMA foreign_key_check"]);
  const soLoiKhoaNgoai = khoaNgoai.status === 0 ? (JSON.parse(khoaNgoai.stdout)[0].results ?? []).length : -1;
  ketQua.khoaNgoai = soLoiKhoaNgoai === 0 ? "sạch" : `${soLoiKhoaNgoai} dòng trỏ vào chỗ trống (hoặc không kiểm được)`;
  if (tranThap) {
    const khongDoi = JSON.stringify([truoc.chot, truoc.bang, truoc.luocDo]) === JSON.stringify([sau.chot, sau.bang, sau.luocDo]);
    ketQua.sauKhiChotDung = khongDoi ? "không dòng nào bị xoá, không trigger nào bị gỡ" : "CÓ THAY ĐỔI dù chốt đã dừng";
    dat = ap.status !== 0 && chotDung && khongDoi;
  } else {
    const lech = soSanh(truoc, sau, sinhTepXoa({ tran }).bangXoa);
    ketQua.soSanh = lech.length === 0 ? "khớp: phần xoá về 0, phần giữ nguyên số dòng, lược đồ giống hệt" : `LỆCH ${lech.length} điều: ${lech.slice(0, 12).join("; ")}`;
    ketQua.nhatKy = `${truoc.bang.audit_log} → ${sau.bang.audit_log} dòng`;
    const soatSau = soat();
    ketQua.soatSau = `${soatSau.dongCuoi} (mã thoát ${soatSau.ma})`;
    const viPhamMoi = soatSau.viPham.filter((m) => !soatTruoc.viPham.includes(m));
    ketQua.viPhamMoiDoXoa = viPhamMoi.length ? viPhamMoi.join(", ") : "(không)";
    if (soatSau.viPham.length) ketQua.viPhamConLai = soatSau.viPham.join(", ");
    dat = ap.status === 0 && lech.length === 0 && soLoiKhoaNgoai === 0 && soatSau.ma === 0;
    // `--giu` (chỉ dữ liệu mẫu): chép bản đã xoá ra để chạy tiếp các phép thử sau khi xoá, kể cả khi soát còn vi phạm có từ trước.
    if (giu && ap.status === 0) { cpSync(db, resolve(giu), { recursive: true }); ketQua.daGiu = resolve(giu); }
  }
} catch (e) {
  khongChayDuoc = true;
  ketQua.loi = String(e?.message ?? e);
} finally {
  rmSync(tam, { recursive: true, force: true });
}

console.log("\n===== DÁN CHO AI (chỉ có số đếm, không có dữ liệu khách) =====");
console.log(`Ngày: ${new Date().toISOString()}`);
for (const [k, v] of Object.entries(ketQua)) console.log(`${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`);
console.log(`Thời gian: ${Math.round((Date.now() - batDau) / 1000)} giây. Thư mục tạm đã xoá.`);
console.log(`KẾT LUẬN: ${khongChayDuoc ? "KHÔNG CHẠY ĐƯỢC" : dat ? "ĐẠT" : "CHƯA ĐẠT"}`);
console.log("================================================================");
process.exit(khongChayDuoc ? 2 : dat ? 0 : 1);
