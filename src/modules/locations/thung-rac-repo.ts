// TỆP SQL NGHIÊM của locations cho «XOÁ» ĐỊA ĐIỂM (ADR-0247; migration 0203 — bảng loc_location_trash, view v_loc_location_trash). Mọi câu qua `defineSql` (câu TĨNH, tham số ?N, bài
// EXPLAIN — STRICT của src/architecture.test.ts); chỉ chạm bảng của locations.
// GÓI NỀN (2026-12-08) dựng: hai hàm ĐỌC dấu (gốc lắp ráp dùng cho cổng ghi `ctx.chanGhiCauHinhDaXoa` và tập mã đã xoá — module khác lọc ô chọn, lọc `?location=`) và hàm dịch lỗi chỉ
// mục. GÓI 3 (Địa điểm) dựng các hàm còn lại, đúng tên và chữ ký đã chốt (kế hoạch
// docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt»). Điều kiện «còn vướng» của địa điểm nằm ở bốn module chủ dữ liệu (orders, van-chuyen, parties, dispatch), gốc lắp
// ráp ghép — locations không đọc bảng của module nào. Import kèm đuôi .ts.
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, gacTuDem, type MaVuongXoa } from "../../shared/thung-rac-ho-so.ts";

// ---- Đọc dấu (đã dựng) ------------------------------------------------------------------------------------------------------------------------------------------
const DIA_DIEM_DA_XOA = defineSql("locations", "thung_rac_dia_diem_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_loc_location_trash t WHERE t.location_id = ?1) AS co");
/** Địa điểm đang ở dữ liệu đã xoá (có dòng mở). Một truy vấn. */
export async function diaDiemTrongThungRac(db: D1Database, id: string): Promise<boolean> {
  return ((await db.prepare(DIA_DIEM_DA_XOA).bind(id).first<{ co: number }>())?.co ?? 0) !== 0;
}
const MA_DIA_DIEM_DA_XOA = defineSql("locations", "thung_rac_dia_diem_ma_da_xoa", "SELECT t.location_id FROM v_loc_location_trash t");
/** Mọi mã địa điểm đang ở dữ liệu đã xoá — lọc ĐỌC của danh sách địa điểm và ô chọn (dòng `loc_location` giữ nguyên; `v_loc_location_label` vẫn trả tên cho đơn cũ, chuyến cũ). */
export async function maDiaDiemDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(MA_DIA_DIEM_DA_XOA).all<{ location_id: string }>()).results.map((r) => r.location_id));
}
/** Lỗi lô Xoá do địa điểm đã có dòng mở (hai lệnh Xoá cùng lúc — chỉ mục duy nhất một phần của 0203). */
export const laVaDongMoThungRacDiaDiem = (e: unknown): boolean => /UNIQUE constraint failed: loc_location_trash\.location_id/.test(e instanceof Error ? e.message : String(e));

// ---- Lô Xoá, Khôi phục, danh sách (GÓI 3 dựng 2026-12-08) -------------------------------------------------------------------------------------------------------
/**
 * Xoá MỘT bước (ADR-0247 Đ3): «Ngưng dùng» của lô Xoá — đặt `active = 0`; địa điểm đã ngưng sẵn ⇒ khớp 0 dòng (nhật ký `location_updated` đi sau gác bằng `changes() > 0`). Đứng TRƯỚC câu
 * chèn dấu (trigger `xoa_dd_trash_chua_tat` đòi `active = 0`; trigger `xoa_dd_sua_loc_location` chặn câu này khi địa điểm đã ở dữ liệu đã xoá — đua hai lệnh Xoá ⇒ cả lô lui).
 */
