// TỆP SQL "NỬA NGHIÊM" của «Chính sách giá» (ADR-0266 Đ1; hằng `NUA_NGHIEM` ở src/architecture.test.ts). Mọi câu trên `ctl_price_policy`, `ctl_price_policy_line` nằm ở đây,
// qua `defineSql`. Import kèm đuôi .ts và KHÔNG import module khác lúc chạy (bài kiểm kiến trúc nạp tệp này thẳng bằng Node). Câu nhật ký do nơi gọi ghép vào lô.
// Bảng chỉ thêm: không `DELETE`; `UPDATE` chỉ đặt mốc duyệt một lần hoặc mốc kết thúc một lần trên bảng cha (trigger 0236 canh lớp CSDL); dòng giá không bao giờ sửa.
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, gacTuDem } from "../../shared/thung-rac-ho-so.ts";
import type { ChinhSachGia } from "../../shared/chinh-sach-gia.ts";
import type { Prices } from "../../shared/order-lines.ts";

export interface ChinhSachRow {
  id: string;
  group_code: string;
  from_date: string;
  to_date: string;
  note: string | null;
  created_at: string;
  created_by: string | null;
  approved_at: string | null;
  approved_by: string | null;
  ended_at: string | null;
}
export interface DongGiaRow { policy_id: string; catalog_code: string; price_adult: number | null; price_child: number | null; price_senior: number | null; price_infant: number | null }
const COT = `id, group_code, from_date, to_date, note, created_at, created_by, approved_at, approved_by, ended_at`;
const COT_DONG = `policy_id, catalog_code, price_adult, price_child, price_senior, price_infant`;

export const giaCuaDong = (d: DongGiaRow): Prices => ({ adult: d.price_adult, child: d.price_child, senior: d.price_senior, infant: d.price_infant });

/** Ghép dòng cha + dòng giá thành kiểu thuần của `src/shared/chinh-sach-gia.ts`. */
export function thanhChinhSach(rows: readonly ChinhSachRow[], dong: readonly DongGiaRow[]): ChinhSachGia[] {
  const theoCha = new Map<string, Record<string, Prices>>();
  for (const d of dong) {
    const m = theoCha.get(d.policy_id) ?? {};
    m[d.catalog_code] = giaCuaDong(d);
    theoCha.set(d.policy_id, m);
  }
  return rows.map((r) => ({ id: r.id, tu: r.from_date, den: r.to_date, duyetLuc: r.approved_at, daKetThuc: r.ended_at !== null, dong: theoCha.get(r.id) ?? {} }));
}

// Chính sách CHƯA KẾT THÚC có ngày cuối từ ?1 trở đi (gồm chờ duyệt — màn danh sách cần; hàm tính tự bỏ chính sách chưa duyệt).
const POLICY_OPEN_FROM = defineSql("catalog", "price_policy_open_from", `SELECT ${COT} FROM ctl_price_policy WHERE ended_at IS NULL AND to_date >= ?1 ORDER BY from_date, created_at, id`);
export async function chinhSachChuaKetThuc(db: D1Database, tuNgay: string): Promise<ChinhSachRow[]> {
  return (await db.prepare(POLICY_OPEN_FROM).bind(tuNgay).all<ChinhSachRow>()).results;
}

const POLICY_GET = defineSql("catalog", "price_policy_get", `SELECT ${COT} FROM ctl_price_policy WHERE id = ?1`);
export async function chinhSachTheoId(db: D1Database, id: string): Promise<ChinhSachRow | null> {
  return await db.prepare(POLICY_GET).bind(id).first<ChinhSachRow>();
}

// Đ2 mục 6: chính sách theo danh sách mã (kể cả đã kết thúc) — bản chụp của đơn trỏ tới. Truyền dạng JSON để câu tĩnh.
const POLICY_BY_IDS = defineSql("catalog", "price_policy_by_ids", `SELECT ${COT} FROM ctl_price_policy WHERE id IN (SELECT value FROM json_each(?1))`);
export async function chinhSachTheoIds(db: D1Database, ids: readonly string[]): Promise<ChinhSachRow[]> {
  if (ids.length === 0) return [];
  return (await db.prepare(POLICY_BY_IDS).bind(JSON.stringify([...new Set(ids)])).all<ChinhSachRow>()).results;
}

