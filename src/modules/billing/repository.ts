// SQL của module billing (bảng `bil_*`, migration 0045 — sổ tiền lượt 1). Module NGHIÊM từ ngày đầu (ADR-0024 điều 1; `STRICT` ở src/architecture.test.ts):
// mọi câu qua `defineSql` (câu TĨNH, tham số ?N) và chịu bài EXPLAIN — chỉ chạm bảng `bil_` và view công bố của module được phép phụ thuộc
// (`v_ord_order_state`, `v_ord_order_owner`, `v_ord_order_label` của orders; `v_pty_owner_company`, `v_pty_party_label` của parties; `v_stf_staff_label` của
// staff). Ghi bảng của module khác (orders, dispatch) thì nhận câu CHƯA CHẠY từ index.ts của module chủ rồi gộp vào CÙNG `db.batch()` (ADR-0002 quy tắc 3).
// Import kèm đuôi .ts (bài kiểm kiến trúc nạp tệp này thẳng bằng Node).
//
// CHỈ-THÊM: không câu UPDATE/DELETE nào trên bảng bil_ (trigger cấm). Mỗi câu ghi có LÍNH GÁC trong câu (EXISTS …) để câu sau chỉ áp khi câu trước đã áp —
// bên thua đua không để lại dòng nào (kế hoạch §3.3).
import { defineSql } from "../../shared/sql-registry.ts";
import { DAU_CHAN_XOA } from "../../shared/thung-rac.ts";
import { cauDemVuongMau, gacTuDem, trongTap } from "../../shared/thung-rac-ho-so.ts";
import { dkYeuCauConCho } from "./dieu-chinh-repo.ts";
import { dkNopCho } from "./khoan-nop-repo.ts";

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Đọc
// ---------------------------------------------------------------------------------------------------------------------------------------------------
const RECEIPT_COLS = `r.id, r.order_id, r.kind_code, r.amount, r.collector_party_id, r.collector_role_code, r.method_code, r.collected_for_party_id, r.stage_code, r.occurred_date,
  r.reverses_id, r.note, r.created_at, r.created_by, r.approval_id, r.transfer_of_id, r.replacement_id, pl.display_name AS collector_label, sl.label AS created_by_label`;
const RECEIPT_JOIN = `FROM bil_payment_receipt r LEFT JOIN v_pty_party_label pl ON pl.id = r.collector_party_id LEFT JOIN v_stf_staff_label sl ON sl.id = r.created_by`;

const RECEIPTS_OF_ORDER = defineSql("billing", "receipts_of_order", `SELECT ${RECEIPT_COLS} ${RECEIPT_JOIN} WHERE r.order_id = ?1 ORDER BY r.rowid`);
const RECEIPTS_OF_ORDERS = defineSql(
  "billing",
  "receipts_of_orders",
  `SELECT r.id, r.order_id, r.kind_code, r.amount, r.collector_party_id, r.collector_role_code, r.reverses_id, r.approval_id, r.note, r.transfer_of_id, r.method_code, r.created_at, r.replacement_id, r.collected_for_party_id FROM bil_payment_receipt r
   WHERE r.order_id IN (SELECT value FROM json_each(?1)) ORDER BY r.rowid`,
);
const RECEIPT_BY_ID = defineSql("billing", "receipt_by_id", `SELECT ${RECEIPT_COLS} ${RECEIPT_JOIN} WHERE r.id = ?1`);
// Bản vá L1 (lượt soát 2, 25/12/2026): mọi khoản thu của các ĐƠN NGUỒN của lệnh «chuyển tiền sang đơn mới» — ?1 = mảng JSON mã «nửa chi» (`transfer_of_id` của khoản ở đơn nhận).
// Chỉ khoá, vai, mốc ghi: để lần ngược chuỗi về khoản gốc (`mocGhiGoc`, rules.ts). Không số tiền, không ghi chú.
const KHOAN_CUA_DON_NGUON = defineSql(
  "billing",
  "receipts_of_transfer_sources",
  `SELECT g.id, g.order_id, g.kind_code, g.collector_party_id, g.reverses_id, g.replacement_id, g.transfer_of_id, g.created_at FROM bil_payment_receipt g
   WHERE g.order_id IN (SELECT c.order_id FROM bil_payment_receipt c WHERE c.id IN (SELECT value FROM json_each(?1))) ORDER BY g.rowid`,
);

export interface ReceiptDbRow {
  id: string;
  order_id: string;
  kind_code: "CUSTOMER_PAYMENT" | "CUSTOMER_REFUND";
  amount: number;
  collector_party_id: string | null;
  collector_role_code: "COMPANY" | "STAFF" | "BOOKER" | "SUPPLIER" | "UNKNOWN";
  method_code: string;
  /** «Thu cho ai» (ADR-0078 điều 9): công ty chủ, hoặc nhà cung cấp của đơn (sổ đại lý đợt 2 Task 5). */
  collected_for_party_id: string;
  stage_code: string;
  occurred_date: string;
  reverses_id: string | null;
  note: string | null;
  created_at: string;
  created_by: string | null;
  /** Khoản duyệt hoàn cọc (0079) — lần chi hoàn / nửa chi của lệnh chuyển. */
  approval_id: string | null;
  /** Nửa thu ở đơn nhận trỏ nửa chi ở đơn huỷ (0079). */
  transfer_of_id: string | null;
  /** Dấu nối của lô «Sửa khoản thu đã ghi» / phân định (0083): khoản mới và dòng đảo của một lô mang cùng mã. Để lần chuỗi về khoản gốc (bản vá L1). */
  replacement_id: string | null;
  collector_label: string | null;
  created_by_label: string | null;
}
export const receiptsOfOrder = async (db: D1Database, orderId: string): Promise<ReceiptDbRow[]> =>
  (await db.prepare(RECEIPTS_OF_ORDER).bind(orderId).all<ReceiptDbRow>()).results;
export async function receiptsOfOrders(db: D1Database, orderIds: readonly string[]): Promise<Pick<ReceiptDbRow, "id" | "order_id" | "kind_code" | "amount" | "collector_party_id" | "collector_role_code" | "reverses_id" | "approval_id" | "note" | "transfer_of_id" | "method_code" | "created_at" | "replacement_id" | "collected_for_party_id">[]> {
  if (orderIds.length === 0) return [];
  return (await db.prepare(RECEIPTS_OF_ORDERS).bind(JSON.stringify(orderIds)).all<ReceiptDbRow>()).results;
}
// Bản vá L1 (lượt soát 3, 25/12/2026): NGƯỜI CẦM của từng khoản thu = bên nợ của dòng giữ hộ GỐC gắn với khoản (dòng đảo không tính; dòng gốc đã bị đảo về sau vẫn tính — câu hỏi là
// «ai đã cầm món tiền này», để lần chuỗi chuyển về khoản gốc). «Công ty thu» tiền mặt ghi người thu là Công ty nhưng dòng giữ hộ nằm trên người khai. ?1 = mảng JSON mã khoản thu.
const NGUOI_CAM_CUA_KHOAN = defineSql(
  "billing",
  "receipt_holder_of_receipts",
  `SELECT l.receipt_id, l.debtor_party_id FROM bil_debt_line l
   WHERE l.kind_code = 'HELD' AND l.reverses_line_id IS NULL AND l.receipt_id IN (SELECT value FROM json_each(?1)) ORDER BY l.rowid`,
);
/** Mã khoản thu → hồ sơ người cầm (dòng giữ hộ gốc đầu tiên của khoản). Khoản không có dòng giữ hộ không có khoá — nơi gọi lấy người thu. */
export async function nguoiCamCuaKhoan(db: D1Database, receiptIds: readonly string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (receiptIds.length === 0) return out;
  for (const r of (await db.prepare(NGUOI_CAM_CUA_KHOAN).bind(JSON.stringify(receiptIds)).all<{ receipt_id: string; debtor_party_id: string }>()).results) {
    if (!out.has(r.receipt_id)) out.set(r.receipt_id, r.debtor_party_id);
  }
  return out;
}
/** Cột của một khoản thu đủ để lần chuỗi sửa / chuyển về khoản gốc. */
export type KhoanChuoiDbRow = Pick<ReceiptDbRow, "id" | "order_id" | "kind_code" | "collector_party_id" | "reverses_id" | "replacement_id" | "transfer_of_id" | "created_at">;
export async function khoanCuaDonNguon(db: D1Database, nuaChiIds: readonly string[]): Promise<KhoanChuoiDbRow[]> {
  if (nuaChiIds.length === 0) return [];
  return (await db.prepare(KHOAN_CUA_DON_NGUON).bind(JSON.stringify(nuaChiIds)).all<KhoanChuoiDbRow>()).results;
}
export const receiptById = (db: D1Database, id: string): Promise<ReceiptDbRow | null> => db.prepare(RECEIPT_BY_ID).bind(id).first<ReceiptDbRow>();

const LINE_COLS = `l.id, l.posting_id, l.debtor_party_id, l.creditor_party_id, l.amount, l.kind_code, l.order_id, l.receipt_id, l.reverses_line_id, l.created_at, l.agent_debt_basis,
  p.kind_code AS posting_kind, p.occurred_date, p.reason, ol.order_code`;
const LINE_JOIN = `FROM bil_debt_line l JOIN bil_posting p ON p.id = l.posting_id LEFT JOIN v_ord_order_label ol ON ol.id = l.order_id`;
const LINES_OF_ORDER = defineSql("billing", "lines_of_order", `SELECT ${LINE_COLS} ${LINE_JOIN} WHERE l.order_id = ?1 ORDER BY l.rowid`);
// ADR-0165 Đ3, ADR-0238 Đ1 (Task 5): sổ của một bên giữ MỌI dòng, kể cả của đơn đã xoá — cột `don_da_xoa` (1 = đơn đang ở Thùng rác, view công bố của orders) để thay tên bằng «Đơn đã xoá».
const LINES_OF_PARTY = defineSql(
  "billing",
  "lines_of_party",
  `SELECT ${LINE_COLS}, (l.order_id IN (SELECT order_id FROM v_ord_order_trash)) AS don_da_xoa ${LINE_JOIN} WHERE l.debtor_party_id = ?1 OR l.creditor_party_id = ?1 ORDER BY l.rowid`,
);
/**
 * ADR-0281 Đ3 (ô «Đối tác nộp trước» của Sổ công nợ): MỌI dòng sổ của những đơn đang có dòng nộp mang dấu «nộp theo công nợ đại lý» mà đơn CHƯA huỷ và CHƯA qua bước
 * «Đối tác đã trả đủ» (view công bố `v_ord_order_state`). Số tính ở mã bằng hàm thuần `nopTruocChoChot` — câu này chỉ chọn đơn, không cộng tiền.
 */
