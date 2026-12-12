// CHỈ DẪN KHI XOÁ BỊ VƯỚNG (đặc tả 2026-12-08-nut-xoa-va-chi-dan-khi-vuong, chủ «Duyệt cả ba» 8/12): mỗi lý do vướng của lệnh Xoá ⇒ MỘT đích (màn xử lý, theo bảng
// TRANG — cùng điều kiện hiện mục menu, nên nút chỉ hiện cho người mở được màn đó) hoặc `null` (không tự gỡ được: nhờ người khác / tải lại / chờ), kèm cảnh báo an toàn khi
// lý do chạm tiền, khách đang đi hoặc vé đã gửi. `Record` trên MỌI mã ⇒ thêm mã vướng mới mà quên khai là typecheck đỏ (src/shared/chi-dan-vuong-xoa.test.ts canh thêm).
// Nút chỉ MỞ màn, không ghi gì; máy chủ không đổi điều kiện xoá nào. Tên nút «Mở <tên màn>» (chủ chọn 8/12, câu 3). Thuần, không I/O. Import kèm đuôi .ts.
// KHÔNG import tệp này từ web/orders.ts (gói Đơn hàng đang ở trần dung lượng): chỉ trang chi tiết và các trang có hộp Xoá dùng.
import type { PermissionHolder } from "./permissions.ts";
import { TRANG, moTrang, nhanTheoDuong, type KhoaTrang, type TrangDich } from "./muc-giao-dien.ts";
import type { MaVuongXoa, VuongXoa } from "./thung-rac-ho-so.ts";

/** Ba câu cảnh báo (trạng thái «cho-chon» ở bảng tham chiếu — AI viết 8/12). */
export const CANH_BAO_VUONG_XOA = {
  tien: "Việc này chạm tiền: làm sai sẽ lệch sổ công nợ. Chưa chắc thì nhờ Kế toán, đừng huỷ khoản tiền chỉ để xoá được.",
  chuyen: "Chuyến sắp chạy: đổi người hoặc gỡ khách thì báo tài xế và khách trước.",
  ve: "Vé đã gửi khách mà thu hồi hoặc huỷ thì khách không dùng được nữa.",
} as const;
export type LoaiCanhBao = keyof typeof CANH_BAO_VUONG_XOA;

/** Mã lý do RIÊNG của lệnh Xoá đơn (không thuộc `MaVuongXoa`: route đơn trả mã đơn lẻ). */
export type MaVuongDon = "don_con_khach_tren_chuyen" | "don_con_ve_mo" | "don_co_tien" | "bo_qua_don_co_tien";

interface DichVuong { trang: KhoaTrang | null; canhBao?: LoaiCanhBao }
const d = (trang: KhoaTrang | null, canhBao?: LoaiCanhBao): DichVuong => (canhBao ? { trang, canhBao } : { trang });

