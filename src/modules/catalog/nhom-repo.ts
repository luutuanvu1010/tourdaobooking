// TỆP SQL "NỬA NGHIÊM" của module catalog (ADR-0058 Đ6; hằng `NUA_NGHIEM` ở src/architecture.test.ts). `catalog` còn LEGACY (SQL cũ của repository.ts chưa
// đăng ký, hạn CATALOG_LEGACY_HAN), nhưng MỌI câu SQL MỚI — hai bảng `ctl_group`, `ctl_service_group` — nằm ở tệp này, đăng ký bằng `defineSql` (câu TĨNH,
// tham số ?N) và chịu bài EXPLAIN + bài `.prepare(<chuỗi thô>)`. Không `DELETE`, không `OR REPLACE`. KHÔNG viết câu `ctl_*` ở repository.ts.
// Import kèm đuôi .ts và KHÔNG import module khác lúc chạy (bài kiểm kiến trúc nạp tệp này thẳng bằng Node): câu nhật ký (`auditStatement`) do nơi gọi
// (index.ts) ghép vào lô — các hàm `*Statement`/`themNhom`/`suaNhom`/`ganNhomStatements` chỉ TRẢ câu chuẩn bị, không tự chạy.
// `catalog` chỉ được phụ thuộc `audit`: KHÔNG JOIN view của `staff` ở đây — lịch sử nhóm trả `created_by` (id), tên người do tầng trên ghép.
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, gacTuDem, type MaVuongXoa } from "../../shared/thung-rac-ho-so.ts";
import type { QuyTacDuaDon } from "../../shared/dua-don-dich-vu.ts";

// ---- Kiểu dòng ------------------------------------------------------------------------------------------------------------------------------

export interface NhomRow {
  code: string;
  name: string;
  sort_order: number;
  active: number;
  /** ADR-0118 Đ1 (0121): 1 = nhóm có đưa đón (mặc định), 0 = máy chủ từ chối ghi / xác nhận chặng đưa đón cho dịch vụ của nhóm. */
  transfer_enabled: number;
  /** ADR-0253 Đ2.1 (0222): mã điểm đến của nhóm (bắt buộc; trigger kiểm có trong v_loc_destination). */
  destination_code: string;
  /** ADR-0253 Đ2.7 (0214): 1 = nhóm thuê xe (luật X3 áp cho dịch vụ của nhóm). */
  is_vehicle_rental: number;
  created_at: string;
  updated_at: string;
}
export interface NhomKemDemRow extends NhomRow { service_count: number }
export interface GanHienHanhRow { service_code: string; group_code: string | null }
export interface GanMoiNhatRow { service_code: string; seq: number; group_code: string | null }
export interface TenNhomRow { service_code: string; group_name: string }
export interface LichSuNhomRow { seq: number; valid_from_at: string; created_by: string | null; group_code: string | null; group_name: string | null }

// ---- Câu SQL (đăng ký) ----------------------------------------------------------------------------------------------------------------------

/** Dòng gán MỚI NHẤT (seq lớn nhất) của mỗi dịch vụ = nhóm hiện hành. */
const LATEST = `s.seq = (SELECT MAX(m.seq) FROM ctl_service_group m WHERE m.service_code = s.service_code)`;
/**
 * ADR-0238 Phần 3 (Task 2; ruling 15; soát Task 2 quan trọng 1): HAI số của một nhóm, mỗi số một nghĩa —
 *   - số HIỂN THỊ (`service_count` của danh sách, `GROUP_COUNT_SERVICES_HIEN_THI` của phản hồi sửa nhóm): dịch vụ KHÔNG ở Thùng rác (`CON_SONG`);
 *   - số GÁC của luật tắt nhóm (`GROUP_COUNT_SERVICES_GAC`, điều kiện trong `GROUP_UPDATE`): MỌI dịch vụ hiện hành, kể cả đã xoá — ruling 15 giữ chặn (cho tắt thì dịch vụ khôi phục về nhóm
 *     đã tắt: cờ đưa đón, giá mùa vụ theo nhóm đọc nhóm đó), câu 409 nêu riêng số đã xoá.
 */
const CON_SONG = `s.service_code NOT IN (SELECT t.catalog_code FROM v_ctl_service_trash t)`;

