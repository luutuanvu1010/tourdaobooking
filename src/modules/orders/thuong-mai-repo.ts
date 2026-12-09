// SQL bản chụp thương mại (ord_service_terms — đặc tả §5). Tệp NỬA NGHIÊM của orders (src/architecture.test.ts NUA_NGHIEM): defineSql + EXPLAIN.
// Câu chụp trong lô gác bằng CHUỖI changes() > 0 (CHANGE-GUIDE f) — không đọc audit_log. Riêng «Chụp bù» (đợt 2): câu cổng đầu lô so `updated_at` (khoá lạc quan của đơn).
import { defineSql } from "../../shared/sql-registry.ts";
import type { HoiDaChup } from "../../shared/router.ts";
import type { DongGhiChup, TermRowDb } from "./thuong-mai.ts";
import { dongPhiTienNhieuDon, type FeeMoneyRow } from "./chang-hanh-khach-repo.ts";
import { DIEU_KIEN_DON_CON_SONG } from "./thung-rac-repo.ts";
import { cauDemVuongMau, gacTuDem } from "../../shared/thung-rac-ho-so.ts";

const COT = `id, order_id, order_service_id, beneficiary_party_id, commission_status, missing_reason, commission_kind, commission_rate_bp, commission_per_pax, commission_rule_id,
  supply_status, seller_party_id, supplier_party_id, cost_rate_bp, supply_term_id, source, reason, supersedes_id, captured_date, created_at, created_by, updated_at, updated_by`;
const CHUP_CHUOI = defineSql("orders", "terms_insert_chain",
  `INSERT INTO ord_service_terms (${COT}) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?20, ?21 WHERE changes() > 0`);
// ADR-0133: ba số tiền theo loại, ngay SAU câu chụp của dòng đó trong cùng chuỗi `changes() > 0` (câu chụp thua ⇒ 0 dòng ⇒ câu này cũng không ghi, và câu chụp kế tiếp cũng vậy).
const CHUP_PAX = defineSql("orders", "terms_pax_insert_chain",
  `INSERT INTO ord_service_terms_pax (terms_id, adult_amount, child_amount, senior_amount, created_at, created_by, updated_at, updated_by) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?5, ?6 WHERE changes() > 0`);
const GHI_TAY = defineSql("orders", "terms_insert_manual",
  `INSERT INTO ord_service_terms (${COT}) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?20, ?21
   WHERE EXISTS (SELECT 1 FROM orders o WHERE o.id = ?2 AND o.status = 'confirmed' AND o.delivered_at IS NULL)`);
// Chạy đua ghi tay ↔ «Đã giao» (chủ duyệt 19/10, I-2 người kiểm Task 3+4): lô ghi tay đổi `orders.updated_at` NGAY SAU câu chèn bản MANUAL (chỉ khi câu đó đã chèn — `changes() > 0`),
// để lô «Đã giao» đang chạy dở (đọc bản chụp rồi `db.batch` với khoá lạc quan `updated_at`) thua và trả 409, không ghi sổ theo mức cũ.
// Mốc mới LUÔN LỚN HƠN mốc cũ (cùng ý `nextStamp` của repository.ts, tính NGAY TRONG câu — người kiểm Task 6 I-1): đồng hồ máy chủ lùi / cùng mili-giây với lần ghi
// trước thì lấy mốc cũ + 1 ms, để khoá lạc quan `updated_at = ?` của lô khác luôn phân biệt «đã có người ghi».
const MOC_TANG = "CASE WHEN ?1 > updated_at THEN ?1 ELSE strftime('%Y-%m-%dT%H:%M:%fZ', updated_at, '+0.001 seconds') END";
const DOI_MOC_SAU_GHI_TAY = defineSql("orders", "terms_manual_touch_order",
  `UPDATE orders SET updated_at = ${MOC_TANG} WHERE id = ?2 AND status = 'confirmed' AND delivered_at IS NULL AND changes() > 0`);