const LINES_NOP_TRUOC_CHO_CHOT = defineSql(
  "billing",
  "lines_nop_truoc_cho_chot",
  `SELECT l.order_id, l.debtor_party_id, l.creditor_party_id, l.amount, l.agent_debt_basis FROM bil_debt_line l
   WHERE l.order_id IN (
     SELECT m.order_id FROM bil_debt_line m JOIN v_ord_order_state s ON s.id = m.order_id
     WHERE m.agent_debt_basis = 1 AND s.status <> 'cancelled' AND s.delivered_at IS NULL)
   ORDER BY l.rowid`,
);
export type DongNopTruocRow = { order_id: string; debtor_party_id: string; creditor_party_id: string; amount: number; agent_debt_basis: number };
export const linesNopTruocChoChot = async (db: D1Database): Promise<DongNopTruocRow[]> => (await db.prepare(LINES_NOP_TRUOC_CHO_CHOT).all<DongNopTruocRow>()).results;
const LINES_OF_RECEIPT = defineSql("billing", "lines_of_receipt", `SELECT ${LINE_COLS} ${LINE_JOIN} WHERE l.receipt_id = ?1 ORDER BY l.rowid`);
const LINE_BY_ID = defineSql("billing", "line_by_id", `SELECT ${LINE_COLS} ${LINE_JOIN} WHERE l.id = ?1`);
const LINE_REVERSED = defineSql("billing", "line_reversed", `SELECT id FROM bil_debt_line WHERE reverses_line_id = ?1`);

export interface LineDbRow {
  id: string;
  posting_id: string;
  debtor_party_id: string;
  creditor_party_id: string;
  amount: number;
  kind_code: "HELD" | "SETTLEMENT" | "REFUND" | "HOA_HONG" | "GIAM_GIA_BEN_DAT" | "GIA_VON" | "ATTRIBUTION" | "PHI_DUA_DON" | "MUA_GIA_DAI_LY" | "THU_HO";
  order_id: string | null;
  receipt_id: string | null;
  reverses_line_id: string | null;
  created_at: string;
  /** 1 = dòng nộp mang dấu «nộp theo công nợ đại lý» (ADR-0280 Đ3 mục 3, migration 0241). */
  agent_debt_basis: number;
  posting_kind: string;
  occurred_date: string;
  reason: string | null;
  order_code: string | null;
}
export const linesOfOrder = async (db: D1Database, orderId: string): Promise<LineDbRow[]> => (await db.prepare(LINES_OF_ORDER).bind(orderId).all<LineDbRow>()).results;
export const linesOfParty = async (db: D1Database, partyId: string): Promise<(LineDbRow & { don_da_xoa: number | null })[]> =>
  (await db.prepare(LINES_OF_PARTY).bind(partyId).all<LineDbRow & { don_da_xoa: number | null }>()).results;
export const linesOfReceipt = async (db: D1Database, receiptId: string): Promise<LineDbRow[]> => (await db.prepare(LINES_OF_RECEIPT).bind(receiptId).all<LineDbRow>()).results;
export const lineById = (db: D1Database, id: string): Promise<LineDbRow | null> => db.prepare(LINE_BY_ID).bind(id).first<LineDbRow>();
export const lineReversed = async (db: D1Database, id: string): Promise<boolean> => (await db.prepare(LINE_REVERSED).bind(id).first()) !== null;

// ADR-0068 G10 (gộp hồ sơ): số dòng nợ CÒN HIỆU LỰC (không phải dòng đảo, chưa bị đảo) có hồ sơ ?1 ở một chân. Chỉ đếm — không số tiền.
const SO_DONG_NO_CUA_NGUOI = defineSql(
  "billing",
  "so_dong_no_cua_nguoi",
  `SELECT count(*) AS n FROM bil_debt_line l
   WHERE (l.debtor_party_id = ?1 OR l.creditor_party_id = ?1) AND l.reverses_line_id IS NULL
     AND NOT EXISTS (SELECT 1 FROM bil_debt_line x WHERE x.reverses_line_id = l.id)`,
);
export async function soDongNoCuaNguoiRow(db: D1Database, partyId: string): Promise<number> {
  return (await db.prepare(SO_DONG_NO_CUA_NGUOI).bind(partyId).first<{ n: number }>())?.n ?? 0;
}

/** Số dư mọi bên với công ty chủ (dương = bên đó đang giữ tiền của công ty) — màn sổ của Kế toán. */
const BALANCES_WITH_OWNER = defineSql(
  "billing",
  "balances_with_owner",
  `SELECT b.party_id, pl.display_name AS label, SUM(b.balance) AS balance FROM v_bil_party_balance b LEFT JOIN v_pty_party_label pl ON pl.id = b.party_id
   WHERE b.counterparty_id = (SELECT party_id FROM v_pty_owner_company LIMIT 1) GROUP BY b.party_id, pl.display_name HAVING SUM(b.balance) <> 0 ORDER BY pl.sort_key`,
);
export const balancesWithOwner = async (db: D1Database): Promise<{ party_id: string; label: string | null; balance: number }[]> =>
  (await db.prepare(BALANCES_WITH_OWNER).all<{ party_id: string; label: string | null; balance: number }>()).results;

/**
 * Số dư mọi bên với công ty chủ TÍNH ĐẾN ngày ?1 (khoá tháng — ADR-0080 D1: bảng kiểm trước khi khoá): cùng phép cộng hai chiều như view `v_bil_party_balance`
 * (dòng nợ + dòng đảo chiều) nhưng chỉ lấy dòng nợ có NGÀY PHÁT SINH của phiếu nguồn `<= ?1`. Cùng quy ước dấu và bộ lọc công ty chủ như `BALANCES_WITH_OWNER`.
 * Không có dòng nào sau ngày ?1 ⇒ trùng `balancesWithOwner` (bài "ca 6b" ở `khoa-thang.test.ts`: khoản thu ba người giữ, quyết toán, đảo khoản thu, hoàn khách — so từng người, không số cứng).
 */
const BALANCES_AT = defineSql(
  "billing",
  "balances_at",
  `SELECT b.party_id, pl.display_name AS label, SUM(b.so) AS balance FROM (
     SELECT l.debtor_party_id AS party_id, l.creditor_party_id AS counterparty_id, l.amount AS so FROM bil_debt_line l JOIN bil_posting p ON p.id = l.posting_id WHERE p.occurred_date <= ?1
     UNION ALL
     SELECT l.creditor_party_id, l.debtor_party_id, -l.amount FROM bil_debt_line l JOIN bil_posting p ON p.id = l.posting_id WHERE p.occurred_date <= ?1
   ) b LEFT JOIN v_pty_party_label pl ON pl.id = b.party_id
   WHERE b.counterparty_id = (SELECT party_id FROM v_pty_owner_company LIMIT 1) GROUP BY b.party_id, pl.display_name HAVING SUM(b.so) <> 0 ORDER BY pl.sort_key`,
);
export const balancesAt = async (db: D1Database, ngayCuoi: string): Promise<{ party_id: string; label: string | null; balance: number }[]> =>
  (await db.prepare(BALANCES_AT).bind(ngayCuoi).all<{ party_id: string; label: string | null; balance: number }>()).results;

/**
 * Khoản phải nộp do phân định của từng bên TÍNH ĐẾN ngày ?1 (ADR-0116; cùng phép tách `tachKhoanPhanDinh`, theo từng đơn: chỉ tiền nộp vượt tiền đang giữ mới trừ vào khoản, hoa hồng, giá vốn không tính). Dùng cho Sổ công nợ và bảng khoá tháng.
 */
const PHAN_DINH_THEO_BEN = defineSql(
  "billing",
  "phan_dinh_theo_ben",
  `SELECT x.ben AS party_id, pl.display_name AS label, SUM(MAX(0, x.khoan - MIN(MAX(0, -x.nop), MAX(0, -x.giu_ho)))) AS khoan FROM (
     SELECT CASE WHEN l.creditor_party_id = ct.id THEN l.debtor_party_id ELSE l.creditor_party_id END AS ben, l.order_id,
       SUM(CASE WHEN l.kind_code <> 'ATTRIBUTION' THEN 0 WHEN l.creditor_party_id = ct.id THEN l.amount ELSE -l.amount END) AS khoan,
       SUM(CASE WHEN l.kind_code NOT IN ('HELD', 'SETTLEMENT', 'REFUND') THEN 0 WHEN l.creditor_party_id = ct.id THEN l.amount ELSE -l.amount END) AS giu_ho,
       SUM(CASE WHEN l.kind_code <> 'SETTLEMENT' THEN 0 WHEN l.creditor_party_id = ct.id THEN l.amount ELSE -l.amount END) AS nop
     FROM bil_debt_line l JOIN bil_posting p ON p.id = l.posting_id JOIN (SELECT party_id AS id FROM v_pty_owner_company LIMIT 1) ct ON l.creditor_party_id = ct.id OR l.debtor_party_id = ct.id
     WHERE p.occurred_date <= ?1 AND l.order_id IN (SELECT order_id FROM bil_debt_line WHERE kind_code = 'ATTRIBUTION')
     GROUP BY ben, l.order_id
   ) x LEFT JOIN v_pty_party_label pl ON pl.id = x.ben GROUP BY x.ben, pl.display_name HAVING SUM(MAX(0, x.khoan - MIN(MAX(0, -x.nop), MAX(0, -x.giu_ho)))) > 0`,
);
export const phanDinhTheoBen = async (db: D1Database, ngayCuoi: string): Promise<{ party_id: string; label: string | null; khoan: number }[]> =>
  (await db.prepare(PHAN_DINH_THEO_BEN).bind(ngayCuoi).all<{ party_id: string; label: string | null; khoan: number }>()).results;

/** Tháng ("YYYY-MM") của dòng sổ tiền sớm nhất (khoản thu, phiếu, dòng hoàn ngoài) — lần khoá tháng ĐẦU TIÊN không được bắt đầu SAU tháng này (ADR-0080 D1). */
const THANG_SO_SOM_NHAT = defineSql(
  "billing",
  "earliest_ledger_month",
  `SELECT substr(min(d), 1, 7) AS thang FROM (SELECT min(occurred_date) AS d FROM bil_payment_receipt UNION ALL SELECT min(occurred_date) FROM bil_posting
   UNION ALL SELECT min(occurred_date) FROM bil_outside_refund)`,
);
export const earliestLedgerMonth = async (db: D1Database): Promise<string | null> => (await db.prepare(THANG_SO_SOM_NHAT).first<{ thang: string | null }>())?.thang ?? null;

