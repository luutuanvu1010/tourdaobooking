// LỆNH CHỈ ĐỌC cho chủ dự án — ADR-0283, mục «Chuyển tiếp» (đề xuất B mục 9; lát L9 của kế hoạch): TRƯỚC khi phát hành và trước khi đặt ngày bắt đầu, xem trên bản chạy thật
//   (1) đơn đã xác nhận chưa qua bước chốt (giữ luật sổ cũ tới khi xong), theo ngày đi trước và từ ngày `--ngay`, ngày đi xa nhất; trong đó bao nhiêu đơn có tiền khách trả phía đối tác trong sổ,
//       có khoản nộp đang chờ, có tiền phía Tour Đảo thu hộ, chưa có dòng nào của phía đối tác (diện chuyển được sang luật mới nếu chủ đổi sang lối (c));
//   (2) số đơn thuộc hai nhóm của ADR-0280 Đ1 mục 9;
//   (3) nháp «Trả lúc check-in» của đối tác: sau khi đặt ngày bắt đầu, người lập phải xem lại số nhờ thu hộ rồi mới xác nhận được.
// Chủ tự chạy; AI chỉ chạy `--db local` (CLAUDE.md §8). Đứng ở thư mục gốc kho (nhánh có mã ADR-0283), gõ:
//   node scripts/bang-don-dang-mo-adr-0283.mjs --db remote --ngay 2027-01-01
// `--ngay` = ngày phát hành hoặc ngày bắt đầu dự kiến; vắng thì lấy hôm nay (giờ Việt Nam). Chạy được khi cơ sở dữ liệu CHƯA có migration của ADR-0283 (đúng lúc cần chạy).
// Chỉ phát câu SELECT / WITH qua `wrangler d1 execute … --command` (bộ nối của scripts/bang-don-doi-so-adr-0280.mjs từ chối câu khác). Kết quả chỉ có mã đơn, ngày, số đếm và số tiền: không tên,
// không số điện thoại, không email. Hai nhóm ở (2) tính bằng `tinhBang` của lệnh đó (chính hàm «Công nợ đại lý» của máy chủ); «đối tác trả phí» ở (3) là chính vị từ của câu xác nhận.
// Bài kiểm: src/bang-don-dang-mo-adr-0283.test.ts.
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chayWrangler, dbChiDoc, tinhBang as tinhBang0280 } from "./bang-don-doi-so-adr-0280.mjs";

const GOC = fileURLToPath(new URL("..", import.meta.url));

/** Cơ sở dữ liệu đã có migration của ADR-0283 chưa: hỏi tên view công bố dấu, không đoán theo số migration. */
export const CAU_DA_CO_DAU = "SELECT count(*) AS n FROM sqlite_master WHERE type = 'view' AND name = 'v_ord_so_luong_a'";

/** Khoản thu còn hiệu lực do phía Tour Đảo cầm hoặc nhận (nhân viên, Công ty). */
const HIEU_LUC = "r.kind_code = 'CUSTOMER_PAYMENT' AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)";
/** Đơn đã xác nhận, chưa qua bước chốt, không ở Thùng rác (đơn đã theo luật mới bỏ ra ở `tinhBang`, bằng hàm hỏi dấu của máy chủ). «Phía Tour Đảo» gồm cả nhân viên là người của tổ chức đặt đơn. */
export const CAU_DON_DANG_MO_0283 = `SELECT o.id, o.order_code AS ma, COALESCE(o.transfer_fee_on_booker, 0) AS doi_tac, (SELECT MAX(s.depart_date) FROM order_service s WHERE s.order_id = o.id) AS ngay_di,
  EXISTS (SELECT 1 FROM bil_payment_receipt r WHERE r.order_id = o.id AND ${HIEU_LUC} AND (r.collector_role_code = 'BOOKER' OR r.collector_party_id = o.booker_party_id)) AS thu_doi_tac,
  EXISTS (SELECT 1 FROM bil_debt_line l WHERE l.order_id = o.id AND l.kind_code = 'HELD' AND l.debtor_party_id = o.booker_party_id AND l.reverses_line_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_debt_line x WHERE x.reverses_line_id = l.id)) AS giu_ho,
  EXISTS (SELECT 1 FROM bil_agent_remittance a WHERE a.order_id = o.id AND a.status_code = 'PENDING') AS nop_cho,
  EXISTS (SELECT 1 FROM bil_payment_receipt r WHERE r.order_id = o.id AND ${HIEU_LUC} AND r.collector_role_code IN ('STAFF', 'COMPANY') AND r.collector_party_id IS NOT o.booker_party_id) AS thu_tour_dao,
  EXISTS (SELECT 1 FROM bil_debt_line l WHERE l.order_id = o.id AND l.kind_code <> 'PHI_DUA_DON' AND o.booker_party_id IN (l.debtor_party_id, l.creditor_party_id)) AS dong_doi_tac
  FROM orders o WHERE o.status = 'confirmed' AND o.delivered_at IS NULL AND o.completed_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM v_ord_order_trash t WHERE t.order_id = o.id) ORDER BY o.order_code`;
