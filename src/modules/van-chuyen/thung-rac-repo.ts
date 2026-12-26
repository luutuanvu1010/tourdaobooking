// TỆP SQL NGHIÊM của van-chuyen cho «XOÁ» XE VÀ GIẤY TỜ XE (ADR-0247; migration 0203 — bảng vc_vehicle_trash, vc_vehicle_document_trash và view của chúng), kèm phần «còn vướng» của
// ĐỊA ĐIỂM thuộc van-chuyen (điểm dừng của chuyến, mẫu chặng, đề nghị chuyển khách). Mọi câu qua `defineSql` (câu TĨNH, tham số ?N, bài EXPLAIN — STRICT của src/architecture.test.ts).
// GÓI NỀN (2026-12-08) dựng bốn hàm ĐỌC dấu (gốc lắp ráp dùng cho cổng ghi `ctx.chanGhiCauHinhDaXoa` và tập mã đã xoá) và hai hàm dịch lỗi chỉ mục; GÓI 1 (Vận chuyển) điền phần còn lại
// đúng chữ ký đã chốt (kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt»). Câu ghi trả CHƯA CHẠY — route ghép nhật ký vào cùng lô. Import kèm đuôi .ts.
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, gacTuDem, type MaVuongXoa } from "../../shared/thung-rac-ho-so.ts";

// ---- Đọc dấu (đã dựng) ------------------------------------------------------------------------------------------------------------------------------------------
const XE_DA_XOA = defineSql("van-chuyen", "thung_rac_xe_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_vc_vehicle_trash t WHERE t.vehicle_id = ?1) AS co");
/** Xe đang ở dữ liệu đã xoá (có dòng mở). Một truy vấn. */
export async function xeTrongThungRac(db: D1Database, id: string): Promise<boolean> {
  return ((await db.prepare(XE_DA_XOA).bind(id).first<{ co: number }>())?.co ?? 0) !== 0;
}
const MA_XE_DA_XOA = defineSql("van-chuyen", "thung_rac_xe_ma_da_xoa", "SELECT t.vehicle_id FROM v_vc_vehicle_trash t");
/** Mọi mã xe đang ở dữ liệu đã xoá — lọc ĐỌC của danh sách xe (dòng `vc_vehicle` giữ nguyên; biển số vẫn tra được cho chuyến cũ, bảng kê). */
export async function maXeDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(MA_XE_DA_XOA).all<{ vehicle_id: string }>()).results.map((r) => r.vehicle_id));
}
const GIAY_TO_XE_DA_XOA = defineSql("van-chuyen", "thung_rac_giay_to_xe_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_vc_vehicle_document_trash t WHERE t.vehicle_document_id = ?1) AS co");
/** Dòng giấy tờ xe đang ở dữ liệu đã xoá. `id` = mã DÒNG giấy tờ. */
export async function giayToXeTrongThungRac(db: D1Database, id: string): Promise<boolean> {
  return ((await db.prepare(GIAY_TO_XE_DA_XOA).bind(id).first<{ co: number }>())?.co ?? 0) !== 0;
}
const MA_GIAY_TO_XE_DA_XOA = defineSql("van-chuyen", "thung_rac_giay_to_xe_ma_da_xoa", "SELECT t.vehicle_document_id FROM v_vc_vehicle_document_trash t");
/** Mọi mã dòng giấy tờ xe đang ở dữ liệu đã xoá — lọc ĐỌC của lịch sử giấy tờ xe. */
export async function maGiayToXeDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(MA_GIAY_TO_XE_DA_XOA).all<{ vehicle_document_id: string }>()).results.map((r) => r.vehicle_document_id));
}
/** Lỗi lô Xoá do bản ghi đã có dòng mở (hai lệnh Xoá cùng lúc — chỉ mục duy nhất một phần của 0203). */
export const laVaDongMoThungRacXe = (e: unknown): boolean => /UNIQUE constraint failed: vc_vehicle_trash\.vehicle_id/.test(e instanceof Error ? e.message : String(e));
export const laVaDongMoThungRacGiayToXe = (e: unknown): boolean => /UNIQUE constraint failed: vc_vehicle_document_trash\.vehicle_document_id/.test(e instanceof Error ? e.message : String(e));