const NGUNG_DUNG = defineSql("locations", "thung_rac_dia_diem_ngung_dung", "UPDATE loc_location SET active = 0, updated_at = ?2, updated_by = ?3 WHERE id = ?1 AND active = 1");
export function cauNgungDungKhiXoaDiaDiem(db: D1Database, v: { id: string; at: string; by: string }): D1PreparedStatement {
  return db.prepare(NGUNG_DUNG).bind(v.id, v.at, v.by);
}
/** Chèn dòng dấu MỞ của địa điểm. `lyDo` NULL khi người xoá để trống. Không lính gác «chưa có dòng mở»: lần hai vấp chỉ mục `loc_location_trash_open_uq` ⇒ cả lô lui. */
const CHEN = defineSql(
  "locations",
  "thung_rac_dia_diem_chen",
  `INSERT INTO loc_location_trash (id, location_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
export function cauChenThungRacDiaDiem(db: D1Database, v: { id: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  return db.prepare(CHEN).bind(crypto.randomUUID(), v.id, v.at, v.by, v.lyDo);
}
/** Khôi phục: đóng dòng mở (một lần — trigger `xoa_dd_trash_restore_once`). Không dòng mở ⇒ `changes() = 0`. Dòng địa điểm không đổi: vẫn ngưng dùng. */
const KHOI_PHUC = defineSql(
  "locations",
  "thung_rac_dia_diem_khoi_phuc",
  `UPDATE loc_location_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE location_id = ?1 AND restored_at IS NULL`,
);
export function cauKhoiPhucThungRacDiaDiem(db: D1Database, v: { id: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  return db.prepare(KHOI_PHUC).bind(v.id, v.at, v.by, v.lyDo);
}
export interface DiaDiemTrongThungRacRow { id: string; code: string; name: string; deleted_by: string; deleted_at: string; reason: string | null }
/** Khối «Địa điểm» của trang «Dữ liệu đã xoá»: địa điểm đang có dòng mở, mới xoá trước. `deleted_by` là mã tài khoản — route đổi ra tên qua `ctx.nhanNhanVien`. */
const DANH_SACH = defineSql(
  "locations",
  "thung_rac_dia_diem_danh_sach",
  `SELECT l.id, l.code, l.name, t.deleted_by, t.deleted_at, t.reason
   FROM loc_location_trash t JOIN loc_location l ON l.id = t.location_id
   WHERE t.restored_at IS NULL AND l.purged_at IS NULL
   ORDER BY t.deleted_at DESC, l.code`,
);
export async function danhSachThungRacDiaDiem(db: D1Database): Promise<DiaDiemTrongThungRacRow[]> {
  return (await db.prepare(DANH_SACH).all<DiaDiemTrongThungRacRow>()).results;
}

// ==== ADR-0267 bản một (migration 0237) — «XOÁ» ĐIỂM ĐẾN và KHU VỰC ĐỊA ĐIỂM. Kế hoạch docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md mục B2, B3. Mã = `code`. ====
export interface MaTenTrongThungRacRow { ma: string; ten: string; deleted_by: string; deleted_at: string; reason: string | null }
const DIEM_DEN_DA_XOA = defineSql("locations", "thung_rac_diem_den_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_loc_destination_trash t WHERE t.destination_code = ?1) AS co");
export async function diemDenTrongThungRac(db: D1Database, ma: string): Promise<boolean> {
  return ((await db.prepare(DIEM_DEN_DA_XOA).bind(ma).first<{ co: number }>())?.co ?? 0) !== 0;
}
const DIEM_DEN_MA_DA_XOA = defineSql("locations", "thung_rac_diem_den_ma_da_xoa", "SELECT t.destination_code AS ma FROM v_loc_destination_trash t");
export async function maDiemDenDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(DIEM_DEN_MA_DA_XOA).all<{ ma: string }>()).results.map((r) => r.ma));
}
/** Lỗi lô Xoá do bản ghi đã có dòng mở (hai lệnh Xoá cùng lúc — chỉ mục duy nhất một phần của 0237). */
export const laVaDongMoThungRacDiemDen = (e: unknown): boolean => /UNIQUE constraint failed: loc_destination_trash\.destination_code/.test(e instanceof Error ? e.message : String(e));
const DIEM_DEN_CHEN = defineSql(
  "locations",
  "thung_rac_diem_den_chen",
  `INSERT INTO loc_destination_trash (id, destination_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
const DIEM_DEN_KHOI_PHUC = defineSql(
  "locations",
  "thung_rac_diem_den_khoi_phuc",
  `UPDATE loc_destination_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE destination_code = ?1 AND restored_at IS NULL`,
);
/** Chèn dòng dấu MỞ. `lyDo` NULL khi người xoá để trống. Lần hai vấp chỉ mục ⇒ cả lô lui. */
export function cauChenThungRacDiemDen(db: D1Database, v: { ma: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  return db.prepare(DIEM_DEN_CHEN).bind(crypto.randomUUID(), v.ma, v.at, v.by, v.lyDo);
}
/** Khôi phục: đóng dòng mở (một lần). Không dòng mở ⇒ `changes() = 0`. Bản ghi gốc không đổi: vẫn ở trạng thái nghỉ. */
export function cauKhoiPhucThungRacDiemDen(db: D1Database, v: { ma: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  return db.prepare(DIEM_DEN_KHOI_PHUC).bind(v.ma, v.at, v.by, v.lyDo);
}
/** Xoá MỘT bước (ADR-0267 Đ3): lô Xoá tự đưa bản ghi về trạng thái nghỉ (`active = 0`) TRƯỚC câu chèn dấu; đã nghỉ sẵn ⇒ khớp 0 dòng (nhật ký sửa đi sau gác bằng `changes() > 0`). */
const DIEM_DEN_TAT = defineSql("locations", "thung_rac_diem_den_tat", "UPDATE loc_destination SET active = 0, updated_at = ?2, updated_by = ?3 WHERE code = ?1 AND active = 1");
export function cauTatKhiXoaDiemDen(db: D1Database, v: { ma: string; at: string; by: string }): D1PreparedStatement {
  return db.prepare(DIEM_DEN_TAT).bind(v.ma, v.at, v.by);
}
const DIEM_DEN_DANH_SACH = defineSql(
  "locations",
  "thung_rac_diem_den_danh_sach",
  `SELECT g.code AS ma, g.name AS ten, t.deleted_by, t.deleted_at, t.reason
   FROM loc_destination_trash t JOIN loc_destination g ON g.code = t.destination_code
   WHERE t.restored_at IS NULL AND g.purged_at IS NULL
   ORDER BY t.deleted_at DESC, g.code`,
);
/** Khối của trang «Dữ liệu đã xoá»: bản ghi đang có dòng mở, mới xoá trước. `deleted_by` là mã tài khoản — route đổi ra tên qua `ctx.nhanNhanVien`. */
export async function danhSachThungRacDiemDen(db: D1Database): Promise<MaTenTrongThungRacRow[]> {
  return (await db.prepare(DIEM_DEN_DANH_SACH).all<MaTenTrongThungRacRow>()).results;
}
const KHU_VUC_DA_XOA = defineSql("locations", "thung_rac_khu_vuc_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_loc_zone_trash t WHERE t.zone_code = ?1) AS co");
export async function khuVucTrongThungRac(db: D1Database, ma: string): Promise<boolean> {
  return ((await db.prepare(KHU_VUC_DA_XOA).bind(ma).first<{ co: number }>())?.co ?? 0) !== 0;
}
const KHU_VUC_MA_DA_XOA = defineSql("locations", "thung_rac_khu_vuc_ma_da_xoa", "SELECT t.zone_code AS ma FROM v_loc_zone_trash t");
export async function maKhuVucDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(KHU_VUC_MA_DA_XOA).all<{ ma: string }>()).results.map((r) => r.ma));
}
/** Lỗi lô Xoá do bản ghi đã có dòng mở (hai lệnh Xoá cùng lúc — chỉ mục duy nhất một phần của 0237). */
export const laVaDongMoThungRacKhuVuc = (e: unknown): boolean => /UNIQUE constraint failed: loc_zone_trash\.zone_code/.test(e instanceof Error ? e.message : String(e));
const KHU_VUC_CHEN = defineSql(
  "locations",
  "thung_rac_khu_vuc_chen",
  `INSERT INTO loc_zone_trash (id, zone_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
const KHU_VUC_KHOI_PHUC = defineSql(
  "locations",
  "thung_rac_khu_vuc_khoi_phuc",
  `UPDATE loc_zone_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE zone_code = ?1 AND restored_at IS NULL`,
);
/** Chèn dòng dấu MỞ. `lyDo` NULL khi người xoá để trống. Lần hai vấp chỉ mục ⇒ cả lô lui. */
export function cauChenThungRacKhuVuc(db: D1Database, v: { ma: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  return db.prepare(KHU_VUC_CHEN).bind(crypto.randomUUID(), v.ma, v.at, v.by, v.lyDo);
}
/** Khôi phục: đóng dòng mở (một lần). Không dòng mở ⇒ `changes() = 0`. Bản ghi gốc không đổi: vẫn ở trạng thái nghỉ. */
export function cauKhoiPhucThungRacKhuVuc(db: D1Database, v: { ma: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  return db.prepare(KHU_VUC_KHOI_PHUC).bind(v.ma, v.at, v.by, v.lyDo);
}
/** Xoá MỘT bước (ADR-0267 Đ3): lô Xoá tự đưa bản ghi về trạng thái nghỉ (`active = 0`) TRƯỚC câu chèn dấu; đã nghỉ sẵn ⇒ khớp 0 dòng (nhật ký sửa đi sau gác bằng `changes() > 0`). */
const KHU_VUC_TAT = defineSql("locations", "thung_rac_khu_vuc_tat", "UPDATE loc_zone SET active = 0, updated_at = ?2, updated_by = ?3 WHERE code = ?1 AND active = 1");
export function cauNgungKhiXoaKhuVuc(db: D1Database, v: { ma: string; at: string; by: string }): D1PreparedStatement {
  return db.prepare(KHU_VUC_TAT).bind(v.ma, v.at, v.by);
}
const KHU_VUC_DANH_SACH = defineSql(
  "locations",
  "thung_rac_khu_vuc_danh_sach",
  `SELECT g.code AS ma, g.name AS ten, t.deleted_by, t.deleted_at, t.reason
   FROM loc_zone_trash t JOIN loc_zone g ON g.code = t.zone_code
   WHERE t.restored_at IS NULL AND g.purged_at IS NULL
   ORDER BY t.deleted_at DESC, g.code`,
);
/** Khối của trang «Dữ liệu đã xoá»: bản ghi đang có dòng mở, mới xoá trước. `deleted_by` là mã tài khoản — route đổi ra tên qua `ctx.nhanNhanVien`. */
export async function danhSachThungRacKhuVuc(db: D1Database): Promise<MaTenTrongThungRacRow[]> {
  return (await db.prepare(KHU_VUC_DANH_SACH).all<MaTenTrongThungRacRow>()).results;
}

/**
 * Địa điểm mang điểm đến ?1 — MỌI địa điểm, kể cả đã ngưng dùng và đã xoá (siết so với ADR, đúng tiền lệ «thứ dùng nó đang ở dữ liệu đã xoá vẫn cản»: địa điểm khôi phục sẽ trỏ một
 * điểm đến đã xoá).
 */
export const DEM_DDEN_DIA_DIEM = "(SELECT count(*) FROM loc_location l WHERE l.destination_code = ?1)";
const VUONG_DDEN = defineSql("locations", "xoa_diem_den_vuong", cauDemVuongMau([["dden_dia_diem", DEM_DDEN_DIA_DIEM]]));
const GAC_DDEN = defineSql("locations", "xoa_diem_den_gac_dia_diem", gacTuDem("dden_dia_diem", DEM_DDEN_DIA_DIEM));
export async function demVuongDiemDenLocations(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  return { dden_dia_diem: (await db.prepare(VUONG_DDEN).bind(ma).first<{ dden_dia_diem: number }>())?.dden_dia_diem ?? 0 };
}
export function cauGacDiemDenLocations(db: D1Database, ma: string): D1PreparedStatement[] {
  return [db.prepare(GAC_DDEN).bind(ma)];
}
/** Địa điểm mang khu vực ?1 — MỌI địa điểm, kể cả đã xoá: CÙNG điều kiện với trigger `loc_zone_con_dia_diem` (0164), nên đếm 0 thì bước «ngưng» của lô Xoá không vấp trigger đó. */
export const DEM_KV_DIA_DIEM = "(SELECT count(*) FROM loc_location l WHERE l.zone_code = ?1)";
/** CHỈ ĐẾM (tập con của `DEM_KV_DIA_DIEM`): trong đó bao nhiêu địa điểm đang ở dữ liệu đã xoá — câu 409 nêu riêng. */
export const DEM_KV_DIA_DIEM_DA_XOA = "(SELECT count(*) FROM loc_location l JOIN v_loc_location_trash x ON x.location_id = l.id WHERE l.zone_code = ?1)";
const VUONG_KV = defineSql("locations", "xoa_khu_vuc_vuong", cauDemVuongMau([["kv_dia_diem", DEM_KV_DIA_DIEM], ["kv_dia_diem_da_xoa", DEM_KV_DIA_DIEM_DA_XOA]]));
const GAC_KV = defineSql("locations", "xoa_khu_vuc_gac_dia_diem", gacTuDem("kv_dia_diem", DEM_KV_DIA_DIEM));
/** Điều kiện chặn XOÁ KHU VỰC (ADR-0267 Đ2; siết: đếm cả địa điểm đã xoá). CHỈ gốc lắp ráp gọi. */
export async function demVuongKhuVuc(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  const r = await db.prepare(VUONG_KV).bind(ma).first<{ kv_dia_diem: number; kv_dia_diem_da_xoa: number }>();
  return { kv_dia_diem: r?.kv_dia_diem ?? 0, kv_dia_diem_da_xoa: r?.kv_dia_diem_da_xoa ?? 0 };
}
export function cauGacKhuVuc(db: D1Database, ma: string): D1PreparedStatement[] {
  return [db.prepare(GAC_KV).bind(ma)];
}
