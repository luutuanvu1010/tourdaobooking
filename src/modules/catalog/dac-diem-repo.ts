// TỆP SQL "NỬA NGHIÊM" thứ hai của module catalog (ADR-0152 Đ1, Đ6 (f); hằng `NUA_NGHIEM` ở src/architecture.test.ts). MỌI câu trên ba bảng `ctl_attribute`,
// `ctl_attribute_value`, `ctl_attribute_assignment` (migration 0128) nằm ở tệp này, đăng ký bằng `defineSql` (câu TĨNH, tham số ?N) và chịu bài EXPLAIN + bài
// `.prepare(<chuỗi thô>)`. Không `DELETE`, không `OR REPLACE`. Bài (f) (`src/dac-diem-chi-mot-tep.test.ts`) bắt mọi tệp mã chạy khác nhắc ba bảng này.
// Import kèm đuôi .ts và KHÔNG import module khác lúc chạy (bài kiểm kiến trúc nạp tệp này thẳng bằng Node). Câu nhật ký do nơi gọi (index.ts) ghép vào lô —
// các hàm ghi ở đây chỉ TRẢ câu chuẩn bị, không tự chạy. Đọc TÊN đặc điểm / giá trị chỉ ở đây (hàng rào (l2)): view công bố chỉ có khoá.
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, gacTuDem, type MaVuongXoa } from "../../shared/thung-rac-ho-so.ts";

// ---- Kiểu dòng ------------------------------------------------------------------------------------------------------------------------------

export interface DacDiemRow { code: string; name: string; sort_order: number; active: number; created_at: string; updated_at: string }
export interface GiaTriRow extends DacDiemRow { attribute_code: string }
export interface HieuLucRow { catalog_code: string; attribute_code: string; value_code: string; source: "SERVICE" | "GROUP" }
export interface GanNhomRow { group_code: string; attribute_code: string; value_code: string }
export interface DichVuDacDiemRow { code: string; in_sheet: number; hidden: number; first_seen_at: string }
export interface TenGiaTriRow { value_code: string; value_name: string; attribute_name: string }

// ---- Câu SQL (đăng ký) ----------------------------------------------------------------------------------------------------------------------