/**
 * Khoản do người không phải Kế toán khai, CHƯA được Kế toán xác nhận — CÙNG định nghĩa với `khoanChoXacNhan` (rules.ts) của màn đơn. Hai đường (ADR-0120):
 * khoản CŨ — tiền mặt «Công ty thu»: dòng giữ hộ trên người khai chưa bị đảo (H3) VÀ người khai còn giữ hộ trên đơn ≥ số của dòng (đã «Nộp» đủ ⇒ hết chờ);
 * số giữ hộ CHỈ cộng `b.kind_code IN (…)` = `LOAI_DONG_GIU_HO` (HAI NƠI với `soDuGiuHo` và trigger `bil_debt_line_held_once` — bài ben-kia.test.ts);
 * khoản MỚI — dấu DECLARED (`bil_receipt_recon`, 0099) chưa có CONFIRMED, khoản thu còn hiệu lực: «Công ty thu» chuyển khoản, khách trả cho bên đặt, khách trả tại
 * quầy nhà cung cấp (ADR-0132), tiền mặt nhân viên đã thu ở đơn theo luật sổ mới (vai STAFF — ADR-0287; `ben_kia` = tên nhân viên). `collector_role_code` để màn Kế toán phân loại; `ben_kia` = tên người thu khi là bên đặt / nhà cung cấp. `ngay_khai` = ngày
 * dân sự khai (gốc tính "quá 3 ngày"). `ben` = hồ sơ mà lệnh xác nhận sẽ ghi dòng tiền trỏ tới: người khai còn giữ hộ (khoản CŨ), người thu (khoản MỚI) — MỘT định nghĩa cho danh sách
 * chờ và điều kiện chặn Xoá «còn khoản thu chờ xác nhận» (`DEM_KHOAN_THU_CHO_CUA_TAP` — bổ sung ruling 38, lớp chặn khoản chờ).
 */
const KHOAN_CHO_XAC_NHAN = `
     SELECT r.rowid AS ord, r.id AS receipt_id, r.order_id, ol.order_code, r.amount, r.occurred_date, pl.display_name AS nguoi_khai, r.occurred_date AS ngay_khai,
       r.collector_role_code, NULL AS ben_kia, l.debtor_party_id AS ben
     FROM bil_payment_receipt r JOIN bil_debt_line l ON l.receipt_id = r.id AND l.kind_code = 'HELD' AND l.reverses_line_id IS NULL
     LEFT JOIN v_ord_order_label ol ON ol.id = r.order_id LEFT JOIN v_pty_party_label pl ON pl.id = l.debtor_party_id
     WHERE r.collector_role_code = 'COMPANY' AND r.reverses_id IS NULL
       AND NOT EXISTS (SELECT 1 FROM bil_debt_line x WHERE x.reverses_line_id = l.id)
       AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt y WHERE y.reverses_id = r.id)
       AND (SELECT COALESCE(SUM(CASE WHEN b.debtor_party_id = l.debtor_party_id THEN b.amount ELSE -b.amount END), 0) FROM bil_debt_line b
            WHERE b.order_id = l.order_id AND b.kind_code IN ('HELD', 'SETTLEMENT', 'REFUND')
              AND ((b.debtor_party_id = l.debtor_party_id AND b.creditor_party_id = l.creditor_party_id)
                OR (b.debtor_party_id = l.creditor_party_id AND b.creditor_party_id = l.debtor_party_id))) >= l.amount
     UNION ALL
     SELECT r.rowid, r.id, r.order_id, ol.order_code, r.amount, r.occurred_date, sl.label, d.occurred_date, r.collector_role_code,
       CASE WHEN r.collector_role_code IN ('BOOKER', 'SUPPLIER', 'STAFF') THEN pl.display_name END, r.collector_party_id
     FROM bil_payment_receipt r JOIN bil_receipt_recon d ON d.receipt_id = r.id AND d.kind_code = 'DECLARED'
     LEFT JOIN v_ord_order_label ol ON ol.id = r.order_id LEFT JOIN v_stf_staff_label sl ON sl.id = r.created_by
     LEFT JOIN v_pty_party_label pl ON pl.id = r.collector_party_id
     WHERE r.reverses_id IS NULL
       AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt y WHERE y.reverses_id = r.id)
       AND NOT EXISTS (SELECT 1 FROM bil_receipt_recon c WHERE c.receipt_id = r.id AND c.kind_code = 'CONFIRMED')`;
const PENDING_COMPANY = defineSql(
  "billing",
  "pending_company",
  `SELECT t.receipt_id, t.order_id, t.order_code, t.amount, t.occurred_date, t.nguoi_khai, t.ngay_khai, t.collector_role_code, t.ben_kia FROM (${KHOAN_CHO_XAC_NHAN}
   ) t ORDER BY t.ord`,
);
export const pendingCompany = async (db: D1Database) =>
  (await db.prepare(PENDING_COMPANY).all<{
    receipt_id: string; order_id: string; order_code: string | null; amount: number; occurred_date: string; nguoi_khai: string | null; ngay_khai: string;
    collector_role_code: "COMPANY" | "BOOKER" | "SUPPLIER" | "STAFF"; ben_kia: string | null;
  }>()).results;

// ---- Dấu đối chiếu của khoản "Công ty thu" MỚI (ADR-0120 Điều 1; bảng `bil_receipt_recon`, 0099) — chỉ-thêm ----
const RECON_OF_ORDER = defineSql(
  "billing",
  "recon_of_order",
  `SELECT d.receipt_id, d.kind_code, d.occurred_date FROM bil_receipt_recon d JOIN bil_payment_receipt r ON r.id = d.receipt_id WHERE r.order_id = ?1 ORDER BY d.rowid`,
);
export interface ReconDbRow {
  receipt_id: string;
  kind_code: "DECLARED" | "CONFIRMED";
  occurred_date: string;
}
export const reconOfOrder = async (db: D1Database, orderId: string): Promise<ReconDbRow[]> => (await db.prepare(RECON_OF_ORDER).bind(orderId).all<ReconDbRow>()).results;
const RECON_OF_RECEIPT = defineSql("billing", "recon_of_receipt", `SELECT receipt_id, kind_code, occurred_date FROM bil_receipt_recon WHERE receipt_id = ?1 ORDER BY rowid`);
export const reconOfReceipt = async (db: D1Database, receiptId: string): Promise<ReconDbRow[]> => (await db.prepare(RECON_OF_RECEIPT).bind(receiptId).all<ReconDbRow>()).results;

/** Dấu DECLARED — chỉ áp khi khoản thu ?2 đã được chèn trong lô (lính gác); trigger `bil_receipt_recon_declared` canh loại khoản thu. */
const RECON_INSERT = defineSql(
  "billing",
  "recon_insert",
  `INSERT INTO bil_receipt_recon (id, receipt_id, kind_code, occurred_date, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?5, ?6 WHERE EXISTS (SELECT 1 FROM bil_payment_receipt WHERE id = ?2)`,
);
export const reconInsertStatement = (db: D1Database, v: { id: string; receiptId: string; kind: "DECLARED" | "CONFIRMED"; occurredDate: string; at: string; by: string }) =>
  db.prepare(RECON_INSERT).bind(v.id, v.receiptId, v.kind, v.occurredDate, v.at, v.by);
/**
 * ADR-0246 Đ4: dấu CONFIRMED của lời khai «Khách đã trả đối tác» ghi kèm khoản nộp — chỉ chèn khi khoản nộp ?7 CÒN CHỜ (cùng lính gác với `POSTING_IF_REMITTANCE_PENDING`):
 * Kế toán khác vừa từ chối / xác nhận khoản nộp thì lô thua không để lại dấu «đã nhận». Trigger `bil_receipt_recon_confirmed` (0099) vẫn canh «còn DECLARED, lần thu chưa bị đảo».
 */
const RECON_IF_REMITTANCE_PENDING = defineSql(
  "billing",
  "recon_if_remittance_pending",
  `INSERT INTO bil_receipt_recon (id, receipt_id, kind_code, occurred_date, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?5, ?6 WHERE EXISTS (SELECT 1 FROM bil_agent_remittance WHERE id = ?7 AND status_code = 'PENDING')`,
);
export const reconIfRemittancePendingStatement = (
  db: D1Database, r: { id: string; receiptId: string; kind: "CONFIRMED"; occurredDate: string; at: string; by: string }, remittanceId: string,
): D1PreparedStatement => db.prepare(RECON_IF_REMITTANCE_PENDING).bind(r.id, r.receiptId, r.kind, r.occurredDate, r.at, r.by, remittanceId);

/** Khoản thu người thu CHƯA RÕ còn hiệu lực (cọc cũ chuyển sang — việc của Kế toán, ADR-0026 đ9). */
const UNKNOWN_RECEIPTS = defineSql(
  "billing",
  "unknown_receipts",
  `SELECT r.id AS receipt_id, r.order_id, ol.order_code, r.amount, r.occurred_date FROM bil_payment_receipt r LEFT JOIN v_ord_order_label ol ON ol.id = r.order_id
   WHERE r.collector_role_code = 'UNKNOWN' AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt y WHERE y.reverses_id = r.id)
   ORDER BY r.rowid`,
);
export const unknownReceipts = async (db: D1Database) =>
  (await db.prepare(UNKNOWN_RECEIPTS).all<{ receipt_id: string; order_id: string; order_code: string | null; amount: number; occurred_date: string }>()).results;

const OWNER_COMPANY = defineSql("billing", "owner_company", `SELECT party_id FROM v_pty_owner_company LIMIT 1`);
export async function ownerCompanyId(db: D1Database): Promise<string | null> {
  return (await db.prepare(OWNER_COMPANY).first<{ party_id: string }>())?.party_id ?? null;
}

const PARTY_LABELS = defineSql("billing", "party_labels", `SELECT id, display_name, active FROM v_pty_party_label WHERE id IN (SELECT value FROM json_each(?1))`);
export async function partyLabels(db: D1Database, ids: readonly string[]): Promise<Map<string, { label: string; active: boolean }>> {
  if (ids.length === 0) return new Map();
  const rows = (await db.prepare(PARTY_LABELS).bind(JSON.stringify(ids)).all<{ id: string; display_name: string; active: number }>()).results;
  return new Map(rows.map((r) => [r.id, { label: r.display_name, active: r.active === 1 }]));
}