// «Chụp bù» (sổ đại lý đợt 2, Task 6 — ADR-0079 điều 7 b2, C4 = A): CỔNG đầu lô. Đơn còn y như lúc route đọc (khoá lạc quan `updated_at`), đã xác nhận, chưa «Đã giao», CHƯA có bản
// chụp nào ⇒ đổi `updated_at` (cùng lý do với ghi tay) và mở chuỗi `changes() > 0` cho các câu chụp sau. Người khác vừa chụp / sửa đơn ⇒ 0 dòng, cả lô không áp.
const KHOA_CHUP_BU = defineSql("orders", "terms_backfill_gate",
  `UPDATE orders SET updated_at = ${MOC_TANG} WHERE id = ?2 AND status = 'confirmed' AND delivered_at IS NULL AND updated_at = ?3
     AND NOT EXISTS (SELECT 1 FROM ord_service_terms t WHERE t.order_id = ?2)`);
// Danh sách chờ chụp bù: đơn đã xác nhận, chưa «Đã giao», CHƯA có bản chụp nào. Hai cờ để route chọn lý do: có dòng nhập tay; bên đặt «đặc biệt» — ĐÚNG phần bù của điều kiện bên
// đặt (b1) ở migration chụp bù tự động và câu đếm chỉ-đọc (vai đang mở được hưởng / nhóm bên ngoài / loại đối tác; không phải công ty chủ). Chỉ khoá + nhãn, không tên / SĐT khách.
/**
 * Tiêu chí nhận đơn của «Chụp bù» — MỘT định nghĩa cho danh sách `terms_backfill_pending` và cho điều kiện chặn Xoá hồ sơ (ADR-0238 Phần 2): đã xác nhận, chưa «Khách đã trả đủ», chưa có
 * bản chụp nào, chưa xoá. Route `POST /api/orders/:id/chup-bu` xét cùng bốn điều đó bằng mã (cổng đơn đã xoá, `status`, `deliveredAt`, `demBanChup`).
 */
export const DK_CHO_CHUP_BU = (o: string): string => `${DK_CHO_CHUP_BU_GOC(o)} AND ${DIEU_KIEN_DON_CON_SONG(o)}`;
/**
 * Ba vế đầu của «chờ chụp bù» — đã xác nhận, chưa «Khách đã trả đủ», chưa có bản chụp nào — KHÔNG xét đơn còn sống. MỘT nguồn: `DK_CHO_CHUP_BU` = vế này + đơn còn sống; điều kiện chặn Xoá
 * MỨC (ADR-0238 Phần 3, Task 3) đếm thêm đơn ĐÃ XOÁ có cùng ba vế (khôi phục xong thì «Chụp bù» lại nhận đơn đó).
 */
export const DK_CHO_CHUP_BU_GOC = (o: string): string =>
  `${o}.status = 'confirmed' AND ${o}.delivered_at IS NULL AND NOT EXISTS (SELECT 1 FROM ord_service_terms t WHERE t.order_id = ${o}.id)`;
/** Ngày route chụp bù dùng để đọc bảng mức / điều khoản: ngày giờ Việt Nam của `confirmed_at` (trống ⇒ `created_at`) — cùng `vnToday(new Date(order.confirmedAt ?? order.createdAt))`. */
export const NGAY_CHUP_BU = (o: string): string => `date(COALESCE(${o}.confirmed_at, ${o}.created_at), '+7 hours')`;
const CHO_CHUP_BU = defineSql("orders", "terms_backfill_pending",
  `SELECT o.id, o.order_code, o.confirmed_at, o.created_at, b.display_name AS ben_dat,
     EXISTS (SELECT 1 FROM order_service m WHERE m.order_id = o.id AND m.catalog_code IS NULL) AS co_nhap_tay,
     (o.booker_party_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM v_pty_owner_company c WHERE c.party_id = o.booker_party_id)
       AND EXISTS (SELECT 1 FROM v_pty_open_role vr JOIN v_pty_role_type rt ON rt.code = vr.role_type_code WHERE vr.party_id = o.booker_party_id
         AND (vr.role_type_code IN (SELECT role_type_code FROM v_prc_beneficiary_role) OR vr.role_group = 'EXTERNAL' OR rt.is_partner_label = 1))) AS ben_dat_doi_tac
   FROM orders o LEFT JOIN v_pty_party_label b ON b.id = o.booker_party_id
   WHERE ${DK_CHO_CHUP_BU("o")}
   ORDER BY COALESCE(o.confirmed_at, o.created_at), o.order_code`);
