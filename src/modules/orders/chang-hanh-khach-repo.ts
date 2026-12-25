// TỆP SQL "NỬA NGHIÊM" của module orders (ADR-0047 A3, Ruling R5; hằng `NUA_NGHIEM` ở src/architecture.test.ts). `orders` còn ở LEGACY (SQL cũ của
// repository.ts chưa đăng ký), nhưng MỌI câu SQL MỚI của orders — chặng đưa đón `ord_transfer_leg`, hành khách `ord_passenger`, số khách hiệu lực —
// nằm ở tệp này, đăng ký bằng `defineSql` (câu TĨNH, tham số ?N) và chịu bài EXPLAIN (chỉ chạm bảng của orders / view công bố / khoá ngoại được phép)
// cùng bài `.prepare(<chuỗi thô>)`. KHÔNG viết câu `ord_*` thô ở repository.ts — repository.ts/index.ts GỌI các hàm ở đây rồi ghép vào lô.
// Import kèm đuôi .ts và KHÔNG import module khác lúc chạy (bài kiểm kiến trúc nạp tệp này thẳng bằng Node): câu nhật ký (`auditStatement`) do nơi gọi
// ghép vào lô.
//
// HAI NGOẠI LỆ CÓ TÊN ở bài EXPLAIN (src/architecture.test.ts — NỚI hàng rào đã duyệt, ĐÃ DUYỆT 2026-09-29 (lần 5) ở
// docs/superpowers/plans/2026-09-29-adr-0047-de-xuat-luat.md):
//   - `XOA_CUNG_NHAP` (mục 2): hai câu `leg_delete_draft`, `passenger_delete_draft` xoá cứng dòng của ĐƠN NHÁP (lưu nháp xoá–chèn lại; lệch có chủ ý hẹp
//     của Hiến chương 5.5 — chủ trả lời Q0 2026-09-29 "Cách 1: chỉ giữ bản cuối"). Điều kiện đơn nháp nằm TRONG câu; trigger `*_no_delete` là lưới CSDL.
//   - `DOC_AUDIT_LOG_WONGUARD` (mục 3, có hạn): câu có đuôi `_guarded`/`_draft` đọc `audit_log` CHỈ ở lính gác "lô này đã thắng" (`EXISTS (SELECT 1 FROM
//     audit_log WHERE id = ?)` — khuôn `wonGuard` của repository.ts): chỉ chạy khi câu UPDATE có điều kiện đứng đầu lô của CHÍNH request này đã áp dụng.
// Tên cột `full_name` của `ord_passenger` (ADR-0047 A2) CHỈ xuất hiện trong chuỗi SQL ở tệp này, và luôn đọc ra dưới bí danh `ten` (bài R-N1-14 —
// ngoại lệ có tên cho đúng tệp này, ĐÃ DUYỆT 2026-09-29 (lần 5) ở đề xuất luật mục 7).
import { defineSql } from "../../shared/sql-registry.ts";
import { chonKhungGioDon, type KhungGioDonHieuLuc } from "../../shared/khung-gio-don.ts";
import { LOAI_NGUOI_MUA_MOI } from "../../shared/roles.ts";
import { coSoTuDau } from "../../shared/so-luong-a.ts";
import { CON_MO } from "./xac-nhan-repo.ts";
import { DIEU_KIEN_DON_CON_SONG } from "./thung-rac-repo.ts";

// ---- «Bên đặt là đối tác» — MỘT định nghĩa (ADR-0250 Đ4) ------------------------------------------------------------------------------------------

/**
 * MỘT định nghĩa: hồ sơ `cot` đang là đối tác được hưởng — đang mở một vai có trong danh sách được hưởng đang bật (view công bố của `parties` và `pricing`) VÀ không phải
 * công ty chủ (thống nhất theo `nguoiHuongCua` của pricing). D1 không có hàm SQL tự định nghĩa nên đây là một đoạn câu dựng sẵn; dùng cho câu xác nhận, «Đổi khách» và các
 * nơi đọc đơn nháp. `cot` xuất hiện HAI lần (tham số `?` không đánh số thì phải bọc — xem `changeBooker`). Khai bằng `function` (không phải hằng mũi tên) để câu `defineSql`
 * của tệp khác gọi lúc nạp mô-đun không vướng thứ tự nạp. Ngoại lệ có tên ở bài `src/ben-dat-la-doi-tac-mot-dinh-nghia.test.ts`: `terms_backfill_pending` (B3-R5) và `BOOKER_VALUE`.
 */
export function benDatLaDoiTacSql(cot: string): string {
  return `(EXISTS (SELECT 1 FROM v_pty_open_role r JOIN v_prc_beneficiary_role b ON b.role_type_code = r.role_type_code WHERE r.party_id = ${cot}) AND ${cot} NOT IN (SELECT party_id FROM v_pty_owner_company))`;
}
/** «Đơn đối tác» của đơn bí danh `a`: đơn đã rời nháp đọc dấu chụp `booker_partner_snapshot` (migration 0225), đơn nháp (dấu NULL) đọc vai hiện tại. */
export function donDoiTacSql(a: string): string {
  return `COALESCE(${a}.booker_partner_snapshot, ${benDatLaDoiTacSql(`${a}.booker_party_id`)})`;
}

/** Một hồ sơ có đang là đối tác được hưởng không — câu tra bằng ĐÚNG định nghĩa trên (ADR-0250 Đ2: xét bên đặt trước lô lưu đơn). */
const HO_SO_LA_DOI_TAC = defineSql("orders", "party_is_partner", `SELECT ${benDatLaDoiTacSql("?1")} AS la`);
export const hoSoLaDoiTac = async (db: D1Database, partyId: string): Promise<boolean> =>
  Number((await db.prepare(HO_SO_LA_DOI_TAC).bind(partyId).first<{ la: number }>())?.la ?? 0) === 1;

// ---- Số khách hiệu lực (ADR-0047 A3) -----------------------------------------------------------------------------------------------------------

/** Số khách ĐÃ LƯU của các dịch vụ theo id (mảng JSON ở ?1 — câu vẫn tĩnh dù số id đổi). */
const SERVICE_PAX_BY_IDS = defineSql(
  "orders",
  "service_pax_by_ids",
  `SELECT id, order_id, pax_adult, pax_child, pax_senior, pax_infant FROM order_service WHERE id IN (SELECT value FROM json_each(?1))`,
);

export interface ServicePaxRow {
  id: string;
  order_id: string;
  pax_adult: number;
  pax_child: number;
  pax_senior: number;
  pax_infant: number;
}

/** Dòng số khách đã lưu của các dịch vụ trong `serviceIds` (id lạ: không có dòng). Rỗng → không truy vấn. */
export async function servicePaxByIds(db: D1Database, serviceIds: readonly string[]): Promise<ServicePaxRow[]> {
  if (serviceIds.length === 0) return [];
  return (await db.prepare(SERVICE_PAX_BY_IDS).bind(JSON.stringify(serviceIds)).all<ServicePaxRow>()).results;
}

/** Dịch vụ CÓ MÃ DANH MỤC và CÓ NGÀY ĐI của một đơn (ADR-0153: chỉ loại dịch vụ này mới có thể giữ vé; nhập tay không mã thì không). Kèm số khách ĐÃ LƯU. */
const SERVICE_CHO_VE = defineSql(
  "orders",
  "service_cho_ve",
  `SELECT id, order_id, catalog_code, depart_date, pax_adult, pax_child, pax_senior, pax_infant FROM order_service WHERE order_id = ?1 AND catalog_code IS NOT NULL AND depart_date IS NOT NULL`,
);
export interface ServiceChoVeRow extends ServicePaxRow { catalog_code: string; depart_date: string }
export async function serviceChoVe(db: D1Database, orderId: string): Promise<ServiceChoVeRow[]> {
  return (await db.prepare(SERVICE_CHO_VE).bind(orderId).all<ServiceChoVeRow>()).results;
}

/**
 * ADR-0175 Đ1.5a (cấp bù khi lô vào kho): đơn ĐÃ XÁC NHẬN có dòng dịch vụ mã ?1 ngày đi từ ?2 (hôm nay giờ Việt Nam), sắp theo ngày đi GẦN NHẤT của dòng mã đó rồi theo id.
 * Chỉ khoá đơn; «Có vé» và «còn thiếu» do gốc lắp ráp lọc tiếp (ô của catalog, phân bổ của ve-dien-tu). Trần ?3 dòng. Bỏ đơn ở Thùng rác (ADR-0238 Đ1, ADR-0164 Đ3 — cấp bù không giữ vé
 * cho đơn đã xoá; trigger 0196 chặn câu chèn phân bổ).
 */
const DON_XAC_NHAN_THEO_MA = defineSql(
  "orders",
  "confirmed_orders_by_catalog_code",
  `SELECT s.order_id, min(s.depart_date) AS ngay FROM order_service s JOIN orders o ON o.id = s.order_id
   WHERE o.status = 'confirmed' AND s.catalog_code = ?1 AND s.depart_date >= ?2 AND ${DIEU_KIEN_DON_CON_SONG("o")} GROUP BY s.order_id ORDER BY ngay, s.order_id LIMIT ?3`,
);
export async function donXacNhanTheoMa(db: D1Database, catalogCode: string, tuNgay: string, gioiHan: number): Promise<string[]> {
  return (await db.prepare(DON_XAC_NHAN_THEO_MA).bind(catalogCode, tuNgay, gioiHan).all<{ order_id: string }>()).results.map((r) => r.order_id);
}

/**
 * ADR-0175 §2.7 (màn đối chiếu): dịch vụ có mã danh mục của đơn ĐÃ XÁC NHẬN đi đúng ngày ?1 (không đơn nháp, chờ xác nhận, huỷ). Chỉ tên dịch vụ và số khách đã lưu: không tên khách, không SĐT, không tiền.
 * Trần 5.000 dòng (một ngày không tới được; vượt thì bị cắt lặng lẽ: route đối chiếu chưa báo, dựa vào việc một ngày không tới số này). Bỏ đơn ở Thùng rác (ADR-0164 Đ3 — số khách
 * theo đơn của màn đối chiếu là số tính từ đơn).
 */
const DICH_VU_XAC_NHAN_THEO_NGAY = defineSql(
  "orders",
  "confirmed_services_by_day",
  `SELECT s.id, s.order_id, s.catalog_code, s.name AS ten, s.pax_adult, s.pax_child, s.pax_senior, s.pax_infant FROM order_service s JOIN orders o ON o.id = s.order_id
   WHERE o.status = 'confirmed' AND s.depart_date = ?1 AND s.catalog_code IS NOT NULL AND ${DIEU_KIEN_DON_CON_SONG("o")} ORDER BY s.id LIMIT 5000`,
);
export interface DichVuNgayRow extends ServicePaxRow { catalog_code: string; ten: string }
export async function dichVuXacNhanTheoNgay(db: D1Database, ngay: string): Promise<DichVuNgayRow[]> {
  return (await db.prepare(DICH_VU_XAC_NHAN_THEO_NGAY).bind(ngay).all<DichVuNgayRow>()).results;
}

/** Số khách ĐÃ LƯU của mọi dịch vụ của MỘT đơn (cờ "danh sách nhiều hơn số khách" — R9). */
const SERVICE_PAX_BY_ORDER = defineSql("orders", "service_pax_by_order", `SELECT id, order_id, pax_adult, pax_child, pax_senior, pax_infant FROM order_service WHERE order_id = ?1`);
export async function servicePaxByOrder(db: D1Database, orderId: string): Promise<ServicePaxRow[]> {
  return (await db.prepare(SERVICE_PAX_BY_ORDER).bind(orderId).all<ServicePaxRow>()).results;
}

// ---- Đọc chặng --------------------------------------------------------------------------------------------------------------------------------

const LEG_COLS = `l.id, l.order_id, l.order_service_id, l.direction, l.pickup_date, l.pickup_time, l.pickup_location_id, l.pickup_place,
  COALESCE(pl.name, l.pickup_place) AS pickup_label, l.dropoff_location_id, l.dropoff_place, COALESCE(dl.name, l.dropoff_place) AS dropoff_label,
  l.closed_at, l.created_at, l.created_by, l.updated_at,
  l.short_notice_reason, l.short_notice_note, l.short_notice_at, sl.label AS short_notice_by_label, l.flight_code, l.pax_override, l.exclusive_vehicle, l.min_vehicle_seats, l.pickup_slot_end`;
// Người duyệt đặt gấp: TÊN HIỂN THỊ qua view công bố của staff (không SĐT) — chủ H4 / N-14; lớp route quyết ai thấy tên (ô order.leg.short_notice.view).
const LEG_JOIN = `FROM ord_transfer_leg l
  LEFT JOIN v_loc_location_label pl ON pl.id = l.pickup_location_id
  LEFT JOIN v_loc_location_label dl ON dl.id = l.dropoff_location_id
  LEFT JOIN v_stf_staff_label sl ON sl.id = l.short_notice_by`;

/** Chặng CÒN HIỆU LỰC của các đơn (mảng JSON id đơn ở ?1), kèm nhãn nơi (tên điểm danh mục qua view công bố của locations, hoặc chữ). */
const LEG_OPEN_BY_ORDERS = defineSql("orders", "leg_open_by_orders", `SELECT ${LEG_COLS} ${LEG_JOIN} WHERE l.closed_at IS NULL AND l.order_id IN (SELECT value FROM json_each(?1))`);
/** Một chặng (cả đã đóng) của đúng đơn ?2. */
const LEG_BY_ID = defineSql("orders", "leg_by_id", `SELECT ${LEG_COLS} ${LEG_JOIN} WHERE l.id = ?1 AND l.order_id = ?2`);

export interface LegRow {
  id: string;
  order_id: string;
  order_service_id: string;
  direction: "OUT" | "RETURN";
  pickup_date: string | null;
  pickup_time: string | null;
  pickup_location_id: string | null;
  pickup_place: string | null;
  pickup_label: string;
  dropoff_location_id: string | null;
  dropoff_place: string | null;
  dropoff_label: string | null;
  closed_at: string | null;
  created_at: string;
  created_by: string | null;
  updated_at: string;
  /** Dấu đặt gấp (0040): mã lý do, ghi chú đã che, lúc duyệt, TÊN HIỂN THỊ người duyệt (NULL khi chặng không đặt gấp). */
  short_notice_reason: string | null;
  short_notice_note: string | null;
  short_notice_at: string | null;
  short_notice_by_label: string | null;
  /** Số hiệu chuyến bay (0057, ADR-0055 VK2-C) — chữ HOA đã chuẩn hoá, NULL = chưa có. */
  flight_code: string | null;
  /** Số người riêng của chặng VỀ (0057, ADR-0054 D10.3) — NULL = theo số khách dịch vụ. */
  pax_override: number | null;
  /** Cam kết xe riêng (0077, ADR-0056 VK3-A): 0 / 1. */
  exclusive_vehicle: number;
  /** Cam kết xe tối thiểu N chỗ (0077) — NULL = không cam kết. */
  min_vehicle_seats: number | null;
  /** Giờ cuối khung đón (0115, ADR-0134 Đ3) — NULL = "Giờ khác" / chưa chọn khung. */
  pickup_slot_end: string | null;
}

export async function openLegsByOrders(db: D1Database, orderIds: readonly string[]): Promise<LegRow[]> {
  if (orderIds.length === 0) return [];
  return (await db.prepare(LEG_OPEN_BY_ORDERS).bind(JSON.stringify(orderIds)).all<LegRow>()).results;
}
/** Cùng câu, dạng CHƯA CHẠY để ghép vào `db.batch()` đọc (chi tiết đơn, dịch vụ đã lưu). */
export const openLegsStatement = (db: D1Database, orderIds: readonly string[]): D1PreparedStatement => db.prepare(LEG_OPEN_BY_ORDERS).bind(JSON.stringify(orderIds));

export async function legById(db: D1Database, legId: string, orderId: string): Promise<LegRow | null> {
  return db.prepare(LEG_BY_ID).bind(legId, orderId).first<LegRow>();
}

/** Điểm danh mục ĐANG DÙNG trong danh sách id (Ruling R7 — mọi loại điểm; đọc qua view công bố của locations). */
const LOCATION_ACTIVE = defineSql("orders", "location_active", `SELECT id, name FROM v_loc_location_label WHERE active = 1 AND id IN (SELECT value FROM json_each(?1))`);

export async function activeLocations(db: D1Database, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const { results } = await db.prepare(LOCATION_ACTIVE).bind(JSON.stringify([...new Set(ids)])).all<{ id: string; name: string }>();
  return new Map(results.map((r) => [r.id, r.name] as const));
}

/**
 * ADR-0118 Đ2: mã dịch vụ (trong danh sách) mà nhóm HIỆN HÀNH tắt đưa đón — đọc view công bố `v_ctl_service_transfer` của `catalog` (chỉ khoá + cờ), KHÔNG đọc `ctl_group`
 * (bài src/orders-khong-doc-nhom-truc-tiep.test.ts). Chưa phân loại / nhóm ngưng dùng / mã không có trong danh mục: không có dòng `transfer_enabled = 0` ⇒ cho đưa đón.
 */
const DICH_VU_TAT_DUA_DON = defineSql(
  "orders",
  "service_transfer_disabled",
  `SELECT catalog_code FROM v_ctl_service_transfer WHERE transfer_enabled = 0 AND catalog_code IN (SELECT value FROM json_each(?1))`,
);

export async function dichVuTatDuaDon(db: D1Database, codes: readonly string[]): Promise<Set<string>> {
  if (codes.length === 0) return new Set();
  const { results } = await db.prepare(DICH_VU_TAT_DUA_DON).bind(JSON.stringify([...new Set(codes)])).all<{ catalog_code: string }>();
  return new Set(results.map((r) => r.catalog_code));
}

// ---- Ghi chặng ---------------------------------------------------------------------------------------------------------------------------------