const ORDER_OWNERS = defineSql("billing", "order_owners", `SELECT id, staff_id FROM v_ord_order_owner WHERE id IN (SELECT value FROM json_each(?1))`);
export async function orderOwners(db: D1Database, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  return new Map((await db.prepare(ORDER_OWNERS).bind(JSON.stringify(ids)).all<{ id: string; staff_id: string }>()).results.map((r) => [r.id, r.staff_id]));
}

/**
 * ADR-0170 Đ2 mục 3: tài khoản `staffId` HIỆN GIỮ quyền Đối tác không — đọc lúc xét qua view công bố `v_stf_quyen_mo` của `staff` (khuôn `orders/xac-nhan-repo.ts`, billing tự khai câu của mình),
 * gồm cả tài khoản lai. Mã `PARTNER` là điều kiện DỮ LIỆU của luật tiền, không phải điều kiện cho phép.
 */
const NGUOI_LAP_GIU_DOI_TAC = defineSql("billing", "order_creator_holds_partner", `SELECT 1 AS co FROM v_stf_quyen_mo WHERE staff_id = ?1 AND permission_code = 'PARTNER' LIMIT 1`);
export const nguoiLapGiuDoiTac = async (db: D1Database, staffId: string): Promise<boolean> => (await db.prepare(NGUOI_LAP_GIU_DOI_TAC).bind(staffId).first()) !== null;

/** Trạng thái của các đơn (view công bố v_ord_order_state) — để áp luật «ai đọc được đơn nháp» (ADR-0135 Đ1) cho lời gọi nhiều đơn như `POST /api/ledger/balances`. */
const ORDER_STATUSES = defineSql("billing", "order_statuses", `SELECT id, status FROM v_ord_order_state WHERE id IN (SELECT value FROM json_each(?1))`);
export async function orderStatuses(db: D1Database, ids: readonly string[]): Promise<Map<string, "draft" | "confirmed" | "cancelled">> {
  if (ids.length === 0) return new Map();
  return new Map((await db.prepare(ORDER_STATUSES).bind(JSON.stringify(ids)).all<{ id: string; status: "draft" | "confirmed" | "cancelled" }>()).results.map((r) => [r.id, r.status]));
}

/** Số dư MỘT bên với công ty chủ — cùng view, cùng bộ lọc với `BALANCES_WITH_OWNER` (màn «Sổ công nợ», chi tiết một bên). */
const BALANCE_OF_PARTY = defineSql(
  "billing",
  "balance_of_party",
  `SELECT COALESCE(SUM(b.balance), 0) AS balance FROM v_bil_party_balance b WHERE b.party_id = ?1 AND b.counterparty_id = (SELECT party_id FROM v_pty_owner_company LIMIT 1)`,
);
export const balanceOfParty = async (db: D1Database, partyId: string): Promise<number> =>
  (await db.prepare(BALANCE_OF_PARTY).bind(partyId).first<{ balance: number }>())?.balance ?? 0;

/** Trạng thái các đơn có dòng sổ chạm bên ?1 (nhãn hiển thị ở chi tiết một bên). */
const ORDER_STATES_OF_PARTY = defineSql(
  "billing",
  "order_states_of_party",
  `SELECT s.id, s.status, s.delivered_at, s.completed_at, s.is_trashed FROM v_ord_order_state s
   WHERE s.id IN (SELECT l.order_id FROM bil_debt_line l WHERE l.debtor_party_id = ?1 OR l.creditor_party_id = ?1)`,
);
/** `is_trashed` (ADR-0238 Đ1): 1 = đơn đang ở Thùng rác — sổ giữ dòng, thay nhãn bằng «Đơn đã xoá» (ADR-0165 Đ3). */
export type OrderStateRow = { id: string; status: "draft" | "confirmed" | "cancelled"; delivered_at: string | null; completed_at: string | null; is_trashed: number };
export const orderStatesOfParty = async (db: D1Database, partyId: string): Promise<OrderStateRow[]> =>
  (await db.prepare(ORDER_STATES_OF_PARTY).bind(partyId).all<OrderStateRow>()).results;

const ORDER_STATE = defineSql("billing", "order_state", `SELECT id, status, delivered_at, completed_at FROM v_ord_order_state WHERE id = ?1`);
export const orderState = (db: D1Database, id: string) =>
  db.prepare(ORDER_STATE).bind(id).first<{ id: string; status: "draft" | "confirmed" | "cancelled"; delivered_at: string | null; completed_at: string | null }>();

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Ghi (chỉ thêm). `collected_for_party_id` (?13) = nhà cung cấp do máy chủ đã kiểm (sổ đại lý đợt 2 Task 5 — phải là nhà cung cấp của đơn theo bản chụp, có trần),
// vắng ⇒ công ty chủ đọc TRONG câu (NT-S9: không bao giờ lấy giá trị thô từ trình duyệt).
// ---------------------------------------------------------------------------------------------------------------------------------------------------
const RECEIPT_INSERT_COLS = `id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code, occurred_date,
  reverses_id, note, created_at, created_by, updated_at, updated_by`;
const RECEIPT_VALUES = `?1, ?2, ?3, ?4, ?5, ?6, ?7, COALESCE(?13, (SELECT party_id FROM v_pty_owner_company LIMIT 1)), ?8, ?9, NULL, ?10, ?11, ?12, ?11, ?12`;
/** Khoản thu TRƯỚC "Đã giao" (ADR-0026 đ10 — không thêm điều kiện trạng thái huỷ: đơn huỷ còn tiền phải có chỗ ghi). */
const RECEIPT_BEFORE_DELIVERED = defineSql(
  "billing",
  "receipt_before_delivered",
  `INSERT INTO bil_payment_receipt (${RECEIPT_INSERT_COLS}) SELECT ${RECEIPT_VALUES}
   WHERE EXISTS (SELECT 1 FROM v_ord_order_state WHERE id = ?2 AND delivered_at IS NULL)`,
);
/**
 * ADR-0182 phần B Đ2 mục 9, 13: khoản «Khách đã trả bạn X ₫» ghi kèm khoản nộp — CHỈ khi khoản nộp ?14 của CHÍNH lô đã chèn (còn chờ) và đơn chưa «Đối tác đã trả đủ».
 * Câu khoản nộp thua lính gác (đơn vừa đổi trạng thái giữa lúc đọc và lúc ghi) thì câu này không chèn ⇒ không có khoản thu / dòng giữ hộ mồ côi.
 */
const RECEIPT_WITH_REMITTANCE = defineSql(
  "billing",
  "receipt_with_remittance",
  `INSERT INTO bil_payment_receipt (${RECEIPT_INSERT_COLS}) SELECT ${RECEIPT_VALUES}
   WHERE EXISTS (SELECT 1 FROM v_ord_order_state WHERE id = ?2 AND delivered_at IS NULL)
     AND EXISTS (SELECT 1 FROM bil_agent_remittance WHERE id = ?14 AND order_id = ?2 AND status_code = 'PENDING')`,
);
/** Khoản thu nhập ở bước "Đã giao" — chỉ áp khi câu `orders` CỦA CHÍNH LÔ NÀY đã đặt mốc ?14. */
const RECEIPT_AT_DELIVERY = defineSql(
  "billing",
  "receipt_at_delivery",
  `INSERT INTO bil_payment_receipt (${RECEIPT_INSERT_COLS}) SELECT ${RECEIPT_VALUES}
   WHERE EXISTS (SELECT 1 FROM v_ord_order_state WHERE id = ?2 AND delivered_at = ?14)`,
);
/**
 * Khoản thu từ lời khai «Khách đặt cọc trước» (ADR-0159 Đ1 mục 3): chỉ áp khi nhật ký `confirmed` ?14 CỦA CHÍNH LÔ đã ghi — khuôn `wonGuard`, đọc qua view công bố của audit. KHÔNG so trạng thái hay mốc:
 * hai lô đua cùng cầm một `prevUpdatedAt` có cùng `at`, nên «đơn đã xác nhận» cũng đúng với lô thua (bài «Thua đua»).
 */
const RECEIPT_ON_CONFIRM = defineSql(
  "billing",
  "receipt_on_confirm",
  `INSERT INTO bil_payment_receipt (${RECEIPT_INSERT_COLS}) SELECT ${RECEIPT_VALUES}
   WHERE EXISTS (SELECT 1 FROM v_aud_order_event WHERE id = ?14 AND action = 'confirmed' AND order_id = ?2)`,
);
/** Trả lại khách (Kế toán ghi hoàn — ADR-0026 đ5, M2): không điều kiện mốc. */
const RECEIPT_REFUND = defineSql("billing", "receipt_refund", `INSERT INTO bil_payment_receipt (${RECEIPT_INSERT_COLS}) SELECT ${RECEIPT_VALUES}`);
/** Dòng ĐẢO của một khoản thu (Kế toán — ADR-0026 đ8): chép gốc, trỏ gốc; trigger `bil_payment_receipt_reversal_match` + UNIQUE canh. */
const RECEIPT_REVERSAL = defineSql(
  "billing",
  "receipt_reversal",
  `INSERT INTO bil_payment_receipt (${RECEIPT_INSERT_COLS})
   SELECT ?1, g.order_id, g.kind_code, g.amount, g.collector_party_id, g.collector_role_code, g.method_code, g.collected_for_party_id, g.stage_code, ?2, g.id, ?3, ?4, ?5, ?4, ?5
   FROM bil_payment_receipt g WHERE g.id = ?6`,
);
/**
 * Dòng ĐẢO của lời khai bên đặt / quầy nhà cung cấp mà lúc route ĐỌC còn chưa CONFIRMED (sổ đại lý đợt 2 Task 5 — người kiểm I-1): chỉ áp khi vẫn chưa có
 * CONFIRMED. Kế toán khác bấm «Bên kia đã nhận» chen giữa lúc đọc và lúc ghi thì lô đó đã sinh MỘT dòng giữ hộ mang receipt_id gốc mà lô đảo này không biết
 * để đảo ⇒ không áp (0 dòng) ⇒ route báo 409 `stale`, câu nhật ký kèm `changes() > 0` cũng không áp. Chiều ngược (đảo chen trước xác nhận) do trigger
 * `bil_receipt_recon_confirmed` (0099) chặn.
 */
