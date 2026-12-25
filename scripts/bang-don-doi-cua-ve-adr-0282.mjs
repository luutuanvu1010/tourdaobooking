// LỆNH CHỈ ĐỌC cho chủ dự án — ADR-0282 (cửa mở vé và hạn mức trả sau chỉ xét số nợ với Tour Đảo), mục «Chuyển tiếp»: TRƯỚC khi phát hành, xem trên bản chạy thật
//   (1) đơn đang mở (đã xác nhận, chưa «Hoàn thành») của đối tác đổi kết quả mở vé: đang khoá thành mở, hoặc đang mở thành khoá;
//   (2) đối tác có hạn mức khả dụng nằm giữa hai cách đo, xét theo cỡ các đơn đang mở của chính họ (đo theo giá bán cộng phí đưa đón thì không đủ, đo theo số đối tác trả Công ty thì đủ).
// Chủ tự chạy; AI KHÔNG chạy lệnh nào trên bản chạy thật (CLAUDE.md §8). Đứng ở thư mục gốc kho (nhánh có mã ADR-0282), gõ:
//   node scripts/bang-don-doi-cua-ve-adr-0282.mjs --db remote
// Chỉ phát câu SELECT / WITH qua `wrangler d1 execute … --command` (cùng khoá `laCauDoc` của scripts/bang-don-doi-so-adr-0280.mjs; `batch`, `run`, `exec` ném lỗi). Kết quả chỉ có mã đơn,
// tên TỔ CHỨC và số tiền — không tên người, không số điện thoại, không email. Số và kết quả vé tính bằng CHÍNH hàm máy chủ (`tienDonVe`, `thuDu`, `noCacBenDat`); kết quả «trước» là cùng
// hàm `thuDu` khi bỏ số nợ của Phiếu (đúng phép so trước ADR-0282). Bài kiểm: src/bang-don-doi-cua-ve-adr-0282.test.ts.
import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { dienThamSo, laCauDoc } from "./bang-don-doi-so-adr-0280.mjs";

const GOC = fileURLToPath(new URL("..", import.meta.url));
/** Số lời gọi wrangler cùng lúc, và số đơn xét cùng lúc: đủ nhanh cho vài chục đơn mà không dồn máy. */
const SONG_SONG = 8;

/** Đơn đang mở có bên đặt, không ở Thùng rác. Tên chỉ lấy khi bên đặt là TỔ CHỨC. */
export const CAU_DON_DANG_MO = `SELECT o.id, o.order_code AS ma, o.booker_party_id AS ben, COALESCE(o.transfer_fee_on_booker, 0) AS doi_tac_tra_phi,
  (SELECT p.display_name FROM pty_party p WHERE p.id = o.booker_party_id AND p.party_kind = 'ORGANIZATION') AS to_chuc
  FROM orders o WHERE o.status = 'confirmed' AND o.completed_at IS NULL AND o.booker_party_id IS NOT NULL
  AND NOT EXISTS (SELECT 1 FROM v_ord_order_trash x WHERE x.order_id = o.id) ORDER BY o.order_code`;

async function theoNhom(ds, viec) {
  const ra = new Array(ds.length);
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(SONG_SONG, ds.length) }, async () => { while (i < ds.length) { const k = i++; ra[k] = await viec(ds[k]); } }));
  return ra;
}

/** Bộ nối giống D1, CHỈ ĐỌC, bất đồng bộ; câu y hệt trong một lần chạy chỉ đọc một lần. `chay(sql)` trả Promise các dòng. */
export function dbChiDocNhanh(chay) {
  const nho = new Map();
  const doc = async (sql, args) => {
    if (!laCauDoc(sql)) throw new Error(`Lệnh chỉ đọc từ chối câu: ${sql.slice(0, 80)}…`);
    const cau = dienThamSo(sql, args);
    if (!nho.has(cau)) nho.set(cau, chay(cau));
    return (await nho.get(cau)).map((r) => ({ ...r }));
  };
  const cau = (sql, args) => ({
    bind: (...a) => cau(sql, a),
    all: async () => ({ results: await doc(sql, args), success: true, meta: {} }),
    first: async (cot) => { const r = (await doc(sql, args))[0] ?? null; return r && cot ? r[cot] : r; },
    raw: async () => (await doc(sql, args)).map((r) => Object.values(r)),
    run: async () => { throw new Error("Lệnh chỉ đọc: không có câu ghi."); },
  });
  return { prepare: (sql) => cau(sql, []), batch: async () => { throw new Error("Lệnh chỉ đọc: không chạy lô ghi."); }, exec: async () => { throw new Error("Lệnh chỉ đọc."); } };
}

