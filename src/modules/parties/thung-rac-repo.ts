// SQL THÙNG RÁC CỦA HỒ SƠ (ADR-0238 Phần 2, Task 3; migration 0198 — bảng pty_party_trash, view v_pty_party_trash). Tệp NGHIÊM (STRICT của src/architecture.test.ts): mọi câu qua
// `defineSql` (câu TĨNH, tham số ?N, bài EXPLAIN). Chỉ chạm bảng của parties — parties KHÔNG có cạnh tới staff: tên người xoá ở trang «Thùng rác» tới qua `ctx.nhanNhanVien`.
// Câu ghi trả CHƯA CHẠY. Hai cách dùng:
//   - route Xoá / Khôi phục HỒ SƠ không gắn tài khoản (`thung-rac-route.ts` của parties, `nguon = 'HO_SO'`);
//   - lô Xoá / Khôi phục TÀI KHOẢN của module accounts (`nguon = 'TAI_KHOAN'`): accounts không import parties — gốc lắp ráp tiêm câu qua ctx (khuôn `gopHoSo.cauDongHanMucKhiHetVai`).
// Câu chèn KHÔNG có lính gác «chưa có dòng mở»: lần hai vấp chỉ mục duy nhất một phần `pty_party_trash_open_uq` ⇒ CẢ LÔ lui (route dịch ra 409 «đã xoá») — không lặng lẽ chèn 0 dòng.
// Import kèm đuôi .ts (bài kiểm kiến trúc nạp tệp này thẳng bằng Node).
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, gacTuDem } from "../../shared/thung-rac-ho-so.ts";

export type NguonThungRacHoSo = "HO_SO" | "TAI_KHOAN";

/** Hồ sơ đang là «hồ sơ đã xoá»: có dòng mở, HOẶC là hồ sơ phụ đã gộp vào hồ sơ có dòng mở (view v_pty_party_trash — tập hồ sơ của kế hoạch). */
const DA_XOA = defineSql("parties", "thung_rac_ho_so_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_pty_party_trash x WHERE x.party_id = ?1) AS co");
export async function hoSoTrongThungRac(db: D1Database, partyId: string): Promise<boolean> {
  return ((await db.prepare(DA_XOA).bind(partyId).first<{ co: number }>())?.co ?? 0) !== 0;
}

/** Trong danh sách mã `ids`, những hồ sơ đang là «hồ sơ đã xoá» (cả tập). MỘT truy vấn cho cả danh sách (Task 5 vòng 2 — cặp nghi trùng). */
const DA_XOA_TRONG_DS = defineSql("parties", "thung_rac_ho_so_da_xoa_trong_ds",
  "SELECT DISTINCT x.party_id FROM v_pty_party_trash x WHERE x.party_id IN (SELECT value FROM json_each(?1))");
export async function hoSoDaXoaTrongDs(db: D1Database, ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  return new Set((await db.prepare(DA_XOA_TRONG_DS).bind(JSON.stringify(ids)).all<{ party_id: string }>()).results.map((r) => r.party_id));
}

/** Nguồn của dòng MỞ của chính hồ sơ (`null` = không có dòng mở). Lệnh Khôi phục hồ sơ từ chối dòng `TAI_KHOAN` (khôi phục qua tài khoản). */
const NGUON_DONG_MO = defineSql("parties", "thung_rac_ho_so_nguon_dong_mo", "SELECT t.nguon FROM pty_party_trash t WHERE t.party_id = ?1 AND t.restored_at IS NULL");
export async function nguonDongMoHoSo(db: D1Database, partyId: string): Promise<NguonThungRacHoSo | null> {
  return (await db.prepare(NGUON_DONG_MO).bind(partyId).first<{ nguon: NguonThungRacHoSo }>())?.nguon ?? null;
}

/** Xoá: dòng mở. `?6` = lý do (NULL khi người xoá để trống — cột nhận NULL, 0198). */
const CHEN = defineSql(
  "parties",
  "thung_rac_ho_so_chen",
  `INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?4, ?5, ?4, ?5)`,
);
export const cauChenThungRacHoSo = (db: D1Database, v: { partyId: string; nguon: NguonThungRacHoSo; at: string; by: string; lyDo: string | null }): D1PreparedStatement =>
  db.prepare(CHEN).bind(crypto.randomUUID(), v.partyId, v.nguon, v.at, v.by, v.lyDo);
/** Lỗi lô Xoá do hồ sơ đã có dòng mở (hai lệnh Xoá cùng lúc). */
export const laVaDongMoThungRacHoSo = (e: unknown): boolean => /UNIQUE constraint failed: pty_party_trash\.party_id/.test(e instanceof Error ? e.message : String(e));