/** Giá trị ghi của một chặng (dạng GHI, rỗng → null). */
export interface LegWrite {
  id: string;
  orderId: string;
  serviceId: string;
  direction: "OUT" | "RETURN";
  pickupDate: string | null;
  pickupTime: string | null;
  pickupLocationId: string | null;
  pickupPlace: string | null;
  dropoffLocationId: string | null;
  dropoffPlace: string | null;
  createdAt: string;
  createdBy: string | null;
  updatedAt: string;
  updatedBy: string | null;
  /** Số hiệu chuyến bay (0057) — giá trị ĐÃ GIẢI ở route (khoá vắng → giá trị đang lưu / NULL). */
  flightCode: string | null;
  /** Số người riêng của chặng VỀ (0057) — giá trị ĐÃ GIẢI ở route (quyền + L-R1 đã kiểm). */
  paxOverride: number | null;
  /** Cam kết xe riêng (0077) — giá trị ĐÃ GIẢI ở route (khoá vắng → giá trị đang lưu / false). */
  exclusiveVehicle: boolean;
  /** Cam kết xe tối thiểu N chỗ (0077) — giá trị ĐÃ GIẢI ở route (khoá vắng → giá trị đang lưu / NULL). */
  minVehicleSeats: number | null;
  /** Giờ cuối khung đón (0115, ADR-0134 Đ3) — từ thân (đã qua `kiemChang`); vắng = NULL ("Giờ khác"). */
  pickupSlotEnd: string | null;
  /**
   * Dấu ĐẶT GẤP (ADR-0049 D2) ghi cùng dòng — CHỈ từ: dấu MỚI của `xetDatGapSua` (lệnh thêm / thay chặng, `PUT …/trip` — ADR-0107), hoặc dấu CŨ của chính
   * chặng khớp đúng một-một khi lưu lại đơn nháp (Q1 = (a) — `datGapCuaDong`, giá trị đọc từ CSDL). Kiểu `DauGhi` ép điều này lúc typecheck. Không bao giờ
   * từ thân trình duyệt của lập / sửa nháp (I16). null = không dấu.
   */
  datGap?: DauGhi | null;
}

const LEG_INSERT_COLS = `id, order_id, order_service_id, direction, pickup_date, pickup_time, pickup_location_id, pickup_place, dropoff_location_id, dropoff_place,
  closed_at, close_reason_code, created_at, created_by, updated_at, updated_by, flight_code, pax_override, exclusive_vehicle, min_vehicle_seats`;
/** Chèn chặng KHÔNG lính gác — chỉ dùng khi LẬP đơn (lô mới hoàn toàn, không có câu thắng/thua). ?19 = cuối khung đón (0115) — đứng SAU các cột cũ. */
const LEG_INSERT = defineSql(
  "orders",
  "leg_insert",
  `INSERT INTO ord_transfer_leg (${LEG_INSERT_COLS}, pickup_slot_end) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, NULL, NULL, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19)`,
);
/**
 * Chèn chặng CÓ lính gác (lưu nháp, route thêm chặng, `PUT /trip` tương thích): chỉ chạy khi dòng nhật ký ?17 của lô này đã được chèn. Thứ tự tham số: 1–16 = cột
 * của `LEG_INSERT_COLS` (15, 16 = hai ô phụ 0057; 17, 18 = hai ô cam kết 0077), ?19 = id nhật ký, ?20–?24 = năm cột đặt gấp, ?25 = cuối khung đón (0115 —
 * thêm SAU, không đánh số lại tham số cũ).
 */
const LEG_INSERT_GUARDED = defineSql(
  "orders",
  "leg_insert_guarded",
  `INSERT INTO ord_transfer_leg (${LEG_INSERT_COLS}, short_notice_reason, short_notice_note, short_notice_by, short_notice_at, short_notice_lead_minutes, pickup_slot_end)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, NULL, NULL, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?20, ?21, ?22, ?23, ?24, ?25 WHERE EXISTS (SELECT 1 FROM audit_log WHERE id = ?19)`,
);
/** Năm giá trị cột đặt gấp (null cả năm = không dấu / bỏ dấu). Chỉ nhận dấu đã qua MỘT chỗ canh (`DauGhi` — ADR-0107). */
const datGapBinds = (d: DauGhi | null | undefined) => (d ? [d.lyDo, d.ghiChu, d.by, d.at, d.phut] : [null, null, null, null, null]);
const legBinds = (l: LegWrite) => [
  l.id, l.orderId, l.serviceId, l.direction, l.pickupDate, l.pickupTime, l.pickupLocationId, l.pickupPlace, l.dropoffLocationId, l.dropoffPlace,
  l.createdAt, l.createdBy, l.updatedAt, l.updatedBy, l.flightCode, l.paxOverride, l.exclusiveVehicle ? 1 : 0, l.minVehicleSeats,
];
export const legInsert = (db: D1Database, l: LegWrite): D1PreparedStatement => db.prepare(LEG_INSERT).bind(...legBinds(l), l.pickupSlotEnd);
export const legInsertGuarded = (db: D1Database, l: LegWrite, auditId: string): D1PreparedStatement =>
  db.prepare(LEG_INSERT_GUARDED).bind(...legBinds(l), auditId, ...datGapBinds(l.datGap), l.pickupSlotEnd);

/**
 * XOÁ CỨNG chặng của ĐƠN NHÁP — ngoại lệ có tên `XOA_CUNG_NHAP` (ĐÃ DUYỆT 2026-09-29 (lần 5), đề xuất luật mục 2). Lưu nháp xoá–chèn lại chặng cùng lô, TRƯỚC câu xoá
 * dịch vụ (khoá ngoại). Điều kiện "đơn nháp" nằm TRONG câu; trigger `ord_transfer_leg_no_delete` cấm xoá khi đơn không còn nháp.
 */
const LEG_DELETE_DRAFT = defineSql(
  "orders",
  "leg_delete_draft",
  `DELETE FROM ord_transfer_leg WHERE order_id = ?1 AND EXISTS (SELECT 1 FROM orders WHERE id = ?1 AND status = 'draft') AND EXISTS (SELECT 1 FROM audit_log WHERE id = ?2)`,
);
export const legDeleteDraft = (db: D1Database, orderId: string, auditId: string): D1PreparedStatement => db.prepare(LEG_DELETE_DRAFT).bind(orderId, auditId);

/**
 * Cuối khung đón (0115, ADR-0134 Đ3) trong câu SỬA: không có tham số riêng — GIỮ khi giờ đón không đổi, XOÁ (NULL) khi giờ đón đổi (vế phải của SET đọc giá
 * trị CŨ của dòng). Nhờ vậy mọi đường sửa (`PUT /trip`, route sửa chặng) không bao giờ vỡ CHECK "cuối khung sau giờ đón" (500) và không giữ khung đã sai.
 */
const LEG_SET = `pickup_date = ?1, pickup_time = ?2, pickup_location_id = ?3, pickup_place = ?4, dropoff_location_id = ?5, dropoff_place = ?6, updated_at = ?7, updated_by = ?8,
  pickup_slot_end = CASE WHEN pickup_time IS ?2 THEN pickup_slot_end ELSE NULL END`;
/**
 * Nội dung VẬN HÀNH của chặng (ngày, giờ, nơi) đổi thì dấu ĐẶT GẤP cũ không còn duyệt nội dung mới (I16 — "dấu duyệt nội dung cũ"; cùng luật Q1 = (a) của lưu
 * nháp): câu sửa GHI LẠI năm cột đặt gấp — dấu MỚI (`xetDatGapSua`: lệnh kèm lý do và giờ SAU lệnh của chặng dưới mốc — ADR-0107) hoặc NULL cả năm (bỏ dấu). NGOẠI LỆ (chủ Q-B 1/10 "Giữ dấu đặt
 * gấp cũ"): lệnh CHỈ đổi ô phụ (số hiệu chuyến bay / số người chiều về — `chiDoiOPhu`) mà thân không có `datGap` → cờ ?21 = 1 GIỮ năm cột đang lưu. `PUT /trip`
 * luôn truyền 0.
 */
const LEG_SET_DAT_GAP = `short_notice_reason = CASE WHEN ?21 = 1 THEN short_notice_reason ELSE ?12 END,
  short_notice_note = CASE WHEN ?21 = 1 THEN short_notice_note ELSE ?13 END, short_notice_by = CASE WHEN ?21 = 1 THEN short_notice_by ELSE ?14 END,
  short_notice_at = CASE WHEN ?21 = 1 THEN short_notice_at ELSE ?15 END, short_notice_lead_minutes = CASE WHEN ?21 = 1 THEN short_notice_lead_minutes ELSE ?16 END`;
/**
 * Các ô PHỤ (0057: số hiệu, số người về; 0077: xe riêng, số chỗ tối thiểu) — đoạn SET RIÊNG có cờ "ghi" (kế hoạch Task 3.2, phát hiện C1): cờ = 0 GIỮ giá trị đang lưu. Chỉ route sửa chặng truyền 1 khi thân CÓ khoá;
 * `PUT /trip` (`legUpdateGuarded`) luôn 0 — dời ngày / đổi giờ không bao giờ xoá số hiệu, số người. KHÔNG nhét vào `LEG_SET` dùng chung.
 */
const LEG_SET_O_PHU = `flight_code = CASE WHEN ?17 = 1 THEN ?18 ELSE flight_code END, pax_override = CASE WHEN ?19 = 1 THEN ?20 ELSE pax_override END,
  exclusive_vehicle = CASE WHEN ?22 = 1 THEN ?23 ELSE exclusive_vehicle END, min_vehicle_seats = CASE WHEN ?24 = 1 THEN ?25 ELSE min_vehicle_seats END`;
/** Sửa trường vận hành của chặng MỞ, CÓ lính gác (`PUT /trip`: dời ngày, trộn giờ/nơi cũ). */
const LEG_UPDATE_GUARDED = defineSql(
  "orders",
  "leg_update_guarded",
  `UPDATE ord_transfer_leg SET ${LEG_SET}, ${LEG_SET_DAT_GAP}, ${LEG_SET_O_PHU}
   WHERE id = ?9 AND order_id = ?10 AND closed_at IS NULL AND EXISTS (SELECT 1 FROM audit_log WHERE id = ?11)`,
);
/**
 * Sửa trường vận hành của chặng MỞ, CÂU ĐẦU LÔ của route sửa chặng (khoá lạc quan theo `updated_at` CỦA CHẶNG — ADR A1): chỉ khi đơn đã xác nhận, chặng
 * còn mở và đúng mốc ?11 client đã đọc. Không lính gác (chính nó quyết định thắng/thua; nhật ký theo sau bằng `changes() > 0`).
 */
const LEG_UPDATE_CHECKED = defineSql(
  "orders",
  "leg_update_checked",
  `UPDATE ord_transfer_leg SET ${LEG_SET}, ${LEG_SET_DAT_GAP}, ${LEG_SET_O_PHU}
   WHERE id = ?9 AND order_id = ?10 AND closed_at IS NULL AND updated_at = ?11 AND EXISTS (SELECT 1 FROM orders WHERE id = ?10 AND status = 'confirmed')`,
);
export interface LegFields {
  pickupDate: string | null;
  pickupTime: string | null;
  pickupLocationId: string | null;
  pickupPlace: string | null;
  dropoffLocationId: string | null;
  dropoffPlace: string | null;
}
const fieldBinds = (f: LegFields, at: string, by: string | null) => [f.pickupDate, f.pickupTime, f.pickupLocationId, f.pickupPlace, f.dropoffLocationId, f.dropoffPlace, at, by];
/** Các ô phụ sẽ GHI (khoá vắng = giữ giá trị đang lưu): số hiệu, số người về, và hai ô cam kết (0077, ADR-0056 VK3-A). */
export interface OPhuGhi {
  flightCode?: string | null;
  paxOverride?: number | null;
  exclusiveVehicle?: boolean;
  minVehicleSeats?: number | null;
}
/**
 * ?17–?21: cờ ghi + giá trị số hiệu, cờ ghi + giá trị số người, cờ GIỮ dấu đặt gấp; ?22–?25 (0077): cờ ghi + giá trị xe riêng, cờ ghi + giá trị số chỗ tối
 * thiểu (hai cột mới đứng SAU cờ ?21 để không đánh số lại các tham số cũ).
 */
const oPhuBinds = (o: OPhuGhi, giuDatGap: boolean) => [
  o.flightCode !== undefined ? 1 : 0, o.flightCode ?? null, o.paxOverride !== undefined ? 1 : 0, o.paxOverride ?? null, giuDatGap ? 1 : 0,
  o.exclusiveVehicle !== undefined ? 1 : 0, o.exclusiveVehicle ? 1 : 0, o.minVehicleSeats !== undefined ? 1 : 0, o.minVehicleSeats ?? null,
];
/** `PUT /trip`: cờ ô phụ = 0 (giữ), cờ giữ dấu = 0 (luật I16 cũ). */
export const legUpdateGuarded = (db: D1Database, legId: string, orderId: string, f: LegFields, at: string, by: string, auditId: string, datGap: DauDatGapMoi | null = null): D1PreparedStatement =>
  db.prepare(LEG_UPDATE_GUARDED).bind(...fieldBinds(f, at, by), legId, orderId, auditId, ...datGapBinds(datGap), ...oPhuBinds({}, false));
export const legUpdateChecked = (
  db: D1Database, legId: string, orderId: string, f: LegFields, at: string, by: string, expectedLegUpdatedAt: string, datGap: DauDatGapMoi | null = null,
  oPhu: OPhuGhi = {}, giuDatGap = false,
): D1PreparedStatement => db.prepare(LEG_UPDATE_CHECKED).bind(...fieldBinds(f, at, by), legId, orderId, expectedLegUpdatedAt, ...datGapBinds(datGap), ...oPhuBinds(oPhu, giuDatGap));

/**
 * NHÁNH NHÁP của `PUT /api/orders/:id/legs/:legId` (ADR-0054 D10.3 "đường mới cho đơn nháp"; kế hoạch Task 3.5): CHỈ ghi `pax_override` của chặng VỀ còn mở
 * của ĐƠN NHÁP, khoá lạc quan theo `updated_at` CỦA CHẶNG. CÂU ĐẦU LÔ (tự quyết thắng / thua, không đọc `audit_log`, không lính gác — không vào
 * `DOC_AUDIT_LOG_WONGUARD`); nhật ký theo sau bằng `changes() > 0`.
 */
const LEG_PAX_OVERRIDE_CHECKED = defineSql(
  "orders",
  "leg_pax_override_checked",
  `UPDATE ord_transfer_leg SET pax_override = ?1, updated_at = ?2, updated_by = ?3
   WHERE id = ?4 AND order_id = ?5 AND closed_at IS NULL AND updated_at = ?6 AND direction = 'RETURN' AND EXISTS (SELECT 1 FROM orders WHERE id = ?5 AND status = 'draft')`,
);
export const legPaxOverrideChecked = (db: D1Database, legId: string, orderId: string, pax: number | null, at: string, by: string, expectedLegUpdatedAt: string): D1PreparedStatement =>
  db.prepare(LEG_PAX_OVERRIDE_CHECKED).bind(pax, at, by, legId, orderId, expectedLegUpdatedAt);

/** Đóng chặng (bỏ chặng = đóng dòng có lý do — không xoá), CÓ lính gác (`PUT /trip` tương thích: giờ + nơi cũ đều rỗng → đóng chiều đi, lý do NOT_NEEDED). */
const LEG_CLOSE_GUARDED = defineSql(
  "orders",
  "leg_close_guarded",
  `UPDATE ord_transfer_leg SET closed_at = ?1, close_reason_code = ?2, updated_at = ?1, updated_by = ?3
   WHERE id = ?4 AND order_id = ?5 AND closed_at IS NULL AND EXISTS (SELECT 1 FROM audit_log WHERE id = ?6)`,
);
/** Đóng chặng — CÂU ĐẦU LÔ của route đóng chặng (khoá lạc quan theo `updated_at` của chặng; đơn đã xác nhận; chặng còn mở). */
const LEG_CLOSE_CHECKED = defineSql(
  "orders",
  "leg_close_checked",
  `UPDATE ord_transfer_leg SET closed_at = ?1, close_reason_code = ?2, updated_at = ?1, updated_by = ?3
   WHERE id = ?4 AND order_id = ?5 AND closed_at IS NULL AND updated_at = ?6 AND EXISTS (SELECT 1 FROM orders WHERE id = ?5 AND status = 'confirmed')`,
);
/**
 * Đóng chặng — CÂU ĐẦU LÔ của route THAY chặng (C14): khoá lạc quan theo `updated_at` CỦA ĐƠN (một khoá cho cả lệnh đóng + thêm), đơn đã xác nhận, chặng
 * còn mở. Đóng VÀ khoá trong MỘT câu: lô chỉ thắng khi chặng cũ thật sự được đóng ở chính câu này — chặng vừa bị bỏ ở lệnh khác (mà mốc đơn chưa kịp đẩy)
 * thì lô thua, không thêm chặng mới. Không đọc `audit_log`, không lính gác (chính nó quyết định thắng/thua; nhật ký theo sau bằng `changes() > 0`).
 */
const LEG_CLOSE_REPLACE_CHECKED = defineSql(
  "orders",
  "leg_close_replace_checked",
  `UPDATE ord_transfer_leg SET closed_at = ?1, close_reason_code = ?2, updated_at = ?1, updated_by = ?3
   WHERE id = ?4 AND order_id = ?5 AND closed_at IS NULL AND EXISTS (SELECT 1 FROM orders WHERE id = ?5 AND status = 'confirmed' AND updated_at = ?6)`,
);
export const legCloseGuarded = (db: D1Database, legId: string, orderId: string, reason: string, at: string, by: string, auditId: string): D1PreparedStatement =>
  db.prepare(LEG_CLOSE_GUARDED).bind(at, reason, by, legId, orderId, auditId);
export const legCloseReplaceChecked = (db: D1Database, legId: string, orderId: string, reason: string, at: string, by: string, expectedOrderUpdatedAt: string): D1PreparedStatement =>
  db.prepare(LEG_CLOSE_REPLACE_CHECKED).bind(at, reason, by, legId, orderId, expectedOrderUpdatedAt);
export const legCloseChecked = (db: D1Database, legId: string, orderId: string, reason: string, at: string, by: string, expectedLegUpdatedAt: string): D1PreparedStatement =>
  db.prepare(LEG_CLOSE_CHECKED).bind(at, reason, by, legId, orderId, expectedLegUpdatedAt);