/** Nháp «Trả lúc check-in» có bên đặt là «đối tác trả phí» (`benDatTraPhi` = vị từ của câu xác nhận). `coDau`: chỉ nháp chưa ai xem số nhờ thu hộ (đúng điều kiện trigger chặn). */
export const cauNhapCheckin = (coDau, benDatTraPhi) => `SELECT o.order_code AS ma, (SELECT MAX(s.depart_date) FROM order_service s WHERE s.order_id = o.id) AS ngay_di,
  EXISTS (SELECT 1 FROM ord_confirm_request y WHERE y.order_id = o.id AND y.decided_at IS NULL) AS cho_duyet
  FROM orders o WHERE o.status = 'draft' AND EXISTS (SELECT 1 FROM v_ord_tra_luc_checkin c WHERE c.order_id = o.id) AND ${benDatTraPhi("o.booker_party_id")}
  AND NOT EXISTS (SELECT 1 FROM v_ord_order_trash t WHERE t.order_id = o.id)${coDau ? " AND o.collect_on_behalf_amount = 0 AND o.collect_on_behalf_reviewed = 0" : ""} ORDER BY o.order_code`;

/** Hàm máy chủ hỏi view dấu của ADR-0283; cơ sở dữ liệu chưa có view thì mọi đơn đều là luật cũ ⇒ trả rỗng thay vì hỏng. Mọi câu khác đi thẳng. */
export function dbTruocMigration(db) {
  const rong = { all: async () => ({ results: [], success: true, meta: {} }), first: async () => null, raw: async () => [] };
  return { ...db, prepare: (sql) => (/\bv_ord_so_luong_a\b/.test(sql) ? { ...rong, bind: () => rong } : db.prepare(sql)) };
}

