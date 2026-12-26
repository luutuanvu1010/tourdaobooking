// THỬ «XOÁ HẲN» TRÊN BẢN SAO DỮ LIỆU THẬT, ngay trên máy của chủ (ADR-0288 Đ7; chủ 2026-12-26: «không cần tạo bản chạy thử, làm luôn trên bản thật»). CHỦ CHẠY, ở thư mục có mã mới.
// KHÔNG gọi mạng, KHÔNG chạm bản chạy thật: đọc một tệp sao lưu đã mã hoá (scripts/sao-luu.mjs), nạp vào cơ sở dữ liệu tạm trong máy, rồi:
//   1. áp các migration chưa có của mã mới;            2. soát dữ liệu trước;
//   3. xoá hẳn MỌI đơn đang ở «Dữ liệu đã xoá» của BẢN SAO, bằng đúng lệnh của Nền tảng;
//   4. soát dữ liệu sau; so mọi bảng: dòng của đơn khác phải còn nguyên; công nợ của đơn khác không đổi.
// Bản sao chưa mã hoá xoá ngay khi xong. Khối «DÁN CHO AI» chỉ có số đếm và mã luật, không tên, không số điện thoại, không mã đơn.
// Dùng: node scripts/thu-xoa-han-tren-ban-sao.mjs "<tệp .tar.gz.enc>"      (bài tự kiểm: --thu-muc <thư mục có d1/*.sql>)
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CHECKS, demViPham } from "./audit-checks.mjs";
import { BIEN_MAT_KHAU, KEYCHAIN, TEP_D1, THAM_SO_OPENSSL } from "./sao-luu-lib.mjs";
import { world } from "../tests/audit/harness.mjs";
import { hashPin } from "../src/modules/staff/password.ts";
import { loXoaHet } from "../src/shared/ban-dung-thu.ts";
import { TOI_DA_XOA_HAN, chiaLuotXoaHan, gomNhomDinh } from "../src/shared/xoa-han.ts";