const HIEN_HANH = defineSql("orders", "terms_current",
  `SELECT t.id, t.order_service_id, t.beneficiary_party_id, t.commission_status, t.missing_reason, t.commission_kind, t.commission_rate_bp, t.commission_per_pax, t.commission_rule_id,
     t.supply_status, t.seller_party_id, t.supplier_party_id, t.cost_rate_bp, t.supply_term_id, t.source, t.captured_date,
     x.adult_amount AS pax_adult, x.child_amount AS pax_child, x.senior_amount AS pax_senior
   FROM ord_service_terms t LEFT JOIN ord_service_terms_pax x ON x.terms_id = t.id WHERE t.order_id = ?1 AND NOT EXISTS (SELECT 1 FROM ord_service_terms n WHERE n.supersedes_id = t.id)`);
// ADR-0182 Đ1 (công nợ đại lý): bản chụp hiện hành, dịch vụ và dòng tiền GỐC của NHIỀU đơn trong một lượt (màn hạn mức tính nợ mọi đơn Trả sau — không truy vấn lặp theo đơn).
// Cùng điều kiện «hiện hành» với `terms_current`. Dòng điều chỉnh số khách áp sau (`getLatestAdjustments`, cùng đường chi tiết đơn).
const HIEN_HANH_NHIEU = defineSql("orders", "terms_current_many",
  `SELECT t.order_id, t.id, t.order_service_id, t.beneficiary_party_id, t.commission_status, t.missing_reason, t.commission_kind, t.commission_rate_bp, t.commission_per_pax, t.commission_rule_id,
     t.supply_status, t.seller_party_id, t.supplier_party_id, t.cost_rate_bp, t.supply_term_id, t.source, t.captured_date,
     x.adult_amount AS pax_adult, x.child_amount AS pax_child, x.senior_amount AS pax_senior
   FROM ord_service_terms t LEFT JOIN ord_service_terms_pax x ON x.terms_id = t.id
   WHERE t.order_id IN (SELECT value FROM json_each(?1)) AND NOT EXISTS (SELECT 1 FROM ord_service_terms n WHERE n.supersedes_id = t.id)`);
const DICH_VU_NHIEU = defineSql("orders", "services_money_many",
  `SELECT order_id, id, catalog_code, name, unit, pax_adult, pax_child, pax_senior, pax_infant FROM order_service WHERE order_id IN (SELECT value FROM json_each(?1)) ORDER BY order_id, sort_order`);
// Chỉ dòng DỊCH VỤ (Đợt C, Task 5): dòng phí đưa đón không vào hoa hồng / giá đại lý — đọc riêng bằng `dongPhiTienNhieuDon` (chang-hanh-khach-repo.ts) rồi cộng vào tổng công nợ.
const DONG_TIEN_NHIEU = defineSql("orders", "items_money_many",
  `SELECT order_id, service_id, pax_code, quantity, unit_price, catalog_price, line_total, seasonal_increase FROM order_item WHERE order_id IN (SELECT value FROM json_each(?1)) AND line_kind = 'SERVICE' ORDER BY order_id, sort_order`);
// «Đơn đại lý» (ADR-0182 Đ1 mục 1 = luật `mauBienNhan`): cờ bên đặt mang vai được hưởng — CÙNG câu với `BOOKER_LA_DOI_TAC` của chi tiết đơn — và người lập (để hỏi «Đối tác thuần»).
const DON_DAI_LY_NHIEU = defineSql("orders", "orders_agent_flags_many",
  `SELECT o.id, o.staff_id, o.status, EXISTS (SELECT 1 FROM v_pty_open_role r JOIN v_prc_beneficiary_role b ON b.role_type_code = r.role_type_code WHERE r.party_id = o.booker_party_id) AS la
   FROM orders o WHERE o.id IN (SELECT value FROM json_each(?1))`);