const GROUP_COT_DANH_SACH = `SELECT g.code, g.name, g.sort_order, g.active, g.transfer_enabled, g.destination_code, g.is_vehicle_rental, g.created_at, g.updated_at,
     (SELECT COUNT(*) FROM ctl_service_group s WHERE s.group_code = g.code AND ${LATEST} AND ${CON_SONG}) AS service_count
   FROM ctl_group g`;
// ADR-0267 bản một (Đ4): danh sách và MỌI ô chọn nhóm bỏ nhóm đã xoá (có dòng mở ở `v_ctl_group_trash`); nơi đổi mã ra TÊN cho dữ liệu cũ dùng câu «kể cả đã xoá».
const GROUP_LIST_ALL = defineSql(
  "catalog",
  "group_list_all",
  `${GROUP_COT_DANH_SACH} WHERE NOT EXISTS (SELECT 1 FROM v_ctl_group_trash t WHERE t.group_code = g.code) ORDER BY g.sort_order, g.name`,
);
const GROUP_LIST_KE_CA_DA_XOA = defineSql("catalog", "group_list_ke_ca_da_xoa", `${GROUP_COT_DANH_SACH} ORDER BY g.sort_order, g.name`);
const GROUP_CURRENT_BY_SERVICE = defineSql("catalog", "group_current_by_service", `SELECT s.service_code, s.group_code FROM ctl_service_group s WHERE ${LATEST}`);
const GROUP_GET = defineSql("catalog", "group_get", `SELECT code, name, sort_order, active, transfer_enabled, destination_code, is_vehicle_rental, created_at, updated_at FROM ctl_group WHERE code = ?1`);
const GROUP_COUNT_SERVICES_HIEN_THI = defineSql("catalog", "group_count_services_hien_thi", `SELECT COUNT(*) AS n FROM ctl_service_group s WHERE s.group_code = ?1 AND ${LATEST} AND ${CON_SONG}`);
const GROUP_COUNT_SERVICES_GAC = defineSql("catalog", "group_count_services_gac",
  `SELECT COUNT(*) AS n, COUNT(*) - SUM(${CON_SONG}) AS da_xoa FROM ctl_service_group s WHERE s.group_code = ?1 AND ${LATEST}`);
const GROUP_INSERT = defineSql(
  "catalog",
  "group_insert",
  // ADR-0253 Đ2.1: ?6 = mã điểm đến (NULL ⇒ điểm đến mặc định, tìm bằng cờ qua view công bố của locations); ?7 = dấu «nhóm thuê xe» (0/1).
  `INSERT INTO ctl_group (code, name, sort_order, active, destination_code, is_vehicle_rental, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, 1, COALESCE(?6, (SELECT d.code FROM v_loc_destination d WHERE d.is_default = 1)), ?7, ?4, ?5, ?4, ?5)`,
);
// Khoá lạc quan: chỉ ghi khi `updated_at` còn đúng như lúc người dùng đọc (?7) — `changes = 0` là có người khác vừa sửa (hoặc mã không có).
// Bất biến ADR-0058 "tắt nhóm còn dịch vụ → 409" giữ NGAY TRONG câu (vòng sửa A3, F1): khi tắt (?4 = 0) mà nhóm còn dịch vụ HIỆN HÀNH thì không ghi
// (`changes = 0`) — chặn đua "tầng trên đếm 0 xong, một lô gán chen vào trước khi tắt". Bật / sửa tên (?4 = 1) không bị điều kiện cản.
// ADR-0253 Đ2.1, Đ2.7: ?9 = mã điểm đến, ?10 = dấu «nhóm thuê xe» — NULL = GIỮ (cùng khuôn ?8).
// ADR-0118 Đ1: ?8 = cờ «Có đưa đón» (0/1; NULL = GIỮ cờ đang có — nơi gọi quên truyền thì không lặng lẽ tắt đưa đón) — tham số THÊM, không động tới ?1–?7 nên điều kiện đua ở ?4 giữ nguyên.
const GROUP_UPDATE = defineSql(
  "catalog",
  "group_update",
  `UPDATE ctl_group SET name = ?2, sort_order = ?3, active = ?4, transfer_enabled = COALESCE(?8, transfer_enabled), destination_code = COALESCE(?9, destination_code),
     is_vehicle_rental = COALESCE(?10, is_vehicle_rental), updated_at = ?5, updated_by = ?6 WHERE code = ?1 AND updated_at = ?7
     AND (?4 = 1 OR NOT EXISTS (SELECT 1 FROM ctl_service_group s WHERE s.group_code = ?1 AND ${LATEST}))`,
);
const SERVICE_GROUP_LATEST = defineSql(
  "catalog",
  "service_group_latest",
  `SELECT s.service_code, s.seq, s.group_code FROM ctl_service_group s WHERE s.service_code IN (SELECT value FROM json_each(?1)) AND ${LATEST}`,
);
// Tên nhóm HIỆN HÀNH của các mã dịch vụ (chỉ để viết câu báo lỗi cho `orders` qua hàm công bố ở index.ts — ADR-0118 Ruling R-C). Chưa phân loại / chưa gán: không có dòng.
const SERVICE_GROUP_NAMES = defineSql(
  "catalog",
  "service_group_names",
  `SELECT s.service_code, g.name AS group_name FROM ctl_service_group s JOIN ctl_group g ON g.code = s.group_code
   WHERE s.service_code IN (SELECT value FROM json_each(?1)) AND ${LATEST}`,
);
const SERVICE_GROUP_INSERT = defineSql(
  "catalog",
  "service_group_insert",
  `INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?5, ?6, ?5, ?6)`,
);
const SERVICE_GROUP_HISTORY = defineSql(
  "catalog",
  "service_group_history",
  `SELECT s.seq, s.valid_from_at, s.created_by, s.group_code, g.name AS group_name
   FROM ctl_service_group s LEFT JOIN ctl_group g ON g.code = s.group_code
   WHERE s.service_code = ?1 ORDER BY s.seq DESC`,
);

