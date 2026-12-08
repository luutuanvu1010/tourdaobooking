// TỆP SQL NGHIÊM của van-chuyen cho «XOÁ» XE VÀ GIẤY TỜ XE (ADR-0247; migration 0203 — bảng vc_vehicle_trash, vc_vehicle_document_trash và view của chúng), kèm phần «còn vướng» của
// ĐỊA ĐIỂM thuộc van-chuyen (điểm dừng của chuyến, mẫu chặng, đề nghị chuyển khách). Mọi câu qua `defineSql` (câu TĨNH, tham số ?N, bài EXPLAIN — STRICT của src/architecture.test.ts).
// GÓI NỀN (2026-12-08) dựng: bốn hàm ĐỌC dấu (gốc lắp ráp dùng cho cổng ghi `ctx.chanGhiCauHinhDaXoa` và tập mã đã xoá) và hai hàm dịch lỗi chỉ mục. Mọi hàm còn lại là KHUNG có
// chữ ký đã chốt (kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt») — ném `chua_dung:` ⇒ router trả 503 (từ chối kín); GÓI 1 (Vận chuyển)
// điền thân, KHÔNG đổi tên, KHÔNG đổi chữ ký (src/index.ts và route đã nối sẵn). Câu ghi trả CHƯA CHẠY — route ghép nhật ký vào cùng lô. Import kèm đuôi .ts.
import { defineSql } from "../../shared/sql-registry.ts";
import type { MaVuongXoa } from "../../shared/thung-rac-ho-so.ts";

const chuaDung = (ten: string): never => {
  throw new Error(`chua_dung:van-chuyen.${ten}`);
};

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

// ---- KHUNG — GÓI 1 điền (chữ ký đã chốt) -----------------------------------------------------------------------------------------------------------------------
/**
 * Xoá MỘT bước (ADR-0247 Đ3): «Ngừng dùng» xe của lô Xoá — đặt `status = 'retired'` và ngày kết thúc `homNay`; xe đã ngừng sẵn ⇒ khớp 0 dòng (nhật ký `vehicle_updated` đi sau gác bằng
 * `changes() > 0`). Đứng TRƯỚC câu chèn dấu (trigger `vc_vehicle_trash_chua_tat` đòi xe đã ngừng; `vc_vehicle_trip_retire` của 0042 làm đổ lô khi xe còn chuyến chưa kết thúc).
 */
export function cauNgungDungKhiXoaXe(db: D1Database, v: { id: string; homNay: string; at: string; by: string }): D1PreparedStatement {
  void db; void v;
  return chuaDung("cauNgungDungKhiXoaXe");
}
/** Chèn dòng dấu MỞ của xe. `lyDo` NULL khi người xoá để trống. Không lính gác «chưa có dòng mở»: lần hai vấp chỉ mục ⇒ cả lô lui (`laVaDongMoThungRacXe`). */
export function cauChenThungRacXe(db: D1Database, v: { id: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  void db; void v;
  return chuaDung("cauChenThungRacXe");
}
/** Khôi phục: đóng dòng mở (một lần). Không dòng mở ⇒ `changes() = 0`. Dòng xe không đổi: vẫn ngừng dùng. */
export function cauKhoiPhucThungRacXe(db: D1Database, v: { id: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  void db; void v;
  return chuaDung("cauKhoiPhucThungRacXe");
}
export interface XeTrongThungRacRow { id: string; plate_number: string; name: string; deleted_by: string; deleted_at: string; reason: string | null }
/** Khối «Xe» của trang «Dữ liệu đã xoá»: xe đang có dòng mở, mới xoá trước. `deleted_by` là mã tài khoản — route đổi ra tên qua `ctx.nhanNhanVien`. */
export async function danhSachThungRacXe(db: D1Database): Promise<XeTrongThungRacRow[]> {
  void db;
  return chuaDung("danhSachThungRacXe");
}
/** Chèn dòng dấu MỞ của một dòng giấy tờ xe (dòng phải ĐÃ HUỶ — dòng hiện hành thì lô Xoá đặt `voidVehicleDocStatement` có sẵn TRƯỚC câu này). */
export function cauChenThungRacGiayToXe(db: D1Database, v: { id: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  void db; void v;
  return chuaDung("cauChenThungRacGiayToXe");
}
export function cauKhoiPhucThungRacGiayToXe(db: D1Database, v: { id: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  void db; void v;
  return chuaDung("cauKhoiPhucThungRacGiayToXe");
}
export interface GiayToXeTrongThungRacRow {
  id: string; vehicle_id: string; plate_number: string; type_name: string; expiry_date: string | null; deleted_by: string; deleted_at: string; reason: string | null;
}
/** Khối «Giấy tờ xe» của trang «Dữ liệu đã xoá». Giấy tờ của xe ĐÃ XOÁ không có dòng riêng ở đây (ẩn theo xe — Đ5; trigger 0203 không cho chúng nhận dấu). */
export async function danhSachThungRacGiayToXe(db: D1Database): Promise<GiayToXeTrongThungRacRow[]> {
  void db;
  return chuaDung("danhSachThungRacGiayToXe");
}
/**
 * Điều kiện chặn XOÁ XE (ADR-0247 Đ4): `xe_chuyen_chua_xong` (chuyến PLANNED / RUNNING của xe), `xe_khung_ban` (khung bận chưa rút còn ở tương lai so với `bayGio`). Câu đếm và câu
 * gác dựng từ CÙNG hằng biểu thức (`cauDemVuongMau` / `gacTuDem` của src/shared/thung-rac-ho-so.ts; bài so đôi src/thung-rac-ho-so-cau-gac.test.ts). CHỈ gốc lắp ráp gọi.
 */
export async function demVuongXe(db: D1Database, id: string, homNay: string, bayGio: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  void db; void id; void homNay; void bayGio;
  return chuaDung("demVuongXe");
}
export function cauGacXe(db: D1Database, id: string, homNay: string, bayGio: string): D1PreparedStatement[] {
  void db; void id; void homNay; void bayGio;
  return chuaDung("cauGacXe");
}
/**
 * Điều kiện chặn XOÁ ĐỊA ĐIỂM — phần của van-chuyen (ADR-0247 Đ4, Đ7 — bảng vc_* trỏ địa điểm KHÔNG có trigger, phần này cùng cổng ghi là lớp chặn): `dd_diem_dung` (điểm dừng của chuyến
 * PLANNED / RUNNING), `dd_mau_chang` (mẫu chặng hiện hành lấy địa điểm làm nơi trả sẵn), `dd_de_nghi_chuyen` (đề nghị chuyển khách PENDING hẹn gặp ở đó). `id` = mã địa điểm. CHỈ gốc lắp ráp gọi.
 */
export async function demVuongDiaDiemVanChuyen(db: D1Database, id: string, homNay: string, bayGio: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  void db; void id; void homNay; void bayGio;
  return chuaDung("demVuongDiaDiemVanChuyen");
}
export function cauGacDiaDiemVanChuyen(db: D1Database, id: string, homNay: string, bayGio: string): D1PreparedStatement[] {
  void db; void id; void homNay; void bayGio;
  return chuaDung("cauGacDiaDiemVanChuyen");
}
