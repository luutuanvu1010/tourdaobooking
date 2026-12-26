// «XOÁ HẲN» ĐƠN, phần của sổ tiền (ADR-0288 Đ3 mục 2, Đ5 và «Làm rõ sau khi duyệt»; migration 0243; Hiến chương v4.0.0 5.5: lệnh có tên được xoá dòng sổ của RIÊNG bản ghi).
// Không bao giờ chạm dòng của đơn khác: đơn dính tiền với đơn ngoài lượt (`donDinhTien`) bị từ chối trước; khoá ngoại là lưới thứ hai.
import { defineSql } from "../../shared/sql-registry.ts";
import { CO_VE, phanXoaHan, sqlDem, sqlGac, sqlXoa, type BangXoaHan, type CauXoaHan } from "../../shared/xoa-han-sql.ts";

const THEO_DON = (x: string) => `order_id ${x}`;
const KHOAN_THU = (x: string) => `receipt_id IN (SELECT id FROM bil_payment_receipt WHERE order_id ${x})`;
const KHOAN_NOP = (x: string) => `remittance_id IN (SELECT id FROM bil_agent_remittance WHERE order_id ${x})`;
const BANG: readonly BangXoaHan[] = [
  ["bil_receipt_proof", KHOAN_THU],
  ["bil_receipt_recon", KHOAN_THU],
  ["bil_receipt_bank_txn", KHOAN_THU],
  ["bil_remittance_proof", KHOAN_NOP],
  ["bil_remittance_bank_txn", KHOAN_NOP],
  ["bil_agent_remittance", THEO_DON],
  ["bil_debt_line", (x) => `COALESCE(order_id, (SELECT p.order_id FROM bil_posting p WHERE p.id = posting_id)) ${x}`],
  ["bil_posting", THEO_DON],
  ["bil_adjustment_request", THEO_DON],
  ["bil_payment_receipt", THEO_DON],
  ["bil_attribution", THEO_DON],
  ["bil_deposit_approval", THEO_DON],
  ["bil_outside_refund", THEO_DON],
  ["bil_accounting_entry", THEO_DON],
  ["bil_soat_tu_ghi", THEO_DON],
  ["bil_credit_reminder", THEO_DON],
];
const DEM = defineSql("billing", "xoa_han_dem", sqlDem(BANG));
const GAC = defineSql("billing", "xoa_han_gac", sqlGac(BANG));
const XOA_BIL_RECEIPT_PROOF = defineSql("billing", "xoa_han_bil_receipt_proof", sqlXoa(BANG[0]!));
const XOA_BIL_RECEIPT_RECON = defineSql("billing", "xoa_han_bil_receipt_recon", sqlXoa(BANG[1]!));
const XOA_BIL_RECEIPT_BANK_TXN = defineSql("billing", "xoa_han_bil_receipt_bank_txn", sqlXoa(BANG[2]!));
const XOA_BIL_REMITTANCE_PROOF = defineSql("billing", "xoa_han_bil_remittance_proof", sqlXoa(BANG[3]!));
const XOA_BIL_REMITTANCE_BANK_TXN = defineSql("billing", "xoa_han_bil_remittance_bank_txn", sqlXoa(BANG[4]!));
const XOA_BIL_AGENT_REMITTANCE = defineSql("billing", "xoa_han_bil_agent_remittance", sqlXoa(BANG[5]!));
const XOA_BIL_DEBT_LINE = defineSql("billing", "xoa_han_bil_debt_line", sqlXoa(BANG[6]!));
const XOA_BIL_POSTING = defineSql("billing", "xoa_han_bil_posting", sqlXoa(BANG[7]!));
const XOA_BIL_ADJUSTMENT_REQUEST = defineSql("billing", "xoa_han_bil_adjustment_request", sqlXoa(BANG[8]!));
const XOA_BIL_PAYMENT_RECEIPT = defineSql("billing", "xoa_han_bil_payment_receipt", sqlXoa(BANG[9]!));
const XOA_BIL_ATTRIBUTION = defineSql("billing", "xoa_han_bil_attribution", sqlXoa(BANG[10]!));
const XOA_BIL_DEPOSIT_APPROVAL = defineSql("billing", "xoa_han_bil_deposit_approval", sqlXoa(BANG[11]!));
const XOA_BIL_OUTSIDE_REFUND = defineSql("billing", "xoa_han_bil_outside_refund", sqlXoa(BANG[12]!));
const XOA_BIL_ACCOUNTING_ENTRY = defineSql("billing", "xoa_han_bil_accounting_entry", sqlXoa(BANG[13]!));
const XOA_BIL_SOAT_TU_GHI = defineSql("billing", "xoa_han_bil_soat_tu_ghi", sqlXoa(BANG[14]!));
const XOA_BIL_CREDIT_REMINDER = defineSql("billing", "xoa_han_bil_credit_reminder", sqlXoa(BANG[15]!));
const CAU: CauXoaHan = { dem: DEM, gac: GAC, xoa: [XOA_BIL_RECEIPT_PROOF, XOA_BIL_RECEIPT_RECON, XOA_BIL_RECEIPT_BANK_TXN, XOA_BIL_REMITTANCE_PROOF, XOA_BIL_REMITTANCE_BANK_TXN, XOA_BIL_AGENT_REMITTANCE, XOA_BIL_DEBT_LINE, XOA_BIL_POSTING, XOA_BIL_ADJUSTMENT_REQUEST, XOA_BIL_PAYMENT_RECEIPT, XOA_BIL_ATTRIBUTION, XOA_BIL_DEPOSIT_APPROVAL, XOA_BIL_OUTSIDE_REFUND, XOA_BIL_ACCOUNTING_ENTRY, XOA_BIL_SOAT_TU_GHI, XOA_BIL_CREDIT_REMINDER] };
const VAO_HANG_CHO = defineSql(
  "billing",
  "xoa_han_tep_vao_hang_cho",
  `INSERT INTO bil_purge_file (id, storage_key, created_at, created_by, updated_at, updated_by)
   SELECT lower(hex(randomblob(16))), k.khoa, ?1, ?2, ?1, ?2 FROM (
     SELECT storage_key AS khoa FROM bil_receipt_proof WHERE r2_deleted_at IS NULL AND ${KHOAN_THU(CO_VE)}
     UNION SELECT storage_key FROM bil_remittance_proof WHERE r2_deleted_at IS NULL AND ${KHOAN_NOP(CO_VE)}) k`,
);
/** Phần tiền của từng mã giao dịch sắp mất (chỉ khoản CÒN HIỆU LỰC, đúng cách `bank_txn_of_code` tính) ⇒ phần đó không gắn lại được cho đơn khác. */
const MA_DA_MAT = defineSql(
  "billing",
  "xoa_han_ma_giao_dich_da_mat",
  `INSERT INTO bil_purged_bank_txn (id, txn_code, transferred_amount, purged_amount, created_at, created_by, updated_at, updated_by)
   SELECT lower(hex(randomblob(16))), m.ma, max(m.thuc), sum(m.tien), ?1, ?2, ?1, ?2 FROM (
     SELECT t.txn_code AS ma, t.transferred_amount AS thuc, r.amount AS tien FROM bil_receipt_bank_txn t JOIN bil_payment_receipt r ON r.id = t.receipt_id
     WHERE r.order_id ${CO_VE} AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)
     UNION ALL
     SELECT t.txn_code, t.transferred_amount, a.amount FROM bil_remittance_bank_txn t JOIN bil_agent_remittance a ON a.id = t.remittance_id
     WHERE a.order_id ${CO_VE} AND a.status_code <> 'REJECTED') m
   GROUP BY m.ma`,
);
export const xoaHanSoTien = phanXoaHan(CAU, (db, v) => [db.prepare(VAO_HANG_CHO).bind(v.at, v.by), db.prepare(MA_DA_MAT).bind(v.at, v.by)]);