export interface DichVuTienRow { order_id: string; id: string; catalog_code: string | null; name: string; unit: string; pax_adult: number; pax_child: number; pax_senior: number; pax_infant: number }
export interface DongTienRow { order_id: string; service_id: string | null; pax_code: string | null; quantity: number; unit_price: number; catalog_price: number | null; line_total: number; seasonal_increase: number | null }
export interface DonDaiLyRow { id: string; staff_id: string; status: "draft" | "confirmed" | "cancelled"; la: number }
export async function docGiaDaiLyNhieu(db: D1Database, orderIds: readonly string[]): Promise<{ chup: (TermRowDb & { order_id: string })[]; dichVu: DichVuTienRow[]; dong: DongTienRow[]; don: DonDaiLyRow[]; phi: FeeMoneyRow[] }> {
  const ids = JSON.stringify([...new Set(orderIds)]);
  const [chup, dichVu, dong, don, phi] = await Promise.all([
    db.prepare(HIEN_HANH_NHIEU).bind(ids).all<TermRowDb & { order_id: string }>(),
    db.prepare(DICH_VU_NHIEU).bind(ids).all<DichVuTienRow>(),
    db.prepare(DONG_TIEN_NHIEU).bind(ids).all<DongTienRow>(),
    db.prepare(DON_DAI_LY_NHIEU).bind(ids).all<DonDaiLyRow>(),
    dongPhiTienNhieuDon(db, orderIds),
  ]);
  return { chup: chup.results, dichVu: dichVu.results, dong: dong.results, don: don.results, phi };
}
/**
 * ADR-0229 Đ10: số tăng giá mùa vụ MỖI ĐƠN VỊ theo dịch vụ → loại khách, từ bản chụp dòng đơn (cùng câu `DONG_TIEN_NHIEU`). Dùng để gắn vào dòng của DTO đơn (DTO không mang số
 * này — Đ9) trước khi tính cơ sở hoa hồng (`tienChoHoaHong`). Dịch vụ / loại khách không có số tăng thì vắng khỏi Map. Rỗng → không truy vấn.
 */
export async function tangMuaVuTheoDichVu(db: D1Database, orderIds: readonly string[]): Promise<Map<string, Map<string, number>>> {
  const out = new Map<string, Map<string, number>>();
  if (orderIds.length === 0) return out;
  const rows = (await db.prepare(DONG_TIEN_NHIEU).bind(JSON.stringify([...new Set(orderIds)])).all<DongTienRow>()).results;
  for (const r of rows) {
    if (!r.service_id || !r.pax_code || !r.seasonal_increase) continue;
    const m = out.get(r.service_id) ?? new Map<string, number>();
    m.set(r.pax_code, r.seasonal_increase);
    out.set(r.service_id, m);
  }
  return out;
}
/** Gắn số tăng mùa vụ (Map của `tangMuaVuTheoDichVu`) vào dòng tiền của các dịch vụ theo id dịch vụ + loại khách — CHỈ cho phép tính, không đưa ra DTO. */
export const kemTangMuaVu = <S extends { id: string; items: readonly { paxCode: string | null }[] }>(services: readonly S[], tang: ReadonlyMap<string, ReadonlyMap<string, number>>) =>
  services.map((s) => ({ ...s, items: s.items.map((i) => ({ ...i, seasonalIncrease: (i.paxCode ? tang.get(s.id)?.get(i.paxCode) : undefined) ?? null })) }));