function chayWrangler(noi) {
  const goi = promisify(execFile);
  let dang = 0;
  const cho = [];
  return async (sql) => {
    if (dang >= SONG_SONG) await new Promise((r) => cho.push(r)); else dang++;
    try {
      const { stdout } = await goi("npx", ["wrangler", "d1", "execute", "tourdao-sales-db", `--${noi}`, "--json", "--command", sql], { cwd: GOC, encoding: "utf8", env: { ...process.env, CI: "1" }, maxBuffer: 256 * 1024 * 1024 });
      const kq = JSON.parse(stdout);
      if (!Array.isArray(kq) || kq.length !== 1 || !Array.isArray(kq[0].results)) throw new Error("wrangler trả kết quả lạ");
      return kq[0].results;
    } catch (e) {
      // `--json` in lý do lỗi ra stdout: đưa lý do lên trước, không để chìm sau câu SQL (đã gặp 25/12/2026).
      if (typeof e?.stdout === "string") throw new Error(`wrangler lỗi: ${e.stdout.trim().slice(0, 500) || e.stderr?.trim().slice(0, 500) || "không có lời báo"}`);
      throw e;
    } finally {
      const ke = cho.shift();
      if (ke) ke(); else dang--;
    }
  };
}

/** Đóng gói đúng hàm của máy chủ (esbuild, như khung thử). */
export async function napHam() {
  const esbuild = await import("esbuild");
  const gia = { name: "cloudflare-workers-gia", setup(b) { b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: resolve(GOC, "tests/audit/cloudflare-workers-gia.mjs") })); } };
  const built = await esbuild.build({
    stdin: { contents: `export { tienDonVe } from "./modules/billing/dat-coc"; export { thuDu } from "./modules/ve-dien-tu/rules.ts"; export { hanMucMoiBen, noCacBenDat } from "./modules/billing/tra-sau"; export { congNoNhieuDon } from "./modules/billing/cong-no-dai-ly"; export { vnToday } from "./shared/vn-date.ts";`, resolveDir: resolve(GOC, "src"), loader: "ts" },
    bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false, logLevel: "silent", plugins: [gia],
  });
  return import(`data:text/javascript;base64,${Buffer.from(`${built.outputFiles[0].text}\n//# sourceURL=cua-ve-goi.mjs\n`).toString("base64")}`);
}

/** Tính bảng trên một cơ sở dữ liệu kiểu D1. `ham` = `napHam()`. `khongDoc`: đơn không đọc được số tiền (phải in ra, không coi là «không đổi»). */
export async function tinhBang(db, ham, bayGio = new Date()) {
  const don = (await db.prepare(CAU_DON_DANG_MO).all()).results;
  const tien = await theoNhom(don, (d) => ham.tienDonVe(db, d.id));
  const doi = [];
  const khongDoc = [];
  let cuaDoiTac = 0;
  for (const [i, d] of don.entries()) {
    const t = tien[i];
    if (t === null) { khongDoc.push(d.ma); continue; }
    if (!t.congNoDoiTac) continue;
    cuaDoiTac++;
    if (t.traSau) continue; // đơn Trả sau: cửa vé theo hạn trả, ADR-0282 không đổi
    const truoc = ham.thuDu({ ...t, congNoDoiTac: null });
    const sau = ham.thuDu(t);
    if (truoc !== sau) doi.push({ ma: d.ma, toChuc: d.to_chuc ?? null, truoc, sau, no: t.congNoDoiTac.conLai, giaBan: t.phaiThu });
  }
  // Cách đo hạn mức TRƯỚC ADR-0282 là giá bán CỘNG đủ phí đưa đón, kể cả phí do đối tác trả (ADR-0251 Q1 mục 6). `phaiThu` của đơn đối tác trả phí không gồm phí ⇒ cộng lại từ dòng phí của Phiếu.
  const coPhieu = don.filter((_, i) => tien[i]?.congNoDoiTac);
  const phieu = coPhieu.length ? await ham.congNoNhieuDon(db, coPhieu.map((d) => ({ id: d.id, booker_party_id: d.ben, status: "confirmed" }))) : new Map();
  const doCu = (d, t) => t.phaiThu + (Number(d.doi_tac_tra_phi) === 1 ? phieu.get(d.id).phieu.phiDong.reduce((s, x) => s + x.tien, 0) : 0);
  const homNay = ham.vnToday(bayGio);
  const han = await ham.hanMucMoiBen(db, homNay);
  const ben = [...han.keys()];
  const no = ben.length ? await ham.noCacBenDat(db, ben, bayGio.toISOString()) : new Map();
  const giua = [];
  for (const b of ben) {
    const khaDung = han.get(b).hanMuc - no.get(b).tongHanMuc;
    const cua = don.map((d, i) => ({ d, t: tien[i] })).filter((x) => x.d.ben === b && x.t?.congNoDoiTac);
    const trung = cua.filter(({ d, t }) => t.congNoDoiTac.tong <= khaDung && khaDung < doCu(d, t));
    if (trung.length > 0) giua.push({ toChuc: cua[0].d.to_chuc ?? null, khaDung, don: trung.map(({ d, t }) => ({ ma: d.ma, doCu: doCu(d, t), doiTacTra: t.congNoDoiTac.tong })) });
  }
  return { dangMo: don.length, cuaDoiTac, doi, khongDoc, coHanMuc: ben.length, giua };
}

