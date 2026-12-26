// TỆP SQL NGHIÊM của parties cho «XOÁ» GIẤY TỜ CỦA HỒ SƠ (ADR-0247; migration 0203 — bảng pty_person_document_trash, pty_organization_document_trash và view của chúng), kèm phần
// «còn vướng» của ĐỊA ĐIỂM thuộc parties (vai của hồ sơ gắn địa điểm). Mọi câu qua `defineSql` (câu TĨNH, tham số ?N, bài EXPLAIN — STRICT của src/architecture.test.ts).
// GÓI NỀN (2026-12-08) dựng bốn hàm ĐỌC dấu (gốc lắp ráp dùng cho cổng ghi `ctx.chanGhiCauHinhDaXoa` và tập mã đã xoá) và hai hàm dịch lỗi chỉ mục; GÓI 2 (Hồ sơ, 2026-12-08) điền
// phần còn lại theo đúng tên và chữ ký đã chốt (kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt»). Số giấy tờ, nơi cấp (hạng N3) KHÔNG rời
// tệp này: câu đọc một dòng và câu danh sách không chọn hai cột đó. Import kèm đuôi .ts.
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, gacTuDem, type MaVuongXoa } from "../../shared/thung-rac-ho-so.ts";
import { COT_GIAY_TO_NGUOI_DA_AN_DANH } from "./repository.ts";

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

// ---- Xoá / Khôi phục (GÓI 2) -----------------------------------------------------------------------------------------------------------------------------------
/** Loại hồ sơ của dòng giấy tờ: quyết bảng dấu (`pty_person_document_trash` / `pty_organization_document_trash`) và loại cổng (`giay_to_nguoi` / `giay_to_to_chuc`). */
export type LoaiGiayToHoSo = "nguoi" | "to_chuc";

/**
 * Một dòng giấy tờ của hồ sơ `?2` để lệnh Xoá / Khôi phục quyết — KHÔNG lọc dòng đã xoá (lệnh cần thấy nó để trả 409 «đã xoá» / khôi phục). Không cột số, không nơi cấp.
 * `da_gia_han` = đã có dòng gia hạn chưa huỷ nối tới (định nghĩa «hiện hành» của repository.ts, `HIEN_HANH`, không sửa). Giấy tờ tổ chức không có cột ẩn danh ⇒ `da_an_danh` luôn 0.
 */
export interface GiayToHoSoDong { id: string; type_name: string; expiry_date: string | null; updated_at: string; da_huy: number; da_an_danh: number; da_gia_han: number }
const DONG_NGUOI = defineSql(
  "parties",
  "thung_rac_giay_to_nguoi_dong",
  `SELECT d.id, t.name AS type_name, d.expiry_date, d.updated_at, d.voided_at IS NOT NULL AS da_huy, ${COT_GIAY_TO_NGUOI_DA_AN_DANH} AS da_an_danh,
          EXISTS (SELECT 1 FROM pty_person_document n WHERE n.previous_id = d.id AND n.voided_at IS NULL) AS da_gia_han
   FROM pty_person_document d JOIN pty_person_document_type t ON t.code = d.document_type_code
   WHERE d.id = ?1 AND d.party_id = ?2`,
);
const DONG_TO_CHUC = defineSql(
  "parties",
  "thung_rac_giay_to_to_chuc_dong",
  `SELECT d.id, t.name AS type_name, d.expiry_date, d.updated_at, d.voided_at IS NOT NULL AS da_huy, 0 AS da_an_danh,
          EXISTS (SELECT 1 FROM pty_organization_document n WHERE n.previous_id = d.id AND n.voided_at IS NULL) AS da_gia_han
   FROM pty_organization_document d JOIN pty_organization_document_type t ON t.code = d.document_type_code
   WHERE d.id = ?1 AND d.party_id = ?2`,
);
export function giayToHoSoTheoMa(db: D1Database, loai: LoaiGiayToHoSo, id: string, partyId: string): Promise<GiayToHoSoDong | null> {
  return db.prepare(loai === "nguoi" ? DONG_NGUOI : DONG_TO_CHUC).bind(id, partyId).first<GiayToHoSoDong>();
}

