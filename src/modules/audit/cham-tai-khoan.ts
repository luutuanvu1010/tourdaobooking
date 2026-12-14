// "Chạm quyền truy cập" (ADR-0125 đ5; lát H-4 Gói 2) — MỘT nguồn tên, khớp từng chữ với view v_aud_cham_tai_khoan (migration *_xac_minh_ho_so.sql).
// Thuần, không I/O. Đổi danh sách = migration mới tạo lại view + sửa tệp này cùng commit (bài cham-tai-khoan.test.ts).
import type { AuditAction } from "../../shared/audit-actions.ts";

/** Chữ nhật ký `staff_updated` khi đổi SĐT đăng nhập — accounts GHI bằng hằng này, view NHẬN bằng chính chữ này. */
export const CHI_TIET_DOI_SDT = "đổi SĐT đăng nhập";
export type LoaiCham = "TAO" | "VINH_VIEN" | "CUA_SO_30";

export const CHAM_TAI_KHOAN = {
  TAO: ["staff_created"],
  // Trao quyền đăng nhập thay: áp vĩnh viễn (chủ duyệt 2026-10-16 "bịt kẽ hở 30 ngày"). Hai tên ADR-0121 đặt trước, CHƯA ai ghi.
  VINH_VIEN: ["pin_reset", "mfa_reset", "mfa_grace_reopened", "mfa_exception_set"],
  // staff_reactivated: ruling Q2 (chủ, hướng siết, vòng sửa 1 lát H-4) — kích hoạt lại là bật đăng nhập trở lại cho tài khoản, tính như chạm trong 30 ngày.
  CUA_SO_30: ["passkey_removed", "login_unlocked", "permission_changed", "account_roles_changed", "staff_role_changed", "staff_reactivated"],
  CUA_SO_30_THEO_CHI_TIET: [{ action: "staff_updated", chua: CHI_TIET_DOI_SDT }],
  KHONG_CHAM: {
    staff_suspended: "Ngưng tài khoản lấy mất quyền đăng nhập, không trao quyền cho ai.",
    staff_trashed: "Xoá tài khoản (ADR-0238 Phần 2) ngưng tài khoản, đăng xuất mọi máy, gỡ Face ID — chỉ lấy mất quyền đăng nhập, không trao quyền cho ai.",
    staff_restored: "Khôi phục tài khoản không bật lại tài khoản (vẫn ngưng — ADR-0164 Đ5, ADR-0238 Đ6 giữ nguyên); mở lại phải qua «Kích hoạt lại» (staff_reactivated, tầng 30 ngày).",
    pin_changed: "Chính chủ tự đổi PIN của mình.",
    login_email_set: "Chính chủ tự thêm / đổi email đăng nhập của mình sau khi chứng minh PIN và hộp thư (ADR-0259 Đ5); không trao quyền đăng nhập cho ai khác.",
    passkey_added: "Chính chủ tự bật Face ID.",
    pin_set_by_passkey: "Chính chủ đặt PIN mới bằng Face ID của mình.",
    pin_reset_by_email: "Chính chủ đặt PIN mới bằng mã gửi tới email đăng nhập của mình (ADR-0263); không đăng nhập luôn, không trao quyền đăng nhập cho ai khác.",
    staff_synced: "Đồng bộ Sheet do hệ thống làm, không có người làm.",
    session_policy_changed: "Chính sách chung, không nhắm một tài khoản.",
    role_grant_policy_changed: "Chính sách chung theo vai trò, không nhắm một tài khoản (ADR-0240).",
    root_account_changed: "Chuyển tài khoản gốc không đổi quyền, mã PIN hay cách đăng nhập của tài khoản nào (ADR-0270).",
    session_revoked: "Đăng xuất máy chỉ lấy mất quyền đăng nhập.",
    mfa_enabled: "Chính chủ tự bật lớp hai.",
    mfa_removed: "Chính chủ tự gỡ lớp hai của mình.",
    mfa_recovery_regenerated: "Chính chủ tự tạo mã dự phòng.",
    acting_role_set: "Quản trị hệ thống tự bật chế độ xem như vai trò khác (ADR-0180); chỉ đổi giao diện của chính máy đó, không trao quyền đăng nhập cho ai.",
    bottom_tabs_changed: "Chính chủ tự chọn nút thanh dưới điện thoại (ADR-0187 Đ2.3); sở thích hiển thị, không trao quyền đăng nhập cho ai.",
    acting_role_cleared: "Quản trị hệ thống tự thoát chế độ xem như vai trò khác (ADR-0180); chỉ thu hẹp lại về quyền thật.",
    refuse_counter_reset: "Đặt lại số lần Từ chối (ADR-0032) chỉ đổi bộ đếm hạn mức, không trao hay lấy quyền đăng nhập.",
  },
} as const satisfies {
  TAO: readonly AuditAction[]; VINH_VIEN: readonly AuditAction[]; CUA_SO_30: readonly AuditAction[];
  CUA_SO_30_THEO_CHI_TIET: readonly { action: AuditAction; chua: string }[]; KHONG_CHAM: Readonly<Partial<Record<AuditAction, string>>>;
};