/**
 * Xác nhận đơn (Ruling R4c): điền ngày đón = ngày đi của dịch vụ cho chặng MỞ còn trống ngày — cùng lô, ĐỨNG TRƯỚC câu `UPDATE orders` đổi trạng thái
 * (trigger `orders_confirm_requires_leg_date` xét lúc đó). Chỉ khi đơn còn nháp. Không lính gác: chạy trước câu quyết định thắng/thua; điền ngày đi vào
 * chặng nháp chưa có ngày là vô hại (lưu nháp cũng tự điền — R4b) nếu lần xác nhận thua.
 */
const LEG_FILL_DATE_ON_CONFIRM = defineSql(
  "orders",
  "leg_fill_date_on_confirm",
  `UPDATE ord_transfer_leg SET pickup_date = (SELECT s.depart_date FROM order_service s WHERE s.id = ord_transfer_leg.order_service_id), updated_at = ?2
   WHERE order_id = ?1 AND closed_at IS NULL AND pickup_date IS NULL AND EXISTS (SELECT 1 FROM orders WHERE id = ?1 AND status = 'draft')`,
);
export const legFillDateOnConfirm = (db: D1Database, orderId: string, at: string): D1PreparedStatement => db.prepare(LEG_FILL_DATE_ON_CONFIRM).bind(orderId, at);

// ---- Đặt gấp (ADR-0049 D2, D3; kế hoạch Task A10) ----------------------------------------------------------------------------------------------

/**
 * ĐÓNG DẤU đặt gấp lên MỘT chặng còn mở của đơn nháp hoặc đã xác nhận — CÂU ĐẦU LÔ của route đặt gấp (không lính gác: chính nó quyết định thắng/thua;
 * nhật ký theo sau bằng `changes() > 0`). Đẩy mốc CỦA CHẶNG (khoá lạc quan của route sửa chặng — form đang mở thấy "vừa có người sửa"). Đóng dấu lại
 * (dấu mới thay dấu cũ) là hợp lệ (I14). Năm cột chỉ được ghi ở đây và ở các câu ghi chặng nhận `DauGhi` (I16) — thân lập/sửa nháp không đọc khoá này.
 * ADR-0107 ý (ii): route đã xét "giờ chặng ĐANG dưới mốc" trên giờ đọc lúc trước — ?8, ?9 = đúng ngày, giờ đó; chặng vừa bị dời (lệnh khác chen giữa) thì câu
 * không áp dụng (không bao giờ ghi dấu lên giờ chưa được xét).
 */
const LEG_SHORT_NOTICE = defineSql(
  "orders",
  "leg_short_notice",
  `UPDATE ord_transfer_leg SET short_notice_reason = ?1, short_notice_note = ?2, short_notice_by = ?3, short_notice_at = ?4, short_notice_lead_minutes = ?5,
     updated_at = ?4, updated_by = ?3
   WHERE id = ?6 AND order_id = ?7 AND closed_at IS NULL AND pickup_date IS ?8 AND pickup_time IS ?9
     AND EXISTS (SELECT 1 FROM orders WHERE id = ?7 AND status IN ('draft', 'confirmed'))`,
);
/** Năm giá trị cột đặt gấp — chỉ là DỮ LIỆU; câu ghi KHÔNG nhận kiểu trần này (ADR-0107: MỘT chỗ canh, xem `DauGhi`). */
export interface DatGapWrite {
  lyDo: string;
  ghiChu: string | null;
  by: string;
  at: string;
  phut: number;
}
declare const DAU_MOI: unique symbol;
declare const DAU_CHEP: unique symbol;
/**
 * Dấu MỚI (ADR-0107 Hướng A, mục 4): CHỈ `xetDatGapSua` (orders/index.ts) dựng được — sau khi xét ô `order.leg.short_notice`, lý do, và giờ SAU lệnh của
 * chính chặng đang dưới mốc. Khoá `unique symbol` không viết được bằng chữ: một đường mới tự dựng dấu (đối tượng chữ) thì `npm run typecheck` đỏ.
 */
export type DauDatGapMoi = DatGapWrite & { readonly [DAU_MOI]: true };
/** Dấu CHÉP khi lưu lại đơn nháp (ngoại lệ có tên `chepDatGapNhap`, ADR-0049 Q1 = (a)): CHỈ `datGapCuaDong` (orders/dat-gap.ts) dựng được, từ dòng CSDL. */
export type DauChepNhap = DatGapWrite & { readonly [DAU_CHEP]: true };
/** Mọi dấu được phép GHI xuống năm cột. */
export type DauGhi = DauDatGapMoi | DauChepNhap;
export const legShortNotice = (db: D1Database, legId: string, orderId: string, d: DauDatGapMoi, gio: { pickupDate: string | null; pickupTime: string | null }): D1PreparedStatement =>
  db.prepare(LEG_SHORT_NOTICE).bind(d.lyDo, d.ghiChu, d.by, d.at, d.phut, legId, orderId, gio.pickupDate, gio.pickupTime);

/**
 * ĐÓNG DẤU đặt gấp cho một lượt TRONG LÔ CÒN VÉ (ADR-0154 Đ1.4) — cùng năm cột, cùng nguồn dấu (`DauDatGapMoi`, chỉ `xetDatGapSua` dựng) như `legShortNotice`, khác ở chỗ canh: mang CÙNG
 * hai điều kiện `CON_MO` với câu xác nhận (yêu cầu `?10` còn mở VÀ đơn còn nháp đúng mốc `?11`) nên bên thua (người lập Rút lại / người khác vừa quyết) không để lại dấu mồ côi, và khớp
 * ĐÚNG ngày, giờ mà dòng đang giữ (`?8`, `?9`) tại thời điểm câu chạy trong lô: PHẢI đứng SAU các câu đổi ngày, đổi giờ của cùng lô, và nơi gọi truyền giá trị dòng SẼ giữ lúc đó
 * (ngày đang NULL vẫn NULL tới câu điền ngày trong `soanXacNhan`), không giá trị dự phòng. Lệch thì câu không ghi gì và câu xác nhận thua vế mốc — an toàn. Không đọc `audit_log`:
 * dòng nhật ký `order_leg_short_notice` theo sau bằng `changes() > 0`. Tên `_decide_guarded` cùng khuôn các câu Còn vé khác.
 */
const LEG_SHORT_NOTICE_CON_VE = defineSql(
  "orders",
  "leg_short_notice_decide_guarded",
  `UPDATE ord_transfer_leg SET short_notice_reason = ?1, short_notice_note = ?2, short_notice_by = ?3, short_notice_at = ?4, short_notice_lead_minutes = ?5,
     updated_at = ?4, updated_by = ?3
   WHERE id = ?6 AND order_id = ?7 AND closed_at IS NULL AND pickup_date IS ?8 AND pickup_time IS ?9 AND ${CON_MO("?7", "?10", "?11")}`,
);
export const legShortNoticeConVe = (db: D1Database, v: { legId: string; orderId: string; d: DauDatGapMoi; gio: { pickupDate: string | null; pickupTime: string | null }; yeuCauId: string; prevUpdatedAt: string }): D1PreparedStatement =>
  db.prepare(LEG_SHORT_NOTICE_CON_VE).bind(v.d.lyDo, v.d.ghiChu, v.d.by, v.d.at, v.d.phut, v.legId, v.orderId, v.gio.pickupDate, v.gio.pickupTime, v.yeuCauId, v.prevUpdatedAt);

/**
 * Chặng CÒN MỞ ĐÃ MANG DẤU đặt gấp của MỘT đơn, kèm mã danh mục + vị trí dịch vụ (khớp một-một khi lưu lại đơn nháp — Q1 = (a)) và năm cột dấu (chép từ CSDL,
 * không từ trình duyệt). Cũng dùng để biết chặng nào đã đặt gấp (cảnh báo mốc, lý do 409 lúc xác nhận).
 */
const LEG_DAT_GAP_BY_ORDER = defineSql(
  "orders",
  "leg_dat_gap_by_order",
  `SELECT l.id, s.catalog_code, s.sort_order, l.direction, l.pickup_date, l.pickup_time, l.pickup_location_id, l.pickup_place, l.dropoff_location_id, l.dropoff_place,
     l.short_notice_reason, l.short_notice_note, l.short_notice_by, l.short_notice_at, l.short_notice_lead_minutes
   FROM ord_transfer_leg l JOIN order_service s ON s.id = l.order_service_id
   WHERE l.order_id = ?1 AND l.closed_at IS NULL AND l.short_notice_reason IS NOT NULL`,
);
export interface LegDatGapRow {
  id: string;
  catalog_code: string | null;
  sort_order: number;
  direction: "OUT" | "RETURN";
  pickup_date: string | null;
  pickup_time: string | null;
  pickup_location_id: string | null;
  pickup_place: string | null;
  dropoff_location_id: string | null;
  dropoff_place: string | null;
  short_notice_reason: string;
  short_notice_note: string | null;
  short_notice_by: string;
  short_notice_at: string;
  short_notice_lead_minutes: number;
}
export async function legDatGapByOrder(db: D1Database, orderId: string): Promise<LegDatGapRow[]> {
  return (await db.prepare(LEG_DAT_GAP_BY_ORDER).bind(orderId).all<LegDatGapRow>()).results;
}

/**
 * XÁC NHẬN ĐƠN (chuyển từ SQL thô của repository.ts — kế hoạch I15; ADR-0047 A3 "SQL mới của orders chỉ ở tệp nửa nghiêm"). Giữ NGUYÊN mọi điều kiện cũ
 * (có dịch vụ; mọi dịch vụ có ngày đi trong [?3, ?4] và ≥ 1 khách) + vế MỐC TỐI THIỂU LÚC ĐẶT (ADR-0049 D2): không còn chặng MỞ nào có giờ, KHÔNG mang dấu đặt
 * gấp, có `ngày giờ` < ngưỡng ?5 (chuỗi 'YYYY-MM-DD HH:MM' giờ VN của bây giờ + mốc, tính bằng `nguongMocVn` — MỘT luật với `kiemMocDat`). Chặng chưa chốt
 * giờ không bị xét (I13). Câu ĐẦU quyết định thắng/thua (sau câu điền ngày chặng); không đọc `audit_log` (nhật ký theo sau bằng `changes() > 0`).
 * KHOÁ PHIÊN BẢN (Task 4b — lời chủ 2026-10-08, "báo tải lại, bấm lại"): thêm `updated_at = ?6` = mốc route đã đọc TRƯỚC khi dựng bản chụp mức. Lưu nháp luôn
 * đẩy `updated_at` (`updateDraftOrder`, `changeBooker`, gộp hồ sơ…), nên nếu đơn đổi sau lúc route đọc thì câu này không đổi dòng nào ⇒ cả lô không ghi gì (chuỗi
 * `changes() > 0`) và route trả 409 "vừa được người khác sửa". Không có vế này, bản chụp (bên hưởng, mã dòng danh mục) có thể lệch đơn vừa lưu.
 * ADR-0193 câu (ii) — vế thứ hai về chặng: không còn chặng MỞ nào CHƯA giờ mà `ngày đón || ' 00:00'` < ?5 (cùng ngưỡng, không thêm tham số). Câu điền ngày đón đứng trước trong lô nên chặng
 * trống ngày đã mang ngày đi. MỘT luật với `changChuaGioVaoHanChot` (src/shared/moc-toi-thieu.ts; bài khoá hai phía ở chua-gio-sat-ngay.test.ts). Lớp chặn CUỐI: các cửa xác nhận đã kiểm
 * bằng hàm thuần trước khi dựng lô (ruling R6).
 * ADR-0227: vế thứ hai chỉ áp khi ?8 = 1 (công tắc «Chặn đơn chưa có giờ đón khi sát ngày đón» Bật) — ?8 là giá trị route đọc MỘT lần, cùng giá trị đã đưa vào hàm thuần.
 */
// ADR-0225 Đ2 (đề xuất; migration 0184): câu xác nhận chụp dấu «đơn đối tác chỉ thu hộ tiền mặt» — 1 khi đơn do tài khoản giữ quyền Đối tác lập (dấu kênh thu khác NULL) HOẶC
// bên đặt là đối tác được hưởng (MỘT định nghĩa `benDatLaDoiTacSql` — ADR-0250 Đ4). Trigger 0184 chỉ cho NULL → giá trị trong câu này.
// ADR-0250 Đ4 (migration 0225): cùng câu chụp dấu «đơn đối tác» `booker_partner_snapshot` theo cùng định nghĩa; trigger 0225 chỉ cho NULL → giá trị trong câu này
// (và «Đổi khách» chụp lại 0 ↔ 1). Các nơi đọc «đơn đối tác» đọc dấu này với đơn đã rời nháp (`donDoiTacSql`). Bài tĩnh: src/ben-dat-la-doi-tac-mot-dinh-nghia.test.ts.
// ADR-0250 Đ3 (lớp cơ sở dữ liệu): WHERE đòi bên đặt là đối tác được hưởng (cùng định nghĩa) — chạy thẳng câu cho nháp không bên đặt thì 0 dòng (bài phai-co-doi-tac.test.ts ca (b)).
/**
 * «ĐỐI TÁC TRẢ PHÍ» (ADR-0251 sửa đổi 2026-12-09): hồ sơ `cot` là đối tác được hưởng (CHÍNH `benDatLaDoiTacSql` — ADR-0250 Đ4, có vế loại Công ty chủ) VÀ mang ít nhất một
 * vai được hưởng KHÁC «Khách lẻ» (`LOAI_NGUOI_MUA_MOI`). Người mua chỉ mang «Khách lẻ» vẫn là bên đặt đối tác của đơn (dấu `booker_partner_snapshot` = 1) nhưng trả phí đưa
 * đón trong tổng của mình (dấu `transfer_fee_on_booker` = 0). Hai sự thật khác nhau, hai hàm: «đơn đối tác» dùng `benDatLaDoiTacSql`; «ai trả phí» dùng hàm này — dựng TRÊN
 * định nghĩa đó, chỉ thêm một vế, không chép lại.
 * Dùng cho dấu `transfer_fee_on_booker` của câu xác nhận (Q1.1), cột `booker_huong` của `ORDER_SELECT` / danh sách, vế gác phí của `changeBooker` (Q1.4) và câu tra
 * `benDatHuong` (lập đơn, lưu nháp, đổi bên đặt, `billing/phi-don-so.ts`). Vị từ nhắc `cot` nhiều lần: tham số `?` phải bọc `(SELECT … FROM (SELECT ? AS pid) n)`.
 * Máy chủ quyết dấu trước lô (`chuanBiPhiDonXacNhan`) bằng cùng vị từ; trigger khớp tạm tính (0224) huỷ lô nếu vai đổi chen giữa.
 */
export const VE_BEN_DAT_HUONG = (cot: string): string =>
  `(${benDatLaDoiTacSql(cot)} AND EXISTS (SELECT 1 FROM v_pty_open_role tr JOIN v_prc_beneficiary_role tb ON tb.role_type_code = tr.role_type_code
    WHERE tr.party_id = ${cot} AND tr.role_type_code <> '${LOAI_NGUOI_MUA_MOI}'))`;
const BEN_DAT_TRA_PHI = defineSql("orders", "booker_pays_transfer_fee", `SELECT ${VE_BEN_DAT_HUONG("n.pid")} AS la FROM (SELECT ?1 AS pid) n`);
/** Hồ sơ `partyId` (bên đặt sẽ ghi — lập đơn, lưu nháp, đổi bên đặt) có là «đối tác trả phí» không (vị từ `VE_BEN_DAT_HUONG`). `null` ⇒ false. Hồ sơ mà chính lô sắp mở loại
 * «Khách lẻ» (ADR-0250 B3-R13) KHÔNG trả phí (loại đó bị trừ ra), nên nơi gọi không cộng gì thêm. */
export async function benDatHuong(db: D1Database, partyId: string | null): Promise<boolean> {
  if (partyId === null) return false;
  return Number((await db.prepare(BEN_DAT_TRA_PHI).bind(partyId).first<{ la: number }>())?.la ?? 0) === 1;
}

