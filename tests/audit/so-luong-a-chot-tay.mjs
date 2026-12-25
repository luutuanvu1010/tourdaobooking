// Bấm bước chốt «Đối tác đã trả đủ» THẬT cho bài kiểm sau chốt của lát L6 (trước khi ghép L5 tệp này dựng tay phiếu chốt; tên tệp giữ nguyên vì sổ sách đã trỏ tới).
import assert from "node:assert/strict";
import { KT, ngayVN } from "./cua-ve-han-muc-khung.mjs";

/** Gỡ tạm trigger của các bảng để ghi dữ liệu ngoài đường của mã, rồi dựng lại nguyên văn. */
export function goTrigger(w, bang, lam) {
  const tr = w.q(`SELECT name, sql FROM sqlite_master WHERE type = 'trigger' AND tbl_name IN (${bang.map((b) => `'${b}'`).join(",")})`);
  for (const t of tr) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  try { return lam(); } finally { for (const t of tr) w.sqlite.exec(String(t.sql)); }
}
export const congTy = (w) => String(w.q("SELECT party_id FROM v_pty_owner_company LIMIT 1")[0].party_id);

/** Đơn mẫu đi ngày mai kia nên lùi ngày đi về hôm nay (điều kiện của bước chốt), rồi gọi ĐÚNG lệnh Kế toán bấm. Trả số của hai dòng máy ghi. */
export async function bamChot(w, id) {
  goTrigger(w, ["order_service", "orders", "ord_transfer_leg"], () => w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(ngayVN(0), id));
  const r = await w.call("POST", `/api/orders/${id}/delivered`, { as: KT, body: {} });
  assert.equal(r.status, 200, r.text);
  const so = (loai) => Number(w.q("SELECT COALESCE(SUM(amount), 0) AS s FROM bil_debt_line l JOIN bil_posting p ON p.id = l.posting_id WHERE l.order_id = ? AND l.kind_code = ? AND p.kind_code = 'DELIVERED'", id, loai)[0].s);
  return { nghiaVu: so("MUA_GIA_DAI_LY"), thuHo: so("THU_HO") };
}
/** Số dư sổ của một bên với Công ty ở một đơn (dương = bên đó nợ Công ty). */
export const soDu = (w, id, ben) => Number(w.q("SELECT COALESCE(SUM(CASE WHEN debtor_party_id = ?1 THEN amount ELSE -amount END), 0) AS s FROM bil_debt_line WHERE order_id = ?2 AND ?1 IN (debtor_party_id, creditor_party_id)", ben, id)[0].s);
