// ADR-0238 Phần 2, Task 2 — BÀI SO ĐÔI phần chữ (khuôn src/thung-rac-cau-gac.test.ts và src/modules/staff/quyen-xoa-theo-vai-cau-chot.test.ts): mỗi điều kiện chặn Xoá hồ sơ / tài khoản có
// MỘT hằng biểu thức ở module chủ dữ liệu; câu ĐỌC đã đăng ký (`defineSql`) phải đúng bằng `cauDemVuongMau` dựng từ các hằng đó, và câu GÁC đúng bằng `gacTuDem(mã, hằng)` — sửa một bên mà
// quên bên kia ⇒ đỏ. Phần CHẠY (hai câu trên cùng dữ liệu, từng câu gác một) ở src/thung-rac-ho-so-dieu-kien.test.ts (hàm `kiem`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { registeredSql } from "./shared/sql-registry.ts";
import { DAU_VUONG_XOA, cauDemVuongMau, cauGacVuongMau, gacTuDem, type MaVuongXoa } from "./shared/thung-rac-ho-so.ts";
import { DEM_DON_DANG_LAM, DEM_DON_DUOC_MOI_BAN_HANG, DEM_DON_GAN_HO_SO } from "./modules/orders/thung-rac-repo.ts";
import { DEM_BAN_HANG_PHU_TRACH_CUA_TAP, DEM_DON_DANG_PHU_TRACH_CUA_TAP } from "./modules/dispatch/repository.ts";
import { DEM_CHI_PHI_CHUA_CHOT_CUA_TAP, DEM_CHUYEN_CHUA_XONG_CUA_TAP, DEM_XE_DANG_DUNG_CUA_TAP } from "./modules/van-chuyen/chuyen-repo.ts";
import { DEM_LOI_MOI_DANG_GIU_CUA_TAP, DEM_QUAN_HE_MO_CUA_TAP, DEM_QUAN_LY_TO_CHUC_CUA_TAP, DEM_YEU_CAU_CHUYEN_MO_CUA_TAP, DK_TAP_HO_SO_DOI } from "./modules/parties/repository.ts";
import { DEM_PHIEU_DANG_KY_CUA_TAP, TRANG_THAI_PHIEU_CHAN_XOA } from "./modules/dang-ky/repository.ts";
import { TRANG_THAI_KET_THUC } from "./modules/dang-ky/rules.ts";
import { DEM_PHIEU_HO_TRO_DANG_GIU } from "./modules/feedback/repository.ts";
import { DEM_QUAN_TRI_CUOI, DEM_TOAN_QUYEN_CON_LAI, DEM_TOAN_QUYEN_CUOI, DK_HO_SO_TAI_KHOAN_DOI } from "./modules/staff/repository.ts";
import { DEM_DIEU_CHINH_CHO_CUA_TAP, DEM_HAN_MUC_MO_CUA_TAP, DEM_KHOAN_NOP_CHO_CUA_TAP, DEM_KHOAN_THU_CHO_CUA_TAP, DEM_SO_DU_CUA_TAP } from "./modules/billing/repository.ts";
import { DK_TRA_SAU_DOI } from "./modules/billing/tra-sau-repo.ts";
import { DEM_CAP_RIENG_CUA_TAP, DEM_DIEU_KHOAN_CUA_TAP, DEM_MUC_RIENG_CUA_TAP, DK_KY_DIEU_KHOAN_CUA_TAP } from "./modules/pricing/repository.ts";
import { DEM_DON_CHO_CHUP_BU_TRONG_KY, DK_CHO_CHUP_BU, NGAY_CHUP_BU } from "./modules/orders/thuong-mai-repo.ts";
import { vnToday } from "./shared/vn-date.ts";
// ADR-0267 bản một: điều kiện chặn Xoá chuyến xe, điểm đến, khu vực, nhóm và đặc điểm dịch vụ — cùng khuôn đọc / gác.
import { DEM_CX_CON_KHACH, DEM_CX_DE_NGHI_CHUYEN, DEM_CX_TIEN_XE, DEM_DDEN_CHUYEN_CHUA_XONG } from "./modules/van-chuyen/thung-rac-repo.ts";
import { DEM_DDEN_DIA_DIEM, DEM_KV_DIA_DIEM, DEM_KV_DIA_DIEM_DA_XOA } from "./modules/locations/thung-rac-repo.ts";
import { DEM_DDEN_NHOM, DEM_NHOM_CON_DICH_VU, DEM_NHOM_DICH_VU_DA_XOA, DEM_NHOM_GIA } from "./modules/catalog/nhom-repo.ts";
import { DEM_DDV_DANG_GAN, DEM_NHOM_DAC_DIEM } from "./modules/catalog/dac-diem-repo.ts";
import { DEM_DON_CHUA_XONG_THEO_DIEM_DEN } from "./modules/orders/diem-den-vuong-repo.ts";
import { DEM_DIEU_KHOAN_THEO_NHOM, DEM_MUC_THEO_NHOM } from "./modules/pricing/repository.ts";
import { DEM_LUAT_BAN_THEO_DAC_DIEM, DEM_LUAT_BAN_THEO_NHOM } from "./modules/pricing/luat-ban-repo.ts";
import { DEM_PHI_DON_THEO_KHU_VUC, DEM_PHI_DON_THEO_NHOM } from "./modules/pricing/phi-don-repo.ts";
// ADR-0238 Phần 3 (Task 2): điều kiện chặn Xoá DỊCH VỤ — cùng khuôn đọc / gác.
import { DEM_DAU_TRA_CHECKIN_THEO_DICH_VU, DEM_DON_CHUA_XONG_THEO_DICH_VU, DEM_DON_CHUA_XONG_THEO_DICH_VU_O_THUNG_RAC } from "./modules/orders/thung-rac-repo.ts";
import { DEM_GIA_MUA_VU_CHO_DUYET_THEO_DICH_VU, DEM_GIA_MUA_VU_DANG_AP_THEO_DICH_VU } from "./modules/catalog/gia-mua-vu-repo.ts";
import { DEM_CHINH_SACH_GIA_THEO_DICH_VU } from "./modules/catalog/chinh-sach-gia-repo.ts";
import { DEM_NGUNG_BAN_NGAY_THEO_DICH_VU } from "./modules/catalog/ngung-ban-ngay-repo.ts";
import { DEM_DIEU_KHOAN_THEO_DICH_VU, DEM_MUC_THEO_DICH_VU } from "./modules/pricing/repository.ts";
import { DEM_LUAT_BAN_THEO_DICH_VU } from "./modules/pricing/luat-ban-repo.ts";
import { DEM_CHUONG_TRINH_THEO_DICH_VU } from "./modules/pricing/chuong-trinh-phi-don-repo.ts";
import { DEM_PHI_DON_THEO_DICH_VU } from "./modules/pricing/phi-don-repo.ts";
import { DEM_DAU_TRA_SAU_THEO_DICH_VU } from "./modules/billing/tra-sau-dich-vu-repo.ts";
import { DEM_LO_VE_CON_VE_THEO_DICH_VU } from "./modules/ve-dien-tu/repository.ts";
// ADR-0238 Phần 3 (Task 3): điều kiện chặn Xoá VAI TRÒ, CẤP, MỨC — cùng khuôn đọc / gác.
import { DEM_HO_SO_DA_XOA_MANG_LOAI, DEM_HO_SO_MANG_LOAI } from "./modules/parties/thung-rac-repo.ts";
import { DEM_CAP_TU_DANG_KY_THEO_LOAI, DEM_GAN_CAP_THEO_LOAI, DEM_MUC_THEO_LOAI } from "./modules/pricing/thung-rac-repo.ts";
import { DEM_LUAT_BAN_THEO_LOAI } from "./modules/pricing/luat-ban-repo.ts";
import { DEM_MO_DANG_KY_THEO_LOAI, DEM_PHIEU_THEO_LOAI } from "./modules/dang-ky/repository.ts";
import { DEM_CAP_TU_DANG_KY_THEO_CAP, DEM_GAN_DOI_TAC_DA_XOA_THEO_CAP, DEM_GAN_DOI_TAC_THEO_CAP, DEM_GAN_LOAI_THEO_CAP, DEM_MUC_THEO_CAP } from "./modules/pricing/thung-rac-repo.ts";
import { DEM_GIAM_PHI_THEO_CAP } from "./modules/pricing/giam-phi-don-repo.ts";
import { DEM_PHI_DON_THEO_CAP } from "./modules/pricing/phi-don-repo.ts";
import { DEM_DON_CHO_CHUP_BU_THEO_MUC, DEM_DON_DA_XOA_CHO_CHUP_BU_THEO_MUC, DK_CHO_CHUP_BU_GOC } from "./modules/orders/thuong-mai-repo.ts";
// ADR-0247 (gói Địa điểm): phần của orders và dispatch trong điều kiện chặn Xoá ĐỊA ĐIỂM.
import { DEM_CHANG_DON_THEO_DIA_DIEM } from "./modules/orders/dia-diem-vuong-repo.ts";
import { DEM_PHAN_CONG_THEO_DIA_DIEM } from "./modules/dispatch/dia-diem-vuong-repo.ts";
// ADR-0247 (gói Hồ sơ): phần của parties trong điều kiện chặn Xoá ĐỊA ĐIỂM (vai của hồ sơ gắn địa điểm).
import { DEM_VAI_CHUA_KET_THUC_THEO_DIA_DIEM } from "./modules/parties/giay-to-thung-rac-repo.ts";
// ADR-0247 (gói Vận chuyển): điều kiện chặn Xoá XE và phần của van-chuyen trong điều kiện chặn Xoá ĐỊA ĐIỂM.
import { DEM_DD_DE_NGHI_CHUYEN, DEM_DD_DIEM_DUNG, DEM_DD_MAU_CHANG, DEM_XE_CHUYEN_CHUA_XONG, DEM_XE_KHUNG_BAN } from "./modules/van-chuyen/thung-rac-repo.ts";

