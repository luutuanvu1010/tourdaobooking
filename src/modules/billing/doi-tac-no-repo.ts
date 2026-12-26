// SQL của thẻ «Đối tác nợ» (màn Sổ công nợ — đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md, kế hoạch V1). CHỈ ĐỌC. Đơn của `orders` đọc qua NĂM view công bố
// sẵn có (không migration, không đọc thẳng bảng): `v_ord_order_state` (trạng thái, mốc «Hoàn thành», cờ Thùng rác), `v_ord_order_booker` (bên đặt), `v_ord_order_label` (mã đơn),
// `v_ord_don_tra_sau` (có dòng = đơn Trả sau, kèm hai mốc hạn), `v_ord_so_luong_a` (dấu luật sổ); dòng sổ `bil_debt_line` là bảng của chính billing. Module NGHIÊM: câu TĨNH qua `defineSql`, chịu bài EXPLAIN. Import kèm đuôi .ts (bài kiểm nạp thẳng bằng Node).
import { LOAI_NGUOI_MUA_MOI } from "../../shared/roles.ts";
import { defineSql } from "../../shared/sql-registry.ts";

/**
 * Một đơn «được tính» của thẻ. `staff_id` = người lập đơn (đầu ra NỘI BỘ: phần «đối tác tự xem» lọc «đơn mình lập» từ đây; không ra thân trả cho Kế toán). `tra_sau` 1 = đơn Trả sau
 * (có dòng ở `v_ord_don_tra_sau`); hai mốc ISO UTC, trống khi đơn chưa có hạn (ADR-0278: «tính khi đủ vé»). `chi_khach_le` 1 = bên đặt ĐANG mang loại «Khách lẻ» và KHÔNG mang loại
 * đối tác nào khác.
 */
export interface DonTinhCongNoRow {
  id: string; order_code: string; staff_id: string; booker_party_id: string; tra_sau: number; credit_due_at: string | null; credit_grace_until: string | null; da_hoan_thanh: number; chi_khach_le: number;
}