/** ADR-0226: cờ «đơn đại lý» (bên đặt mang vai được hưởng) + người lập + trạng thái của NHIỀU đơn, mọi trạng thái — một câu (cùng câu `DON_DAI_LY_NHIEU`). */
export async function coDaiLyNhieuDon(db: D1Database, orderIds: readonly string[]): Promise<DonDaiLyRow[]> {
  if (orderIds.length === 0) return [];
  return (await db.prepare(DON_DAI_LY_NHIEU).bind(JSON.stringify([...new Set(orderIds)])).all<DonDaiLyRow>()).results;
}
const DEM = defineSql("orders", "terms_count", "SELECT count(*) AS n FROM ord_service_terms WHERE order_id = ?1");
// Tên hồ sơ (người hưởng, người bán) cho DTO văn phòng: view công bố của parties, chỉ khoá + nhãn. Hồ sơ không còn trong view ⇒ DTO ghi "Hồ sơ không còn".
const NHAN_HO_SO = defineSql("orders", "party_labels", "SELECT id, display_name FROM v_pty_party_label WHERE id IN (SELECT value FROM json_each(?1))");
// Hồ sơ có đang mang vai Nhà cung cấp không (người bán ghi tay phải là Tour Đảo hoặc nhà cung cấp — cùng luật trigger prc_seller_not_supplier của bảng điều khoản).
const LA_NHA_CUNG_CAP = defineSql("orders", "is_supplier", "SELECT 1 AS ok FROM v_pty_open_role WHERE party_id = ?1 AND role_type_code = 'SUPPLIER' LIMIT 1");
// ADR-0253 Đ2.7: mã dịch vụ có thuộc nhóm mang dấu «nhóm thuê xe» không — CÙNG view công bố `v_ctl_vehicle_rental_service` mà trigger `prc_supply_term_x3` đọc, để luật X3 ở
// đường ghi tay và ở bảng điều khoản nhận nhóm thuê xe theo một nguồn (không so mã nhóm).
const LA_DICH_VU_THUE_XE = defineSql("orders", "service_is_vehicle_rental", "SELECT 1 AS ok FROM v_ctl_vehicle_rental_service WHERE catalog_code = ?1");

// «Đã chụp chưa» (ADR-0148 Đ1, kế hoạch Q1): ngày chụp GẦN NHẤT. Đếm MỌI bản chụp trỏ dòng — cả bản đã bị thay và bản MANUAL (ghi tay chỉ đổi người bán chép mã dòng của bản
// trước, `apGhiTay`): thừa chứ không thiếu — coi «đã chụp» khi thật ra chưa chỉ mất đường huỷ hẳn, không mất dữ liệu. Gắn ↔ chính sách: bản chụp không ghi gắn nào đã dùng ⇒ hỏi
// qua dòng mức của chính sách (view công bố `v_prc_commission_rule`, chỉ khoá + mã), ngày chụp trong khoảng của gắn, (gắn đối tác) người hưởng = hồ sơ.
const CHUP_GAN_NHAT_MUC = defineSql("orders", "terms_last_capture_rule", "SELECT MAX(captured_date) AS d FROM ord_service_terms WHERE commission_rule_id = ?1");
const CHUP_GAN_NHAT_GAN = defineSql("orders", "terms_last_capture_tier",
  `SELECT MAX(t.captured_date) AS d FROM ord_service_terms t JOIN v_prc_commission_rule r ON r.id = t.commission_rule_id
   WHERE r.target_tier_code = ?1 AND t.captured_date >= ?2 AND t.captured_date <= COALESCE(?3, '9999-12-31') AND (?4 IS NULL OR t.beneficiary_party_id = ?4)`);

const bindDong =(st: D1PreparedStatement, d: DongGhiChup) => st.bind(d.id, d.orderId, d.serviceId, d.beneficiaryPartyId, d.commissionStatus, d.missingReason, d.commissionKind, d.rateBp, d.perPax,
  d.ruleId, d.supplyStatus, d.sellerPartyId, d.supplierPartyId, d.costRateBp, d.termId, d.source, d.reason, d.supersedesId, d.capturedDate, d.at, d.by);
