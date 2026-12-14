// LỆNH «CẤP / GỠ QUYỀN QUẢN TRỊ HỆ THỐNG» (ADR-0270 Đ2): phần THUẦN — ai được cấp, và lần cấp / gỡ thành thân của cửa đổi quyền nào đang có (PUT /api/staff/:id/roles với
// tài khoản đã gán vai trò, PUT /api/staff/:id/permissions với tài khoản kiểu cũ). MÁY CHỦ dùng (route POST /api/staff/:id/quan-tri-he-thong của accounts dựng thân rồi gọi
// hàm xử lý của cửa đó — không có đường ghi riêng); giao diện chỉ dùng `capDuocCho` / `giuQuanTriHeThong` để lọc danh sách. Không I/O. Import kèm đuôi .ts (chạy bằng `node --test`).
import { isExternalPermission, type PermissionCode } from "./permissions.ts";
import { ROLES, type RoleCode } from "./roles.ts";

const MA: PermissionCode = "SUPER_ADMIN";
/** Lý do ghi kèm dòng «Cộng thêm» khi cấp từ khối này (máy chủ đòi lý do cho mọi dòng chỉnh riêng) — chỉ dùng khi tài khoản chưa có lý do nào. */
export const LY_DO_CAP = "Cấp quyền Quản trị hệ thống";

export interface TaiKhoanXet { permissions: readonly PermissionCode[]; roles: readonly RoleCode[]; active: boolean; chuaKichHoat?: boolean; lamChoToChuc?: boolean }
export interface ChinhRieng { roles: RoleCode[]; adds: PermissionCode[]; removes: PermissionCode[]; reason: string | null }
export type CuaDoiQuyen =
  | { cua: "vai_tro"; body: { roles: RoleCode[]; adds: PermissionCode[]; removes: PermissionCode[]; reason: string } }
  | { cua: "quyen_cu"; body: { permissions: PermissionCode[] } }
  /** Quyền đến từ chính vai trò (vai trò IT): khối không tự bỏ vai trò của ai — mở màn Sửa tài khoản. */
  | { cua: "mo_sua" };

export const giuQuanTriHeThong = (s: { permissions: readonly PermissionCode[] }): boolean => s.permissions.includes(MA);

/** Cấp được cho: tài khoản nội bộ đang hoạt động, chưa giữ quyền. Tài khoản bên ngoài (Đối tác, Tài xế đối tác, người làm cho tổ chức) không bao giờ. */
export const capDuocCho = (s: TaiKhoanXet): boolean =>
  s.active && s.chuaKichHoat !== true && s.lamChoToChuc !== true && !giuQuanTriHeThong(s) && s.permissions.length > 0 && !s.permissions.some(isExternalPermission);

const vaiSinhQuyen = (roles: readonly RoleCode[]): boolean => roles.some((r) => ROLES[r].defaults.includes(MA));

/** Lý do sau lần cấp: giữ lý do cũ của các dòng chỉnh riêng khác và NỐI thêm lý do cấp, để nhật ký không gán lý do của quyền khác cho quyền này. Máy chủ nhận tối đa 200 ký tự. */
export function lyDoKhiCap(cu: string | null): string {
  const c = cu?.trim() ?? "";
  if (c === "" || c.includes(LY_DO_CAP)) return c || LY_DO_CAP;
  const noi = `${c}; ${LY_DO_CAP}`;
  return noi.length <= 200 ? noi : LY_DO_CAP;
}

/** Lần CẤP. `chinhRieng` = trạng thái vai trò vừa đọc từ máy chủ (null với tài khoản kiểu cũ, chưa gán vai trò). */
export function cuaCap(s: TaiKhoanXet, chinhRieng: ChinhRieng | null): CuaDoiQuyen {
  if (!chinhRieng || chinhRieng.roles.length === 0) return { cua: "quyen_cu", body: { permissions: [...s.permissions.filter((p) => p !== MA), MA] } };
  return {
    cua: "vai_tro",
    body: { roles: chinhRieng.roles, adds: [...chinhRieng.adds.filter((p) => p !== MA), MA], removes: chinhRieng.removes.filter((p) => p !== MA), reason: lyDoKhiCap(chinhRieng.reason) },
  };
}

/** Lần GỠ. Quyền nhờ dòng «Cộng thêm» thì bỏ dòng đó; quyền nhờ vai trò thì mở màn Sửa (đổi vai trò là việc của màn đó). */
export function cuaGo(s: TaiKhoanXet, chinhRieng: ChinhRieng | null): CuaDoiQuyen {
  if (!chinhRieng || chinhRieng.roles.length === 0) return { cua: "quyen_cu", body: { permissions: s.permissions.filter((p) => p !== MA) } };
  if (vaiSinhQuyen(chinhRieng.roles) || !chinhRieng.adds.includes(MA)) return { cua: "mo_sua" };
  const adds = chinhRieng.adds.filter((p) => p !== MA);
  return { cua: "vai_tro", body: { roles: chinhRieng.roles, adds, removes: chinhRieng.removes, reason: adds.length > 0 || chinhRieng.removes.length > 0 ? (chinhRieng.reason?.trim() || LY_DO_CAP) : "" } };
}
