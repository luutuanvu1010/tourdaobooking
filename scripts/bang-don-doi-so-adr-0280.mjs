// LỆNH CHỈ ĐỌC cho chủ dự án — ADR-0280 tiêu chí 14 (kế hoạch 2026-12-22, việc 9): TRƯỚC khi phát hành bản 3.116, xem trên bản chạy thật
//   (1) các đơn đang mở bị đổi số đối tác còn nợ Tour Đảo — số cũ (công thức bản 3.115) và số mới (thêm tiền quầy nhà cung cấp đã xác nhận, thêm phần nộp vượt tiền đang giữ);
//   (2) số đơn thuộc hai nhóm của ADR-0280 Đ1 mục 9 (đơn của đối tác còn đi luật bán lẻ);
//   (3) số đơn đứng tên loại đối tác «Khách lẻ» và chúng thuộc nhóm nào.
// Chủ tự chạy; AI KHÔNG chạy lệnh nào trên bản chạy thật (CLAUDE.md §8). Đứng ở thư mục gốc kho tourdao-sales (nhánh có mã ADR-0280), gõ:
//   node scripts/bang-don-doi-so-adr-0280.mjs --db remote
// Lệnh CHỈ phát câu SELECT / WITH qua `wrangler d1 execute … --remote --command` (bộ nối bên dưới từ chối mọi câu khác, từ chối `batch`); không ghi gì lên cơ sở dữ liệu,
// không gọi máy chủ booking. Kết quả chỉ gồm mã đơn và số tiền — không tên khách, không số điện thoại, không email.
// Số được tính bằng CHÍNH hàm «Công nợ đại lý» của máy chủ (`congNoNhieuDon`, đóng gói bằng esbuild như khung thử) trên dữ liệu đọc về — không viết công thức thứ hai.
// Bài kiểm: src/don-doi-tac-theo-no-0280.test.ts (chạy `tinhBang` trên cơ sở dữ liệu thử; bộ nối chỉ đọc; cách điền tham số).
import { execFileSync } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const GOC = fileURLToPath(new URL("..", import.meta.url));
export const LOAI_KHACH_LE = "LD_MUA_MOI"; // loại đối tác «Khách lẻ» (ADR-0250, migration 0225)

/** Đơn đang mở: đã xác nhận, chưa «Hoàn thành» (gồm đơn chưa qua và đã qua bước chốt thứ nhất). Chỉ mã, cờ — không dữ liệu khách. */
export const CAU_DON_DANG_MO = `SELECT o.id, o.order_code AS ma, o.booker_party_id AS ben, (o.delivered_at IS NOT NULL) AS da_buoc,
  (o.company_collects_snapshot = 0 AND (SELECT s.party_id FROM v_stf_staff_label s WHERE s.id = o.staff_id) IS NOT o.booker_party_id) AS tat_khac_ben,
  EXISTS (SELECT 1 FROM v_pty_open_role r WHERE r.party_id = o.booker_party_id AND r.role_type_code = '${LOAI_KHACH_LE}') AS khach_le
  FROM orders o WHERE o.status = 'confirmed' AND o.completed_at IS NULL ORDER BY o.order_code`;

/** Điền tham số vào câu SQL tĩnh (`?N` hoặc `?` lần lượt) thành chữ SQL — chỉ chuỗi, số nguyên, null. Dấu nháy đơn trong chuỗi được nhân đôi. */
export function dienThamSo(sql, args) {
  const chu = (v) => {
    if (v === null || v === undefined) return "NULL";
    if (typeof v === "number" && Number.isFinite(v)) return String(v);
    if (typeof v === "string") return `'${v.replace(/'/g, "''")}'`;
    throw new Error(`tham số kiểu ${typeof v} không điền được`);
  };
  let thuTu = 0;
  return sql.replace(/\?(\d+)?/g, (_m, n) => {
    const i = n ? Number(n) - 1 : thuTu++;
    if (i >= args.length) throw new Error(`câu cần tham số thứ ${i + 1} mà chỉ có ${args.length}`);
    return chu(args[i]);
  });
}

/** KHUÔN câu (chưa điền tham số) có phải MỘT câu CHỈ ĐỌC không: mở đầu bằng SELECT / WITH, không có dấu chấm phẩy nối câu thứ hai. Tham số điền sau là chữ SQL đã bọc nháy. */
export const laCauDoc = (sql) => /^\s*(SELECT|WITH)\b/i.test(sql) && !/;\s*\S/.test(sql);