const RECEIPT_REVERSAL_CHUA_XAC_NHAN = defineSql(
  "billing",
  "receipt_reversal_chua_xac_nhan",
  `INSERT INTO bil_payment_receipt (${RECEIPT_INSERT_COLS})
   SELECT ?1, g.order_id, g.kind_code, g.amount, g.collector_party_id, g.collector_role_code, g.method_code, g.collected_for_party_id, g.stage_code, ?2, g.id, ?3, ?4, ?5, ?4, ?5
   FROM bil_payment_receipt g WHERE g.id = ?6
     AND NOT EXISTS (SELECT 1 FROM bil_receipt_recon c WHERE c.receipt_id = g.id AND c.kind_code = 'CONFIRMED')`,
);

export interface NewReceipt {
  id: string;
  orderId: string;
  kind: "CUSTOMER_PAYMENT" | "CUSTOMER_REFUND";
  amount: number;
  collectorPartyId: string | null;
  collectorRole: "COMPANY" | "STAFF" | "BOOKER" | "SUPPLIER";
  method: string;
  stage: "PREPAID" | "AT_DELIVERY";
  occurredDate: string;
  note: string | null;
  at: string;
  by: string;
  /** «Thu cho» nhà cung cấp (đã kiểm ở máy chủ); vắng / null ⇒ công ty chủ. */
  collectedForPartyId?: string | null;
}
const bindReceipt = (db: D1Database, sql: string, r: NewReceipt, ...extra: string[]) =>
  db.prepare(sql).bind(r.id, r.orderId, r.kind, r.amount, r.collectorPartyId, r.collectorRole, r.method, r.stage, r.occurredDate, r.note, r.at, r.by, r.collectedForPartyId ?? null, ...extra);
export const receiptBeforeDeliveredStatement = (db: D1Database, r: NewReceipt) => bindReceipt(db, RECEIPT_BEFORE_DELIVERED, r);
export const receiptWithRemittanceStatement = (db: D1Database, r: NewReceipt, remittanceId: string) => bindReceipt(db, RECEIPT_WITH_REMITTANCE, r, remittanceId);
export const receiptAtDeliveryStatement = (db: D1Database, r: NewReceipt, deliveredAt: string) => bindReceipt(db, RECEIPT_AT_DELIVERY, r, deliveredAt);
export const receiptOnConfirmStatement = (db: D1Database, r: NewReceipt, auditIdXacNhan: string) => bindReceipt(db, RECEIPT_ON_CONFIRM, r, auditIdXacNhan);
export const receiptRefundStatement = (db: D1Database, r: NewReceipt) => bindReceipt(db, RECEIPT_REFUND, r);
export const receiptReversalStatement = (db: D1Database, i: { id: string; occurredDate: string; note: string | null; at: string; by: string; reversesId: string; chuaXacNhan?: boolean }) =>
  db.prepare(i.chuaXacNhan ? RECEIPT_REVERSAL_CHUA_XAC_NHAN : RECEIPT_REVERSAL).bind(i.id, i.occurredDate, i.note, i.at, i.by, i.reversesId);

/**
 * ADR-0187 Đ3 mức (a) — dấu «tự ghi đơn mình lập» trên phiếu (`tu_ghi_don_minh_lap`, migration 0150): ?10 = 1 khi người gọi đi qua route của nhóm ghi tiền
 * (`NguoiGoi.ghiTien`, route đặt); dấu = ?10 = 1 VÀ người lập đơn (view công bố `v_ord_order_owner`) là created_by (?9); còn lại NULL. Điền trong câu chèn — không chỗ nào ghi tay.
 * Tham số thêm của từng câu đứng từ ?11.
 */
const POSTING_COLS = "id, kind_code, order_id, reason, reverses_posting_id, occurred_date, due_snapshot, created_at, created_by, updated_at, updated_by, tu_ghi_don_minh_lap";
const POSTING_VALUES = "?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?8, ?9, (CASE WHEN ?10 = 1 AND EXISTS (SELECT 1 FROM v_ord_order_owner o WHERE o.id = ?3 AND o.staff_id = ?9) THEN 1 END)";
/** Phiếu kèm khoản thu ?11 — chỉ áp khi khoản thu đó đã được chèn (câu trước có lính gác). */
const POSTING_IF_RECEIPT = defineSql("billing", "posting_if_receipt", `INSERT INTO bil_posting (${POSTING_COLS}) SELECT ${POSTING_VALUES} WHERE EXISTS (SELECT 1 FROM bil_payment_receipt WHERE id = ?11)`);
/**
 * Phiếu "Đã giao" — chỉ áp khi câu `orders` của chính lô đã đặt mốc ?11; trigger `bil_posting_delivered_paid` kiểm tiền, `bil_posting_delivered_terms` kiểm bản chụp
 * (RAISE ⇒ cả lô huỷ). ?12 = `gross_snapshot` (thành tiền trước giảm của đơn lúc giao — sổ đại lý đợt 2, Ruling R-P8: MỌI phiếu Đã giao mới đều mang, kể cả đơn khách lẻ).
 */
const POSTING_IF_DELIVERED_AT = defineSql(
  "billing",
  "posting_if_delivered_at",
  `INSERT INTO bil_posting (${POSTING_COLS}, gross_snapshot, collected_snapshot) SELECT ${POSTING_VALUES}, ?12, ?13 WHERE EXISTS (SELECT 1 FROM v_ord_order_state WHERE id = ?3 AND delivered_at = ?11)`,
);
/** Phiếu "Hoàn thành" — chỉ áp khi câu `orders` của chính lô đã đặt mốc ?11; trigger `bil_posting_completed_settled` kiểm còn ai nợ công ty. */
const POSTING_IF_COMPLETED_AT = defineSql(
  "billing",
  "posting_if_completed_at",
  `INSERT INTO bil_posting (${POSTING_COLS}) SELECT ${POSTING_VALUES} WHERE EXISTS (SELECT 1 FROM v_ord_order_state WHERE id = ?3 AND completed_at = ?11)`,
);
/** ADR-0182 phần B Đ2 mục 9: phiếu QUYẾT TOÁN của lệnh xác nhận khoản nộp — chỉ áp khi khoản nộp ?11 CÒN CHỜ (hai người bấm cùng lúc: người sau không chèn phiếu, không dòng). */
const POSTING_IF_REMITTANCE_PENDING = defineSql(
  "billing",
  "posting_if_remittance_pending",
  `INSERT INTO bil_posting (${POSTING_COLS}) SELECT ${POSTING_VALUES} WHERE EXISTS (SELECT 1 FROM bil_agent_remittance WHERE id = ?11 AND status_code = 'PENDING')`,
);
/**
 * MỐC TIỀN của một đơn (lượt sửa L5, 25/12/2026): số khoản thu, số dòng sổ, số dấu đối chiếu — ba bảng CHỈ-THÊM nên mốc bằng nhau là chưa ai ghi thêm gì về tiền của đơn. Đọc TRƯỚC khi đọc số nợ,
 * so lại TRONG lô: hai Kế toán xác nhận hai khoản cùng lúc thì người ghi sau không xác nhận theo số vượt đã cũ.
 */
const MOC_TIEN = (don: string): string => `((SELECT count(*) FROM bil_payment_receipt WHERE order_id = ${don}) || '/' || (SELECT count(*) FROM bil_debt_line WHERE order_id = ${don})
    || '/' || (SELECT count(*) FROM bil_receipt_recon c JOIN bil_payment_receipt r ON r.id = c.receipt_id WHERE r.order_id = ${don}))`;
const DOC_MOC_TIEN = defineSql("billing", "order_money_mark", `SELECT ${MOC_TIEN("?1")} AS moc`);
export const mocTienCuaDon = async (db: D1Database, orderId: string): Promise<string> => (await db.prepare(DOC_MOC_TIEN).bind(orderId).first<{ moc: string }>())!.moc;
/** Như `POSTING_IF_REMITTANCE_PENDING`, thêm vế mốc tiền ?12 của đơn còn nguyên. */
const POSTING_IF_REMITTANCE_PENDING_MOC = defineSql(
  "billing",
  "posting_if_remittance_pending_unchanged",
  `INSERT INTO bil_posting (${POSTING_COLS}) SELECT ${POSTING_VALUES} WHERE EXISTS (SELECT 1 FROM bil_agent_remittance WHERE id = ?11 AND status_code = 'PENDING') AND ?12 = ${MOC_TIEN("?3")}`,
);
/** Dấu CONFIRMED của tiền mặt nhân viên thu, chỉ khi mốc tiền ?7 của đơn ?8 còn nguyên; và phiếu đi sau nó, chỉ khi dấu ?11 của chính lô đã chèn. */
const RECON_IF_MOC = defineSql(
  "billing",
  "recon_if_unchanged",
  `INSERT INTO bil_receipt_recon (id, receipt_id, kind_code, occurred_date, created_at, created_by, updated_at, updated_by) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?5, ?6 WHERE ?7 = ${MOC_TIEN("?8")}`,
);
const POSTING_IF_RECON = defineSql("billing", "posting_if_recon", `INSERT INTO bil_posting (${POSTING_COLS}) SELECT ${POSTING_VALUES} WHERE EXISTS (SELECT 1 FROM bil_receipt_recon WHERE id = ?11)`);
export const reconIfMocStatement = (db: D1Database, r: { id: string; receiptId: string; kind: "CONFIRMED"; occurredDate: string; at: string; by: string }, orderId: string, moc: string): D1PreparedStatement =>
  db.prepare(RECON_IF_MOC).bind(r.id, r.receiptId, r.kind, r.occurredDate, r.at, r.by, moc, orderId);

/** Phiếu sổ của Kế toán (xác nhận công ty đã nhận, nộp/trả, hoàn, điều chỉnh, đảo) — không điều kiện mốc. */
const POSTING_PLAIN = defineSql("billing", "posting_plain", `INSERT INTO bil_posting (${POSTING_COLS}) VALUES (${POSTING_VALUES})`);

export interface NewPosting {
  id: string;
  kind: "ATTRIBUTION" | "RECEIPT" | "DELIVERED" | "COMPLETED" | "COMPANY_RECEIVED" | "COUNTERPARTY_CONFIRMED" | "SETTLEMENT" | "REFUND" | "ADJUSTMENT" | "REVERSAL" | "REPLACEMENT" | "PHI_DUA_DON";
  orderId: string | null;
  reason: string | null;
  reversesPostingId: string | null;
  occurredDate: string;
  dueSnapshot: number | null;
  at: string;
  by: string;
  /** ADR-0187 Đ3: người gọi đi qua route của nhóm ghi tiền (`NguoiGoi.ghiTien`) — cùng câu chèn tự quyết có dấu hay không. Vắng = không. */
  ghiTien?: boolean;
}
const bindPosting = (db: D1Database, sql: string, p: NewPosting, ...extra: string[]) =>
  db.prepare(sql).bind(p.id, p.kind, p.orderId, p.reason, p.reversesPostingId, p.occurredDate, p.dueSnapshot, p.at, p.by, p.ghiTien ? 1 : 0, ...extra);
