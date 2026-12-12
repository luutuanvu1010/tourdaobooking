// Điều kiện chặn «XOÁ» ĐIỂM ĐẾN — phần của orders (ADR-0267 Đ2 bản một; migration 0237): `dden_don_chua_xong` = đơn CHƯA XONG mang điểm đến (`orders.destination_code`). Bảng `orders`
// KHÔNG có trigger đọc dấu của điểm đến (kế hoạch 2026-12-11 mục D-3, D-4: «dựa vào máy chủ») nên phần này cùng luật «điểm đến đang bật» của lệnh lập đơn là lớp chặn.
// TỆP NỬA NGHIÊM của orders (hằng `NUA_NGHIEM` ở src/architecture.test.ts): mọi câu qua `defineSql`. Câu đếm và câu gác dựng từ CÙNG hằng biểu thức (bài so đôi
// src/thung-rac-ho-so-cau-gac.test.ts). CHỈ gốc lắp ráp gọi. Import kèm đuôi .ts.
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, gacTuDem, type MaVuongXoa } from "../../shared/thung-rac-ho-so.ts";

/**
 * Đơn CHƯA XONG của điểm đến ?1 — nháp (kể cả chờ xác nhận) hoặc đã xác nhận chưa giao (cùng vế «chưa xong» với `DEM_CHANG_DON_THEO_DIA_DIEM`). Đơn đang ở «Dữ liệu đã xoá» CŨNG tính
 * (siết so với kế hoạch, đúng tiền lệ ADR-0238 Phần 3 «thứ dùng nó đang ở dữ liệu đã xoá vẫn cản»: đơn khôi phục sẽ mang một điểm đến đã xoá). Đơn đã giao, đã huỷ không chặn (Đ4).
 */
export const DEM_DON_CHUA_XONG_THEO_DIEM_DEN = `(SELECT count(*) FROM orders o WHERE o.destination_code = ?1 AND o.status IN ('draft', 'confirmed') AND o.delivered_at IS NULL)`;
const VUONG = defineSql("orders", "xoa_diem_den_vuong", cauDemVuongMau([["dden_don_chua_xong", DEM_DON_CHUA_XONG_THEO_DIEM_DEN]]));
const GAC = defineSql("orders", "xoa_diem_den_gac_don", gacTuDem("dden_don_chua_xong", DEM_DON_CHUA_XONG_THEO_DIEM_DEN));

export async function demVuongDiemDenOrders(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  return { dden_don_chua_xong: (await db.prepare(VUONG).bind(ma).first<{ dden_don_chua_xong: number }>())?.dden_don_chua_xong ?? 0 };
}
export function cauGacDiemDenOrders(db: D1Database, ma: string): D1PreparedStatement[] {
  return [db.prepare(GAC).bind(ma)];
}