const sqlCua = (khoa: string): string => {
  const e = registeredSql().find((x) => `${x.module}.${x.name}` === khoa);
  assert.ok(e, `chưa đăng ký câu ${khoa}`);
  return e.sql;
};
/** Một câu đọc (nhiều cột) và các câu gác của nó: [mã, hằng biểu thức, tên câu gác]. `null` = mã CHỈ ĐẾM, có tên ở CHI_DEM (tập con của một mã có câu gác). */
interface Cap { doc: string; cot: readonly (readonly [MaVuongXoa, string, string | null])[] }
/** Mã chỉ đếm — mỗi mã một lý do. Ruling 3 (Phần 3): «trong đó N đơn ở Thùng rác» là tập con của dv_don_chua_xong (câu gác của nó đếm cả đơn ở Thùng rác). */
const CHI_DEM: Partial<Record<MaVuongXoa, MaVuongXoa>> = { dv_don_o_thung_rac: "dv_don_chua_xong", ld_ho_so_da_xoa: "ld_ho_so_mang", ct_doi_tac_da_xoa: "ct_gan_doi_tac", kv_dia_diem_da_xoa: "kv_dia_diem", nhom_dich_vu_da_xoa: "nhom_con_dich_vu" }; // ruling 10 (Task 3): «trong đó N hồ sơ đã xoá»
const CAP: readonly Cap[] = [
  {
    doc: "orders.thung_rac_ho_so_don_gan",
    cot: [["don_chua_xoa", DEM_DON_GAN_HO_SO, "orders.thung_rac_ho_so_gac_don_gan"], ["ban_hang_duoc_moi", DEM_DON_DUOC_MOI_BAN_HANG, "orders.thung_rac_ho_so_gac_duoc_moi_ban_hang"]],
  },
  { doc: "orders.thung_rac_tai_khoan_don_dang_lam", cot: [["don_dang_lam", DEM_DON_DANG_LAM, "orders.thung_rac_tai_khoan_gac_don_dang_lam"]] },
  {
    doc: "dispatch.xoa_ho_so_vuong",
    cot: [["don_dang_phu_trach", DEM_DON_DANG_PHU_TRACH_CUA_TAP, "dispatch.xoa_ho_so_gac_phu_trach"], ["ban_hang_phu_trach", DEM_BAN_HANG_PHU_TRACH_CUA_TAP, "dispatch.xoa_ho_so_gac_ban_hang"]],
  },
  {
    doc: "van-chuyen.xoa_ho_so_vuong",
    cot: [
      ["chuyen_chua_xong", DEM_CHUYEN_CHUA_XONG_CUA_TAP, "van-chuyen.xoa_ho_so_gac_chuyen"], ["xe_dang_dung", DEM_XE_DANG_DUNG_CUA_TAP, "van-chuyen.xoa_ho_so_gac_xe"],
      ["chi_phi_chua_chot", DEM_CHI_PHI_CHUA_CHOT_CUA_TAP, "van-chuyen.xoa_ho_so_gac_chi_phi"], // ruling 37(a)
    ],
  },
  { doc: "orders.thung_rac_ho_so_don_cho_chup_bu", cot: [["don_cho_chup_bu", DEM_DON_CHO_CHUP_BU_TRONG_KY, "orders.thung_rac_ho_so_gac_don_cho_chup_bu"]] },
  {
    doc: "billing.xoa_ho_so_vuong",
    cot: [
      ["so_du", DEM_SO_DU_CUA_TAP, "billing.xoa_ho_so_gac_so_du"], ["han_muc_tra_sau", DEM_HAN_MUC_MO_CUA_TAP, "billing.xoa_ho_so_gac_han_muc"],
      // Bổ sung ruling 38 — lớp chặn khoản chờ.
      ["dieu_chinh_cho_duyet", DEM_DIEU_CHINH_CHO_CUA_TAP, "billing.xoa_ho_so_gac_dieu_chinh_cho"], ["khoan_thu_cho_xac_nhan", DEM_KHOAN_THU_CHO_CUA_TAP, "billing.xoa_ho_so_gac_khoan_thu_cho"],
      ["khoan_nop_cho_xac_nhan", DEM_KHOAN_NOP_CHO_CUA_TAP, "billing.xoa_ho_so_gac_khoan_nop_cho"],
    ],
  },
  {
    doc: "pricing.xoa_ho_so_vuong",
    cot: [
      ["dieu_khoan_cung_ung", DEM_DIEU_KHOAN_CUA_TAP, "pricing.xoa_ho_so_gac_dieu_khoan"], ["muc_hoa_hong_rieng", DEM_MUC_RIENG_CUA_TAP, "pricing.xoa_ho_so_gac_muc_rieng"],
      ["cap_rieng", DEM_CAP_RIENG_CUA_TAP, "pricing.xoa_ho_so_gac_cap_rieng"],
    ],
  },
  {
    doc: "parties.xoa_ho_so_vuong_quan_he",
    cot: [["quan_ly_to_chuc", DEM_QUAN_LY_TO_CHUC_CUA_TAP, "parties.xoa_ho_so_gac_quan_ly_to_chuc"], ["quan_he_mo", DEM_QUAN_HE_MO_CUA_TAP, "parties.xoa_ho_so_gac_quan_he_mo"]],
  },
  { doc: "dang-ky.xoa_ho_so_vuong", cot: [["phieu_dang_ky", DEM_PHIEU_DANG_KY_CUA_TAP, "dang-ky.xoa_ho_so_gac_phieu"]] },
  // Ruling 16 (Task 5 vòng 2).
  {
    doc: "parties.xoa_ho_so_vuong_to_chuc",
    cot: [["loi_moi_dang_giu", DEM_LOI_MOI_DANG_GIU_CUA_TAP, "parties.xoa_ho_so_gac_loi_moi_dang_giu"], ["yeu_cau_chuyen_mo", DEM_YEU_CAU_CHUYEN_MO_CUA_TAP, "parties.xoa_ho_so_gac_yeu_cau_chuyen_mo"]],
  },
  { doc: "feedback.xoa_tai_khoan_vuong", cot: [["phieu_ho_tro", DEM_PHIEU_HO_TRO_DANG_GIU, "feedback.xoa_tai_khoan_gac_phieu"]] },
  // ---- ADR-0238 Phần 3, Task 2 — Xoá DỊCH VỤ ----
  {
    doc: "orders.thung_rac_dich_vu_vuong",
    cot: [
      ["dv_don_chua_xong", DEM_DON_CHUA_XONG_THEO_DICH_VU, "orders.thung_rac_dich_vu_gac_don"], ["dv_don_o_thung_rac", DEM_DON_CHUA_XONG_THEO_DICH_VU_O_THUNG_RAC, null],
      ["dv_tra_checkin", DEM_DAU_TRA_CHECKIN_THEO_DICH_VU, "orders.thung_rac_dich_vu_gac_tra_checkin"],
    ],
  },
  {
    doc: "catalog.seasonal_xoa_dich_vu_vuong",
    cot: [["dv_gia_mua_vu", DEM_GIA_MUA_VU_DANG_AP_THEO_DICH_VU, "catalog.seasonal_xoa_dich_vu_gac_dang_ap"], ["dv_gia_mua_vu_cho_duyet", DEM_GIA_MUA_VU_CHO_DUYET_THEO_DICH_VU, "catalog.seasonal_xoa_dich_vu_gac_cho_duyet"]],
  },
  { doc: "catalog.price_policy_xoa_dich_vu_vuong", cot: [["dv_chinh_sach_gia", DEM_CHINH_SACH_GIA_THEO_DICH_VU, "catalog.price_policy_xoa_dich_vu_gac"]] }, // ADR-0266
  { doc: "catalog.sales_pause_xoa_dich_vu_vuong", cot: [["dv_ngung_ban_ngay", DEM_NGUNG_BAN_NGAY_THEO_DICH_VU, "catalog.sales_pause_xoa_dich_vu_gac"]] },
  { doc: "pricing.xoa_dich_vu_vuong", cot: [["dv_muc_hoa_hong", DEM_MUC_THEO_DICH_VU, "pricing.xoa_dich_vu_gac_muc"], ["dv_dieu_khoan", DEM_DIEU_KHOAN_THEO_DICH_VU, "pricing.xoa_dich_vu_gac_dieu_khoan"]] },
  { doc: "pricing.sales_block_xoa_dich_vu_vuong", cot: [["dv_luat_ban", DEM_LUAT_BAN_THEO_DICH_VU, "pricing.sales_block_xoa_dich_vu_gac"]] },
  { doc: "pricing.transfer_program_xoa_dich_vu_vuong", cot: [["dv_chuong_trinh_phi", DEM_CHUONG_TRINH_THEO_DICH_VU, "pricing.transfer_program_xoa_dich_vu_gac"]] },
  { doc: "pricing.transfer_fee_xoa_dich_vu_vuong", cot: [["dv_phi_don", DEM_PHI_DON_THEO_DICH_VU, "pricing.transfer_fee_xoa_dich_vu_gac"]] },
  { doc: "billing.service_credit_rule_xoa_dich_vu_vuong", cot: [["dv_tra_sau", DEM_DAU_TRA_SAU_THEO_DICH_VU, "billing.service_credit_rule_xoa_dich_vu_gac"]] },
  { doc: "ve-dien-tu.xoa_dich_vu_vuong", cot: [["dv_lo_ve", DEM_LO_VE_CON_VE_THEO_DICH_VU, "ve-dien-tu.xoa_dich_vu_gac"]] },
  // ---- ADR-0238 Phần 3, Task 3 — Xoá VAI TRÒ (loại đối tác) ----
  { doc: "parties.xoa_loai_vuong", cot: [["ld_ho_so_mang", DEM_HO_SO_MANG_LOAI, "parties.xoa_loai_gac_ho_so"], ["ld_ho_so_da_xoa", DEM_HO_SO_DA_XOA_MANG_LOAI, null]] },
  {
    doc: "pricing.xoa_loai_vuong",
    cot: [
      ["ld_muc_hoa_hong", DEM_MUC_THEO_LOAI, "pricing.xoa_loai_gac_muc"], ["ld_gan_cap", DEM_GAN_CAP_THEO_LOAI, "pricing.xoa_loai_gac_gan_cap"],
      ["ld_cap_tu_dang_ky", DEM_CAP_TU_DANG_KY_THEO_LOAI, "pricing.xoa_loai_gac_cap_tu_dang_ky"],
    ],
  },
  { doc: "pricing.sales_block_xoa_loai_vuong", cot: [["ld_luat_ban", DEM_LUAT_BAN_THEO_LOAI, "pricing.sales_block_xoa_loai_gac"]] },
  { doc: "dang-ky.xoa_loai_vuong", cot: [["ld_phieu_dang_ky", DEM_PHIEU_THEO_LOAI, "dang-ky.xoa_loai_gac_phieu"], ["ld_mo_dang_ky", DEM_MO_DANG_KY_THEO_LOAI, "dang-ky.xoa_loai_gac_mo_dang_ky"]] },
  // ---- ADR-0238 Phần 3, Task 3 — Xoá CẤP ĐỘ ĐẠI LÝ ----
  {
    doc: "pricing.xoa_cap_vuong",
    cot: [
      ["ct_gan_loai", DEM_GAN_LOAI_THEO_CAP, "pricing.xoa_cap_gac_gan_loai"], ["ct_gan_doi_tac", DEM_GAN_DOI_TAC_THEO_CAP, "pricing.xoa_cap_gac_gan_doi_tac"],
      ["ct_doi_tac_da_xoa", DEM_GAN_DOI_TAC_DA_XOA_THEO_CAP, null], ["ct_muc_hoa_hong", DEM_MUC_THEO_CAP, "pricing.xoa_cap_gac_muc"],
      ["ct_cap_tu_dang_ky", DEM_CAP_TU_DANG_KY_THEO_CAP, "pricing.xoa_cap_gac_cap_tu_dang_ky"],
    ],
  },
  { doc: "pricing.transfer_discount_xoa_cap_vuong", cot: [["ct_giam_phi", DEM_GIAM_PHI_THEO_CAP, "pricing.transfer_discount_xoa_cap_gac"]] },
  { doc: "pricing.transfer_fee_xoa_cap_vuong", cot: [["ct_dieu_kien_phi", DEM_PHI_DON_THEO_CAP, "pricing.transfer_fee_xoa_cap_gac"]] },
  // ---- ADR-0238 Phần 3, Task 3 — Xoá MỨC HOA HỒNG (ruling 6: `DK_CHO_CHUP_BU`) ----
  {
    doc: "orders.thung_rac_muc_don_cho_chup_bu",
    cot: [["mh_don_cho_chup_bu", DEM_DON_CHO_CHUP_BU_THEO_MUC, "orders.thung_rac_muc_gac_don_cho_chup_bu"], ["mh_don_da_xoa_cho_chup_bu", DEM_DON_DA_XOA_CHO_CHUP_BU_THEO_MUC, "orders.thung_rac_muc_gac_don_da_xoa_chua_chup"]],
  },
  // ---- ADR-0247 — Xoá XE; phần của van-chuyen trong Xoá ĐỊA ĐIỂM (gói Vận chuyển) ----
  { doc: "van-chuyen.xoa_xe_vuong", cot: [["xe_chuyen_chua_xong", DEM_XE_CHUYEN_CHUA_XONG, "van-chuyen.xoa_xe_gac_chuyen"], ["xe_khung_ban", DEM_XE_KHUNG_BAN, "van-chuyen.xoa_xe_gac_khung_ban"]] },
  {
    doc: "van-chuyen.xoa_dia_diem_vuong",
    cot: [
      ["dd_diem_dung", DEM_DD_DIEM_DUNG, "van-chuyen.xoa_dia_diem_gac_diem_dung"], ["dd_mau_chang", DEM_DD_MAU_CHANG, "van-chuyen.xoa_dia_diem_gac_mau_chang"],
      ["dd_de_nghi_chuyen", DEM_DD_DE_NGHI_CHUYEN, "van-chuyen.xoa_dia_diem_gac_de_nghi"],
    ],
  },
  // ---- ADR-0247 — phần của orders, dispatch trong Xoá ĐỊA ĐIỂM (gói Địa điểm) ----
  { doc: "orders.xoa_dia_diem_vuong", cot: [["dd_chang_don", DEM_CHANG_DON_THEO_DIA_DIEM, "orders.xoa_dia_diem_gac_chang_don"]] },
  { doc: "dispatch.xoa_dia_diem_vuong", cot: [["dd_phan_cong", DEM_PHAN_CONG_THEO_DIA_DIEM, "dispatch.xoa_dia_diem_gac_phan_cong"]] },
  // ---- ADR-0247 — phần của parties trong Xoá ĐỊA ĐIỂM (gói Hồ sơ) ----
  { doc: "parties.xoa_dia_diem_vuong", cot: [["dd_vai_mo", DEM_VAI_CHUA_KET_THUC_THEO_DIA_DIEM, "parties.xoa_dia_diem_gac_vai"]] },
  // ---- ADR-0267 bản một — Xoá CHUYẾN XE, ĐIỂM ĐẾN, KHU VỰC, NHÓM DỊCH VỤ, ĐẶC ĐIỂM DỊCH VỤ ----
  {
    doc: "van-chuyen.xoa_chuyen_vuong",
    cot: [
      ["cx_con_khach", DEM_CX_CON_KHACH, "van-chuyen.xoa_chuyen_gac_khach"], ["cx_tien_xe", DEM_CX_TIEN_XE, "van-chuyen.xoa_chuyen_gac_tien_xe"],
      ["cx_de_nghi_chuyen", DEM_CX_DE_NGHI_CHUYEN, "van-chuyen.xoa_chuyen_gac_de_nghi"],
    ],
  },
  { doc: "van-chuyen.xoa_diem_den_vuong", cot: [["dden_chuyen_chua_xong", DEM_DDEN_CHUYEN_CHUA_XONG, "van-chuyen.xoa_diem_den_gac_chuyen"]] },
  { doc: "locations.xoa_diem_den_vuong", cot: [["dden_dia_diem", DEM_DDEN_DIA_DIEM, "locations.xoa_diem_den_gac_dia_diem"]] },
  { doc: "catalog.xoa_diem_den_vuong", cot: [["dden_nhom", DEM_DDEN_NHOM, "catalog.xoa_diem_den_gac_nhom"]] },
  { doc: "orders.xoa_diem_den_vuong", cot: [["dden_don_chua_xong", DEM_DON_CHUA_XONG_THEO_DIEM_DEN, "orders.xoa_diem_den_gac_don"]] },
  { doc: "locations.xoa_khu_vuc_vuong", cot: [["kv_dia_diem", DEM_KV_DIA_DIEM, "locations.xoa_khu_vuc_gac_dia_diem"], ["kv_dia_diem_da_xoa", DEM_KV_DIA_DIEM_DA_XOA, null]] },
  {
    doc: "catalog.xoa_nhom_vuong",
    cot: [["nhom_con_dich_vu", DEM_NHOM_CON_DICH_VU, "catalog.xoa_nhom_gac_dich_vu"], ["nhom_dich_vu_da_xoa", DEM_NHOM_DICH_VU_DA_XOA, null], ["nhom_gia", DEM_NHOM_GIA, "catalog.xoa_nhom_gac_gia"]],
  },
  { doc: "catalog.xoa_nhom_vuong_dac_diem", cot: [["nhom_dac_diem", DEM_NHOM_DAC_DIEM, "catalog.xoa_nhom_gac_dac_diem"]] },
  { doc: "pricing.xoa_nhom_vuong", cot: [["nhom_hoa_hong", DEM_MUC_THEO_NHOM, "pricing.xoa_nhom_gac_muc"], ["nhom_dieu_khoan", DEM_DIEU_KHOAN_THEO_NHOM, "pricing.xoa_nhom_gac_dieu_khoan"]] },
  { doc: "pricing.transfer_fee_xoa_khu_vuc_vuong", cot: [["kv_phi_don", DEM_PHI_DON_THEO_KHU_VUC, "pricing.transfer_fee_xoa_khu_vuc_gac"]] },
  { doc: "pricing.transfer_fee_xoa_nhom_vuong", cot: [["nhom_phi_don", DEM_PHI_DON_THEO_NHOM, "pricing.transfer_fee_xoa_nhom_gac"]] },
  { doc: "pricing.sales_block_xoa_nhom_vuong", cot: [["nhom_luat_ban", DEM_LUAT_BAN_THEO_NHOM, "pricing.sales_block_xoa_nhom_gac"]] },
  { doc: "catalog.xoa_dac_diem_vuong", cot: [["ddv_dang_gan", DEM_DDV_DANG_GAN, "catalog.xoa_dac_diem_gac_dang_gan"]] },
  { doc: "pricing.sales_block_xoa_dac_diem_vuong", cot: [["ddv_luat_ban", DEM_LUAT_BAN_THEO_DAC_DIEM, "pricing.sales_block_xoa_dac_diem_gac"]] },
  {
    doc: "staff.xoa_tai_khoan_vuong",
    cot: [["toan_quyen_cuoi", DEM_TOAN_QUYEN_CUOI, "staff.xoa_tai_khoan_gac_toan_quyen"], ["quan_tri_cuoi", DEM_QUAN_TRI_CUOI, "staff.xoa_tai_khoan_gac_quan_tri"]],
  },
];

