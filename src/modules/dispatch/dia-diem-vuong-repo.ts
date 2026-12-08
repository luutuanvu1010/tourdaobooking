// Điều kiện chặn «XOÁ» ĐỊA ĐIỂM — phần của dispatch (ADR-0247 Đ4, Đ7; migration 0203): `dd_phan_cong` = phân công đang mở (`valid_to_at` trống) gắn địa điểm, của đơn chưa xong. `id` = mã
// địa điểm. Tệp NGHIÊM (STRICT của src/architecture.test.ts): mọi câu qua `defineSql`; đọc trạng thái đơn qua view công bố v_ord_order_state. Câu đếm và câu gác dựng từ CÙNG hằng biểu thức
// (`cauDemVuongMau` / `gacTuDem` của src/shared/thung-rac-ho-so.ts; bài so đôi src/thung-rac-ho-so-cau-gac.test.ts). CHỈ gốc lắp ráp gọi (src/index.ts đã nối). Import kèm đuôi .ts.
// Hôm nay không route nào của dispatch ghi `dsp_assignment.location_id` (chỉ trigger `xoa_dd_dsp_assignment` của 0203 chặn chèn dòng mới trỏ địa điểm đã xoá) — điều kiện này để phần dữ liệu
// cũ hoặc đường ghi sau này không bị bỏ sót.
import { defineSql } from "../../shared/sql-registry.ts";
import { cauDemVuongMau, gacTuDem, type MaVuongXoa } from "../../shared/thung-rac-ho-so.ts";

/**
 * Phân công MỞ gắn địa điểm ?1. Phân công không tự đóng khi đơn xong, nên chỉ tính dòng của đơn chưa huỷ, chưa giao, chưa xoá (cùng vế với `DEM_DON_DANG_PHU_TRACH_CUA_TAP`); dòng hạt dịch vụ
 * (`order_id` trống) tính luôn — không có đơn để xét thì coi là còn mở (nghiêng về chặn).
 */
export const DEM_PHAN_CONG_THEO_DIA_DIEM = `(SELECT count(*) FROM dsp_assignment a
   WHERE a.location_id = ?1 AND a.valid_to_at IS NULL
     AND (a.order_id IS NULL OR EXISTS (SELECT 1 FROM v_ord_order_state o WHERE o.id = a.order_id AND o.status <> 'cancelled' AND o.delivered_at IS NULL AND o.is_trashed = 0)))`;
const VUONG = defineSql("dispatch", "xoa_dia_diem_vuong", cauDemVuongMau([["dd_phan_cong", DEM_PHAN_CONG_THEO_DIA_DIEM]]));
const GAC = defineSql("dispatch", "xoa_dia_diem_gac_phan_cong", gacTuDem("dd_phan_cong", DEM_PHAN_CONG_THEO_DIA_DIEM));

export async function demVuongDiaDiemDispatch(db: D1Database, id: string, homNay: string, bayGio: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  void homNay; void bayGio; // điều kiện của dispatch không theo ngày
  return { dd_phan_cong: (await db.prepare(VUONG).bind(id).first<{ dd_phan_cong: number }>())?.dd_phan_cong ?? 0 };
}
export function cauGacDiaDiemDispatch(db: D1Database, id: string, homNay: string, bayGio: string): D1PreparedStatement[] {
  void homNay; void bayGio;
  return [db.prepare(GAC).bind(id)];
}
