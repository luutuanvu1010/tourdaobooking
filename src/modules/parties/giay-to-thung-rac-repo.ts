// TỆP SQL NGHIÊM của parties cho «XOÁ» GIẤY TỜ CỦA HỒ SƠ (ADR-0247; migration 0203 — bảng pty_person_document_trash, pty_organization_document_trash và view của chúng), kèm phần
// «còn vướng» của ĐỊA ĐIỂM thuộc parties (vai của hồ sơ gắn địa điểm). Mọi câu qua `defineSql` (câu TĨNH, tham số ?N, bài EXPLAIN — STRICT của src/architecture.test.ts).
// GÓI NỀN (2026-12-08) dựng: bốn hàm ĐỌC dấu (gốc lắp ráp dùng cho cổng ghi `ctx.chanGhiCauHinhDaXoa` và tập mã đã xoá) và hai hàm dịch lỗi chỉ mục. Mọi hàm còn lại là KHUNG có chữ
// ký đã chốt (kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt») — ném `chua_dung:` ⇒ router trả 503 (từ chối kín); GÓI 2 (Hồ sơ) điền thân,
// KHÔNG đổi tên, KHÔNG đổi chữ ký. Số giấy tờ, nơi cấp (hạng N3) KHÔNG rời tệp này qua hàm danh sách. Import kèm đuôi .ts.
import { defineSql } from "../../shared/sql-registry.ts";
import type { MaVuongXoa } from "../../shared/thung-rac-ho-so.ts";

const chuaDung = (ten: string): never => {
  throw new Error(`chua_dung:parties.${ten}`);
};

// ---- Đọc dấu (đã dựng) ------------------------------------------------------------------------------------------------------------------------------------------
const GIAY_TO_NGUOI_DA_XOA = defineSql("parties", "thung_rac_giay_to_nguoi_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_pty_person_document_trash t WHERE t.person_document_id = ?1) AS co");
/** Dòng giấy tờ của hồ sơ là NGƯỜI đang ở dữ liệu đã xoá. `id` = mã DÒNG giấy tờ. */
export async function giayToNguoiTrongThungRac(db: D1Database, id: string): Promise<boolean> {
  return ((await db.prepare(GIAY_TO_NGUOI_DA_XOA).bind(id).first<{ co: number }>())?.co ?? 0) !== 0;
}
const MA_GIAY_TO_NGUOI_DA_XOA = defineSql("parties", "thung_rac_giay_to_nguoi_ma_da_xoa", "SELECT t.person_document_id FROM v_pty_person_document_trash t");
/** Mọi mã dòng giấy tờ của người đang ở dữ liệu đã xoá — lọc ĐỌC của lịch sử giấy tờ (kể cả `GET /api/parties/documents/mine`) và của hàng «ảnh cần xoá» (ADR-0247 Đ6). */
export async function maGiayToNguoiDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(MA_GIAY_TO_NGUOI_DA_XOA).all<{ person_document_id: string }>()).results.map((r) => r.person_document_id));
}
const GIAY_TO_TO_CHUC_DA_XOA = defineSql("parties", "thung_rac_giay_to_to_chuc_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_pty_organization_document_trash t WHERE t.organization_document_id = ?1) AS co");
/** Dòng giấy tờ của hồ sơ là TỔ CHỨC đang ở dữ liệu đã xoá. */
export async function giayToToChucTrongThungRac(db: D1Database, id: string): Promise<boolean> {
  return ((await db.prepare(GIAY_TO_TO_CHUC_DA_XOA).bind(id).first<{ co: number }>())?.co ?? 0) !== 0;
}
const MA_GIAY_TO_TO_CHUC_DA_XOA = defineSql("parties", "thung_rac_giay_to_to_chuc_ma_da_xoa", "SELECT t.organization_document_id FROM v_pty_organization_document_trash t");
export async function maGiayToToChucDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(MA_GIAY_TO_TO_CHUC_DA_XOA).all<{ organization_document_id: string }>()).results.map((r) => r.organization_document_id));
}
/** Lỗi lô Xoá do dòng giấy tờ đã có dòng mở (hai lệnh Xoá cùng lúc — chỉ mục duy nhất một phần của 0203). */
export const laVaDongMoThungRacGiayToNguoi = (e: unknown): boolean => /UNIQUE constraint failed: pty_person_document_trash\.person_document_id/.test(e instanceof Error ? e.message : String(e));
export const laVaDongMoThungRacGiayToToChuc = (e: unknown): boolean =>
  /UNIQUE constraint failed: pty_organization_document_trash\.organization_document_id/.test(e instanceof Error ? e.message : String(e));

