// TỆP SQL NGHIÊM của locations cho «XOÁ» ĐỊA ĐIỂM (ADR-0247; migration 0203 — bảng loc_location_trash, view v_loc_location_trash). Mọi câu qua `defineSql` (câu TĨNH, tham số ?N, bài
// EXPLAIN — STRICT của src/architecture.test.ts); chỉ chạm bảng của locations.
// GÓI NỀN (2026-12-08) dựng: hai hàm ĐỌC dấu (gốc lắp ráp dùng cho cổng ghi `ctx.chanGhiCauHinhDaXoa` và tập mã đã xoá — module khác lọc ô chọn, lọc `?location=`) và hàm dịch lỗi chỉ
// mục. Mọi hàm còn lại là KHUNG có chữ ký đã chốt (kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt») — ném `chua_dung:` ⇒ router trả 503 (từ
// chối kín); GÓI 3 (Địa điểm) điền thân, KHÔNG đổi tên, KHÔNG đổi chữ ký. Điều kiện «còn vướng» của địa điểm nằm ở bốn module chủ dữ liệu (orders, van-chuyen, parties, dispatch), gốc lắp
// ráp ghép — locations không đọc bảng của module nào. Import kèm đuôi .ts.
import { defineSql } from "../../shared/sql-registry.ts";

const chuaDung = (ten: string): never => {
  throw new Error(`chua_dung:locations.${ten}`);
};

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

// ---- KHUNG — GÓI 3 điền (chữ ký đã chốt) -----------------------------------------------------------------------------------------------------------------------
/**
 * Xoá MỘT bước (ADR-0247 Đ3): «Ngưng dùng» của lô Xoá — đặt `active = 0`; địa điểm đã ngưng sẵn ⇒ khớp 0 dòng (nhật ký `location_updated` đi sau gác bằng `changes() > 0`). Đứng TRƯỚC câu
 * chèn dấu (trigger `xoa_dd_trash_chua_tat` đòi `active = 0`; trigger `xoa_dd_sua_loc_location` chặn câu này khi địa điểm đã ở dữ liệu đã xoá — đua hai lệnh Xoá ⇒ cả lô lui).
 */
export function cauNgungDungKhiXoaDiaDiem(db: D1Database, v: { id: string; at: string; by: string }): D1PreparedStatement {
  void db; void v;
  return chuaDung("cauNgungDungKhiXoaDiaDiem");
}
/** Chèn dòng dấu MỞ của địa điểm. `lyDo` NULL khi người xoá để trống. */
export function cauChenThungRacDiaDiem(db: D1Database, v: { id: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  void db; void v;
  return chuaDung("cauChenThungRacDiaDiem");
}
/** Khôi phục: đóng dòng mở (một lần). Không dòng mở ⇒ `changes() = 0`. Dòng địa điểm không đổi: vẫn ngưng dùng. */
export function cauKhoiPhucThungRacDiaDiem(db: D1Database, v: { id: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  void db; void v;
  return chuaDung("cauKhoiPhucThungRacDiaDiem");
}
export interface DiaDiemTrongThungRacRow { id: string; code: string; name: string; deleted_by: string; deleted_at: string; reason: string | null }
/** Khối «Địa điểm» của trang «Dữ liệu đã xoá»: địa điểm đang có dòng mở, mới xoá trước. `deleted_by` là mã tài khoản — route đổi ra tên qua `ctx.nhanNhanVien`. */
export async function danhSachThungRacDiaDiem(db: D1Database): Promise<DiaDiemTrongThungRacRow[]> {
  void db;
  return chuaDung("danhSachThungRacDiaDiem");
}