/**
 * Đơn KHÁC dính tiền với đơn ?1 (hai chiều): cọc chuyển sang đơn khác, khoản thu chuyển / đảo / thay, dòng nợ trỏ khoản thu hay phiếu sổ của đơn kia, phân định, yêu cầu điều chỉnh.
 * Hai đơn chung một mã giao dịch ngân hàng KHÔNG tính là dính (ADR-0288 «Làm rõ» mục 2).
 */
const dinh = (cap: string): string => `WITH cap(a, b) AS (${cap}) SELECT DISTINCT CASE WHEN a = ?1 THEN b ELSE a END AS id FROM cap WHERE a IS NOT NULL AND b IS NOT NULL AND a <> b AND ?1 IN (a, b)`;
// Mỗi cặp một câu (D1 đặt trần thấp cho số vế của câu ghép — đã gặp 8/12): chạy chung một `batch` chỉ đọc.
const DINH_1 = defineSql("billing", "xoa_han_dinh_tien_1", dinh("SELECT order_id AS a, target_order_id AS b FROM bil_deposit_approval"));
const DINH_2 = defineSql("billing", "xoa_han_dinh_tien_2", dinh("SELECT r.order_id, g.order_id FROM bil_payment_receipt r JOIN bil_payment_receipt g ON g.id IN (r.transfer_of_id, r.reverses_id, r.replacement_id)"));
const DINH_3 = defineSql("billing", "xoa_han_dinh_tien_3", dinh("SELECT r.order_id, d.order_id FROM bil_payment_receipt r JOIN bil_deposit_approval d ON d.id = r.approval_id"));
const DINH_4 = defineSql("billing", "xoa_han_dinh_tien_4", dinh("SELECT r.order_id, p.order_id FROM bil_payment_receipt r JOIN bil_attribution p ON p.id = r.attribution_id"));
const DINH_5 = defineSql("billing", "xoa_han_dinh_tien_5", dinh("SELECT n.order_id, r.order_id FROM bil_debt_line n JOIN bil_payment_receipt r ON r.id = n.receipt_id"));
const DINH_6 = defineSql("billing", "xoa_han_dinh_tien_6", dinh("SELECT n.order_id, p.order_id FROM bil_debt_line n JOIN bil_posting p ON p.id = n.posting_id"));
const DINH_7 = defineSql("billing", "xoa_han_dinh_tien_7", dinh("SELECT n.order_id, g.order_id FROM bil_debt_line n JOIN bil_debt_line g ON g.id = n.reverses_line_id"));
const DINH_8 = defineSql("billing", "xoa_han_dinh_tien_8", dinh("SELECT p.order_id, g.order_id FROM bil_posting p JOIN bil_posting g ON g.id = p.reverses_posting_id"));
const DINH_9 = defineSql("billing", "xoa_han_dinh_tien_9", dinh("SELECT p.order_id, y.order_id FROM bil_posting p JOIN bil_adjustment_request y ON y.id = p.request_id"));
const DINH_10 = defineSql("billing", "xoa_han_dinh_tien_10", dinh("SELECT y.order_id, g.order_id FROM bil_adjustment_request y JOIN bil_adjustment_request g ON g.id = y.target_id"));
const DINH_11 = defineSql("billing", "xoa_han_dinh_tien_11", dinh("SELECT y.order_id, g.order_id FROM bil_attribution y JOIN bil_attribution g ON g.id IN (y.target_id, y.root_id)"));
const DINH_12 = defineSql("billing", "xoa_han_dinh_tien_12", dinh("SELECT n.order_id, p.order_id FROM bil_agent_remittance n JOIN bil_posting p ON p.id = n.posting_id"));
const DINH_13 = defineSql("billing", "xoa_han_dinh_tien_13", dinh("SELECT h.order_id, g.order_id FROM bil_outside_refund h JOIN bil_outside_refund g ON g.id = h.target_id"));
const DINH = [DINH_1, DINH_2, DINH_3, DINH_4, DINH_5, DINH_6, DINH_7, DINH_8, DINH_9, DINH_10, DINH_11, DINH_12, DINH_13];
export async function donDinhTien(db: D1Database, orderId: string): Promise<string[]> {
  const kq = await db.batch<{ id: string }>(DINH.map((c) => db.prepare(c).bind(orderId)));
  return [...new Set(kq.flatMap((r) => r.results.map((x) => x.id)))];
}