/**
 * «Huỷ dòng» giấy tờ của TỔ CHỨC trong lô Xoá (ADR-0247 Đ3 — xoá một bước; giấy tờ của người dùng `voidPersonDocStatement` có sẵn của repository.ts). Câu duy nhất sửa
 * `pty_organization_document` của mã máy chủ (bài CAU_SUA_HO_SO_TAI_KHOAN của src/migrations-thung-rac-ho-so.test.ts): chỉ chạy trong lô Xoá, theo MỘT dòng, khoá lạc quan
 * `updated_at`; không lô nhiều hồ sơ, không Cron. Dòng đã huỷ / đã có dòng gia hạn ⇒ 0 dòng (điều kiện trong câu) hoặc trigger 0103 chặn ⇒ câu chèn dấu sau đó vấp `chua_tat:`.
 */
const HUY_TO_CHUC = defineSql(
  "parties",
  "thung_rac_giay_to_to_chuc_huy",
  "UPDATE pty_organization_document SET voided_at = ?4, updated_at = ?4, updated_by = ?5 WHERE id = ?1 AND party_id = ?2 AND updated_at = ?3 AND voided_at IS NULL",
);
export const cauHuyGiayToToChucKhiXoa = (db: D1Database, v: { id: string; partyId: string; expectedUpdatedAt: string; at: string; by: string }): D1PreparedStatement =>
  db.prepare(HUY_TO_CHUC).bind(v.id, v.partyId, v.expectedUpdatedAt, v.at, v.by);

