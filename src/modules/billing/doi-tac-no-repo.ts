// SQL của thẻ «Đối tác nợ» (màn Sổ công nợ — đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md, kế hoạch V1). CHỈ ĐỌC. Đơn của `orders` đọc qua BỐN view công bố
// sẵn có (không migration, không đọc thẳng bảng): `v_ord_order_state` (trạng thái, mốc «Hoàn thành», cờ Thùng rác), `v_ord_order_booker` (bên đặt), `v_ord_order_label` (mã đơn),
// `v_ord_don_tra_sau` (có dòng = đơn Trả sau, kèm hai mốc hạn). Module NGHIÊM: câu TĨNH qua `defineSql`, chịu bài EXPLAIN. Import kèm đuôi .ts (bài kiểm nạp thẳng bằng Node).
import { defineSql } from "../../shared/sql-registry.ts";

/** Một đơn «được tính» của thẻ. `tra_sau` 1 = đơn Trả sau (có dòng ở `v_ord_don_tra_sau`); hai mốc ISO UTC, trống khi đơn chưa có hạn (ADR-0278: «tính khi đủ vé»). */
export interface DonTinhCongNoRow { id: string; order_code: string; booker_party_id: string; tra_sau: number; credit_due_at: string | null; credit_grace_until: string | null }

// Đặc tả mục 3 «Đơn nào được tính»: đã xác nhận (đơn chờ xác nhận vẫn là nháp ⇒ tự loại), chưa huỷ, chưa «Hoàn thành», có bên đặt. Đơn đã qua bước «Đối tác đã trả đủ»
// (`delivered_at`) mà chưa «Hoàn thành» VẪN vào. Lọc «có Phiếu» và «còn lại khác 0» làm ở TypeScript bằng hàm «Công nợ đại lý» (số không có biểu thức SQL cùng định nghĩa).
// ĐƠN Ở THÙNG RÁC KHÔNG VÀO (`is_trashed = 0`) — LỆCH CÓ CHỦ Ý so với gạch «Đơn trong Thùng rác vẫn tính» của đặc tả: ADR-0165 Đ2 và ADR-0238 Đ4 (đã duyệt, đứng trên đặc tả)
// quy định «số tính từ đơn thì lọc, số tính từ sổ thì giữ»; ba số của thẻ là số của Phiếu công nợ — tính từ đơn, cùng nguồn với cột «Còn thu» (`POST /api/ledger/balances`) vốn
// đã bỏ đơn đã xoá. Bài quét `tests/audit/thung-rac-quet-khung.mjs` giữ luật đó; muốn đơn đã xoá vẫn tính thì cần chủ duyệt một ngoại lệ mới (như lần chủ chọn C2 cho nợ Trả sau).
const DON_TINH_CONG_NO = defineSql(
  "billing",
  "doi_tac_no_orders",
  `SELECT s.id, l.order_code, b.booker_party_id, t.id IS NOT NULL AS tra_sau, t.credit_due_at, t.credit_grace_until
   FROM v_ord_order_state s JOIN v_ord_order_booker b ON b.id = s.id JOIN v_ord_order_label l ON l.id = s.id LEFT JOIN v_ord_don_tra_sau t ON t.id = s.id
   WHERE s.status = 'confirmed' AND s.completed_at IS NULL AND s.is_trashed = 0 AND b.booker_party_id IS NOT NULL
   ORDER BY l.order_code`,
);
export async function donTinhCongNo(db: D1Database): Promise<DonTinhCongNoRow[]> {
  return (await db.prepare(DON_TINH_CONG_NO).all<DonTinhCongNoRow>()).results;
}