/** Mỗi dòng một câu `INSERT … SELECT … WHERE changes() > 0`: đặt SAU câu nhật ký `confirmed` (chính nó `changes() > 0`) thì chuỗi nối từ câu `UPDATE orders` — lệnh thua không ghi gì. */
export const cauChupChuoi = (db: D1Database, rows: readonly DongGhiChup[]): D1PreparedStatement[] => rows.flatMap((d) => [
  bindDong(db.prepare(CHUP_CHUOI), d),
  ...(d.theoLoai ? [db.prepare(CHUP_PAX).bind(d.id, d.theoLoai.adult, d.theoLoai.child, d.theoLoai.senior, d.at, d.by)] : []),
]);
/** Ghi tay (đơn đã xác nhận, chưa giao): lính gác ngay trong câu, không phụ thuộc câu trước. */
export const cauGhiTay = (db: D1Database, d: DongGhiChup): D1PreparedStatement => bindDong(db.prepare(GHI_TAY), d);
/**
 * Ghi tay kèm ba số theo loại (ADR-0133): ghi tay chỉ đổi người bán thì bản mới GIỮ ba số của bản trước (`apGhiTay` chép `hoaHong`), nên phải có dòng phụ đi cùng — nếu không hoa hồng
 * lặng lẽ quay về cách tính cũ (lỗi người kiểm 19/10). Câu phụ `WHERE changes() > 0` đứng ngay sau câu ghi tay: lô thua thì không ghi gì. Phần tử đầu LUÔN là câu ghi tay (nơi gọi đọc `kq[0]`).
 */
export const cauGhiTayKemPax = (db: D1Database, d: DongGhiChup): D1PreparedStatement[] => [
  cauGhiTay(db, d),
  ...(d.theoLoai ? [db.prepare(CHUP_PAX).bind(d.id, d.theoLoai.adult, d.theoLoai.child, d.theoLoai.senior, d.at, d.by)] : []),
];
/** Ghi tay: câu đổi `orders.updated_at` đứng NGAY SAU `cauGhiTay` trong cùng lô (chỉ áp khi bản MANUAL đã chèn). */
export const cauDoiMocSauGhiTay = (db: D1Database, orderId: string, at: string): D1PreparedStatement => db.prepare(DOI_MOC_SAU_GHI_TAY).bind(at, orderId);
/** «Chụp bù»: câu CỔNG đầu lô (khoá lạc quan + «chưa có bản chụp nào»); các câu `cauChupChuoi` đứng ngay sau. */
export const cauKhoaChupBu = (db: D1Database, v: { orderId: string; at: string; expectedUpdatedAt: string }): D1PreparedStatement =>
  db.prepare(KHOA_CHUP_BU).bind(v.at, v.orderId, v.expectedUpdatedAt);
export interface ChoChupBuRow { id: string; order_code: string; confirmed_at: string | null; created_at: string; ben_dat: string | null; co_nhap_tay: number; ben_dat_doi_tac: number | null }
export const donChoChupBu = async (db: D1Database): Promise<ChoChupBuRow[]> => (await db.prepare(CHO_CHUP_BU).all<ChoChupBuRow>()).results;
/** Bản chụp HIỆN HÀNH của đơn: dòng chưa bị bản nào thay thế (`supersedes_id` trỏ tới nó). */
export const banChupHienHanh = async (db: D1Database, orderId: string): Promise<TermRowDb[]> => (await db.prepare(HIEN_HANH).bind(orderId).all<TermRowDb>()).results;
export const demBanChup = async (db: D1Database, orderId: string): Promise<number> => Number((await db.prepare(DEM).bind(orderId).first<{ n: number }>())?.n ?? 0);
export const tenHoSo = async (db: D1Database, ids: readonly string[]): Promise<Map<string, string>> =>
  ids.length === 0 ? new Map() : new Map((await db.prepare(NHAN_HO_SO).bind(JSON.stringify([...new Set(ids)])).all<{ id: string; display_name: string }>()).results.map((r) => [r.id, r.display_name] as const));