// ADR-0267 bản một: hai câu LIỆT KÊ bỏ đặc điểm đã xoá (dòng mở ở `v_ctl_attribute_trash`) cùng mọi giá trị của nó; câu theo mã và câu tên (`attr_names_by_value`) KHÔNG lọc —
// 404 khác 410, và luật bán / bản chụp cũ vẫn hiện tên (Đ4).
const KHONG_DA_XOA = (cot: string) => `NOT EXISTS (SELECT 1 FROM v_ctl_attribute_trash t WHERE t.attribute_code = ${cot})`;
const ATTR_LIST = defineSql("catalog", "attr_list", `SELECT code, name, sort_order, active, created_at, updated_at FROM ctl_attribute WHERE ${KHONG_DA_XOA("ctl_attribute.code")} ORDER BY sort_order, name`);
const ATTR_GET = defineSql("catalog", "attr_get", `SELECT code, name, sort_order, active, created_at, updated_at FROM ctl_attribute WHERE code = ?1`);
const ATTR_VALUE_LIST = defineSql(
  "catalog",
  "attr_value_list",
  `SELECT code, attribute_code, name, sort_order, active, created_at, updated_at FROM ctl_attribute_value WHERE ${KHONG_DA_XOA("ctl_attribute_value.attribute_code")}
   ORDER BY attribute_code, sort_order, name`,
);
const ATTR_VALUE_GET = defineSql(
  "catalog",
  "attr_value_get",
  `SELECT code, attribute_code, name, sort_order, active, created_at, updated_at FROM ctl_attribute_value WHERE code = ?1`,
);
// Giá trị HIỆU LỰC (riêng thắng chung) — đọc view của chính module: một nguồn sự thật, không viết lại phép ở TypeScript.
const ATTR_EFFECTIVE_ALL = defineSql("catalog", "attr_effective_all", `SELECT catalog_code, attribute_code, value_code, source FROM v_ctl_service_attribute`);
const ATTR_GROUP_OPEN_ALL = defineSql(
  "catalog",
  "attr_group_open_all",
  `SELECT group_code, attribute_code, value_code FROM ctl_attribute_assignment WHERE group_code IS NOT NULL AND valid_to_at IS NULL`,
);
const ATTR_SERVICE_OPEN_ONE = defineSql(
  "catalog",
  "attr_service_open_one",
  `SELECT value_code FROM ctl_attribute_assignment WHERE service_code = ?1 AND attribute_code = ?2 AND valid_to_at IS NULL`,
);
const ATTR_GROUP_OPEN_ONE = defineSql(
  "catalog",
  "attr_group_open_one",
  `SELECT value_code FROM ctl_attribute_assignment WHERE group_code = ?1 AND attribute_code = ?2 AND valid_to_at IS NULL`,
);
const ATTR_COUNT_OPEN_BY_ATTRIBUTE = defineSql(
  "catalog",
  "attr_count_open_by_attribute",
  `SELECT COUNT(*) AS n FROM ctl_attribute_assignment WHERE attribute_code = ?1 AND valid_to_at IS NULL`,
);
const ATTR_COUNT_OPEN_BY_VALUE = defineSql(
  "catalog",
  "attr_count_open_by_value",
  `SELECT COUNT(*) AS n FROM ctl_attribute_assignment WHERE value_code = ?1 AND valid_to_at IS NULL`,
);
// Tên đặc điểm + tên giá trị của các mã giá trị — chỉ để viết câu báo (409 `sales_blocked`) qua hàm công bố hẹp `tenDacDiemTheoMa` của index.ts (ADR-0152 Đ2, R-3).
const ATTR_NAMES_BY_VALUE = defineSql(
  "catalog",
  "attr_names_by_value",
  `SELECT v.code AS value_code, v.name AS value_name, a.name AS attribute_name FROM ctl_attribute_value v JOIN ctl_attribute a ON a.code = v.attribute_code
   WHERE v.code IN (SELECT value FROM json_each(?1))`,
);
// Dịch vụ của danh mục cho danh sách «chưa khai» / «mới, đang theo nhóm» (ADR-0152 Đ5): còn trên Sheet, bị ẩn, lần đầu thấy.
const ATTR_SERVICES = defineSql(
  "catalog",
  "attr_services",
  `SELECT i.code, i.in_sheet, COALESCE(o.hidden, 0) AS hidden, i.first_seen_at FROM catalog_item i LEFT JOIN catalog_override o ON o.code = i.code ORDER BY i.code`,
);