const args = process.argv.slice(2);
const thuMuc = args[0] === "--thu-muc" ? args[1] : undefined;
const tep = thuMuc ? undefined : args[0];
if (!thuMuc && !(tep && existsSync(tep))) {
  console.error('Dùng: node scripts/thu-xoa-han-tren-ban-sao.mjs "<tệp sao lưu .tar.gz.enc>"');
  process.exit(2);
}
const MIG = new URL("../migrations/", import.meta.url);
const PIN = "135790"; // PIN của BẢN SAO, chỉ sống trong bộ nhớ
const kq = {};
let dat = true;
const tam = mkdtempSync(join(tmpdir(), "tourdao-thu-xoa-han-"));
for (const tin of ["SIGINT", "SIGTERM", "SIGHUP"]) process.on(tin, () => { rmSync(tam, { recursive: true, force: true }); process.exit(130); }); // bấm dừng giữa chừng: không để bản chưa mã hoá ở lại
try {
  let noi = thuMuc;
  if (!noi) {
    const kc = spawnSync("security", ["find-generic-password", "-s", KEYCHAIN.dichVu, "-a", KEYCHAIN.taiKhoan, "-w"], { encoding: "utf8" });
    const mk = process.env[BIEN_MAT_KHAU] || (kc.status === 0 ? kc.stdout.replace(/\n$/, "") : undefined);
    const giai = spawnSync("sh", ["-c", `openssl ${(mk ? THAM_SO_OPENSSL : THAM_SO_OPENSSL.slice(0, -2)).join(" ")} -d -in "$1" | tar -xzf - -C "$2"`, "sh", tep, tam], { stdio: "inherit", env: { ...process.env, ...(mk ? { [BIEN_MAT_KHAU]: mk } : {}) } });
    const d = readdirSync(tam).find((x) => x.startsWith("tourdao-"));
    if (giai.status !== 0 || !d) throw new Error("không giải mã được (sai mật khẩu hoặc tệp hỏng)");
    noi = join(tam, d);
  }
  const w = world();
  const db = w.sqlite;
  // Thay toàn bộ dữ liệu thử bằng bản sao: cấu trúc → dữ liệu → trigger.
  db.exec("PRAGMA foreign_keys = OFF");
  for (const c of loXoaHet(db.prepare("SELECT type, name, sql FROM sqlite_master").all())) db.exec(c);
  for (const t of TEP_D1) db.exec(readFileSync(join(noi, t), "utf8"));
  const co = db.prepare("SELECT 1 AS co FROM sqlite_master WHERE name = 'd1_migrations'").get() ? new Set(db.prepare("SELECT name FROM d1_migrations").all().map((r) => r.name)) : null;
  // Bản xuất thiếu sổ migration: nhận theo dấu vết của chính 0243 (bản chạy thật 3.120 đã có mọi tệp trước nó).
  const daCo = db.prepare("SELECT 1 AS co FROM pragma_table_info('orders') WHERE name = 'purged_at'").get();
  const them = readdirSync(MIG).filter((f) => f.endsWith(".sql")).sort().filter((f) => (co ? !co.has(f) : !daCo && f.endsWith("_xoa_han_don.sql")));
  for (const f of them) db.exec(readFileSync(new URL(f, MIG), "utf8"));
  kq.migrationApThem = them.join(", ") || "(không có)";
  db.exec("PRAGMA foreign_keys = ON");
  const moCoi = () => db.prepare("PRAGMA foreign_key_check").all().length;
  const soat = () => Object.fromEntries(CHECKS.filter((c) => c.level === "fail").map((c) => [c.code, demViPham(c, db.prepare(c.sql.replace(/\s+/g, " ").trim()).all())]).filter(([, n]) => n > 0));
  const dem = (s, ...a) => Number(db.prepare(s).get(...a).n);

  const chon = db.prepare("SELECT t.order_id AS id FROM ord_order_trash t JOIN orders o ON o.id = t.order_id WHERE t.restored_at IS NULL AND o.purged_at IS NULL").all().map((r) => r.id);
  const JS = JSON.stringify(chon);
  kq.donTrongBanSao = dem("SELECT count(*) AS n FROM orders");
  kq.donOThungRac = chon.length;
  // Ảnh chụp mọi bảng có cột order_id: dòng của đơn KHÁC (băm nội dung), và công nợ của đơn khác.
  const bang = db.prepare("SELECT m.name FROM sqlite_master m WHERE m.type = 'table' AND EXISTS (SELECT 1 FROM pragma_table_info(m.name) WHERE name = 'order_id')").all().map((r) => r.name).filter((b) => b !== "lg_lan_gui");
  const khac = () => JSON.stringify([
    ...bang.filter((b) => !["audit_log", "ord_purge_log"].includes(b)).map((b) => [b, db.prepare(`SELECT * FROM "${b}" WHERE order_id IS NOT NULL AND order_id NOT IN (SELECT value FROM json_each(?)) ORDER BY rowid`).all(JS)]),
    db.prepare("SELECT * FROM orders WHERE id NOT IN (SELECT value FROM json_each(?)) ORDER BY id").all(JS),
    db.prepare("SELECT * FROM v_bil_party_balance WHERE order_id IS NULL OR order_id NOT IN (SELECT value FROM json_each(?)) ORDER BY 1, 2, 3").all(JS),
    db.prepare("SELECT id, status FROM vc_trip ORDER BY id").all(), db.prepare("SELECT * FROM vc_trip_cost_line ORDER BY id").all(), db.prepare("SELECT id FROM pty_party ORDER BY id").all(),
  ]);
  const nhatKyTruoc = dem("SELECT count(*) AS n FROM audit_log");
  const loiTruoc = soat(), moCoiTruoc = moCoi(), khacTruoc = khac();

  const chu = db.prepare("SELECT s.id FROM staff s JOIN stf_permission p ON p.staff_id = s.id AND p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL WHERE s.active = 1 ORDER BY s.created_at LIMIT 1").get();
  if (!chu) throw new Error("bản sao không có tài khoản Toàn quyền đang dùng");
  db.prepare("UPDATE staff SET pin_hash = ? WHERE id = ?").run(await hashPin(PIN), chu.id);
  const goi = async (duong, body) => { const r = await w.call("POST", duong, { as: chu.id, body }); if (r.status !== 200) throw new Error(`${duong}: ${r.status} ${r.json?.error?.code ?? ""}`); return r.json; };
  const xem = [];
  for (let i = 0; i < chon.length; i += TOI_DA_XOA_HAN) xem.push(...(await goi("/api/orders/xoa-han/xem-truoc", { ids: chon.slice(i, i + TOI_DA_XOA_HAN) })).don);
  kq.donCoTien = xem.filter((d) => d.coTien).length;
  const nhom = gomNhomDinh(xem.map((d) => d.id), new Map(xem.map((d) => [d.id, d.dinhTien.map((x) => x.id)])));
  let daXoa = 0;
  const lyDo = {};
  for (const ids of chiaLuotXoaHan(nhom)) {
    if (ids.length > TOI_DA_XOA_HAN) { lyDo["nhóm dính tiền quá lớn"] = (lyDo["nhóm dính tiền quá lớn"] ?? 0) + ids.length; continue; }
    const r = await goi("/api/orders/xoa-han", { ids, lyDo: "Thử trên bản sao", pin: PIN, xacNhanChungTu: true });
    daXoa += r.daXoa.length;
    for (const b of r.boQua) { const k = b.lyDo.replace(/TD-[\d-]+/g, "<mã>").slice(0, 90); lyDo[k] = (lyDo[k] ?? 0) + 1; }
  }
  kq.daXoaHan = daXoa;
  kq.boQua = lyDo;
  // Đơn bị bỏ qua vẫn thuộc `chon` nên không vào phép so; đơn NGOÀI thùng rác phải y nguyên.
  const loiSau = soat();
  const loiMoi = Object.fromEntries(Object.entries(loiSau).filter(([k, n]) => n > (loiTruoc[k] ?? 0)));
  kq.soatTruoc = loiTruoc; kq.loiMoiSauKhiXoa = loiMoi;
  kq.dongMoCoi = `${moCoiTruoc} → ${moCoi()}`;
  kq.donKhacKhongDoi = khac() === khacTruoc;
  kq.nhatKyKhongMat = dem("SELECT count(*) AS n FROM audit_log") >= nhatKyTruoc + daXoa;
  kq.veXoaConLai = dem("SELECT count(*) AS n FROM ord_purge_ticket");
  dat = Object.keys(loiMoi).length === 0 && moCoi() <= moCoiTruoc && kq.donKhacKhongDoi && kq.nhatKyKhongMat && kq.veXoaConLai === 0 && daXoa === chon.length && chon.length > 0;
  if (chon.length === 0) kq.loi = "bản sao không có đơn nào ở «Dữ liệu đã xoá» nên chưa thử được gì";
} catch (e) {
  dat = false;
  kq.loi = String(e?.message ?? e).slice(0, 300);
} finally {
  rmSync(tam, { recursive: true, force: true });
}
console.log("\n===== DÁN CHO AI (chỉ có số đếm, không có dữ liệu khách) =====");
for (const [k, v] of Object.entries(kq)) console.log(`${k}: ${typeof v === "object" ? JSON.stringify(v) : v}`);
console.log(`KẾT LUẬN: ${dat ? "ĐẠT" : "CHƯA ĐẠT"}`);
console.log("===============================================================");
process.exit(dat ? 0 : 1);