// ---- Điểm đến (ADR-0253 Đ2): đọc view công bố của locations (cạnh catalog → locations CHỈ tầng SQL, không import mã) và view của chính catalog. ----
const DIEM_DEN_LIST = defineSql("catalog", "destination_labels", `SELECT code, name, is_default FROM v_loc_destination`);
const SERVICE_DESTINATION_ALL = defineSql("catalog", "service_destination_all", `SELECT catalog_code, destination_code FROM v_ctl_service_destination`);

// ---- Ô «Được đón không» của dịch vụ (ADR-0149 Đ1, bảng `ctl_service_transfer_rule`, migration 0127). Dòng MỞ (`valid_to_at IS NULL`) = hiệu lực; không dòng mở = Theo nhóm.
const TRANSFER_RULE_OPEN_ALL = defineSql("catalog", "transfer_rule_open_all", `SELECT service_code, mode FROM ctl_service_transfer_rule WHERE valid_to_at IS NULL`);
const TRANSFER_RULE_OPEN_ONE = defineSql("catalog", "transfer_rule_open_one", `SELECT mode FROM ctl_service_transfer_rule WHERE service_code = ?1 AND valid_to_at IS NULL`);
const TRANSFER_RULE_NEVER_IN = defineSql(
  "catalog",
  "transfer_rule_never_in",
  `SELECT service_code FROM ctl_service_transfer_rule WHERE valid_to_at IS NULL AND mode = 'NEVER' AND service_code IN (SELECT value FROM json_each(?1))`,
);
// Đóng dòng mở — chỉ khi nó vẫn là lựa chọn người dùng đã thấy (?4): khoá lạc quan theo GIÁ TRỊ, `changes = 0` = người khác vừa đổi.
const TRANSFER_RULE_CLOSE = defineSql(
  "catalog",
  "transfer_rule_close",
  `UPDATE ctl_service_transfer_rule SET valid_to_at = ?2, updated_at = ?2, updated_by = ?3 WHERE service_code = ?1 AND valid_to_at IS NULL AND mode = ?4`,
);
// Mở dòng mới — chỉ khi không còn dòng mở (đóng ở câu trước cùng lô, hoặc đang Theo nhóm). Hai lệnh đua: chỉ mục duy nhất một phần chặn lệnh sau.
// ?6 = 1 khi câu NGAY TRƯỚC trong lô là câu đóng (X → Y): chỉ mở khi câu đóng đã đổi dòng (`changes() > 0`) — nếu không, người khác vừa đưa về Theo nhóm và lệnh này
// không được lặng lẽ ghi đè lựa chọn chưa thấy (người kiểm độc lập 29/10, LOW-2). ?6 = 0 khi đang Theo nhóm (không có câu đóng).
const TRANSFER_RULE_OPEN = defineSql(
  "catalog",
  "transfer_rule_open",
  `INSERT INTO ctl_service_transfer_rule (id, service_code, mode, valid_from_at, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, ?3, ?4, ?4, ?5, ?4, ?5 WHERE (?6 = 0 OR changes() > 0) AND NOT EXISTS (SELECT 1 FROM ctl_service_transfer_rule WHERE service_code = ?2 AND valid_to_at IS NULL)`,
);

