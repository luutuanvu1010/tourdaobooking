// Điều kiện chặn «XOÁ» ĐỊA ĐIỂM — phần của dispatch (ADR-0247 Đ4, Đ7; migration 0203): `dd_phan_cong` = phân công đang mở (valid_to_at trống) gắn địa điểm. `id` = mã địa điểm.
// KHUNG của GÓI NỀN (2026-12-08): chữ ký đã chốt (kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md, mục «Tên đã chốt») — ném `chua_dung:` ⇒ router trả 503 (từ chối
// kín, lệnh Xoá địa điểm chưa chạy được). GÓI 3 (Địa điểm) điền thân bằng câu `defineSql` (câu đếm và câu gác dựng từ CÙNG hằng biểu thức — `cauDemVuongMau` / `gacTuDem` của
// src/shared/thung-rac-ho-so.ts; bài so đôi src/thung-rac-ho-so-cau-gac.test.ts) rồi khai tệp ở src/architecture.test.ts; KHÔNG đổi tên, KHÔNG đổi chữ ký (src/index.ts đã nối sẵn). CHỈ gốc
// lắp ráp gọi. Import kèm đuôi .ts.
import type { MaVuongXoa } from "../../shared/thung-rac-ho-so.ts";

const chuaDung = (ten: string): never => {
  throw new Error(`chua_dung:dispatch.${ten}`);
};

export async function demVuongDiaDiemDispatch(db: D1Database, id: string, homNay: string, bayGio: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  void db; void id; void homNay; void bayGio;
  return chuaDung("demVuongDiaDiemDispatch");
}
export function cauGacDiaDiemDispatch(db: D1Database, id: string, homNay: string, bayGio: string): D1PreparedStatement[] {
  void db; void id; void homNay; void bayGio;
  return chuaDung("cauGacDiaDiemDispatch");
}
