// KHUNG «XOÁ HẲN» ĐƠN (ADR-0288 Đ3, Đ6) phía máy chủ: mỗi module chủ khai DANH SÁCH BẢNG của mình có dòng thuộc đơn, theo thứ tự xoá (con trước cha). Từ MỘT danh sách đó dựng ba câu
// không thể lệch nhau: câu đếm (cho sổ xoá), câu gác (số dòng đổi giữa lúc đếm và lúc ghi thì cả lô lui) và các câu xoá.
// Câu xoá KHÔNG nhận mã đơn: nó xoá đúng dòng của các đơn đang có vé xoá (`v_ord_purge_ticket`, migration 0243) — chạy ngoài lô có vé thì không xoá gì.
import { defineSql } from "./sql-registry.ts";

/** `dk(x)`: điều kiện «dòng thuộc đơn», `x` = `= ?1` (đếm một đơn) hoặc `IN (…vé…)` (xoá). */
export type BangXoaHan = readonly [bang: string, dk: (x: string) => string];
const CO_VE = "IN (SELECT order_id FROM v_ord_purge_ticket)";
/** Dấu trong lời báo khi câu gác ném: số dòng của đơn vừa đổi. */
export const DAU_SO_DONG_DOI = "xoa_han_so_dong_doi";
/** Dấu của trigger `ord_purge_ticket_only_trashed` (0243): đơn không còn ở dữ liệu đã xoá, hoặc đã xoá hẳn. */
export const DAU_KHONG_O_DA_XOA = "xoa_han_khong_o_da_xoa";

export interface CauXoaHan {
  dem: string;
  gac: string;
  xoa: readonly string[];
}
export function dungCauXoaHan(module: string, bang: readonly BangXoaHan[]): CauXoaHan {
  const dem = (b: BangXoaHan) => `(SELECT count(*) FROM ${b[0]} WHERE ${b[1]("= ?1")})`;
  return {
    dem: defineSql(module, "xoa_han_dem", `SELECT ${bang.map((b) => `${dem(b)} AS ${b[0]}`).join(", ")}`),
    gac: defineSql(module, "xoa_han_gac", `SELECT json_extract('{}', '${DAU_SO_DONG_DOI}') WHERE ${bang.map(dem).join(" + ")} <> ?2`),
    xoa: bang.map((b) => defineSql(module, `xoa_han_${b[0]}`, `DELETE FROM ${b[0]} WHERE ${b[1](CO_VE)}`)),
  };
}

/** Số dòng theo bảng của một đơn ở một module. */
export type SoDong = Readonly<Record<string, number>>;
/** Phần «xoá hẳn» của MỘT module; gốc lắp ráp ghép mọi phần vào một lô (orders không import module khác). */
export interface PhanXoaHan {
  dem: (db: D1Database, orderId: string) => Promise<SoDong>;
  gac: (db: D1Database, orderId: string, soDong: SoDong) => D1PreparedStatement;
  /** Câu CHƯA CHẠY, đúng thứ tự. `ids` chỉ dành cho module không đọc được view vé (feedback — hàng rào ADR-0127). */
  xoa: (db: D1Database, v: { ids: readonly string[]; at: string; by: string }) => D1PreparedStatement[];
}
export const tongDong = (s: SoDong): number => Object.values(s).reduce((a, b) => a + b, 0);

/** Ghép câu thành phần của module. `truoc`: câu riêng chạy trước các câu xoá (đưa khoá tệp vào hàng chờ, ghi rỗng chỗ dùng chung…). */
export const phanXoaHan = (c: CauXoaHan, truoc: PhanXoaHan["xoa"] = () => []): PhanXoaHan => ({
  dem: async (db, id) => {
    const r = await db.prepare(c.dem).bind(id).first<Record<string, number>>();
    if (!r) throw new Error("xoa_han_dem_rong"); // không đọc được thì không xoá
    return r;
  },
  gac: (db, id, s) => db.prepare(c.gac).bind(id, tongDong(s)),
  xoa: (db, v) => [...truoc(db, v), ...c.xoa.map((s) => db.prepare(s))],
});
