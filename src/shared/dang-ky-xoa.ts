// Luật thuần của nút «Xoá» và «Khôi phục» phiếu đăng ký (ADR-0264 Đ2). Dùng ở máy chủ (src/modules/dang-ky/thung-rac-route.ts) và giao diện (ẩn/hiện nút). Không I/O.

/** Năng lực của người gọi trên hàng chờ (cùng cách tính của xemHangCho): xác minh = registration.verify + party.view; duyệt = registration.approve; toàn quyền = SUPER_ADMIN. */
export interface NangLucXoaPhieu { xacMinh: boolean; duyet: boolean; toanQuyen: boolean }

/**
 * Bảng Đ2 mục 2 của ADR-0264 (người giữ «Quyền xoá» xoá được phiếu nào). Hàm này CHỈ xét trạng thái; «phiếu đang ở hàng chờ của người gọi» do câu đọc hàng chờ quyết (cùng điều kiện).
 * Không có nút Xoá: ĐANG ĐIỀN (chưa lên hàng chờ), ĐÃ RÚT, HẾT HẠN (đã nhả email), ĐÃ DUYỆT và đã đặt PIN (là tài khoản thật — xoá ở Quản lý tài khoản) — Đ2 mục 3.
 */
export function xoaPhieuDuocTheoTrangThai(trangThai: string, n: NangLucXoaPhieu): boolean {
  switch (trangThai) {
    case "CHO_XAC_MINH":
    case "CAN_BO_SUNG":
      return n.xacMinh;
    case "CHO_DUYET":
      return n.xacMinh || n.duyet;
    case "DA_DUYET":
      return n.duyet;
    case "TU_CHOI":
      return n.toanQuyen;
    default:
      return false;
  }
}

/** Trạng thái chưa kết thúc: xoá thì nhả email (Đ2 mục 4); khôi phục thì chèn danh tính mới (Đ2 mục 6). */
export const PHIEU_CHUA_KET_THUC: readonly string[] = ["DANG_DIEN", "CHO_XAC_MINH", "CAN_BO_SUNG", "CHO_DUYET"];

/**
 * Khôi phục có chèn danh tính mới cùng email không (Đ2 mục 6)? Chỉ khi phiếu VẪN chưa kết thúc (máy dọn có thể đã cho hết hạn trong lúc ở Thùng rác — Đ2 mục 8), lô Xoá đã đóng một danh tính, và danh
 * tính đó chưa bị ẩn danh (chuỗi che không phải email). Ngược lại: không chèn — không khoá lại email của phiếu đã kết thúc.
 */
export function khoiPhucCanDanhTinhMoi(trangThaiHienTai: string, danhTinhDaDong: { erased: boolean } | null): boolean {
  return PHIEU_CHUA_KET_THUC.includes(trangThaiHienTai) && danhTinhDaDong !== null && !danhTinhDaDong.erased;
}