const CHEN_NGUOI = defineSql(
  "parties",
  "thung_rac_giay_to_nguoi_chen",
  `INSERT INTO pty_person_document_trash (id, person_document_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
const CHEN_TO_CHUC = defineSql(
  "parties",
  "thung_rac_giay_to_to_chuc_chen",
  `INSERT INTO pty_organization_document_trash (id, organization_document_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
/**
 * Chèn dòng dấu MỞ của một dòng giấy tờ. Dòng phải ĐÃ HUỶ (trigger `xoa_gtn_trash_chua_tat` / `xoa_gtt_trash_chua_tat`): dòng hiện hành thì lô Xoá đặt câu huỷ TRƯỚC câu này
 * (`voidPersonDocStatement` / `cauHuyGiayToToChucKhiXoa`). Không lính gác «chưa có dòng mở»: lần hai vấp chỉ mục `*_open_uq` ⇒ cả lô lui. `lyDo` NULL khi người xoá để trống.
 */
export function cauChenThungRacGiayTo(db: D1Database, loai: LoaiGiayToHoSo, v: { id: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement {
  return db.prepare(loai === "nguoi" ? CHEN_NGUOI : CHEN_TO_CHUC).bind(crypto.randomUUID(), v.id, v.at, v.by, v.lyDo);
}
const KHOI_PHUC_NGUOI = defineSql(
  "parties",
  "thung_rac_giay_to_nguoi_khoi_phuc",
  `UPDATE pty_person_document_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE person_document_id = ?1 AND restored_at IS NULL`,
);
const KHOI_PHUC_TO_CHUC = defineSql(
  "parties",
  "thung_rac_giay_to_to_chuc_khoi_phuc",
  `UPDATE pty_organization_document_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE organization_document_id = ?1 AND restored_at IS NULL`,
);
/** Khôi phục: đóng dòng mở (một lần — trigger `*_trash_restore_once`). Không dòng mở ⇒ `changes() = 0`. Dòng giấy tờ không đổi: vẫn là dòng đã huỷ. */
export function cauKhoiPhucThungRacGiayTo(db: D1Database, loai: LoaiGiayToHoSo, v: { id: string; at: string; by: string; lyDo: string }): D1PreparedStatement {
  return db.prepare(loai === "nguoi" ? KHOI_PHUC_NGUOI : KHOI_PHUC_TO_CHUC).bind(v.id, v.at, v.by, v.lyDo);
}

export interface GiayToHoSoTrongThungRacRow {
  id: string; party_id: string; display_name: string; party_kind: string; type_name: string; expiry_date: string | null; deleted_by: string; deleted_at: string; reason: string | null;
}
/**
 * Khối «Giấy tờ của hồ sơ» của trang «Dữ liệu đã xoá»: giấy tờ của người VÀ của tổ chức đang có dòng mở, mới xoá trước. KHÔNG cột số giấy tờ, KHÔNG nơi cấp. Giấy tờ của hồ sơ ĐÃ XOÁ
 * (cả tập — view v_pty_party_trash) không có dòng ở đây: hồ sơ đó nằm ở khối Hồ sơ, khôi phục giấy tờ của nó trả 410 (khôi phục hồ sơ trước), và tên hồ sơ đã xoá không rời khối
 * Hồ sơ (bài quét đường đọc hồ sơ — PHAI_NHAY_HO_SO). Giấy tờ đã xoá TRƯỚC khi hồ sơ bị xoá hiện lại khi hồ sơ được khôi phục.
 */
const DANH_SACH = defineSql(
  "parties",
  "thung_rac_giay_to_ho_so_danh_sach",
  `SELECT * FROM (
   SELECT d.id, d.party_id, p.display_name, p.party_kind, t.name AS type_name, d.expiry_date, x.deleted_by, x.deleted_at, x.reason
   FROM pty_person_document_trash x JOIN pty_person_document d ON d.id = x.person_document_id JOIN pty_party p ON p.id = d.party_id
     JOIN pty_person_document_type t ON t.code = d.document_type_code
   WHERE x.restored_at IS NULL AND d.purged_at IS NULL AND d.party_id NOT IN (SELECT h.party_id FROM v_pty_party_trash h)
   UNION ALL
   SELECT d.id, d.party_id, p.display_name, p.party_kind, t.name AS type_name, d.expiry_date, x.deleted_by, x.deleted_at, x.reason
   FROM pty_organization_document_trash x JOIN pty_organization_document d ON d.id = x.organization_document_id JOIN pty_party p ON p.id = d.party_id
     JOIN pty_organization_document_type t ON t.code = d.document_type_code
   WHERE x.restored_at IS NULL AND d.purged_at IS NULL AND d.party_id NOT IN (SELECT h.party_id FROM v_pty_party_trash h))
   ORDER BY deleted_at DESC, id`,
);
export async function danhSachThungRacGiayToHoSo(db: D1Database): Promise<GiayToHoSoTrongThungRacRow[]> {
  return (await db.prepare(DANH_SACH).all<GiayToHoSoTrongThungRacRow>()).results;
}

// ---- «Còn vướng» khi xoá ĐỊA ĐIỂM — phần của parties (ADR-0247 Đ4) --------------------------------------------------------------------------------------------
/**
 * `dd_vai_mo` = dòng vai của hồ sơ gắn địa điểm `?1` CHƯA KẾT THÚC: ngày kết thúc trống hoặc SAU hôm nay `?2` — đúng tập lô gộp hồ sơ chép sang hồ sơ chính (khuôn
 * `VAI_CHUA_KET_THUC` của thung-rac-repo.ts), không chỉ dòng mở: vai còn hạn ở tương lai bị chép sẽ vấp trigger `xoa_dd_pty_party_role` (lời đầu migration 0203). Đếm KỂ CẢ hồ sơ đã
 * xoá (khôi phục hồ sơ thì vai vẫn còn — tiền lệ `ld_ho_so_mang`). Câu đếm và câu gác dựng từ CÙNG hằng (bài src/thung-rac-ho-so-cau-gac.test.ts). Hồ sơ không đọc bảng của locations.
 */
export const DEM_VAI_CHUA_KET_THUC_THEO_DIA_DIEM = "(SELECT count(*) FROM pty_party_role r WHERE r.location_id = ?1 AND (r.valid_to_date IS NULL OR r.valid_to_date > ?2))";
const VUONG_DIA_DIEM = defineSql("parties", "xoa_dia_diem_vuong", cauDemVuongMau([["dd_vai_mo", DEM_VAI_CHUA_KET_THUC_THEO_DIA_DIEM]]));
const GAC_DIA_DIEM = defineSql("parties", "xoa_dia_diem_gac_vai", gacTuDem("dd_vai_mo", DEM_VAI_CHUA_KET_THUC_THEO_DIA_DIEM));
/** `id` = mã địa điểm. CHỈ gốc lắp ráp gọi. `bayGio` không dùng (chữ ký chung của bốn module). */
export async function demVuongDiaDiemParties(db: D1Database, id: string, homNay: string, bayGio: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  void bayGio;
  return { dd_vai_mo: (await db.prepare(VUONG_DIA_DIEM).bind(id, homNay).first<{ dd_vai_mo: number }>())?.dd_vai_mo ?? 0 };
}
export function cauGacDiaDiemParties(db: D1Database, id: string, homNay: string, bayGio: string): D1PreparedStatement[] {
  void bayGio;
  return [db.prepare(GAC_DIA_DIEM).bind(id, homNay)];
}