/**
 * Bộ nối giống D1 nhưng CHỈ ĐỌC: mỗi câu là một lần gọi `chay(sql)` (mặc định: wrangler). `batch`, `run`, và mọi câu không phải SELECT / WITH đều ném lỗi —
 * lệnh này không có đường nào ghi lên cơ sở dữ liệu.
 */
export function dbChiDoc(chay) {
  const doc = (sql, args) => {
    if (!laCauDoc(sql)) throw new Error(`Lệnh chỉ đọc từ chối câu: ${sql.slice(0, 80)}…`);
    return chay(dienThamSo(sql, args));
  };
  const cau = (sql, args) => ({
    bind: (...a) => cau(sql, a),
    all: async () => ({ results: doc(sql, args), success: true, meta: {} }),
    first: async (cot) => { const r = doc(sql, args)[0] ?? null; return r && cot ? r[cot] : r; },
    raw: async () => doc(sql, args).map((r) => Object.values(r)),
    run: async () => { throw new Error("Lệnh chỉ đọc: không có câu ghi."); },
  });
  return { prepare: (sql) => cau(sql, []), batch: async () => { throw new Error("Lệnh chỉ đọc: không chạy lô ghi."); }, exec: async () => { throw new Error("Lệnh chỉ đọc."); } };
}

/** Một câu đọc qua wrangler (`--remote` hoặc `--local`), trả các dòng kết quả. */
export function chayWrangler(noi) {
  return (sql) => {
    const out = execFileSync("npx", ["wrangler", "d1", "execute", "tourdao-sales-db", `--${noi}`, "--json", "--command", sql], { cwd: GOC, encoding: "utf8", env: { ...process.env, CI: "1" }, stdio: ["ignore", "pipe", "pipe"], maxBuffer: 256 * 1024 * 1024 });
    const kq = JSON.parse(out);
    if (!Array.isArray(kq) || kq.length !== 1 || !Array.isArray(kq[0].results)) throw new Error("wrangler trả kết quả lạ");
    return kq[0].results;
  };
}

/** Đóng gói hàm «Công nợ đại lý» của máy chủ (cùng cách với khung thử: esbuild, mô-đun runtime của Worker trỏ về lớp giả). */
export async function napCongNo() {
  const esbuild = await import("esbuild");
  const gia = { name: "cloudflare-workers-gia", setup(b) { b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: resolve(GOC, "tests/audit/cloudflare-workers-gia.mjs") })); } };
  const built = await esbuild.build({
    stdin: { contents: 'export { congNoNhieuDon } from "./modules/billing/cong-no-dai-ly";', resolveDir: resolve(GOC, "src"), loader: "ts" },
    bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false, logLevel: "silent", plugins: [gia],
  });
  return import(`data:text/javascript;base64,${Buffer.from(`${built.outputFiles[0].text}\n//# sourceURL=cong-no-dai-ly-goi.mjs\n`).toString("base64")}`);
}

const LO = 100;
/**
 * Tính bảng trên một cơ sở dữ liệu kiểu D1 (thật qua `dbChiDoc`, hoặc cơ sở dữ liệu thử). `congNoNhieuDon` = hàm của máy chủ.
 * `nhom`: "cong-no" (đi luật công nợ — ADR-0280 Đ1 mục 1), "muc-9-ban-chup" (đơn của đối tác, bản chụp hoa hồng không ghi đúng một bên hưởng trùng bên đặt),
 * "muc-9-dau-tat" (đơn mang dấu Tắt của ADR-0178 mà người lập không phải bên đặt — đơn rơi vào cả hai nhóm được đếm ở nhóm này), "khong-dai-ly".
 */