const dong = (n) => `${n < 0 ? "−" : ""}${String(Math.abs(Math.trunc(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} ₫`;
const ten = (t) => t ?? "(đối tác cá nhân)";

/** Bảng lời thường để chủ đọc. */
export function inBang(b) {
  const out = [];
  out.push(`ĐƠN ĐANG MỞ CÓ BÊN ĐẶT: ${b.dangMo} đơn, trong đó ${b.cuaDoiTac} đơn của đối tác`);
  for (const [nhan, sau] of [["VÉ ĐANG KHOÁ, SẼ MỞ (đối tác đã trả đủ Tour Đảo)", true], ["VÉ ĐANG MỞ, SẼ KHOÁ (đối tác còn nợ Tour Đảo)", false]]) {
    const ds = b.doi.filter((d) => d.sau === sau);
    out.push(`${nhan}: ${ds.length} đơn`);
    for (const d of ds) out.push(`  ${d.ma} | ${ten(d.toChuc)} | đối tác còn nợ ${dong(d.no)} | giá bán ${dong(d.giaBan)}`);
  }
  if (b.khongDoc.length > 0) out.push(`KHÔNG ĐỌC ĐƯỢC SỐ TIỀN (chưa biết có đổi không): ${b.khongDoc.join(", ")}`);
  out.push("");
  out.push(`ĐỐI TÁC ĐANG CÓ HẠN MỨC: ${b.coHanMuc}; phần còn dùng được nằm giữa hai cách đo: ${b.giua.length}`);
  for (const g of b.giua) out.push(`  ${ten(g.toChuc)} | còn dùng được ${dong(g.khaDung)} | đơn cỡ như ${g.don.map((d) => `${d.ma} (cách cũ đo ${dong(d.doCu)}, cách mới đo ${dong(d.doiTacTra)})`).join("; ")}: trước không trả sau được, nay được và bắt buộc trả sau khi đối tác tự lập`);
  out.push("");
  out.push("Số âm = Tour Đảo nợ lại đối tác. Lệnh này chỉ đọc, không ghi gì.");
  return out.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf("--db");
  const noi = i > 0 ? process.argv[i + 1] : "";
  if (!["local", "remote"].includes(noi)) {
    console.error("Dùng: node scripts/bang-don-doi-cua-ve-adr-0282.mjs --db remote   (chỉ đọc; chủ dự án tự chạy)");
    process.exit(1);
  }
  try {
    console.log(inBang(await tinhBang(dbChiDocNhanh(chayWrangler(noi)), await napHam())));
  } catch (e) {
    console.error(`Không chạy được (không phải «không có đơn nào»): ${e instanceof Error ? e.message.slice(0, 800) : e}`);
    process.exit(2);
  }
}