// ADR-0251 Q1.1 (bản 4): câu xác nhận ghi MỘT lần dấu `transfer_fee_on_booker` = 1 ⟺ bên đặt lúc xác nhận là đối tác được hưởng (vị từ `VE_BEN_DAT_HUONG`, KHÔNG gồm vế
// «đơn do tài khoản Đối tác lập» của partner_cash_only — Q1.7). Trigger 0224 chỉ cho NULL → giá trị trong câu này.
// ADR-0251 bổ sung 2026-12-10 (sửa ADR-0225 Đ2): vế bên đặt của partner_cash_only cũng dùng `VE_BEN_DAT_HUONG` ⇒ bên đặt chỉ mang «Khách lẻ» có QR công ty.
// ADR-0283 Đ1: cùng câu ghi MỘT lần dấu luật sổ `agent_ledger_basis` = 1 ⟺ bên đặt là «đối tác trả phí» (cùng vị từ với dấu phí) VÀ có mốc bắt đầu (?9, gốc lắp ráp tiêm) VÀ hôm nay (?3 = đầu
// cửa sổ ngày đi của `confirmWindow`, giờ Việt Nam) từ mốc trở đi. MỘT luật với `dauSoLucXacNhan` (src/shared/so-luong-a.ts; bài khớp hai phía ở src/so-luong-a-xac-nhan.test.ts).
// ADR-0283 Đ2: lô xác nhận bỏ khoản thu của số khai theo dấu DỰ KIẾN (`cocChoXacNhan`), còn câu này tự tính dấu lúc ghi. Vế ?10 đòi hai dấu là MỘT: vai của bên đặt đổi chen giữa thì câu
// không đổi dòng nào — không để đơn mang dấu 0 có số khai mà không có khoản thu, hay đơn dấu 1 có khoản thu. NULL = không gác (chỉ bài kiểm gọi `confirmOrder` thẳng).
const ORDER_CONFIRM = defineSql(
  "orders",
  "order_confirm",
  `UPDATE orders SET status = 'confirmed', updated_at = ?1, confirmed_at = ?1,
     partner_cash_only = (company_collects_snapshot IS NOT NULL OR ${VE_BEN_DAT_HUONG("orders.booker_party_id")}),
     booker_partner_snapshot = ${benDatLaDoiTacSql("orders.booker_party_id")},
     transfer_fee_on_booker = ${VE_BEN_DAT_HUONG("orders.booker_party_id")},
     agent_ledger_basis = (?9 IS NOT NULL AND ?3 >= ?9 AND ${VE_BEN_DAT_HUONG("orders.booker_party_id")})
   WHERE id = ?2 AND status = 'draft' AND updated_at = ?6
     AND ${benDatLaDoiTacSql("orders.booker_party_id")}
     AND EXISTS (SELECT 1 FROM order_service WHERE order_id = orders.id)
     AND NOT EXISTS (
       SELECT 1 FROM order_service s WHERE s.order_id = orders.id
         AND (s.depart_date IS NULL OR s.depart_date < ?3 OR s.depart_date > ?4 OR s.pax_adult + s.pax_child + s.pax_senior + s.pax_infant < 1))
     AND NOT EXISTS (
       SELECT 1 FROM ord_transfer_leg l WHERE l.order_id = orders.id AND l.closed_at IS NULL AND l.pickup_time IS NOT NULL
         AND l.short_notice_reason IS NULL AND l.pickup_date || ' ' || l.pickup_time < ?5)
     AND NOT EXISTS (
       SELECT 1 FROM ord_transfer_leg l WHERE ?8 = 1 AND l.order_id = orders.id AND l.closed_at IS NULL AND l.pickup_time IS NULL
         AND l.pickup_date IS NOT NULL AND l.pickup_date || ' 00:00' < ?5)
     AND (?10 IS NULL OR ?10 = (?9 IS NOT NULL AND ?3 >= ?9 AND ${VE_BEN_DAT_HUONG("orders.booker_party_id")}))
     AND (?7 IS NULL OR EXISTS (SELECT 1 FROM ord_confirm_request q WHERE q.id = ?7 AND q.order_id = orders.id AND q.decided_at IS NULL))`,
);
/**
 * `yeuCauId` (Task 3.3, ADR-0136 Đ7): khi người xét duyệt bấm Còn vé, câu xác nhận còn mang vế «yêu cầu đã đọc VẪN CÒN MỞ» — người lập vừa Rút lại / người khác vừa quyết
 * thì câu không đổi dòng nào. NULL = xác nhận thường (`/status`, không qua yêu cầu).
 * `mocSoLuongA` (ADR-0283 Đ1): mốc bắt đầu luật sổ mới đang áp; null = chưa đặt hoặc đã dừng ⇒ dấu 0. Nơi soạn lô (`soanXacNhan`) nhận nó BẮT BUỘC, không có mặc định.
 */
export const orderConfirm = (db: D1Database, orderId: string, at: string, from: string, to: string, nguongMoc: string, prevUpdatedAt: string, yeuCauId: string | null = null, chanChuaGio = true, mocSoLuongA: string | null = null, dauSoDuKien: 0 | 1 | null = null): D1PreparedStatement =>
  db.prepare(ORDER_CONFIRM).bind(at, orderId, from, to, nguongMoc, prevUpdatedAt, yeuCauId, chanChuaGio ? 1 : 0, mocSoLuongA, dauSoDuKien);

// ---- Ghi kép hai cột cũ (Ruling R3, phát hành 1) ---------------------------------------------------------------------------------------------

/**
 * GHI KÉP (Ruling R3 — chỉ phát hành 1; phát hành 2 bỏ): chép giá trị DẪN XUẤT (`chieuDiDau`: giờ đón + tên điểm/chữ của chiều đi đầu) vào hai cột cũ của
 * `order_service`, để lùi Worker về 1.36 vẫn thấy đúng giờ, nơi đón. CÓ lính gác. Trigger 0008 cho sửa hai cột này cả sau xác nhận.
 */
const SERVICE_MIRROR_UPDATE_GUARDED = defineSql(
  "orders",
  "service_mirror_update_guarded",
  `UPDATE order_service SET pickup_time = ?1, pickup_place = ?2 WHERE id = ?3 AND order_id = ?4 AND EXISTS (SELECT 1 FROM audit_log WHERE id = ?5)`,
);
export const serviceMirrorUpdateGuarded = (db: D1Database, serviceId: string, orderId: string, derived: { pickupTime: string | null; pickupPlace: string | null }, auditId: string) =>
  db.prepare(SERVICE_MIRROR_UPDATE_GUARDED).bind(derived.pickupTime, derived.pickupPlace, serviceId, orderId, auditId);

// ---- Đẩy mốc cập nhật của đơn -----------------------------------------------------------------------------------------------------------------

/**
 * CÂU ĐẦU LÔ của route thêm chặng và route hành khách (khoá lạc quan theo `orders.updated_at` — ADR A2): đẩy mốc đơn ĐÃ XÁC NHẬN khi còn đúng mốc client
 * đã đọc. Không lính gác (chính nó quyết định thắng/thua).
 */
const ORDER_TOUCH = defineSql("orders", "order_touch", `UPDATE orders SET updated_at = ?1 WHERE id = ?2 AND status = 'confirmed' AND updated_at = ?3`);
/**
 * Đẩy mốc đơn SAU khi câu đầu lô (sửa/đóng chặng theo mốc CỦA CHẶNG) đã thắng — để form khác đang mở trên cùng đơn thấy "vừa có người sửa". CÓ lính gác.
 * Chỉ đẩy khi mốc đơn còn đúng mốc route đã đọc (?3): có người vừa ghi đơn thì mốc đã đổi — mục đích đã đạt, không lùi mốc.
 */
const ORDER_TOUCH_GUARDED = defineSql(
  "orders",
  "order_touch_guarded",
  `UPDATE orders SET updated_at = ?1 WHERE id = ?2 AND updated_at = ?3 AND EXISTS (SELECT 1 FROM audit_log WHERE id = ?4)`,
);
export const orderTouch = (db: D1Database, orderId: string, at: string, expected: string): D1PreparedStatement => db.prepare(ORDER_TOUCH).bind(at, orderId, expected);
export const orderTouchGuarded = (db: D1Database, orderId: string, at: string, expected: string, auditId: string): D1PreparedStatement =>
  db.prepare(ORDER_TOUCH_GUARDED).bind(at, orderId, expected, auditId);

// ---- Hành khách ---------------------------------------------------------------------------------------------------------------------------------

/**
 * Mọi dòng hành khách của các đơn (mảng JSON ở ?1), theo thứ tự NHẬP. Họ tên đọc dưới bí danh `ten`.
 * Cả lô chèn cùng `created_at` ⇒ hoà giờ sắp theo `rowid` (thứ tự câu INSERT trong lô — nơi chèn đi theo thứ tự mảng), KHÔNG theo `id` (UUID ngẫu
 * nhiên — PM-2). `created_at` vẫn đứng trước để thứ tự không lệ thuộc riêng `rowid` (VACUUM có thể đánh số lại, nhưng giữ thứ tự tương đối).
 * Dòng thay thế (sửa tên) chèn sau dòng đầu chuỗi ⇒ `dongHienHanh` xếp người theo dòng đầu ⇒ người sửa tên giữ chỗ.
 */
const PASSENGER_ROWS_BY_ORDERS = defineSql(
  "orders",
  "passenger_rows_by_orders",
  `SELECT id, order_id, person_key, previous_id, voided_at IS NOT NULL AS voided, full_name AS ten, birth_year, pax_code, updated_at
   FROM ord_passenger WHERE order_id IN (SELECT value FROM json_each(?1)) ORDER BY order_id, created_at, rowid`,
);
/** Số dòng hành khách ĐANG LƯU của đơn (chưa huỷ) — cho kiểm «bắt buộc có danh sách khách» khi sửa nháp không gửi khoá `passengers` (ADR-0194 đợt 1). */
const PASSENGER_COUNT_ACTIVE = defineSql("orders", "passenger_count_active", `SELECT count(*) AS n FROM ord_passenger WHERE order_id = ?1 AND voided_at IS NULL`);
export async function soHanhKhachDangLuu(db: D1Database, orderId: string): Promise<number> {
  return (await db.prepare(PASSENGER_COUNT_ACTIVE).bind(orderId).first<{ n: number }>())?.n ?? 0;
}
export interface PassengerRow {
  id: string;
  order_id: string;
  person_key: string;
  previous_id: string | null;
  voided: number;
  ten: string;
  birth_year: number;
  pax_code: "adult" | "child" | "senior" | "infant" | null;
  updated_at: string;
}
export async function passengerRowsByOrders(db: D1Database, orderIds: readonly string[]): Promise<PassengerRow[]> {
  if (orderIds.length === 0) return [];
  return (await db.prepare(PASSENGER_ROWS_BY_ORDERS).bind(JSON.stringify(orderIds)).all<PassengerRow>()).results;
}

export interface PassengerWrite {
  id: string;
  orderId: string;
  ten: string;
  birthYear: number;
  paxCode: string | null;
  previousId: string | null;
  personKey: string;
  at: string;
  by: string | null;
}
const PASSENGER_INSERT_COLS = `id, order_id, full_name, birth_year, pax_code, previous_id, person_key, voided_at, source, created_at, created_by, updated_at, updated_by`;
/** Chèn hành khách KHÔNG lính gác — chỉ khi LẬP đơn. Nguồn luôn 'OFFICE' (đường ghi của tài xế chờ ADR lượt 2). */
const PASSENGER_INSERT = defineSql(
  "orders",
  "passenger_insert",
  `INSERT INTO ord_passenger (${PASSENGER_INSERT_COLS}) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, NULL, 'OFFICE', ?8, ?9, ?8, ?9)`,
);
/** Chèn hành khách CÓ lính gác (lưu nháp; route hành khách sau xác nhận). */
const PASSENGER_INSERT_GUARDED = defineSql(
  "orders",
  "passenger_insert_guarded",
  `INSERT INTO ord_passenger (${PASSENGER_INSERT_COLS})
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, NULL, 'OFFICE', ?8, ?9, ?8, ?9 WHERE EXISTS (SELECT 1 FROM audit_log WHERE id = ?10)`,
);
const passengerBinds = (p: PassengerWrite) => [p.id, p.orderId, p.ten, p.birthYear, p.paxCode, p.previousId, p.personKey, p.at, p.by];
export const passengerInsert = (db: D1Database, p: PassengerWrite): D1PreparedStatement => db.prepare(PASSENGER_INSERT).bind(...passengerBinds(p));
export const passengerInsertGuarded = (db: D1Database, p: PassengerWrite, auditId: string): D1PreparedStatement =>
  db.prepare(PASSENGER_INSERT_GUARDED).bind(...passengerBinds(p), auditId);

/**
 * Đợt 5 A-1b (ADR-0052 D5b): hành khách do TÀI XẾ nhập — chuỗi mới (`previous_id` NULL, `person_key = id`), `source = 'DRIVER'`. Gác: dòng nhật ký `?8`
 * (lô của van-chuyen ghi trước), đơn đã xác nhận + chưa giao, và số người có tên HIỆN HÀNH của đơn < `?9` (số khách hiệu lực của dịch vụ đông nhất — L-A1,
 * cùng thước R-ORD-9). Không đạt → 0 dòng (lô bên gọi kiểm `changes`). KHÔNG tự kiểm quyền: nơi gọi đứng sau can(trip.passenger.add) — orders-cong-bo.test.ts.
 */
const PASSENGER_INSERT_DRIVER = defineSql(
  "orders",
  "passenger_insert_driver",
  `INSERT INTO ord_passenger (${PASSENGER_INSERT_COLS})
   SELECT ?1, ?2, ?3, ?4, ?5, NULL, ?1, NULL, 'DRIVER', ?6, ?7, ?6, ?7
   WHERE EXISTS (SELECT 1 FROM audit_log WHERE id = ?8)
     AND EXISTS (SELECT 1 FROM orders WHERE id = ?2 AND status = 'confirmed' AND delivered_at IS NULL)
     AND (SELECT count(DISTINCT p.person_key) FROM ord_passenger p WHERE p.order_id = ?2 AND p.voided_at IS NULL
            AND NOT EXISTS (SELECT 1 FROM ord_passenger n WHERE n.previous_id = p.id AND n.voided_at IS NULL)) < ?9`,
);
export interface PassengerDriverWrite { id: string; orderId: string; ten: string; birthYear: number; paxCode: string | null; at: string; by: string }
export const passengerInsertDriver = (db: D1Database, p: PassengerDriverWrite, auditId: string, toiDa: number): D1PreparedStatement =>
  db.prepare(PASSENGER_INSERT_DRIVER).bind(p.id, p.orderId, p.ten, p.birthYear, p.paxCode, p.at, p.by, auditId, toiDa);

/** XOÁ CỨNG danh sách khách của ĐƠN NHÁP — ngoại lệ có tên `XOA_CUNG_NHAP` (ĐÃ DUYỆT 2026-09-29 (lần 5)); điều kiện nháp TRONG câu; trigger `ord_passenger_no_delete`. */
const PASSENGER_DELETE_DRAFT = defineSql(
  "orders",
  "passenger_delete_draft",
  `DELETE FROM ord_passenger WHERE order_id = ?1 AND EXISTS (SELECT 1 FROM orders WHERE id = ?1 AND status = 'draft') AND EXISTS (SELECT 1 FROM audit_log WHERE id = ?2)`,
);
export const passengerDeleteDraft = (db: D1Database, orderId: string, auditId: string): D1PreparedStatement => db.prepare(PASSENGER_DELETE_DRAFT).bind(orderId, auditId);

/** Huỷ MỘT dòng hành khách (nhập nhầm / huỷ người — nơi gọi truyền từng dòng theo thứ tự mới trước cũ sau, R8). CÓ lính gác. */
const PASSENGER_VOID_GUARDED = defineSql(
  "orders",
  "passenger_void_guarded",
  `UPDATE ord_passenger SET voided_at = ?1, updated_at = ?1, updated_by = ?2 WHERE id = ?3 AND order_id = ?4 AND voided_at IS NULL AND EXISTS (SELECT 1 FROM audit_log WHERE id = ?5)`,
);
export const passengerVoidGuarded = (db: D1Database, rowId: string, orderId: string, at: string, by: string, auditId: string): D1PreparedStatement =>
  db.prepare(PASSENGER_VOID_GUARDED).bind(at, by, rowId, orderId, auditId);

// ---- Hàm đọc hẹp cho Vận chuyển (ADR-0047 A3) ---------------------------------------------------------------------------------------------------

/**
 * Nguồn của `hanhKhachChoChuyen`: chặng CÒN MỞ của đơn ĐÃ XÁC NHẬN theo danh sách id chặng (?1), CHỈ các cột phần hẹp cần (mã đơn, tên dịch vụ, chiều, ngày
 * giờ, nhãn nơi) — không tên/SĐT khách, không tiền, không ghi chú, không người lập (lớp thứ nhất; lớp thứ hai là hàm dựng từng khoá ở index.ts).
 * Bỏ đơn ở Thùng rác (ADR-0238 Đ1, ADR-0164 Đ3): chuyến đã kết thúc chở khách của đơn đã xoá giữ số khách, tên thay bằng «Đơn đã xoá» — van-chuyen biết qua cờ
 * `is_trashed` của view `v_ord_order_flag` (`leg_flags`), không qua hàm này.
 */
const LEG_TRIP_VIEW = defineSql(
  "orders",
  "leg_trip_view",
  `SELECT l.id, l.order_id, o.order_code, s.id AS service_id, s.name AS service_name, l.direction, l.pickup_date, l.pickup_time,
     COALESCE(pl.name, l.pickup_place) AS noi_don, COALESCE(dl.name, l.dropoff_place) AS noi_tra, l.pax_override, l.exclusive_vehicle, l.min_vehicle_seats
   FROM ord_transfer_leg l
   JOIN orders o ON o.id = l.order_id
   JOIN order_service s ON s.id = l.order_service_id
   LEFT JOIN v_loc_location_label pl ON pl.id = l.pickup_location_id
   LEFT JOIN v_loc_location_label dl ON dl.id = l.dropoff_location_id
   WHERE l.id IN (SELECT value FROM json_each(?1)) AND l.closed_at IS NULL AND o.status = 'confirmed' AND ${DIEU_KIEN_DON_CON_SONG("o")}`,
);
export interface LegTripRow {
  id: string;
  order_id: string;
  order_code: string;
  service_id: string;
  service_name: string;
  direction: "OUT" | "RETURN";
  pickup_date: string | null;
  pickup_time: string | null;
  noi_don: string;
  noi_tra: string | null;
  /** Số người riêng của chặng về — CHỈ để tính `soNguoiChang` (không trả ra nguyên cột). */
  pax_override: number | null;
  /** Cam kết xe riêng / xe tối thiểu N chỗ (0077, ADR-0056 VK3-A → khoá `xeRieng` / `choToiThieu`). */
  exclusive_vehicle: number;
  min_vehicle_seats: number | null;
}
export async function legTripRows(db: D1Database, legIds: readonly string[]): Promise<LegTripRow[]> {
  if (legIds.length === 0) return [];
  return (await db.prepare(LEG_TRIP_VIEW).bind(JSON.stringify(legIds)).all<LegTripRow>()).results;
}

// ---- Hàm đọc hẹp cho LỊCH CHUNG điều phối (ADR-0049 D1, lát 1.4; kế hoạch A11; ADR-0050 VK1-B) ----------------------------------------------------------

/**
 * Nguồn của `lichChungChang` — chặng CÒN MỞ của đơn ĐÃ XÁC NHẬN có NGÀY ĐÓN trong [?1, ?2], CHỈ cột phần hẹp: mã đơn, tên dịch vụ, chiều, ngày giờ, nhãn nơi,
 * id điểm danh mục, cờ đặt gấp. Đọc thêm chữ nơi CHƯA CHE (`pickup_place`, `dropoff_place`) CHỈ để tính khoá so sánh nơi (VK1-B) — hàm dựng bỏ chúng sau khi
 * băm, không trả ra. Không tiền, ghi chú, người lập, liên hệ khách (lớp thứ nhất; lớp thứ hai là hàm dựng từng khoá ở index.ts).
 * Bỏ đơn ở Thùng rác (ADR-0238 Đ1; Task 6): chặng của đơn đã xoá không vào lịch điều phối, không xếp chuyến được; chặng có suất trên chuyến đã kết thúc rơi sang
 * `changNgoai` (cờ view) như chặng của đơn huỷ.
 */