// ---- Đọc ------------------------------------------------------------------------------------------------------------------------------------

/** Mọi nhóm (cả nhóm đã tắt) TRỪ nhóm đã xoá, kèm số dịch vụ hiện hành, xếp `sort_order` rồi tên — cho danh sách và ô chọn. */
export async function danhSachNhom(db: D1Database): Promise<NhomKemDemRow[]> {
  return (await db.prepare(GROUP_LIST_ALL).all<NhomKemDemRow>()).results;
}
/** Như `danhSachNhom` nhưng GỒM nhóm đã xoá — chỉ để đổi mã ra tên cho dữ liệu cũ (lịch sử, luật / quy tắc đã có, nhật ký), không cho ô chọn (ADR-0267 Đ4). */
export async function danhSachNhomKeCaDaXoa(db: D1Database): Promise<NhomKemDemRow[]> {
  return (await db.prepare(GROUP_LIST_KE_CA_DA_XOA).all<NhomKemDemRow>()).results;
}

/** Một nhóm theo mã; KHÔNG có → `null` (tầng trên dựa vào đây để phân biệt 404 với 409, không dựa vào chữ lỗi CSDL). */
export async function nhomTheoMa(db: D1Database, code: string): Promise<NhomRow | null> {
  return (await db.prepare(GROUP_GET).bind(code).first<NhomRow>()) ?? null;
}

/** Số HIỂN THỊ của một nhóm (phản hồi sửa nhóm — CÙNG nghĩa `service_count` của danh sách): dịch vụ hiện hành không ở Thùng rác. */
export async function demDichVuHienThiCuaNhom(db: D1Database, code: string): Promise<number> {
  return Number((await db.prepare(GROUP_COUNT_SERVICES_HIEN_THI).bind(code).first<{ n: number }>())?.n ?? 0);
}
/** Số GÁC của luật tắt nhóm (còn dịch vụ → 409): mọi dịch vụ hiện hành, kể cả đã xoá (`daXoa` — câu 409 nêu riêng, ruling 15). Cùng tập với điều kiện trong `GROUP_UPDATE`. */
export async function demDichVuGacTatNhom(db: D1Database, code: string): Promise<{ tong: number; daXoa: number }> {
  const r = await db.prepare(GROUP_COUNT_SERVICES_GAC).bind(code).first<{ n: number; da_xoa: number | null }>();
  return { tong: Number(r?.n ?? 0), daXoa: Number(r?.da_xoa ?? 0) };
}

/** `service_code → group_code` hiện hành; dịch vụ chưa từng gán không có khoá, `null` = đã đưa về Chưa phân loại. Nhóm đang tắt VẪN được trả (lọc ở `nhomChoForm`). */
export async function nhomHienHanhTheoMa(db: D1Database): Promise<Map<string, string | null>> {
  const rows = (await db.prepare(GROUP_CURRENT_BY_SERVICE).all<GanHienHanhRow>()).results;
  return new Map(rows.map((r) => [r.service_code, r.group_code]));
}

/** Tên nhóm hiện hành của các mã dịch vụ (mã Chưa phân loại / chưa gán không có khoá). Rỗng → không truy vấn. */
export async function tenNhomCuaCacMa(db: D1Database, codes: readonly string[]): Promise<Map<string, string>> {
  if (codes.length === 0) return new Map();
  const rows = (await db.prepare(SERVICE_GROUP_NAMES).bind(JSON.stringify([...new Set(codes)])).all<TenNhomRow>()).results;
  return new Map(rows.map((r) => [r.service_code, r.group_name]));
}

/** Lịch sử nhóm của MỘT dịch vụ, mới nhất trước: lúc, id người sửa (`null` = hệ thống gieo), nhóm + tên nhóm (`null` = Chưa phân loại). */
export async function lichSuNhom(db: D1Database, serviceCode: string): Promise<LichSuNhomRow[]> {
  return (await db.prepare(SERVICE_GROUP_HISTORY).bind(serviceCode).all<LichSuNhomRow>()).results;
}