export const postingIfReceiptStatement = (db: D1Database, p: NewPosting, receiptId: string) => bindPosting(db, POSTING_IF_RECEIPT, p, receiptId);
/** ADR-0246 Đ4 (phán quyết B2-R1): nới KIỂU cho phiếu COUNTERPARTY_CONFIRMED của lời khai ghi kèm khoản nộp; câu SQL không đổi. */
export const postingIfRemittancePendingStatement = (db: D1Database, p: NewPosting & { kind: "SETTLEMENT" | "COUNTERPARTY_CONFIRMED" }, remittanceId: string) =>
  bindPosting(db, POSTING_IF_REMITTANCE_PENDING, p, remittanceId);
export const postingIfRemittancePendingMocStatement = (db: D1Database, p: NewPosting & { kind: "SETTLEMENT" }, remittanceId: string, moc: string) =>
  db.prepare(POSTING_IF_REMITTANCE_PENDING_MOC).bind(p.id, p.kind, p.orderId, p.reason, p.reversesPostingId, p.occurredDate, p.dueSnapshot, p.at, p.by, p.ghiTien ? 1 : 0, remittanceId, moc);
export const postingIfReconStatement = (db: D1Database, p: NewPosting & { kind: "COUNTERPARTY_CONFIRMED" }, reconId: string) => bindPosting(db, POSTING_IF_RECON, p, reconId);
/** Phiếu "Đã giao": `grossSnapshot` BẮT BUỘC (kiểu, không mặc định) — CSDL không đòi cột này (giữ đường lùi), nên chính chữ ký là chỗ không quên được (R-P8). */
export const postingIfDeliveredAtStatement = (db: D1Database, p: NewPosting & { kind: "DELIVERED"; dueSnapshot: number; grossSnapshot: number; /** ADR-0283 Đ5: số thu hộ máy chủ đã đọc (kể cả 0), chỉ đơn theo luật sổ mới; null = luật cũ. Trigger `bil_posting_basis_collected` so với tổng khoản thu. */ collectedSnapshot: number | null }, deliveredAt: string) =>
  db.prepare(POSTING_IF_DELIVERED_AT).bind(p.id, p.kind, p.orderId, p.reason, p.reversesPostingId, p.occurredDate, p.dueSnapshot, p.at, p.by, p.ghiTien ? 1 : 0, deliveredAt, p.grossSnapshot, p.collectedSnapshot);
export const postingIfCompletedAtStatement = (db: D1Database, p: NewPosting, completedAt: string) => bindPosting(db, POSTING_IF_COMPLETED_AT, p, completedAt);
/** Phiếu không điều kiện mốc. KHÔNG nhận loại «Đã giao» (kiểu — M-1 của người kiểm Task 3+4): phiếu đó chỉ ghi qua `postingIfDeliveredAtStatement`, nơi `grossSnapshot` bắt
 * buộc (R-P8 không có lớp CSDL đòi cột này; kiểm định kỳ R-BIL-17 là lưới cuối). */
export const postingPlainStatement = (db: D1Database, p: NewPosting & { kind: Exclude<NewPosting["kind"], "DELIVERED"> }) => bindPosting(db, POSTING_PLAIN, p);

/**
 * ADR-0251 Q2: phiếu «Phí đưa đón» — chỉ áp khi dòng nhật ký ?11 của CHÍNH lệnh (xác nhận, sửa số khách, huỷ, đổi khách) đã ghi cho đúng đơn ?3 (view công bố `v_aud_phi_don_cmd`
 * của audit, 0224): lệnh thua khoá lạc quan thì không phiếu, không dòng. Tháng của ngày phát sinh đã khoá: trigger `bil_posting_period_closed` huỷ CẢ lô của lệnh.
 */
const POSTING_IF_LENH_PHI = defineSql(
  "billing",
  "posting_if_lenh_phi",
  `INSERT INTO bil_posting (${POSTING_COLS}) SELECT ${POSTING_VALUES} WHERE EXISTS (SELECT 1 FROM v_aud_phi_don_cmd WHERE id = ?11 AND order_id = ?3)`,
);
export const postingIfLenhPhiStatement = (db: D1Database, p: NewPosting & { kind: "PHI_DUA_DON"; orderId: string }, auditId: string) => bindPosting(db, POSTING_IF_LENH_PHI, p, auditId);
/** ADR-0251 Q1.1: dấu «phí đưa đón do bên đặt trả» của đơn (view công bố của orders): 0 / 1 / null (nháp). Không có đơn ⇒ undefined. */
const DAU_PHI_BEN_DAT = defineSql("billing", "dau_phi_ben_dat", `SELECT transfer_fee_on_booker AS dau FROM v_ord_phi_ben_dat WHERE id = ?1`);
export async function dauPhiBenDat(db: D1Database, orderId: string): Promise<0 | 1 | null | undefined> {
  const r = await db.prepare(DAU_PHI_BEN_DAT).bind(orderId).first<{ dau: number | null }>();
  if (!r) return undefined;
  return r.dau === null ? null : r.dau === 1 ? 1 : 0;
}

/**
 * Dòng nợ — chỉ áp khi phiếu ?2 đã được chèn trong lô (lính gác), nên phiếu thua ⇒ không dòng nào. ?12 = `order_service_id` (dòng HOA_HONG / GIA_VON của phiếu
 * Đã giao gắn dòng dịch vụ — trigger `bil_debt_line_commercial_service` của 0112; dòng khác: NULL). Số tham số cũ giữ nguyên vị trí (?1–?11).
 */
const LINE_IF_POSTING = defineSql(
  "billing",
  "line_if_posting",
  `INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, trip_id, order_service_id, receipt_id, reverses_line_id,
     created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, NULL, ?12, ?8, ?9, ?10, ?11, ?10, ?11 WHERE EXISTS (SELECT 1 FROM bil_posting WHERE id = ?2)`,
);
export interface NewLine {
  id: string;
  postingId: string;
  debtorPartyId: string;
  creditorPartyId: string;
  amount: number;
  kind: "HELD" | "SETTLEMENT" | "REFUND" | "HOA_HONG" | "GIAM_GIA_BEN_DAT" | "GIA_VON" | "ATTRIBUTION" | "PHI_DUA_DON" | "MUA_GIA_DAI_LY" | "THU_HO";
  orderId: string;
  /** Dòng dịch vụ của đơn (chỉ HOA_HONG / GIA_VON của phiếu Đã giao); null = dòng không gắn dòng dịch vụ. */
  orderServiceId: string | null;
  receiptId: string | null;
  reversesLineId: string | null;
  at: string;
  by: string;
}
export const lineIfPostingStatement = (db: D1Database, l: NewLine) =>
  db.prepare(LINE_IF_POSTING).bind(l.id, l.postingId, l.debtorPartyId, l.creditorPartyId, l.amount, l.kind, l.orderId, l.receiptId, l.reversesLineId, l.at, l.by, l.orderServiceId);

/**
 * ADR-0280 Đ3 mục 3 (migration 0241): dòng NỘP của bên đặt mang dấu «nộp theo công nợ đại lý» (`agent_debt_basis = 1`) — trigger `bil_debt_line_settlement_no_flip` không so dòng này
 * với số đang nợ theo sổ; trigger `bil_debt_line_agent_debt_basis` tự kiểm đây là dòng nộp gốc mà bên nộp là bên đặt của đơn. Trần (Công nợ còn lại) do nơi gọi canh, sát trước lô.
 * CHỈ `xacNhanKhoanNop` (khoan-nop.ts) dùng câu này; mọi dòng khác đi `lineIfPostingStatement` (dấu 0 mặc định). Cùng lính gác «phiếu đã chèn».
 */
const LINE_NOP_THEO_CONG_NO = defineSql(
  "billing",
  "line_nop_theo_cong_no",
  `INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, trip_id, order_service_id, receipt_id, reverses_line_id,
     created_at, created_by, updated_at, updated_by, agent_debt_basis)
   SELECT ?1, ?2, ?3, ?4, ?5, 'SETTLEMENT', ?6, NULL, NULL, NULL, NULL, ?7, ?8, ?7, ?8, 1 WHERE EXISTS (SELECT 1 FROM bil_posting WHERE id = ?2)`,
);
export const lineNopTheoCongNoStatement = (db: D1Database, l: Pick<NewLine, "id" | "postingId" | "debtorPartyId" | "creditorPartyId" | "amount" | "orderId" | "at" | "by">) =>
  db.prepare(LINE_NOP_THEO_CONG_NO).bind(l.id, l.postingId, l.debtorPartyId, l.creditorPartyId, l.amount, l.orderId, l.at, l.by);

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Dấu "đã nhập phần mềm kế toán" (ADR-0060, migration *_billing_nhap_ke_toan.sql) — CHỈ-THÊM; trạng thái hiện tại = dòng rowid LỚN NHẤT của đơn.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
const ENTRY_COLS = `e.id, e.entered, e.invoice_number, e.reason, e.created_at, sl.label AS created_by_label`;
const ENTRIES_OF_ORDER = defineSql(
  "billing",
  "accounting_entries_of_order",
  `SELECT ${ENTRY_COLS} FROM bil_accounting_entry e LEFT JOIN v_stf_staff_label sl ON sl.id = e.created_by WHERE e.order_id = ?1 ORDER BY e.rowid DESC`,
);
export interface AccountingEntryDbRow {
  id: string;
  entered: 0 | 1;
  invoice_number: string | null;
  reason: string | null;
  created_at: string;
  created_by_label: string | null;
}
/** Mọi dòng của một đơn, MỚI NHẤT TRƯỚC (dòng đầu = trạng thái hiện tại). */
export const accountingEntriesOfOrder = async (db: D1Database, orderId: string): Promise<AccountingEntryDbRow[]> =>
  (await db.prepare(ENTRIES_OF_ORDER).bind(orderId).all<AccountingEntryDbRow>()).results;

