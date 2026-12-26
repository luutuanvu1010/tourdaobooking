// KHUNG «XOÁ HẲN» ĐƠN (ADR-0288 Đ3, Đ6) phía máy chủ: mỗi module chủ khai DANH SÁCH BẢNG của mình có dòng thuộc đơn, theo thứ tự xoá (con trước cha). Từ MỘT danh sách đó dựng ba câu
// không thể lệch nhau: câu đếm (cho sổ xoá), câu gác (số dòng đổi giữa lúc đếm và lúc ghi thì cả lô lui) và các câu xoá.
// Câu xoá KHÔNG nhận mã đơn: nó xoá đúng dòng của các đơn đang có vé xoá (`v_ord_purge_ticket`, migration 0243) — chạy ngoài lô có vé thì không xoá gì.

/** `dk(x)`: điều kiện «dòng thuộc đơn», `x` = `= ?1` (đếm một đơn) hoặc `IN (…vé…)` (xoá). */
export type BangXoaHan = readonly [bang: string, dk: (x: string) => string];
export const CO_VE = "IN (SELECT order_id FROM v_ord_purge_ticket)";
/** Dấu trong lời báo khi câu gác ném: số dòng của đơn vừa đổi. */
export const DAU_SO_DONG_DOI = "xoa_han_so_dong_doi";
/** Dấu của trigger `ord_purge_ticket_only_trashed` (0243): đơn không còn ở dữ liệu đã xoá, hoặc đã xoá hẳn. */
export const DAU_KHONG_O_DA_XOA = "xoa_han_khong_o_da_xoa";

/** Biểu thức đếm dòng của đơn ?1 ở một bảng. */
const demBang = (b: BangXoaHan): string => `(SELECT count(*) FROM ${b[0]} WHERE ${b[1]("= ?1")})`;
/** Ba câu dựng từ MỘT danh sách bảng. Module tự đăng ký từng câu bằng `defineSql` ở cấp đầu tệp (bài K-A-1 của src/architecture.test.ts). */
export const sqlDem = (bang: readonly BangXoaHan[]): string => `SELECT ${bang.map((b) => `${demBang(b)} AS ${b[0]}`).join(", ")}`;
export const sqlGac = (bang: readonly BangXoaHan[]): string => `SELECT json_extract('{}', '${DAU_SO_DONG_DOI}') WHERE ${bang.map(demBang).join(" + ")} <> ?2`;
export const sqlXoa = (b: BangXoaHan): string => `DELETE FROM ${b[0]} WHERE ${b[1](CO_VE)}`;
export interface CauXoaHan {
  dem: string;
  gac: string;
  xoa: readonly string[];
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