const ATTR_INSERT = defineSql(
  "catalog",
  "attr_insert",
  `INSERT INTO ctl_attribute (code, name, sort_order, active, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, 1, ?4, ?5, ?4, ?5)`,
);
const ATTR_VALUE_INSERT = defineSql(
  "catalog",
  "attr_value_insert",
  `INSERT INTO ctl_attribute_value (code, attribute_code, name, sort_order, active, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, 1, ?5, ?6, ?5, ?6)`,
);
// Khoá lạc quan theo `updated_at` cũ (?7). Tắt (?4 = 0) chỉ ghi khi không còn dòng gắn mở — lưới chặn đua trong câu (trigger R-8 của 0128 là lưới CSDL).
const ATTR_UPDATE = defineSql(
  "catalog",
  "attr_update",
  `UPDATE ctl_attribute SET name = ?2, sort_order = ?3, active = ?4, updated_at = ?5, updated_by = ?6 WHERE code = ?1 AND updated_at = ?7
     AND (?4 = 1 OR NOT EXISTS (SELECT 1 FROM ctl_attribute_assignment s WHERE s.attribute_code = ?1 AND s.valid_to_at IS NULL))`,
);
const ATTR_VALUE_UPDATE = defineSql(
  "catalog",
  "attr_value_update",
  `UPDATE ctl_attribute_value SET name = ?2, sort_order = ?3, active = ?4, updated_at = ?5, updated_by = ?6 WHERE code = ?1 AND updated_at = ?7
     AND (?4 = 1 OR NOT EXISTS (SELECT 1 FROM ctl_attribute_assignment s WHERE s.value_code = ?1 AND s.valid_to_at IS NULL))`,
);
// Đóng dòng mở — chỉ khi nó vẫn là giá trị người dùng đã thấy (?5): khoá lạc quan theo GIÁ TRỊ, `changes = 0` = người khác vừa đổi (409 `stale`).
const ATTR_CLOSE_SERVICE = defineSql(
  "catalog",
  "attr_close_service",
  `UPDATE ctl_attribute_assignment SET valid_to_at = ?3, updated_at = ?3, updated_by = ?4 WHERE service_code = ?1 AND attribute_code = ?2 AND valid_to_at IS NULL AND value_code = ?5`,
);
const ATTR_CLOSE_GROUP = defineSql(
  "catalog",
  "attr_close_group",
  `UPDATE ctl_attribute_assignment SET valid_to_at = ?3, updated_at = ?3, updated_by = ?4 WHERE group_code = ?1 AND attribute_code = ?2 AND valid_to_at IS NULL AND value_code = ?5`,
);
// Mở dòng mới — chỉ khi không còn dòng mở. ?7 = 1 khi câu NGAY TRƯỚC trong lô là câu đóng (đổi x → y): chỉ mở khi câu đóng đã đổi dòng (`changes() > 0`), để không
// lặng lẽ ghi đè giá trị người khác vừa đặt (khuôn `transfer_rule_open`, 0127). ?7 = 0 khi đang chưa có giá trị riêng.
const ATTR_OPEN_SERVICE = defineSql(
  "catalog",
  "attr_open_service",
  `INSERT INTO ctl_attribute_assignment (id, service_code, group_code, attribute_code, value_code, valid_from_at, created_at, created_by, updated_at, updated_by)
   SELECT ?1, ?2, NULL, ?3, ?4, ?5, ?5, ?6, ?5, ?6 WHERE (?7 = 0 OR changes() > 0)
     AND NOT EXISTS (SELECT 1 FROM ctl_attribute_assignment WHERE service_code = ?2 AND attribute_code = ?3 AND valid_to_at IS NULL)`,
);
const ATTR_OPEN_GROUP = defineSql(
  "catalog",
  "attr_open_group",
  `INSERT INTO ctl_attribute_assignment (id, service_code, group_code, attribute_code, value_code, valid_from_at, created_at, created_by, updated_at, updated_by)
   SELECT ?1, NULL, ?2, ?3, ?4, ?5, ?5, ?6, ?5, ?6 WHERE (?7 = 0 OR changes() > 0)
     AND NOT EXISTS (SELECT 1 FROM ctl_attribute_assignment WHERE group_code = ?2 AND attribute_code = ?3 AND valid_to_at IS NULL)`,
);

// ---- Đọc ------------------------------------------------------------------------------------------------------------------------------------