// Đặc tả mục 3 «Đơn nào được tính»: đã xác nhận (đơn chờ xác nhận vẫn là nháp ⇒ tự loại), chưa huỷ, có bên đặt. Đơn đã qua bước «Đối tác đã trả đủ» (`delivered_at`) VẪN vào.
// ĐƠN ĐÃ «HOÀN THÀNH» mà còn nợ cũng vào (chủ 26/12/2026 «đồng ý»; «Sửa đổi 26/12/2026» ở đặc tả). Bước «Hoàn thành» bị chặn khi còn bên nợ Công ty, nên khoản nợ đó chỉ sinh ra sau, từ điều
// chỉnh có người thứ hai duyệt. Số đơn «Hoàn thành» tăng mãi ⇒ câu này BỎ TRƯỚC những đơn chắc chắn không còn nợ, để không phải tính lại chúng ở mỗi lần mở. Phép bỏ chỉ dùng cho đơn mang dấu
// luật sổ mới (`agent_ledger_basis` = 1), vì chỉ ở đó chứng minh được:
//   (1) sau bước chốt, Công nợ còn lại của Phiếu là số `p` của `soSauChot` (ADR-0283 Đ7), đi qua các dòng sổ giữa bên đặt và Công ty, bỏ khoản phân định;
//   (2) phép đi đó giữ `p + v` = số dư các dòng ấy, và `v` (giá vốn) chỉ khác 0 khi có dòng GIA_VON;
//   (3) ⇒ không có dòng GIA_VON thì `p` = số dư. Số dư ≤ 0 nghĩa là không còn nợ ⇒ bỏ an toàn. Có dòng GIA_VON thì giữ lại để TypeScript tính.
// Đơn cách cũ tính theo công thức, không chứng minh được như vậy ⇒ giữ hết (đúng trước, nhanh sau; đo ở doi-tac-no-toc-do.test.ts). `SUM` rỗng ⇒ NULL ⇒ coi là phải giữ. Lọc «có Phiếu» và «còn lại khác 0» làm ở TypeScript bằng hàm «Công nợ đại lý» (số không có biểu thức SQL cùng định nghĩa).
// ĐƠN Ở THÙNG RÁC KHÔNG VÀO (`is_trashed = 0`) — LỆCH CÓ CHỦ Ý so với gạch «Đơn trong Thùng rác vẫn tính» của đặc tả: ADR-0165 Đ2 và ADR-0238 Đ4 (đã duyệt, đứng trên đặc tả)
// quy định «số tính từ đơn thì lọc, số tính từ sổ thì giữ»; ba số của thẻ là số của Phiếu công nợ — tính từ đơn, cùng nguồn với cột «Còn thu» (`POST /api/ledger/balances`) vốn
// đã bỏ đơn đã xoá. Bài quét `tests/audit/thung-rac-quet-khung.mjs` giữ luật đó; muốn đơn đã xoá vẫn tính thì cần một ngoại lệ mới ở bài quét.
// CHỦ ĐÃ QUYẾT ngày 25/12/2026: «Không tính» (được hỏi thẳng «Đơn đã xoá mà đối tác còn nợ: bạn cho tính và hiện ở thẻ «Đối tác nợ» chứ?»). Lịch sử: sổ điều phối
// docs/superpowers/plans/2026-12-24-man-tong-no-doi-tac-thi-cong-nhat-ky.md mục «Đơn trong Thùng rác».
// «CHỈ KHÁCH LẺ» (sửa sau lượt kiểm kế hoạch, điểm 2; ?1 = mã loại «Khách lẻ» `LOAI_NGUOI_MUA_MOI`): «loại đối tác» theo ĐÚNG định nghĩa billing đang dùng cho hạn mức và «Duyệt
// trả sau» (`BEN_DOI_TAC_KHONG_LE` ở duyet-tra-sau-repo.ts; trigger `bil_credit_limit_party_ok`, migration 0141) — vai đang mở thuộc nhóm EXTERNAL, hoặc nhóm OTHER có nhãn đối tác.
// KHÔNG mượn vị từ phí đưa đón của orders (`VE_BEN_DAT_HUONG`): vị từ đó còn tuỳ danh sách được hưởng đang bật, nên tắt hưởng một loại là hồ sơ đổi nhóm. Đọc vai ĐANG MỞ của bên
// đặt (không theo dấu chụp từng đơn) để một bên đặt không nằm ở hai nhóm. Bên đặt không còn vai nào thì ở nhóm đối tác (vẫn cộng vào ô tổng), không bị giấu sau nút «Khách lẻ».
// Chỉ để XẾP NHÓM hiển thị, không phải điều kiện cho phép.
const DON_TINH_CONG_NO = defineSql(
  "billing",
  "doi_tac_no_orders",
  `SELECT s.id, l.order_code, b.staff_id, b.booker_party_id, t.id IS NOT NULL AS tra_sau, t.credit_due_at, t.credit_grace_until, s.completed_at IS NOT NULL AS da_hoan_thanh,
     (EXISTS (SELECT 1 FROM v_pty_open_role k WHERE k.party_id = b.booker_party_id AND k.role_type_code = ?1)
      AND NOT EXISTS (SELECT 1 FROM v_pty_open_role r JOIN v_pty_role_type y ON y.code = r.role_type_code
                      WHERE r.party_id = b.booker_party_id AND r.role_type_code <> ?1 AND (y.role_group = 'EXTERNAL' OR (y.role_group = 'OTHER' AND y.is_partner_label = 1)))) AS chi_khach_le
   FROM v_ord_order_state s JOIN v_ord_order_booker b ON b.id = s.id JOIN v_ord_order_label l ON l.id = s.id LEFT JOIN v_ord_don_tra_sau t ON t.id = s.id
   WHERE s.status = 'confirmed' AND s.is_trashed = 0 AND b.booker_party_id IS NOT NULL
     AND (s.completed_at IS NULL OR NOT EXISTS (SELECT 1 FROM v_ord_so_luong_a a WHERE a.id = s.id AND a.agent_ledger_basis IS 1)
       OR EXISTS (SELECT 1 FROM bil_debt_line g WHERE g.order_id = s.id AND g.kind_code = 'GIA_VON')
       OR COALESCE((SELECT SUM(CASE WHEN d.debtor_party_id = b.booker_party_id THEN d.amount ELSE -d.amount END) FROM bil_debt_line d, (SELECT party_id AS id FROM v_pty_owner_company LIMIT 1) ct
            WHERE d.order_id = s.id AND d.kind_code <> 'ATTRIBUTION' AND ((d.debtor_party_id = b.booker_party_id AND d.creditor_party_id = ct.id) OR (d.debtor_party_id = ct.id AND d.creditor_party_id = b.booker_party_id))), 1) > 0)
   ORDER BY l.order_code`,
);
export async function donTinhCongNo(db: D1Database): Promise<DonTinhCongNoRow[]> {
  return (await db.prepare(DON_TINH_CONG_NO).bind(LOAI_NGUOI_MUA_MOI).all<DonTinhCongNoRow>()).results;
}