const LINES_BY_POLICIES = defineSql(
  "catalog",
  "price_policy_lines_by_policies",
  `SELECT ${COT_DONG} FROM ctl_price_policy_line WHERE policy_id IN (SELECT value FROM json_each(?1)) ORDER BY policy_id, catalog_code`,
);
export async function dongGiaCuaCac(db: D1Database, policyIds: readonly string[]): Promise<DongGiaRow[]> {
  if (policyIds.length === 0) return [];
  return (await db.prepare(LINES_BY_POLICIES).bind(JSON.stringify([...new Set(policyIds)])).all<DongGiaRow>()).results;
}

const POLICY_INSERT = defineSql(
  "catalog",
  "price_policy_insert",
  `INSERT INTO ctl_price_policy (id, group_code, from_date, to_date, note, created_at, created_by, updated_at, updated_by) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?6, ?7)`,
);
export const cauThemChinhSach = (db: D1Database, v: { id: string; nhom: string; tuNgay: string; denNgay: string; ghiChu: string | null; at: string; by: string }): D1PreparedStatement =>
  db.prepare(POLICY_INSERT).bind(v.id, v.nhom, v.tuNgay, v.denNgay, v.ghiChu, v.at, v.by);

const LINE_INSERT = defineSql(
  "catalog",
  "price_policy_line_insert",
  `INSERT INTO ctl_price_policy_line (id, policy_id, catalog_code, price_adult, price_child, price_senior, price_infant, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?8, ?9)`,
);
export const cauThemDongGia = (db: D1Database, v: { policyId: string; ma: string; gia: Prices; at: string; by: string }): D1PreparedStatement =>
  db.prepare(LINE_INSERT).bind(crypto.randomUUID(), v.policyId, v.ma, v.gia.adult, v.gia.child, v.gia.senior, v.gia.infant, v.at, v.by);

// CỐ Ý không kèm điều kiện trạng thái: duyệt lần hai / duyệt chính sách đã kết thúc / chưa có dòng thì trigger ném ABORT, cả lô (kèm câu nhật ký) lùi lại; người tự duyệt bị CHECK chặn.
const POLICY_APPROVE = defineSql("catalog", "price_policy_approve", `UPDATE ctl_price_policy SET approved_at = ?2, approved_by = ?3, updated_at = ?2, updated_by = ?3 WHERE id = ?1`);
export const cauDuyetChinhSach = (db: D1Database, v: { id: string; at: string; by: string }): D1PreparedStatement => db.prepare(POLICY_APPROVE).bind(v.id, v.at, v.by);

const POLICY_END = defineSql("catalog", "price_policy_end", `UPDATE ctl_price_policy SET ended_at = ?2, ended_by = ?3, updated_at = ?2, updated_by = ?3 WHERE id = ?1`);
export const cauKetThucChinhSach = (db: D1Database, v: { id: string; at: string; by: string }): D1PreparedStatement => db.prepare(POLICY_END).bind(v.id, v.at, v.by);

// ---- Điều kiện chặn XOÁ DỊCH VỤ (ADR-0238, `CAU_VUONG_XOA`; ADR-0266 «Chỗ phải chạm») — ?1 = mã dịch vụ, ?2 = hôm nay (ngày Việt Nam). Câu đếm và câu gác từ CÙNG hằng.
/** Chính sách giá ĐANG ÁP HOẶC CHỜ DUYỆT có dòng cho dịch vụ: chưa kết thúc, ngày cuối chưa qua (cùng vế với màn danh sách). */
export const DEM_CHINH_SACH_GIA_THEO_DICH_VU = `(SELECT count(*) FROM ctl_price_policy p JOIN ctl_price_policy_line l ON l.policy_id = p.id WHERE l.catalog_code = ?1 AND p.ended_at IS NULL
     AND p.to_date >= ?2)`;
const VUONG_XOA_DICH_VU = defineSql("catalog", "price_policy_xoa_dich_vu_vuong", cauDemVuongMau([["dv_chinh_sach_gia", DEM_CHINH_SACH_GIA_THEO_DICH_VU]]));
const GAC = defineSql("catalog", "price_policy_xoa_dich_vu_gac", gacTuDem("dv_chinh_sach_gia", DEM_CHINH_SACH_GIA_THEO_DICH_VU));
export async function demChinhSachGiaTheoDichVu(db: D1Database, ma: string, homNay: string): Promise<{ dv_chinh_sach_gia: number }> {
  const r = await db.prepare(VUONG_XOA_DICH_VU).bind(ma, homNay).first<{ dv_chinh_sach_gia: number }>();
  return { dv_chinh_sach_gia: r?.dv_chinh_sach_gia ?? 0 };
}
export const cauGacChinhSachGiaTheoDichVu = (db: D1Database, ma: string, homNay: string): D1PreparedStatement[] => [db.prepare(GAC).bind(ma, homNay)];