test("câu đọc = cauDemVuongMau(đúng các hằng); câu gác = gacTuDem(mã, đúng hằng) — từng chữ", () => {
  for (const c of CAP) {
    assert.equal(sqlCua(c.doc), cauDemVuongMau(c.cot.map(([ma, x]) => [ma, x] as const)), c.doc);
    for (const [ma, x, gac] of c.cot) {
      if (gac === null) assert.ok(CHI_DEM[ma] && c.cot.some(([m, , g]) => m === CHI_DEM[ma] && g !== null), `${ma}: mã chỉ đếm phải có tên ở CHI_DEM và mã cha có câu gác cùng câu đọc`);
      else assert.equal(sqlCua(gac), gacTuDem(ma, x), gac);
    }
  }
});

test("mỗi mã điều kiện đếm có đúng một cặp đọc / gác; câu gác «tập hồ sơ đổi» theo khuôn", () => {
  const ma = CAP.flatMap((c) => c.cot.map(([m]) => m));
  assert.equal(new Set(ma).size, ma.length, "một mã hai nơi đếm");
  for (const m of ma) assert.ok(m in DAU_VUONG_XOA, m);
  assert.equal(sqlCua("parties.xoa_gac_tap_ho_so"), cauGacVuongMau("tap_ho_so_doi", DK_TAP_HO_SO_DOI));
});