/** Đóng gói đúng hàm và vị từ của máy chủ (esbuild, như khung thử). */
export async function napHam() {
  const esbuild = await import("esbuild");
  const gia = { name: "cloudflare-workers-gia", setup(b) { b.onResolve({ filter: /^cloudflare:workers$/ }, () => ({ path: resolve(GOC, "tests/audit/cloudflare-workers-gia.mjs") })); } };
  const built = await esbuild.build({
    stdin: { contents: 'export { congNoNhieuDon } from "./modules/billing/cong-no-dai-ly"; export { donLuatMoiTrong } from "./modules/billing/so-luong-a-repo.ts"; export { VE_BEN_DAT_HUONG } from "./modules/orders/chang-hanh-khach-repo"; export { vnToday } from "./shared/vn-date.ts";', resolveDir: resolve(GOC, "src"), loader: "ts" },
    bundle: true, format: "esm", platform: "neutral", target: "es2022", write: false, logLevel: "silent", plugins: [gia],
  });
  return import(`data:text/javascript;base64,${Buffer.from(`${built.outputFiles[0].text}\n//# sourceURL=don-dang-mo-goi.mjs\n`).toString("base64")}`);
}

/** Tính bảng trên một cơ sở dữ liệu kiểu D1. `ngay` = mốc chia trước / từ ngày. */
export async function tinhBang(db, ham, ngay) {
  const coDau = Number((await db.prepare(CAU_DA_CO_DAU).first()).n) === 1;
  const doc = coDau ? db : dbTruocMigration(db);
  const tatCa = (await db.prepare(CAU_DON_DANG_MO_0283).all()).results;
  const luatMoi = await ham.donLuatMoiTrong(doc, tatCa.map((d) => d.id));
  const don = tatCa.filter((d) => !luatMoi.has(d.id));
  const nhap = (await db.prepare(cauNhapCheckin(coDau, ham.VE_BEN_DAT_HUONG)).all()).results;
  const nhom = new Map((await tinhBang0280(doc, ham.congNoNhieuDon)).dong.map((d) => [d.ma, d.nhom]));
  const co = (x) => Number(x) === 1;
  const dong = don.map((d) => ({
    ma: d.ma, ngayDi: d.ngay_di ?? null, doiTac: co(d.doi_tac), truoc: d.ngay_di !== null && d.ngay_di < ngay, phiaDoiTac: co(d.thu_doi_tac) || co(d.giu_ho), nopCho: co(d.nop_cho), thuTourDao: co(d.thu_tour_dao),
    chuaCoDongDoiTac: co(d.doi_tac) && !co(d.dong_doi_tac) && !co(d.thu_doi_tac), muc9: nhom.get(d.ma) === "muc-9-ban-chup" ? "ban-chup" : nhom.get(d.ma) === "muc-9-dau-tat" ? "dau-tat" : null,
  }));
  return { ngay, coDau, dong, nhap: nhap.map((n) => ({ ma: n.ma, ngayDi: n.ngay_di ?? null, choDuyet: co(n.cho_duyet) })) };
}

const ngayVN = (s) => (s === null ? "chưa có" : s.split("-").reverse().join("/"));
/** Bảng lời thường để chủ đọc. */
export function inBang(b) {
  const out = [];
  const ds = (ten, cac) => { out.push(`  ${ten}: ${cac.length}${cac.length > 0 ? ` (${cac.map((d) => d.ma).join(", ")})` : ""}`); };
  const cua = b.dong.filter((d) => d.doiTac);
  const xaNhat = b.dong.reduce((m, d) => (d.ngayDi !== null && (m === null || d.ngayDi > m) ? d.ngayDi : m), null);
  out.push(`ĐƠN ĐÃ XÁC NHẬN, CHƯA QUA BƯỚC «ĐỐI TÁC ĐÃ TRẢ ĐỦ» (giữ cách ghi sổ cũ tới khi xong): ${b.dong.length} đơn, trong đó ${cua.length} đơn của đối tác`);
  out.push(`  ngày đi trước ${ngayVN(b.ngay)}: ${b.dong.filter((d) => d.truoc).length}; từ ${ngayVN(b.ngay)} trở đi: ${b.dong.filter((d) => !d.truoc && d.ngayDi !== null).length}; ngày đi xa nhất: ${ngayVN(xaNhat)}`);
  ds("sổ đang có tiền khách trả phía đối tác", b.dong.filter((d) => d.phiaDoiTac));
  ds("có khoản nộp đang chờ Kế toán", b.dong.filter((d) => d.nopCho));
  ds("có tiền khách do phía Tour Đảo thu", b.dong.filter((d) => d.thuTourDao));
  ds("của đối tác mà sổ chưa có dòng nào của phía đối tác, trừ phí đưa đón", b.dong.filter((d) => d.chuaCoDongDoiTac));
  out.push("ĐƠN CÒN THEO LUẬT GIÁ BÁN LẺ (hai nhóm của quyết định 0280)");
  ds("hoa hồng không ghi đúng một bên trùng bên đặt", b.dong.filter((d) => d.muc9 === "ban-chup"));
  ds("đơn kênh thu Tắt mà người lập không phải bên đặt", b.dong.filter((d) => d.muc9 === "dau-tat"));
  out.push(`NHÁP «TRẢ LÚC CHECK-IN» CỦA ĐỐI TÁC, PHẢI XEM LẠI SỐ NHỜ THU HỘ KHI ĐẶT NGÀY BẮT ĐẦU: ${b.nhap.length} nháp`);
  for (const n of b.nhap) out.push(`  ${n.ma} | ngày đi ${ngayVN(n.ngayDi)}${n.choDuyet ? " | đang chờ văn phòng xác nhận: trả lại người lập để xem số" : ""}`);
  out.push("");
  out.push(`${b.coDau ? "Cơ sở dữ liệu đã có phần đổi của quyết định 0283; đơn đã theo cách ghi sổ mới không nằm trong bảng." : "Cơ sở dữ liệu chưa có phần đổi của quyết định 0283."} Không tính đơn trong Thùng rác. Lệnh này chỉ đọc, không ghi gì.`);
  return out.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const lay = (co) => { const i = process.argv.indexOf(co); return i > 0 ? process.argv[i + 1] : undefined; };
  const noi = lay("--db");
  const ngay = lay("--ngay");
  if (!["local", "remote"].includes(noi) || (ngay !== undefined && !/^\d{4}-\d{2}-\d{2}$/.test(ngay))) {
    console.error("Dùng: node scripts/bang-don-dang-mo-adr-0283.mjs --db remote [--ngay YYYY-MM-DD]   (chỉ đọc; chủ dự án tự chạy)");
    process.exit(1);
  }
  try {
    const ham = await napHam();
    console.log(inBang(await tinhBang(dbChiDoc(chayWrangler(noi)), ham, ngay ?? ham.vnToday(new Date()))));
  } catch (e) {
    console.error(`Không chạy được (không phải «không có đơn nào»): ${e instanceof Error ? e.message.slice(0, 600) : e}`);
    process.exit(2);
  }
}
