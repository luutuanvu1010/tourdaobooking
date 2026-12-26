// «XOÁ HẲN» ĐƠN, phần của kho vé (ADR-0288 Đ3 mục 4; migration 0243). Đơn ở «Dữ liệu đã xoá» không còn vé đang giữ (lệnh Xoá chặn trước — ADR-0164 Đ2), nên vé đã ở đúng trạng thái
// cuối: vé đã lộ là «đã huỷ», vé chưa lộ đã về kho. Trước khi mất dòng phân bổ phải đóng dấu «đã mở» lên vé, nếu không mã vé khách từng cầm có thể nhập lại vào kho.
import { defineSql } from "../../shared/sql-registry.ts";
import { dungCauXoaHan, phanXoaHan } from "../../shared/xoa-han-sql.ts";

const THEO_DON = (x: string) => `order_id ${x}`;
const PHAN_BO = (x: string) => `allocation_id IN (SELECT id FROM vdt_allocation WHERE order_id ${x})`;
const CAU = dungCauXoaHan("ve-dien-tu", [
  ["vdt_scan", (x) => `(order_id ${x} OR ${PHAN_BO(x)})`],
  ["vdt_delivery", PHAN_BO],
  ["vdt_allocation", THEO_DON],
  ["vdt_guest_link", THEO_DON],
]);
/** ?1 = bây giờ, ?2 = người bấm. */
const DAU_DA_MO = defineSql(
  "ve-dien-tu",
  "xoa_han_dau_da_mo",
  `UPDATE vdt_ticket SET opened_at = (SELECT max(a.revealed_at) FROM vdt_allocation a WHERE a.ticket_id = vdt_ticket.id), opened_by = ?2, updated_at = ?1, updated_by = ?2
   WHERE opened_at IS NULL AND EXISTS (SELECT 1 FROM vdt_allocation a WHERE a.ticket_id = vdt_ticket.id AND a.revealed_at IS NOT NULL AND a.order_id IN (SELECT order_id FROM v_ord_purge_ticket))`,
);
export const xoaHanVe = phanXoaHan(CAU, (db, v) => [db.prepare(DAU_DA_MO).bind(v.at, v.by)]);