/** Trong các đơn `?1` (mảng JSON — MỘT tham số, không đụng trần 100 tham số của D1), đơn nào có trạng thái hiện tại = đã nhập. */
const ENTERED_AMONG = defineSql(
  "billing",
  "accounting_entered_among",
  `SELECT j.value AS order_id FROM json_each(?1) j
   WHERE (SELECT e.entered FROM bil_accounting_entry e WHERE e.order_id = j.value ORDER BY e.rowid DESC LIMIT 1) = 1`,
);
export async function accountingEnteredAmong(db: D1Database, orderIds: readonly string[]): Promise<Set<string>> {
  if (orderIds.length === 0) return new Set();
  const rows = (await db.prepare(ENTERED_AMONG).bind(JSON.stringify(orderIds)).all<{ order_id: string }>()).results;
  return new Set(rows.map((r) => r.order_id));
}

/**
 * Thêm một dòng — LÍNH GÁC trong câu: (a) khoá lạc quan: id dòng hiện tại của đơn IS ?8 (null = chưa có dòng); (b) đánh dấu (?3 = 1) chỉ khi đơn đang
 * `confirmed` (A-3, view công bố v_ord_order_state); bỏ dấu mọi trạng thái. Thua ⇒ không dòng nào, nhật ký cùng lô (`changes() > 0`) cũng không.
 */
const ENTRY_INSERT = defineSql(
  "billing",
  "accounting_entry_insert",
  `INSERT INTO bil_accounting_entry (id, order_id, entered, invoice_number, reason, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?6, ?7
   WHERE (SELECT x.id FROM bil_accounting_entry x WHERE x.order_id = ?2 ORDER BY x.rowid DESC LIMIT 1) IS ?8
     AND (?3 = 0 OR EXISTS (SELECT 1 FROM v_ord_order_state s WHERE s.id = ?2 AND s.status = 'confirmed'))`,
);
export interface NewAccountingEntry {
  id: string;
  orderId: string;
  entered: boolean;
  invoiceNumber: string | null;
  reason: string | null;
  at: string;
  by: string;
  expectedCurrentId: string | null;
}
export const accountingEntryInsertStatement = (db: D1Database, e: NewAccountingEntry) =>
  db.prepare(ENTRY_INSERT).bind(e.id, e.orderId, e.entered ? 1 : 0, e.invoiceNumber, e.reason, e.at, e.by, e.expectedCurrentId);

// ---- Mã giao dịch ngân hàng (ADR-0092 Đ6; migration 0088). "Còn hiệu lực" = vị từ hieuLuc (không phải dòng đảo, chưa bị đảo). ----
// Từ migration 0166 câu đọc theo mã gồm CẢ khoản nộp đại lý (khác REJECTED) — `receipt_id` của dòng đó là mã KHOẢN NỘP; cùng tập với trigger của 0166.
export interface BankTxnRow {
  receipt_id: string;
  order_id: string;
  amount: number;
  transferred_amount: number;
}
const BANK_TXN_OF_CODE = defineSql(
  "billing",
  "bank_txn_of_code",
  `SELECT t.receipt_id, r.order_id, r.amount, t.transferred_amount FROM bil_receipt_bank_txn t JOIN bil_payment_receipt r ON r.id = t.receipt_id
   WHERE t.txn_code = ?1 AND r.reverses_id IS NULL AND NOT EXISTS (SELECT 1 FROM bil_payment_receipt x WHERE x.reverses_id = r.id)
   UNION ALL
   SELECT t.remittance_id AS receipt_id, a.order_id, a.amount, t.transferred_amount FROM bil_remittance_bank_txn t JOIN bil_agent_remittance a ON a.id = t.remittance_id
   WHERE t.txn_code = ?1 AND a.status_code <> 'REJECTED'
   UNION ALL
   -- ADR-0288 «Làm rõ» mục 2: phần tiền đã mất theo đơn xoá hẳn vẫn chiếm chỗ trong số thực chuyển (không mã đơn ⇒ không bao giờ là «cùng đơn»).
   SELECT d.id AS receipt_id, '' AS order_id, d.purged_amount AS amount, d.transferred_amount FROM bil_purged_bank_txn d WHERE d.txn_code = ?1`,
);
export async function bankTxnOfCode(db: D1Database, ma: string): Promise<BankTxnRow[]> {
  return (await db.prepare(BANK_TXN_OF_CODE).bind(ma).all<BankTxnRow>()).results;
}
const BANK_TXN_OF_ORDER = defineSql(
  "billing",
  "bank_txn_of_order",
  "SELECT t.receipt_id, t.txn_code, t.transferred_amount FROM bil_receipt_bank_txn t JOIN bil_payment_receipt r ON r.id = t.receipt_id WHERE r.order_id = ?1",
);
export async function bankTxnOfOrder(db: D1Database, orderId: string): Promise<Map<string, { ma: string; soThucChuyen: number }>> {
  const rows = (await db.prepare(BANK_TXN_OF_ORDER).bind(orderId).all<{ receipt_id: string; txn_code: string; transferred_amount: number }>()).results;
  return new Map(rows.map((r) => [r.receipt_id, { ma: r.txn_code, soThucChuyen: r.transferred_amount }]));
}
/** Gắn mã — lính gác: khoản thu đã chèn (lô ghi khoản thu có lính gác mốc Đã giao; không chèn ⇒ changes = 0, không lỗi khoá ngoại). */
const BANK_TXN_INSERT = defineSql(
  "billing",
  "bank_txn_insert",
  `INSERT INTO bil_receipt_bank_txn (id, receipt_id, txn_code, transferred_amount, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?5, ?6 WHERE EXISTS (SELECT 1 FROM bil_payment_receipt WHERE id = ?2)`,
);
export const bankTxnInsertStatement = (db: D1Database, v: { id: string; receiptId: string; ma: string; soThucChuyen: number; at: string; by: string }) =>
  db.prepare(BANK_TXN_INSERT).bind(v.id, v.receiptId, v.ma, v.soThucChuyen, v.at, v.by);
const BANK_TXN_CUTOFF = defineSql("billing", "bank_txn_cutoff", "SELECT cutoff_at FROM bil_audit_cutoff WHERE code = 'R-BIL-D6'");
/** Mốc cắt C1. null (migration chưa áp) ⇒ nơi gọi coi là BẮT BUỘC (đóng an toàn). */
export async function mocMaGiaoDich(db: D1Database): Promise<string | null> {
  return (await db.prepare(BANK_TXN_CUTOFF).first<{ cutoff_at: string }>())?.cutoff_at ?? null;
}

/**
 * ADR-0238 Đ4 (kế hoạch 2026-12-01 Task 3, phán quyết điều phối): «ĐƠN ĐÃ CÓ TIỀN» = có ít nhất một dòng ở BẤT KỲ bảng `bil_*` nào trỏ đơn — kể cả dòng đã huỷ, đã đảo, tin nhắc hạn
 * Trả sau, và cọc chuyển VÀO đơn (`bil_deposit_approval.target_order_id`). Danh sách (bảng, cột) đọc ở MỘT hằng; bài src/modules/billing/don-da-co-dong-tien.test.ts quét lược đồ thật
 * (mọi bảng `bil_*` có cột `order_id` / `*_order_id`) và so bằng hằng này — bảng tiền mới mà quên thêm ở đây thì đỏ. Không gồm `ord_checkin_payment` (dấu chọn, không tiền — orders),
 * `order_money_adjustment` (đổi giá — orders); lời khai đặt cọc `orders.declared_deposit` do orders tự xét. Gốc lắp ráp tiêm thành `ctx.donDaCoTien`.
 */
export const BANG_TIEN_CUA_DON: readonly (readonly [bang: string, cot: string])[] = [
  ["bil_accounting_entry", "order_id"],
  ["bil_adjustment_request", "order_id"],
  ["bil_agent_remittance", "order_id"],
  ["bil_attribution", "order_id"],
  ["bil_credit_reminder", "order_id"],
  ["bil_debt_line", "order_id"],
  ["bil_deposit_approval", "order_id"],
  ["bil_deposit_approval", "target_order_id"],
  ["bil_outside_refund", "order_id"],
  ["bil_payment_receipt", "order_id"],
  ["bil_posting", "order_id"],
  ["bil_soat_tu_ghi", "order_id"],
];
const DK_DON_CO_DONG_TIEN = `(${BANG_TIEN_CUA_DON.map(([bang, cot]) => `EXISTS (SELECT 1 FROM ${bang} WHERE ${cot} = ?1)`).join("\n     OR ")})`;
const DON_DA_CO_DONG_TIEN = defineSql("billing", "don_da_co_dong_tien", `SELECT ${DK_DON_CO_DONG_TIEN} AS co`);
/** Đơn đã từng có dòng tiền chưa. Không đọc được dòng kết quả ⇒ `true` (từ chối kín: chỉ Toàn quyền xoá). */
export async function donDaCoDongTien(db: D1Database, orderId: string): Promise<boolean> {
  const r = await db.prepare(DON_DA_CO_DONG_TIEN).bind(orderId).first<{ co: number }>();
  return r ? r.co !== 0 : true;
}
/**
 * ADR-0238 Đ4 (vòng sửa 1 của người soát Task 3, I-1; đóng rủi ro M19 của kế hoạch): câu gác CHƯA CHẠY của lô Xoá đơn — CÙNG điều kiện với `donDaCoDongTien`; đơn đã có dòng tiền thì
 * `json_extract` với đường dẫn hỏng ném lỗi mang dấu `DAU_CHAN_XOA.tien` ⇒ cả lô lui (khoản thu chen giữa lúc đọc và lúc ghi vẫn bị chặn). Route chỉ thêm câu này khi luật «đơn có tiền chỉ
 * Toàn quyền» áp cho người gọi. Gốc lắp ráp tiêm thành `ctx.cauChanDonCoTien` (khuôn `cauChanDuoiSoDaDung`).
 */
const CHAN_XOA_DON_CO_TIEN = defineSql("billing", "chan_xoa_don_co_tien", `SELECT json_extract('{}', '${DAU_CHAN_XOA.tien}') WHERE ${DK_DON_CO_DONG_TIEN}`);
export const cauChanXoaDonCoTien = (db: D1Database, orderId: string): D1PreparedStatement => db.prepare(CHAN_XOA_DON_CO_TIEN).bind(orderId);

