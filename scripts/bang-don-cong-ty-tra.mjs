// LỆNH CHỈ ĐỌC cho chủ dự án — ADR-0290 (26/12/2026): TRƯỚC khi phát hành bản 3.121, xem trên bản chạy thật những đơn của đối tác theo CÁCH CŨ đã có khoản «Công ty trả», và Công nợ còn lại
// trên Phiếu của chúng trước và sau khi phát hành. Đơn không có trong bảng thì Phiếu không đổi số nào.
// Chủ tự chạy; AI KHÔNG chạy lệnh nào trên bản chạy thật (CLAUDE.md §8). Đứng ở thư mục gốc kho tourdao-sales (nhánh có bản 3.121), gõ:
//   node scripts/bang-don-cong-ty-tra.mjs --db remote
// Lệnh CHỈ phát câu SELECT / WITH (bộ nối `dbChiDoc` của scripts/bang-don-doi-so-adr-0280.mjs từ chối mọi câu khác); không ghi gì. Kết quả chỉ có mã đơn, tên TỔ CHỨC đối tác, số tiền —
// không tên người, không số điện thoại, không email. Số tính bằng CHÍNH hàm «Công nợ đại lý» của máy chủ. Bài kiểm: src/cong-ty-tra-don-cach-cu.test.ts.
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chayWrangler, dbChiDoc, napCongNo } from "./bang-don-doi-so-adr-0280.mjs";

/** Đơn có ít nhất một dòng «Công ty trả» ghi trực tiếp cho bên đặt, kể cả lần trả về sau bị huỷ. Tên chỉ lấy khi bên đặt là TỔ CHỨC.
 * Đơn theo cách ghi sổ mới cũng ra ở câu này; `tinhBang` bỏ chúng theo câu trả lời của máy chủ (`congTyTra` chỉ có ở đơn cách cũ), không tự hỏi cột dấu. */
export const CAU_DON_CO_TRA = `SELECT o.id, o.order_code AS ma, o.booker_party_id AS ben, o.status, (o.completed_at IS NOT NULL) AS xong,
  (SELECT p.display_name FROM pty_party p WHERE p.id = o.booker_party_id AND p.party_kind = 'ORGANIZATION') AS to_chuc
  FROM orders o WHERE EXISTS (SELECT 1 FROM bil_debt_line l JOIN bil_posting g ON g.id = l.posting_id
    WHERE l.order_id = o.id AND l.kind_code = 'SETTLEMENT' AND g.kind_code = 'SETTLEMENT' AND l.reverses_line_id IS NULL AND l.debtor_party_id = o.booker_party_id
      AND l.creditor_party_id IN (SELECT party_id FROM v_pty_owner_company)) ORDER BY o.order_code`;

const LO = 100;
/** `coPhieu` false: đơn đã huỷ — không có Phiếu nên không có số nào đổi. */
export async function tinhBang(db, congNoNhieuDon) {
  const don = (await db.prepare(CAU_DON_CO_TRA).all()).results;
  const dong = [];
  for (let i = 0; i < don.length; i += LO) {
    const lo = don.slice(i, i + LO);
    const kq = await congNoNhieuDon(db, lo.map((d) => ({ id: d.id, booker_party_id: d.ben ?? null, status: d.status })), { kemCongTyTra: true });
    for (const d of lo) {
      const x = kq.get(d.id);
      if (!x?.congTyTra) continue; // đơn theo cách ghi sổ mới, hoặc không phải đơn đại lý: ADR-0290 không đụng
      const co = d.status === "confirmed";
      dong.push({ ma: d.ma, toChuc: d.to_chuc ?? null, xong: Number(d.xong) === 1, coPhieu: co, daTraLai: co ? x.congTyTra.daTraLai : null, truoc: co ? x.congTyTra.conLaiTruoc : null, sau: co ? x.phieu.conLai : null });
    }
  }
  return { dong, doiSo: dong.filter((d) => d.truoc !== d.sau) };
}

const tien = (n) => `${n < 0 ? "−" : ""}${String(Math.abs(Math.trunc(n))).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} ₫`;
export function inBang(b) {
  const out = [`ĐƠN CÁCH CŨ ĐÃ CÓ KHOẢN «CÔNG TY TRẢ» CHO ĐỐI TÁC: ${b.dong.length} đơn — trong đó ${b.doiSo.length} đơn đổi Công nợ còn lại khi phát hành bản 3.121`];
  if (b.dong.length > 0) out.push("  mã đơn | đối tác | đã Hoàn thành | Tour Đảo đã trả lại | còn lại TRƯỚC | còn lại SAU");
  for (const d of b.dong) out.push(`  ${d.ma} | ${d.toChuc ?? "(cá nhân)"} | ${d.xong ? "rồi" : "chưa"} | ${d.coPhieu ? `${tien(d.daTraLai)} | ${tien(d.truoc)} | ${tien(d.sau)}${d.truoc !== d.sau ? "  ← đổi" : ""}` : "đơn đã huỷ, không có Phiếu, không đổi gì"}`);
  out.push("", "Số âm = Tour Đảo cần trả lại đối tác. Lệnh này chỉ đọc, không ghi gì.");
  return out.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf("--db");
  const noi = i > 0 ? process.argv[i + 1] : "";
  if (!["local", "remote"].includes(noi)) {
    console.error("Dùng: node scripts/bang-don-cong-ty-tra.mjs --db remote   (chỉ đọc; chủ dự án tự chạy)");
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