export const DICH_VUONG_XOA: Readonly<Record<MaVuongXoa | MaVuongDon, DichVuong>> = {
  // Hồ sơ, tài khoản
  don_chua_xoa: d("donHang"),
  don_dang_lam: d("donHang"),
  don_dang_phu_trach: d("donHang"),
  ban_hang_phu_trach: d("donHang"),
  ban_hang_duoc_moi: d("donHang"),
  chuyen_chua_xong: d("dieuPhoi", "chuyen"),
  xe_dang_dung: d("xe"),
  chi_phi_chua_chot: d(null, "tien"), // chờ chuyến kết thúc
  so_du: d("soCongNo", "tien"),
  tra_sau_con_no: d("soCongNo", "tien"),
  han_muc_tra_sau: d("capDaiLy", "tien"),
  dieu_chinh_cho_duyet: d("dieuChinhCongNo", "tien"),
  khoan_thu_cho_xac_nhan: d("soCongNo", "tien"),
  khoan_nop_cho_xac_nhan: d("soCongNo", "tien"),
  dieu_khoan_cung_ung: d("nguoiBan"),
  don_cho_chup_bu: d("chupBu"),
  muc_hoa_hong_rieng: d("hoaHong"),
  cap_rieng: d("capDaiLy"),
  quan_ly_to_chuc: d("danhBa"),
  quan_he_mo: d("danhBa"),
  phieu_dang_ky: d("phieuDangKy"),
  loi_moi_dang_giu: d("phieuDangKy"),
  yeu_cau_chuyen_mo: d("danhBa"),
  phieu_ho_tro: d("gopY"),
  toan_quyen_cuoi: d(null),
  quan_tri_cuoi: d(null),
  // Dịch vụ
  dv_don_chua_xong: d("donHang"),
  dv_don_o_thung_rac: d(null),
  dv_muc_hoa_hong: d("hoaHong"),
  dv_dieu_khoan: d("nguoiBan"),
  dv_luat_ban: d("luatBan"),
  dv_tra_sau: d("dichVu"),
  dv_tra_checkin: d("dichVu"),
  dv_gia_mua_vu: d("dichVu"),
  dv_gia_mua_vu_cho_duyet: d("dichVu"),
  dv_chinh_sach_gia: d("dichVu"),
  dv_ngung_ban_ngay: d("dichVu"),
  dv_chuong_trinh_phi: d("phiDon"),
  dv_phi_don: d("phiDon"),
  dv_lo_ve: d("veKho", "ve"),
  // Vai trò (loại đối tác)
  ld_ho_so_mang: d("danhBa"),
  ld_ho_so_da_xoa: d(null),
  ld_muc_hoa_hong: d("hoaHong"),
  ld_gan_cap: d("hoaHong"),
  ld_luat_ban: d("luatBan"),
  ld_cap_tu_dang_ky: d("hoaHong"),
  ld_phieu_dang_ky: d("phieuDangKy"),
  ld_mo_dang_ky: d("phieuDangKy"),
  // Cấp độ đại lý
  ct_gan_loai: d("hoaHong"),
  ct_gan_doi_tac: d("capDaiLy"),
  ct_doi_tac_da_xoa: d(null),
  ct_muc_hoa_hong: d("hoaHong"),
  ct_cap_tu_dang_ky: d("hoaHong"),
  ct_giam_phi: d("phiDon"),
  ct_dieu_kien_phi: d("phiDon"),
  // Mức hoa hồng
  mh_don_cho_chup_bu: d("chupBu"),
  mh_don_da_xoa_cho_chup_bu: d(null),
  // Xe (ADR-0247)
  xe_chuyen_chua_xong: d("dieuPhoi", "chuyen"),
  xe_khung_ban: d("lichXeBan"),
  // Địa điểm (ADR-0247)
  dd_chang_don: d("donHang"),
  dd_diem_dung: d("dieuPhoi", "chuyen"),
  dd_mau_chang: d("dichVu"),
  dd_de_nghi_chuyen: d("deNghi", "chuyen"),
  dd_vai_mo: d("danhBa"),
  dd_phan_cong: d("donHang"),
  // Chuyến xe (ADR-0267 bản một)
  cx_con_khach: d("dieuPhoi", "chuyen"),
  cx_tien_xe: d(null, "tien"), // không tự gỡ được: sổ tiền xe giữ đủ từng dòng
  cx_de_nghi_chuyen: d("deNghi", "chuyen"),
  // Điểm đến (ADR-0267 bản một)
  dden_nhom: d("dichVu"),
  dden_dia_diem: d("diaDiem"),
  dden_don_chua_xong: d("donHang"),
  dden_chuyen_chua_xong: d("dieuPhoi", "chuyen"),
  // Khu vực địa điểm (ADR-0267 bản một)
  kv_dia_diem: d("diaDiem"),
  kv_dia_diem_da_xoa: d(null),
  kv_phi_don: d("phiDon"),
  // Nhóm dịch vụ (ADR-0267 bản một)
  nhom_con_dich_vu: d("dichVu"),
  nhom_dich_vu_da_xoa: d(null),
  nhom_dac_diem: d("dacDiem"),
  nhom_gia: d("dichVu"),
  nhom_hoa_hong: d("hoaHong"),
  nhom_dieu_khoan: d("nguoiBan"),
  nhom_luat_ban: d("luatBan"),
  nhom_phi_don: d("phiDon"),
  // Đặc điểm dịch vụ (ADR-0267 bản một)
  ddv_dang_gan: d("dacDiem"),
  ddv_luat_ban: d("luatBan"),
  // Vừa đổi giữa lúc kiểm và lúc ghi: tải lại là đủ
  tap_ho_so_doi: d(null),
  ho_so_tai_khoan_doi: d(null),
  tra_sau_doi: d(null),
  dieu_khoan_doi: d(null),
  // Đơn hàng
  don_con_khach_tren_chuyen: d("dieuPhoi", "chuyen"),
  don_con_ve_mo: d(null, "ve"), // danh sách «Từng vé của đơn» nằm ngay trên trang đơn
  don_co_tien: d(null, "tien"), // chỉ Quản trị hệ thống xoá được
  bo_qua_don_co_tien: d(null, "tien"),
};