const TOM_TAT = defineSql(
  "billing",
  "xoa_han_tom_tat",
  `SELECT
     (SELECT COALESCE(sum(CASE r.kind_code WHEN 'CUSTOMER_REFUND' THEN -r.amount ELSE r.amount END), 0) FROM bil_payment_receipt r
       WHERE r.order_id = ?1 AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)) AS da_thu,
     (SELECT json_group_array(DISTINCT k.so) FROM (SELECT trim(invoice_number) AS so FROM bil_accounting_entry WHERE order_id = ?1 AND trim(COALESCE(invoice_number, '')) <> '') k) AS hoa_don,
     (SELECT json_group_array(k.thang) FROM (SELECT DISTINCT substr(n.ngay, 1, 7) AS thang FROM (
        SELECT occurred_date AS ngay FROM bil_payment_receipt WHERE order_id = ?1 UNION SELECT occurred_date FROM bil_posting WHERE order_id = ?1
        UNION SELECT occurred_date FROM bil_outside_refund WHERE order_id = ?1) n WHERE substr(n.ngay, 1, 7) IN (SELECT period FROM v_ky_closed_period) ORDER BY 1) k) AS thang_khoa`,
);
export interface TomTatTienXoaHan { daThu: number; soHoaDon: string[]; thangDaKhoa: string[] }
export async function tomTatTienXoaHan(db: D1Database, orderId: string): Promise<TomTatTienXoaHan> {
  const r = await db.prepare(TOM_TAT).bind(orderId).first<{ da_thu: number; hoa_don: string; thang_khoa: string }>();
  if (!r) throw new Error("xoa_han_tom_tat_rong");
  return { daThu: r.da_thu, soHoaDon: JSON.parse(r.hoa_don) as string[], thangDaKhoa: JSON.parse(r.thang_khoa) as string[] };
}

const CHO_GO = defineSql("billing", "xoa_han_tep_cho_go", "SELECT id, storage_key FROM bil_purge_file WHERE r2_deleted_at IS NULL ORDER BY created_at, id LIMIT ?1");
const DA_GO = defineSql("billing", "xoa_han_tep_da_go", "UPDATE bil_purge_file SET r2_deleted_at = ?2, updated_at = ?2 WHERE id = ?1 AND r2_deleted_at IS NULL");
export const tepXoaHanChoGo = async (db: D1Database, toiDa: number) => (await db.prepare(CHO_GO).bind(toiDa).all<{ id: string; storage_key: string }>()).results;
export const danhDauTepXoaHanDaGo = async (db: D1Database, id: string, at: string): Promise<number> => (await db.prepare(DA_GO).bind(id, at).run()).meta.changes;