/** Khôi phục: đóng dòng mở ĐÚNG nguồn (một lần — trigger xoa_hs_trash_restore_once). Không có dòng mở nguồn đó ⇒ `changes() = 0`. Hồ sơ không bị sửa dòng nào (tiêu chí 7). */
const KHOI_PHUC = defineSql(
  "parties",
  "thung_rac_ho_so_khoi_phuc",
  `UPDATE pty_party_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE party_id = ?1 AND restored_at IS NULL AND nguon = ?5`,
);
export const cauKhoiPhucThungRacHoSo = (db: D1Database, v: { partyId: string; nguon: NguonThungRacHoSo; at: string; by: string; lyDo: string }): D1PreparedStatement =>
  db.prepare(KHOI_PHUC).bind(v.partyId, v.at, v.by, v.lyDo, v.nguon);

export interface HoSoTrongThungRacRow { id: string; display_name: string; party_kind: string; deleted_by: string; deleted_at: string; reason: string | null }
/**
 * Trang «Thùng rác» (ADR-0238 Đ6 — route hỏi `data.restore`): hồ sơ KHÔNG gắn tài khoản đang có dòng mở (`nguon = 'HO_SO'`), mới xoá trước. Hồ sơ của tài khoản đã xoá hiện ở khối
 * «Tài khoản» (khôi phục cùng tài khoản). Tên hiển thị đủ; không liên hệ, không giấy tờ. `deleted_by` là mã tài khoản — route đổi ra tên qua `ctx.nhanNhanVien`.
 */
const DANH_SACH = defineSql(
  "parties",
  "thung_rac_ho_so_danh_sach",
  `SELECT t.party_id AS id, p.display_name, p.party_kind, t.deleted_by, t.deleted_at, t.reason
   FROM pty_party_trash t JOIN pty_party p ON p.id = t.party_id
   WHERE t.restored_at IS NULL AND p.purged_at IS NULL AND t.nguon = 'HO_SO'
   ORDER BY t.deleted_at DESC, t.party_id`,
);
export async function danhSachThungRacHoSo(db: D1Database): Promise<HoSoTrongThungRacRow[]> {
  return (await db.prepare(DANH_SACH).all<HoSoTrongThungRacRow>()).results;
}

// =====================================================================================================================================================================
// THÙNG RÁC CỦA VAI TRÒ (loại đối tác — ADR-0238 Phần 3, Task 3; migration 0199 — bảng pty_role_type_trash, view v_pty_role_type_trash). Dấu đã xoá ở module chủ bảng `pty_role_type`
// (parties — kế hoạch «Quyết định»); câu ghi trả CHƯA CHẠY, pricing ghép vào lô Xoá / Khôi phục của nó (khuôn `doiTrangThaiLoai`: parties xuất câu, pricing chạy lô).
// Câu chèn KHÔNG có lính gác «chưa có dòng mở»: lần hai vấp chỉ mục duy nhất một phần `pty_role_type_trash_open_uq` ⇒ cả lô lui. Loại chưa tắt / vai có sẵn ⇒ trigger
// `xoa_ld_trash_chua_tat` (ruling 11) ném `chua_tat:` ⇒ cả lô lui.
const LOAI_TRONG_THUNG_RAC = defineSql("parties", "thung_rac_loai_da_xoa", "SELECT EXISTS (SELECT 1 FROM v_pty_role_type_trash t WHERE t.role_type_code = ?1) AS co");
/** Vai trò đang ở Thùng rác (có dòng mở). Một truy vấn. */
export async function loaiDoiTacTrongThungRac(db: D1Database, code: string): Promise<boolean> {
  return ((await db.prepare(LOAI_TRONG_THUNG_RAC).bind(code).first<{ co: number }>())?.co ?? 0) !== 0;
}
const MA_LOAI_DA_XOA = defineSql("parties", "thung_rac_loai_ma_da_xoa", "SELECT t.role_type_code FROM v_pty_role_type_trash t");
/** Mọi mã vai trò đang ở Thùng rác — lọc ĐỌC của danh sách và ô chọn (dòng `pty_role_type` giữ nguyên; tên vẫn tra được cho dòng lịch sử). */
export async function maLoaiDoiTacDaXoa(db: D1Database): Promise<Set<string>> {
  return new Set((await db.prepare(MA_LOAI_DA_XOA).all<{ role_type_code: string }>()).results.map((r) => r.role_type_code));
}
/** Xoá: dòng mở. `?5` = lý do (NULL khi để trống — cột nhận NULL, 0199). */
const CHEN_LOAI = defineSql(
  "parties",
  "thung_rac_loai_chen",
  `INSERT INTO pty_role_type_trash (id, role_type_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?3, ?4, ?3, ?4)`,
);
export const cauChenThungRacLoaiDoiTac = (db: D1Database, v: { code: string; at: string; by: string; lyDo: string | null }): D1PreparedStatement =>
  db.prepare(CHEN_LOAI).bind(crypto.randomUUID(), v.code, v.at, v.by, v.lyDo);