const LEG_LICH_CHUNG = defineSql(
  "orders",
  "leg_lich_chung",
  `SELECT l.id, l.order_id, o.order_code, s.id AS service_id, s.name AS service_name, l.direction, l.pickup_date, l.pickup_time,
     l.pickup_location_id, l.pickup_place, COALESCE(pl.name, l.pickup_place) AS noi_don,
     l.dropoff_location_id, l.dropoff_place, COALESCE(dl.name, l.dropoff_place) AS noi_tra,
     l.short_notice_reason IS NOT NULL AS dat_gap, l.flight_code, l.pax_override, l.exclusive_vehicle, l.min_vehicle_seats, o.manifest_exempt, o.destination_code
   FROM ord_transfer_leg l
   JOIN orders o ON o.id = l.order_id
   JOIN order_service s ON s.id = l.order_service_id
   LEFT JOIN v_loc_location_label pl ON pl.id = l.pickup_location_id
   LEFT JOIN v_loc_location_label dl ON dl.id = l.dropoff_location_id
   WHERE l.closed_at IS NULL AND o.status = 'confirmed' AND l.pickup_date BETWEEN ?1 AND ?2 AND ${DIEU_KIEN_DON_CON_SONG("o")}`,
);
export interface LegLichChungRow {
  id: string;
  order_id: string;
  order_code: string;
  service_id: string;
  service_name: string;
  direction: "OUT" | "RETURN";
  pickup_date: string;
  pickup_time: string | null;
  pickup_location_id: string | null;
  pickup_place: string | null;
  noi_don: string;
  dropoff_location_id: string | null;
  dropoff_place: string | null;
  noi_tra: string | null;
  dat_gap: number;
  /** Số hiệu chuyến bay (ADR-0055 C3 → khoá `soHieuChuyenBay`). */
  flight_code: string | null;
  /** Số người riêng của chặng về — CHỈ để tính `soNguoiChang`. */
  pax_override: number | null;
  /** Cam kết xe riêng / xe tối thiểu N chỗ (0077, ADR-0056 VK3-A → khoá `xeRieng` / `choToiThieu`). */
  exclusive_vehicle: number;
  min_vehicle_seats: number | null;
  /** Dấu miễn danh sách khách của ĐƠN (`orders.manifest_exempt`, ADR-0154 Đ3 → khoá `mienDanhSach`): chụp lúc lập đơn, không đổi sau đó. Chỉ cờ 0 / 1. */
  manifest_exempt: number;
  /** Điểm đến CHỤP trên đơn (0223, ADR-0253 Đ2.4 → khoá `diemDen`). */
  destination_code: string;
}
export async function legLichChungRows(db: D1Database, tuNgay: string, denNgay: string): Promise<LegLichChungRow[]> {
  return (await db.prepare(LEG_LICH_CHUNG).bind(tuNgay, denNgay).all<LegLichChungRow>()).results;
}
/**
 * Chặng MỞ của đơn NHÁP có ngày đón trong [?1, ?2] (I11): CHỈ khoá, mã đơn, ngày giờ, cờ đặt gấp — không nơi, không số người.
 * ADR-0135 Đ9 (đặc tả 5d.1): lịch chung điều phối chỉ được thấy chặng của nháp CÓ YÊU CẦU XÁC NHẬN CÒN MỞ. Đơn nháp không có yêu cầu mở là vùng riêng của người lập,
 * không lộ qua lịch chung (Task 3.3 lát 4b: điều kiện EXISTS yêu cầu còn mở thay cho `0 = 1` của Đợt 2).
 */
const LEG_LICH_CHUNG_NHAP = defineSql(
  "orders",
  "leg_lich_chung_nhap",
  `SELECT l.id, l.order_id, o.order_code, l.pickup_date, l.pickup_time, l.short_notice_reason IS NOT NULL AS dat_gap
   FROM ord_transfer_leg l JOIN orders o ON o.id = l.order_id
   WHERE l.closed_at IS NULL AND o.status = 'draft' AND EXISTS (SELECT 1 FROM ord_confirm_request q WHERE q.order_id = o.id AND q.decided_at IS NULL) AND l.pickup_date BETWEEN ?1 AND ?2
     AND ${DIEU_KIEN_DON_CON_SONG("o")}`,
);
export interface LegLichChungNhapRow {
  id: string;
  order_id: string;
  order_code: string;
  pickup_date: string;
  pickup_time: string | null;
  dat_gap: number;
}
export async function legLichChungNhapRows(db: D1Database, tuNgay: string, denNgay: string): Promise<LegLichChungNhapRow[]> {
  return (await db.prepare(LEG_LICH_CHUNG_NHAP).bind(tuNgay, denNgay).all<LegLichChungNhapRow>()).results;
}

/** Nguồn của `lienHeChoTaiXe` (ADR-0049 D3 — tài xế, TRONG ngày chạy): tên + SĐT người liên hệ chụp trên đơn ĐÃ XÁC NHẬN, theo danh sách id đơn (?1). Bỏ đơn ở Thùng rác (ADR-0164 Đ3). */
const ORDER_CONTACT_FOR_DRIVER = defineSql(
  "orders",
  "order_contact_for_driver",
  `SELECT o.id, o.order_code, o.customer_name, o.customer_phone FROM orders o WHERE o.id IN (SELECT value FROM json_each(?1)) AND o.status = 'confirmed' AND ${DIEU_KIEN_DON_CON_SONG("o")}`,
);
export interface OrderContactRow {
  id: string;
  order_code: string;
  customer_name: string;
  customer_phone: string;
}
export async function orderContactRows(db: D1Database, orderIds: readonly string[]): Promise<OrderContactRow[]> {
  if (orderIds.length === 0) return [];
  return (await db.prepare(ORDER_CONTACT_FOR_DRIVER).bind(JSON.stringify(orderIds)).all<OrderContactRow>()).results;
}

// ---- Chính sách "Dịch vụ nhập tay" (ADR-0061 điều 1 — bảng ord_manual_service_policy, migration 0052) ------------------------------------------

/** Dòng hiệu lực = valid_from_at lớn nhất ≤ ?1 (bây giờ); kèm valid_from_at lớn nhất của MỌI dòng (để dòng mới không lùi, không trùng). */
const MANUAL_POLICY_CURRENT = defineSql(
  "orders",
  "manual_policy_current",
  `SELECT (SELECT enabled FROM ord_manual_service_policy WHERE valid_from_at <= ?1 ORDER BY valid_from_at DESC LIMIT 1) AS enabled,
          (SELECT valid_from_at FROM ord_manual_service_policy WHERE valid_from_at <= ?1 ORDER BY valid_from_at DESC LIMIT 1) AS valid_from_at,
          (SELECT MAX(valid_from_at) FROM ord_manual_service_policy) AS latest_at`,
);
const MANUAL_POLICY_INSERT = defineSql(
  "orders",
  "manual_policy_insert",
  `INSERT INTO ord_manual_service_policy (id, enabled, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?3, ?4, ?3, ?4)`,
);
export interface ManualPolicy {
  /** Công tắc đang BẬT. Bảng rỗng / chưa có dòng hiệu lực ⇒ false (ADR-0061 A-8: không đoán "bật"). */
  bat: boolean;
  /** Mốc hiệu lực của dòng đang áp; null = chưa có dòng nào hiệu lực. */
  tuLuc: string | null;
  /** valid_from_at lớn nhất của mọi dòng (dòng mới phải ĐI SAU mốc này — không lùi, không trùng UNIQUE). */
  moiNhat: string | null;
}
/** Đọc MỘT lần mỗi request (ADR-0061 điều 3). */
export async function manualPolicy(db: D1Database, nowIso: string): Promise<ManualPolicy> {
  const r = await db.prepare(MANUAL_POLICY_CURRENT).bind(nowIso).first<{ enabled: number | null; valid_from_at: string | null; latest_at: string | null }>();
  return { bat: r?.enabled === 1, tuLuc: r?.valid_from_at ?? null, moiNhat: r?.latest_at ?? null };
}
/** Câu chèn dòng chính sách mới (chưa chạy) — nơi gọi ghép cùng câu nhật ký vào MỘT db.batch. */
export const manualPolicyInsert = (db: D1Database, id: string, bat: boolean, at: string, actorId: string): D1PreparedStatement =>
  db.prepare(MANUAL_POLICY_INSERT).bind(id, bat ? 1 : 0, at, actorId);

// ---- Chính sách khung giờ đón (ADR-0134 Đ5, Đ6 — bảng ord_pickup_slot_policy, migration 0115; khuôn chính sách nhập tay ở trên) -------------------------

/**
 * ADR-0254 Đ1.2 — một câu đọc cho luật tra «riêng rồi chung»: dòng hiệu lực mới nhất (valid_from_at ≤ ?1) CỦA điểm đến ?2 (?2 NULL ⇒ không có dòng riêng),
 * dòng hiệu lực mới nhất CHUNG (mã NULL hoặc rỗng), và valid_from_at lớn nhất của CẢ BẢNG (UNIQUE cả bảng ⇒ dòng mới phải đi sau mốc này, mọi phạm vi).
 */
const SLOT_POLICY_THEO_DIEM_DEN = defineSql(
  "orders",
  "pickup_slot_policy_by_destination",
  `SELECT (SELECT MAX(valid_from_at) FROM ord_pickup_slot_policy) AS latest_at,
     r.slots_json AS r_slots, r.note AS r_note, r.use_common AS r_common, c.slots_json AS c_slots, c.note AS c_note
   FROM (SELECT 1) x
   LEFT JOIN (SELECT slots_json, note, use_common FROM ord_pickup_slot_policy
     WHERE ?2 IS NOT NULL AND destination_code = ?2 AND valid_from_at <= ?1 ORDER BY valid_from_at DESC LIMIT 1) r ON 1
   LEFT JOIN (SELECT slots_json, note FROM ord_pickup_slot_policy
     WHERE COALESCE(destination_code, '') = '' AND valid_from_at <= ?1 ORDER BY valid_from_at DESC LIMIT 1) c ON 1`,
);
const SLOT_POLICY_INSERT = defineSql(
  "orders",
  "pickup_slot_policy_insert",
  `INSERT INTO ord_pickup_slot_policy (id, slots_json, note, valid_from_at, created_at, created_by, updated_at, updated_by, destination_code, use_common)
   VALUES (?1, ?2, ?3, ?4, ?4, ?5, ?4, ?5, ?6, ?7)`,
);
export interface KhungGioDonTra extends KhungGioDonHieuLuc {
  /** valid_from_at lớn nhất của mọi dòng (dòng mới phải ĐI SAU mốc này — UNIQUE cả bảng). */
  moiNhat: string | null;
}
/**
 * HÀM TRA DUY NHẤT của khung giờ đón (ADR-0254 Đ1.2). `diemDen` BẮT BUỘC: mã điểm đến (của ĐƠN, hoặc điểm đến màn cài đặt đang chọn) ⇒ dòng riêng rồi dòng chung;
 * `null` ⇒ đúng dòng chung. Riêng mang «dùng giá trị chung» hoặc hỏng ⇒ chung; chung hỏng / không có ⇒ bộ mặc định (`chonKhungGioDon`). Đọc MỘT lần mỗi request.
 */
export async function khungGioDonTheoDiemDen(db: D1Database, nowIso: string, diemDen: string | null): Promise<KhungGioDonTra> {
  const r = await db.prepare(SLOT_POLICY_THEO_DIEM_DEN).bind(nowIso, diemDen).first<{
    latest_at: string | null; r_slots: string | null; r_note: string | null; r_common: number | null; c_slots: string | null; c_note: string | null;
  }>();
  const rieng = r && r.r_slots !== null && r.r_note !== null ? { slotsJson: r.r_slots, note: r.r_note, dungChung: r.r_common === 1 } : null;
  const chung = r && r.c_slots !== null && r.c_note !== null ? { slotsJson: r.c_slots, note: r.c_note } : null;
  return { ...chonKhungGioDon(rieng, chung), moiNhat: r?.latest_at ?? null };
}
/**
 * Câu chèn dòng chính sách khung giờ mới (chưa chạy) — nơi gọi ghép cùng câu nhật ký vào MỘT db.batch. `diemDen` null = dòng chung; `dungChung` = dòng «quay về
 * giá trị chung» của điểm đến (trigger cấm với dòng chung).
 */
export const slotPolicyInsert = (db: D1Database, id: string, slotsJson: string, note: string, at: string, actorId: string, diemDen: string | null, dungChung: boolean): D1PreparedStatement =>
  db.prepare(SLOT_POLICY_INSERT).bind(id, slotsJson, note, at, actorId, diemDen, dungChung ? 1 : 0);

// ---- Người đã lập đơn (ADR-0067 — bộ lọc danh sách đơn, ô "Người lập") ------------------------------------------------------------------------------
// Mọi người đã lập ít nhất một đơn (mọi trạng thái, kể cả nháp / huỷ — trừ đơn ở Thùng rác, ADR-0238 Đ1: ô «gần nhất» không tính đơn đã xoá), gồm người đã nghỉ và tài khoản Đối tác (chủ 30/9: "Hiện, không đánh dấu";
// "Chung, không nhãn"). Tên qua view công bố `v_stf_staff_label` (như "Người lập: …" của thẻ đơn); KHÔNG đọc cột `active` của view (không lộ ai đã
// nghỉ). Xếp theo đơn gần nhất (mới trước) rồi theo tên. Quét cả bảng `orders` (GROUP BY) — nơi gọi chỉ gọi MỘT lần khi mở bảng lọc. Nơi gọi PHẢI
// hỏi quyền "xem mọi đơn" trước (route `GET /api/orders/nguoi-lap`).
const NGUOI_DA_LAP_DON = defineSql(
  "orders",
  "nguoi_da_lap_don",
  // ADR-0238 Phần 2 (Task 6): ô chọn bỏ người lập là tài khoản ở Thùng rác (view công bố v_stf_staff_trash); tên họ vẫn hiện trên dòng đơn cũ (P2-1).
  `SELECT o.staff_id AS id, s.label AS ten, MAX(o.created_at) AS gan_nhat FROM orders o JOIN v_stf_staff_label s ON s.id = o.staff_id
   WHERE ${DIEU_KIEN_DON_CON_SONG("o")} AND o.staff_id NOT IN (SELECT t.staff_id FROM v_stf_staff_trash t)
   GROUP BY o.staff_id, s.label ORDER BY gan_nhat DESC, s.label`,
);
export interface NguoiDaLapDonRow {
  id: string;
  ten: string;
  /** Dấu thời gian ISO UTC của đơn gần nhất (nơi gọi đổi sang ngày giờ Việt Nam). */
  gan_nhat: string;
}
export async function nguoiDaLapDon(db: D1Database): Promise<NguoiDaLapDonRow[]> {
  return (await db.prepare(NGUOI_DA_LAP_DON).all<NguoiDaLapDonRow>()).results;
}

// ---- Trả sau: hai mốc hạn trả của đơn (ADR-0172 Đ3, ADR-0173 Đ1 mục 3; migration 0143) ------------------------------------------------------------

export interface DonTraSauMocRow {
  id: string; order_code: string; status: string; payment_term: "PREPAID" | "CREDIT"; booker_party_id: string | null; delivered_at: string | null; credit_due_at: string | null; credit_grace_until: string | null;
}
const ORDER_CREDIT_MOC = defineSql(
  "orders",
  "order_credit_moc",
  `SELECT id, order_code, status, payment_term, booker_party_id, delivered_at, credit_due_at, credit_grace_until FROM orders WHERE id = ?1`,
);
export const mocTraSauCuaDon = (db: D1Database, orderId: string): Promise<DonTraSauMocRow | null> => db.prepare(ORDER_CREDIT_MOC).bind(orderId).first<DonTraSauMocRow>();
/**
 * Lùi hạn trả (lệnh «Ân hạn»): ĐỨNG ĐẦU lô, chỉ áp khi hạn trả vẫn là số đã đọc (?6 — hai người bấm cùng lúc thì người sau 0 dòng). Cột ngày cũ ghi theo (lùi bản an toàn).
 * Trigger `orders_credit_due_forward_only` là lưới CSDL: hạn chỉ đi về sau, khoảng ân hạn giữ nguyên.
 */
const ORDER_CREDIT_EXTEND = defineSql(
  "orders",
  "order_credit_extend",
  `UPDATE orders SET credit_due_at = ?2, credit_grace_until = ?3, credit_due_date = ?4, updated_at = ?5
   WHERE id = ?1 AND credit_due_at = ?6 AND payment_term = 'CREDIT' AND status = 'confirmed'`,
);
export const noiHanTraSauStatement = (db: D1Database, v: { orderId: string; hanMoi: string; hetAnHanMoi: string; ngayMoi: string; at: string; hanCu: string }) =>
  db.prepare(ORDER_CREDIT_EXTEND).bind(v.orderId, v.hanMoi, v.hetAnHanMoi, v.ngayMoi, v.at, v.hanCu);

// ---- «Duyệt trả sau» cho từng đơn (ADR-0273 Đ1; migration 0239): dòng duyệt `ord_credit_approval` (chỉ thêm, mỗi đơn một dòng) và câu đổi hình thức thanh toán ----------------
// NƠI DUY NHẤT ghi `payment_term` của đơn đã rời nháp (bài src/tra-sau-duong-ghi.test.ts). Hai câu ghi dùng CÙNG điều kiện khoá lạc quan (`updated_at` = mốc đã đọc) nên trong
// một lô chúng cùng khớp hoặc cùng không khớp: không bao giờ để lại dòng duyệt của một đơn còn Thanh toán ngay.

