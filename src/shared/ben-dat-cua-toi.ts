// ADR-0271 (chủ duyệt 2026-12-15): «đơn đứng tên mình» của tài khoản Đối tác — MỘT định nghĩa cho mọi đường đọc. Thuần, không I/O; chỉ máy chủ dùng (giao diện theo cờ `xemPhieu` máy chủ gửi).
import { holdsPartner, type PermissionHolder } from "./permissions.ts";

type Nguoi = Pick<PermissionHolder, "permissions"> & { partyId: string | null };
type Don = { status: string; bookerPartyId: string | null };

/** Tên thay cho người lập ở đơn lập giùm (Đ1 mục 5): đối tác biết đơn do Tour Đảo lập, không biết nhân viên nào. */
export const NGUOI_LAP_GIUM = "Tour Đảo";

/** Đ1 mục 1: hồ sơ của tài khoản Đối tác CHÍNH LÀ bên đặt hiện tại và đơn đã rời nháp. Giá trị của cờ `laBenDat` trong `can()`. */
export const laBenDatCuaDon = (who: Nguoi, o: Don): boolean =>
  holdsPartner(who) && who.partyId !== null && o.bookerPartyId === who.partyId && (o.status === "confirmed" || o.status === "cancelled");

/** Đ1 mục 5: đơn đứng tên mình do người KHÁC lập ⇒ bỏ mã, tên người lập và ghi chú thanh toán. Đơn mình lập, đơn mở theo đường khác: giữ nguyên. */
export function cheDonLapGium<T extends { staffName: string; staffId?: string; paymentNote?: string | null }>(o: T, lapGium: boolean): T {
  return lapGium ? { ...o, staffName: NGUOI_LAP_GIUM, ...("staffId" in o ? { staffId: "" } : {}), ...("paymentNote" in o ? { paymentNote: null } : {}) } : o;
}