/** Lỗi lô Xoá do vai trò đã có dòng mở (hai lệnh Xoá cùng lúc). */
export const laVaDongMoThungRacLoaiDoiTac = (e: unknown): boolean => /UNIQUE constraint failed: pty_role_type_trash\.role_type_code/.test(e instanceof Error ? e.message : String(e));
/** Khôi phục: đóng dòng mở (một lần — trigger xoa_ld_trash_restore_once). Vai trò không bị sửa dòng nào: vẫn tắt (ADR-0164 Đ5). */
const KHOI_PHUC_LOAI = defineSql(
  "parties",
  "thung_rac_loai_khoi_phuc",
  `UPDATE pty_role_type_trash SET restored_at = ?2, restored_by = ?3, restore_reason = ?4, updated_at = ?2, updated_by = ?3
   WHERE role_type_code = ?1 AND restored_at IS NULL`,
);
export const cauKhoiPhucThungRacLoaiDoiTac = (db: D1Database, v: { code: string; at: string; by: string; lyDo: string }): D1PreparedStatement =>
  db.prepare(KHOI_PHUC_LOAI).bind(v.code, v.at, v.by, v.lyDo);
export interface LoaiDoiTacTrongThungRacRow { code: string; name: string; deleted_by: string; deleted_at: string; reason: string | null }
/** Trang «Thùng rác» (route hỏi `data.restore`): vai trò đang có dòng mở, mới xoá trước. `deleted_by` là mã tài khoản — route đổi ra tên qua `ctx.nhanNhanVien`. */
const DANH_SACH_LOAI = defineSql(
  "parties",
  "thung_rac_loai_danh_sach",
  `SELECT t.role_type_code AS code, r.name, t.deleted_by, t.deleted_at, t.reason
   FROM pty_role_type_trash t JOIN pty_role_type r ON r.code = t.role_type_code
   WHERE t.restored_at IS NULL AND r.purged_at IS NULL
   ORDER BY t.deleted_at DESC, t.role_type_code`,
);
export async function danhSachThungRacLoaiDoiTac(db: D1Database): Promise<LoaiDoiTacTrongThungRacRow[]> {
  return (await db.prepare(DANH_SACH_LOAI).all<LoaiDoiTacTrongThungRacRow>()).results;
}

// ---- Điều kiện chặn XOÁ VAI TRÒ — phần của parties (ruling 10): hồ sơ đang mang vai = mọi dòng vai CHƯA KẾT THÚC theo ĐÚNG vị từ `conMo` của gop.ts (`valid_to IS NULL OR valid_to > hôm
// nay` — lô gộp hồ sơ chép đúng tập này, tập khác là gộp đổ ở trigger xoa_ld_pty_party_role), KỂ CẢ hồ sơ đã xoá (khôi phục hồ sơ thì vai trò phải còn — quyết định của người lập kế
// hoạch); câu đếm riêng, không dùng số hiển thị `soHoSoTheoVai`. ?1 = mã vai trò, ?2 = hôm nay (ngày Việt Nam). Câu đếm và câu gác từ CÙNG hằng. CHỈ gốc lắp ráp gọi.
const VAI_CHUA_KET_THUC = "(r.valid_to_date IS NULL OR r.valid_to_date > ?2)";
export const DEM_HO_SO_MANG_LOAI = `(SELECT count(DISTINCT r.party_id) FROM pty_party_role r WHERE r.role_type_code = ?1 AND ${VAI_CHUA_KET_THUC})`;
/** Tập con: hồ sơ đã xoá (cả tập — view v_pty_party_trash). CHỈ ĐẾM (câu «trong đó N hồ sơ đã xoá»); câu gác của `ld_ho_so_mang` đã phủ. */
export const DEM_HO_SO_DA_XOA_MANG_LOAI = `(SELECT count(DISTINCT r.party_id) FROM pty_party_role r WHERE r.role_type_code = ?1 AND ${VAI_CHUA_KET_THUC}
     AND r.party_id IN (SELECT t.party_id FROM v_pty_party_trash t))`;
const VUONG_LOAI = defineSql("parties", "xoa_loai_vuong", cauDemVuongMau([["ld_ho_so_mang", DEM_HO_SO_MANG_LOAI], ["ld_ho_so_da_xoa", DEM_HO_SO_DA_XOA_MANG_LOAI]]));
const GAC_LOAI = defineSql("parties", "xoa_loai_gac_ho_so", gacTuDem("ld_ho_so_mang", DEM_HO_SO_MANG_LOAI));
export async function demVuongLoaiDoiTacParties(db: D1Database, ma: string, homNay: string): Promise<{ ld_ho_so_mang: number; ld_ho_so_da_xoa: number }> {
  const r = await db.prepare(VUONG_LOAI).bind(ma, homNay).first<{ ld_ho_so_mang: number; ld_ho_so_da_xoa: number }>();
  return { ld_ho_so_mang: r?.ld_ho_so_mang ?? 0, ld_ho_so_da_xoa: r?.ld_ho_so_da_xoa ?? 0 };
}
export const cauGacLoaiDoiTacParties = (db: D1Database, ma: string, homNay: string): D1PreparedStatement => db.prepare(GAC_LOAI).bind(ma, homNay);