/** ADR-0253 Đ2: mọi điểm đến (kể cả đang tắt) — mã → tên, kèm mã mặc định. Dùng để kiểm mã điểm đến của thân lệnh (lạ ⇒ 400) và viết nhật ký bằng TÊN. */
export async function nhanDiemDen(db: D1Database): Promise<{ ten: Map<string, string>; macDinh: string | null }> {
  const rows = (await db.prepare(DIEM_DEN_LIST).all<{ code: string; name: string; is_default: number }>()).results;
  return { ten: new Map(rows.map((r) => [r.code, r.name] as const)), macDinh: rows.find((r) => r.is_default === 1)?.code ?? null };
}

/** ADR-0253 Đ2.3: `catalog_code → mã điểm đến` từ view `v_ctl_service_destination` — nguồn DUY NHẤT (không nơi nào tự nối nhóm với điểm đến). */
export async function diemDenTheoDichVu(db: D1Database): Promise<Map<string, string>> {
  const rows = (await db.prepare(SERVICE_DESTINATION_ALL).all<{ catalog_code: string; destination_code: string }>()).results;
  return new Map(rows.map((r) => [r.catalog_code, r.destination_code] as const));
}

/** `service_code → ALWAYS | NEVER` của mọi dịch vụ có dòng mở; mã vắng = Theo nhóm. */
export async function quyTacDuaDonTheoMa(db: D1Database): Promise<Map<string, QuyTacDuaDon>> {
  const rows = (await db.prepare(TRANSFER_RULE_OPEN_ALL).all<{ service_code: string; mode: QuyTacDuaDon }>()).results;
  return new Map(rows.map((r) => [r.service_code, r.mode]));
}

/** Ô «Được đón không» hiện hành của MỘT dịch vụ. */
export async function quyTacDuaDonCua(db: D1Database, serviceCode: string): Promise<QuyTacDuaDon> {
  return (await db.prepare(TRANSFER_RULE_OPEN_ONE).bind(serviceCode).first<{ mode: QuyTacDuaDon }>())?.mode ?? "GROUP";
}

/** Mã nào trong danh sách đang đặt «Không đón» (để `orders` viết câu báo đúng lý do — Ruling R-0149-B). Rỗng → không truy vấn. */
export async function maDangKhongDon(db: D1Database, codes: readonly string[]): Promise<Set<string>> {
  if (codes.length === 0) return new Set();
  const rows = (await db.prepare(TRANSFER_RULE_NEVER_IN).bind(JSON.stringify([...new Set(codes)])).all<{ service_code: string }>()).results;
  return new Set(rows.map((r) => r.service_code));
}

// ---- Ghi (chỉ dựng câu; nơi gọi ghép câu nhật ký rồi chạy MỘT `db.batch`) ------------------------------------------------------------------------

/**
 * Đổi ô «Được đón không» từ `cu` sang `moi` (khác nhau). Trả câu theo thứ tự lô và chỉ số câu `chot` mà `changes > 0` nghĩa là đã đổi thật — nơi gọi đặt câu nhật ký
 * (điều kiện `changes() > 0`) NGAY SAU câu cuối, và báo 409 khi câu chốt không đổi dòng nào (người khác vừa đổi).
 * - Theo nhóm → X: [mở]  · X → Theo nhóm: [đóng]  · X → Y: [đóng, mở] (câu mở chỉ chạy khi câu đóng đã đổi dòng — đóng hụt thì mở cũng hụt, kể cả khi người khác vừa đưa về Theo nhóm).
 */
export function doiQuyTacDuaDonStatements(
  db: D1Database,
  i: { serviceCode: string; cu: QuyTacDuaDon; moi: QuyTacDuaDon; staffId: string; now: string },
): { statements: D1PreparedStatement[]; chot: number } {
  const statements: D1PreparedStatement[] = [];
  if (i.cu !== "GROUP") statements.push(db.prepare(TRANSFER_RULE_CLOSE).bind(i.serviceCode, i.now, i.staffId, i.cu));
  if (i.moi !== "GROUP") statements.push(db.prepare(TRANSFER_RULE_OPEN).bind(crypto.randomUUID(), i.serviceCode, i.moi, i.now, i.staffId, i.cu !== "GROUP" ? 1 : 0));
  return { statements, chot: statements.length - 1 };
}

/** Mã nhóm mới do máy chủ sinh (không bao giờ đổi, không hiện cho người dùng). */
export const maNhomMoi = (): string => `g${crypto.randomUUID().replace(/-/g, "").slice(0, 12)}`;