/** ADR-0253 Đ2.7: dịch vụ đang thuộc nhóm mang dấu «nhóm thuê xe» (luật X3). Chưa phân loại / mã không có trong danh mục ⇒ false. */
export async function laDichVuThueXe(db: D1Database, catalogCode: string): Promise<boolean> {
  return (await db.prepare(LA_DICH_VU_THUE_XE).bind(catalogCode).first()) !== null;
}
export const laNhaCungCap = async(db: D1Database, partyId: string): Promise<boolean> => (await db.prepare(LA_NHA_CUNG_CAP).bind(partyId).first()) !== null;
/**
 * ADR-0148 Đ1: ngày chụp gần nhất của một dòng mức / một gắn ↔ chính sách (null = chưa có bản chụp nào). CHỈ gốc lắp ráp gọi (tiêm vào `ctx.hoiDaChup` cho route của pricing — bài
 * siết ở src/architecture.test.ts). MỘT truy vấn.
 */
export const ngayChupGanNhat = async (db: D1Database, q: HoiDaChup): Promise<string | null> =>
  (q.loai === "MUC" ? await db.prepare(CHUP_GAN_NHAT_MUC).bind(q.ruleId).first<{ d: string | null }>()
    : await db.prepare(CHUP_GAN_NHAT_GAN).bind(q.tierCode, q.tu, q.den, q.partyId).first<{ d: string | null }>())?.d ?? null;

// ---- Điều kiện chặn XOÁ HỒ SƠ (ADR-0238 Phần 2, Task 2 vòng sửa 1; ruling 14 = hướng (a) của soát I1) ---------------------------------------------------------------------
// «Chụp bù» chép điều khoản nhà cung cấp theo NGÀY XÁC NHẬN đã qua (`termsOn(ngay)` của pricing), nên điều khoản đã kết thúc vẫn có thể bị chép sang bản chụp mới — trigger
// xoa_hs_ord_service_terms (0198) sẽ làm hỏng việc chụp bù nếu bên của điều khoản đã ở Thùng rác. Chặn xoá khi còn đơn mà route chụp bù NHẬN (cùng `DK_CHO_CHUP_BU`) có ngày chụp bù
// nằm trong THỜI HẠN một điều khoản của tập. ?1 = mảng JSON [mã điều khoản, ngày bắt đầu, ngày cuối|null] do pricing đọc (`kyDieuKhoanCuaTap`), gốc lắp ráp truyền (orders và pricing
// không import nhau). Chỉ xét ngày — không chép lại cách `chupDon` chọn điều khoản theo dịch vụ / nhóm (chặn rộng hơn, không hẹp hơn). CHỈ gốc lắp ráp gọi.
export const DEM_DON_CHO_CHUP_BU_TRONG_KY = `(SELECT count(*) FROM orders o WHERE ${DK_CHO_CHUP_BU("o")}
     AND EXISTS (SELECT 1 FROM json_each(?1) k WHERE ${NGAY_CHUP_BU("o")} >= json_extract(k.value, '$[1]')
       AND (json_extract(k.value, '$[2]') IS NULL OR ${NGAY_CHUP_BU("o")} <= json_extract(k.value, '$[2]'))))`;
const DON_CHO_CHUP_BU = defineSql("orders", "thung_rac_ho_so_don_cho_chup_bu", cauDemVuongMau([["don_cho_chup_bu", DEM_DON_CHO_CHUP_BU_TRONG_KY]]));
const GAC_DON_CHO_CHUP_BU = defineSql("orders", "thung_rac_ho_so_gac_don_cho_chup_bu", gacTuDem("don_cho_chup_bu", DEM_DON_CHO_CHUP_BU_TRONG_KY));
export async function demDonChoChupBuTrongKy(db: D1Database, ky: string): Promise<{ don_cho_chup_bu: number }> {
  return { don_cho_chup_bu: (await db.prepare(DON_CHO_CHUP_BU).bind(ky).first<{ don_cho_chup_bu: number }>())?.don_cho_chup_bu ?? 0 };
}
export const cauGacDonChoChupBuTrongKy = (db: D1Database, ky: string): D1PreparedStatement => db.prepare(GAC_DON_CHO_CHUP_BU).bind(ky);

