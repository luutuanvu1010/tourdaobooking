// Điều kiện chặn «XOÁ» ĐỊA ĐIỂM — phần của orders (ADR-0247 Đ4, Đ7; migration 0203): `dd_chang_don` = chặng đưa đón còn mở của đơn CHƯA XONG lấy địa điểm làm nơi đón hoặc nơi trả (bảng
// ord_transfer_leg KHÔNG có trigger — đơn nháp lưu lại bằng xoá rồi chèn, ADR-0047 — nên phần này cùng luật R7 «điểm MỚI phải đang dùng» là lớp chặn). `id` = mã địa điểm.
// TỆP NỬA NGHIÊM của orders (hằng `NUA_NGHIEM` ở src/architecture.test.ts): mọi câu qua `defineSql` (câu TĨNH, tham số ?N, bài EXPLAIN). Câu đếm và câu gác dựng từ CÙNG hằng biểu thức
// (`cauDemVuongMau` / `gacTuDem` của src/shared/thung-rac-ho-so.ts; bài so đôi src/thung-rac-ho-so-cau-gac.test.ts). CHỈ gốc lắp ráp gọi (src/index.ts đã nối). Import kèm đuôi .ts.
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, gacTuDem, type MaVuongXoa } from "../../shared/thung-rac-ho-so.ts";
import { DIEU_KIEN_DON_CON_SONG } from "./thung-rac-repo.ts";

/**
 * Chặng MỞ (`closed_at` trống) đón hoặc trả ở địa điểm ?1 của đơn CHƯA XONG — nháp (kể cả chờ xác nhận) hoặc đã xác nhận chưa giao (cùng vế «chưa xong» với `DEM_DON_DANG_LAM`), CHƯA XOÁ.
 * Đơn đang ở «Dữ liệu đã xoá» KHÔNG tính (gói 3 quyết, khác dịch vụ): người xoá địa điểm không mở được đơn đó để đổi nơi đón; khôi phục đơn sau này vẫn hiện tên điểm (view nhãn không lọc) và
 * luật R7 giữ điểm cũ của chặng đã lưu. Đơn đã giao, đã huỷ không chặn (lịch sử giữ tên — Đ5).
 */
export const DEM_CHANG_DON_THEO_DIA_DIEM = `(SELECT count(*) FROM ord_transfer_leg l JOIN orders o ON o.id = l.order_id
   WHERE (l.pickup_location_id = ?1 OR l.dropoff_location_id = ?1) AND l.closed_at IS NULL
     AND o.status IN ('draft', 'confirmed') AND o.delivered_at IS NULL AND ${DIEU_KIEN_DON_CON_SONG("o")})`;
const VUONG = defineSql("orders", "xoa_dia_diem_vuong", cauDemVuongMau([["dd_chang_don", DEM_CHANG_DON_THEO_DIA_DIEM]]));
const GAC = defineSql("orders", "xoa_dia_diem_gac_chang_don", gacTuDem("dd_chang_don", DEM_CHANG_DON_THEO_DIA_DIEM));

export async function demVuongDiaDiemOrders(db: D1Database, id: string, homNay: string, bayGio: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  void homNay; void bayGio; // điều kiện của orders không theo ngày
  return { dd_chang_don: (await db.prepare(VUONG).bind(id).first<{ dd_chang_don: number }>())?.dd_chang_don ?? 0 };
}
export function cauGacDiaDiemOrders(db: D1Database, id: string, homNay: string, bayGio: string): D1PreparedStatement[] {
  void homNay; void bayGio;
  return [db.prepare(GAC).bind(id)];
}