export interface ThemNhomInput { code: string; name: string; sortOrder: number; /** ADR-0253: vắng / null ⇒ điểm đến mặc định. */ diemDen?: string | null; /** vắng ⇒ không phải nhóm thuê xe. */ laNhomThueXe?: boolean; staffId: string; now: string }
/** Thêm nhóm (đang bật). Trùng tên với nhóm đang dùng → chỉ mục duy nhất của CSDL chặn (→ 409). */
export function themNhom(db: D1Database, i: ThemNhomInput): D1PreparedStatement {
  return db.prepare(GROUP_INSERT).bind(i.code, i.name, i.sortOrder, i.now, i.staffId, i.diemDen ?? null, i.laNhomThueXe ? 1 : 0);
}

export interface SuaNhomInput { code: string; name: string; sortOrder: number; active: boolean; /** Vắng = giữ cờ đưa đón đang có. */ transferEnabled?: boolean;
  /** ADR-0253 Đ2.1, Đ2.7: vắng = giữ điểm đến / dấu thuê xe đang có. */ diemDen?: string; laNhomThueXe?: boolean; staffId: string; now: string; updatedAtCu: string }
/**
 * Sửa nhóm có khoá lạc quan theo `updated_at` cũ; `changes = 0` → người khác vừa sửa, HOẶC (khi tắt) nhóm còn dịch vụ hiện hành. Tầng trên đếm trước
 * (`demDichVuCuaNhom`) để trả câu có số; điều kiện trong câu là lưới chặn đua.
 */
export function suaNhom(db: D1Database, i: SuaNhomInput): D1PreparedStatement {
  return db.prepare(GROUP_UPDATE).bind(
    i.code, i.name, i.sortOrder, i.active ? 1 : 0, i.now, i.staffId, i.updatedAtCu, i.transferEnabled === undefined ? null : i.transferEnabled ? 1 : 0,
    i.diemDen ?? null, i.laNhomThueXe === undefined ? null : i.laNhomThueXe ? 1 : 0,
  );
}

export interface DoiNhom { serviceCode: string; tuNhom: string | null; denNhom: string | null }

/**
 * Lô gán nhóm: đọc dòng mới nhất của các mã rồi dựng mỗi mã một câu `INSERT` với `seq + 1` (chưa từng gán → 1). Mã đã ở đúng nhóm đích bị BỎ QUA
 * (không câu, không nhật ký; `boQua`). Hai lệnh đua cùng một dịch vụ → `UNIQUE (service_code, seq)` chặn lệnh sau (→ 409). Mã không có trong `catalog_item`
 * hoặc nhóm đích đang tắt / không có: nơi gọi kiểm TRƯỚC (`nhomTheoMa`, danh mục) — CSDL chặn bằng khoá ngoại / trigger nhưng chữ lỗi của nó không dùng để phân loại.
 * `doi` liệt kê từng dịch vụ đổi (cũ → mới bằng MÃ nhóm) để nơi gọi viết dòng nhật ký, mỗi dịch vụ một dòng, cùng lô.
 */
export async function ganNhomStatements(
  db: D1Database,
  i: { codes: readonly string[]; groupCode: string | null; staffId: string; now: string },
): Promise<{ statements: D1PreparedStatement[]; doi: DoiNhom[]; boQua: string[] }> {
  const latest = (await db.prepare(SERVICE_GROUP_LATEST).bind(JSON.stringify(i.codes)).all<GanMoiNhatRow>()).results;
  const theoMa = new Map(latest.map((r) => [r.service_code, r]));
  const statements: D1PreparedStatement[] = [];
  const doi: DoiNhom[] = [];
  const boQua: string[] = [];
  for (const code of i.codes) {
    const cu = theoMa.get(code);
    const tuNhom = cu?.group_code ?? null;
    if (tuNhom === i.groupCode) {
      boQua.push(code);
      continue;
    }
    statements.push(db.prepare(SERVICE_GROUP_INSERT).bind(crypto.randomUUID(), code, i.groupCode, (cu?.seq ?? 0) + 1, i.now, i.staffId));
    doi.push({ serviceCode: code, tuNhom, denNhom: i.groupCode });
  }
  return { statements, doi, boQua };
}