// ---- KHUNG — GÓI 2 điền (chữ ký đã chốt) -----------------------------------------------------------------------------------------------------------------------
/** Loại hồ sơ của dòng giấy tờ: quyết bảng dấu (`pty_person_document_trash` / `pty_organization_document_trash`) và loại cổng (`giay_to_nguoi` / `giay_to_to_chuc`). */
export type LoaiGiayToHoSo = "nguoi" | "to_chuc";
/**
 * Chèn dòng dấu MỞ của một dòng giấy tờ. Dòng phải ĐÃ HUỶ (trigger `xoa_gtn_trash_chua_tat` / `xoa_gtt_trash_chua_tat`): dòng hiện hành thì lô Xoá đặt câu huỷ TRƯỚC câu này —
 * giấy tờ người: `voidPersonDocStatement` có sẵn; giấy tờ tổ chức: CHƯA có câu huỷ nào trong mã (gói 2 thêm, và cập nhật `CAU_SUA_HO_SO_TAI_KHOAN` của
 * src/migrations-thung-rac-ho-so.test.ts vì thêm một câu UPDATE trên bảng pty_*). `lyDo` NULL khi người xoá để trống.
 */
export function cauChenThungRacGiayTo(db: D1Database, loai: LoaiGiayToHoSo, v: { id: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  void db; void loai; void v;
  return chuaDung("cauChenThungRacGiayTo");
}
/** Khôi phục: đóng dòng mở (một lần). Không dòng mở ⇒ `changes() = 0`. Dòng giấy tờ không đổi: vẫn là dòng đã huỷ. */
export function cauKhoiPhucThungRacGiayTo(db: D1Database, loai: LoaiGiayToHoSo, v: { id: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  void db; void loai; void v;
  return chuaDung("cauKhoiPhucThungRacGiayTo");
}
export interface GiayToHoSoTrongThungRacRow {
  id: string; party_id: string; display_name: string; party_kind: string; type_name: string; expiry_date: string | null; deleted_by: string; deleted_at: string; reason: string | null;
}
/**
 * Khối «Giấy tờ của hồ sơ» của trang «Dữ liệu đã xoá»: giấy tờ của người VÀ của tổ chức đang có dòng mở, mới xoá trước. KHÔNG cột số giấy tờ, KHÔNG nơi cấp. Giấy tờ của hồ sơ ĐÃ XOÁ
 * không có dòng riêng ở đây (trigger 0203 không cho chúng nhận dấu).
 */
export async function danhSachThungRacGiayToHoSo(db: D1Database): Promise<GiayToHoSoTrongThungRacRow[]> {
  void db;
  return chuaDung("danhSachThungRacGiayToHoSo");
}
/**
 * Điều kiện chặn XOÁ ĐỊA ĐIỂM — phần của parties (ADR-0247 Đ4): `dd_vai_mo` = dòng vai của hồ sơ gắn địa điểm CHƯA KẾT THÚC (ngày kết thúc trống hoặc còn ở tương lai so với `homNay` — không
 * chỉ dòng mở: lô gộp hồ sơ chép cả vai còn hạn sang hồ sơ chính và sẽ vấp trigger `xoa_dd_pty_party_role` — lời đầu migration 0203). `id` = mã địa điểm. CHỈ gốc lắp ráp gọi.
 */
export async function demVuongDiaDiemParties(db: D1Database, id: string, homNay: string, bayGio: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  void db; void id; void homNay; void bayGio;
  return chuaDung("demVuongDiaDiemParties");
}
export function cauGacDiaDiemParties(db: D1Database, id: string, homNay: string, bayGio: string): D1PreparedStatement[] {
  void db; void id; void homNay; void bayGio;
  return chuaDung("cauGacDiaDiemParties");
}
