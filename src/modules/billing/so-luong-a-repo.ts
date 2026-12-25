// Đơn theo luật sổ nào (ADR-0283 Đ1) — phần đọc của billing: CHỈ qua view công bố `v_ord_so_luong_a` và `v_ord_order_booker` của orders, rồi đưa thẳng cột dấu vào hàm thuần
// `src/shared/so-luong-a.ts` (billing không tự so cột). Hai số của khách (đã trả đối tác, nhờ thu hộ) KHÔNG có trong view: billing không được đọc chúng (trang ghép mục 4 điểm 3).
import { coSoTuDau } from "../../shared/so-luong-a.ts";
import { defineSql } from "../../shared/sql-registry.ts";

const DAU_CUA_CAC_DON = defineSql(
  "billing",
  "ledger_basis_of_orders",
  `SELECT s.id, s.agent_ledger_basis AS dau, b.booker_party_id AS ben_dat FROM v_ord_so_luong_a s JOIN v_ord_order_booker b ON b.id = s.id WHERE s.id IN (SELECT value FROM json_each(?1))`,
);
/** Đơn theo luật sổ MỚI, kèm bên đặt hiện tại của đơn (vế 1 của «phía đối tác»). */
export interface DonLuatMoi { benDat: string | null }
/** Các đơn mang dấu 1 trong `ids`; đơn luật cũ và nháp KHÔNG có mặt (billing chỉ ghi tiền ở đơn đã xác nhận, nên chỉ đọc dấu đã ghi, không đoán cho nháp). */
export async function donLuatMoiTrong(db: D1Database, ids: readonly string[]): Promise<Map<string, DonLuatMoi>> {
  if (ids.length === 0) return new Map();
  const { results } = await db.prepare(DAU_CUA_CAC_DON).bind(JSON.stringify(ids)).all<{ id: string; dau: number | null; ben_dat: string | null }>();
  return new Map(results.filter((r) => coSoTuDau("confirmed", r.dau) === true).map((r) => [r.id, { benDat: r.ben_dat }]));
}
/** Một đơn: null = luật cũ. */
export const luatMoiCuaDon = async (db: D1Database, orderId: string): Promise<DonLuatMoi | null> => (await donLuatMoiTrong(db, [orderId])).get(orderId) ?? null;