/** Câu chỉ dẫn THÊM cho lý do của lệnh Xoá đơn (câu máy chủ chỉ nêu điều vướng, chưa nói làm gì). CHO-CHON. */
export const CAU_TIEP_VUONG_DON: Readonly<Partial<Record<MaVuongDon, string>>> = {
  don_con_khach_tren_chuyen: "Gỡ khách của đơn khỏi chuyến hoặc huỷ chuyến ở «Điều phối xe», rồi xoá lại.",
  don_con_ve_mo: "Đóng hộp này, xem «Từng vé của đơn» ở khối Vé điện tử.", // câu 3.77 (đặc tả 2026-12-08-xem-tung-ve-cua-don mục 7), chuyển về bảng chung
};

export interface DongChiDan { cau: string; canhBao: string | null; mo: { nhan: string; href: string } | null }

/** Tên màn của một khoá trang (CHÍNH chữ menu). */
export function tenManCua(k: KhoaTrang): string {
  return nhanTheoDuong(TRANG[k].duong) ?? k;
}

/**
 * Một dòng chỉ dẫn. Nút «Mở <tên màn>» chỉ khi: có đích, người này mở được màn đó (`hien` + `moTrang` — cùng điều kiện mục menu), và màn đó KHÁC màn đang đứng
 * (`duongHienTai`; đang ở đó rồi thì câu đã nói mục nào). `thamSo` (vd `?ngay=` của Điều phối xe) chỉ nối khi có.
 */
export function dongChiDan(ma: MaVuongXoa | MaVuongDon, cau: string, nguoi: PermissionHolder, duongHienTai: string, thamSo = ""): DongChiDan {
  const dich = DICH_VUONG_XOA[ma];
  const canhBao = dich.canhBao ? CANH_BAO_VUONG_XOA[dich.canhBao] : null;
  const k = dich.trang;
  if (k === null) return { cau, canhBao, mo: null };
  const t: TrangDich = TRANG[k];
  const moDuoc = t.hien(nguoi) && moTrang(k, nguoi) && t.duong !== duongHienTai;
  return { cau, canhBao, mo: moDuoc ? { nhan: `Mở ${tenManCua(k)}`, href: t.duong + thamSo } : null };
}

/** Danh sách vướng (409 `con_vuong` — thân `vuong`) ⇒ các dòng chỉ dẫn. */
export const chiDanTuVuong = (vuong: readonly VuongXoa[], nguoi: PermissionHolder, duongHienTai: string): DongChiDan[] =>
  vuong.map((v) => dongChiDan(v.ma, v.cau, nguoi, duongHienTai));

/** Mã có trong bảng không (mã lạ từ máy chủ mới hơn trang ⇒ giao diện giữ câu thô). */
export const laMaCoChiDan = (ma: string): ma is MaVuongXoa | MaVuongDon => Object.prototype.hasOwnProperty.call(DICH_VUONG_XOA, ma);
