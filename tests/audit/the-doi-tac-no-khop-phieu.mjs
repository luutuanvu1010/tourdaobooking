// Trợ giúp bài kiểm: thẻ «Đối tác nợ» (`GET /api/ledger/doi-tac-no`) phải khớp Phiếu công nợ của TỪNG đơn, đọc qua ứng dụng thật — không chép công thức tiền nào ở đây.
// Dùng ở src/the-doi-tac-no-so-moi.test.ts và ở mọi bước của sổ vàng cách ghi sổ mới (src/so-vang-so-luong-a.test.ts). Mã sản phẩm không import tệp này.
import assert from "node:assert/strict";
import { KT } from "./cua-ve-han-muc-khung.mjs";

const doc = async (w, method, duong, body) => {
  const r = await w.call(method, duong, { as: KT, ...(body ? { body } : {}) });
  assert.equal(r.status, 200, `${duong}: ${r.text}`);
  return r.json;
};
export const docThe = (w) => doc(w, "GET", "/api/ledger/doi-tac-no");
/** Hàng của một bên đặt ở thẻ (cả nhóm khách lẻ); undefined = không có trong thẻ. */
export const hangCua = (the, ben) => [...the.doiTac, ...the.khachLe.hang].find((h) => h.partyId === ben);

/**
 * So thẻ với Phiếu của mọi đơn «được tính» (đã xác nhận, chưa huỷ, chưa «Hoàn thành», không ở Thùng rác). Trả về thẻ đã đọc. Kiểm:
 *  - đúng tập đơn: đơn có Phiếu mà Công nợ còn lại khác 0, không thừa không thiếu;
 *  - từng đơn: Tổng, Đã thu, «đã trả lại», Công nợ còn lại bằng Phiếu và bằng số nợ ở cột «Còn thu»; ba số tự cộng đúng;
 *  - từng hàng và bốn ô tổng: bằng tổng cộng lại từ Phiếu, nợ và phần cần trả lại đứng riêng;
 *  - phần đang chờ: khoản nộp chờ + tiền mặt nhân viên chờ của Phiếu, không vượt số còn lại.
 */
export async function theKhopPhieu(w, cho = "") {
  const the = await docThe(w);
  const hang = [...the.doiTac, ...the.khachLe.hang];
  const tren = new Map(hang.flatMap((h) => h.don.map((d) => [d.orderId, { ...d, ben: h.partyId }])));
  const dons = w.q("SELECT id, booker_party_id AS ben FROM orders WHERE status = 'confirmed' AND completed_at IS NULL AND booker_party_id IS NOT NULL AND id IN (SELECT id FROM v_ord_order_state WHERE is_trashed = 0)");
  const no = dons.length ? (await doc(w, "POST", "/api/ledger/balances", { orderIds: dons.map((d) => d.id) })).noDoiTac : {};
  const tong = new Map();
  for (const { id, ben } of dons) {
    const r = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: KT });
    const p = r.status === 200 ? r.json.phieu : null;
    const d = tren.get(id);
    if (!p || p.conLai === 0) { assert.equal(d, undefined, `${cho}: đơn không còn nợ (hoặc không có Phiếu) không có trong thẻ`); continue; }
    assert.ok(d, `${cho}: đơn còn ${p.conLai} trên Phiếu phải có trong thẻ`);
    assert.deepEqual([d.ben, d.tong, d.daThu, d.daTraLai ?? 0, d.conLai], [ben, p.tong, p.daThu, p.daTraLai ?? 0, p.conLai], `${cho}: số của đơn = Phiếu`);
    assert.equal(d.tong - d.daThu + (d.daTraLai ?? 0), d.conLai, `${cho}: các số trên thẻ tự cộng đúng`);
    assert.equal(no[id]?.no, d.conLai, `${cho}: = cột «Còn thu»`);
    const nopCho = Number(w.q("SELECT COALESCE(SUM(amount), 0) AS n FROM bil_agent_remittance WHERE order_id = ? AND status_code = 'PENDING'", id)[0].n);
    assert.equal(d.choXacNhan, Math.min(nopCho + (p.nop?.nhanVienCho ?? 0), Math.max(0, p.conLai)), `${cho}: phần chờ Kế toán`);
    const t = tong.get(ben) ?? { no: 0, canTraLai: 0, soDon: 0 };
    tong.set(ben, { no: t.no + Math.max(0, p.conLai), canTraLai: t.canTraLai + Math.max(0, -p.conLai), soDon: t.soDon + 1 });
  }
  assert.equal(tren.size, [...tong.values()].reduce((s, t) => s + t.soDon, 0), `${cho}: thẻ không có đơn thừa`);
  for (const h of hang) assert.deepEqual({ no: h.no, canTraLai: h.canTraLai, soDon: h.soDon }, tong.get(h.partyId), `${cho}: hàng = cộng Phiếu từng đơn`);
  const cong = (lay) => the.doiTac.reduce((s, h) => s + lay(tong.get(h.partyId)), 0);
  assert.equal(the.tong.quaHan + the.tong.traSauTrongHan + the.tong.thanhToanNgay, cong((t) => t.no), `${cho}: ba ô nợ cộng lại = tổng nợ theo Phiếu`);
  assert.equal(the.tong.canTraLai, cong((t) => t.canTraLai), `${cho}: ô «cần trả lại»`);
  return the;
}