// ADR-0247 Đ5 (sửa theo người kiểm độc lập 2026-12-08): xe đã xoá KHÔNG giữ chỗ biển số. Xe đã xoá luôn đã ngừng dùng, và luật có sẵn (chỉ mục vc_vehicle_plate_open_uq,
// `plateHolder`) chỉ đòi biển số duy nhất trong xe CHƯA ngừng dùng — xe bán đi rồi đăng ký lại cùng biển là có thật. Số khung vẫn giữ chỗ nhờ `chassisHolder` (mọi xe).

// ---- Ghi dấu, khôi phục, danh sách (GÓI 1) ------------------------------------------------------------------------------------------------------------------------
/**
 * Xoá MỘT bước (ADR-0247 Đ3): «Ngừng dùng» xe của lô Xoá — đặt `status = 'retired'` và ngày kết thúc `homNay` (không trước ngày bắt đầu: CHECK của 0033 đòi `valid_to_date >= valid_from_date`;
 * cùng luật với `kiemSuaXe` khi người dùng chọn «Ngừng dùng»). Xe đã ngừng sẵn ⇒ khớp 0 dòng (nhật ký `vehicle_updated` đi sau gác bằng `changes() > 0`). Đứng TRƯỚC câu chèn dấu (trigger
 * `vc_vehicle_trash_chua_tat` đòi xe đã ngừng; `vc_vehicle_trip_retire` của 0042 làm đổ lô khi xe còn chuyến chưa kết thúc).
 */
