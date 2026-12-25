// SQL của thẻ «Đối tác nợ» (màn Sổ công nợ — đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md, kế hoạch V1). CHỈ ĐỌC. Đơn của `orders` đọc qua BỐN view công bố
// sẵn có (không migration, không đọc thẳng bảng): `v_ord_order_state` (trạng thái, mốc «Hoàn thành», cờ Thùng rác), `v_ord_order_booker` (bên đặt), `v_ord_order_label` (mã đơn),
// `v_ord_don_tra_sau` (có dòng = đơn Trả sau, kèm hai mốc hạn). Module NGHIÊM: câu TĨNH qua `defineSql`, chịu bài EXPLAIN. Import kèm đuôi .ts (bài kiểm nạp thẳng bằng Node).
import { LOAI_NGUOI_MUA_MOI } from "../../shared/roles.ts";
import { defineSql } from "../../shared/sql-registry.ts";

/**
 * Một đơn «được tính» của thẻ. `staff_id` = người lập đơn (đầu ra NỘI BỘ: phần «đối tác tự xem» lọc «đơn mình lập» từ đây; không ra thân trả cho Kế toán). `tra_sau` 1 = đơn Trả sau
 * (có dòng ở `v_ord_don_tra_sau`); hai mốc ISO UTC, trống khi đơn chưa có hạn (ADR-0278: «tính khi đủ vé»). `chi_khach_le` 1 = bên đặt ĐANG mang loại «Khách lẻ» và KHÔNG mang loại
 * đối tác nào khác. `da_xoa` 1 = đơn đang ở Thùng rác (vẫn tính; màn ghi «Đơn đã xoá»).
 */
export interface DonTinhCongNoRow {
  id: string; order_code: string; staff_id: string; booker_party_id: string; tra_sau: number; credit_due_at: string | null; credit_grace_until: string | null; chi_khach_le: number; da_xoa: number;
}

// Đặc tả mục 3 «Đơn nào được tính»: đã xác nhận (đơn chờ xác nhận vẫn là nháp ⇒ tự loại), chưa huỷ, chưa «Hoàn thành», có bên đặt. Đơn đã qua bước «Đối tác đã trả đủ»
// (`delivered_at`) mà chưa «Hoàn thành» VẪN vào. Lọc «có Phiếu» và «còn lại khác 0» làm ở TypeScript bằng hàm «Công nợ đại lý» (số không có biểu thức SQL cùng định nghĩa).
// ĐƠN Ở THÙNG RÁC VẪN VÀO, kèm cờ `da_xoa` (đặc tả mục 3, 7 «Đơn trong Thùng rác vẫn tính», theo luật đang áp cho nợ Trả sau — chủ chọn C2 ngày 1/12): khoản nợ không biến mất
// khi đơn bị xoá; đơn thanh toán ngay chưa thu đồng nào không có dòng sổ, bỏ nó khỏi thẻ thì khoản nợ không còn hiện ở đâu. Đây là NGOẠI LỆ của luật «số tính từ đơn thì lọc»
// (ADR-0165 Đ2, ADR-0238 Đ4), khai có tên ở bài quét `tests/audit/thung-rac-quet-khung.mjs` (`NGOAI_LE_CO_CHU_Y`) — thêm tên ở đó là NỚI một hàng rào, chủ duyệt khi gộp.
// Cột «Còn thu» (`POST /api/ledger/balances`) và Phiếu của đơn đã xoá KHÔNG đổi: vẫn đi theo đơn.
// BÊN ĐẶT Ở THÙNG RÁC KHÔNG VÀO (view công bố `v_pty_party_trash`): hồ sơ đã xoá ẩn ở mọi danh sách (ADR-0238 Phần 2; chỉ dòng lịch sử giữ tên — lời chủ P2-1), đúng «luật đang áp
// cho nợ trả sau» mà đặc tả dẫn (`credit_parties_with_orders` ở tra-sau-repo.ts cũng bỏ bên đặt ở Thùng rác). Hồ sơ chỉ xoá được khi không còn đơn chưa xoá, nên điều kiện này
// chỉ chạm đơn ĐÃ XOÁ của bên đặt ĐÃ XOÁ. Giữ hàng đó lại là thêm một ngoại lệ ở bài quét hồ sơ đã xoá — chủ chưa được hỏi — nên không làm.
// «CHỈ KHÁCH LẺ» (sửa sau lượt kiểm kế hoạch, điểm 2; ?1 = mã loại «Khách lẻ» `LOAI_NGUOI_MUA_MOI`): «loại đối tác» theo ĐÚNG định nghĩa billing đang dùng cho hạn mức và «Duyệt
// trả sau» (`BEN_DOI_TAC_KHONG_LE` ở duyet-tra-sau-repo.ts; trigger `bil_credit_limit_party_ok`, migration 0141) — vai đang mở thuộc nhóm EXTERNAL, hoặc nhóm OTHER có nhãn đối tác.
// KHÔNG mượn vị từ phí đưa đón của orders (`VE_BEN_DAT_HUONG`): vị từ đó còn tuỳ danh sách được hưởng đang bật, nên tắt hưởng một loại là hồ sơ đổi nhóm. Đọc vai ĐANG MỞ của bên
// đặt (không theo dấu chụp từng đơn) để một bên đặt không nằm ở hai nhóm. Bên đặt không còn vai nào thì ở nhóm đối tác (vẫn cộng vào ô tổng), không bị giấu sau nút «Khách lẻ».
// Chỉ để XẾP NHÓM hiển thị, không phải điều kiện cho phép.
const DON_TINH_CONG_NO = defineSql(
  "billing",
  "doi_tac_no_orders",
  `SELECT s.id, l.order_code, b.staff_id, b.booker_party_id, t.id IS NOT NULL AS tra_sau, t.credit_due_at, t.credit_grace_until,
     (EXISTS (SELECT 1 FROM v_pty_open_role k WHERE k.party_id = b.booker_party_id AND k.role_type_code = ?1)
      AND NOT EXISTS (SELECT 1 FROM v_pty_open_role r JOIN v_pty_role_type y ON y.code = r.role_type_code
                      WHERE r.party_id = b.booker_party_id AND r.role_type_code <> ?1 AND (y.role_group = 'EXTERNAL' OR (y.role_group = 'OTHER' AND y.is_partner_label = 1)))) AS chi_khach_le,
     s.is_trashed AS da_xoa
   FROM v_ord_order_state s JOIN v_ord_order_booker b ON b.id = s.id JOIN v_ord_order_label l ON l.id = s.id LEFT JOIN v_ord_don_tra_sau t ON t.id = s.id
   WHERE s.status = 'confirmed' AND s.completed_at IS NULL AND b.booker_party_id IS NOT NULL
     AND b.booker_party_id NOT IN (SELECT x.party_id FROM v_pty_party_trash x)
   ORDER BY l.order_code`,
);
export async function donTinhCongNo(db: D1Database): Promise<DonTinhCongNoRow[]> {
  return (await db.prepare(DON_TINH_CONG_NO).bind(LOAI_NGUOI_MUA_MOI).all<DonTinhCongNoRow>()).results;
}
