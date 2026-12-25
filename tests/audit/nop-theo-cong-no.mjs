// ADR-0280 Đ3 (chủ duyệt 22/12/2026): đối tác còn nợ Tour Đảo mà KHÔNG giữ đủ tiền khách của đơn ⇒ khoản nộp đi đường «khoản nộp» (ADR-0182 phần B): văn phòng ghi thay
// «Ghi đối tác đã chuyển tiền» (ADR-0246) rồi một Kế toán KHÁC người ghi xác nhận. Trần là Công nợ còn lại; dòng nộp mang dấu `agent_debt_basis` (migration 0241).
// Khuôn chung cho các bài cần «nộp phần nợ không nằm trên sổ»; bài cần đường của chính đối tác («Đã chuyển tiền») thì tự gọi route đó.
import assert from "node:assert/strict";
import { khaiKhachDaTra } from "../../src/shared/cong-no-dai-ly.ts";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d, 0x49, 0x48, 0x44, 0x52, 7, 7, 7]);
export const anhBienLai = () => ({ noiDung: Buffer.from(PNG).toString("base64") });
export const homNayVn = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
let demMa = 0;

/** Văn phòng ghi thay một khoản nộp `soTien` (số «Khách đã trả đối tác» lấy đúng số máy chủ đang hiện trên phiếu). Trả kết quả lệnh ghi. */
export async function ghiNopThay(w, { id, soTien, ghi }) {
  const p = await w.call("GET", `/api/orders/${id}/cong-no-dai-ly`, { as: ghi });
  assert.equal(p.status, 200, p.text);
  return w.call("POST", `/api/orders/${id}/khoan-nop-thay`, { as: ghi, body: { soTien, ngayChuyen: homNayVn(), khachDaTra: khaiKhachDaTra({ soTien, tran: p.json.phieu.nop.tran, khachDaTra: p.json.phieu.nop.khachDaTra ?? 0, theoCongNo: p.json.phieu.nop.theoCongNo }), bienLai: anhBienLai() } });
}
export const nopCuoi = (w, id) => String(w.q("SELECT id FROM bil_agent_remittance WHERE order_id = ? ORDER BY rowid DESC LIMIT 1", id)[0].id);
/** Kế toán xác nhận khoản nộp `nopId` (mã giao dịch riêng mỗi lần, số thực chuyển = số khoản nộp). Trả kết quả lệnh. */
export function xacNhanNop(w, { id, nopId, xacNhan }) {
  const so = Number(w.q("SELECT amount FROM bil_agent_remittance WHERE id = ?", nopId)[0].amount);
  return w.call("POST", `/api/orders/${id}/khoan-nop/${nopId}/xac-nhan`, { as: xacNhan, body: { maGiaoDich: `MACN${String(++demMa).padStart(6, "0")}`, soThucChuyen: so } });
}
/**
 * Ghi thay rồi xác nhận, đòi cả hai thành công và dòng nộp mang dấu. Trả id dòng nộp trên sổ.
 * @param o.ghi tài khoản văn phòng ghi thay (Bán hàng lập đơn / Kế toán / Quản trị hệ thống); o.xacNhan Kế toán KHÁC người ghi.
 */
export async function nopTheoCongNo(w, { id, soTien, ghi, xacNhan }) {
  const g = await ghiNopThay(w, { id, soTien, ghi });
  assert.equal(g.status, 201, `ghi thay khoản nộp: ${g.text}`);
  const x = await xacNhanNop(w, { id, nopId: nopCuoi(w, id), xacNhan });
  assert.equal(x.status, 200, `Kế toán xác nhận khoản nộp: ${x.text}`);
  const dong = w.q("SELECT id, amount, agent_debt_basis AS dau FROM bil_debt_line WHERE order_id = ? AND kind_code = 'SETTLEMENT' AND reverses_line_id IS NULL ORDER BY rowid DESC LIMIT 1", id)[0];
  assert.deepEqual([Number(dong.amount), Number(dong.dau)], [soTien, 1], "dòng nộp mang dấu «nộp theo công nợ đại lý»");
  return String(dong.id);
}
