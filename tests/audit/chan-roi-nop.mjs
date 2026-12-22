// ADR-0280 Đ1 mục 3 (chủ duyệt 22/12/2026 «Duyệt 0280»; lời chủ 22/12, nguyên văn: «hệ thống chỉ theo dõi công nợ giữa đại lý và công ty Tour đảo, không theo dõi công nợ giữa khách lẻ
// và đại lý») ⇒ đơn đi luật công nợ còn Công nợ còn lại > 0 thì bước chốt (`POST /api/orders/:id/delivered`) bị chặn, kể cả khi sổ bán lẻ đã ghi đủ.
// Nhiều bài cũ dựng «đơn đã qua bước mà đại lý còn nợ». Hàm này là khuôn chung để các bài đó đổi CÓ CHỦ ĐÍCH mà không mất răng:
//   1. bấm thử ⇒ phải 409 với câu nói ĐÚNG số nợ cũ của bài (khoá con số bằng câu chặn);
//   2. Kế toán ghi nhận đại lý nộp đúng số đó (quyết toán chiều «nộp»);
// rồi bài tự bấm lại. Số dư của đại lý ở đơn sau bước vì thế = số cũ của bài − số đã nộp.
import assert from "node:assert/strict";

const dong = (n) => `${String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} ₫`;
/** Câu chặn viết tay ở đây (không import từ mã) để làm nhân chứng độc lập cho chữ của ADR-0279. */
export const cauConNo = (n) => `Đối tác còn nợ Tour Đảo ${dong(n)} — chờ đối tác thanh toán.`;

/**
 * @param w        thế giới thử (`world()` / `setup()`): cần `call`, `q`.
 * @param o.id     đơn; o.conNo Công nợ còn lại mong đợi (> 0); o.ben hồ sơ đại lý (pty-…);
 * @param o.bam    tài khoản bấm thử bước; o.keToan tài khoản ghi nhận khoản nộp (Kế toán).
 */
export async function chanRoiNop(w, { id, conNo, ben, bam, keToan }) {
  assert.ok(conNo > 0, "chanRoiNop chỉ dùng khi đại lý còn nợ");
  const chan = await w.call("POST", `/api/orders/${id}/delivered`, { as: bam, body: {} });
  assert.equal(chan.status, 409, `còn nợ thì chưa qua bước: ${chan.text}`);
  assert.ok(chan.text.includes(cauConNo(conNo)), `câu chặn nói đúng Công nợ còn lại ${dong(conNo)}: ${chan.text}`);
  assert.equal(w.q("SELECT delivered_at d FROM orders WHERE id = ?", id)[0].d, null, "bị chặn thì không ghi mốc");
  const n = await w.call("POST", "/api/ledger/settlements", { as: keToan, body: { chieu: "nop", partyId: ben, phanBo: [{ orderId: id, soTien: conNo }] } });
  assert.equal(n.status, 201, n.text);
}

/**
 * LẦN LƯU VIỆC 2 của kế hoạch ADR-0280 (bỏ ở việc 3): đối tác còn nợ `conNo` mà KHÔNG giữ đủ tiền khách của đơn ⇒ lệnh ghi nhận nộp đúng số nợ bị từ chối (trần cũ của ADR-0092 Đ2
 * = số đang giữ theo sổ) — đơn kẹt cho tới khi việc 3 mở trần «Công nợ còn lại» cho khoản nộp của bên đặt (ADR-0280 Đ3). Bài gọi hàm này rồi `return`.
 */
export async function ketToiViec3(w, { id, conNo, ben, keToan }) {
  const n = await w.call("POST", "/api/ledger/settlements", { as: keToan, body: { chieu: "nop", partyId: ben, phanBo: [{ orderId: id, soTien: conNo }] } });
  assert.deepEqual([n.status, n.json.error?.code], [409, "settlement_exceeds_held"], n.text);
  assert.equal(w.q("SELECT delivered_at d FROM orders WHERE id = ?", id)[0].d, null, "đơn chưa qua bước");
}

/**
 * «Đơn đã qua bước mà đối tác còn nợ» (chủ đề của ADR-0177, ADR-0181): từ ADR-0280 chỉ còn tới được khi nợ tăng SAU bước hoặc khoản nộp bị huỷ SAU bước. Hàm này đi đường thứ hai:
 * Kế toán huỷ dòng nộp (`dao_dong`) của `ben` ở đơn đã qua bước ⇒ nợ quay lại đúng số của dòng đó. Trả số tiền của dòng đã huỷ.
 */
export async function huyNopSauBuoc(w, { id, ben, keToan }) {
  assert.ok(w.q("SELECT delivered_at d FROM orders WHERE id = ?", id)[0].d, "huyNopSauBuoc chỉ dùng cho đơn đã qua bước");
  const dong = w.q(
    "SELECT l.id, l.amount FROM bil_debt_line l WHERE l.order_id = ? AND l.kind_code = 'SETTLEMENT' AND l.creditor_party_id = ? AND l.reverses_line_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_debt_line x WHERE x.reverses_line_id = l.id) ORDER BY l.rowid DESC LIMIT 1",
    id, ben,
  )[0];
  assert.ok(dong, "đơn phải có một dòng nộp còn hiệu lực của bên đó");
  const r = await w.call("POST", "/api/ledger/adjustments", { as: keToan, body: { loai: "dao_dong", lineId: dong.id, lyDo: "ghi nhầm lần nộp (khung thử)" } });
  assert.equal(r.status, 201, r.text);
  return Number(dong.amount);
}
