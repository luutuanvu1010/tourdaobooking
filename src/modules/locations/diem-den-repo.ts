// SQL của bảng loc_destination (danh sách Điểm đến, ADR-0253 Đ1). Module nghiêm: mọi câu qua defineSql, câu TĨNH. Import bằng đuôi .ts để bài kiểm kiến trúc nạp được tệp này.
// Điểm đến mặc định tìm bằng cờ `is_default` — không tệp nào chứa mã gieo (bài src/diem-den-ma-gieo.test.ts).
import { defineSql } from "../../shared/sql-registry.ts";
import type { DiemDenSua, DiemDenTao } from "./diem-den-rules.ts";

export interface DiemDenRow {
  code: string;
  name: string;
  sort_order: number;
  active: number;
  is_default: number;
  brand_line: string;
  tagline: string;
  updated_at: string;
}

const COT = "code, name, sort_order, active, is_default, brand_line, tagline, updated_at";
// ADR-0267 bản một: điểm đến đang ở dữ liệu đã xoá rời MỌI danh sách và ô chọn (câu liệt kê, hai câu «có thật»); `destination_find` KHÔNG lọc — lệnh Khôi phục và cửa sửa (410) cần
// thấy dòng. View `v_loc_destination` không đổi: đơn cũ, chuyến cũ vẫn có tên (Đ4).
const CHUA_XOA = "NOT EXISTS (SELECT 1 FROM v_loc_destination_trash t WHERE t.destination_code = loc_destination.code)";
const LIST = defineSql("locations", "destination_list", `SELECT ${COT} FROM loc_destination WHERE ${CHUA_XOA} ORDER BY sort_order, name`);
const FIND = defineSql("locations", "destination_find", `SELECT ${COT} FROM loc_destination WHERE code = ?1`);
const DEFAULT = defineSql("locations", "destination_default", "SELECT code FROM loc_destination WHERE is_default = 1");
const ACTIVE_EXISTS = defineSql("locations", "destination_active_exists", `SELECT 1 AS ok FROM loc_destination WHERE code = ?1 AND active = 1 AND ${CHUA_XOA}`);
const EXISTS = defineSql("locations", "destination_exists", `SELECT 1 AS ok FROM loc_destination WHERE code = ?1 AND ${CHUA_XOA}`);
const NAME_ACTIVE_TAKEN = defineSql("locations", "destination_name_active_taken", "SELECT 1 AS ok FROM loc_destination WHERE name = ?1 AND active = 1 AND code <> ?2");
const INSERT = defineSql(
  "locations",
  "destination_insert",
  `INSERT INTO loc_destination (code, name, sort_order, active, is_default, brand_line, tagline, created_at, created_by, updated_at, updated_by)
   VALUES (?1, ?2, ?3, 0, 0, ?4, ?5, ?6, ?7, ?6, ?7)`,
);
// Khoá lạc quan: chỉ ghi khi `updated_at` còn đúng mốc người dùng đã đọc (?8) — `changes = 0` là người khác vừa sửa.
const UPDATE = defineSql(
  "locations",
  "destination_update",
  `UPDATE loc_destination SET name = ?2, sort_order = ?3, active = ?4, brand_line = ?5, tagline = ?6, updated_at = ?7, updated_by = ?9 WHERE code = ?1 AND updated_at = ?8`,
);

export async function danhSachDiemDenRows(db: D1Database): Promise<DiemDenRow[]> {
  return (await db.prepare(LIST).all<DiemDenRow>()).results;
}

export function timDiemDen(db: D1Database, code: string): Promise<DiemDenRow | null> {
  return db.prepare(FIND).bind(code).first<DiemDenRow>();
}

/** Mã điểm đến mặc định (đúng một dòng — chỉ mục duy nhất `loc_destination_mot_mac_dinh`). */
export async function maDiemDenMacDinh(db: D1Database): Promise<string> {
  const r = await db.prepare(DEFAULT).first<{ code: string }>();
  if (!r) throw new Error("Thiếu điểm đến mặc định (migration 0222 chưa áp?)");
  return r.code;
}

export async function diemDenDangBatTonTai(db: D1Database, code: string): Promise<boolean> {
  return (await db.prepare(ACTIVE_EXISTS).bind(code).first()) !== null;
}

export async function diemDenTonTai(db: D1Database, code: string): Promise<boolean> {
  return (await db.prepare(EXISTS).bind(code).first()) !== null;
}

/** Có điểm đến KHÁC `code` đang bật mang đúng tên `name` không (kiểm trước để trả câu rõ; chỉ mục `loc_destination_name_active` là lưới chặn đua). */
export async function tenDiemDenDangBatBiTrung(db: D1Database, name: string, code: string): Promise<boolean> {
  return (await db.prepare(NAME_ACTIVE_TAKEN).bind(name, code).first()) !== null;
}

export function themDiemDenStatement(db: D1Database, code: string, v: DiemDenTao, actorId: string, at: string): D1PreparedStatement {
  return db.prepare(INSERT).bind(code, v.ten, v.thuTu, v.dongThuongHieu, v.khauHieu, at, actorId);
}

export function suaDiemDenStatement(db: D1Database, code: string, v: DiemDenSua, actorId: string, at: string): D1PreparedStatement {
  return db.prepare(UPDATE).bind(code, v.ten, v.thuTu, v.dangBat ? 1 : 0, v.dongThuongHieu, v.khauHieu, at, v.expectedUpdatedAt, actorId);
}