// ---- Điều kiện chặn XOÁ MỨC HOA HỒNG (ADR-0238 Phần 3, Task 3; ruling 6: CÙNG `DK_CHO_CHUP_BU` với route «Chụp bù» và điều kiện Xoá hồ sơ). «Chụp bù» chọn mức theo NGÀY XÁC NHẬN đã
// qua (`rulesOn(ngay)` không lọc mức đã xoá — đường tính tiền, ruling 4) ⇒ còn đơn chờ chụp bù có ngày đó nằm trong thời hạn của mức thì chưa xoá mức. Chỉ xét ngày (chặn rộng hơn cách
// `chupDon` chọn mức, không hẹp hơn). Thêm (phía an toàn — câu hỏi tiền ở báo cáo Task 3): đơn ĐÃ XOÁ có cùng ba vế của `DK_CHO_CHUP_BU_GOC` — khôi phục xong thì chụp bù được và sẽ chọn mức
// đã xoá. ?1 = ngày bắt đầu của mức, ?2 = ngày cuối (NULL = không hạn). CHỈ gốc lắp ráp gọi.
const TRONG_THOI_HAN_MUC = (o: string): string => `${NGAY_CHUP_BU(o)} >= ?1 AND (?2 IS NULL OR ${NGAY_CHUP_BU(o)} <= ?2)`;
export const DEM_DON_CHO_CHUP_BU_THEO_MUC = `(SELECT count(*) FROM orders o WHERE ${DK_CHO_CHUP_BU("o")} AND ${TRONG_THOI_HAN_MUC("o")})`;
export const DEM_DON_DA_XOA_CHO_CHUP_BU_THEO_MUC = `(SELECT count(*) FROM orders o WHERE ${DK_CHO_CHUP_BU_GOC("o")} AND NOT ${DIEU_KIEN_DON_CON_SONG("o")} AND ${TRONG_THOI_HAN_MUC("o")})`;
const DON_CHO_CHUP_BU_THEO_MUC = defineSql("orders", "thung_rac_muc_don_cho_chup_bu",
  cauDemVuongMau([["mh_don_cho_chup_bu", DEM_DON_CHO_CHUP_BU_THEO_MUC], ["mh_don_da_xoa_cho_chup_bu", DEM_DON_DA_XOA_CHO_CHUP_BU_THEO_MUC]]));
const GAC_DON_CHO_CHUP_BU_THEO_MUC = defineSql("orders", "thung_rac_muc_gac_don_cho_chup_bu", gacTuDem("mh_don_cho_chup_bu", DEM_DON_CHO_CHUP_BU_THEO_MUC));
const GAC_DON_DA_XOA_CHO_CHUP_BU_THEO_MUC = defineSql("orders", "thung_rac_muc_gac_don_da_xoa_chua_chup", gacTuDem("mh_don_da_xoa_cho_chup_bu", DEM_DON_DA_XOA_CHO_CHUP_BU_THEO_MUC));
export async function demDonChoChupBuTheoMuc(db: D1Database, tu: string, den: string | null): Promise<{ mh_don_cho_chup_bu: number; mh_don_da_xoa_cho_chup_bu: number }> {
  const r = await db.prepare(DON_CHO_CHUP_BU_THEO_MUC).bind(tu, den).first<{ mh_don_cho_chup_bu: number; mh_don_da_xoa_cho_chup_bu: number }>();
  return { mh_don_cho_chup_bu: r?.mh_don_cho_chup_bu ?? 0, mh_don_da_xoa_cho_chup_bu: r?.mh_don_da_xoa_cho_chup_bu ?? 0 };
}
export const cauGacDonChoChupBuTheoMuc = (db: D1Database, tu: string, den: string | null): D1PreparedStatement[] =>
  [db.prepare(GAC_DON_CHO_CHUP_BU_THEO_MUC).bind(tu, den), db.prepare(GAC_DON_DA_XOA_CHO_CHUP_BU_THEO_MUC).bind(tu, den)];
