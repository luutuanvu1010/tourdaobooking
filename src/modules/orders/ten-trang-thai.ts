// ADR-0277 Đ2 điểm 5 — tên ở huy hiệu trạng thái của đơn, tính ở máy chủ rồi gửi kèm từng đơn. MỘT chỗ cho danh sách Đơn hàng và chi tiết đơn, để tên ở hai nơi luôn trùng nhau
// (tiêu chí nghiệm thu 11). Vùng đơn KHÔNG đọc bảng của vùng tiền: số liệu tiền đi qua hàm `tienDatTen` do gốc lắp ráp tiêm (Hiến chương 5.3, ADR-0024 điều 4).
// KHÔNG tự kiểm quyền — route hỏi `can(` (ô xem đơn và ô xem tiền) trước khi gọi.
import type { OrderStatus } from "../../shared/contracts";
import type { Ctx } from "../../shared/router";
import { tenTrangThaiTheoTien, type TenTrangThai } from "../../shared/ten-trang-thai-don";

export interface DonCanTen { id: string; status: OrderStatus; completedAt?: string | null; /** Đơn chưa xác nhận đang có một yêu cầu xác nhận mở. */ dangCho: boolean }

/** Chỉ hỏi vùng tiền cho đơn đã xác nhận chưa «Hoàn thành» và đơn đã huỷ — đơn chưa xác nhận và đơn đã «Hoàn thành» có tên mà không cần số tiền. */
export async function tenTrangThaiCacDon(tienDatTen: Ctx["tienDatTen"], dons: readonly DonCanTen[]): Promise<Map<string, TenTrangThai>> {
  const tien = await tienDatTen({
    daXacNhan: dons.filter((d) => d.status === "confirmed" && !d.completedAt).map((d) => d.id),
    daHuy: dons.filter((d) => d.status === "cancelled").map((d) => d.id),
  });
  return new Map(dons.map((d) => [d.id, tenTrangThaiTheoTien({ status: d.status, dangCho: d.dangCho, completedAt: d.completedAt ?? null }, tien.get(d.id))]));
}
