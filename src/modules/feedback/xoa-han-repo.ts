// «XOÁ HẲN» ĐƠN, phần của Vé hỗ trợ (ADR-0288 Đ3 mục 6): phiếu ở lại, chỉ bỏ liên kết và mã đơn (cả trong `context` do trình duyệt gửi). Chữ người gửi tự gõ giữ nguyên.
// Hàng rào ADR-0127: feedback chỉ đọc ba view của orders, nên câu này nhận danh sách mã đơn thay vì đọc view vé.
import { defineSql } from "../../shared/sql-registry.ts";
import type { PhanXoaHan } from "../../shared/xoa-han-sql.ts";

/** ?1 = mảng JSON mã đơn, ?2 = bây giờ, ?3 = người bấm. */
const BO_LIEN_KET = defineSql(
  "feedback",
  "xoa_han_bo_lien_ket_don",
  `UPDATE fbk_ticket SET order_id = NULL, order_code = NULL, context = json_remove(context, '$.orderCode'), updated_at = ?2, updated_by = ?3
   WHERE order_id IN (SELECT value FROM json_each(?1))`,
);
const GAC = defineSql("feedback", "xoa_han_khong_gac", "SELECT 1 WHERE ?1 IS NULL"); // phiếu không mất dòng nào ⇒ không có số dòng để gác
export const xoaHanPhieuHoTro: PhanXoaHan = {
  dem: async () => ({}),
  gac: (db, id) => db.prepare(GAC).bind(id),
  xoa: (db, v) => [db.prepare(BO_LIEN_KET).bind(JSON.stringify(v.ids), v.at, v.by)],
};
