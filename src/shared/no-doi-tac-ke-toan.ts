// ADR-0226 (Việc 6, chủ duyệt 21/11/2026): Kế toán thuần xem đơn ĐỐI TÁC theo số nợ với Tour Đảo, không theo giá đối tác bán cho khách. MỘT luật thuần dùng chung máy chủ
// (`GET /api/orders`, `GET /api/orders/dashboard`, `POST /api/ledger/balances` bỏ số bán lẻ của đơn đối tác) và giao diện (chọn nhãn). Đây là luật HIỂN THỊ (siết bớt số được gửi),
// không cho thêm quyền: người không thuộc luật vẫn đi đúng đường cũ.
import type { PermissionHolder } from "./permissions.ts";

/**
 * Quyền làm người xem thôi là «Kế toán thuần»: giữ một trong các quyền này thì đi đường cũ. Bốn quyền văn phòng lập / sửa / duyệt đơn nên cần giá bán cho khách; quyền Đối tác (kể cả
 * tài khoản lai dữ liệu cũ) đi đường cũ vì số nợ đối tác là tiền thương mại của đại lý KHÁC — bài `so-la-thuong-mai-toan-nen-tang.test.ts` bắt lộ ở `POST /api/ledger/balances`.
 */
const GIU_GIA_BAN = new Set(["SALES", "SALES_MANAGER", "ADMIN", "SUPER_ADMIN", "PARTNER", "DRIVER_PARTNER"]);

/** Kế toán thuần: có quyền Kế toán, KHÔNG có Bán hàng / Quản lý bán hàng / Quản trị / Toàn quyền (chủ chọn khuyến nghị 6A), cũng không có quyền Đối tác. */
export function keToanThuan(who: Pick<PermissionHolder, "permissions">): boolean {
  return who.permissions.includes("ACCOUNTING") && !who.permissions.some((p) => GIU_GIA_BAN.has(p));
}

/**
 * ADR-0279 Đ3 mục 2 (chủ duyệt 21/12/2026 «Duyệt, mọi vai»): đường chọn SỐ GỬI cho đơn đại lý ở `POST /api/ledger/balances` (cột «Còn thu» của Đơn hàng, Trang chủ).
 *  - `ke-toan-thuan`: như ADR-0226 — số nợ, không bao giờ có số bán lẻ (kể cả khi gửi dấu «xin số bán lẻ»).
 *  - `nhan-vien`: tài khoản KHÔNG giữ quyền Đối tác — số nợ ở đơn có cả `money.view` lẫn `order.terms.view` trong phạm vi đơn (route hỏi từng đơn); «Việc của tôi» xin số bán lẻ thì đi đường cũ.
 *  - `doi-tac`: tài khoản chỉ giữ quyền Đối tác — số nợ ở đúng những đơn mở được phiếu công nợ (`xemDuocPhieuCongNo`, route hỏi từng đơn).
 *  - `cu`: tài khoản lai mã nội bộ + Đối tác (dữ liệu cũ) — đường cũ, số nợ đối tác là tiền thương mại của đại lý khác (ADR-0226 Đ1).
 * Luật HIỂN THỊ: chỉ chọn số nào được gửi, không cho thêm quyền xem đơn (route lọc `order.view`, `money.view` trước).
 */
export type DuongSoDonDaiLy = "ke-toan-thuan" | "nhan-vien" | "doi-tac" | "cu";
export function duongSoDonDaiLy(who: Pick<PermissionHolder, "permissions">): DuongSoDonDaiLy {
  if (keToanThuan(who)) return "ke-toan-thuan";
  if (!who.permissions.includes("PARTNER")) return "nhan-vien";
  return who.permissions.every((p) => p === "PARTNER") ? "doi-tac" : "cu";
}

/** Nhãn của số nợ (giữ dấu, từ phiếu công nợ): âm ⇒ Tour Đảo nợ đối tác, hiện số dương với nhãn đảo chiều. */
export function nhanNoDoiTac(no: number): { nhan: string; soTien: number } {
  return no < 0 ? { nhan: "Tour Đảo cần trả lại đối tác", soTien: -no } : { nhan: "Đối tác nợ Tour Đảo", soTien: no };
}

export const NHAN_THU_HO_TIEN_MAT = "Tour Đảo đã thu hộ tiền mặt";

/** ADR-0280 «Chữ chờ chủ chọn» (chủ duyệt theo cột «Khuyến nghị» 22/12/2026): dòng chính ở trang đơn khi ĐỐI TÁC đọc. */
export const NHAN_BAN_CON_PHAI_TRA = "Bạn còn phải trả Tour Đảo";
/**
 * Nhãn dòng chính của trang đơn (ADR-0280 Đ1 mục 6): cùng nhãn với cột «Còn thu» (`nhanNoDoiTac`), riêng đối tác đọc số họ còn nợ thì là «Bạn còn phải trả Tour Đảo».
 * Chiều ngược (số âm) giữ nhãn «Tour Đảo cần trả lại đối tác» cho mọi người đọc — ADR không đặt chữ riêng cho chiều này.
 */
export function nhanNoTrangDon(no: number, doiTacDoc: boolean): string {
  return doiTacDoc && no >= 0 ? NHAN_BAN_CON_PHAI_TRA : nhanNoDoiTac(no).nhan;
}

/**
 * Câu của MỘT dòng «ai đang cầm tiền của đơn» trong khối «Kế toán» ở trang đơn. Chủ chọn 22/12/2026 («Ghi rõ tiền đang giữ», câu hỏi 5 của báo cáo kết quả ADR-0280):
 * ở đơn đi luật công nợ CHƯA chốt bước «Đối tác đã trả đủ», dòng của bên đặt nói rõ đó là tiền khách họ đang giữ, gồm cả hoa hồng — dòng hoa hồng chỉ vào sổ lúc chốt bước,
 * nên trước đó số này lớn hơn «Đối tác nợ Tour Đảo» đúng bằng hoa hồng và không phải số phải thu. Mọi dòng khác (nhân viên, hướng dẫn viên, nhà cung cấp, đơn không đi luật
 * công nợ, đơn đã chốt bước) giữ câu chủ duyệt 18/10/2026. `soTien` là chuỗi đã định dạng (`vnd`).
 */
export function cauTienDangGiu(ten: string, soTien: string, benDatDonCongNoChuaChot: boolean): string {
  return benDatDonCongNoChuaChot ? `${ten} đang giữ ${soTien} tiền khách của đơn này, gồm cả hoa hồng` : `${ten} còn ${soTien} chưa nộp về công ty`;
}