const NGUNG_DUNG = defineSql(
  "van-chuyen",
  "thung_rac_xe_ngung_dung",
  `UPDATE vc_vehicle SET status = 'retired', valid_to_date = max(?2, valid_from_date), updated_at = ?3, updated_by = ?4
   WHERE id = ?1 AND status <> 'retired'`,
);
export function cauNgungDungKhiXoaXe(db: D1Database, v: { id: string; homNay: string; at: string; by: string }): D1PreparedStatement {
  return db.prepare(NGUNG_DUNG).bind(v.id, v.homNay, v.at, v.by);
}
const CHEN_XE = defineSql(
  "van-chuyen",
  "thung_rac_xe_chen",
  `INSERT INTO vc_vehicle_trash (id, vehicle_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
/** Chèn dòng dấu MỞ của xe. `lyDo` NULL khi người xoá để trống. Không lính gác «chưa có dòng mở»: lần hai vấp chỉ mục ⇒ cả lô lui (`laVaDongMoThungRacXe`). */
export function cauChenThungRacXe(db: D1Database, v: { id: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  return db.prepare(CHEN_XE).bind(crypto.randomUUID(), v.id, v.at, v.by, v.lyDo);
}
const KHOI_PHUC_XE = defineSql(
  "van-chuyen",
  "thung_rac_xe_khoi_phuc",
  `UPDATE vc_vehicle_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE vehicle_id = ?1 AND restored_at IS NULL`,
);
/** Khôi phục: đóng dòng mở (một lần). Không dòng mở ⇒ `changes() = 0`. Dòng xe không đổi: vẫn ngừng dùng. */
export function cauKhoiPhucThungRacXe(db: D1Database, v: { id: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  return db.prepare(KHOI_PHUC_XE).bind(v.id, v.at, v.by, v.lyDo);
}
export interface XeTrongThungRacRow { id: string; plate_number: string; name: string; deleted_by: string; deleted_at: string; reason: string | null }
const DANH_SACH_XE = defineSql(
  "van-chuyen",
  "thung_rac_xe_danh_sach",
  `SELECT v.id, v.plate_number, v.name, t.deleted_by, t.deleted_at, t.reason
   FROM vc_vehicle_trash t JOIN vc_vehicle v ON v.id = t.vehicle_id
   WHERE t.restored_at IS NULL AND v.purged_at IS NULL
   ORDER BY t.deleted_at DESC, v.plate_key, v.id`,
);
/** Khối «Xe» của trang «Dữ liệu đã xoá»: xe đang có dòng mở, mới xoá trước. `deleted_by` là mã tài khoản — route đổi ra tên qua `ctx.nhanNhanVien`. */
export async function danhSachThungRacXe(db: D1Database): Promise<XeTrongThungRacRow[]> {
  return (await db.prepare(DANH_SACH_XE).all<XeTrongThungRacRow>()).results;
}
const CHEN_GIAY_TO = defineSql(
  "van-chuyen",
  "thung_rac_giay_to_xe_chen",
  `INSERT INTO vc_vehicle_document_trash (id, vehicle_document_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
/** Chèn dòng dấu MỞ của một dòng giấy tờ xe (dòng phải ĐÃ HUỶ — dòng hiện hành thì lô Xoá đặt `voidVehicleDocStatement` có sẵn TRƯỚC câu này). */
export function cauChenThungRacGiayToXe(db: D1Database, v: { id: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  return db.prepare(CHEN_GIAY_TO).bind(crypto.randomUUID(), v.id, v.at, v.by, v.lyDo);
}
const KHOI_PHUC_GIAY_TO = defineSql(
  "van-chuyen",
  "thung_rac_giay_to_xe_khoi_phuc",
  `UPDATE vc_vehicle_document_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE vehicle_document_id = ?1 AND restored_at IS NULL`,
);
/** Khôi phục: đóng dòng mở; dòng giấy tờ giữ nguyên (đã huỷ) — trở về như một dòng đã huỷ trong lịch sử, không thành hiện hành (ADR-0247 Đ3). */
export function cauKhoiPhucThungRacGiayToXe(db: D1Database, v: { id: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  return db.prepare(KHOI_PHUC_GIAY_TO).bind(v.id, v.at, v.by, v.lyDo);
}
export interface GiayToXeTrongThungRacRow {
  id: string; vehicle_id: string; plate_number: string; type_name: string; expiry_date: string | null; deleted_by: string; deleted_at: string; reason: string | null;
}
const DANH_SACH_GIAY_TO = defineSql(
  "van-chuyen",
  "thung_rac_giay_to_xe_danh_sach",
  `SELECT d.id, d.vehicle_id, v.plate_number, k.name AS type_name, d.expiry_date, t.deleted_by, t.deleted_at, t.reason
   FROM vc_vehicle_document_trash t JOIN vc_vehicle_document d ON d.id = t.vehicle_document_id JOIN vc_vehicle v ON v.id = d.vehicle_id
     JOIN vc_vehicle_document_type k ON k.code = d.document_type_code
   WHERE t.restored_at IS NULL AND d.purged_at IS NULL AND NOT EXISTS (SELECT 1 FROM vc_vehicle_trash x WHERE x.vehicle_id = d.vehicle_id AND x.restored_at IS NULL)
   ORDER BY t.deleted_at DESC, v.plate_key, d.id`,
);
/**
 * Khối «Giấy tờ xe» của trang «Dữ liệu đã xoá». Giấy tờ của xe ĐÃ XOÁ không có dòng ở đây (ẩn theo xe — Đ5): kể cả dòng đã xoá riêng TRƯỚC khi xe bị xoá — khôi phục xe thì nó hiện lại ở đây.
 */
export async function danhSachThungRacGiayToXe(db: D1Database): Promise<GiayToXeTrongThungRacRow[]> {
  return (await db.prepare(DANH_SACH_GIAY_TO).all<GiayToXeTrongThungRacRow>()).results;
}

// ---- «Còn vướng» (GÓI 1) — câu đếm và câu gác dựng từ CÙNG hằng (bài src/thung-rac-ho-so-cau-gac.test.ts so từng chữ) --------------------------------------------
/** Xe còn chuyến chưa kết thúc — CÙNG điều kiện với trigger `vc_vehicle_trip_retire` (0042), nên đếm 0 thì bước «Ngừng dùng» của lô không vấp trigger đó. ?1 = mã xe. */
export const DEM_XE_CHUYEN_CHUA_XONG = "(SELECT count(*) FROM vc_trip t WHERE t.vehicle_id = ?1 AND t.status IN ('PLANNED', 'RUNNING'))";
/** Khung bận của xe chưa rút còn ở phía trước (kết thúc sau `?2` = giờ máy chủ ISO; `end_at` cùng khuôn ISO UTC của 0071, so chuỗi). Khung đã qua ở lại lịch sử. */
export const DEM_XE_KHUNG_BAN = "(SELECT count(*) FROM vc_unavailability u WHERE u.subject = 'VEHICLE' AND u.vehicle_id = ?1 AND u.withdrawn_at IS NULL AND u.end_at > ?2)";
const VUONG_XE = defineSql("van-chuyen", "xoa_xe_vuong", cauDemVuongMau([["xe_chuyen_chua_xong", DEM_XE_CHUYEN_CHUA_XONG], ["xe_khung_ban", DEM_XE_KHUNG_BAN]]));
const GAC_XE_CHUYEN = defineSql("van-chuyen", "xoa_xe_gac_chuyen", gacTuDem("xe_chuyen_chua_xong", DEM_XE_CHUYEN_CHUA_XONG));
const GAC_XE_KHUNG = defineSql("van-chuyen", "xoa_xe_gac_khung_ban", gacTuDem("xe_khung_ban", DEM_XE_KHUNG_BAN));
/**
 * Điều kiện chặn XOÁ XE (ADR-0247 Đ4): `xe_chuyen_chua_xong` (chuyến PLANNED / RUNNING của xe), `xe_khung_ban` (khung bận chưa rút còn ở tương lai so với `bayGio`). CHỈ gốc lắp ráp gọi.
 * `homNay` không dùng (chữ ký chung của các hàm vướng).
 */
export async function demVuongXe(db: D1Database, id: string, homNay: string, bayGio: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  void homNay;
  const r = await db.prepare(VUONG_XE).bind(id, bayGio).first<{ xe_chuyen_chua_xong: number; xe_khung_ban: number }>();
  return { xe_chuyen_chua_xong: r?.xe_chuyen_chua_xong ?? 0, xe_khung_ban: r?.xe_khung_ban ?? 0 };
}
export function cauGacXe(db: D1Database, id: string, homNay: string, bayGio: string): D1PreparedStatement[] {
  void homNay;
  return [db.prepare(GAC_XE_CHUYEN).bind(id), db.prepare(GAC_XE_KHUNG).bind(id, bayGio)];
}

/** Điểm dừng của chuyến chưa kết thúc ở địa điểm ?1 — đếm theo CHUYẾN (câu 409 nói «N chuyến xe»). */
export const DEM_DD_DIEM_DUNG = "(SELECT count(DISTINCT s.trip_id) FROM vc_trip_stop s JOIN vc_trip t ON t.id = s.trip_id WHERE s.location_id = ?1 AND t.status IN ('PLANNED', 'RUNNING'))";
/**
 * Mẫu chặng lấy địa điểm ?1 làm nơi trả sẵn: bản HIỆN HÀNH của mỗi mã dịch vụ (`valid_from_at` lớn nhất ≤ `?2` — cùng định nghĩa `leg_template_current_all`) VÀ bản hẹn áp sau `?2` (hôm nay
 * route chỉ ghi bản áp ngay, nhưng bản hẹn trước sẽ thành hiện hành mà vẫn trỏ địa điểm đã xoá). Đếm theo DỊCH VỤ (câu 409 nói «N dịch vụ»).
 */
export const DEM_DD_MAU_CHANG = `(SELECT count(DISTINCT t.code) FROM vc_leg_template t WHERE t.default_dropoff_location_id = ?1
  AND (t.valid_from_at > ?2 OR t.valid_from_at = (SELECT max(m.valid_from_at) FROM vc_leg_template m WHERE m.code = t.code AND m.valid_from_at <= ?2)))`;
/** Đề nghị chuyển khách còn chờ hẹn gặp ở địa điểm ?1: Chờ (PENDING) và Leo thang (ESCALATED — người duyệt vẫn chốt được, khách vẫn tới nơi gặp đó). */
export const DEM_DD_DE_NGHI_CHUYEN = "(SELECT count(*) FROM vc_transfer_request r WHERE r.meet_location_id = ?1 AND r.status IN ('PENDING', 'ESCALATED'))";
const VUONG_DD = defineSql("van-chuyen", "xoa_dia_diem_vuong",
  cauDemVuongMau([["dd_diem_dung", DEM_DD_DIEM_DUNG], ["dd_mau_chang", DEM_DD_MAU_CHANG], ["dd_de_nghi_chuyen", DEM_DD_DE_NGHI_CHUYEN]]));
const GAC_DD_DIEM_DUNG = defineSql("van-chuyen", "xoa_dia_diem_gac_diem_dung", gacTuDem("dd_diem_dung", DEM_DD_DIEM_DUNG));
const GAC_DD_MAU_CHANG = defineSql("van-chuyen", "xoa_dia_diem_gac_mau_chang", gacTuDem("dd_mau_chang", DEM_DD_MAU_CHANG));
const GAC_DD_DE_NGHI = defineSql("van-chuyen", "xoa_dia_diem_gac_de_nghi", gacTuDem("dd_de_nghi_chuyen", DEM_DD_DE_NGHI_CHUYEN));
/**
 * Điều kiện chặn XOÁ ĐỊA ĐIỂM — phần của van-chuyen (ADR-0247 Đ4, Đ7 — bảng vc_* trỏ địa điểm KHÔNG có trigger, phần này cùng cổng ghi là lớp chặn): `dd_diem_dung`, `dd_mau_chang`,
 * `dd_de_nghi_chuyen`. `id` = mã địa điểm. CHỈ gốc lắp ráp gọi. `homNay` không dùng.
 */
export async function demVuongDiaDiemVanChuyen(db: D1Database, id: string, homNay: string, bayGio: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  void homNay;
  const r = await db.prepare(VUONG_DD).bind(id, bayGio).first<{ dd_diem_dung: number; dd_mau_chang: number; dd_de_nghi_chuyen: number }>();
  return { dd_diem_dung: r?.dd_diem_dung ?? 0, dd_mau_chang: r?.dd_mau_chang ?? 0, dd_de_nghi_chuyen: r?.dd_de_nghi_chuyen ?? 0 };
}
export function cauGacDiaDiemVanChuyen(db: D1Database, id: string, homNay: string, bayGio: string): D1PreparedStatement[] {
  void homNay;
  return [db.prepare(GAC_DD_DIEM_DUNG).bind(id), db.prepare(GAC_DD_MAU_CHANG).bind(id, bayGio), db.prepare(GAC_DD_DE_NGHI).bind(id)];
}

// ==== ADR-0267 bản một (migration 0237) — «XOÁ» CHUYẾN XE và phần «còn vướng» của ĐIỂM ĐẾN thuộc van-chuyen. Kế hoạch docs/superpowers/plans/2026-12-11-phu-not-nut-xoa-ban-mot.md
// mục B1, B2. Máy chủ KHÔNG tự huỷ chuyến (Đ3): không có câu «về trạng thái nghỉ»; trigger `vc_trip_trash_chua_tat` chỉ nhận chuyến đã huỷ hoặc đã kết thúc. Lô Xoá KHÔNG sửa `vc_trip`
// nên không cần dấu lệnh `last_cmd_id`. ====
const CHUYEN_DA_XOA = defineSql("van-chuyen", "thung_rac_chuyen_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_vc_trip_trash t WHERE t.trip_id = ?1) AS co");
export async function chuyenTrongThungRac(db: D1Database, ma: string): Promise<boolean> {
  return ((await db.prepare(CHUYEN_DA_XOA).bind(ma).first<{ co: number }>())?.co ?? 0) !== 0;
}
const CHUYEN_MA_DA_XOA = defineSql("van-chuyen", "thung_rac_chuyen_ma_da_xoa", "SELECT t.trip_id AS ma FROM v_vc_trip_trash t");
export async function maChuyenDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(CHUYEN_MA_DA_XOA).all<{ ma: string }>()).results.map((r) => r.ma));
}
/** Lỗi lô Xoá do bản ghi đã có dòng mở (hai lệnh Xoá cùng lúc — chỉ mục duy nhất một phần của 0237). */
export const laVaDongMoThungRacChuyen = (e: unknown): boolean => /UNIQUE constraint failed: vc_trip_trash\.trip_id/.test(e instanceof Error ? e.message : String(e));
const CHUYEN_CHEN = defineSql(
  "van-chuyen",
  "thung_rac_chuyen_chen",
  `INSERT INTO vc_trip_trash (id, trip_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
const CHUYEN_KHOI_PHUC = defineSql(
  "van-chuyen",
  "thung_rac_chuyen_khoi_phuc",
  `UPDATE vc_trip_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE trip_id = ?1 AND restored_at IS NULL`,
);
/** Chèn dòng dấu MỞ. `lyDo` NULL khi người xoá để trống. Lần hai vấp chỉ mục ⇒ cả lô lui. */
export function cauChenThungRacChuyen(db: D1Database, v: { ma: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  return db.prepare(CHUYEN_CHEN).bind(crypto.randomUUID(), v.ma, v.at, v.by, v.lyDo);
}
/** Khôi phục: đóng dòng mở (một lần). Không dòng mở ⇒ `changes() = 0`. Bản ghi gốc không đổi: vẫn ở trạng thái nghỉ. */
export function cauKhoiPhucThungRacChuyen(db: D1Database, v: { ma: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  return db.prepare(CHUYEN_KHOI_PHUC).bind(v.ma, v.at, v.by, v.lyDo);
}
export interface ChuyenTrongThungRacRow { id: string; code: string; service_date: string; plate_number: string; status: string; deleted_by: string; deleted_at: string; reason: string | null }
const CHUYEN_DANH_SACH = defineSql(
  "van-chuyen",
  "thung_rac_chuyen_danh_sach",
  `SELECT c.id, c.code, c.service_date, v.plate_number, c.status, t.deleted_by, t.deleted_at, t.reason
   FROM vc_trip_trash t JOIN vc_trip c ON c.id = t.trip_id JOIN vc_vehicle v ON v.id = c.vehicle_id
   WHERE t.restored_at IS NULL AND c.purged_at IS NULL
   ORDER BY t.deleted_at DESC, c.service_date DESC, c.code`,
);
/** Khối «Chuyến xe» của trang «Dữ liệu đã xoá». Biển số đọc theo mã xe, không lọc xe đã xoá (lịch sử giữ tên). */
export async function danhSachThungRacChuyen(db: D1Database): Promise<ChuyenTrongThungRacRow[]> {
  return (await db.prepare(CHUYEN_DANH_SACH).all<ChuyenTrongThungRacRow>()).results;
}

/** Suất khách còn MỞ chưa xong của chuyến ?1 (đang chờ đón hoặc đang trên xe) — cùng vế với trigger `vc_trip_end_requires_settled` (0042). */
export const DEM_CX_CON_KHACH = "(SELECT count(*) FROM vc_trip_allocation a WHERE a.trip_id = ?1 AND a.kind = 'PASSENGER' AND a.valid_to_at IS NULL AND a.status IN ('WAITING', 'BOARDED'))";
/**
 * Kế hoạch E-1 phương án (a): chuyến có BẤT KỲ dòng chi phí nào, kể cả đã ghi ngược hết, thì không xoá được — bảng kê tiền xe và tháng đã khoá giữ đủ từng dòng (mã không có khái niệm
 * «quyết toán» cho tiền xe; ADR-0267 Đ2 viết «chưa quyết toán», ở đây chỉ siết).
 */
export const DEM_CX_TIEN_XE = "(SELECT count(*) FROM vc_trip_cost_line c WHERE c.trip_id = ?1)";
/** Đề nghị chuyển khách còn chờ (PENDING, ESCALATED) có chuyến ?1 là chuyến đi hoặc chuyến đến (siết thêm so với ADR — kế hoạch B1 (c)). */
export const DEM_CX_DE_NGHI_CHUYEN = "(SELECT count(*) FROM vc_transfer_request r WHERE (r.from_trip_id = ?1 OR r.to_trip_id = ?1) AND r.status IN ('PENDING', 'ESCALATED'))";
const VUONG_CX = defineSql("van-chuyen", "xoa_chuyen_vuong",
  cauDemVuongMau([["cx_con_khach", DEM_CX_CON_KHACH], ["cx_tien_xe", DEM_CX_TIEN_XE], ["cx_de_nghi_chuyen", DEM_CX_DE_NGHI_CHUYEN]]));
const GAC_CX_KHACH = defineSql("van-chuyen", "xoa_chuyen_gac_khach", gacTuDem("cx_con_khach", DEM_CX_CON_KHACH));
const GAC_CX_TIEN = defineSql("van-chuyen", "xoa_chuyen_gac_tien_xe", gacTuDem("cx_tien_xe", DEM_CX_TIEN_XE));
const GAC_CX_DE_NGHI = defineSql("van-chuyen", "xoa_chuyen_gac_de_nghi", gacTuDem("cx_de_nghi_chuyen", DEM_CX_DE_NGHI_CHUYEN));
/** Điều kiện chặn XOÁ CHUYẾN XE (ADR-0267 Đ2): `cx_con_khach`, `cx_tien_xe`, `cx_de_nghi_chuyen`. `id` = mã chuyến. CHỈ gốc lắp ráp gọi. `homNay`, `bayGio` không dùng. */
export async function demVuongChuyen(db: D1Database, id: string, homNay: string, bayGio: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  void homNay; void bayGio;
  const r = await db.prepare(VUONG_CX).bind(id).first<{ cx_con_khach: number; cx_tien_xe: number; cx_de_nghi_chuyen: number }>();
  return { cx_con_khach: r?.cx_con_khach ?? 0, cx_tien_xe: r?.cx_tien_xe ?? 0, cx_de_nghi_chuyen: r?.cx_de_nghi_chuyen ?? 0 };
}
export function cauGacChuyen(db: D1Database, id: string, homNay: string, bayGio: string): D1PreparedStatement[] {
  void homNay; void bayGio;
  return [GAC_CX_KHACH, GAC_CX_TIEN, GAC_CX_DE_NGHI].map((sql) => db.prepare(sql).bind(id));
}

/** Chuyến chưa kết thúc (PLANNED, RUNNING) mang điểm đến ?1 — phần của van-chuyen trong Xoá ĐIỂM ĐẾN (siết thêm so với ADR — kế hoạch B2). */
export const DEM_DDEN_CHUYEN_CHUA_XONG = "(SELECT count(*) FROM vc_trip t WHERE t.destination_code = ?1 AND t.status IN ('PLANNED', 'RUNNING'))";
const VUONG_DDEN = defineSql("van-chuyen", "xoa_diem_den_vuong", cauDemVuongMau([["dden_chuyen_chua_xong", DEM_DDEN_CHUYEN_CHUA_XONG]]));
const GAC_DDEN = defineSql("van-chuyen", "xoa_diem_den_gac_chuyen", gacTuDem("dden_chuyen_chua_xong", DEM_DDEN_CHUYEN_CHUA_XONG));
export async function demVuongDiemDenVanChuyen(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  return { dden_chuyen_chua_xong: (await db.prepare(VUONG_DDEN).bind(ma).first<{ dden_chuyen_chua_xong: number }>())?.dden_chuyen_chua_xong ?? 0 };
}
export function cauGacDiemDenVanChuyen(db: D1Database, ma: string): D1PreparedStatement[] {
  return [db.prepare(GAC_DDEN).bind(ma)];
}