export async function tinhBang(db, congNoNhieuDon) {
  const don = (await db.prepare(CAU_DON_DANG_MO).all()).results;
  const kq = new Map();
  for (let i = 0; i < don.length; i += LO) { // từng lô nhỏ: mỗi câu đọc đi qua một dòng lệnh, không để danh sách mã đơn quá dài
    const lo = don.slice(i, i + LO).map((d) => ({ id: d.id, booker_party_id: d.ben ?? null, status: "confirmed" }));
    for (const [id, x] of await congNoNhieuDon(db, lo, { kemLuatCongNo: true, kemThanhPhan: true })) kq.set(id, x);
  }
  const dong = don.map((d) => {
    const x = kq.get(d.id);
    const khachLe = Number(d.khach_le) === 1;
    const daBuoc = Number(d.da_buoc) === 1;
    if (!x || !x.phieu) return { ma: d.ma, daBuoc, khachLe, nhom: "khong-dai-ly", cu: null, moi: null, quay: 0, nopVuot: 0 };
    const tp = x.thanhPhanMoi ?? { quay: 0, nopVuot: 0 };
    const nhom = x.luatCongNo ? "cong-no" : Number(d.tat_khac_ben) === 1 ? "muc-9-dau-tat" : "muc-9-ban-chup";
    return { ma: d.ma, daBuoc, khachLe, nhom, cu: x.phieu.conLai + tp.quay + tp.nopVuot, moi: x.phieu.conLai, quay: tp.quay, nopVuot: tp.nopVuot };
  });
  const dem = (f) => dong.filter(f).length;
  return {
    dong,
    doiSo: dong.filter((d) => d.cu !== null && d.cu !== d.moi),
    tong: { dangMo: dong.length, congNo: dem((d) => d.nhom === "cong-no"), muc9BanChup: dem((d) => d.nhom === "muc-9-ban-chup"), muc9DauTat: dem((d) => d.nhom === "muc-9-dau-tat"), khongDaiLy: dem((d) => d.nhom === "khong-dai-ly") },
    khachLe: { tong: dem((d) => d.khachLe), congNo: dem((d) => d.khachLe && d.nhom === "cong-no"), muc9: dem((d) => d.khachLe && d.nhom.startsWith("muc-9")), khongDaiLy: dem((d) => d.khachLe && d.nhom === "khong-dai-ly") },
  };
}

const dong = (n) => `${n < 0 ? "−" : ""}${String(Math.abs(Math.trunc(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} ₫`;

/** Bảng lời thường để chủ đọc (và dán lại cho phiên thi công). */
export function inBang(b) {
  const out = [];
  out.push(`ĐƠN ĐANG MỞ (đã xác nhận, chưa Hoàn thành): ${b.tong.dangMo} đơn`);
  out.push(`  đi luật công nợ (số chính là số đối tác còn nợ Tour Đảo): ${b.tong.congNo}`);
  out.push(`  nhóm còn đi luật bán lẻ — bản chụp hoa hồng không ghi đúng một bên hưởng trùng bên đặt: ${b.tong.muc9BanChup}`);
  out.push(`  nhóm còn đi luật bán lẻ — đơn mang dấu Tắt mà người lập không phải bên đặt: ${b.tong.muc9DauTat}`);
  out.push(`  không phải đơn của đối tác (đơn khách lẻ kiểu cũ): ${b.tong.khongDaiLy}`);
  out.push("");
  out.push(`ĐƠN ĐỨNG TÊN «KHÁCH LẺ»: ${b.khachLe.tong} đơn — đi luật công nợ ${b.khachLe.congNo}, thuộc hai nhóm còn đi luật bán lẻ ${b.khachLe.muc9}, không phải đơn của đối tác ${b.khachLe.khongDaiLy}`);
  out.push("");
  out.push(`ĐƠN BỊ ĐỔI SỐ NỢ KHI PHÁT HÀNH: ${b.doiSo.length} đơn`);
  if (b.doiSo.length > 0) out.push("  mã đơn | đã qua bước chốt | số nợ cũ | số nợ mới | do tiền quầy đã xác nhận | do phần nộp vượt tiền đang giữ | cửa mở vé (vế công nợ)");
  for (const d of b.doiSo) {
    const ve = !d.daBuoc && d.cu > 0 && d.moi <= 0 ? "có thể mở sớm hơn" : "không đổi";
    out.push(`  ${d.ma} | ${d.daBuoc ? "rồi" : "chưa"} | ${dong(d.cu)} | ${dong(d.moi)} | ${dong(d.quay)} | ${dong(d.nopVuot)} | ${ve}`);
  }
  out.push("");
  out.push("Số âm = Tour Đảo cần trả lại đối tác. Lệnh này chỉ đọc, không ghi gì.");
  return out.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf("--db");
  const noi = i > 0 ? process.argv[i + 1] : "";
  if (!["local", "remote"].includes(noi)) {
    console.error("Dùng: node scripts/bang-don-doi-so-adr-0280.mjs --db remote   (chỉ đọc; chủ dự án tự chạy)");
    process.exit(1);
  }
  try {
    const { congNoNhieuDon } = await napCongNo();
    console.log(inBang(await tinhBang(dbChiDoc(chayWrangler(noi)), congNoNhieuDon)));
  } catch (e) {
    console.error(`Không chạy được (không phải «không có đơn nào»): ${e instanceof Error ? e.message.slice(0, 600) : e}`);
    process.exit(2);
  }
}