/** Mọi đặc điểm (cả đã tắt) trừ đặc điểm đã xoá, xếp `sort_order` rồi tên. */
export async function danhSachDacDiem(db: D1Database): Promise<DacDiemRow[]> {
  return (await db.prepare(ATTR_LIST).all<DacDiemRow>()).results;
}
/** Một đặc điểm theo mã; không có → `null` (tầng trên phân biệt 404 với 409 bằng điều này, không bằng chữ lỗi CSDL). */
export async function dacDiemTheoMa(db: D1Database, code: string): Promise<DacDiemRow | null> {
  return (await db.prepare(ATTR_GET).bind(code).first<DacDiemRow>()) ?? null;
}
/** Mọi giá trị (cả đã tắt) của mọi đặc điểm chưa xoá. */
export async function danhSachGiaTri(db: D1Database): Promise<GiaTriRow[]> {
  return (await db.prepare(ATTR_VALUE_LIST).all<GiaTriRow>()).results;
}
export async function giaTriTheoMa(db: D1Database, code: string): Promise<GiaTriRow | null> {
  return (await db.prepare(ATTR_VALUE_GET).bind(code).first<GiaTriRow>()) ?? null;
}
/** Giá trị hiệu lực của mọi (dịch vụ, đặc điểm) có giá trị — từ view `v_ctl_service_attribute`. */
export async function giaTriHieuLucTatCa(db: D1Database): Promise<HieuLucRow[]> {
  return (await db.prepare(ATTR_EFFECTIVE_ALL).all<HieuLucRow>()).results;
}
/** Giá trị gắn THEO NHÓM đang mở (mọi nhóm, kể cả nhóm đang tắt — lọc ở tầng trên). */
export async function giaTriTheoNhomDangMo(db: D1Database): Promise<GanNhomRow[]> {
  return (await db.prepare(ATTR_GROUP_OPEN_ALL).all<GanNhomRow>()).results;
}
/** Giá trị RIÊNG đang mở của một dịch vụ cho một đặc điểm; `null` = theo nhóm. */
export async function giaTriRiengDangMo(db: D1Database, serviceCode: string, attributeCode: string): Promise<string | null> {
  return (await db.prepare(ATTR_SERVICE_OPEN_ONE).bind(serviceCode, attributeCode).first<{ value_code: string }>())?.value_code ?? null;
}
/** Giá trị đang mở của một nhóm cho một đặc điểm; `null` = nhóm chưa có giá trị chung. */
export async function giaTriNhomDangMo(db: D1Database, groupCode: string, attributeCode: string): Promise<string | null> {
  return (await db.prepare(ATTR_GROUP_OPEN_ONE).bind(groupCode, attributeCode).first<{ value_code: string }>())?.value_code ?? null;
}
/** Số dòng gắn đang mở dùng một đặc điểm (luật tắt còn dùng → 409 `attribute_in_use`). */
export async function demGanMoCuaDacDiem(db: D1Database, attributeCode: string): Promise<number> {
  return Number((await db.prepare(ATTR_COUNT_OPEN_BY_ATTRIBUTE).bind(attributeCode).first<{ n: number }>())?.n ?? 0);
}
/** Số dòng gắn đang mở dùng một giá trị. */
export async function demGanMoCuaGiaTri(db: D1Database, valueCode: string): Promise<number> {
  return Number((await db.prepare(ATTR_COUNT_OPEN_BY_VALUE).bind(valueCode).first<{ n: number }>())?.n ?? 0);
}
/** `value_code → { dacDiem, giaTri }` (tên) của các mã giá trị được hỏi. Rỗng → không truy vấn. */
export async function tenCuaGiaTri(db: D1Database, valueCodes: readonly string[]): Promise<Map<string, { dacDiem: string; giaTri: string }>> {
  if (valueCodes.length === 0) return new Map();
  const rows = (await db.prepare(ATTR_NAMES_BY_VALUE).bind(JSON.stringify([...new Set(valueCodes)])).all<TenGiaTriRow>()).results;
  return new Map(rows.map((r) => [r.value_code, { dacDiem: r.attribute_name, giaTri: r.value_name }]));
}
/** Dịch vụ của danh mục (mọi mã, kể cả đã rời Sheet / bị ẩn — lọc ở luật thuần `chuaKhai`, `moiTheoNhom`). */
export async function dichVuChoDacDiem(db: D1Database): Promise<DichVuDacDiemRow[]> {
  return (await db.prepare(ATTR_SERVICES).all<DichVuDacDiemRow>()).results;
}

// ---- Ghi (chỉ dựng câu; nơi gọi ghép câu nhật ký rồi chạy MỘT `db.batch`) ------------------------------------------------------------------------

