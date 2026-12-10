// Luật thuần cho "Toàn quyền xem như vai khác" (ADR-0180).
// Tệp thuần: không import module máy chủ hay giao diện.
import { MA_VAI, type PermissionCode } from "./permissions.ts";
import type { ChinhSachQuyenXoa, GocQuyenXoa } from "./roles.ts";

/** Quá chừng này phút không hoạt động thì phiên tự thoát chế độ xem như vai khác. */
export const HAN_XEM_NHU_VAI_PHUT = 60;

/**
 * Các mã quyền Toàn quyền được chọn để xem như: mọi VAI trừ chính Toàn quyền. ADR-0238 Đ2: «Quyền xoá» (DATA_TRASH) không phải vai nên không vào — đưa vào thì phải dựng
 * lại bảng aut_session (CHECK của acting_role, migration 0145).
 */
export const VAI_CHON_DUOC: readonly PermissionCode[] = MA_VAI.filter((p) => p !== "SUPER_ADMIN");

export function laVaiChonDuoc(x: unknown): x is PermissionCode {
  return typeof x === "string" && (VAI_CHON_DUOC as readonly string[]).includes(x);
}

/** Đã quá hạn chưa, tính từ lần hoạt động gần nhất (ISO UTC). Ngày hỏng thì coi là đã hết hạn. */
export function daHetHan(lastSeenIso: string, nowMs: number): boolean {
  const t = Date.parse(lastSeenIso);
  if (Number.isNaN(t)) return true;
  return nowMs - t > HAN_XEM_NHU_VAI_PHUT * 60 * 1000;
}

// Bản chép GOC_QUYEN_XOA_THU_TU (roles.ts): nhập giá trị từ roles.ts kéo cả tệp đó (~2,7 KB) vào gói trang Đơn hàng (trần byte ở src/goi-trang-nhe.test.ts). Bài xem-nhu-vai.test.ts giữ khớp.
const GOC_QUYEN_XOA: readonly GocQuyenXoa[] = ["ADMIN", "ACCOUNTING", "SALES_MANAGER", "HR"];

/**
 * Quyền có hiệu lực của phiên: đang xem như vai nào thì chỉ còn vai đó, không thì giữ quyền thật.
 * ADR-0244 Đ1 (sửa ADR-0180 Đ1.2): đóng vai Quản trị, Kế toán, Quản lý bán hàng (ADR-0264 Đ3: và Nhân sự) thì cộng «Quyền xoá» (`DATA_TRASH`) khi công tắc «Quyền xoá theo vai trò» CỦA VAI ĐÓ bật
 * (ADR-0240 Đ1). `chinhSachXoa` chỉ cần khi đang đóng vai; `null` = chưa đọc được ⇒ không cộng (từ chối kín). Tham số BẮT BUỘC để mọi nơi gọi phải tự nói đã đọc công tắc hay chưa.
 */
export function quyenHieuLuc(real: readonly PermissionCode[], acting: PermissionCode | null, chinhSachXoa: ChinhSachQuyenXoa | null): PermissionCode[] {
  if (acting === null) return [...real];
  // ADR-0180 Đ1.2 "đúng bộ quyền của mã được chọn": tài khoản Quản lý bán hàng thật luôn kèm Bán hàng (ADR-0169 Đ1), thiếu SALES thì không qua cổng văn phòng / bán hàng.
  const vai: PermissionCode[] = acting === "SALES_MANAGER" ? ["SALES_MANAGER", "SALES"] : [acting];
  const goc = GOC_QUYEN_XOA.find((g) => g === acting);
  return goc !== undefined && chinhSachXoa?.[goc] === true ? [...vai, "DATA_TRASH"] : vai;
}

/**
 * Quyền THẬT của tài khoản đang gọi, dù phiên có đang "xem như" vai khác (ADR-0180 Đ3). Dùng cho mọi quyết định không được đổi theo vai đang đóng:
 * cổng bảo trì, chính sách bảo mật hai lớp (cách được dùng, bắt buộc hay không, yếu tố cuối).
 */
export function quyenThat(staff: { readonly permissions: readonly PermissionCode[]; readonly realPermissions?: readonly PermissionCode[] }): readonly PermissionCode[] {
  return staff.realPermissions ?? staff.permissions;
}

/**
 * Lớp thứ hai của cổng bật / thoát "xem như vai khác" (ADR-0180 Đ3): quyền THẬT có mã SUPER_ADMIN. Route đòi CẢ ô `settings.ops` của bảng quyền LẪN điều này,
 * để cổng không đổi nghĩa nếu một ngày ô đó được mở cho quyền khác.
 */
export function laToanQuyenThat(staff: { readonly permissions: readonly PermissionCode[]; readonly realPermissions?: readonly PermissionCode[] }): boolean {
  return quyenThat(staff).includes("SUPER_ADMIN");
}