test("nợ Trả sau (đếm bằng hàm TypeScript, không có biểu thức SQL): câu gác số đơn = khuôn với tham số; câu gác phiên bản = khuôn + DK_TRA_SAU_DOI", () => {
  assert.equal(sqlCua("billing.xoa_ho_so_gac_tra_sau_con_no"), cauGacVuongMau("tra_sau_con_no", "?1 > 0"));
  assert.equal(sqlCua("billing.xoa_ho_so_gac_tra_sau_doi"), cauGacVuongMau("tra_sau_doi", DK_TRA_SAU_DOI));
});

test("staff: «Toàn quyền cuối» dùng ĐÚNG biểu thức của demToanQuyenConLai; «quản trị viên cuối» dùng câu bảo vệ OTHER_ADMIN có sẵn (cùng chữ với câu UPDATE_STAFF); câu gác hồ sơ gắn kèm theo khuôn", () => {
  assert.equal(sqlCua("staff.xoa_dem_toan_quyen_con_lai"), `SELECT ${DEM_TOAN_QUYEN_CON_LAI} AS n`);
  assert.ok(DEM_TOAN_QUYEN_CUOI.includes(`${DEM_TOAN_QUYEN_CON_LAI} = 0`));
  const ve = /AND \(\?4 = 0 OR (.*?)\) AND \(\?5 = 0 OR (.*)\)$/s.exec(sqlCua("staff.update"));
  const otherAdmin = ve?.[1];
  assert.ok(otherAdmin, "câu UPDATE_STAFF còn vế OTHER_ADMIN");
  assert.equal(ve?.[2], `${DEM_TOAN_QUYEN_CON_LAI} >= 1`, "vế «còn Toàn quyền khác» của lô ngưng = CHÍNH biểu thức đếm của lệnh Xoá (ruling 42)");
  assert.ok(DEM_QUAN_TRI_CUOI.includes(`NOT ${otherAdmin}`), "cùng câu OTHER_ADMIN với lô ngưng tài khoản");
  assert.equal(sqlCua("staff.xoa_tai_khoan_gac_ho_so"), cauGacVuongMau("ho_so_tai_khoan_doi", DK_HO_SO_TAI_KHOAN_DOI));
});