export interface DonChoDuyetRow {
  id: string; order_code: string; staff_id: string; status: string; payment_term: "PREPAID" | "CREDIT"; booker_party_id: string | null; delivered_at: string | null; updated_at: string;
  tra_luc_checkin: number; da_duyet: number;
}
const ORDER_APPROVAL_STATE = defineSql(
  "orders",
  "order_credit_approval_state",
  `SELECT o.id, o.order_code, o.staff_id, o.status, o.payment_term, o.booker_party_id, o.delivered_at, o.updated_at,
          EXISTS (SELECT 1 FROM v_ord_tra_luc_checkin k WHERE k.order_id = o.id) AS tra_luc_checkin,
          EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = o.id) AS da_duyet
   FROM orders o WHERE o.id = ?1`,
);
export const donChoDuyetTraSau = (db: D1Database, orderId: string): Promise<DonChoDuyetRow | null> => db.prepare(ORDER_APPROVAL_STATE).bind(orderId).first<DonChoDuyetRow>();

/** Người duyệt = `created_by`, lúc duyệt = `created_at` (migration 0239). Tên đọc qua view công bố của staff. */
export interface DongDuyetRow { order_id: string; reason: string; debt_amount: number; self_approved: number; created_at: string; created_by: string; nguoi_duyet: string | null }
const ORDER_APPROVAL_ROW = defineSql(
  "orders",
  "order_credit_approval_row",
  `SELECT a.order_id, a.reason, a.debt_amount, a.self_approved, a.created_at, a.created_by, s.label AS nguoi_duyet
   FROM ord_credit_approval a LEFT JOIN v_stf_staff_label s ON s.id = a.created_by WHERE a.order_id = ?1`,
);
export const dongDuyetTraSau = (db: D1Database, orderId: string): Promise<DongDuyetRow | null> => db.prepare(ORDER_APPROVAL_ROW).bind(orderId).first<DongDuyetRow>();

const ORDER_APPROVAL_INSERT = defineSql(
  "orders",
  "order_credit_approval_insert",
  `INSERT INTO ord_credit_approval (order_id, reason, debt_amount, order_ceiling, party_ceiling, term_hours, grace_hours, self_approved, awaiting_tickets, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?12, ?9, ?10, ?9, ?10
   WHERE EXISTS (SELECT 1 FROM orders WHERE id = ?1 AND status = 'confirmed' AND payment_term = 'PREPAID' AND delivered_at IS NULL AND updated_at = ?11)`,
);

// ---- ADR-0278 (migration 0240): duyệt lúc còn chờ vé ở dịch vụ «Cần kiểm vé», hạn trả chụp khi đơn giữ đủ vé ------------------------------------------------------------

/** Lúc bấm «Còn vé, xác nhận đơn» của LẦN XÁC NHẬN HIỆN TẠI (lô đó ghi `decided_at` = `confirmed_at`); null = đơn không được xác nhận qua «Còn vé» (Đ1 mục 1.a). */
const ORDER_CON_VE_AT = defineSql(
  "orders",
  "order_con_ve_at",
  `SELECT r.decided_at FROM ord_confirm_request r JOIN orders o ON o.id = r.order_id
   WHERE r.order_id = ?1 AND r.outcome = 'XAC_NHAN' AND r.ticket = 'CON_VE' AND r.decided_at = o.confirmed_at LIMIT 1`,
);
export const lucConVeCuaDon = async (db: D1Database, orderId: string): Promise<string | null> =>
  (await db.prepare(ORDER_CON_VE_AT).bind(orderId).first<{ decided_at: string }>())?.decided_at ?? null;

/** Điều kiện «đơn đang chờ hạn» (ADR-0278 Đ2 mục 3) — MỘT chuỗi cho câu đọc một đơn, câu quét và câu chụp. `o` = dòng `orders`. */
const DANG_CHO_HAN = `o.payment_term = 'CREDIT' AND o.status = 'confirmed' AND o.delivered_at IS NULL AND o.credit_due_at IS NULL
  AND NOT EXISTS (SELECT 1 FROM v_ord_order_trash t WHERE t.order_id = o.id)`;
export interface DonChoHanRow { order_id: string; created_at: string; term_hours: number; grace_hours: number }
const ORDER_WAITING_ONE = defineSql(
  "orders",
  "order_credit_waiting_one",
  `SELECT a.order_id, a.created_at, a.term_hours, a.grace_hours FROM ord_credit_approval a JOIN orders o ON o.id = a.order_id
   WHERE a.order_id = ?1 AND a.awaiting_tickets = 1 AND ${DANG_CHO_HAN}`,
);
export const donChoHanVe = (db: D1Database, orderId: string): Promise<DonChoHanRow | null> => db.prepare(ORDER_WAITING_ONE).bind(orderId).first<DonChoHanRow>();
/** Lượt Cron bắt bù (Đ2 mục 4): mọi đơn đang chờ hạn, cũ trước; trần 200 đơn mỗi lượt (lượt sau quét tiếp). */
const ORDER_WAITING_ALL = defineSql(
  "orders",
  "order_credit_waiting_all",
  `SELECT a.order_id, a.created_at, a.term_hours, a.grace_hours FROM ord_credit_approval a JOIN orders o ON o.id = a.order_id
   WHERE a.awaiting_tickets = 1 AND ${DANG_CHO_HAN} ORDER BY a.created_at, a.order_id LIMIT 200`,
);
export const donDangChoHanVe = async (db: D1Database): Promise<DonChoHanRow[]> => (await db.prepare(ORDER_WAITING_ALL).all<DonChoHanRow>()).results;
/**
 * Câu chụp hạn (Đ2 mục 3, 5): chỉ đơn ĐANG chờ hạn ⇒ chạy lại vô hại, chụp đúng một lần. KHÔNG đổi `updated_at` (người đang mở màn sửa đơn không bị báo «vừa bị đổi»).
 * Hai mốc do nơi gọi tính từ số giờ của dòng duyệt; trigger `orders_credit_due_on_tickets` (0240) canh lại cách tính.
 */
const ORDER_DUE_ON_TICKETS = defineSql(
  "orders",
  "order_credit_due_on_tickets",
  `UPDATE orders AS o SET credit_due_at = ?2, credit_grace_until = ?3, credit_due_date = ?4
   WHERE o.id = ?1 AND ${DANG_CHO_HAN} AND EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = ?1 AND a.awaiting_tickets = 1)`,
);
export const cauChupHanKhiDuVe = (db: D1Database, v: { orderId: string; hanTra: string; hetAnHan: string; ngayHan: string }): D1PreparedStatement =>
  db.prepare(ORDER_DUE_ON_TICKETS).bind(v.orderId, v.hanTra, v.hetAnHan, v.ngayHan);
const ORDER_APPROVAL_SWITCH = defineSql(
  "orders",
  "order_credit_approval_switch",
  `UPDATE orders SET payment_term = 'CREDIT', credit_due_at = ?2, credit_grace_until = ?3, credit_due_date = ?4, updated_at = ?5
   WHERE id = ?1 AND status = 'confirmed' AND payment_term = 'PREPAID' AND delivered_at IS NULL AND updated_at = ?6
     AND EXISTS (SELECT 1 FROM ord_credit_approval a WHERE a.order_id = ?1)`,
);
/**
 * Hai câu ĐỨNG ĐẦU lô duyệt, theo đúng thứ tự: [0] chèn dòng duyệt (lưới 0239 đòi dòng duyệt có trước câu đổi), [1] đổi đơn sang Trả sau và chụp hai mốc hạn tính từ lúc duyệt.
 * Câu [1] đổi 0 dòng ⇒ đơn vừa bị người khác đổi (mốc lệch) hoặc không còn đủ điều kiện ⇒ route trả 409; khi đó câu [0] cũng không chèn gì. Cột loại `credit_basis` để trống
 * (ADR-0273 Đ1 mục 6: đơn theo duyệt nhận ra bằng dòng duyệt).
 * ADR-0278 Đ2 mục 2: `choVe` = duyệt lúc còn chờ vé ⇒ dòng duyệt mang cờ và ba cột hạn để TRỐNG (`hanTra`, `hetAnHan`, `ngayHan` = null); lưới 0240 chỉ cho trống khi có cờ.
 */
export const cauDuyetTraSau = (db: D1Database, v: {
  orderId: string; lyDo: string; no: number; tranDon: number; tranDoiTac: number; gioTra: number; gioAnHan: number; tuDuyet: boolean; at: string; by: string; mocCu: string;
  hanTra: string | null; hetAnHan: string | null; ngayHan: string | null; choVe: boolean;
}): [D1PreparedStatement, D1PreparedStatement] => [
  db.prepare(ORDER_APPROVAL_INSERT).bind(v.orderId, v.lyDo, v.no, v.tranDon, v.tranDoiTac, v.gioTra, v.gioAnHan, v.tuDuyet ? 1 : 0, v.at, v.by, v.mocCu, v.choVe ? 1 : 0),
  db.prepare(ORDER_APPROVAL_SWITCH).bind(v.orderId, v.hanTra, v.hetAnHan, v.ngayHan, v.at, v.mocCu),
];

// ---- Phí đưa đón trên đơn (Đợt C, Task 3; ADR-0147, ADR-0203; migration 0169) ---------------------------------------------------------------------
// Dòng phí là dòng `order_item` loại `TRANSFER_FEE`: không dịch vụ, không danh mục; trỏ chặng; mang bản chụp mức (kiểu, số người chiều về; từ ADR-0214 nguồn CHON + kiểu chọn, trước đó mã mức, vùng, cấp).
// Chỉ ĐƠN NHÁP mới ghi / xoá dòng phí: điều kiện `status = 'draft'` nằm TRONG mọi câu (đơn đã xác nhận ⇒ câu không khớp dòng nào, không chạm trigger 0081).
// Câu tính lại tạm tính / tổng của đơn nháp sau khi đổi dòng phí ở lô sửa chặng nằm ở repository.ts (`cauTienNhapSauPhi` — ba cột cọc cũ chỉ được ghi ở đó, NT-R9).
// Không câu nào ở đây đọc `audit_log`: lính gác «lô này thắng» dùng hai cách không cần ngoại lệ DOC_AUDIT_LOG_WONGUARD —
//   (a) câu ĐỨNG TRƯỚC câu khoá lạc quan của lô (`*_truoc`): điều kiện = đúng mốc đã đọc (lô D1 chạy tuần tự, nguyên tử: lô nào chạy trước đổi mốc, lô sau 0 dòng);
//   (b) câu ĐỨNG SAU (`fee_item_insert`): có mặt một dòng id MỚI SINH của chính lô (dòng tiền dịch vụ vừa chèn, hoặc chặng vừa chèn) — dòng đó chỉ tồn tại khi lô thắng.

/** Nội dung một dòng phí (chưa có id dòng, id đơn, thứ tự) — `dongPhiThanhItem` (phi-don-don.ts) dựng từ mức văn phòng chọn (ADR-0214, nguồn CHON). */
export interface OrderItemRowPhiDon {
  legId: string;
  /** Nguồn mức (0173): 'CHON' = văn phòng chọn (ADR-0214); 'BANG_PHI' / null = bảng phí của Đợt C (dòng cũ). */
  feeSource: "BANG_PHI" | "CHON" | null;
  /** Kiểu chọn (0173, chỉ nguồn CHON): 'DANH_SACH' (đơn giá thuộc danh sách) hoặc 'SO_KHAC' (1–5.000.000 đ). */
  feeChoice: "DANH_SACH" | "SO_KHAC" | null;
  /** Mã mức của bảng phí; null với nguồn CHON (trigger 0173 bắt buộc). */
  feeRuleId: string | null;
  feeKind: "PER_PAX" | "PER_TRIP";
  /** Khu vực của bảng phí; null với nguồn CHON. */
  feeZoneCode: string | null;
  /** null = mức không có cấp (luôn null với nguồn CHON). */
  feeTierCode: string | null;
  /** Số người chiều về (`pax_override`) lúc tính; null = theo số khách của dịch vụ. */
  feeReturnPax: number | null;
  description: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  /** Nguồn tính của máy (0179, ADR-0218): null = dòng cũ (BANG_PHI / CHON). Dòng nguồn mới để feeSource / feeChoice / feeRuleId / feeZoneCode trống. */
  feeCalcSource: "DOI_TAY" | "CHUONG_TRINH" | "GIA_GOC" | null;
  /** Giá gốc Sheet đã dùng (GIA_GOC). */
  feeBasePrice: number | null;
  /** Mức giảm theo cấp đã dùng (GIA_GOC đi chung; xe riêng 0). */
  feeTierDiscount: number | null;
  feeProgramId: string | null;
  feeProgramName: string | null;
  /** Lý do và người đổi số (DOI_TAY). Lý do là chữ văn phòng gõ — qua `maskLongDigits` trước khi vào nhật ký, không vào DTO của Đối tác. */
  feeOverrideReason: string | null;
  feeOverrideBy: string | null;
}
export type DongPhiGhi = OrderItemRowPhiDon & { id: string; orderId: string; sortOrder: number };
const FEE_COLS = "id, order_id, line_kind, transfer_leg_id, fee_rule_id, fee_kind, fee_zone_code, fee_tier_code, fee_return_pax, description, detail, quantity, unit_price, line_total, sort_order, fee_source, fee_choice, fee_calc_source, fee_base_price, fee_tier_discount, fee_program_id, fee_program_name, fee_override_reason, fee_override_by";
const FEE_VALUES = "?1, ?2, 'TRANSFER_FEE', ?3, ?4, ?5, ?6, ?7, ?8, ?9, NULL, ?10, ?11, ?12, ?13, ?14, ?15, ?16, ?17, ?18, ?19, ?20, ?21, ?22";
const feeBinds = (d: DongPhiGhi) =>
  [d.id, d.orderId, d.legId, d.feeRuleId, d.feeKind, d.feeZoneCode, d.feeTierCode, d.feeReturnPax, d.description, d.quantity, d.unitPrice, d.lineTotal, d.sortOrder, d.feeSource, d.feeChoice,
    d.feeCalcSource, d.feeBasePrice, d.feeTierDiscount, d.feeProgramId, d.feeProgramName, d.feeOverrideReason, d.feeOverrideBy];

/** (b) Chèn dòng phí SAU chặng của lô (khoá ngoại tới chặng): đơn còn nháp VÀ dòng id mới sinh ?16 của chính lô có mặt (dòng tiền dịch vụ hoặc chặng của đơn). */
const FEE_ITEM_INSERT = defineSql(
  "orders",
  "fee_item_insert",
  `INSERT INTO order_item (${FEE_COLS}) SELECT ${FEE_VALUES}
   WHERE EXISTS (SELECT 1 FROM orders WHERE id = ?2 AND status = 'draft')
     AND (EXISTS (SELECT 1 FROM order_item WHERE id = ?23 AND order_id = ?2) OR EXISTS (SELECT 1 FROM ord_transfer_leg WHERE id = ?23 AND order_id = ?2))`,
);
export const feeItemInsert = (db: D1Database, d: DongPhiGhi, idMoiCuaLo: string): D1PreparedStatement => db.prepare(FEE_ITEM_INSERT).bind(...feeBinds(d), idMoiCuaLo);

/**
 * (a) Lính gác của câu ĐỨNG TRƯỚC = ĐÚNG điều kiện của câu khoá lạc quan đi ngay sau trong lô (không câu nào ở giữa đổi đơn / chặng), nên câu này ghi ⇔ câu khoá lạc
 * quan thắng ⇔ câu tính lại tiền (gác `wonGuard`, ở repository.ts) chạy — tạm tính luôn khớp Σ dòng. Đơn còn nháp; `PUT /trip`: đúng mốc ĐƠN đã đọc (?moc, câu khoá
 * là `UPDATE orders … updated_at = ?`); `PUT /legs/:id` nhánh nháp: chặng còn mở, đúng mốc CHẶNG đã đọc (?mocChang, câu khoá là `leg_pax_override_checked`), ?moc trống.
 */
const GAC_TRUOC = (o: string, moc: string, chang: string, mocChang: string) =>
  `EXISTS (SELECT 1 FROM orders WHERE id = ${o} AND status = 'draft' AND (${moc} IS NULL OR updated_at = ${moc}))
   AND (${chang} IS NULL OR EXISTS (SELECT 1 FROM ord_transfer_leg WHERE id = ${chang} AND order_id = ${o} AND closed_at IS NULL AND updated_at = ${mocChang}))`;
export interface GacTruoc { orderId: string; mocDon: string | null; legId: string | null; mocChang: string | null }

const FEE_ITEMS_DELETE_TRUOC = defineSql(
  "orders",
  "fee_items_delete_truoc",
  `DELETE FROM order_item WHERE order_id = ?1 AND line_kind = 'TRANSFER_FEE' AND ${GAC_TRUOC("?1", "?2", "?3", "?4")}`,
);
export const feeItemsDeleteTruoc = (db: D1Database, g: GacTruoc): D1PreparedStatement => db.prepare(FEE_ITEMS_DELETE_TRUOC).bind(g.orderId, g.mocDon, g.legId, g.mocChang);

const FEE_ITEM_INSERT_TRUOC = defineSql(
  "orders",
  "fee_item_insert_truoc",
  `INSERT INTO order_item (${FEE_COLS}) SELECT ${FEE_VALUES} WHERE ${GAC_TRUOC("?2", "?23", "?24", "?25")}`,
);
export const feeItemInsertTruoc = (db: D1Database, d: DongPhiGhi, g: GacTruoc): D1PreparedStatement =>
  db.prepare(FEE_ITEM_INSERT_TRUOC).bind(...feeBinds(d), g.mocDon, g.legId, g.mocChang);