// ---- Điều kiện chặn XOÁ HỒ SƠ / TÀI KHOẢN (ADR-0238 Phần 2, Task 2; kế hoạch 2026-12-03 «Quyết định»; ADR-0164 Đ2) ---------------------------------------------------
// ?1 = TẬP HỒ SƠ (mảng JSON; hồ sơ + hồ sơ phụ đã gộp), ?2 = hôm nay (ngày Việt Nam). CHỈ gốc lắp ráp gọi. Câu đếm và câu gác dựng từ CÙNG hằng (bài so đôi
// src/thung-rac-ho-so-cau-gac.test.ts). Sổ bil_* không bị trigger 0198 chặn (ADR-0165 Đ3) nên «còn số dư thì không xoá» là lớp chặn của hồ sơ có dòng sổ.
/**
 * «Không còn số dư» xét MỌI cặp nợ có hồ sơ của tập — không chỉ cặp với công ty chủ như `balanceOfParty` — và xét TỪNG CỘT theo TỪNG ĐƠN, không theo số dư ròng (ruling 38 của sổ điều
 * phối Phần 2 — chủ dự án chọn T1-A, 2026-12-05: «chặn Xoá khi BẤT KỲ cột «đang giữ», «công ty nợ», «phân định» khác 0, xét từng cột, cho tới khi quyết toán đóng các khoản»). Một cặp
 * (hồ sơ của tập, bên kia bất kỳ) vướng khi:
 *   (a) trên MỘT đơn bất kỳ, tổng hai chiều khác 0 (dòng của view `v_bil_party_balance` — view đã cộng theo đơn): cột «đang giữ» hoặc «công ty nợ» của đơn đó khác 0. Hai khoản bù nhau ở
 *       HAI đơn (giữ 200.000 ở đơn A, công ty nợ 200.000 ở đơn B — số ròng 0) vẫn vướng;
 *   (b) với công ty chủ, trên MỘT đơn, khoản «phải nộp» do phân định còn > 0 — CÙNG công thức `tachKhoanPhanDinh` / `PHAN_DINH_THEO_BEN` (chỉ tiền NỘP vượt tiền đang giữ mới trừ vào
 *       khoản): phân định 200.000 cùng hoa hồng công ty nợ 200.000 trên CÙNG đơn (tổng đơn 0) vẫn vướng.
 * (a) + (b) = ba tổng của chi tiết một bên trên Sổ công nợ (`nhomDonCuaBen`: đang giữ, công ty nợ, phân định — cộng theo đơn) có ít nhất một tổng khác 0 (bài so đôi ở
 * src/modules/billing/phan-dinh-vong-2.test.ts «việc 8»). Số đếm là số BÊN KIA khác nhau (nhiều hồ sơ của tập cùng nợ một bên vẫn là một bên — câu «với n bên»). Nợ Trả sau theo đơn
 * tính riêng (`traSauCuaTap`); cả hai gói trong MỘT hàm công bố `tienCuaTapDeXoa` (xoa-ho-so.ts).
 * Dòng sổ của ĐƠN ĐÃ XOÁ vẫn tính (chủ C2; ADR-0165 Đ2 — xoá đơn không đổi số dư từng bên; Đ3 — lệnh sổ vẫn quyết toán được trên đơn đã xoá).
 */
export const DEM_SO_DU_CUA_TAP = `(SELECT count(DISTINCT c.ben_kia) FROM (
     SELECT b.counterparty_id AS ben_kia FROM v_bil_party_balance b WHERE ${trongTap("b.party_id")} AND b.balance <> 0
     UNION ALL
     SELECT x.ct FROM (
       SELECT ct.id AS ct,
         SUM(CASE WHEN l.kind_code <> 'ATTRIBUTION' THEN 0 WHEN l.creditor_party_id = ct.id THEN l.amount ELSE -l.amount END) AS khoan,
         SUM(CASE WHEN l.kind_code NOT IN ('HELD', 'SETTLEMENT', 'REFUND') THEN 0 WHEN l.creditor_party_id = ct.id THEN l.amount ELSE -l.amount END) AS giu_ho,
         SUM(CASE WHEN l.kind_code <> 'SETTLEMENT' THEN 0 WHEN l.creditor_party_id = ct.id THEN l.amount ELSE -l.amount END) AS nop
       FROM bil_debt_line l JOIN (SELECT party_id AS id FROM v_pty_owner_company LIMIT 1) ct
         ON (l.creditor_party_id = ct.id AND ${trongTap("l.debtor_party_id")}) OR (l.debtor_party_id = ct.id AND ${trongTap("l.creditor_party_id")})
       GROUP BY CASE WHEN l.creditor_party_id = ct.id THEN l.debtor_party_id ELSE l.creditor_party_id END, l.order_id
     ) x WHERE x.khoan - MIN(MAX(0, -x.nop), MAX(0, -x.giu_ho)) > 0
   ) c)`;
/** Hạn mức Trả sau còn hiệu lực hoặc sắp áp (ngày cuối chưa qua) — «Đóng hạn mức» đặt ngày cuối là hôm qua nên hết vướng ngay. */
export const DEM_HAN_MUC_MO_CUA_TAP = `(SELECT count(*) FROM bil_credit_limit c WHERE ${trongTap("c.party_id")} AND (c.valid_to_date IS NULL OR c.valid_to_date >= ?2))`;
// ---- Khoản tiền ĐANG CHỜ trỏ tập hồ sơ (bổ sung ruling 38 — «lớp chặn khoản chờ», theo chủ chọn T2-A; soát Task 7b, nhỏ 5). Lớp 1 của T2-A: lệnh duyệt / xác nhận sẽ ghi dòng tiền
// MỚI trỏ bên đó; bên đó ở Thùng rác thì lệnh trả 410 (lớp 2) và khoản kẹt tới khi khôi phục — nên chặn Xoá khi còn khoản chờ. Mỗi điều MỘT định nghĩa dùng chung với danh sách chờ.
/** Yêu cầu điều chỉnh CHỜ DUYỆT còn hạn (`dkYeuCauConCho`, mốc còn hạn ?3) có hồ sơ của tập là bên nợ hoặc bên được nợ. */
export const DEM_DIEU_CHINH_CHO_CUA_TAP = `(SELECT count(*) FROM bil_adjustment_request q WHERE ${dkYeuCauConCho("q", "?3")}
     AND (${trongTap("q.debtor_party_id")} OR ${trongTap("q.creditor_party_id")}))`;
/** Khoản thu đã khai CHỜ Kế toán xác nhận (`KHOAN_CHO_XAC_NHAN` — cùng danh sách «khoản chờ xác nhận» của Sổ công nợ) mà người giữ hộ / người thu thuộc tập. */
export const DEM_KHOAN_THU_CHO_CUA_TAP = `(SELECT count(*) FROM (${KHOAN_CHO_XAC_NHAN}) t WHERE ${trongTap("t.ben")})`;
/** Khoản nộp của đại lý CHỜ Kế toán xác nhận (`dkNopCho` — cùng danh sách «Khoản nộp chờ xác nhận») mà đại lý thuộc tập. */
export const DEM_KHOAN_NOP_CHO_CUA_TAP = `(SELECT count(*) FROM bil_agent_remittance a WHERE ${dkNopCho("a")} AND ${trongTap("a.agent_party_id")})`;
const VUONG_XOA = defineSql("billing", "xoa_ho_so_vuong", cauDemVuongMau([
  ["so_du", DEM_SO_DU_CUA_TAP], ["han_muc_tra_sau", DEM_HAN_MUC_MO_CUA_TAP], ["dieu_chinh_cho_duyet", DEM_DIEU_CHINH_CHO_CUA_TAP],
  ["khoan_thu_cho_xac_nhan", DEM_KHOAN_THU_CHO_CUA_TAP], ["khoan_nop_cho_xac_nhan", DEM_KHOAN_NOP_CHO_CUA_TAP],
]));
const GAC_SO_DU = defineSql("billing", "xoa_ho_so_gac_so_du", gacTuDem("so_du", DEM_SO_DU_CUA_TAP));
const GAC_HAN_MUC = defineSql("billing", "xoa_ho_so_gac_han_muc", gacTuDem("han_muc_tra_sau", DEM_HAN_MUC_MO_CUA_TAP));
const GAC_DIEU_CHINH_CHO = defineSql("billing", "xoa_ho_so_gac_dieu_chinh_cho", gacTuDem("dieu_chinh_cho_duyet", DEM_DIEU_CHINH_CHO_CUA_TAP));
const GAC_KHOAN_THU_CHO = defineSql("billing", "xoa_ho_so_gac_khoan_thu_cho", gacTuDem("khoan_thu_cho_xac_nhan", DEM_KHOAN_THU_CHO_CUA_TAP));
const GAC_KHOAN_NOP_CHO = defineSql("billing", "xoa_ho_so_gac_khoan_nop_cho", gacTuDem("khoan_nop_cho_xac_nhan", DEM_KHOAN_NOP_CHO_CUA_TAP));
export interface DemTienCuaTap { so_du: number; han_muc_tra_sau: number; dieu_chinh_cho_duyet: number; khoan_thu_cho_xac_nhan: number; khoan_nop_cho_xac_nhan: number }
/** `mocChoDuyet` = mốc sớm nhất của yêu cầu điều chỉnh còn hạn (ISO — `mocConHan` của dieu-chinh.ts), cùng mốc với danh sách chờ duyệt. */
export async function demTienCuaTap(db: D1Database, tap: readonly string[], homNay: string, mocChoDuyet: string): Promise<DemTienCuaTap> {
  const r = await db.prepare(VUONG_XOA).bind(JSON.stringify(tap), homNay, mocChoDuyet).first<DemTienCuaTap>();
  return {
    so_du: r?.so_du ?? 0, han_muc_tra_sau: r?.han_muc_tra_sau ?? 0, dieu_chinh_cho_duyet: r?.dieu_chinh_cho_duyet ?? 0,
    khoan_thu_cho_xac_nhan: r?.khoan_thu_cho_xac_nhan ?? 0, khoan_nop_cho_xac_nhan: r?.khoan_nop_cho_xac_nhan ?? 0,
  };
}
export const cauGacTienCuaTap = (db: D1Database, tap: readonly string[], homNay: string, mocChoDuyet: string): D1PreparedStatement[] => {
  const t = JSON.stringify(tap);
  return [
    db.prepare(GAC_SO_DU).bind(t), db.prepare(GAC_HAN_MUC).bind(t, homNay), db.prepare(GAC_DIEU_CHINH_CHO).bind(t, homNay, mocChoDuyet),
    db.prepare(GAC_KHOAN_THU_CHO).bind(t), db.prepare(GAC_KHOAN_NOP_CHO).bind(t),
  ];
};
