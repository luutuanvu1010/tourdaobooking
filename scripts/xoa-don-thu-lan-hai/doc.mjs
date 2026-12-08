// Ba lệnh CHỈ ĐỌC cho việc xoá đơn thử lần hai (ADR-0245 Đ3). Chủ dự án chạy ở thư mục gốc dự án; cách dùng từng bước: README.md cùng thư mục.
//   node scripts/xoa-don-thu-lan-hai/doc.mjs ra-don   --db remote|local [--persist-to <thư mục>]
//   node scripts/xoa-don-thu-lan-hai/doc.mjs dem      --db remote|local [--persist-to <thư mục>] [--ghi <tệp>] [--so <tệp đã ghi trước khi xoá>]
//   node scripts/xoa-don-thu-lan-hai/doc.mjs khoa-anh --db remote|local [--persist-to <thư mục>] --ghi <tệp NGOÀI thư mục dự án>
// Mọi câu gửi đi đều là SELECT (hàm `chiDoc` chặn mọi câu khác trước khi gọi wrangler). Dùng `--command` (cổng /query): `--file` với `--remote` từng báo lỗi đăng nhập trên máy chủ dự án.
// `ra-don` in tên khách và tên bên đặt ra màn hình của chủ, KHÔNG in số điện thoại, email; đừng dán danh sách đó cho AI. `khoa-anh` ghi khoá tệp ảnh (dữ liệu kín) ra một tệp ngoài kho mã.
// Thoát 0 = đọc được (với `dem --so`: mọi điều khớp), 1 = `dem --so` có điều lệch, 2 = không chạy được.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { STATUS_LABEL } from "../../src/shared/order-status-label.ts";
import { CHOT, sinhTepXoa } from "./sinh-tep-xoa.mjs";