/** Dòng phí đã lưu của một đơn (cho `OrderDto.phiDuaDon`) — kèm chiều + dịch vụ của chặng và tên khu vực (view công bố của locations). */
const FEE_ROWS_BY_ORDER = defineSql(
  "orders",
  "fee_rows_by_order",
  `SELECT i.id, i.transfer_leg_id, l.order_service_id, l.direction, i.fee_kind, i.fee_zone_code, z.name AS zone_name, i.fee_tier_code, i.fee_return_pax,
     i.description, i.quantity, i.unit_price, i.line_total, i.fee_choice,
     i.fee_calc_source, i.fee_base_price, i.fee_tier_discount, i.fee_program_id, i.fee_program_name, i.fee_override_reason, i.fee_override_by
   FROM order_item i JOIN ord_transfer_leg l ON l.id = i.transfer_leg_id LEFT JOIN v_loc_zone_label z ON z.code = i.fee_zone_code
   WHERE i.order_id = ?1 AND i.line_kind = 'TRANSFER_FEE' ORDER BY i.sort_order`,
);
export interface FeeRow {
  id: string; transfer_leg_id: string; order_service_id: string; direction: "OUT" | "RETURN"; fee_kind: "PER_PAX" | "PER_TRIP"; fee_zone_code: string | null; zone_name: string | null;
  fee_tier_code: string | null; fee_return_pax: number | null; description: string; quantity: number; unit_price: number; line_total: number;
  /** Kiểu chọn của dòng do văn phòng chọn (ADR-0214); null = dòng bảng phí cũ (trigger 0173: chỉ nguồn CHON mang kiểu chọn). */
  fee_choice: "DANH_SACH" | "SO_KHAC" | null;
  /** Nguồn tính của máy (0179); null = dòng cũ. */
  fee_calc_source: "DOI_TAY" | "CHUONG_TRINH" | "GIA_GOC" | null;
  fee_base_price: number | null; fee_tier_discount: number | null; fee_program_id: string | null; fee_program_name: string | null;
  fee_override_reason: string | null; fee_override_by: string | null;
}
export const feeRowsStatement = (db: D1Database, orderId: string): D1PreparedStatement => db.prepare(FEE_ROWS_BY_ORDER).bind(orderId);

/**
 * Dòng phí đã lưu của NHIỀU đơn, đủ để tính tiền hiệu lực (Đợt C, Task 5): dịch vụ của chặng, kiểu mức, số người chiều về ĐÃ CHỤP, số lượng, đơn giá, thành tiền. KHÔNG lọc chặng đã
 * đóng (phí đã chụp theo dòng, không theo chặng — chặng đóng sau xác nhận vẫn giữ dòng phí). Dùng cho phải thu / danh sách / Trang chủ (`getPhiChoHieuLuc`) và công nợ đại lý.
 */
const FEE_MONEY_MANY = defineSql(
  "orders",
  "fee_money_many",
  `SELECT i.order_id, l.order_service_id, i.fee_kind, i.fee_return_pax, i.description, i.quantity, i.unit_price, i.line_total
   FROM order_item i JOIN ord_transfer_leg l ON l.id = i.transfer_leg_id
   WHERE i.order_id IN (SELECT value FROM json_each(?1)) AND i.line_kind = 'TRANSFER_FEE' ORDER BY i.order_id, i.sort_order`,
);
/** `description` = tên dòng «Phí đưa đón — chiều đi/về, <khu vực>» đã lưu — phiếu công nợ in mỗi chặng một dòng với đúng tên này (ADR-0203 ĐB3, cùng tên với biên nhận). */
export interface FeeMoneyRow { order_id: string; order_service_id: string; fee_kind: "PER_PAX" | "PER_TRIP"; fee_return_pax: number | null; description: string; quantity: number; unit_price: number; line_total: number }
export async function dongPhiTienNhieuDon(db: D1Database, orderIds: readonly string[]): Promise<FeeMoneyRow[]> {
  if (orderIds.length === 0) return [];
  return (await db.prepare(FEE_MONEY_MANY).bind(JSON.stringify([...new Set(orderIds)])).all<FeeMoneyRow>()).results;
}

/**
 * CÂU CHỐT của lô xác nhận có câu phí (Đợt C, Task 4; migration 0169 mục 5): chèn vào bảng đổ `ord_xac_nhan_phi_gac` — đơn đã 'confirmed' ⇒ trigger bỏ qua (không lưu dòng);
 * chưa ⇒ trigger ném `transfer_fee_confirm_lost` ⇒ CẢ lô lui, kể cả câu xoá / chèn dòng phí và câu tiền đứng TRƯỚC câu xác nhận. Phải đứng SAU chuỗi `changes() > 0` của
 * nhật ký `confirmed` và bản chụp (câu bị bỏ qua để lại `changes() = 0`) — `soanXacNhan` đặt nó CUỐI phần soạn.
 */
const ORDER_FEE_CONFIRM_LOCK = defineSql("orders", "order_fee_confirm_lock", `INSERT INTO ord_xac_nhan_phi_gac (order_id) VALUES (?1)`);
export const chotLoPhiDon = (db: D1Database, orderId: string): D1PreparedStatement => db.prepare(ORDER_FEE_CONFIRM_LOCK).bind(orderId);

// ---- ADR-0213 Đ8.4 (mốc B2 Task 16): nháp của thành viên «chờ người quản lý» — bảng chỉ thêm `ord_member_submit` (không thuộc XOA_CUNG_NHAP). Mọi câu ghi đứng SAU câu đẩy mốc đơn
// (`orderTouchDraft`) hoặc sau câu quyết của lô xác nhận, gác bằng điều kiện của chính orders (không đọc audit_log — không nới DOC_AUDIT_LOG_WONGUARD).
const TV_CHO_MO = defineSql("orders", "member_submit_open", "SELECT id, member_staff_id, org_party_id FROM ord_member_submit WHERE order_id = ?1 AND status = 'MO'");
export async function tvChoMo(db: D1Database, orderId: string): Promise<{ id: string; memberStaffId: string; orgPartyId: string } | null> {
  const r = await db.prepare(TV_CHO_MO).bind(orderId).first<{ id: string; member_staff_id: string; org_party_id: string }>();
  return r ? { id: r.id, memberStaffId: r.member_staff_id, orgPartyId: r.org_party_id } : null;
}
/** Thành viên «Gửi người quản lý xác nhận»: mở dòng CHỈ khi câu đẩy mốc đơn đứng ngay trước đã thắng (`changes() > 0`). Đã có dòng mở ⇒ UNIQUE chặn, cả lô rơi. ?1 id, ?2 đơn, ?3 thành viên, ?4 tổ chức, ?5 lúc */
const TV_MO = defineSql(
  "orders",
  "member_submit_open_guarded",
  `INSERT INTO ord_member_submit (id, order_id, member_staff_id, org_party_id, status, opened_at, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, 'MO', ?5, ?5, ?3, ?5, ?3 WHERE changes() > 0`,
);
export const tvMoStatement = (db: D1Database, v: { id: string; orderId: string; memberStaffId: string; orgPartyId: string; at: string }): D1PreparedStatement =>
  db.prepare(TV_MO).bind(v.id, v.orderId, v.memberStaffId, v.orgPartyId, v.at);
/** Đóng dòng đang mở (rút lại / trả lại) CHỈ khi câu đẩy mốc đơn đứng ngay trước đã thắng. ?1 đơn, ?2 trạng thái đích, ?3 lý do, ?4 lúc, ?5 người đóng */
const TV_DONG = defineSql(
  "orders",
  "member_submit_close_guarded",
  `UPDATE ord_member_submit SET status = ?2, reason_code = ?3, closed_at = ?4, closed_by = ?5, updated_at = ?4, updated_by = ?5
   WHERE order_id = ?1 AND status = 'MO' AND changes() > 0`,
);
export const tvDongStatement = (db: D1Database, v: { orderId: string; trangThai: "TRA_LAI" | "DA_RUT"; lyDo: string | null; at: string; by: string }): D1PreparedStatement =>
  db.prepare(TV_DONG).bind(v.orderId, v.trangThai, v.lyDo, v.at, v.by);
/**
 * Người quản lý GỬI LÊN Tour Đảo nháp của thành viên (Đ8.5). Gác bằng dấu của CHÍNH lô (vòng sửa 1, I-3 — không gác bằng «đơn đã xác nhận», vì lô thua cuộc đua cũng thấy điều đó):
 * - nhánh A (`tvGuiLenTheoYeuCau`): yêu cầu xác nhận của chính lô (?3 = mã yêu cầu sinh cho lô này) đã mở; nối CUỐI lô.
 * - nhánh B (`tvGuiLenTheoChuoi`): chuỗi `changes() > 0` nối từ câu xác nhận → nhật ký `confirmed` → bản chụp → nhật ký `order_terms_captured` (đặt ngay sau câu cuối của chuỗi đó).
 * (1) chế độ «Chỉ soạn» chưa có dòng mở ⇒ mở một dòng; (2) đóng dòng mở ⇒ DA_GUI_LEN. Nhật ký `order_member_forwarded` ngay sau với `changes() > 0`. Không đọc audit_log.
 * ?1 đơn, ?2 lúc, ?3 mã yêu cầu (chỉ nhánh A), ?4 người gửi, ?5 id dòng mới, ?6 thành viên, ?7 tổ chức
 */
const TV_YC = "EXISTS (SELECT 1 FROM ord_confirm_request y WHERE y.id = ?3 AND y.order_id = ?1)";
const TV_MO_KHI_GUI_YC = defineSql(
  "orders",
  "member_submit_open_on_forward",
  `INSERT INTO ord_member_submit (id, order_id, member_staff_id, org_party_id, status, opened_at, created_at, created_by, updated_at, updated_by)
   SELECT ?5, ?1, ?6, ?7, 'MO', ?2, ?2, ?4, ?2, ?4
   WHERE ${TV_YC} AND NOT EXISTS (SELECT 1 FROM ord_member_submit s WHERE s.order_id = ?1 AND s.status = 'MO')`,
);
const TV_GUI_LEN_YC = defineSql(
  "orders",
  "member_submit_forward",
  `UPDATE ord_member_submit SET status = 'DA_GUI_LEN', closed_at = ?2, closed_by = ?4, updated_at = ?2, updated_by = ?4
   WHERE order_id = ?1 AND status = 'MO' AND ${TV_YC}`,
);
export const tvGuiLenTheoYeuCau = (db: D1Database, v: { orderId: string; at: string; yeuCauId: string; by: string; memberStaffId: string; orgPartyId: string }): D1PreparedStatement[] => [
  db.prepare(TV_MO_KHI_GUI_YC).bind(v.orderId, v.at, v.yeuCauId, v.by, crypto.randomUUID(), v.memberStaffId, v.orgPartyId),
  db.prepare(TV_GUI_LEN_YC).bind(v.orderId, v.at, v.yeuCauId, v.by),
];
const TV_MO_KHI_GUI_CHUOI = defineSql(
  "orders",
  "member_submit_open_on_forward_chain",
  `INSERT INTO ord_member_submit (id, order_id, member_staff_id, org_party_id, status, opened_at, created_at, created_by, updated_at, updated_by)
   SELECT ?4, ?1, ?5, ?6, 'MO', ?2, ?2, ?3, ?2, ?3 WHERE changes() > 0`,
);
const TV_GUI_LEN_CHUOI = defineSql(
  "orders",
  "member_submit_forward_chain",
  `UPDATE ord_member_submit SET status = 'DA_GUI_LEN', closed_at = ?2, closed_by = ?3, updated_at = ?2, updated_by = ?3 WHERE order_id = ?1 AND status = 'MO' AND changes() > 0`,
);
/** `coDongMo` = lúc đọc đơn đã có dòng chờ mở («Soạn và gửi»); không ⇒ chèn rồi đóng (dòng chèn trong lô làm câu đóng khớp một dòng — chuỗi không đứt). */
export const tvGuiLenTheoChuoi = (db: D1Database, v: { orderId: string; at: string; by: string; memberStaffId: string; orgPartyId: string; coDongMo: boolean }): D1PreparedStatement[] => [
  ...(v.coDongMo ? [] : [db.prepare(TV_MO_KHI_GUI_CHUOI).bind(v.orderId, v.at, v.by, crypto.randomUUID(), v.memberStaffId, v.orgPartyId)]),
  db.prepare(TV_GUI_LEN_CHUOI).bind(v.orderId, v.at, v.by),
];

// ---- ADR-0213 Đ8 (mốc B2, Task 18 phần 1a): «Nháp chờ» trên màn tổ chức của người quản lý — CHỈ ỨNG VIÊN: nháp tư cách THÀNH VIÊN lúc lập (R10) có bên đặt là chính tổ chức ?1,
// không do người gọi ?2 lập. Câu KHÔNG quyết «ai thấy nháp nào» (chế độ, dòng chờ mở): nơi gọi lọc từng dòng bằng `quanLyThayNhapThanhVien` (src/shared/xem-don-nhap.ts — một nơi).
// Tên người lập qua view công bố `v_stf_staff_label`; ngày đi = dịch vụ đầu tiên theo `sort_order` (cùng quy ước `OrderSummaryTripDto`). Không tên / số điện thoại khách.
const NHAP_THANH_VIEN_CUA_TO_CHUC = defineSql(
  "orders",
  "member_drafts_of_org",
  `SELECT o.id, o.order_code, o.created_at, sl.label AS nguoi_lap,
          (SELECT s.depart_date FROM order_service s WHERE s.order_id = o.id ORDER BY s.sort_order LIMIT 1) AS ngay_di,
          EXISTS (SELECT 1 FROM ord_member_submit m WHERE m.order_id = o.id AND m.status = 'MO') AS cho_quan_ly,
          EXISTS (SELECT 1 FROM ord_confirm_request r WHERE r.order_id = o.id AND r.decided_at IS NULL) AS cho_van_phong
   FROM orders o JOIN v_stf_staff_label sl ON sl.id = o.staff_id
   WHERE o.status = 'draft' AND o.acting_link_kind = 'MEMBER' AND o.acting_party_id = ?1 AND o.booker_party_id = ?1 AND o.staff_id <> ?2 AND ${DIEU_KIEN_DON_CON_SONG("o")}
   ORDER BY o.created_at DESC`,
);
export interface NhapThanhVienRow { id: string; order_code: string; created_at: string; nguoi_lap: string; ngay_di: string | null; cho_quan_ly: number; cho_van_phong: number }
export async function nhapThanhVienCuaToChuc(db: D1Database, orgPartyId: string, nguoiGoi: string): Promise<NhapThanhVienRow[]> {
  return (await db.prepare(NHAP_THANH_VIEN_CUA_TO_CHUC).bind(orgPartyId, nguoiGoi).all<NhapThanhVienRow>()).results;
}

// ---- Bản vá L1 (24/12/2026): hồ sơ của NGƯỜI LẬP ở các đơn lập THAY MẶT một tổ chức (ADR-0213 Đ3 — tư cách MANAGER / MEMBER ghi lúc lập; trigger `orders_acting_immutable` không
// cho đổi sang giá trị khác, «Đổi khách» của văn phòng đưa tư cách về NULL và đơn thôi có dòng ở đây). billing (`phiaDoiTacNhieuDon`) dùng để KHÔNG coi tiền người đó cầm là tiền
// nhân viên Tour Đảo cầm hộ (ADR-0182 Đ1 mục 6; ADR-0170 Đ2 mục 2). Đọc dữ liệu bền của đơn: không đọc quyền hiện tại của tài khoản, không đọc ai ghi khoản thu — gỡ quyền Đối tác
// hay rời tổ chức về sau không đổi câu trả lời. Chỉ khoá (mã đơn, mã hồ sơ qua view công bố `v_stf_staff_label`); không dữ liệu khách; không tự kiểm quyền. ?1 = mảng JSON mã đơn.
const NGUOI_LAP_THAY_MAT = defineSql(
  "orders",
  "acting_creator_party_of_orders",
  `SELECT o.id AS order_id, sl.party_id AS party_id FROM orders o JOIN v_stf_staff_label sl ON sl.id = o.staff_id
   WHERE o.acting_link_kind IN ('MANAGER', 'MEMBER') AND sl.party_id IS NOT NULL AND o.id IN (SELECT value FROM json_each(?1))`,
);
/** Mã đơn → hồ sơ của người lập, CHỈ các đơn lập thay mặt tổ chức; đơn văn phòng, đơn cá nhân của đối tác không có khoá. */
export async function nguoiLapThayMat(db: D1Database, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  return new Map((await db.prepare(NGUOI_LAP_THAY_MAT).bind(JSON.stringify(ids)).all<{ order_id: string; party_id: string }>()).results.map((r) => [r.order_id, r.party_id]));
}

// ---- Kiểm toàn mốc B2 (I-B): mã lý do của lần «chờ người quản lý» GẦN NHẤT nếu lần đó là TRẢ LẠI (ADR-0213 Đ8.2 «trả lại kèm lý do») — cho khối `thanhVien` của NGƯỜI LẬP. ----
const TV_LY_DO_TRA_LAI_GAN_NHAT = defineSql(
  "orders",
  "member_submit_last_return_reason",
  `SELECT status, reason_code FROM ord_member_submit WHERE order_id = ?1 ORDER BY opened_at DESC, rowid DESC LIMIT 1`,
);
/** null = chưa từng gửi, hoặc lần gần nhất không phải trả lại (đang chờ, đã rút, đã gửi lên). */
export async function tvLyDoTraLaiGanNhat(db: D1Database, orderId: string): Promise<string | null> {
  const r = await db.prepare(TV_LY_DO_TRA_LAI_GAN_NHAT).bind(orderId).first<{ status: string; reason_code: string | null }>();
  return r && r.status === "TRA_LAI" ? r.reason_code : null;
}

// ---- ADR-0220 Đ5: đếm ĐƠN ĐÃ XÁC NHẬN có dịch vụ thuộc các mã ?1 với ngày khởi hành trong [?2, ?3] — chỉ con số, cho màn «Ngừng bán theo ngày» (qua gốc lắp ráp tiêm). ----
const CONFIRMED_COUNT_BY_CODE_DATE = defineSql(
  "orders",
  "confirmed_count_by_code_date",
  `SELECT COUNT(DISTINCT s.order_id) AS n FROM order_service s JOIN orders o ON o.id = s.order_id
   WHERE o.status = 'confirmed' AND s.catalog_code IN (SELECT value FROM json_each(?1)) AND s.depart_date >= ?2 AND s.depart_date <= ?3 AND ${DIEU_KIEN_DON_CON_SONG("o")}`,
);
export async function demDonXacNhanTheoMaVaNgay(db: D1Database, codes: readonly string[], tuNgay: string, denNgay: string): Promise<number> {
  if (codes.length === 0) return 0;
  return (await db.prepare(CONFIRMED_COUNT_BY_CODE_DATE).bind(JSON.stringify(codes), tuNgay, denNgay).first<{ n: number }>())?.n ?? 0;
}

