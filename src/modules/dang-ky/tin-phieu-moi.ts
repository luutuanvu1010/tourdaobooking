// Nguồn tin «có phiếu đăng ký đối tác mới» cho hộp thông báo và màn hình khoá. Gốc lắp ráp gọi (thongbao không import dang-ky). Chỉ mã phiếu, tên vai, lúc gửi — không tên, không liên hệ.
import type { DongPhieuDangKy } from "../../shared/thong-bao.ts";
import { maLoaiDoiTacDaXoa, tenLoaiVai } from "../parties";
import { phieuMoiGui } from "./repository.ts";

/** Phiếu gửi lần đầu từ mốc `tu`; có `maPhieu` thì chỉ phiếu đó. */
export async function phieuDangKyMoi(db: D1Database, tu: string, maPhieu: string | null = null): Promise<DongPhieuDangKy[]> {
  const ds = await phieuMoiGui(db, tu, maPhieu);
  if (ds.length === 0) return [];
  const [ten, daXoa] = await Promise.all([tenLoaiVai(db), maLoaiDoiTacDaXoa(db)]);
  return ds.map((r) => {
    const vai = r.role_code || r.org_role_code;
    // ADR-0292 Đ3: tin KHÔNG nêu vai trò đang ở Thùng rác, ở mọi trạng thái phiếu (tin không phải chứng từ nên không dùng ngoại lệ ruling 21 của hàng chờ).
    return { id: r.id, maPhieu: r.registration_id, tenVai: vai && !daXoa.has(vai) ? ten.get(vai) ?? null : null, luc: r.at };
  });
}