export interface ThemDacDiemInput {
  code: string;
  name: string;
  sortOrder: number;
  values: readonly { code: string; name: string; sortOrder: number }[];
  staffId: string;
  now: string;
}
/** Thêm một đặc điểm (đang bật) kèm các giá trị (đang bật) — câu theo thứ tự lô. Trùng tên đang dùng → chỉ mục duy nhất của CSDL chặn (→ 409). */
export function themDacDiemStatements(db: D1Database, i: ThemDacDiemInput): D1PreparedStatement[] {
  return [
    db.prepare(ATTR_INSERT).bind(i.code, i.name, i.sortOrder, i.now, i.staffId),
    ...i.values.map((v) => db.prepare(ATTR_VALUE_INSERT).bind(v.code, i.code, v.name, v.sortOrder, i.now, i.staffId)),
  ];
}
/** Thêm một giá trị (đang bật) cho đặc điểm có sẵn. */
export function themGiaTri(db: D1Database, i: { code: string; attributeCode: string; name: string; sortOrder: number; staffId: string; now: string }): D1PreparedStatement {
  return db.prepare(ATTR_VALUE_INSERT).bind(i.code, i.attributeCode, i.name, i.sortOrder, i.now, i.staffId);
}

export interface SuaDinhNghiaInput { code: string; name: string; sortOrder: number; active: boolean; staffId: string; now: string; updatedAtCu: string }
/** Sửa đặc điểm, khoá lạc quan theo `updated_at` cũ; `changes = 0` → người khác vừa sửa HOẶC (khi tắt) còn dòng gắn mở. Tầng trên đếm trước để trả câu có số. */
export function suaDacDiem(db: D1Database, i: SuaDinhNghiaInput): D1PreparedStatement {
  return db.prepare(ATTR_UPDATE).bind(i.code, i.name, i.sortOrder, i.active ? 1 : 0, i.now, i.staffId, i.updatedAtCu);
}
/** Sửa giá trị — như `suaDacDiem`. */
export function suaGiaTri(db: D1Database, i: SuaDinhNghiaInput): D1PreparedStatement {
  return db.prepare(ATTR_VALUE_UPDATE).bind(i.code, i.name, i.sortOrder, i.active ? 1 : 0, i.now, i.staffId, i.updatedAtCu);
}

/**
 * Đổi giá trị của MỘT đích (dịch vụ hoặc nhóm) cho một đặc điểm từ `cu` sang `moi` (khác nhau; `null` = chưa có dòng mở — «theo nhóm» với dịch vụ, «chưa có giá trị chung»
 * với nhóm). Trả câu theo thứ tự lô và chỉ số câu `chot` mà `changes > 0` nghĩa là đã đổi thật — nơi gọi đặt câu nhật ký (điều kiện `changes() > 0`) NGAY SAU câu cuối,
 * và báo 409 `stale` khi câu chốt không đổi dòng nào.
 * - null → x: [mở]  · x → null: [đóng]  · x → y: [đóng, mở] (câu mở chỉ chạy khi câu đóng đã đổi dòng).
 */
export function doiGiaTriStatements(
  db: D1Database,
  i: { dich: { loai: "SERVICE" | "GROUP"; code: string }; attributeCode: string; cu: string | null; moi: string | null; staffId: string; now: string },
): { statements: D1PreparedStatement[]; chot: number } {
  const dong = i.dich.loai === "SERVICE" ? ATTR_CLOSE_SERVICE : ATTR_CLOSE_GROUP;
  const mo = i.dich.loai === "SERVICE" ? ATTR_OPEN_SERVICE : ATTR_OPEN_GROUP;
  const statements: D1PreparedStatement[] = [];
  if (i.cu !== null) statements.push(db.prepare(dong).bind(i.dich.code, i.attributeCode, i.now, i.staffId, i.cu));
  if (i.moi !== null) statements.push(db.prepare(mo).bind(crypto.randomUUID(), i.dich.code, i.attributeCode, i.moi, i.now, i.staffId, i.cu !== null ? 1 : 0));
  return { statements, chot: statements.length - 1 };
}

/** Lỗi lô gắn do THUA KHOÁ khi đua (KĐL-2 NÊN SỬA 1): chỉ mục «một dòng mở» (UNIQUE) hoặc trigger 0128 của dòng gắn (giá trị / đặc điểm / nhóm vừa bị tắt, giá trị lệch,
 *  dòng vừa bị đóng). Ở tệp này vì là tệp duy nhất được nhắc tên bảng (hàng rào (f)). Lỗi khác (D1 hỏng, câu sai) KHÔNG phải thua khoá. */
