// DỰNG TAY bước chốt «Đối tác đã trả đủ» của đơn theo luật sổ mới, đúng những dòng ADR-0283 Đ5 mô tả — chỉ là trợ giúp của bài kiểm lát L6, viết khi lát L5 (bước chốt thật) chưa ghép.
// SAU KHI GHÉP L5: thay thân `chotTay` bằng lệnh bấm bước chốt thật rồi chạy lại mọi bài dùng nó (`grep -rl chotTay src`); số mong đợi trong bài không đổi.
import assert from "node:assert/strict";
import { ngayVN, phieu } from "./cua-ve-han-muc-khung.mjs";

/** Gỡ tạm trigger của các bảng để ghi dữ liệu ngoài đường của mã, rồi dựng lại nguyên văn. */
export function goTrigger(w, bang, lam) {
  const tr = w.q(`SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND tbl_name IN (${bang.map((b) => `'${b}'`).join(",")})`);
  for (const t of tr) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  try { return lam(); } finally { for (const t of tr) w.sqlite.exec(String(t.sql)); }
}
export const congTy = (w) => String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);

/** Chốt: (a) dòng nghĩa vụ = tổng giá đại lý (phí đưa đón đã có dòng riêng từ lúc xác nhận); (b) dòng thu hộ = Đã thu trừ tiền đối tác đã nộp, nếu > 0; (c) giá vốn: bài không cần. */
export async function chotTay(w, id, { ngay = ngayVN(0) } = {}) {
  const p = await phieu(w, id);
  assert.ok(p, "đơn phải có phiếu công nợ");
  const ct = congTy(w);
  const ben = String(w.q("SELECT booker_party_id AS b FROM orders WHERE id = ?", id)[0].b);
  const rong = (loai) => Number(w.q(`SELECT COALESCE(SUM(CASE WHEN debtor_party_id = ? THEN amount ELSE -amount END), 0) AS s FROM bil_debt_line WHERE order_id = ? AND kind_code = '${loai}' AND ? IN (debtor_party_id, creditor_party_id)`, ben, id, ben)[0].s);
  const nghiaVu = p.tong - rong("PHI_DUA_DON");
  const thuHo = p.daThu + rong("SETTLEMENT");
  const at = new Date().toISOString();
  const pid = crypto.randomUUID();
  goTrigger(w, ["orders", "bil_posting", "bil_debt_line"], () => {
    w.sqlite.prepare("UPDATE orders SET delivered_at = ?, delivered_by = 'chot-tay' WHERE id = ?").run(at, id);
    w.sqlite.prepare("INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, due_snapshot, created_at, created_by, updated_at, updated_by) VALUES (?, 'DELIVERED', ?, ?, 0, ?, 'chot-tay', ?, 'chot-tay')").run(pid, id, ngay, at, at);
    const dong = (loai, no, co, so) => so > 0 && w.sqlite.prepare("INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'chot-tay', ?, 'chot-tay')").run(crypto.randomUUID(), pid, no, co, so, loai, id, at, at);
    dong("MUA_GIA_DAI_LY", ben, ct, nghiaVu);
    dong("THU_HO", ct, ben, thuHo);
  });
  return { nghiaVu, thuHo };
}
/** Số dư sổ của một bên với Công ty ở một đơn (dương = bên đó nợ Công ty). */
export const soDu = (w, id, ben) => Number(w.q("SELECT COALESCE(SUM(CASE WHEN debtor_party_id = ?1 THEN amount ELSE -amount END), 0) AS s FROM bil_debt_line WHERE order_id = ?2 AND ?1 IN (debtor_party_id, creditor_party_id)", ben, id)[0].s);
