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

/**
 * Các đơn đã «Hoàn thành» còn phải TÍNH số nợ (thẻ «Đối tác nợ», mục «Công nợ với Tour Đảo» — `donTinhCongNo`). Đơn «Hoàn thành» tăng mãi nên câu này BỎ TRƯỚC những đơn chắc chắn không còn
 * nợ. Phép bỏ chỉ dùng cho đơn mang dấu luật sổ mới, vì chỉ ở đó chứng minh được:
 *   (1) sau bước chốt, Công nợ còn lại của Phiếu là số `p` của `soSauChot` (ADR-0283 Đ7), đi qua các dòng sổ giữa bên đặt và Công ty, bỏ khoản phân định;
 *   (2) phép đi đó giữ `p + v` = số dư các dòng ấy, và `v` (giá vốn) chỉ khác 0 khi có dòng GIA_VON;
 *   (3) ⇒ không có dòng GIA_VON thì `p` = số dư; số dư ≤ 0 nghĩa là không còn nợ ⇒ bỏ an toàn. Có dòng GIA_VON thì giữ lại để TypeScript tính.
 * Đơn không mang dấu đó tính theo công thức, không chứng minh được như vậy ⇒ giữ hết (đúng trước, nhanh sau). `SUM` rỗng ⇒ NULL ⇒ coi là phải giữ. Đơn đã xoá: không trả.
 */
const DON_XONG_CAN_TINH = defineSql(
  "billing",
  "completed_orders_to_compute",
  `SELECT s.id FROM v_ord_order_state s JOIN v_ord_order_booker b ON b.id = s.id LEFT JOIN v_ord_so_luong_a a ON a.id = s.id
   WHERE s.status = 'confirmed' AND s.completed_at IS NOT NULL AND s.is_trashed = 0 AND b.booker_party_id IS NOT NULL
     AND (a.agent_ledger_basis IS NOT 1
       OR EXISTS (SELECT 1 FROM bil_debt_line g WHERE g.order_id = s.id AND g.kind_code = 'GIA_VON')
       OR COALESCE((SELECT SUM(CASE WHEN d.debtor_party_id = b.booker_party_id THEN d.amount ELSE -d.amount END) FROM bil_debt_line d, (SELECT party_id AS id FROM v_pty_owner_company LIMIT 1) ct
            WHERE d.order_id = s.id AND d.kind_code <> 'ATTRIBUTION' AND ((d.debtor_party_id = b.booker_party_id AND d.creditor_party_id = ct.id) OR (d.debtor_party_id = ct.id AND d.creditor_party_id = b.booker_party_id))), 1) > 0)`,
);
export const donXongCanTinh = async (db: D1Database): Promise<string[]> => (await db.prepare(DON_XONG_CAN_TINH).all<{ id: string }>()).results.map((r) => r.id);

/**
 * Số dư sổ của PHÍA ĐỐI TÁC ở từng đơn luật mới, tính đến ngày ?1 (ADR-0283 Đ11): bên đặt hiện tại, hoặc bên có dòng nộp mang dấu ở đơn (`laPhiaDoiTacSoMoi`). «Đã chốt», «đã huỷ» xét
 * TẠI ngày ?1 (phiếu chốt, ngày huỷ) để bảng kiểm khoá tháng không đổi vì việc của tháng sau. Bỏ dòng phân định như số dư của các màn sổ. Đơn hết nợ (0) không có mặt. Câu trả cả dấu của
 * đơn; lọc bằng hàm thuần ở dưới.
 */
const SO_DU_DON_MOI = defineSql(
  "billing",
  "ledger_basis_partner_balances",
  `SELECT x.order_id, x.ben, x.dau, x.so,
     EXISTS (SELECT 1 FROM bil_posting d WHERE d.order_id = x.order_id AND d.kind_code = 'DELIVERED' AND d.occurred_date <= ?1) AS da_chot,
     EXISTS (SELECT 1 FROM v_ord_cancel_state c WHERE c.order_id = x.order_id AND c.cancelled_date <= ?1) AS da_huy
   FROM (
     SELECT l.order_id, CASE WHEN l.creditor_party_id = ct.id THEN l.debtor_party_id ELSE l.creditor_party_id END AS ben, s.agent_ledger_basis AS dau, b.booker_party_id AS ben_dat,
       SUM(CASE WHEN l.creditor_party_id = ct.id THEN l.amount ELSE -l.amount END) AS so, MAX(l.agent_debt_basis) AS co_nop
     FROM bil_debt_line l JOIN bil_posting p ON p.id = l.posting_id JOIN (SELECT party_id AS id FROM v_pty_owner_company LIMIT 1) ct ON l.creditor_party_id = ct.id OR l.debtor_party_id = ct.id
     JOIN v_ord_so_luong_a s ON s.id = l.order_id AND s.agent_ledger_basis IS NOT NULL JOIN v_ord_order_booker b ON b.id = l.order_id
     WHERE p.occurred_date <= ?1 AND l.kind_code <> 'ATTRIBUTION'
     GROUP BY l.order_id, ben, dau, ben_dat
   ) x WHERE x.so <> 0 AND (x.ben = x.ben_dat OR x.co_nop = 1)`,
);
export async function soDuDonMoi(db: D1Database, ngayCuoi: string): Promise<{ orderId: string; ben: string; so: number; daHuy: boolean; daChot: boolean }[]> {
  const { results } = await db.prepare(SO_DU_DON_MOI).bind(ngayCuoi).all<{ order_id: string; ben: string; dau: number; so: number; da_chot: number; da_huy: number }>();
  return results.filter((r) => coSoTuDau("confirmed", r.dau) === true).map((r) => ({ orderId: r.order_id, ben: r.ben, so: r.so, daHuy: r.da_huy === 1, daChot: r.da_chot === 1 }));
}