export const laThuaKhoaGan = (e: unknown): boolean =>
  /UNIQUE constraint failed: ctl_attribute_assignment\.|\b(ctl_attribute_inactive|ctl_attribute_mismatch|ctl_append_only):/.test(e instanceof Error ? e.message : String(e));

// ==== ADR-0267 bản một (migration 0237) — «XOÁ» ĐẶC ĐIỂM DỊCH VỤ. Kế hoạch docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md mục B5; E-3 phương án (b): giá trị chưa có dấu
// riêng, ẩn theo đặc điểm cha. Mã = `code` của đặc điểm. ====
export interface MaTenTrongThungRacRow { ma: string; ten: string; deleted_by: string; deleted_at: string; reason: string | null }
const DAC_DIEM_DA_XOA = defineSql("catalog", "thung_rac_dac_diem_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_ctl_attribute_trash t WHERE t.attribute_code = ?1) AS co");
export async function dacDiemTrongThungRac(db: D1Database, ma: string): Promise<boolean> {
  return ((await db.prepare(DAC_DIEM_DA_XOA).bind(ma).first<{ co: number }>())?.co ?? 0) !== 0;
}
const DAC_DIEM_MA_DA_XOA = defineSql("catalog", "thung_rac_dac_diem_ma_da_xoa", "SELECT t.attribute_code AS ma FROM v_ctl_attribute_trash t");
export async function maDacDiemDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(DAC_DIEM_MA_DA_XOA).all<{ ma: string }>()).results.map((r) => r.ma));
}
/** Lỗi lô Xoá do bản ghi đã có dòng mở (hai lệnh Xoá cùng lúc — chỉ mục duy nhất một phần của 0237). */
export const laVaDongMoThungRacDacDiem = (e: unknown): boolean => /UNIQUE constraint failed: ctl_attribute_trash\.attribute_code/.test(e instanceof Error ? e.message : String(e));
const DAC_DIEM_CHEN = defineSql(
  "catalog",
  "thung_rac_dac_diem_chen",
  `INSERT INTO ctl_attribute_trash (id, attribute_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
const DAC_DIEM_KHOI_PHUC = defineSql(
  "catalog",
  "thung_rac_dac_diem_khoi_phuc",
  `UPDATE ctl_attribute_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE attribute_code = ?1 AND restored_at IS NULL`,
);
/** Chèn dòng dấu MỞ. `lyDo` NULL khi người xoá để trống. Lần hai vấp chỉ mục ⇒ cả lô lui. */
export function cauChenThungRacDacDiem(db: D1Database, v: { ma: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  return db.prepare(DAC_DIEM_CHEN).bind(crypto.randomUUID(), v.ma, v.at, v.by, v.lyDo);
}
/** Khôi phục: đóng dòng mở (một lần). Không dòng mở ⇒ `changes() = 0`. Bản ghi gốc không đổi: vẫn ở trạng thái nghỉ. */
export function cauKhoiPhucThungRacDacDiem(db: D1Database, v: { ma: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  return db.prepare(DAC_DIEM_KHOI_PHUC).bind(v.ma, v.at, v.by, v.lyDo);
}
const DAC_DIEM_DANH_SACH = defineSql(
  "catalog",
  "thung_rac_dac_diem_danh_sach",
  `SELECT g.code AS ma, g.name AS ten, t.deleted_by, t.deleted_at, t.reason
   FROM ctl_attribute_trash t JOIN ctl_attribute g ON g.code = t.attribute_code
   WHERE t.restored_at IS NULL AND g.purged_at IS NULL
   ORDER BY t.deleted_at DESC, g.code`,
);
/** Khối của trang «Dữ liệu đã xoá»: bản ghi đang có dòng mở, mới xoá trước. `deleted_by` là mã tài khoản — route đổi ra tên qua `ctx.nhanNhanVien`. */
export async function danhSachThungRacDacDiem(db: D1Database): Promise<MaTenTrongThungRacRow[]> {
  return (await db.prepare(DAC_DIEM_DANH_SACH).all<MaTenTrongThungRacRow>()).results;
}

/**
 * Xoá MỘT bước (ADR-0267 Đ3): lô Xoá tự tắt MỌI giá trị đang dùng của đặc điểm rồi tắt đặc điểm, TRƯỚC câu chèn dấu. Câu gác `ddv_dang_gan` đứng đầu lô bảo đảm không còn dòng gán mở,
 * nên hai câu này không vấp trigger `ctl_attribute_value_off_in_use` / `ctl_attribute_off_in_use` (0128). Đã tắt sẵn ⇒ khớp 0 dòng.
 */
const DAC_DIEM_TAT_GIA_TRI = defineSql("catalog", "thung_rac_dac_diem_tat_gia_tri", "UPDATE ctl_attribute_value SET active = 0, updated_at = ?2, updated_by = ?3 WHERE attribute_code = ?1 AND active = 1");
const DAC_DIEM_TAT = defineSql("catalog", "thung_rac_dac_diem_tat", "UPDATE ctl_attribute SET active = 0, updated_at = ?2, updated_by = ?3 WHERE code = ?1 AND active = 1");
/** Hai câu CHƯA CHẠY theo thứ tự: tắt các giá trị, rồi tắt đặc điểm (câu SAU là câu để gác nhật ký sửa bằng `changes() > 0`). */
export function cauTatKhiXoaDacDiem(db: D1Database, v: { ma: string; at: string; by: string }): [D1PreparedStatement, D1PreparedStatement] {
  return [db.prepare(DAC_DIEM_TAT_GIA_TRI).bind(v.ma, v.at, v.by), db.prepare(DAC_DIEM_TAT).bind(v.ma, v.at, v.by)];
}
/** Dòng gán MỞ mang đặc điểm ?1 (cho một dịch vụ hoặc một nhóm) — cùng điều kiện với trigger `ctl_attribute_off_in_use` (0128). */
export const DEM_DDV_DANG_GAN = "(SELECT count(*) FROM ctl_attribute_assignment s WHERE s.attribute_code = ?1 AND s.valid_to_at IS NULL)";
const VUONG_DDV = defineSql("catalog", "xoa_dac_diem_vuong", cauDemVuongMau([["ddv_dang_gan", DEM_DDV_DANG_GAN]]));
const GAC_DDV = defineSql("catalog", "xoa_dac_diem_gac_dang_gan", gacTuDem("ddv_dang_gan", DEM_DDV_DANG_GAN));
export async function demVuongDacDiemCatalog(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  return { ddv_dang_gan: (await db.prepare(VUONG_DDV).bind(ma).first<{ ddv_dang_gan: number }>())?.ddv_dang_gan ?? 0 };
}
export function cauGacDacDiemCatalog(db: D1Database, ma: string): D1PreparedStatement[] {
  return [db.prepare(GAC_DDV).bind(ma)];
}
/** Dòng gán đặc điểm MỞ theo NHÓM ?1 — phần của Xoá NHÓM DỊCH VỤ đặt ở tệp này (hàng rào (f)). */
export const DEM_NHOM_DAC_DIEM = "(SELECT count(*) FROM ctl_attribute_assignment s WHERE s.group_code = ?1 AND s.valid_to_at IS NULL)";
const VUONG_NHOM_DD = defineSql("catalog", "xoa_nhom_vuong_dac_diem", cauDemVuongMau([["nhom_dac_diem", DEM_NHOM_DAC_DIEM]]));
const GAC_NHOM_DD = defineSql("catalog", "xoa_nhom_gac_dac_diem", gacTuDem("nhom_dac_diem", DEM_NHOM_DAC_DIEM));
export async function demVuongNhomDacDiem(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  return { nhom_dac_diem: (await db.prepare(VUONG_NHOM_DD).bind(ma).first<{ nhom_dac_diem: number }>())?.nhom_dac_diem ?? 0 };
}
export function cauGacNhomDacDiem(db: D1Database, ma: string): D1PreparedStatement[] {
  return [db.prepare(GAC_NHOM_DD).bind(ma)];
}