// ==== ADR-0267 bản một (migration 0237) — «XOÁ» NHÓM DỊCH VỤ và phần «còn vướng» của ĐIỂM ĐẾN thuộc catalog. Kế hoạch docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md mục
// B2, B4. Mã = `code` của nhóm. Phần đếm dòng gán đặc điểm theo nhóm nằm ở dac-diem-repo.ts (hàng rào (f): chỉ tệp đó nhắc bảng đặc điểm). ====
export interface MaTenTrongThungRacRow { ma: string; ten: string; deleted_by: string; deleted_at: string; reason: string | null }
const NHOM_DA_XOA = defineSql("catalog", "thung_rac_nhom_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_ctl_group_trash t WHERE t.group_code = ?1) AS co");
export async function nhomTrongThungRac(db: D1Database, ma: string): Promise<boolean> {
  return ((await db.prepare(NHOM_DA_XOA).bind(ma).first<{ co: number }>())?.co ?? 0) !== 0;
}
const NHOM_MA_DA_XOA = defineSql("catalog", "thung_rac_nhom_ma_da_xoa", "SELECT t.group_code AS ma FROM v_ctl_group_trash t");
export async function maNhomDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(NHOM_MA_DA_XOA).all<{ ma: string }>()).results.map((r) => r.ma));
}
/** Lỗi lô Xoá do bản ghi đã có dòng mở (hai lệnh Xoá cùng lúc — chỉ mục duy nhất một phần của 0237). */
export const laVaDongMoThungRacNhom = (e: unknown): boolean => /UNIQUE constraint failed: ctl_group_trash\.group_code/.test(e instanceof Error ? e.message : String(e));
const NHOM_CHEN = defineSql(
  "catalog",
  "thung_rac_nhom_chen",
  `INSERT INTO ctl_group_trash (id, group_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
const NHOM_KHOI_PHUC = defineSql(
  "catalog",
  "thung_rac_nhom_khoi_phuc",
  `UPDATE ctl_group_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE group_code = ?1 AND restored_at IS NULL`,
);
/** Chèn dòng dấu MỞ. `lyDo` NULL khi người xoá để trống. Lần hai vấp chỉ mục ⇒ cả lô lui. */
export function cauChenThungRacNhom(db: D1Database, v: { ma: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  return db.prepare(NHOM_CHEN).bind(crypto.randomUUID(), v.ma, v.at, v.by, v.lyDo);
}
/** Khôi phục: đóng dòng mở (một lần). Không dòng mở ⇒ `changes() = 0`. Bản ghi gốc không đổi: vẫn ở trạng thái nghỉ. */
export function cauKhoiPhucThungRacNhom(db: D1Database, v: { ma: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  return db.prepare(NHOM_KHOI_PHUC).bind(v.ma, v.at, v.by, v.lyDo);
}
/** Xoá MỘT bước (ADR-0267 Đ3): lô Xoá tự đưa bản ghi về trạng thái nghỉ (`active = 0`) TRƯỚC câu chèn dấu; đã nghỉ sẵn ⇒ khớp 0 dòng (nhật ký sửa đi sau gác bằng `changes() > 0`). */
const NHOM_TAT = defineSql("catalog", "thung_rac_nhom_tat", "UPDATE ctl_group SET active = 0, updated_at = ?2, updated_by = ?3 WHERE code = ?1 AND active = 1");
export function cauTatKhiXoaNhom(db: D1Database, v: { ma: string; at: string; by: string }): D1PreparedStatement {
  return db.prepare(NHOM_TAT).bind(v.ma, v.at, v.by);
}
const NHOM_DANH_SACH = defineSql(
  "catalog",
  "thung_rac_nhom_danh_sach",
  `SELECT g.code AS ma, g.name AS ten, t.deleted_by, t.deleted_at, t.reason
   FROM ctl_group_trash t JOIN ctl_group g ON g.code = t.group_code
   WHERE t.restored_at IS NULL AND g.purged_at IS NULL
   ORDER BY t.deleted_at DESC, g.code`,
);
/** Khối của trang «Dữ liệu đã xoá»: bản ghi đang có dòng mở, mới xoá trước. `deleted_by` là mã tài khoản — route đổi ra tên qua `ctx.nhanNhanVien`. */
export async function danhSachThungRacNhom(db: D1Database): Promise<MaTenTrongThungRacRow[]> {
  return (await db.prepare(NHOM_DANH_SACH).all<MaTenTrongThungRacRow>()).results;
}

/** Dịch vụ HIỆN HÀNH của nhóm ?1 — MỌI dịch vụ, kể cả đã xoá: cùng tập với luật tắt nhóm hôm nay (`GROUP_COUNT_SERVICES_GAC`, ruling 15 của ADR-0238 Phần 3). */
export const DEM_NHOM_CON_DICH_VU = `(SELECT count(*) FROM ctl_service_group s WHERE s.group_code = ?1 AND ${LATEST})`;
/** CHỈ ĐẾM (tập con của `DEM_NHOM_CON_DICH_VU`): trong đó bao nhiêu dịch vụ đang ở dữ liệu đã xoá. */
export const DEM_NHOM_DICH_VU_DA_XOA = `(SELECT count(*) FROM ctl_service_group s WHERE s.group_code = ?1 AND ${LATEST} AND NOT (${CON_SONG}))`;
/**
 * Chính sách giá, giá mùa vụ, khoảng «Ngừng bán theo ngày» của nhóm ?1 chưa kết thúc và ngày cuối chưa qua (?2 = hôm nay giờ Việt Nam) — kể cả đang chờ duyệt. Vế «chính sách giá» của
 * ADR-0267 Đ2 dòng đặc điểm nằm ở đây vì chính sách giá chỉ trỏ nhóm (kế hoạch A5, E-0).
 */
export const DEM_NHOM_GIA = `((SELECT count(*) FROM ctl_price_policy p WHERE p.group_code = ?1 AND p.ended_at IS NULL AND p.to_date >= ?2)
   + (SELECT count(*) FROM ctl_seasonal_price p WHERE p.group_code = ?1 AND p.ended_at IS NULL AND p.to_date >= ?2)
   + (SELECT count(*) FROM ctl_sales_pause p WHERE p.group_code = ?1 AND p.ended_at IS NULL AND p.to_date >= ?2))`;
const VUONG_NHOM = defineSql("catalog", "xoa_nhom_vuong",
  cauDemVuongMau([["nhom_con_dich_vu", DEM_NHOM_CON_DICH_VU], ["nhom_dich_vu_da_xoa", DEM_NHOM_DICH_VU_DA_XOA], ["nhom_gia", DEM_NHOM_GIA]]));
const GAC_NHOM_DICH_VU = defineSql("catalog", "xoa_nhom_gac_dich_vu", gacTuDem("nhom_con_dich_vu", DEM_NHOM_CON_DICH_VU));
const GAC_NHOM_GIA = defineSql("catalog", "xoa_nhom_gac_gia", gacTuDem("nhom_gia", DEM_NHOM_GIA));
export async function demVuongNhomTheoNhom(db: D1Database, ma: string, homNay: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  const r = await db.prepare(VUONG_NHOM).bind(ma, homNay).first<{ nhom_con_dich_vu: number; nhom_dich_vu_da_xoa: number; nhom_gia: number }>();
  return { nhom_con_dich_vu: r?.nhom_con_dich_vu ?? 0, nhom_dich_vu_da_xoa: r?.nhom_dich_vu_da_xoa ?? 0, nhom_gia: r?.nhom_gia ?? 0 };
}
export function cauGacNhomTheoNhom(db: D1Database, ma: string, homNay: string): D1PreparedStatement[] {
  return [db.prepare(GAC_NHOM_DICH_VU).bind(ma), db.prepare(GAC_NHOM_GIA).bind(ma, homNay)];
}

/** Nhóm dịch vụ mang điểm đến ?1 — MỌI nhóm, kể cả đã tắt và đã xoá (siết: nhóm bật lại hoặc khôi phục sẽ trỏ một điểm đến đã xoá). Phần của catalog trong Xoá ĐIỂM ĐẾN. */
export const DEM_DDEN_NHOM = "(SELECT count(*) FROM ctl_group g WHERE g.destination_code = ?1)";
const VUONG_DDEN = defineSql("catalog", "xoa_diem_den_vuong", cauDemVuongMau([["dden_nhom", DEM_DDEN_NHOM]]));
const GAC_DDEN = defineSql("catalog", "xoa_diem_den_gac_nhom", gacTuDem("dden_nhom", DEM_DDEN_NHOM));
export async function demVuongDiemDenCatalog(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  return { dden_nhom: (await db.prepare(VUONG_DDEN).bind(ma).first<{ dden_nhom: number }>())?.dden_nhom ?? 0 };
}
export function cauGacDiemDenCatalog(db: D1Database, ma: string): D1PreparedStatement[] {
  return [db.prepare(GAC_DDEN).bind(ma)];
}