const GOC_KHO = join(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Chặn mọi câu không phải SELECT thuần. Ném lỗi, không sửa câu. */
export function chiDoc(sql) {
  for (const cau of sql.split(";").map((c) => c.trim()).filter(Boolean)) {
    if (!/^SELECT\b/i.test(cau) || /\b(INSERT|UPDATE|DELETE|REPLACE|DROP|ALTER|CREATE|ATTACH|DETACH|PRAGMA|VACUUM|REINDEX)\b/i.test(cau)) throw new Error(`doc.mjs chỉ được gửi câu SELECT: ${cau.slice(0, 80)}`);
  }
  return sql;
}

// ---- (a) Rà đơn thật: gom theo bên đặt và người lập, rồi từng đơn. Không có cột số điện thoại, email. ----
const NGUOI_LAP = "COALESCE(s.label, '(không rõ)') || CASE WHEN EXISTS (SELECT 1 FROM v_stf_quyen_mo q WHERE q.staff_id = o.staff_id AND q.permission_code IN ('PARTNER', 'DRIVER_PARTNER')) THEN ' [tài khoản đối tác]' ELSE '' END";
const NOI = "FROM orders o LEFT JOIN v_pty_party_label p ON p.id = o.booker_party_id LEFT JOIN v_stf_staff_label s ON s.id = o.staff_id";
export const CAU_RA_DON_GOM = `SELECT COALESCE(p.display_name, '(không có hồ sơ bên đặt)') AS ben_dat, ${NGUOI_LAP} AS nguoi_lap, count(*) AS so_don, sum(o.status = 'confirmed') AS da_xac_nhan, sum(o.total) AS tong_tien, sum(EXISTS (SELECT 1 FROM bil_payment_receipt r WHERE r.order_id = o.id)) AS don_co_phieu_thu, min(date(o.created_at, '+7 hours')) AS lap_tu_ngay, max(date(o.created_at, '+7 hours')) AS lap_den_ngay ${NOI} GROUP BY 1, 2 ORDER BY 3 DESC, 1, 2`;
export const CAU_RA_DON_TUNG_DON = `SELECT o.order_code AS ma_don, date(o.created_at, '+7 hours') AS ngay_lap, (SELECT min(d.depart_date) FROM order_service d WHERE d.order_id = o.id) AS ngay_di, o.status AS trang_thai, o.total AS tong_tien, (SELECT count(*) FROM bil_payment_receipt r WHERE r.order_id = o.id) AS so_phieu_thu, EXISTS (SELECT 1 FROM ord_order_trash t WHERE t.order_id = o.id AND t.restored_at IS NULL) AS da_xoa, COALESCE(p.display_name, '(không có hồ sơ bên đặt)') AS ben_dat, o.customer_name AS ten_khach, ${NGUOI_LAP} AS nguoi_lap ${NOI} ORDER BY o.created_at DESC`;

// ---- (b) Đếm: sáu số của chốt chặn, số dòng MỌI bảng, và dấu vân tay lược đồ. ----
export const CAU_CHOT = `SELECT ${Object.entries(CHOT).map(([k, b]) => `(SELECT count(*) FROM ${b}) AS ${k}`).join(", ")}`;
export const CAU_LUOC_DO = "SELECT type, name, tbl_name, sql FROM sqlite_master WHERE sql IS NOT NULL ORDER BY type, name";
const laBangCuaD1 = (ten) => ten.startsWith("sqlite_") || ten.startsWith("_cf_") || ten === "d1_migrations";
/** Câu đếm số dòng của từng bảng, chia lô 40 bảng một câu (tránh câu ghép quá dài). */
export function cauDemBang(bang) {
  const lo = [];
  for (let i = 0; i < bang.length; i += 40) lo.push(bang.slice(i, i + 40).map((b) => `SELECT '${b}' AS bang, count(*) AS n FROM "${b}"`).join(" UNION ALL "));
  return lo;
}
/** Dấu vân tay lược đồ: đếm theo loại và một mã băm trên toàn bộ câu định nghĩa (bảng, trigger, view, chỉ mục). Bỏ bảng riêng của D1. */
export function vanTayLuocDo(dong) {
  const giu = dong.filter((r) => !laBangCuaD1(r.tbl_name) && !laBangCuaD1(r.name));
  const dem = {};
  for (const r of giu) dem[r.type] = (dem[r.type] ?? 0) + 1;
  return { ...dem, bam: createHash("sha256").update(giu.map((r) => `${r.type}|${r.name}|${r.tbl_name}|${r.sql}`).join("\n")).digest("hex").slice(0, 16) };
}
/**
 * So hai lần đếm (trước và sau khi xoá) theo mục «Xong khi» 1 và 2 của ADR-0245. `bangXoa`: danh sách bảng Đ1 của máy sinh; `motPhan`: bảng chỉ xoá một phần.
 * Trả danh sách điều LỆCH (rỗng = khớp). Hàm thuần, không đọc gì.
 */
export function soSanh(truoc, sau, bangXoa, motPhan = ["audit_log", "bil_soat_tu_ghi"]) {
  const lech = [];
  for (const [k, n] of Object.entries(sau.chot)) if (n !== 0) lech.push(`chốt ${k} còn ${n}, phải là 0`);
  for (const b of new Set([...Object.keys(truoc.bang), ...Object.keys(sau.bang)])) {
    const t = truoc.bang[b], s = sau.bang[b];
    if (t === undefined || s === undefined) lech.push(`bảng ${b} chỉ có ở một trong hai lần đếm`);
    else if (motPhan.includes(b)) { if (s > t) lech.push(`${b} tăng từ ${t} lên ${s}`); }
    else if (bangXoa.includes(b)) { if (s !== 0) lech.push(`${b} còn ${s} dòng, phải là 0`); }
    else if (s !== t) lech.push(`bảng giữ lại ${b} đổi từ ${t} thành ${s} dòng`);
  }
  if (JSON.stringify(truoc.luocDo) !== JSON.stringify(sau.luocDo)) lech.push(`lược đồ đổi: trước ${JSON.stringify(truoc.luocDo)}, sau ${JSON.stringify(sau.luocDo)}`);
  return lech;
}

/** Một lần đếm trọn: sáu số chốt, số dòng mọi bảng, vân tay lược đồ. `doc(sql)` trả mảng kết quả theo từng câu (CLI: wrangler; bài kiểm: SQLite trong bộ nhớ). */
export function chupDem(doc, db) {
  const [[chot], luocDoDong] = doc(`${CAU_CHOT}; ${CAU_LUOC_DO}`);
  const bang = luocDoDong.filter((r) => r.type === "table" && !laBangCuaD1(r.name)).map((r) => r.name).sort();
  const demBang = Object.fromEntries(doc(cauDemBang(bang).join("; ")).flat().map((r) => [r.bang, r.n]));
  return { luc: new Date().toISOString(), db, chot, bang: demBang, luocDo: vanTayLuocDo(luocDoDong) };
}

// ---- (c) Khoá tệp ảnh còn nằm trong kho tệp (chưa bị dọn): ảnh bàn giao, ảnh biên lai, ảnh khoản nộp. ----
export const CAU_KHOA_ANH = [
  "SELECT 'tourdao-sales-anh-ban-giao' AS kho, thumb_key AS khoa FROM abg_photo WHERE r2_deleted_at IS NULL UNION ALL SELECT 'tourdao-sales-anh-ban-giao', view_key FROM abg_photo WHERE r2_deleted_at IS NULL",
  "SELECT 'tourdao-sales-bien-lai' AS kho, storage_key AS khoa FROM bil_receipt_proof WHERE r2_deleted_at IS NULL UNION ALL SELECT 'tourdao-sales-bien-lai', storage_key FROM bil_remittance_proof WHERE r2_deleted_at IS NULL",
];

function chay(db, persist, sql) {
  const argv = ["wrangler", "d1", "execute", "tourdao-sales-db", `--${db}`, "--json", ...(persist ? ["--persist-to", persist] : []), "--command", chiDoc(sql)];
  try {
    return JSON.parse(execFileSync("npx", argv, { cwd: GOC_KHO, encoding: "utf8", env: { ...process.env, CI: "1" }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 1 << 27 })).map((r) => r.results ?? []);
  } catch (e) {
    console.error(`Không đọc được D1 (${db}): ${String(e.stderr ?? e.message).slice(-700)}`);
    process.exit(2);
  }
}

function inBang(dong) {
  if (dong.length === 0) return console.log("(không có dòng nào)");
  const cot = Object.keys(dong[0]);
  const chu = (v) => (v === null || v === undefined ? "" : String(v));
  const rong = cot.map((c) => Math.min(42, Math.max(c.length, ...dong.map((r) => chu(r[c]).length))));
  const mot = (gt) => gt.map((v, i) => chu(v).slice(0, rong[i]).padEnd(rong[i])).join("  ");
  console.log(mot(cot));
  console.log(rong.map((n) => "-".repeat(n)).join("  "));
  for (const r of dong) console.log(mot(cot.map((c) => r[c])));
}

function main() {
  const args = process.argv.slice(2);
  const opt = (ten) => (args.includes(ten) ? args[args.indexOf(ten) + 1] : undefined);
  const lenh = args[0], db = opt("--db"), persist = opt("--persist-to"), ghi = opt("--ghi"), so = opt("--so");
  if (!["ra-don", "dem", "khoa-anh"].includes(lenh) || !["local", "remote"].includes(db) || (db === "local" && !persist)) {
    console.error("Dùng: node scripts/xoa-don-thu-lan-hai/doc.mjs ra-don|dem|khoa-anh --db remote|local [--persist-to <thư mục D1 local>] [--ghi <tệp>] [--so <tệp đếm trước>]");
    process.exit(2);
  }
  const doc = (sql) => chay(db, persist, sql);

  if (lenh === "ra-don") {
    const [gom, tung] = doc(`${CAU_RA_DON_GOM}; ${CAU_RA_DON_TUNG_DON}`);
    console.log(`\nRÀ ĐƠN THẬT (ADR-0245 Đ3 điều 1) — ${tung.length} đơn. Không có số điện thoại. Đừng dán danh sách này cho AI.\n`);
    console.log("1. Gom theo bên đặt và người lập (nhiều đơn nhất ở trên):\n");
    inBang(gom);
    console.log("\n2. Từng đơn, mới nhất ở trên (cột da_xoa = 1 là đơn đang nằm trong «Dữ liệu đã xoá»):\n");
    inBang(tung.map((r) => ({ ...r, trang_thai: STATUS_LABEL[r.trang_thai] ?? r.trang_thai })));
    console.log("\nCâu cần trả lời: trong danh sách trên có đơn nào của khách thật, hay khoản tiền nào thật không? Có dù chỉ một thì DỪNG, không chạy xoá (ADR-0245 Đ0).");
    return;
  }

  if (lenh === "khoa-anh") {
    if (!ghi) { console.error("khoa-anh cần --ghi <tệp> (đặt ngoài thư mục dự án)"); process.exit(2); }
    const dich = resolve(ghi);
    if (!relative(GOC_KHO, dich).startsWith("..")) { console.error("Đừng ghi danh sách khoá ảnh vào thư mục dự án: kho mã là kho công khai. Chọn một tệp ở ngoài, ví dụ ~/tourdao-xoa-lan-hai/khoa-anh.txt"); process.exit(2); }
    const dong = doc(CAU_KHOA_ANH.join("; ")).flat();
    writeFileSync(dich, dong.map((r) => `${r.kho}\t${r.khoa}`).join("\n") + (dong.length ? "\n" : ""));
    const theoKho = {};
    for (const r of dong) theoKho[r.kho] = (theoKho[r.kho] ?? 0) + 1;
    console.log(`Đã ghi ${dong.length} khoá tệp ảnh vào ${dich}`);
    console.log(`Theo kho: ${JSON.stringify(theoKho)}`);
    console.log("Giữ tệp này. Chỉ dọn tệp ảnh trong kho sau khi đã kiểm xong và chắc không cần khôi phục nữa (ADR-0245 Đ3 điều 4).");
    return;
  }

  // dem
  const ketQua = chupDem(doc, db);
  const { chot, bang: demBang } = ketQua;
  if (ghi) { writeFileSync(resolve(ghi), JSON.stringify(ketQua, null, 1) + "\n"); console.log(`Đã ghi lần đếm vào ${resolve(ghi)}`); }
  console.log("\n===== DÁN CHO AI (chỉ có số đếm, không có dữ liệu khách) =====");
  console.log(`Lúc: ${ketQua.luc} — D1 ${db}`);
  console.log(`Sáu số của chốt chặn: ${Object.entries(chot).map(([k, n]) => `${k}=${n}`).join(" ")}`);
  console.log(`Lược đồ: ${JSON.stringify(ketQua.luocDo)}`);
  console.log(`Vài bảng giữ lại: tài khoản ${demBang.staff}, hồ sơ ${demBang.pty_party}, dịch vụ ${demBang.catalog_item}, vé ${demBang.vdt_ticket}, lô vé ${demBang.vdt_batch}, nhật ký ${demBang.audit_log}`);
  if (so) {
    if (!existsSync(so)) { console.error(`Không thấy tệp đếm trước: ${so}`); process.exit(2); }
    const truoc = JSON.parse(readFileSync(so, "utf8"));
    const lech = soSanh(truoc, ketQua, sinhTepXoa({ tran: Object.fromEntries(Object.keys(CHOT).map((k) => [k, 0])) }).bangXoa);
    console.log(`So với lần đếm lúc ${truoc.luc}: nhật ký ${truoc.bang.audit_log} → ${demBang.audit_log}, sổ soát ${truoc.bang.bil_soat_tu_ghi} → ${demBang.bil_soat_tu_ghi} (hai bảng này chỉ xoá một phần)`);
    for (const l of lech) console.log(`  ✗ ${l}`);
    console.log(`KẾT LUẬN: ${lech.length === 0 ? "KHỚP — phần xoá về 0, phần giữ nguyên số dòng, lược đồ giống hệt" : `LỆCH ${lech.length} điều`}`);
    console.log("================================================================");
    process.exit(lech.length === 0 ? 0 : 1);
  }
  console.log("================================================================");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