// ---- Từng cột hồ sơ, chạy CÂU ĐÃ ĐĂNG KÝ trên bảng TỐI THIỂU (chỉ các cột câu nhắc tới — không trigger, không CHECK) để mỗi cột được thử RIÊNG ---------------------------
// Bảng thật có ràng buộc làm hai cột luôn đi cùng nhau (ord_service_terms / prc_supply_term: supplier_party_id = seller_party_id khi có) nên trên dữ liệu thật không tách được.
const TAP = JSON.stringify(["hs-x"]);
function bangDon() {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE orders (id TEXT, staff_id TEXT, status TEXT, delivered_at TEXT, booker_party_id TEXT, acting_party_id TEXT, sales_invitee_party_id TEXT);
    CREATE TABLE ord_service_terms (order_id TEXT, beneficiary_party_id TEXT, seller_party_id TEXT, supplier_party_id TEXT);
    CREATE TABLE ord_order_trash (order_id TEXT, restored_at TEXT);`);
  return db;
}
test("«đơn gắn với hồ sơ» đếm đúng năm cột BÊN của đơn — bên đặt, bên thay mặt, người hưởng, bên bán, nhà cung cấp — mỗi cột một mình; người được mời Bán hàng KHÔNG (ruling 12)", () => {
  const doc = sqlCua("orders.thung_rac_ho_so_don_gan");
  for (const cot of ["booker_party_id", "acting_party_id"]) {
    const db = bangDon();
    db.prepare(`INSERT INTO orders (id, status, ${cot}) VALUES ('d1', 'cancelled', 'hs-x')`).run();
    assert.equal((db.prepare(doc).get(TAP) as { don_chua_xoa: number }).don_chua_xoa, 1, cot);
  }
  for (const cot of ["beneficiary_party_id", "seller_party_id", "supplier_party_id"]) {
    const db = bangDon();
    db.prepare("INSERT INTO orders (id, status) VALUES ('d1', 'confirmed')").run();
    db.prepare(`INSERT INTO ord_service_terms (order_id, ${cot}) VALUES ('d1', 'hs-x')`).run();
    assert.equal((db.prepare(doc).get(TAP) as { don_chua_xoa: number }).don_chua_xoa, 1, `ord_service_terms.${cot}`);
  }
  const db = bangDon();
  db.prepare("INSERT INTO orders (id, status, delivered_at, sales_invitee_party_id) VALUES ('d1', 'confirmed', '2026-11-01', 'hs-x')").run();
  assert.equal((db.prepare(doc).get(TAP) as { don_chua_xoa: number }).don_chua_xoa, 0, "người được mời Bán hàng không phải bên của đơn");
});
test("điều khoản nhà cung cấp: cột nhà cung cấp (supplier_party_id) tính MỘT MÌNH, không chỉ qua bên bán", () => {
  const db = new DatabaseSync(":memory:");
  db.exec(`CREATE TABLE prc_supply_term (id TEXT, seller_party_id TEXT, supplier_party_id TEXT, valid_from_date TEXT, valid_to_date TEXT);
    CREATE TABLE prc_commission_rule (target_party_id TEXT, voided_at TEXT, valid_to_date TEXT);
    CREATE TABLE prc_party_tier (party_id TEXT, voided_at TEXT, valid_to_date TEXT);`);
  db.prepare("INSERT INTO prc_supply_term (id, seller_party_id, supplier_party_id, valid_from_date, valid_to_date) VALUES ('t1', 'hs-khac', 'hs-x', '2026-01-01', NULL)").run();
  assert.equal((db.prepare(sqlCua("pricing.xoa_ho_so_vuong")).get(TAP, "2026-12-04") as { dieu_khoan_cung_ung: number }).dieu_khoan_cung_ung, 1);
});

test("phiếu đăng ký: trạng thái chặn Xoá là trạng thái văn phòng đóng được, không trạng thái nào đã kết thúc, không trạng thái ở tay người đăng ký", () => {
  assert.deepEqual([...TRANG_THAI_PHIEU_CHAN_XOA].sort(), ["CHO_DUYET", "CHO_XAC_MINH"]);
  for (const t of TRANG_THAI_PHIEU_CHAN_XOA) assert.equal(TRANG_THAI_KET_THUC.includes(t), false, t);
  // Câu văn phòng đóng phiếu phải nhận đúng các trạng thái này (từ chối ở bước xác minh / bước duyệt, trả về xác minh, yêu cầu bổ sung).
  assert.match(sqlCua("dang-ky.registration_reject"), /status = 'CHO_XAC_MINH'/);
  assert.match(sqlCua("dang-ky.registration_reject_at_approval"), /status = 'CHO_DUYET'/);
  assert.match(sqlCua("dang-ky.registration_return_to_verification"), /status = 'CHO_DUYET'/);
});

test("chụp bù (ruling 14): danh sách «chờ chụp bù» và điều kiện chặn Xoá dùng CÙNG tiêu chí nhận đơn; ngày chụp bù ở SQL = vnToday(confirmed_at ?? created_at) của route; dấu vân điều khoản: câu đọc và câu gác cùng biểu thức", () => {
  assert.ok(sqlCua("orders.terms_backfill_pending").includes(`WHERE ${DK_CHO_CHUP_BU("o")}`), "danh sách chờ chụp bù dùng DK_CHO_CHUP_BU");
  assert.ok(DEM_DON_CHO_CHUP_BU_TRONG_KY.includes(DK_CHO_CHUP_BU("o")), "điều kiện chặn dùng DK_CHO_CHUP_BU");
  const db = new DatabaseSync(":memory:");
  db.exec("CREATE TABLE o (confirmed_at TEXT, created_at TEXT)");
  for (const [xn, tao] of [["2026-10-09T16:59:59.999Z", "2026-01-01T00:00:00.000Z"], ["2026-10-09T17:00:00.000Z", "2026-01-01T00:00:00.000Z"], [null, "2026-12-31T23:30:00.000Z"]] as const) {
    db.exec("DELETE FROM o");
    db.prepare("INSERT INTO o VALUES (?, ?)").run(xn, tao);
    assert.equal((db.prepare(`SELECT ${NGAY_CHUP_BU("o")} AS d FROM o`).get() as { d: string }).d, vnToday(new Date(xn ?? tao)), `${xn} / ${tao}`);
  }
  assert.equal(sqlCua("pricing.xoa_ho_so_ky_dieu_khoan"), `SELECT ${DK_KY_DIEU_KHOAN_CUA_TAP} AS ky`);
  assert.equal(sqlCua("pricing.xoa_ho_so_gac_ky_dieu_khoan"), cauGacVuongMau("dieu_khoan_doi", `${DK_KY_DIEU_KHOAN_CUA_TAP} IS NOT ?2`));
});

test("ruling 6 (Task 3): điều kiện Xoá mức dùng ĐÚNG `DK_CHO_CHUP_BU` (một định nghĩa với route «Chụp bù» và điều kiện Xoá hồ sơ); vế đơn đã xoá dựng từ CÙNG ba vế gốc", () => {
  assert.equal(DK_CHO_CHUP_BU("o"), `${DK_CHO_CHUP_BU_GOC("o")} AND NOT EXISTS (SELECT 1 FROM ord_order_trash t_xoa WHERE t_xoa.order_id = o.id AND t_xoa.restored_at IS NULL)`);
  assert.ok(DEM_DON_CHO_CHUP_BU_THEO_MUC.includes(DK_CHO_CHUP_BU("o")), "đơn còn sống: nguyên văn DK_CHO_CHUP_BU");
  assert.ok(DEM_DON_DA_XOA_CHO_CHUP_BU_THEO_MUC.includes(`${DK_CHO_CHUP_BU_GOC("o")} AND NOT NOT EXISTS`), "đơn đã xoá: ba vế gốc + phủ định của «đơn còn sống»");
});