// ---- Hai số của khách ở đơn ĐÃ XÁC NHẬN theo luật sổ mới (ADR-0284 Đ4 mục 2, 6): MỘT câu cho lệnh «Sửa tiền khách đã trả» --------------------------------------
// Khoá lạc quan theo `updated_at` form đã đọc (?3) VÀ theo lần sửa số khách gần nhất (?6): bảng điều chỉnh không đẩy mốc của đơn, mà trần tính theo phải thu hiện hành. Đơn luật cũ, nháp, đã
// huỷ, đã hoàn thành: không đổi dòng nào (lớp hai; lớp ba là trigger 0242). «Nhờ thu hộ» sau bước chốt do trigger `orders_delivered_lock` khoá.
const TIEN_KHACH_UPDATE = defineSql(
  "orders",
  "customer_amounts_update",
  `UPDATE orders SET declared_deposit = ?4, collect_on_behalf_amount = ?5, updated_at = ?1
   WHERE id = ?2 AND updated_at = ?3 AND status = 'confirmed' AND agent_ledger_basis IS 1 AND completed_at IS NULL
     AND COALESCE((SELECT MAX(a.seq) FROM order_money_adjustment a WHERE a.order_id = orders.id), 0) = ?6`,
);
export const tienKhachUpdate = (db: D1Database, i: { orderId: string; at: string; expectedUpdatedAt: string; k: number; x: number; seq: number }): D1PreparedStatement =>
  db.prepare(TIEN_KHACH_UPDATE).bind(i.at, i.orderId, i.expectedUpdatedAt, i.k, i.x, i.seq);

const DAU_SO_MOT_DON = defineSql("orders", "ledger_basis_of_order", `SELECT status, agent_ledger_basis AS dau FROM orders WHERE id = ?1`);
/** Đơn đã rời nháp có theo luật sổ mới không — chỉ để CHỌN CÂU BÁO (dispatch); không trả số nào của khách. Không thấy đơn ⇒ false. */
export async function laDonLuatSoMoi(db: D1Database, orderId: string): Promise<boolean> {
  const r = await db.prepare(DAU_SO_MOT_DON).bind(orderId).first<{ status: string; dau: number | null }>();
  return r !== null && coSoTuDau(r.status, r.dau) === true;
}
// ADR-0284 Đ6 (lát L4a): hai số của khách ở NHIỀU đơn theo luật sổ mới đã rời nháp, cho nơi ghép số cần thu (module receipt).
const HAI_SO_NHIEU_DON = defineSql(
  "orders",
  "customer_amounts_of_orders",
  `SELECT id, status, staff_id, booker_party_id, agent_ledger_basis AS dau, declared_deposit AS k, collect_on_behalf_amount AS x, discount AS giam_gia, delivered_at, completed_at
   FROM orders WHERE id IN (SELECT value FROM json_each(?1)) AND status <> 'draft'`,
);
export interface HaiSoCuaDon { nguoiLapId: string; benDatId: string | null; daHuy: boolean; k: number; x: number; /** Giảm giá đã lưu. */ giamGia: number; daChot: boolean; daXong: boolean }
/** Chỉ đơn mang dấu luật sổ mới; đơn luật cũ và nháp không có mặt. KHÔNG tự kiểm quyền, KHÔNG lọc đơn ở Thùng rác. */
export async function haiSoKhachNhieuDon(db: D1Database, orderIds: readonly string[]): Promise<Map<string, HaiSoCuaDon>> {
  if (orderIds.length === 0) return new Map();
  const { results } = await db.prepare(HAI_SO_NHIEU_DON).bind(JSON.stringify(orderIds))
    .all<{ id: string; status: string; staff_id: string; booker_party_id: string | null; dau: number | null; k: number; x: number; giam_gia: number; delivered_at: string | null; completed_at: string | null }>();
  return new Map(results.filter((r) => coSoTuDau(r.status, r.dau) === true).map((r) => [r.id, { nguoiLapId: r.staff_id, benDatId: r.booker_party_id, daHuy: r.status === "cancelled", k: r.k, x: r.x, giamGia: r.giam_gia, daChot: r.delivered_at !== null, daXong: r.completed_at !== null }]));
}

// ---- «Trả lúc check-in» (ADR-0230 Đ2; migration 0187 phần B): bảng CHỈ THÊM `ord_checkin_payment`, dòng hiệu lực = `valid_from_at` lớn nhất ----
// KHÔNG thuộc ngoại lệ xoá–chèn của đơn nháp (XOA_CUNG_NHAP): đổi ý khi còn nháp = chèn dòng mới; lưu y nguyên không chèn gì. Trigger chặn chèn khi đơn đã rời nháp.
const CHECKIN_INSERT = defineSql(
  "orders",
  "checkin_payment_insert",
  `INSERT INTO ord_checkin_payment (id, order_id, enabled, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, 1, ?3, ?3, ?4, ?3, ?4)`,
);
/** Lập đơn: chỉ gọi khi người lập CHỌN (không chọn ⇒ không dòng nào). Đứng SAU câu chèn đơn (khoá ngoại + trigger đọc trạng thái nháp). */
export const checkinInsert = (db: D1Database, orderId: string, at: string, by: string): D1PreparedStatement => db.prepare(CHECKIN_INSERT).bind(crypto.randomUUID(), orderId, at, by);
/**
 * Lưu nháp: chèn dòng MỚI chỉ khi giá trị gửi lên khác dòng hiệu lực (không dòng = không chọn) VÀ đơn còn nháp với ĐÚNG mốc `updated_at` form đã đọc (?6) — CÙNG điều kiện câu UPDATE
 * đơn của lô (khoá lạc quan). Câu đứng TRƯỚC câu UPDATE trong cùng `db.batch` (một giao dịch, tuần tự): điều kiện đúng ở câu này thì câu UPDATE ngay sau cũng thắng, và ngược lại
 * — không cần đọc `audit_log` (không nới nợ DOC_AUDIT_LOG_WONGUARD). Vì đứng trước câu UPDATE, hình thức trên đơn lúc chèn là hình thức CŨ: luật «chỉ Thanh toán ngay» do máy chủ
 * kiểm trước lô và trigger `orders_checkin_payment_prepaid` chặn ở câu xác nhận. `at` = `updated_at` mới của đơn (luôn tăng — `nextStamp`).
 */
const CHECKIN_INSERT_IF_DRAFT = defineSql(
  "orders",
  "checkin_payment_insert_if_draft",
  `INSERT INTO ord_checkin_payment (id, order_id, enabled, valid_from_at, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?4, ?5, ?4, ?5
   WHERE EXISTS (SELECT 1 FROM orders WHERE id = ?2 AND status = 'draft' AND updated_at = ?6)
     AND COALESCE((SELECT c.enabled FROM ord_checkin_payment c WHERE c.order_id = ?2 ORDER BY c.valid_from_at DESC LIMIT 1), 0) <> ?3`,
);
export const checkinInsertIfDraft = (db: D1Database, orderId: string, chon: boolean, at: string, by: string, expectedUpdatedAt: string): D1PreparedStatement =>
  db.prepare(CHECKIN_INSERT_IF_DRAFT).bind(crypto.randomUUID(), orderId, chon ? 1 : 0, at, by, expectedUpdatedAt);
/** Dòng hiệu lực của một đơn: 1 = «Trả lúc check-in», 0 / không dòng = không. Dùng trong lô đọc của `findOrder`. */
const CHECKIN_OF_ORDER = defineSql(
  "orders",
  "checkin_payment_of_order",
  `SELECT enabled FROM ord_checkin_payment WHERE order_id = ?1 ORDER BY valid_from_at DESC LIMIT 1`,
);
export const checkinOfOrderStatement = (db: D1Database, orderId: string): D1PreparedStatement => db.prepare(CHECKIN_OF_ORDER).bind(orderId);
export const laCheckinTuKetQua = (rows: readonly unknown[]): boolean => Number((rows[0] as { enabled?: number } | undefined)?.enabled ?? 0) === 1;
/** Lưu nháp: lựa chọn đang lưu + dấu «Khách của đối tác trả cho Công ty» chụp lúc lập (null = đơn văn phòng lập) — đủ cho cổng `traLucCheckinHopLe`. */
const CHECKIN_DRAFT_INFO = defineSql(
  "orders",
  "checkin_payment_draft_info",
  `SELECT o.company_collects_snapshot AS dau, (SELECT c.enabled FROM ord_checkin_payment c WHERE c.order_id = o.id ORDER BY c.valid_from_at DESC LIMIT 1) AS chon FROM orders o WHERE o.id = ?1`,
);
export async function checkinDangLuu(db: D1Database, orderId: string): Promise<{ daChon: boolean; congTyThuLucLap: 0 | 1 | null }> {
  const r = await db.prepare(CHECKIN_DRAFT_INFO).bind(orderId).first<{ dau: number | null; chon: number | null }>();
  return { daChon: r?.chon === 1, congTyThuLucLap: r?.dau === 0 ? 0 : r?.dau === 1 ? 1 : null };
}

/**
 * ADR-0257 Đ5.1, Đ5.3: bên đặt đang chờ Tour Đảo hậu kiểm — đọc view CÔNG BỐ `v_pty_post_review_pending` của parties (cạnh orders → parties có sẵn, cùng view trigger
 * `orders_cho_hau_kiem_*` đọc). Theo BÊN ĐẶT (`orders.booker_party_id`), không theo người bấm. Không bên đặt (khách lẻ) ⇒ không chờ. Nơi gọi chỉ hỏi khi đơn chọn «Trả lúc check-in»
 * (Trả sau đi qua cổng `kiemTraSau` của billing, đọc cùng view).
 */
const BEN_DAT_CHO_HAU_KIEM = defineSql("orders", "ben_dat_cho_hau_kiem", `SELECT 1 AS x FROM v_pty_post_review_pending WHERE party_id = ?1 LIMIT 1`);
export async function benDatChoHauKiem(db: D1Database, partyId: string | null): Promise<boolean> {
  return partyId !== null && (await db.prepare(BEN_DAT_CHO_HAU_KIEM).bind(partyId).first()) !== null;
}

// ---- Dấu «Trả lúc check-in» theo nhóm / dịch vụ (ADR-0237; migration 0194): bảng CHỈ THÊM `ord_checkin_service_rule`, dòng mở = `valid_to IS NULL`, mỗi đích MỘT dòng mở ----
// Khuôn `billing/tra-sau-dich-vu-repo.ts`: đổi = đóng dòng mở theo id + chèn chỉ khi câu đóng đổi 1 dòng (`changes()`); đặt lần đầu = chèn thẳng (hai tab va chỉ mục ⇒ 409).
export interface DauCheckinRow { id: string; target_kind: "GROUP" | "SERVICE"; target_code: string; allowed: number; valid_from: string }
const CK_DAU_MO = defineSql(
  "orders",
  "checkin_service_rule_open",
  `SELECT id, target_kind, target_code, allowed, valid_from FROM ord_checkin_service_rule WHERE valid_to IS NULL ORDER BY target_kind, target_code`,
);
export const dauCheckinDangMo = async (db: D1Database): Promise<DauCheckinRow[]> => (await db.prepare(CK_DAU_MO).all<DauCheckinRow>()).results;
const CK_DAU_MO_CUA = defineSql(
  "orders",
  "checkin_service_rule_open_of",
  `SELECT id, target_kind, target_code, allowed, valid_from FROM ord_checkin_service_rule WHERE target_kind = ?1 AND target_code = ?2 AND valid_to IS NULL`,
);
export const dauCheckinMoCua = async (db: D1Database, kind: "GROUP" | "SERVICE", code: string): Promise<DauCheckinRow | null> =>
  (await db.prepare(CK_DAU_MO_CUA).bind(kind, code).first<DauCheckinRow>()) ?? null;
const CK_DAU_DONG = defineSql(
  "orders",
  "checkin_service_rule_close",
  `UPDATE ord_checkin_service_rule SET valid_to = ?2, updated_at = ?2, updated_by = ?3 WHERE id = ?1 AND valid_to IS NULL`,
);
export const dongDauCheckinStatement = (db: D1Database, id: string, at: string, by: string): D1PreparedStatement => db.prepare(CK_DAU_DONG).bind(id, at, by);
const CK_DAU_THEM = defineSql(
  "orders",
  "checkin_service_rule_insert",
  `INSERT INTO ord_checkin_service_rule (id, target_kind, target_code, allowed, valid_from, valid_to, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, NULL, ?5, ?6, ?5, ?6)`,
);
const CK_DAU_THEM_SAU_DONG = defineSql(
  "orders",
  "checkin_service_rule_insert_after_close",
  `INSERT INTO ord_checkin_service_rule (id, target_kind, target_code, allowed, valid_from, valid_to, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?5, NULL, ?5, ?6, ?5, ?6 WHERE changes() > 0`,
);
export type DauCheckinMoi = { kind: "GROUP" | "SERVICE"; code: string; allowed: boolean; at: string; by: string };
export const themDauCheckinStatement = (db: D1Database, v: DauCheckinMoi, sauDong: boolean): D1PreparedStatement =>
  db.prepare(sauDong ? CK_DAU_THEM_SAU_DONG : CK_DAU_THEM).bind(crypto.randomUUID(), v.kind, v.code, v.allowed ? 1 : 0, v.at, v.by);
/** Nhóm hiện hành của mọi dịch vụ (view công bố của catalog — cùng view trigger `orders_checkin_service_allowed` đọc). */
const CK_NHOM = defineSql("orders", "checkin_service_groups", `SELECT catalog_code, group_code FROM v_ctl_service_group`);
export async function nhomHienHanhChoCheckin(db: D1Database): Promise<Map<string, string | null>> {
  const r = (await db.prepare(CK_NHOM).all<{ catalog_code: string; group_code: string | null }>()).results;
  return new Map(r.map((x) => [x.catalog_code, x.group_code]));
}

// ---- Điểm đến (ADR-0253 Đ2.4, Đ2.5 — phần ba bản 1, Task 3) -------------------------------------------------------------------------------------
/** Điểm đến của MỌI dịch vụ danh mục — nguồn DUY NHẤT là view công bố `v_ctl_service_destination` của catalog (không tự nối nhóm với điểm đến). */
const DD_DICH_VU = defineSql("orders", "destination_by_service", `SELECT catalog_code, destination_code FROM v_ctl_service_destination`);
export async function diemDenTheoDichVu(db: D1Database): Promise<Map<string, string>> {
  const r = (await db.prepare(DD_DICH_VU).all<{ catalog_code: string; destination_code: string }>()).results;
  return new Map(r.map((x) => [x.catalog_code, x.destination_code] as const));
}
/** Điểm đến ĐANG LƯU của một đơn (bản chụp lúc lập); đơn không có ⇒ null. */
const DD_CUA_DON = defineSql("orders", "destination_of_order", `SELECT destination_code FROM orders WHERE id = ?1`);
export async function diemDenCuaDon(db: D1Database, orderId: string): Promise<string | null> {
  return (await db.prepare(DD_CUA_DON).bind(orderId).first<{ destination_code: string }>())?.destination_code ?? null;
}
/**
 * ADR-0254 Đ3.2: «Dòng thương hiệu», «Khẩu hiệu» cho ảnh gửi khách mẫu đối tác của điểm đến ?1 (điểm đến CỦA ĐƠN) qua view công bố `v_loc_destination` — TỪNG Ô: trống
 * (hoặc mã lạ) ⇒ ô đó của điểm đến mặc định. Không có điểm đến mặc định (không thể — chỉ mục + trigger 0222) ⇒ chuỗi rỗng.
 */
const CHU_ANH_DIEM_DEN = defineSql(
  "orders",
  "destination_receipt_lines",
  `SELECT COALESCE(NULLIF(d.brand_line, ''), m.brand_line) AS thuong_hieu, COALESCE(NULLIF(d.tagline, ''), m.tagline) AS khau_hieu
   FROM v_loc_destination m LEFT JOIN v_loc_destination d ON d.code = ?1 WHERE m.is_default = 1`,
);
export async function chuAnhCuaDiemDen(db: D1Database, diemDen: string): Promise<{ thuongHieu: string; khauHieu: string }> {
  const r = await db.prepare(CHU_ANH_DIEM_DEN).bind(diemDen).first<{ thuong_hieu: string | null; khau_hieu: string | null }>();
  return { thuongHieu: r?.thuong_hieu ?? "", khauHieu: r?.khau_hieu ?? "" };
}
/** Tên hai điểm đến (trước, sau) qua view công bố `v_loc_destination` — nhật ký «updated» khi nháp đổi điểm đến ghi TÊN (ADR-0253, khuôn nhật ký nhóm / địa điểm). Mã lạ: vắng. */
const TEN_HAI_DD = defineSql("orders", "destination_names_pair", `SELECT code, name FROM v_loc_destination WHERE code IN (?1, ?2)`);
export async function tenHaiDiemDen(db: D1Database, truoc: string, sau: string): Promise<Map<string, string>> {
  const r = (await db.prepare(TEN_HAI_DD).bind(truoc, sau).all<{ code: string; name: string }>()).results;
  return new Map(r.map((x) => [x.code, x.name] as const));
}
/** Điểm đến của các đơn theo id (mảng JSON ở ?1) — lọc hàng chờ nhận, chặng lịch chung. Id lạ: không dòng. */
const DD_CUA_CAC_DON = defineSql("orders", "destination_of_orders", `SELECT id, destination_code FROM orders WHERE id IN (SELECT value FROM json_each(?1))`);
export async function diemDenCuaCacDon(db: D1Database, ids: readonly string[]): Promise<Map<string, string>> {
  if (ids.length === 0) return new Map();
  const r = (await db.prepare(DD_CUA_CAC_DON).bind(JSON.stringify(ids)).all<{ id: string; destination_code: string }>()).results;
  return new Map(r.map((x) => [x.id, x.destination_code] as const));
}
