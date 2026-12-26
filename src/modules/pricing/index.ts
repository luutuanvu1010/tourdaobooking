// Module pricing — bảng mức hoa hồng, điều khoản người bán (ADR-0077, ADR-0078 B1; đặc tả 2026-10-08 sổ đại lý đợt 1). Route: /api/pricing/*.
// Hàm công bố cho orders: docBangChoChup (đọc mọi thứ để chụp lúc Xác nhận / đổi bên đặt), laNguoiHuong (bên đặt tổ chức có được gắn vào đơn không).
import { auditStatement } from "../audit";
import { danhMucConSong, dichVuTrongThungRac, getEffectiveServices, giaGocPhiDon, maDichVuDaXoa, tenCacNhom, tenDichVuLichSu, tenDacDiemTheoMa } from "../catalog";
import { dacDiemBenDat, datHoatDongLoaiDoiTacStatement, findPartiesByPhone, hoSoCaNhanTrungSo, xetBenDat, hoSoTrongThungRac, kiemTenLoaiDoiTac, loaiVaiChiTiet, maLoaiDoiTac, maLoaiDoiTacDaXoa, ownerCompany, suaLoaiDoiTacStatement, tenLoaiVai, themLoaiDoiTacStatement } from "../parties";
import { CAU_DA_XOA, HTTP_DA_XOA, MA_DA_XOA } from "../../shared/thung-rac";
import { xetMoThangDaXoa } from "../../shared/thung-rac-ho-so";
import { khoaTen } from "../../shared/khoa-ten.ts";
import { kiemThanGioiHan, mucVuotGiaBan, viPhamGioiHanNhap } from "../../shared/gioi-han-nhap-muc.ts";
import { nhanDong, nhanTyLeBp } from "../../shared/so-dai-ly-nhan.ts";
import { kiemGhiChu } from "../../shared/ghi-chu-danh-muc.ts";
import type { AuditAction } from "../../shared/audit-actions.ts";
import type { CapCuaToChucResponse, CapDaiLyResponse, CapHienHanhResponse, CapMacDinhResponse, GioiHanNhapResponse, CommissionRuleDto, DoiMucResponse, HoaHongHoSoResponse, CommissionRuleListResponse, GanLoaiMucDto, GanLoaiMucResponse, LoaiDoiTacDto, LoaiDoiTacListResponse, LoaiDoiTacResponse, MucTaDto, MucTaListResponse, MucTaResponse,
  LuatBanDto, LuatBanListResponse, LuatBanResponse, NguoiHuongTimResponse, SuaGanLoaiResponse, SuaMucResponse, SuaXemTruocResponse, SupplyTermDto, SupplyTermListResponse, ThuTraResponse } from "../../shared/contracts";
import { error, json, mauLikeChua, kemLocation, readJson } from "../../shared/http";
import { coTheTimDoiTac } from "../../shared/hoa-hong-hien-thi";
import { soTimDoiTac } from "../../shared/phan-doi-tac-hien-thi";
import { can, holdsPartner, type PermissionHolder } from "../../shared/permissions";
import { accountOfParty } from "../staff";
import { LOAI_NGUOI_MUA_MOI } from "../../shared/roles";
import { CAU_LOAI_CO_SAN as CAU_LOAI_CO_SAN_NEN_TANG, MA_LOAI_CO_SAN } from "../../shared/thung-rac-cau-hinh";
import { route, type AppModule, type HoiDaChup } from "../../shared/router";
import { CAU_X3_THUE_XE, NHAN_LY_DO_THIEU } from "../../shared/so-dai-ly-nhan";
import { ngayDayDu, vnToday } from "../../shared/vn-date";
import { cauApCsDangKy, cauThemCsDangKy, coCapRiengTuNgay, csDangKyCuaLoai, csDangKyHieuLuc, cauThemGioiHanNhap, gioiHanNhapMoiNhat, type GioiHanNhapRow, cauDoiCapRieng, cauDoiChinhSach, cauSuaGanLoai, cauSuaGanRieng, cauSuaMuc, partyTiersCurrent, cauDoiMuc, allRules, allTerms, beneficiaryRoles, beneficiaryRolesAll, closeRoleTierStatement, closeRuleStatement, closeTermStatement, findBeneficiaries, findBeneficiariesAmong, groupsOf, huongCuaHoSo, insertBeneficiaryStatement,
  insertRateTierStatement, insertRoleTierStatement, insertRulePaxStatement, insertRuleStatement, insertTermStatement, isBeneficiary, hoSoCapDaiLy, openBeneficiaryRolesAll, openRolesOf, vaiMoKemSeCo, partyTiersHistory, partyTiersOf, partyTierById, insertPartyTierStatement, closePartyTierStatement, rateTierByCode, rateTiers, roleRulesForTierLink, roleTierById, roleTiersAll,
  roleTiersOn, ruleById, rulesOn, setBeneficiaryActiveStatement, setRateTierActiveStatement, soHoSoTheoVai, suaMucTaStatement, suppliers, tenNhanVienTheoId, termById, termsOn, type PartyTierRow, type RoleTierRow, type RuleRow, type TermRow, type TierRow, type XuLyDongCu , viecDoKhiThoiVai as viecDoKhiThoiVaiRepo } from "./repository";
import { CAU_KHONG_NGUNG_MOI_DICH_VU, MA_RE, MUC_TA_RE, PARTY_RE, cachNgungDieuKhoan, ngaySau, capDungDeChon, capHienHanhCuaHoSo, chonMuc, cungMuc, hieuLuc, tomTatHoaHongHoSo, kiemDoi, kiemNgayDong, kiemNgung, kiemSua, xemTruocSua, kiemThanDoiChinhSach, kiemThanDieuKhoan, kiemThanDoiMuc, kiemThanDongMucTa, kiemThanGan, kiemThanGanRieng, kiemThanMuc, kiemTenMucTa, laNgay, maMucTa, moTaMuc, nguoiHuongCua,
  type DongDieuKhoan, type DongMuc, type GanLoaiMuc, type GanRieng, type KieuMuc, type MucTheoLoai, type NguoiHuong, type PhamVi } from "./rules";

import { coCacGiaTri, coGiaTri, danhSachLuatBan, demLuatBanChuaHetHan, giaTriDacDiemCua, ketThucLuatBanStatement, luatBanHieuLuc, luatBanTheoId, themLuatBanStatement, type LuatBanRow } from "./luat-ban-repo";
import { ketQuaCapChoNguoiXem, type LyDoKhongApCap } from "../../shared/cap-se-ap-hien-thi";
import { chanBan, kiemThanLuatBan, ngayKetThucLuat, type PhamViLuatBan, type TrungLuat } from "./luat-ban-rules";
import { phiDonRoutes } from "./phi-don-route";
import { giamPhiDonRoutes } from "./giam-phi-don-route";
import { chuongTrinhPhiDonRoutes } from "./chuong-trinh-phi-don-route";
export { chuongTrinhPhiDonHieuLuc } from "./chuong-trinh-phi-don-repo";
export { mucGiamPhiDonTheoNgay } from "./giam-phi-don-repo";
// ADR-0238 Phần 2 (Task 2): thoả thuận thương mại còn hiệu lực / sắp áp chặn Xoá hồ sơ / tài khoản + câu gác cùng định nghĩa — CHỈ gốc lắp ráp gọi.
export { cauGacKyDieuKhoanCuaTap, cauGacThoaThuanCuaTap, demThoaThuanCuaTap, kyDieuKhoanCuaTap } from "./repository";
import { cauGacThoaThuanTheoDichVu, demThoaThuanTheoDichVu } from "./repository";
import { cauGacLuatBanTheoDichVu, demLuatBanTheoDichVu } from "./luat-ban-repo";
import { cauGacChuongTrinhTheoDichVu, demChuongTrinhTheoDichVu } from "./chuong-trinh-phi-don-repo";
import { cauGacPhiDonTheoDichVu, demPhiDonTheoDichVu } from "./phi-don-repo.ts";
import { cauGacLuatBanTheoLoai, demLuatBanTheoLoai } from "./luat-ban-repo";
import { capTrongThungRac, cauGacCapGia, cauGacLoaiDoiTacGia, demVuongCapGia, demVuongLoaiDoiTacGia, maCapDaXoa, mucTrongThungRac } from "./thung-rac-repo.ts";
import { cauGacGiamPhiTheoCap, demGiamPhiTheoCap } from "./giam-phi-don-repo";
import { cauGacPhiDonTheoCap, demPhiDonTheoCap } from "./phi-don-repo.ts";
import { thungRacHoaHongRoutes } from "./thung-rac-route";
/**
 * ADR-0238 Phần 3 (Task 3): phần của pricing trong điều kiện chặn Xoá VAI TRÒ — mức của vai trò, gắn cấp mặc định, «Cấp cho đối tác tự đăng ký», luật bán (lưới), còn hiệu lực hoặc sắp áp.
 * Câu gác cùng hằng với câu đếm. CHỈ gốc lắp ráp gọi. `homNay` = ngày Việt Nam, `bayGio` = mốc ISO.
 */
export async function demVuongLoaiDoiTacPricing(db: D1Database, ma: string, homNay: string, bayGio: string): Promise<Record<"ld_muc_hoa_hong" | "ld_gan_cap" | "ld_cap_tu_dang_ky" | "ld_luat_ban", number>> {
  const [gia, luat] = await Promise.all([demVuongLoaiDoiTacGia(db, ma, homNay, bayGio), demLuatBanTheoLoai(db, ma, homNay)]);
  return { ...gia, ...luat };
}
export const cauGacLoaiDoiTacPricing = (db: D1Database, ma: string, homNay: string, bayGio: string): D1PreparedStatement[] => [...cauGacLoaiDoiTacGia(db, ma, homNay, bayGio), cauGacLuatBanTheoLoai(db, ma, homNay)];
/**
 * ADR-0238 Phần 3 (Task 3): phần của pricing trong điều kiện chặn Xoá CẤP ĐỘ ĐẠI LÝ — vai trò và đối tác đang gắn (kể cả sắp áp, kể cả hồ sơ đã xoá), mức của cấp, «Cấp cho đối tác tự đăng ký»,
 * mức giảm phí đưa đón, mức phí đưa đón theo cấp. Câu gác cùng hằng với câu đếm. CHỈ gốc lắp ráp gọi.
 */
export async function demVuongCapPricing(db: D1Database, ma: string, homNay: string, bayGio: string): Promise<Record<string, number>> {
  const [gia, giam, phi] = await Promise.all([demVuongCapGia(db, ma, homNay, bayGio), demGiamPhiTheoCap(db, ma, homNay), demPhiDonTheoCap(db, ma, homNay)]);
  return { ...gia, ...giam, ...phi };
}
export const cauGacCapPricing = (db: D1Database, ma: string, homNay: string, bayGio: string): D1PreparedStatement[] => [
  ...cauGacCapGia(db, ma, homNay, bayGio), cauGacGiamPhiTheoCap(db, ma, homNay), cauGacPhiDonTheoCap(db, ma, homNay),
];
/** Cổng ghi cấu hình đã xoá (ruling 1): cấp / mức đang ở Thùng rác. CHỈ gốc lắp ráp gọi (tiêm `cauHinhTrongThungRac`). */
export { capTrongThungRac, maCapDaXoa };
export { mucTrongThungRac };
/** ADR-0238 Phần 3 (Task 3; ruling 6): thời hạn của một mức (cả mức đã huỷ / đã xoá — dòng giữ nguyên) để orders đếm đơn chờ «Chụp bù» trong thời hạn đó. CHỈ gốc lắp ráp gọi. */
export async function thoiHanMuc(db: D1Database, id: string): Promise<{ tu: string; den: string | null } | null> {
  const r = await ruleById(db, id);
  return r ? { tu: r.valid_from_date, den: r.valid_to_date } : null;
}
/**
 * ADR-0238 Phần 3 (Task 2): phần của pricing trong điều kiện chặn Xoá DỊCH VỤ — mức hoa hồng theo dịch vụ, điều khoản nhà cung cấp, luật bán, chương trình miễn phí đưa đón, mức phí đưa đón
 * theo dịch vụ, còn hiệu lực hoặc sắp áp. Câu gác cùng hằng với câu đếm (mỗi tệp repo giữ câu của bảng mình). CHỈ gốc lắp ráp gọi. `homNay` = ngày Việt Nam, `bayGio` = mốc ISO.
 */
export async function demVuongDichVuPricing(db: D1Database, ma: string, homNay: string, bayGio: string): Promise<Record<"dv_muc_hoa_hong" | "dv_dieu_khoan" | "dv_luat_ban" | "dv_chuong_trinh_phi" | "dv_phi_don", number>> {
  const [thoaThuan, luat, chuongTrinh, phi] = await Promise.all([
    demThoaThuanTheoDichVu(db, ma, homNay), demLuatBanTheoDichVu(db, ma, homNay), demChuongTrinhTheoDichVu(db, ma, homNay, bayGio), demPhiDonTheoDichVu(db, ma, homNay),
  ]);
  return { ...thoaThuan, ...luat, ...chuongTrinh, ...phi };
}
export const cauGacDichVuPricing = (db: D1Database, ma: string, homNay: string, bayGio: string): D1PreparedStatement[] => [
  ...cauGacThoaThuanTheoDichVu(db, ma, homNay), cauGacLuatBanTheoDichVu(db, ma, homNay), cauGacChuongTrinhTheoDichVu(db, ma, homNay, bayGio), cauGacPhiDonTheoDichVu(db, ma, homNay),
];
// ADR-0267 bản một: phần của pricing trong Xoá NHÓM DỊCH VỤ (mức hoa hồng, điều khoản nhà cung cấp, luật bán theo nhóm) và Xoá ĐẶC ĐIỂM DỊCH VỤ (luật bán theo đặc điểm).
import { cauGacThoaThuanTheoNhom, demThoaThuanTheoNhom } from "./repository";
import { cauGacLuatBanTheoDacDiem, cauGacLuatBanTheoNhom, demLuatBanTheoDacDiem, demLuatBanTheoNhom } from "./luat-ban-repo";
import { cauGacPhiDonTheoNhom, demPhiDonTheoNhom } from "./phi-don-repo.ts";
export { cauGacPhiDonTheoKhuVuc, demPhiDonTheoKhuVuc } from "./phi-don-repo.ts"; // ADR-0267 bản một: mức phí đưa đón theo khu vực chặn Xoá khu vực (gốc lắp ráp ghép)
export async function demVuongNhomPricing(db: D1Database, ma: string, homNay: string): Promise<Record<"nhom_hoa_hong" | "nhom_dieu_khoan" | "nhom_luat_ban" | "nhom_phi_don", number>> {
  const [thoaThuan, luat, phi] = await Promise.all([demThoaThuanTheoNhom(db, ma, homNay), demLuatBanTheoNhom(db, ma, homNay), demPhiDonTheoNhom(db, ma, homNay)]);
  return { ...thoaThuan, ...luat, ...phi };
}
export const cauGacNhomPricing = (db: D1Database, ma: string, homNay: string): D1PreparedStatement[] =>
  [...cauGacThoaThuanTheoNhom(db, ma, homNay), cauGacLuatBanTheoNhom(db, ma, homNay), cauGacPhiDonTheoNhom(db, ma, homNay)];
export const demVuongDacDiemPricing = (db: D1Database, ma: string, homNay: string): Promise<Record<"ddv_luat_ban", number>> => demLuatBanTheoDacDiem(db, ma, homNay);
export const cauGacDacDiemPricing = (db: D1Database, ma: string, homNay: string): D1PreparedStatement[] => [cauGacLuatBanTheoDacDiem(db, ma, homNay)];
import { mucGiamPhiDonTheoNgay as mucGiamTheoNgay } from "./giam-phi-don-repo";
import { chuongTrinhPhiDonHieuLuc as chuongTrinhHieuLuc } from "./chuong-trinh-phi-don-repo";
import { capCuaBenDatNgay } from "./phi-don-repo.ts";
import { tinhPhiLuotDon, type DauVaoLuotDon, type KetQuaLuot } from "./phi-don-gia-goc-rules.ts";
export { tinhPhiLuotDon, soLuongLuot, type DauVaoLuotDon, type KetQuaLuot } from "./phi-don-gia-goc-rules.ts";

/**
 * ĐƯỜNG TÍNH PHÍ ĐƯA ĐÓN DUY NHẤT (ADR-0218 Đ1; Hiến chương 5.4) cho lưu nháp, đọc nháp và xác nhận: đọc MỘT lần giá gốc (`catalog`), cấp bên đặt và mức giảm tại `ngayXacNhan`,
 * chương trình còn hiệu lực tại `luc` (ISO UTC, mặc định bây giờ), rồi gọi hàm thuần `tinhPhiLuotDon`. Khoá kết quả = `luotKey`; lượt số lượng 0 không có khoá. KHÔNG kiểm quyền, KHÔNG ghi.
 */
export async function tinhPhiDonGiaGoc(db: D1Database, v: { bookerPartyId: string | null; ngayXacNhan: string; luc?: string; luot: readonly DauVaoLuotDon[]; /** ADR-0250 B3-R13 */ vaiSeCo?: string | null }): Promise<Map<string, KetQuaLuot>> {
  const ra = new Map<string, KetQuaLuot>();
  if (v.luot.length === 0) return ra;
  const ma = [...new Set(v.luot.flatMap((l) => (l.catalogCode === null ? [] : [l.catalogCode])))];
  const [giaGoc, cap, chuongTrinh] = await Promise.all([giaGocPhiDon(db, ma), capCuaBenDatNgay(db, { bookerPartyId: v.bookerPartyId, ngay: v.ngayXacNhan, vaiSeCo: v.vaiSeCo }), chuongTrinhHieuLuc(db, v.luc ?? new Date().toISOString())]);
  const mucGiam = cap.loai === "CO_CAP" ? await mucGiamTheoNgay(db, cap.tierCode, v.ngayXacNhan) : null;
  for (const l of v.luot) {
    const k = tinhPhiLuotDon(l, { bookerPartyId: v.bookerPartyId, cap, mucGiam, giaGoc, chuongTrinh });
    if (k) ra.set(l.luotKey, k);
  }
  return ra;
}

export { cauBiChan } from "./luat-ban-rules";
// Phí đưa đón (ADR-0147 Đ2, ADR-0203): hàm công bố cho Đợt C — đọc bảng phí + cấp của bên đặt; luật thuần chọn mức và tính tiền một chặng. Chỉ đọc, KHÔNG tự kiểm quyền.
// ADR-0214: `orders` chỉ còn đọc `ngayBatDauApPhiDon` (công tắc); `docBangPhiDonChoDon` / `tinhPhiDonChoDon` để lại cho «Thử tra» và bài đối chiếu sổ vàng cũ.
export { docBangPhiDonChoDon, ngayBatDauApPhiDon, tinhPhiDonChoDon, type BangPhiDonChoDon } from "./phi-don-repo.ts";
export { chonMucPhiDon, tinhPhiChang, tinhPhiDonThuan, type ChangDauVao, type DongPhiDon, type LyDoThieuPhiDon, type ThieuPhiDon, type KetQuaPhiDonDon, type ChangTinhPhi, type KetQuaPhiDon, type MucPhiDon, type CapCuaHoSo } from "./phi-don-rules.ts";
export { chupDon, soKhachTinhHoaHong, tinhDongDoiTac, type BanChup, type DongPhanDoiTac, type KieuMuc, type LyDoThieu, type NguoiHuong } from "./rules";

/** ADR-0133: ba số tiền của dòng phụ; người lớn = per_pax_amount. null khi dòng không khai theo loại (không có dòng phụ). */
const theoLoaiCua = (r: RuleRow): MucTheoLoai | null =>
  r.pax_child === null || r.pax_senior === null || r.per_pax_amount === null ? null : { adult: r.per_pax_amount, child: r.pax_child, senior: r.pax_senior };
const dongMuc = (r: RuleRow): DongMuc => ({ id: r.id, targetPartyId: r.target_party_id, targetRoleCode: r.target_role_code, targetTierCode: r.target_tier_code, scope: r.scope,
  catalogCode: r.catalog_code, groupCode: r.group_code, kind: r.kind, rateBp: r.rate_bp, perPaxAmount: r.per_pax_amount, theoLoai: theoLoaiCua(r), validFrom: r.valid_from_date, validTo: r.valid_to_date });
const dongGanRieng = (r: Pick<PartyTierRow, "party_id" | "tier_code" | "valid_from_date" | "valid_to_date">): GanRieng => ({ partyId: r.party_id, tierCode: r.tier_code, validFrom: r.valid_from_date, validTo: r.valid_to_date });
const dongGan = (r: RoleTierRow): GanLoaiMuc => ({ roleTypeCode: r.role_type_code, tierCode: r.tier_code, validFrom: r.valid_from_date, validTo: r.valid_to_date });
const dongDk = (r: TermRow): DongDieuKhoan => ({ id: r.id, scope: r.scope, catalogCode: r.catalog_code, groupCode: r.group_code, sellerPartyId: r.seller_party_id,
  supplierPartyId: r.supplier_party_id, costRateBp: r.cost_rate_bp, validFrom: r.valid_from_date, validTo: r.valid_to_date });

/** `ganRieng` (ADR-0138): mức TA gắn riêng của BÊN ĐẶT — nơi gọi truyền cho `chupDon` (tham số bắt buộc) cùng `gan`. */
export interface DuLieuChup { nguoiHuong: NguoiHuong; muc: DongMuc[]; gan: GanLoaiMuc[]; ganRieng: GanRieng[]; dieuKhoan: DongDieuKhoan[]; nhom: ReadonlyMap<string, string | null> }
/**
 * Đọc MỘT lần mọi thứ để chụp một đơn ở `ngay` (đặc tả §5): vai của bên đặt, mức (cả dòng đích mức TA) và điều khoản hiệu lực ở `ngay`, gắn loại↔mức TA hiệu lực ở `ngay`
 * (ADR-0117 lần 2 — không lọc theo mức đang bật: mức tắt vẫn áp cho gắn đang có), nhóm hiện hành của các mã. Nơi gọi truyền `gan` cho `chupDon` / `chonMuc`.
 */
export async function docBangChoChup(db: D1Database, v: { bookerPartyId: string | null; catalogCodes: readonly string[]; ngay: string; /** ADR-0250 B3-R13 */ vaiSeCo?: string | null }): Promise<DuLieuChup> {
  const [vai, duocHuong, cty, muc, gan, dk, nhom, ganRieng] = await Promise.all([
    v.vaiSeCo ? vaiMoKemSeCo(db, v.bookerPartyId, v.vaiSeCo) : v.bookerPartyId ? openRolesOf(db, v.bookerPartyId) : Promise.resolve([]), beneficiaryRoles(db), ownerCompany(db), rulesOn(db, v.ngay), roleTiersOn(db, v.ngay), termsOn(db, v.ngay),
    groupsOf(db, v.catalogCodes), v.bookerPartyId ? partyTiersOf(db, v.bookerPartyId) : Promise.resolve([]),
  ]);
  const nguoiHuong = nguoiHuongCua({ bookerPartyId: v.bookerPartyId, vaiMo: vai.map((r) => ({ roleTypeCode: r.role_type_code, roleGroup: r.role_group, nhanDoiTac: r.is_partner_label === 1 })), vaiDuocHuong: new Set(duocHuong), congTyChuId: cty?.partyId ?? null });
  return { nguoiHuong, muc: muc.map(dongMuc), gan: gan.map(dongGan), ganRieng: ganRieng.map(dongGanRieng), dieuKhoan: dk.map(dongDk), nhom };
}
/**
 * ADR-0155 C3 — việc dở của MỘT hồ sơ khi gỡ vai được hưởng: cấp riêng còn áp dụng, mức riêng còn hiệu lực, và `vaiConLai` (mã vai còn mở sau khi gỡ) còn vai được hưởng không.
 * CHỈ gốc lắp ráp gọi (ghép với đơn nháp của `orders`, đưa vào `ctx.viecDoKhiThoiVai` của route gỡ vai ở `parties`). Chỉ đọc; không kiểm quyền (route đã kiểm).
 */
export const viecDoKhiThoiVai = (db: D1Database, v: { partyId: string; homNay: string; vaiConLai: readonly string[] }) => viecDoKhiThoiVaiRepo(db, v);
export const laNguoiHuong = (db: D1Database, partyId: string): Promise<boolean> => isBeneficiary(db, partyId);
/**
 * Task 11 (Ruling 21): hồ sơ `partyId` đang mang vai được hưởng (CÙNG điều kiện `laNguoiHuong`) ⇒ `{ partyId, ten }`, không thì null. CHỈ gốc lắp ráp gọi, để `GET /api/auth/me` báo
 * "bên đặt máy chủ sẽ ép cho tài khoản Đối tác này" (`auth` không import `pricing`). Chỉ id và tên hồ sơ — không liên hệ.
 */
export const nguoiHuongCuaHoSo = (db: D1Database, partyId: string): Promise<{ partyId: string; ten: string } | null> => huongCuaHoSo(db, partyId);
/**
 * ADR-0209 Đ3 — CHỈ gốc lắp ráp gọi, ngay trước khi ghép lô duyệt phiếu đăng ký: dòng chính sách «cấp cho đối tác tự đăng ký» đang hiệu lực lúc `at` của vai `roleCode` người duyệt chọn.
 * null khi loại chưa từng đặt hoặc dòng hiệu lực là «Theo cấp của vai trò» (không có câu 8). CỐ Ý KHÔNG lọc cấp đang bật, loại được hưởng hay cấp riêng sẵn có: các điều kiện đó do chính câu
 * `cauCapMacDinhChoHoSo` xét trong lô (lọc ở đây thì mệnh đề WHERE của câu không còn được thử). Chỉ đọc; không kiểm quyền (route duyệt đã kiểm).
 */
export async function capMacDinhChoDuyet(db: D1Database, roleCode: string, at: string): Promise<{ policyId: string; tierCode: string; tierName: string } | null> {
  const r = await csDangKyCuaLoai(db, roleCode, at);
  return r && r.tier_code !== null ? { policyId: r.id, tierCode: r.tier_code, tierName: r.tier_name ?? r.tier_code } : null;
}
/**
 * ADR-0209 Đ3, Đ4 (Task 12, mục I-1 của bài kiểm Task 11) — «CẤP SẼ ÁP» nếu duyệt lúc `at` với vai `roleCode`, hồ sơ đích `partyId` (null = hồ sơ mới): xét LẠI ĐÚNG các điều kiện
 * của câu 8 (`CS_DK_AP`), theo thứ tự trả lý do đầu tiên trượt: chưa đặt / «Theo cấp của vai trò» ⇒ CHUA_DAT; vai không còn được hưởng ⇒ VAI_KHONG_HUONG; cấp đang khoá ⇒ CAP_TAT;
 * hồ sơ có sẵn đã có cấp riêng giao [ngày duyệt, mãi mãi) ⇒ DA_CO_CAP_RIENG. (Điều kiện «hồ sơ đang mở một vai được hưởng» của câu 8 tự đúng khi vai người duyệt chọn được hưởng,
 * vì câu mở vai đứng trước trong lô.) Chỉ đọc, không kiểm quyền: nơi gọi cắt tên cấp theo `partner.commission.view` (`ketQuaCapChoNguoiXem`). Bài cap-mac-dinh.test.ts so dự đoán này
 * với kết quả thật của câu 8 ở từng ca.
 */
export async function capSeApChoDuyet(db: D1Database, v: { roleCode: string; partyId: string | null; at: string; ngay: string }): Promise<{ cap: { code: string; ten: string } | null; lyDo: LyDoKhongApCap | null }> {
  const cs = await csDangKyCuaLoai(db, v.roleCode, v.at);
  if (!cs || cs.tier_code === null) return { cap: null, lyDo: "CHUA_DAT" };
  const [huong, muc, coRieng] = await Promise.all([beneficiaryRolesAll(db), rateTierByCode(db, cs.tier_code), v.partyId ? coCapRiengTuNgay(db, v.partyId, v.ngay) : Promise.resolve(false)]);
  if (!huong.some((h) => h.role_type_code === v.roleCode && h.active === 1)) return { cap: null, lyDo: "VAI_KHONG_HUONG" };
  if (!muc || muc.active !== 1) return { cap: null, lyDo: "CAP_TAT" };
  if (coRieng) return { cap: null, lyDo: "DA_CO_CAP_RIENG" };
  return { cap: { code: cs.tier_code, ten: cs.tier_name ?? cs.tier_code }, lyDo: null };
}
/**
 * ADR-0209 Đ3, Đ6 — câu 8 của lô duyệt phiếu đăng ký (câu chưa chạy; `pricing` là chủ duy nhất của prc_party_tier). Chèn MỘT cấp riêng cho hồ sơ kết quả = cấp của dòng chính sách `policyId`
 * (đọc bằng `capMacDinhChoDuyet`), từ `ngayDuyet` (giờ Việt Nam, nơi gọi truyền `vnToday`), người tạo = người duyệt. Thiếu một điều kiện của trigger ⇒ chèn 0 dòng, không làm hỏng lô.
 * Phải đứng SAU câu mở vai trò. Nơi gọi đặt dòng nhật ký `changes() > 0` NGAY sau câu này.
 */
export const cauCapMacDinhChoHoSo = (db: D1Database, v: { partyId: string; roleCode: string; ngayDuyet: string; approverId: string; at: string; policyId: string }): D1PreparedStatement =>
  cauApCsDangKy(db, { id: crypto.randomUUID(), ...v });

/** Một lần trúng luật bán kèm TÊN đặc điểm / giá trị (chỉ để viết câu báo — không rẽ nhánh theo tên, hàng rào (l3)). */
export interface TrungLuatBan extends TrungLuat { tenDacDiem: string | null; tenGiaTri: string | null }
/**
 * ADR-0146 Đ2, Đ3 + ADR-0152 Đ2 (kế hoạch R-3): hàm công bố DUY NHẤT xét luật bán — mọi cửa ghi đơn (qua `orders/cong-ban.ts`) và bộ lọc danh mục for-order (qua hàm tiêm của gốc
 * lắp ráp) gọi hàm này. Bên đặt trống ⇒ rỗng, không đọc gì. Loại = vai đang mở của hồ sơ bên đặt (`v_pty_open_role`); luật hiệu lực ở `ngay` (ngày Việt Nam lúc thao tác, nơi gọi
 * truyền `vnToday(new Date())`); nhóm HIỆN HÀNH và giá trị đặc điểm HIỆU LỰC của các mã đọc từ view công bố của catalog; phép xét là luật thuần `chanBan`. Không ghi gì.
 */
export async function kiemLuatBan(db: D1Database, v: { bookerPartyId: string | null; catalogCodes: readonly string[]; ngay: string; /** ADR-0250 B3-R13: loại lô lưu sắp mở */ vaiSeCo?: string | null }): Promise<TrungLuatBan[]> {
  const codes = [...new Set(v.catalogCodes)];
  if (!v.bookerPartyId || codes.length === 0) return [];
  const vai = (await vaiMoKemSeCo(db, v.bookerPartyId, v.vaiSeCo)).map((r) => r.role_type_code);
  const luat = await luatBanHieuLuc(db, vai, v.ngay);
  if (luat.length === 0) return [];
  const coDacDiem = luat.some((l) => l.scope === "ATTRIBUTE");
  const [nhom, giaTri] = await Promise.all([groupsOf(db, codes), coDacDiem ? giaTriDacDiemCua(db, codes) : Promise.resolve(new Map<string, Map<string, string>>())]);
  const trung = chanBan({
    vaiBenDat: vai, ngay: v.ngay, luat: luat.map(dongLuatBan),
    dichVu: codes.map((code) => ({ code, nhom: nhom.get(code) ?? null, giaTri: giaTri.get(code) ?? new Map<string, string>() })),
  });
  const ma = trung.flatMap((t) => (t.valueCode ? [t.valueCode] : []));
  const ten = ma.length ? await tenDacDiemTheoMa(db, ma) : new Map<string, { dacDiem: string; giaTri: string }>();
  return trung.map((t) => ({ ...t, tenDacDiem: t.valueCode ? (ten.get(t.valueCode)?.dacDiem ?? null) : null, tenGiaTri: t.valueCode ? (ten.get(t.valueCode)?.giaTri ?? null) : null }));
}
const dongLuatBan = (r: LuatBanRow) => ({ id: r.id, roleTypeCode: r.role_type_code, scope: r.scope, catalogCode: r.catalog_code, groupCode: r.group_code, attributeCode: r.attribute_code,
  valueCode: r.value_code, validFrom: r.valid_from_date, validTo: r.valid_to_date });

/** Cùng câu cho trigger `prc_supplier_mismatch` và cho lời kiểm trước ở route (ràng buộc CHECK của bảng không có tiền tố mã nên không dịch được từ lỗi). */
const CAU_TY_LE_MUA_LAI = "Tour Đảo bán thì không ghi tỷ lệ mua lại; nhà cung cấp bán thì phải ghi.";
const CAU_GIA_TRI_TAT = "Giá trị đặc điểm này không còn dùng, đặc điểm của nó đang tắt, hoặc giá trị không thuộc đặc điểm đã chọn — tải lại rồi chọn lại.";
/** Lỗi trigger của prc_* → câu tiếng Việt; không khớp → null (ném lại). */
/** ADR-0250 lát B: trong các hồ sơ cá nhân trùng số (chưa là đối tác), hồ sơ nào lô lưu đơn SẼ gắn được «Khách lẻ» (`xetBenDat` = GAN_DUOC; nội bộ theo vai hoặc theo quyền tài khoản ⇒ không). */
async function ganDuocKhachLe(db: D1Database, ai: PermissionHolder, ds: readonly { id: string; display_name: string }[]): Promise<{ partyId: string; ten: string }[]> {
  const xet = await Promise.all(ds.map(async (p) => {
    const [f, tk] = await Promise.all([dacDiemBenDat(db, p.id), accountOfParty(db, ai, p.id)]);
    const kq = xetBenDat(f ? { partyKind: f.party_kind, active: f.active === 1, noiBoTheoVai: f.noi_bo === 1, coVaiNgoai: f.co_vai_ngoai === 1 } : null, tk.linked && tk.coQuyenNoiBo, false);
    return kq === "GAN_DUOC" ? [{ partyId: p.id, ten: p.display_name }] : [];
  }));
  return xet.flat();
}

/**
 * ADR-0250 Đ1: loại «Khách lẻ» thiếu cấp hôm nay, hoặc cấp của nó không có mức phạm vi «mọi dịch vụ» hôm nay (0 % cũng là một mức). `gan` = gắn loại ↔ cấp còn hiệu lực hôm nay
 * (`roleTiersOn`), `muc` = dòng mức còn hiệu lực hôm nay (`rulesOn`) — cả hai đã loại dòng huỷ. CÙNG điều kiện với luật kiểm dữ liệu R-PRC-MM1 (scripts/audit-checks.mjs).
 */
function thieuMucNguoiMuaMoi(gan: readonly { role_type_code: string; tier_code: string }[], muc: readonly { target_tier_code: string | null; scope: string }[]): boolean {
  const cap = new Set(gan.filter((g) => g.role_type_code === LOAI_NGUOI_MUA_MOI).map((g) => g.tier_code));
  return !muc.some((r) => r.target_tier_code !== null && cap.has(r.target_tier_code) && r.scope === "ALL");
}

function loiBang(e: unknown): Response | null {
  const m = e instanceof Error ? e.message : String(e);
  if (/\bprc_overlap:/.test(m)) return error(409, "prc_overlap", "Đã có mức / điều khoản cùng đối tượng, cùng phạm vi trong khoảng ngày này — đóng dòng cũ trước.");
  if (/\bprc_target_not_beneficiary:/.test(m)) return error(400, "invalid_input", "Hồ sơ này không mang vai trò được hưởng hoa hồng.");
  if (/\bprc_role_not_beneficiary:/.test(m)) return error(400, "invalid_input", "Vai trò này không nằm trong danh sách được hưởng hoa hồng.");
  if (/\bprc_beneficiary_kind:/.test(m)) return error(400, "invalid_input", "Vai trò này không được hưởng hoa hồng.");
  if (/\bprc_seller_not_supplier:/.test(m)) return error(400, "invalid_input", "Chỉ chọn được Tour Đảo hoặc hồ sơ mang vai trò Nhà cung cấp.");
  if (/\bprc_supplier_mismatch:/.test(m)) return error(400, "invalid_input", CAU_TY_LE_MUA_LAI);
  if (/\bprc_all_owner_only:/.test(m)) return error(400, "invalid_input", "Dòng \"mọi dịch vụ\" chỉ dành cho Tour Đảo.");
  if (/\bprc_transfer_no_supplier:/.test(m)) return error(409, "prc_transfer_no_supplier", CAU_X3_THUE_XE);
  // ADR-0117 lần 2 (migration 0096 / 0097): mức TA và gắn loại↔mức. Trùng tên do cột `name_key` UNIQUE quyết (một nơi — đúng cả khi hai lần thêm đồng thời).
  if (/UNIQUE constraint failed: prc_rate_tier\.name_key/.test(m)) return error(409, "muc_trung", "Đã có cấp độ đại lý với tên này.");
  if (/UNIQUE constraint failed: prc_rate_tier\.code/.test(m)) return error(409, "stale", "Trùng mã mức vừa sinh — thử lại.");
  if (/UNIQUE constraint failed: prc_signup_tier_policy\./.test(m)) return error(409, "stale", "Cấp cho đối tác tự đăng ký vừa được người khác đặt. Tải lại trang.");
  if (/\bprc_party_tier_overlap:/.test(m)) return error(409, "prc_tier_overlap", "Hồ sơ này đã có một cấp riêng trong khoảng ngày này — ngừng cấp riêng cũ trước.");
  if (/\bprc_tier_overlap:/.test(m)) return error(409, "prc_tier_overlap", "Vai trò này đã theo một cấp độ đại lý trong khoảng ngày này — ngừng áp dụng cấp cũ trước.");
  if (/\bprc_tier_target:/.test(m)) return error(400, "invalid_input", "Vai trò này không nằm trong danh sách được hưởng hoa hồng hoặc đã tắt.");
  if (/\bprc_tier_inactive:/.test(m)) return error(409, "muc_tat", "Cấp độ đại lý này đang khoá — mở lại cấp trước khi áp dụng cho vai trò, đặt cấp riêng hay thêm mức.");
  if (/NOT NULL constraint failed: prc_role_tier\.valid_from_date/.test(m)) return error(409, "stale", "Lần áp dụng cấp độ đại lý này vừa được người khác ngừng hoặc đổi. Tải lại trang."); // câu chèn của Đổi chính sách: gắn cũ không còn đóng được
  if (/NOT NULL constraint failed: prc_commission_rule\.valid_from_date/.test(m)) return error(409, "stale", "Dòng này vừa được người khác ngừng hoặc đổi. Tải lại trang."); // câu chèn của Đổi mức: dòng cũ không còn đóng được
  // ADR-0148 «Sửa»: câu huỷ / đóng dòng cũ thua khoá lạc quan (người khác vừa sửa / ngừng / huỷ) ⇒ câu chèn dòng thay thế lỗi NOT NULL hoặc trigger dòng thay thế.
  if (/NOT NULL constraint failed: prc_party_tier\.valid_from_date/.test(m) || /\bprc_replaces_mismatch:/.test(m)) return error(409, "stale", "Dòng này vừa được người khác sửa hoặc ngừng. Tải lại trang.");
  // ADR-0146 Đ1 / ADR-0152 Đ2 (migration 0129): lưới CSDL của luật bán — route kiểm trước, hai câu này chỉ tới khi đua (loại vừa tắt, giá trị / đặc điểm vừa tắt).
  if (/\bprc_sales_block_target:/.test(m)) return error(400, "invalid_input", "Vai trò này không nằm trong danh sách được hưởng hoặc đang tắt.");
  if (/\bprc_sales_block_value:/.test(m)) return error(409, "sales_block_value_inactive", CAU_GIA_TRI_TAT);
  if (/\bprc_append_only:/.test(m)) return error(409, "stale", "Dòng này vừa được người khác ngừng — tải lại.");
  if (/FOREIGN KEY constraint failed/.test(m)) return error(400, "invalid_input", "Nhóm dịch vụ hoặc hồ sơ không có.");
  return null;
}
async function chayLo(db: D1Database, lo: D1PreparedStatement[]): Promise<D1Result[] | Response> {
  try { return await db.batch(lo); } catch (e) { const r = loiBang(e); if (r) return r; throw e; }
}
const FORBIDDEN = () => error(403, "forbidden", "Bạn không có quyền với bảng mức này.");
/** ADR-0148 Đ1: hàm tiêm «đã chụp chưa» vắng (khung thử cố ý) ⇒ từ chối kín — đoán «chưa chụp» sẽ mở đường huỷ dòng đã có đơn. */
const CHUA_KIEM_CHUP = () => error(503, "chua_kiem_chup", "Chưa kiểm được mức này đã có đơn dùng hay chưa — thử lại sau ít phút.");
/** Hỏi `ctx.hoiDaChup` MỘT lần: `{ ngay }` hoặc Response 503. */
async function ngayChupCua(hoi: (q: HoiDaChup) => Promise<{ ngay: string | null } | null>, q: HoiDaChup): Promise<{ ngay: string | null } | Response> {
  return (await hoi(q)) ?? CHUA_KIEM_CHUP();
}
const qMuc = (r: RuleRow): HoiDaChup => ({ loai: "MUC", ruleId: r.id });
const qGanLoai = (r: RoleTierRow): HoiDaChup => ({ loai: "GAN", tierCode: r.tier_code, tu: r.valid_from_date, den: r.valid_to_date, partyId: null });
const qGanRieng = (r: PartyTierRow): HoiDaChup => ({ loai: "GAN", tierCode: r.tier_code, tu: r.valid_from_date, den: r.valid_to_date, partyId: r.party_id });
const dongCoNgay = (r: { valid_from_date: string; valid_to_date: string | null; voided_at: string | null }) => ({ validFrom: r.valid_from_date, validTo: r.valid_to_date, daHuy: r.voided_at !== null });
/** Thân xem trước «Sửa» (ba loại dòng): đường + ngày sớm nhất, hoặc 400 câu tiếng Việt (đã huỷ / hết hạn / hết ngày). */
function xemTruoc(r: { valid_from_date: string; valid_to_date: string | null; voided_at: string | null }, ngayChup: string | null): Response {
  const homNay = vnToday(new Date());
  const xt = xemTruocSua({ cu: dongCoNgay(r), ngayChup, homNay });
  if (!xt.ok) return error(400, "invalid_input", xt.error);
  const { ok: _ok, ...duong } = xt;
  return json({ homNay, ...duong } satisfies SuaXemTruocResponse);
}
const xuLyCu = (k: { duong: "HUY_THAY" } | { duong: "TU_NGAY"; denNgayCu: string }): XuLyDongCu => (k.duong === "HUY_THAY" ? { cach: "HUY" } : { cach: "DONG", den: k.denNgayCu });
/** Thân «Sửa» chung cho gắn loại / gắn đối tác: { muc, tuNgay, denNgay?, lyDo } — chính sách mới + khoảng ngày (cùng dạng thân gắn riêng). */
const kiemThanSuaGan = (raw: unknown) => kiemThanGanRieng(raw);
const lyDoCua = (raw: unknown): unknown => (raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>).lyDo : undefined);
const dongDaDong = (res: D1Result[]): boolean => (res[0]?.meta.changes ?? 0) === 0;
/**
 * ADR-0151 Đ3 (quyết định 12): xét trước ở route «Đổi cấp riêng», NGAY TRƯỚC `kiemDoi` — đúng hai điều kiện mà `kiemDoi` sẽ chặn bằng câu chỉ sai đường cho cấp riêng («Thêm mức
 * mới…», «Dùng Ngừng cho mức cũ, rồi Thêm mức mới.»), chép theo đúng thứ tự xét của `kiemDoi`. Nguồn thứ hai có chủ đích: bài ghim hai phía (doi-cap-rieng.test.ts) canh lệch.
 */
// Gộp ba điều kiện `cu.validFrom <= homNay`, `tuNgay >= homNay`, `cu.validFrom >= tuNgay` thì X2 chỉ bắn khi validFrom = tuNgay = homNay (QA1-LAN-5).
function xetTruocDoiCapRieng(cu: { validFrom: string; validTo: string | null; daHuy: boolean }, tuNgay: unknown, homNay: string): string | null {
  if (!cu.daHuy && cu.validTo !== null) return "Cấp riêng này đã có ngày ngừng nên không đổi được. Muốn đổi cấp thì dùng Sửa.";
  if (!cu.daHuy && cu.validTo === null && cu.validFrom <= homNay && laNgay(tuNgay) && tuNgay >= homNay && cu.validFrom >= tuNgay) {
    return `Cấp riêng cũ bắt đầu từ ${ngayDayDu(cu.validFrom)} nên cấp mới phải bắt đầu sau ngày đó. Chọn ngày bắt đầu muộn hơn, hoặc dùng Sửa.`;
  }
  return null;
}

const dtoTheoLoai = (t: MucTheoLoai | null) => (t ? { nguoiLon: t.adult, treEm: t.child, nguoiCaoTuoi: t.senior } : null);
const dtoMuc = (r: RuleRow, tenVai: ReadonlyMap<string, string>, homNay: string): CommissionRuleDto => ({
  id: r.id,
  doiTuong: r.target_role_code !== null
    ? { loai: "VAI", code: r.target_role_code, ten: tenVai.get(r.target_role_code) ?? r.target_role_code }
    : r.target_tier_code !== null
      ? { loai: "MUC", code: r.target_tier_code, ten: r.tier_name ?? r.target_tier_code }
      : { loai: "DOI_TAC", partyId: r.target_party_id ?? "", ten: r.target_name ?? "Hồ sơ không còn" },
  phamVi: r.scope, catalogCode: r.catalog_code, groupCode: r.group_code, kieu: r.kind, tyLeBp: r.rate_bp, moiKhach: r.per_pax_amount, theoLoai: dtoTheoLoai(theoLoaiCua(r)),
  tuNgay: r.valid_from_date, denNgay: r.valid_to_date, ghiChu: r.note, conHieuLuc: r.voided_at === null && hieuLuc({ validFrom: r.valid_from_date, validTo: r.valid_to_date }, homNay),
  daHuy: r.voided_at !== null, thayCho: r.replaces_id, lyDoSua: r.change_reason,
});
const dtoDk = (r: TermRow, congTyId: string | null, homNay: string): SupplyTermDto => ({
  id: r.id, phamVi: r.scope, catalogCode: r.catalog_code, groupCode: r.group_code,
  nguoiBan: { partyId: r.seller_party_id, ten: r.seller_name ?? "Hồ sơ không còn", laCongTy: r.supplier_party_id === null },
  tyLeMuaBp: r.cost_rate_bp, tuNgay: r.valid_from_date, denNgay: r.valid_to_date, ghiChu: r.note, conHieuLuc: hieuLuc({ validFrom: r.valid_from_date, validTo: r.valid_to_date }, homNay),
  cachNgung: cachNgungDieuKhoan({ scope: r.scope, sellerPartyId: r.seller_party_id, validTo: r.valid_to_date }, congTyId),
});

/** Tên đối tượng của một dòng mức cho nhật ký: tên vai bằng tiếng Việt, "mức TA <tên mức>", hoặc "đối tác <mã hồ sơ>" (không tên riêng, không liên hệ). */
const tenDoiTuongNhatKy = (r: { target_role_code: string | null; target_party_id: string | null; target_tier_code?: string | null; tier_name?: string | null }, tenVai: ReadonlyMap<string, string>): string =>
  r.target_role_code !== null ? tenVai.get(r.target_role_code) ?? r.target_role_code
    : r.target_tier_code != null ? `chính sách ${r.tier_name ?? r.target_tier_code}` : `đối tác ${r.target_party_id}`;

/**
 * Loại đối tác được hưởng (ADR-0117): mỗi dòng của danh sách được hưởng, tên + cờ loại đối tác lấy từ parties (hàm công bố `loaiVaiChiTiet`). `dangBat` = CẢ HAI cờ cùng bật
 * (`pty_role_type.active` của parties VÀ `prc_beneficiary_role.active` của pricing) — lệch một cờ (đặt tay) thì false (Ruling 2). Chỉ mã và tên.
 */
async function docLoaiDoiTac(db: D1Database): Promise<LoaiDoiTacDto[]> {
  const [huong, loai, soHoSo, daXoa] = await Promise.all([beneficiaryRolesAll(db), loaiVaiChiTiet(db), soHoSoTheoVai(db), maLoaiDoiTacDaXoa(db)]);
  // ADR-0238 Phần 3 (Task 3, Bước 2): vai trò đã xoá rời danh sách (dòng giữ nguyên; trùng tên vẫn giữ chỗ — `kiemTenLoaiDoiTac` đọc `loaiVaiChiTiet` không lọc, Trọng tâm 5).
  const theoMa = new Map(loai.filter((t) => !daXoa.has(t.code)).map((t) => [t.code, t]));
  const dong = huong.flatMap((h) => { const t = theoMa.get(h.role_type_code); return t ? [{ h, t }] : []; });
  // Mã định danh 5.26: người tạo / sửa là TÊN nhân viên (view công bố v_stf_staff_label); không có dấu vết (loại tạo trước 31/10/2026) ⇒ null.
  const ten = await tenNhanVienTheoId(db, dong.flatMap(({ t }) => [t.taoBoi, t.suaBoi]).filter((x): x is string => x !== null));
  return dong.map(({ h, t }) => ({
    code: t.code, ten: t.ten, coSan: !t.partnerLabel, dangBat: h.active === 1 && t.dangBat, ghiChu: t.ghiChu,
    taoLuc: t.taoLuc, taoBoi: t.taoBoi === null ? null : ten.get(t.taoBoi) ?? null, suaLuc: t.suaLuc, suaBoi: t.suaBoi === null ? null : ten.get(t.suaBoi) ?? null,
    updatedAt: t.suaLuc, soHoSo: soHoSo.get(t.code) ?? 0,
  })).sort((a, b) => Number(b.coSan) - Number(a.coSan) || a.ten.localeCompare(b.ten, "vi") || a.code.localeCompare(b.code));
}
/**
 * Phần chung của hai route sửa danh mục (loại đối tác, cấp đại lý): đọc thân `{ ten?, ghiChu?, updatedAt }` theo CÙNG luật null — `ghiChu: null` hay rỗng xoá ghi chú, `ten: null`
 * rơi vào luật tên ⇒ 400. `kiemTen` trả tên đã chuẩn hoá hoặc lỗi (status, code, message). Trả Response lỗi, hoặc giá trị mới + hai cờ đổi. `choPhepUpdatedAtNull`: loại có sẵn chưa từng sửa
 * có `updatedAt` null; cấp đại lý thì cột NOT NULL ⇒ bắt buộc chuỗi.
 */
type KetTen = { ok: true; value: string } | { ok: false; status: number; code: string; message: string };
function docThanSuaDanhMuc(than: unknown, hien: { ten: string; ghiChu: string | null }, v: { choPhepUpdatedAtNull: boolean; thieuDau: string; kiemTen: (raw: unknown) => KetTen | Promise<KetTen> }):
  Promise<Response | { updatedAt: string | null; tenMoi: string; ghiChuMoi: string | null; doiTen: boolean; doiGhiChu: boolean }> {
  return (async () => {
    const o: Record<string, unknown> = than && typeof than === "object" && !Array.isArray(than) ? (than as Record<string, unknown>) : {};
    if (o.ten === undefined && o.ghiChu === undefined) return error(400, "invalid_input", "Cần gửi tên mới hoặc ghi chú mới.");
    const u = o.updatedAt;
    if (!("updatedAt" in o) || (u === null ? !v.choPhepUpdatedAtNull : typeof u !== "string")) return error(400, "invalid_input", v.thieuDau);
    let tenMoi = hien.ten;
    if (o.ten !== undefined) {
      const kq = await v.kiemTen(o.ten);
      if (!kq.ok) return error(kq.status, kq.code, kq.message);
      tenMoi = kq.value;
    }
    let ghiChuMoi = hien.ghiChu;
    if (o.ghiChu !== undefined) {
      const gc = kiemGhiChu(o.ghiChu);
      if (!gc.ok) return error(400, "invalid_input", gc.message);
      ghiChuMoi = gc.value;
    }
    return { updatedAt: u as string | null, tenMoi, ghiChuMoi, doiTen: tenMoi !== hien.ten, doiGhiChu: ghiChuMoi !== hien.ghiChu };
  })();
}
/** Nhật ký của lô sửa, theo khuôn «changes() của câu đứng ngay trước»: câu UPDATE có điều kiện → dòng nhật ký đầu ghi khi `changes() > 0` của UPDATE (thắng = 1, thua = 0) → dòng nhật ký hai (khi đổi cả hai) ghi khi `changes() > 0` của chính dòng đầu (đã ghi = 1, không ghi = 0). Bên thua không ghi gì; module nghiêm không đọc `audit_log`. Ghi chú: detail là TÊN, không chép nội dung. */
function nhatKySuaDanhMuc(db: D1Database, v: { staffId: string; at: string; code: string; tenCu: string; tenMoi: string; doiTen: boolean; doiGhiChu: boolean; actionTen: AuditAction; actionGhiChu: AuditAction }): D1PreparedStatement[] {
  return [
    ...(v.doiTen ? [{ action: v.actionTen, detail: `«${v.tenCu}» → «${v.tenMoi}»` }] : []),
    ...(v.doiGhiChu ? [{ action: v.actionGhiChu, detail: v.tenMoi }] : []),
  ].map((n) => auditStatement(db, { staffId: v.staffId, action: n.action, at: v.at, targetType: "ledger", targetId: v.code, detail: n.detail }, "changes() > 0"));
}
const LOAI_KHONG_CO = () => error(404, "not_found", "Không tìm thấy vai trò này.");

/**
 * Tắt / bật một loại đối tác (thân chung của hai route `/tat`, `/bat`; người gọi đã qua `can` + `holdsPartner`). Chỉ loại do người dùng thêm (cờ loại đối tác) mới đổi được: năm vai bên
 * ngoài có sẵn là vai đăng nhập, mã lạ hay vai nội bộ ⇒ 404 (Ruling 3). Câu một chỉ đổi dòng khi loại CHƯA ở trạng thái đích; câu hai (cờ danh sách được hưởng) và nhật ký đi theo
 * `changes() > 0` của câu đứng ngay trước ⇒ bên thua một lượt tranh chấp không ghi gì và nhận 409.
 */
async function doiTrangThaiLoai(db: D1Database, code: string, bat: boolean, staffId: string): Promise<Response> {
  const loai = MA_RE.test(code) ? (await loaiVaiChiTiet(db)).find((t) => t.code === code) : undefined;
  if (!loai || !loai.partnerLabel) return LOAI_KHONG_CO();
  // ADR-0250 Đ1: loại «Khách lẻ» (người mua mới) không tắt được — tắt nó thì mọi đơn của người mua mới bị giữ. Câu của vai trò có sẵn (Thùng rác cấu hình).
  if (!bat && code === LOAI_NGUOI_MUA_MOI) return error(409, MA_LOAI_CO_SAN, CAU_LOAI_CO_SAN_NEN_TANG);
  if (!bat) {
    // ADR-0146 Đ1: loại còn luật bán đang hoặc SẮP áp dụng thì không tắt được — CÙNG vị từ với kiểm định kỳ R-PRC-8 (luat-ban-repo.ts). Khe đua kiểm → ghi do R-PRC-8 bắt.
    const n = await demLuatBanChuaHetHan(db, code, vnToday(new Date()));
    if (n > 0) return error(409, "loai_con_luat_ban", `Vai trò này còn ${n} luật bán đang hoặc sắp áp dụng — Bán hàng, Quản trị hoặc Quản trị hệ thống kết thúc các luật đó ở màn Luật bán trước, rồi mới tắt vai trò.`);
  }
  const at = new Date().toISOString();
  const res = await chayLo(db, [
    datHoatDongLoaiDoiTacStatement(db, code, bat, at, staffId),
    setBeneficiaryActiveStatement(db, code, bat, at, staffId),
    auditStatement(db, { staffId, action: bat ? "prc_partner_type_on" : "prc_partner_type_off", at, targetType: "ledger", targetId: code, detail: loai.ten }, "changes() > 0"),
  ]);
  if (res instanceof Response) return res;
  if (dongDaDong(res)) return error(409, "stale", bat ? "Vai trò này đang bật rồi — tải lại." : "Vai trò này đã tắt rồi — tải lại.");
  return json({ loai: (await docLoaiDoiTac(db)).find((x) => x.code === code)! } satisfies LoaiDoiTacResponse);
}

// ===== Mức TA dùng chung (ADR-0117 lần 2) =====
/** Khối «Hoa hồng hiện hành» của một hồ sơ (YC-0020; ADR-0138 thêm mức riêng) — dùng chung cho GET và phản hồi hai lệnh gắn / kết thúc mức riêng. Chỉ đọc. */
async function hoaHongHoSo(db: D1Database, id: string): Promise<HoaHongHoSoResponse> {
  const homNay = vnToday(new Date());
  const [vaiMo, duocHuong, gan, muc, tenMuc, tenVai, ganRieng, lichSu] = await Promise.all([
    openRolesOf(db, id), beneficiaryRoles(db), roleTiersOn(db, homNay), rulesOn(db, homNay), rateTiers(db), tenLoaiVai(db), partyTiersOf(db, id), partyTiersHistory(db, id),
  ]);
  const t = tomTatHoaHongHoSo({ partyId: id, vaiMo: vaiMo.map((r) => r.role_type_code), vaiDuocHuong: new Set(duocHuong), gan: gan.map(dongGan), ganRieng: ganRieng.map(dongGanRieng), muc: muc.map(dongMuc), ngay: homNay });
  const tenCuaMuc = new Map(tenMuc.map((m) => [m.code, m]));
  const rieng = t.mucRieng ? ganRieng.find((g) => g.tier_code === t.mucRieng!.mucCode && g.valid_from_date === t.mucRieng!.tuNgay) : undefined;
  const mRieng = rieng ? tenCuaMuc.get(rieng.tier_code) : undefined;
  return {
    homNay, laNguoiHuong: t.laNguoiHuong, xungDot: t.xungDot, dongRiengLoai: t.dongRiengLoai, dongRiengDoiTac: t.dongRiengDoiTac,
    mucRieng: rieng ? { id: rieng.id, muc: { code: rieng.tier_code, ten: mRieng?.name ?? rieng.tier_code, dangBat: mRieng?.active === 1 }, tuNgay: rieng.valid_from_date, denNgay: rieng.valid_to_date } : null,
    vai: t.vai.map((x) => {
      const m = x.mucCode ? tenCuaMuc.get(x.mucCode) : undefined;
      return { loai: { code: x.loaiCode, ten: tenVai.get(x.loaiCode) ?? x.loaiCode }, muc: m ? { code: m.code, ten: m.name, dangBat: m.active === 1 } : null, tuNgay: x.tuNgay };
    }),
    // N5: lịch sử chỉ để hiển thị — đọc bằng câu riêng (`party_tiers_history`), không trộn vào phần tra ở trên.
    ganRieng: lichSu.map((g) => {
      const m = tenCuaMuc.get(g.tier_code);
      return { id: g.id, muc: { code: g.tier_code, ten: m?.name ?? g.tier_code, dangBat: m?.active === 1 }, tuNgay: g.valid_from_date, denNgay: g.valid_to_date,
        conHieuLuc: g.voided_at === null && hieuLuc({ validFrom: g.valid_from_date, validTo: g.valid_to_date }, homNay), daHuy: g.voided_at !== null };
    }),
  } satisfies HoaHongHoSoResponse;
}
/**
 * ADR-0155 Đ2.5 — cấp hiện hành của MỌI hồ sơ đang mang vai trò được hưởng, cho cột «Cấp độ đại lý» ở Quản lý tài khoản. Đúng SÁU câu đọc, chạy song song, không lặp theo hồ sơ
 * (số câu không đổi khi số hồ sơ đổi); rồi từng hồ sơ đi qua đúng `tomTatHoaHongHoSo` trong bộ nhớ — không luật thứ hai trong SQL. Chỉ đọc; không tên hồ sơ, không SĐT.
 */
async function capHienHanhMoiHoSo(db: D1Database): Promise<CapHienHanhResponse> {
  const { homNay, hoSo } = await capVaVaiMoiHoSo(db);
  return { homNay, hoSo };
}
/** Phần chung của cột «Cấp độ đại lý» và màn gom: cấp từng hồ sơ, kèm vai trò được hưởng đang mở và số cấp đang bật (hai khoá sau không ra phản hồi của cột). */
async function capVaVaiMoiHoSo(db: D1Database): Promise<CapHienHanhResponse & { vaiTheoHoSo: ReadonlyMap<string, readonly string[]>; soCapDangBat: number }> {
  const homNay = vnToday(new Date());
  const [vaiMo, duocHuong, gan, muc, ganRieng, tenMuc] = await Promise.all([
    openBeneficiaryRolesAll(db), beneficiaryRoles(db), roleTiersOn(db, homNay), rulesOn(db, homNay), partyTiersCurrent(db, homNay), rateTiers(db),
  ]);
  const vaiTheoHoSo = new Map<string, string[]>();
  for (const r of vaiMo) (vaiTheoHoSo.get(r.party_id) ?? vaiTheoHoSo.set(r.party_id, []).get(r.party_id)!).push(r.role_type_code);
  const ganTheoHoSo = new Map<string, typeof ganRieng>();
  for (const g of ganRieng) (ganTheoHoSo.get(g.party_id) ?? ganTheoHoSo.set(g.party_id, []).get(g.party_id)!).push(g);
  const vaiDuocHuong = new Set(duocHuong);
  const ganLoai = gan.map(dongGan), luatMuc = muc.map(dongMuc), ganRiengLuat = ganRieng.map(dongGanRieng);
  const tenCuaMuc = new Map(tenMuc.map((m) => [m.code, m.name]));
  const hoSo = [...vaiTheoHoSo.entries()].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([partyId, vaiMoCua]) =>
    capHienHanhCuaHoSo(
      tomTatHoaHongHoSo({ partyId, vaiMo: vaiMoCua, vaiDuocHuong, gan: ganLoai, ganRieng: ganRiengLuat, muc: luatMuc, ngay: homNay }),
      { partyId, homNay, tenCuaMuc, ganCuaHoSo: ganTheoHoSo.get(partyId) ?? [] },
    ));
  return { homNay, hoSo, vaiTheoHoSo, soCapDangBat: tenMuc.filter((m) => m.active === 1).length };
}
/**
 * Màn «Cấp độ đại lý» (đặc tả 2026-11-04-man-cap-dai-ly): MỌI hồ sơ đang mở mang vai trò được hưởng, có hay chưa có tài khoản. Cấp lấy nguyên từ `capVaVaiMoiHoSo` (cùng hàm với cột ở Quản lý tài khoản, không luật thứ hai);
 * thêm đúng hai câu đọc (nhãn hồ sơ, tên vai trò), số câu không đổi theo số hồ sơ. Danh sách trắng: không SĐT, email, mã số thuế, địa chỉ. Chỉ đọc.
 */
async function capDaiLyMoiHoSo(db: D1Database): Promise<CapDaiLyResponse> {
  const [{ homNay, hoSo, vaiTheoHoSo, soCapDangBat }, nhan, tenVai] = await Promise.all([capVaVaiMoiHoSo(db), hoSoCapDaiLy(db), tenLoaiVai(db)]);
  const capCua = new Map(hoSo.map((c) => [c.partyId, c]));
  const dong = nhan.flatMap((n) => {
    const cap = capCua.get(n.id);
    return cap === undefined ? [] : [{
      partyId: n.id, ten: n.display_name, loaiHoSo: n.party_kind, coTaiKhoan: n.co_tai_khoan === 1,
      vaiTro: (vaiTheoHoSo.get(n.id) ?? []).map((code) => ({ code, ten: tenVai.get(code) ?? code })),
      cap,
    }];
  });
  dong.sort((a, b) => a.ten.localeCompare(b.ten, "vi") || (a.partyId < b.partyId ? -1 : 1));
  return { homNay, soCapDangBat, hoSo: dong };
}
const MUC_KHONG_CO = () => error(404, "not_found", "Không tìm thấy cấp độ đại lý này.");
const dtoGan = (r: RoleTierRow, tenVai: ReadonlyMap<string, string>, tenMuc: ReadonlyMap<string, string>, homNay: string): GanLoaiMucDto => ({
  id: r.id, loai: { code: r.role_type_code, ten: tenVai.get(r.role_type_code) ?? r.role_type_code }, muc: { code: r.tier_code, ten: tenMuc.get(r.tier_code) ?? r.tier_code },
  tuNgay: r.valid_from_date, denNgay: r.valid_to_date, conHieuLuc: r.voided_at === null && hieuLuc({ validFrom: r.valid_from_date, validTo: r.valid_to_date }, homNay),
  daHuy: r.voided_at !== null, thayCho: r.replaces_id, lyDoSua: r.change_reason,
});
/** Mọi mức TA kèm dòng và gắn của từng mức (màn «Mức TA»). Chỉ mã, tên, số mức — không số liệu hồ sơ. Khoá tên `name_key` không đọc ra. */
async function docMucTa(db: D1Database, homNay: string): Promise<MucTaDto[]> {
  const [tatCaMuc, tatCaDong, tatCaGan, tenVai, ganRieng, capXoa, loaiXoa, dvXoa] = await Promise.all([rateTiers(db), allRules(db), roleTiersAll(db), tenLoaiVai(db), partyTiersCurrent(db, homNay), maCapDaXoa(db), maLoaiDoiTacDaXoa(db), maDichVuDaXoa(db)]);
  // Ruling 16 (Task 4): dòng mức của cấp SỐNG có phạm vi dịch vụ ở Thùng rác (đã hết — điều kiện Xoá dịch vụ) rời màn, cùng vế với danh sách mức (`GET /api/pricing/hoa-hong`).
  const dong = tatCaDong.filter((r) => r.catalog_code === null || !dvXoa.has(r.catalog_code));
  // ADR-0238 Phần 3 (Task 3, Bước 2): cấp đã xoá rời màn (dòng giữ nguyên — tên vẫn tra được cho lịch sử ở `hoaHongHoSo`); lần áp dụng của vai trò đã xoá rời lịch sử của cấp sống.
  const muc = tatCaMuc.filter((m) => !capXoa.has(m.code));
  const gan = tatCaGan.filter((g) => !loaiXoa.has(g.role_type_code));
  const tenMuc = new Map(muc.map((m) => [m.code, m.name]));
  // Mã định danh 5.26: người tạo / sửa là TÊN nhân viên (view công bố v_stf_staff_label); không còn tên ⇒ null.
  const tenNv = await tenNhanVienTheoId(db, muc.flatMap((m) => [m.created_by, m.updated_by]).filter((x): x is string => x !== null));
  const dangSap = (g: RoleTierRow) => g.voided_at === null && (g.valid_to_date === null || g.valid_to_date >= homNay);
  return muc.map((m: TierRow) => ({
    code: m.code, ten: m.name, dangBat: m.active === 1,
    dong: dong.filter((r) => r.target_tier_code === m.code).map((r) => dtoMuc(r, tenVai, homNay)),
    gan: gan.filter((g) => g.tier_code === m.code).map((g) => dtoGan(g, tenVai, tenMuc, homNay)),
    ghiChu: m.note, taoLuc: m.created_at, taoBoi: m.created_by === null ? null : tenNv.get(m.created_by) ?? null,
    suaLuc: m.updated_at, suaBoi: m.updated_by === null ? null : tenNv.get(m.updated_by) ?? null, updatedAt: m.updated_at,
    soLoai: gan.filter((g) => g.tier_code === m.code && dangSap(g)).length, soDoiTac: ganRieng.filter((g) => g.tier_code === m.code).length,
  }));
}
/**
 * ADR-0238 Phần 3 (ruling 23 (3)): kết quả «Thử tra» có được chọn QUA cấu hình ở Thùng rác không — (a) dòng thắng ở Thùng rác; (b) dịch vụ, vai trò hoặc cấp dòng thắng trỏ tới ở Thùng
 * rác; (c) cấp của cấp riêng / gắn vai trò↔cấp mà `chonMuc` DÙNG ĐỂ CHỌN kết quả này ở ngày đó (`capDungDeChon` — đúng nhánh `chonMuc` đã đi; đợt sửa cuối n1: trước đây xét mọi cấp riêng /
 * gắn hiệu lực, nên kết quả ở bậc 1–6 nhận 410 thừa) ở Thùng rác — kể cả khi kết quả là «thiếu mức». Chỉ ĐỌC; không đổi cách chọn.
 */
async function thuTraChamCauHinhDaXoa(db: D1Database, v: { kq: ReturnType<typeof chonMuc>; chon: Parameters<typeof chonMuc>[0] }): Promise<boolean> {
  const [capXoa, loaiXoa, dvXoa] = await Promise.all([maCapDaXoa(db), maLoaiDoiTacDaXoa(db), maDichVuDaXoa(db)]);
  if (capDungDeChon(v.chon, v.kq).some((c) => capXoa.has(c))) return true;
  if (v.kq.trangThai !== "SET") return false;
  const d = v.kq.dong;
  if ((d.catalogCode !== null && dvXoa.has(d.catalogCode)) || (d.targetRoleCode !== null && loaiXoa.has(d.targetRoleCode)) || (d.targetTierCode != null && capXoa.has(d.targetTierCode))) return true;
  return mucTrongThungRac(db, d.id);
}
/** Mức `code` (đã qua `can` + `holdsPartner` ở route) ⇒ DTO hiện hành, hoặc null khi mã sai dạng / không có. */
const timMuc = async (db: D1Database, code: string): Promise<TierRow | null> => (MUC_TA_RE.test(code) ? rateTierByCode(db, code) : null);
/**
 * Tắt / bật một mức TA (thân chung của `/tat`, `/bat`). Tắt chỉ chặn gắn mới và thêm dòng mới (trigger 0096 / 0097); dòng và gắn đang có VẪN áp — muốn ngừng áp thì kết thúc gắn
 * (giả định kế hoạch, N-23). Câu cập nhật chỉ đổi dòng khi mức CHƯA ở trạng thái đích; nhật ký đi theo `changes() > 0` ⇒ bên thua một lượt tranh chấp không ghi gì, nhận 409.
 */
async function doiTrangThaiMuc(db: D1Database, code: string, bat: boolean, staffId: string): Promise<Response> {
  const muc = await timMuc(db, code);
  if (!muc) return MUC_KHONG_CO();
  const at = new Date().toISOString();
  const res = await chayLo(db, [
    setRateTierActiveStatement(db, code, bat, at, staffId),
    auditStatement(db, { staffId, action: bat ? "prc_rate_tier_on" : "prc_rate_tier_off", at, targetType: "ledger", targetId: code, detail: muc.name }, "changes() > 0"),
  ]);
  if (res instanceof Response) return res;
  if (dongDaDong(res)) return error(409, "stale", bat ? "Cấp này đang mở rồi — tải lại." : "Cấp này đã khoá rồi — tải lại.");
  return json({ muc: (await docMucTa(db, vnToday(new Date()))).find((m) => m.code === code)! } satisfies MucTaResponse);
}

// ===== Giới hạn nhập mức hoa hồng (ADR-0161 Đ3, Đ4) =====
const CHUA_CO_GIOI_HAN = () => error(503, "chua_co_gioi_han", "Chưa đọc được giới hạn nhập hoa hồng — thử lại sau ít phút.");
const dtoGioiHan = (r: GioiHanNhapRow): GioiHanNhapResponse => ({ tranTyLeBp: r.max_rate_bp, buocTien: r.amount_step, tuLuc: r.valid_from_at });
/**
 * CỔNG DUY NHẤT cho mọi route ghi mức có SỐ MỚI (ADR-0161 Đ3, Đ4): Thêm mức, Thêm dòng của cấp, Đổi, Sửa có số mới — gọi NGAY TRƯỚC lô ghi (sau mọi lời kiểm thân, nên số quá lớn vẫn nhận câu cũ).
 * Trả `Response` 400 (câu tiếng Việt của luật thuần) hoặc null. Đọc giới hạn MỚI NHẤT mỗi lần gọi: Toàn quyền vừa đổi thì hộp đang mở bị từ chối theo số mới. Không áp lại dòng đã có, không đụng đơn
 * đã chụp; «Ghi mức tay» của đơn không đi qua đây (đường ngoại lệ). Bài quét `ghi-muc-qua-cong.test.ts` canh: không route nào gọi câu ghi mức mà thiếu cổng này.
 */
async function kiemSoMucMoi(db: D1Database, m: { kind: KieuMuc; rateBp: number | null; perPaxAmount: number | null; theoLoai?: MucTheoLoai | null }, pv: { scope: PhamVi; catalogCode: string | null }): Promise<Response | null> {
  const gh = await gioiHanNhapMoiNhat(db);
  if (!gh) return CHUA_CO_GIOI_HAN();
  const soTien = [m.perPaxAmount, m.theoLoai?.child ?? null, m.theoLoai?.senior ?? null].filter((x): x is number => x !== null);
  const loi = viPhamGioiHanNhap({ tyLeBp: m.kind === "RATE" ? m.rateBp : null, soTien: m.kind === "PER_PAX" ? soTien : [] }, { tranTyLeBp: gh.max_rate_bp, buocTien: gh.amount_step });
  if (loi) return error(400, "invalid_input", loi);
  // ADR-0161 Đ4: chỉ dòng phạm vi MỘT dịch vụ tính bằng số tiền có MỘT giá bán lẻ để so (nhóm / tất cả: dựa vào rào Đã giao và trần giảm giá). Dịch vụ không còn trong danh mục, đã rời Sheet hoặc
  // đang ẩn (`visible` false: không còn giá bán hiện hành), đơn vị lạ, loại chưa có giá: bỏ qua, nhập được (Review Focus). Giá đọc qua chỗ `catalog` công bố, không đọc thẳng bảng.
  if (pv.scope === "SERVICE" && m.kind === "PER_PAX" && pv.catalogCode !== null && m.perPaxAmount !== null) {
    const dv = (await getEffectiveServices(db, [pv.catalogCode])).get(pv.catalogCode);
    if (dv?.visible) {
      const vuot = mucVuotGiaBan({ unit: dv.unit, gia: dv.prices, moiKhach: m.perPaxAmount, theoLoai: m.theoLoai ? { treEm: m.theoLoai.child, nguoiCaoTuoi: m.theoLoai.senior } : null, ten: dv.name });
      if (vuot) return error(400, "invalid_input", vuot);
    }
  }
  return null;
}

// ===== Luật bán theo loại đối tác (ADR-0146 Đ1, Đ5; ADR-0152 Đ2; kế hoạch 2026-10-30 T6) =====
const FORBIDDEN_LB = () => error(403, "forbidden", "Chỉ Bán hàng, Quản trị, Quản trị hệ thống đặt và kết thúc luật bán.");
const LUAT_ID_RE = /^[0-9a-f-]{36}$/;
/** Khoảng rỗng (kết thúc trước ngày bắt đầu — «Kết thúc ngay» luật chưa bắt đầu) là đã kết thúc, dù ngày còn ở tương lai. */
const trangThaiLuat = (r: LuatBanRow, homNay: string): LuatBanDto["trangThai"] =>
  r.valid_to_date !== null && (r.valid_to_date < homNay || r.valid_to_date < r.valid_from_date) ? "DA_KET_THUC" : r.valid_from_date > homNay ? "SAP_AP_DUNG" : "DANG_AP_DUNG";
/** DTO cho màn Luật bán: tên loại, dịch vụ, nhóm, đặc điểm lấy từ dữ liệu (hàm công bố của parties / catalog); cờ «không phủ dịch vụ nào» theo view v_ctl_attribute_value. */
async function dtoLuatBan(db: D1Database, rows: readonly LuatBanRow[], homNay: string): Promise<LuatBanDto[]> {
  const giaTri = rows.flatMap((r) => (r.value_code ? [r.value_code] : []));
  const maDichVu = rows.flatMap((r) => (r.catalog_code ? [r.catalog_code] : []));
  const coNhom = rows.some((r) => r.group_code !== null);
  const [tenVai, dichVu, nhom, tenDD, co] = await Promise.all([
    tenLoaiVai(db), maDichVu.length ? tenDichVuLichSu(db, maDichVu) : Promise.resolve(new Map<string, string>()), // tên cho lịch sử: luật đã hết hạn của dịch vụ đã xoá giữ tên (ruling 22)
    coNhom ? tenCacNhom(db) : Promise.resolve(new Map<string, string>()),
    giaTri.length ? tenDacDiemTheoMa(db, giaTri) : Promise.resolve(new Map<string, { dacDiem: string; giaTri: string }>()), coCacGiaTri(db, giaTri),
  ]);
  return rows.map((r) => {
    const f = r.value_code ? co.get(r.value_code) : undefined;
    return {
      id: r.id, loai: r.role_type_code, tenLoai: tenVai.get(r.role_type_code) ?? r.role_type_code, phamVi: r.scope,
      catalogCode: r.catalog_code, tenDichVu: r.catalog_code ? (dichVu.get(r.catalog_code) ?? null) : null,
      groupCode: r.group_code, tenNhom: r.group_code ? (nhom.get(r.group_code) ?? null) : null,
      attributeCode: r.attribute_code, valueCode: r.value_code,
      tenDacDiem: r.value_code ? (tenDD.get(r.value_code)?.dacDiem ?? null) : null, tenGiaTri: r.value_code ? (tenDD.get(r.value_code)?.giaTri ?? null) : null,
      tuNgay: r.valid_from_date, denNgay: r.valid_to_date, ghiChu: r.note, trangThai: trangThaiLuat(r, homNay),
      khongPhu: r.scope === "ATTRIBUTE" && !(f && f.active === 1 && f.attribute_active === 1),
    };
  });
}
/** Nhật ký luật bán (ADR-0146 Đ5): tên + mã loại, phạm vi bằng mã, ngày — không thông tin cá nhân. */
function moTaLuatBan(v: { tenLoai: string; roleTypeCode: string; scope: PhamViLuatBan; catalogCode: string | null; groupCode: string | null; attributeCode: string | null; valueCode: string | null }): string {
  const pv = v.scope === "SERVICE" ? `dịch vụ ${v.catalogCode}` : v.scope === "GROUP" ? `nhóm ${v.groupCode}` : `đặc điểm ${v.attributeCode} = ${v.valueCode}${v.groupCode ? ` trong nhóm ${v.groupCode}` : ""}`;
  return `${v.tenLoai} (${v.roleTypeCode}) · ${pv}`;
}

// ===== Cấp cho đối tác tự đăng ký (ADR-0209 Đ1, Đ2, Đ4) =====
/** Chữ của lựa chọn «không đặt» (trang trình lượt B, chủ duyệt «chữ theo khuyến nghị» 2026-11-15) — dùng trong nhật ký đổi chính sách. */
const THEO_CAP_VAI = "Theo cấp của vai trò";
const CAM_CAP_MAC_DINH = () => error(403, "forbidden", "Chỉ Quản lý bán hàng, Quản trị, Quản trị hệ thống đặt cấp cho đối tác tự đăng ký.");
const CS_DA_DOI = () => error(409, "stale", "Cấp cho đối tác tự đăng ký vừa được người khác đặt. Tải lại trang.");
/** Mỗi loại trong danh sách được hưởng (tên từ parties) kèm dòng chính sách hiệu lực lúc `luc`; các cấp đang bật. Chỉ mã, tên, mốc giờ. */
async function docCapMacDinh(db: D1Database, luc: string): Promise<CapMacDinhResponse> {
  const [tatCaHuong, tenVai, muc, cs, loaiXoa] = await Promise.all([beneficiaryRolesAll(db), tenLoaiVai(db), rateTiers(db), csDangKyHieuLuc(db, luc), maLoaiDoiTacDaXoa(db)]);
  const huong = tatCaHuong.filter((h) => !loaiXoa.has(h.role_type_code)); // ADR-0238 Phần 3 (Task 3, Bước 2): vai trò đã xoá rời màn; cấp đã xoá vốn đã khoá nên không có trong `cap`
  const mucTheoMa = new Map(muc.map((m) => [m.code, m]));
  const csTheoLoai = new Map(cs.map((r) => [r.role_type_code, r]));
  return {
    loai: huong.map((h) => {
      const r = csTheoLoai.get(h.role_type_code);
      const m = r?.tier_code ? mucTheoMa.get(r.tier_code) : undefined;
      return {
        code: h.role_type_code, ten: tenVai.get(h.role_type_code) ?? h.role_type_code, dangBat: h.active === 1,
        hienHanh: r ? { id: r.id, muc: r.tier_code ? { code: r.tier_code, ten: m?.name ?? r.tier_code, dangBat: m?.active === 1 } : null, tuLuc: r.valid_from_at } : null,
      };
    }).sort((a, b) => a.ten.localeCompare(b.ten, "vi") || a.code.localeCompare(b.code)),
    cap: muc.filter((m) => m.active === 1).map((m) => ({ code: m.code, ten: m.name })),
  };
}
/** Thân lệnh đặt: `{ loai, muc: mã cấp | null, dangHieuLuc: id dòng hiệu lực đã thấy | null }` — ba khoá bắt buộc (null là giá trị, vắng là lỗi). */
function kiemThanCapMacDinh(raw: unknown): { ok: true; loai: string; muc: string | null; dangHieuLuc: string | null } | { ok: false; message: string } {
  const o = raw && typeof raw === "object" && !Array.isArray(raw) ? (raw as Record<string, unknown>) : null;
  if (!o || typeof o.loai !== "string" || !MA_RE.test(o.loai)) return { ok: false, message: "Hãy chọn một vai trò đối tác." };
  if (!("muc" in o) || (o.muc !== null && (typeof o.muc !== "string" || !MUC_TA_RE.test(o.muc)))) return { ok: false, message: "Hãy chọn một cấp độ đại lý, hoặc «Theo cấp của vai trò»." };
  if (!("dangHieuLuc" in o) || (o.dangHieuLuc !== null && (typeof o.dangHieuLuc !== "string" || !PARTY_RE.test(o.dangHieuLuc)))) return { ok: false, message: "Thiếu dấu phiên bản. Tải lại trang." };
  return { ok: true, loai: o.loai, muc: o.muc as string | null, dangHieuLuc: o.dangHieuLuc as string | null };
}

export const pricingModule: AppModule = {
  name: "pricing",
  routes: [
    // Đường cố định trước đường có :id. Mọi route hỏi `can()` ở dòng đầu thân (cổng `office` chỉ lọc thô — ADR-0019). Tài khoản có quyền Đối tác (kể cả tài khoản lai, có thêm
    // quyền nội bộ) KHÔNG đọc, không ghi bảng tỷ lệ / người bán: "có quyền Đối tác là áp" — `holdsPartner` cùng một điều kiện với ô quyền ở dòng đầu mỗi route.
    route("GET", "/api/pricing/hoa-hong", "office", async ({ env, staff }) => {
      if (!can(staff, "partner.commission.view") || holdsPartner(staff)) return FORBIDDEN();
      const [tatCa, vaiHuong, tenVai, daXoa] = await Promise.all([allRules(env.DB), beneficiaryRoles(env.DB), tenLoaiVai(env.DB), maDichVuDaXoa(env.DB)]);
      const dong = tatCa.filter((r) => r.catalog_code === null || !daXoa.has(r.catalog_code)); // ADR-0238 Phần 3 (nhóm I): bỏ dòng mức của dịch vụ ở Thùng rác (đã hết hạn — điều kiện Xoá)
      const homNay = vnToday(new Date());
      return json({ homNay, dong: dong.map((r) => dtoMuc(r, tenVai, homNay)), vai: vaiHuong.map((code) => ({ code, ten: tenVai.get(code) ?? code })) } satisfies CommissionRuleListResponse);
    }),
    // ADR-0238 Phần 2 (Task 6): mọi lệnh ghi mức / cấp riêng / điều khoản trỏ một HỒ SƠ gọi `chanGhiHoSoDaXoa` ngay sau ô quyền và lúc biết mã hồ sơ (thân hoặc dòng cũ), trước
    // kiểm phần còn lại của thân và lô ghi: hồ sơ ở Thùng rác ⇒ 410. Ghế ghi mức đều xem được Danh bạ (party.view) nên 410 không cho ai dò; trigger 0198 là lớp hai.
    route("POST", "/api/pricing/hoa-hong", "office", async ({ env, request, staff, chanGhiHoSoDaXoa, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const kq = kiemThanMuc(await readJson(request));
      if (!kq.ok) return error(400, "invalid_input", kq.message);
      const v = kq.value;
      const daXoa = await chanGhiHoSoDaXoa(v.targetPartyId);
      if (daXoa) return daXoa;
      const dvXoa = (await chanGhiCauHinhDaXoa("dich_vu", v.scope === "SERVICE" ? v.catalogCode : null)) ?? (await chanGhiCauHinhDaXoa("loai_doi_tac", v.targetRoleCode)); // ADR-0238 Phần 3 (ruling 1): dịch vụ / vai trò ở Thùng rác ⇒ 410
      if (dvXoa) return dvXoa;
      if (v.scope === "SERVICE" && !(await danhMucConSong(env.DB, [v.catalogCode!])).has(v.catalogCode!)) return error(400, "invalid_input", "Không có dịch vụ này trong danh mục.");
      const chanSo = await kiemSoMucMoi(env.DB, v, { scope: v.scope, catalogCode: v.catalogCode });
      if (chanSo) return chanSo;
      const tenVai = await tenLoaiVai(env.DB);
      const at = new Date().toISOString();
      const id = crypto.randomUUID();
      const res = await chayLo(env.DB, [
        insertRuleStatement(env.DB, id, v, at, staff.id),
        ...(v.theoLoai ? [insertRulePaxStatement(env.DB, id, v.theoLoai, at, staff.id)] : []),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_commission_rule_added", at, detail: moTaMuc({ doiTuong: tenDoiTuongNhatKy({ target_role_code: v.targetRoleCode, target_party_id: v.targetPartyId }, tenVai), ...v }) }),
      ]);
      if (res instanceof Response) return res;
      const dong = await ruleById(env.DB, id);
      return kemLocation(json({ dong: dtoMuc(dong!, tenVai, vnToday(new Date())) }, 201), "/hoa-hong");
    }),
    // «Ngừng» (ADR-0148 Q4): đặt hoặc rút ngắn ngày kết thúc; dòng đã có đơn chụp không đóng qua ngày đã chụp, không đóng lùi trước hôm qua (`kiemNgung`).
    route("POST", "/api/pricing/hoa-hong/:id/dong", "office", async ({ env, request, params, staff, hoiDaChup, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      const row = PARTY_RE.test(id) ? await ruleById(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy dòng mức.");
      const mucXoa = await chanGhiCauHinhDaXoa("muc", row.id); // ADR-0238 Phần 3 (ruling 1): mức ở Thùng rác ⇒ 410 TRƯỚC lô (trigger 0199 khoá mọi câu sửa của nó)
      if (mucXoa) return mucXoa;
      const chup = await ngayChupCua(hoiDaChup, qMuc(row));
      if (chup instanceof Response) return chup;
      const den = kiemNgung({ raw: await readJson(request), cu: dongCoNgay(row), ngayChup: chup.ngay, homNay: vnToday(new Date()) });
      if (!den.ok) return error(400, "invalid_input", den.message);
      const tenVai = await tenLoaiVai(env.DB);
      const at = new Date().toISOString();
      const res = await chayLo(env.DB, [
        closeRuleStatement(env.DB, id, den.value, row.valid_to_date, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_commission_rule_closed", at,
          detail: `${moTaMuc({ doiTuong: tenDoiTuongNhatKy(row, tenVai), scope: row.scope, catalogCode: row.catalog_code, groupCode: row.group_code, kind: row.kind, rateBp: row.rate_bp, perPaxAmount: row.per_pax_amount, theoLoai: theoLoaiCua(row) })} · đến ${den.value}` }, "changes() > 0"),
      ]);
      if (res instanceof Response) return res;
      if (dongDaDong(res)) return error(409, "stale", "Dòng mức vừa được đóng — tải lại.");
      return json({ dong: dtoMuc((await ruleById(env.DB, id))!, tenVai, vnToday(new Date())) });
    }),
    // «Đổi» một dòng mức đang áp dụng (đặc tả A3): ngừng dòng cũ hết ngày liền trước `tuNgay` và mở dòng mới (cùng đích, cùng phạm vi) trong MỘT lô. Thân chỉ mang phần mức + ngày + ghi chú.
    route("POST", "/api/pricing/hoa-hong/:id/doi", "office", async ({ env, request, params, staff, hoiDaChup, chanGhiHoSoDaXoa, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      const row = PARTY_RE.test(id) ? await ruleById(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy dòng mức.");
      // ADR-0238 Phần 3 (ruling 1): mức cũ, dịch vụ / vai trò / cấp mà dòng thay thế chép từ dòng cũ ở Thùng rác ⇒ 410 TRƯỚC lô.
      const daXoa = (await chanGhiHoSoDaXoa(row.target_party_id)) ?? (await chanGhiCauHinhDaXoa("dich_vu", row.catalog_code)) ?? (await chanGhiCauHinhDaXoa("muc", row.id))
        ?? (await chanGhiCauHinhDaXoa("loai_doi_tac", row.target_role_code)) ?? (await chanGhiCauHinhDaXoa("cap", row.target_tier_code));
      if (daXoa) return daXoa;
      const body = await readJson(request);
      const than = kiemThanDoiMuc(body);
      if (!than.ok) return error(400, "invalid_input", than.message);
      const chup = await ngayChupCua(hoiDaChup, qMuc(row));
      if (chup instanceof Response) return chup;
      const homNay = vnToday(new Date());
      const doi = kiemDoi({ cu: dongCoNgay(row), tuNgay: than.value.validFrom, homNay, ngayChup: chup.ngay });
      if (!doi.ok) return error(400, "invalid_input", doi.error);
      if (cungMuc(dongMuc(row), than.value)) return error(400, "invalid_input", "Mức mới giống hệt mức cũ.");
      const chanSo = await kiemSoMucMoi(env.DB, than.value, { scope: row.scope, catalogCode: row.catalog_code });
      if (chanSo) return chanSo;
      const tenVai = await tenLoaiVai(env.DB);
      const at = new Date().toISOString();
      const moiId = crypto.randomUUID();
      const chiTiet = `đổi mức · dòng ${id} → ${moiId} · từ ${doi.tuNgay}`;
      const res = await chayLo(env.DB, [
        ...cauDoiMuc(env.DB, id, moiId, doi.denNgayCu, { targetPartyId: row.target_party_id, targetRoleCode: row.target_role_code, targetTierCode: row.target_tier_code, scope: row.scope, catalogCode: row.catalog_code, groupCode: row.group_code }, than.value, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_commission_rule_closed", at, detail: chiTiet }, "changes() > 0"),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_commission_rule_added", at, detail: chiTiet }, "changes() > 0"),
      ]);
      if (res instanceof Response) return res;
      // Lưới dự phòng (giữ): với câu chèn VALUES + CASE, dòng cũ không đóng được thì cả lô đã lỗi NOT NULL (→ 409 ở loiBang) nên thường không tới đây; giữ để nếu câu chèn đổi dạng thì vẫn 409 chứ không ghi sai.
      if (dongDaDong(res)) return error(409, "stale", "Dòng này vừa được người khác ngừng hoặc đổi. Tải lại trang.");
      const [cu, moi] = await Promise.all([ruleById(env.DB, id), ruleById(env.DB, moiId)]);
      return json({ cu: dtoMuc(cu!, tenVai, homNay), moi: dtoMuc(moi!, tenVai, homNay) } satisfies DoiMucResponse);
    }),
    // ADR-0148 Đ1 — «Sửa» một dòng mức (Kế toán, Quản trị, Toàn quyền; không tài khoản mang quyền Đối tác). GET = xem trước đường + ngày sớm nhất cho hộp Sửa. POST thân như «Đổi»
    // (phần mức + hai ngày + ghi chú) kèm `lyDo`. Chưa đơn nào chụp ⇒ huỷ dòng cũ, thêm dòng mới (đổi được cả hai ngày); đã có đơn chụp ⇒ dòng cũ đóng hết ngày liền trước phần sửa.
    // MỘT lô: huỷ / đóng (khoá lạc quan theo ngày kết thúc đã đọc) → chèn dòng mới mang `replaces_id` + lý do → (số theo loại) → nhật ký `changes() > 0`. Nhật ký không chép lý do.
    route("GET", "/api/pricing/hoa-hong/:id/sua", "office", async ({ env, params, staff, hoiDaChup }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      const row = PARTY_RE.test(id) ? await ruleById(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy dòng mức.");
      // ADR-0238 Phần 3 (ruling 2): mở thẳng mức ở Thùng rác ⇒ 410 cho ghế xem được (sau ô quyền); Toàn quyền mở được.
      const moThang = await xetMoThangDaXoa(staff, () => mucTrongThungRac(env.DB, row.id));
      if ("chan" in moThang) return moThang.chan;
      const chup = await ngayChupCua(hoiDaChup, qMuc(row));
      return chup instanceof Response ? chup : xemTruoc(row, chup.ngay);
    }),
    route("POST", "/api/pricing/hoa-hong/:id/sua", "office", async ({ env, request, params, staff, hoiDaChup, chanGhiHoSoDaXoa, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      const row = PARTY_RE.test(id) ? await ruleById(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy dòng mức.");
      // ADR-0238 Phần 3 (ruling 1): mức cũ, dịch vụ / vai trò / cấp mà dòng thay thế chép từ dòng cũ ở Thùng rác ⇒ 410 TRƯỚC lô.
      const daXoa = (await chanGhiHoSoDaXoa(row.target_party_id)) ?? (await chanGhiCauHinhDaXoa("dich_vu", row.catalog_code)) ?? (await chanGhiCauHinhDaXoa("muc", row.id))
        ?? (await chanGhiCauHinhDaXoa("loai_doi_tac", row.target_role_code)) ?? (await chanGhiCauHinhDaXoa("cap", row.target_tier_code));
      if (daXoa) return daXoa;
      const body = await readJson(request);
      const than = kiemThanDoiMuc(body);
      if (!than.ok) return error(400, "invalid_input", than.message);
      const chup = await ngayChupCua(hoiDaChup, qMuc(row));
      if (chup instanceof Response) return chup;
      const homNay = vnToday(new Date());
      const giongSo = cungMuc(dongMuc(row), than.value) && than.value.note === row.note;
      const k = kiemSua({ cu: dongCoNgay(row), moi: { validFrom: than.value.validFrom, validTo: than.value.validTo }, ngayChup: chup.ngay, homNay, lyDo: lyDoCua(body), giongSo });
      if (!k.ok) return error(400, "invalid_input", k.error);
      // ADR-0161 Đ3: chỉ kiểm khi SỐ đổi (không so ghi chú) — dòng cũ vượt giới hạn mới (Toàn quyền vừa hạ trần) vẫn sửa được ngày.
      if (!cungMuc(dongMuc(row), than.value)) {
        const chanSo = await kiemSoMucMoi(env.DB, than.value, { scope: row.scope, catalogCode: row.catalog_code });
        if (chanSo) return chanSo;
      }
      const tenVai = await tenLoaiVai(env.DB);
      const at = new Date().toISOString();
      const moiId = crypto.randomUUID();
      const chiTiet = `sửa mức · dòng ${id} → ${moiId} · ${k.duong === "HUY_THAY" ? "huỷ dòng cũ" : `từ ${k.tuNgay}`}`;
      const res = await chayLo(env.DB, [
        ...cauSuaMuc(env.DB, id, row.valid_to_date, xuLyCu(k), moiId, { targetPartyId: row.target_party_id, targetRoleCode: row.target_role_code, targetTierCode: row.target_tier_code, scope: row.scope,
          catalogCode: row.catalog_code, groupCode: row.group_code }, than.value, k.lyDo, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: k.duong === "HUY_THAY" ? "prc_commission_rule_voided" : "prc_commission_rule_closed", at, detail: chiTiet }, "changes() > 0"),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_commission_rule_added", at, detail: chiTiet }, "changes() > 0"),
      ]);
      if (res instanceof Response) return res;
      if (dongDaDong(res)) return error(409, "stale", "Dòng này vừa được người khác sửa hoặc ngừng. Tải lại trang.");
      const [cu, moi] = await Promise.all([ruleById(env.DB, id), ruleById(env.DB, moiId)]);
      return json({ duong: k.duong, cu: dtoMuc(cu!, tenVai, homNay), moi: dtoMuc(moi!, tenVai, homNay) } satisfies SuaMucResponse);
    }),
    // ADR-0161 Đ3: GIỚI HẠN NHẬP mức hoa hồng. ĐỌC: cổng `office`, ô `partner.commission.view` và không giữ quyền Đối tác (hộp nhập hỏi giới hạn để báo sớm; máy chủ vẫn kiểm lại). GHI: cổng `admin`,
    // thân hỏi `settings.ops` (chỉ Toàn quyền). Khuôn `/api/cai-dat/an-thong-tin-khach`: bảng chỉ-thêm, MỘT lô = dòng mới + nhật ký; `tuLuc` ≠ mốc dòng mới nhất ⇒ 409 `stale`; gửi đúng số đang
    // hiệu lực ⇒ 200, không ghi; khoá lạc quan nằm TRONG câu chèn (`WHERE max(valid_from_at) = tuLuc`): người khác chèn xong giữa bước so và lô ghi ⇒ chèn 0 dòng, nhật ký `changes() > 0` không ghi, 409 `stale`; va UNIQUE `valid_from_at` cũng 409 (lô lui trọn). Đổi giới hạn KHÔNG đổi dòng mức đã có hay đơn đã chụp.
    route("GET", "/api/pricing/gioi-han-nhap", "office", async ({ env, staff }) => {
      if (!can(staff, "partner.commission.view") || holdsPartner(staff)) return FORBIDDEN();
      const r = await gioiHanNhapMoiNhat(env.DB);
      return r ? json(dtoGioiHan(r)) : CHUA_CO_GIOI_HAN();
    }),
    route("POST", "/api/pricing/gioi-han-nhap", "admin", async ({ env, request, staff }) => {
      if (!can(staff, "settings.ops")) return error(403, "forbidden", "Chỉ Quản trị hệ thống đổi giới hạn nhập hoa hồng.");
      const kq = kiemThanGioiHan(await readJson(request));
      if (!kq.ok) return error(400, "invalid_input", kq.message);
      const hien = await gioiHanNhapMoiNhat(env.DB);
      if (!hien) return CHUA_CO_GIOI_HAN();
      const v = kq.value;
      if (v.tuLuc !== hien.valid_from_at) return error(409, "stale", "Giới hạn vừa được người khác đổi — tải lại rồi thử lại.");
      if (v.tranTyLeBp === hien.max_rate_bp && v.buocTien === hien.amount_step) return json(dtoGioiHan(hien));
      // Mốc dòng mới = max(lúc ghi, mốc dòng mới nhất + 1 ms): hai lần đổi liền nhau không va UNIQUE, dòng sau luôn đi sau dòng trước (khuôn `lanSau` của orders, chép một dòng — không import).
      const now = new Date();
      const tuLuc = (Date.parse(hien.valid_from_at) >= now.getTime() ? new Date(Date.parse(hien.valid_from_at) + 1) : now).toISOString();
      const at = now.toISOString();
      try {
        // Khoá lạc quan trong chính câu chèn (`tuLucDaDoc`): người khác chèn xong giữa bước so ở trên và lô này ⇒ câu chèn 0 dòng, nhật ký `changes() > 0` không ghi ⇒ 409.
        const res = await env.DB.batch([
          cauThemGioiHanNhap(env.DB, { id: crypto.randomUUID(), tranTyLeBp: v.tranTyLeBp, buocTien: v.buocTien, tuLuc, tuLucDaDoc: v.tuLuc, at, by: staff.id }),
          auditStatement(env.DB, { staffId: staff.id, action: "prc_entry_limit_changed", at, targetType: "ledger",
            detail: `trần ${nhanTyLeBp(hien.max_rate_bp)} → ${nhanTyLeBp(v.tranTyLeBp)} · bước ${nhanDong(hien.amount_step)}đ → ${nhanDong(v.buocTien)}đ` }, "changes() > 0"),
        ]);
        if (dongDaDong(res)) return error(409, "stale", "Giới hạn vừa được người khác đổi — tải lại rồi thử lại.");
      } catch (e) {
        if (/UNIQUE constraint failed: prc_entry_limit_policy/i.test(String((e as Error)?.message ?? e))) return error(409, "stale", "Giới hạn vừa được người khác đổi — tải lại rồi thử lại.");
        throw e;
      }
      return json({ tranTyLeBp: v.tranTyLeBp, buocTien: v.buocTien, tuLuc } satisfies GioiHanNhapResponse);
    }),
    // ADR-0146 Đ5: LUẬT BÁN theo loại đối tác — cổng văn phòng, ô `sales.block.write` (Bán hàng, Quản trị, Toàn quyền) ở dòng đầu thân; tài khoản giữ quyền Đối tác (kể cả lai) bị
    // chặn ở cả đọc lẫn ghi (chủ chọn Q-2 (a): không tự gỡ luật đang chặn chính mình). Bảng chỉ thêm: thêm dòng, đặt ngày kết thúc MỘT lần; dữ liệu + nhật ký MỘT lô.
    route("GET", "/api/pricing/luat-ban", "office", async ({ env, staff }) => {
      if (!can(staff, "sales.block.write") || holdsPartner(staff)) return FORBIDDEN_LB();
      const homNay = vnToday(new Date());
      return json({ homNay, luat: await dtoLuatBan(env.DB, await danhSachLuatBan(env.DB), homNay) } satisfies LuatBanListResponse);
    }),
    route("POST", "/api/pricing/luat-ban", "office", async ({ env, request, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "sales.block.write") || holdsPartner(staff)) return FORBIDDEN_LB();
      const homNay = vnToday(new Date());
      const kq = kiemThanLuatBan(await readJson(request), homNay);
      if (!kq.ok) return error(400, "invalid_input", kq.message);
      const v = kq.value;
      const loaiXoa = await chanGhiCauHinhDaXoa("loai_doi_tac", v.roleTypeCode); // ADR-0238 Phần 3 (ruling 1): vai trò ở Thùng rác ⇒ 410 trước kiểm trạng thái
      if (loaiXoa) return loaiXoa;
      // ADR-0146 Đ1: loại phải nằm trong danh sách được hưởng và đang bật (trigger `prc_sales_block_role_ok` là lưới CSDL).
      if (!(await beneficiaryRoles(env.DB)).includes(v.roleTypeCode)) return error(400, "invalid_input", "Vai trò này không nằm trong danh sách được hưởng hoặc đang tắt.");
      const dvXoa = (await chanGhiCauHinhDaXoa("dich_vu", v.scope === "SERVICE" ? v.catalogCode : null)) ?? (await chanGhiCauHinhDaXoa("loai_doi_tac", v.roleTypeCode)); // ADR-0238 Phần 3 (ruling 1)
      if (dvXoa) return dvXoa;
      if (v.scope === "SERVICE" && !(await danhMucConSong(env.DB, [v.catalogCode!])).has(v.catalogCode!)) return error(400, "invalid_input", "Không có dịch vụ này trong danh mục.");
      if (v.scope === "ATTRIBUTE") {
        // ADR-0152 Đ2 tiêu chí 13 (+ siết sau KĐL-1): giá trị thuộc đúng đặc điểm, giá trị và đặc điểm cha đang bật — kiểm TRƯỚC khi chạm CSDL (trigger `prc_sales_block_value_ok` là lưới).
        const gt = await coGiaTri(env.DB, v.valueCode!);
        if (!gt || gt.attribute_code !== v.attributeCode || gt.active !== 1 || gt.attribute_active !== 1) return error(409, "sales_block_value_inactive", CAU_GIA_TRI_TAT);
      }
      const tenLoai = (await tenLoaiVai(env.DB)).get(v.roleTypeCode) ?? v.roleTypeCode;
      const at = new Date().toISOString();
      const id = crypto.randomUUID();
      const ngay = `từ ${ngayDayDu(v.validFrom)}${v.validTo ? ` đến ${ngayDayDu(v.validTo)}` : ""}`;
      const res = await chayLo(env.DB, [
        themLuatBanStatement(env.DB, { id, ...v, at, by: staff.id }),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_sales_block_added", at, detail: `${moTaLuatBan({ tenLoai, ...v })} · ${ngay}` }),
      ]);
      if (res instanceof Response) return res;
      const dong = await luatBanTheoId(env.DB, id);
      return kemLocation(json({ luat: (await dtoLuatBan(env.DB, [dong!], homNay))[0]! } satisfies LuatBanResponse, 201), "/luat-ban");
    }),
    // Kết thúc (R-1, chủ chọn Q-3 (a)): không gửi `denNgay` = «Kết thúc ngay» (ngày kết thúc = max(hôm qua, ngày bắt đầu − 1) — thôi chặn từ hôm nay); hẹn ngày ≥ biên đó.
    route("POST", "/api/pricing/luat-ban/:id/ket-thuc", "office", async ({ env, request, params, staff }) => {
      if (!can(staff, "sales.block.write") || holdsPartner(staff)) return FORBIDDEN_LB();
      const id = params.id!;
      const row = LUAT_ID_RE.test(id) ? await luatBanTheoId(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy luật bán này.");
      const DA_KET_THUC = () => error(409, "stale", "Luật bán này vừa được kết thúc — tải lại.");
      if (row.valid_to_date !== null) return DA_KET_THUC();
      const homNay = vnToday(new Date());
      const nk = ngayKetThucLuat({ homNay, validFrom: row.valid_from_date, denNgay: (await readJson(request))?.denNgay });
      if (!nk.ok) return error(400, "invalid_input", nk.message);
      const tenLoai = (await tenLoaiVai(env.DB)).get(row.role_type_code) ?? row.role_type_code;
      const at = new Date().toISOString();
      const moTa = moTaLuatBan({ tenLoai, roleTypeCode: row.role_type_code, scope: row.scope, catalogCode: row.catalog_code, groupCode: row.group_code, attributeCode: row.attribute_code, valueCode: row.value_code });
      const res = await chayLo(env.DB, [
        ketThucLuatBanStatement(env.DB, id, nk.value, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_sales_block_ended", at, detail: `${moTa} · kết thúc ${ngayDayDu(nk.value)}` }, "changes() > 0"),
      ]);
      if (res instanceof Response) return res;
      if (dongDaDong(res)) return DA_KET_THUC();
      return json({ luat: (await dtoLuatBan(env.DB, [(await luatBanTheoId(env.DB, id))!], homNay))[0]! } satisfies LuatBanResponse);
    }),
    // ADR-0117 lần 1: loại đối tác là DỮ LIỆU. Thêm / tắt / bật do Kế toán, Quản trị, Toàn quyền (ô partner.commission.write); xem do ô partner.commission.view. Tên đi vào nhật ký (đã cấm
    // số điện thoại / email trong tên). Mã `LD_` + 8 chữ hoa do máy chủ sinh. Đường cố định trước đường có :code.
    route("GET", "/api/pricing/loai-doi-tac", "office", async ({ env, staff }) => {
      if (!can(staff, "partner.commission.view") || holdsPartner(staff)) return FORBIDDEN();
      return json({ loai: await docLoaiDoiTac(env.DB) } satisfies LoaiDoiTacListResponse);
    }),
    route("POST", "/api/pricing/loai-doi-tac", "office", async ({ env, request, staff }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const daCo = await loaiVaiChiTiet(env.DB);
      const kq = kiemTenLoaiDoiTac((await readJson(request))?.ten, daCo.map((x) => x.ten));
      if (!kq.ok) return error(kq.code === "loai_trung" ? 409 : 400, kq.code, kq.message);
      let code = maLoaiDoiTac(crypto.getRandomValues(new Uint8Array(8)));
      while (daCo.some((x) => x.code === code)) code = maLoaiDoiTac(crypto.getRandomValues(new Uint8Array(8)));
      const at = new Date().toISOString();
      // Thứ tự: loại vai TRƯỚC (prc_beneficiary_role.role_type_code có khoá ngoại tới pty_role_type), rồi danh sách được hưởng, rồi nhật ký.
      const res = await chayLo(env.DB, [
        themLoaiDoiTacStatement(env.DB, { code, ten: kq.value, at, staffId: staff.id }),
        insertBeneficiaryStatement(env.DB, code, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_partner_type_added", at, targetType: "ledger", targetId: code, detail: kq.value }),
      ]);
      if (res instanceof Response) return res;
      return kemLocation(json({ loai: (await docLoaiDoiTac(env.DB)).find((x) => x.code === code)! } satisfies LoaiDoiTacResponse, 201), "/hoa-hong");
    }),
    // Mã định danh 5.26 (đặc tả 2026-10-31 §3, §3b): đổi tên + sửa ghi chú. Thân { ten?, ghiChu?, updatedAt } — vắng trường = giữ nguyên, `ghiChu` rỗng = xoá; `updatedAt` là khoá
    // lạc quan (null = dòng chưa từng sửa). Thứ tự: quyền → khuôn mã → CHỈ dòng có trong danh sách được hưởng (năm loại có sẵn + loại tự thêm; lớp hai là giới hạn của câu SQL)
    // → luật tên / ghi chú → không đổi gì ⇒ trả bản hiện tại, không ghi → MỘT lô: UPDATE có điều kiện, nhật ký đổi tên và / hoặc ghi chú.
    route("PATCH", "/api/pricing/loai-doi-tac/:code", "office", async ({ env, params, request, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const code = params.code!;
      if (!MA_RE.test(code)) return LOAI_KHONG_CO();
      const loaiXoa = await chanGhiCauHinhDaXoa("loai_doi_tac", code); // ADR-0238 Phần 3 (ruling 1): vai trò ở Thùng rác ⇒ 410
      if (loaiXoa) return loaiXoa;
      // Lớp một: route chỉ nhận đúng danh sách được hưởng; câu SQL của parties là lớp hai thô hơn (is_partner_label = 1 OR role_group = 'EXTERNAL').
      const hienTai = (await docLoaiDoiTac(env.DB)).find((x) => x.code === code);
      if (!hienTai) return LOAI_KHONG_CO();
      const than = await readJson(request);
      const kq = await docThanSuaDanhMuc(than, hienTai, { choPhepUpdatedAtNull: true, thieuDau: "Thiếu dấu phiên bản của vai trò — mở lại để sửa.",
        kiemTen: async (raw) => {
          const k = kiemTenLoaiDoiTac(raw, (await loaiVaiChiTiet(env.DB)).filter((x) => x.code !== code).map((x) => x.ten));
          return k.ok ? k : { ok: false, status: k.code === "loai_trung" ? 409 : 400, code: k.code, message: k.message };
        } });
      if (kq instanceof Response) return kq;
      if (!kq.doiTen && !kq.doiGhiChu) return json({ loai: hienTai } satisfies LoaiDoiTacResponse);
      const at = new Date().toISOString();
      const res = await chayLo(env.DB, [
        suaLoaiDoiTacStatement(env.DB, { code, ten: kq.tenMoi, ghiChu: kq.ghiChuMoi, at, staffId: staff.id, truocLuc: kq.updatedAt }),
        ...nhatKySuaDanhMuc(env.DB, { staffId: staff.id, at, code, tenCu: hienTai.ten, tenMoi: kq.tenMoi, doiTen: kq.doiTen, doiGhiChu: kq.doiGhiChu, actionTen: "prc_partner_type_renamed", actionGhiChu: "prc_partner_type_note" }),
      ]);
      if (res instanceof Response) return res;
      if (dongDaDong(res)) return error(409, "da_doi", "Vai trò này vừa được người khác sửa, mở lại để xem bản mới.");
      return json({ loai: (await docLoaiDoiTac(env.DB)).find((x) => x.code === code)! } satisfies LoaiDoiTacResponse);
    }),
    route("POST", "/api/pricing/loai-doi-tac/:code/tat", "office", async ({ env, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const loaiXoa = await chanGhiCauHinhDaXoa("loai_doi_tac", params.code); // ADR-0238 Phần 3 (ruling 1)
      if (loaiXoa) return loaiXoa;
      return doiTrangThaiLoai(env.DB, params.code!, false, staff.id);
    }),
    route("POST", "/api/pricing/loai-doi-tac/:code/bat", "office", async ({ env, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const loaiXoa = await chanGhiCauHinhDaXoa("loai_doi_tac", params.code); // ADR-0238 Phần 3 (ruling 1)
      if (loaiXoa) return loaiXoa;
      return doiTrangThaiLoai(env.DB, params.code!, true, staff.id);
    }),
    // ADR-0117 lần 2: MỨC TA dùng chung. Tạo / tắt / bật mức, thêm dòng cho mức, gắn loại↔mức theo ngày, kết thúc gắn: Kế toán, Quản trị, Toàn quyền (ô partner.commission.write);
    // xem: ô partner.commission.view. Tài khoản giữ quyền Đối tác (kể cả lai) không đọc, không ghi (`holdsPartner`). Mỗi lệnh ghi là MỘT lô: câu ghi → nhật ký. Đóng một dòng của
    // mức đi qua route đóng dòng chung `POST /api/pricing/hoa-hong/:id/dong`. Đường cố định («gan») trước đường có :code / :id; mã mức luôn `MT_` + 8 chữ hoa nên không trùng «gan».
    route("GET", "/api/pricing/muc-ta", "office", async ({ env, staff }) => {
      if (!can(staff, "partner.commission.view") || holdsPartner(staff)) return FORBIDDEN();
      const homNay = vnToday(new Date());
      const [muc, vaiHuong, tenVai, ganRieng, ganLoai, mucHomNay] = await Promise.all([docMucTa(env.DB, homNay), beneficiaryRoles(env.DB), tenLoaiVai(env.DB), partyTiersCurrent(env.DB, homNay), roleTiersOn(env.DB, homNay), rulesOn(env.DB, homNay)]);
      return json({ homNay, muc, loai: vaiHuong.map((code) => ({ code, ten: tenVai.get(code) ?? code })),
        ganRieng: ganRieng.map((g) => ({ id: g.id, partyId: g.party_id, ten: g.party_name, muc: g.tier_code, tenMuc: g.tier_name, tuNgay: g.valid_from_date, denNgay: g.valid_to_date })),
        nhacNguoiMuaMoi: thieuMucNguoiMuaMoi(ganLoai, mucHomNay) } satisfies MucTaListResponse);
    }),
    route("POST", "/api/pricing/muc-ta", "office", async ({ env, request, staff }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const kq = kiemTenMucTa((await readJson(request))?.ten);
      if (!kq.ok) return error(400, "invalid_input", kq.message);
      const code = maMucTa(crypto.getRandomValues(new Uint8Array(8)));
      const at = new Date().toISOString();
      const res = await chayLo(env.DB, [
        insertRateTierStatement(env.DB, { code, ten: kq.value.ten, khoa: kq.value.khoa }, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_rate_tier_added", at, targetType: "ledger", targetId: code, detail: kq.value.ten }),
      ]);
      if (res instanceof Response) return res;
      return kemLocation(json({ muc: (await docMucTa(env.DB, vnToday(new Date()))).find((m) => m.code === code)! } satisfies MucTaResponse, 201), "/hoa-hong");
    }),
    // Mã định danh 5.26 (đặc tả 2026-10-31 §3): đổi tên + sửa ghi chú cấp đại lý, cùng khuôn với loại đối tác. Cấp đang khoá vẫn sửa được. Trùng tên do UNIQUE `name_key` quyết ⇒ 409 muc_trung (loiBang).
    route("PATCH", "/api/pricing/muc-ta/:code", "office", async ({ env, params, request, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const code = params.code!;
      const capXoa = await chanGhiCauHinhDaXoa("cap", MUC_TA_RE.test(code) ? code : null); // ADR-0238 Phần 3 (ruling 1): cấp ở Thùng rác ⇒ 410
      if (capXoa) return capXoa;
      const hienTai = MUC_TA_RE.test(code) ? (await docMucTa(env.DB, vnToday(new Date()))).find((m) => m.code === code) : undefined;
      if (!hienTai) return MUC_KHONG_CO();
      let khoa = "";
      const kq = await docThanSuaDanhMuc(await readJson(request), hienTai, { choPhepUpdatedAtNull: false, thieuDau: "Thiếu dấu phiên bản của cấp — mở lại để sửa.",
        kiemTen: (raw) => { const k = kiemTenMucTa(raw); if (!k.ok) return { ok: false, status: 400, code: "invalid_input", message: k.message }; khoa = k.value.khoa; return { ok: true, value: k.value.ten }; } });
      if (kq instanceof Response) return kq;
      if (!kq.doiTen && !kq.doiGhiChu) return json({ muc: hienTai } satisfies MucTaResponse);
      if (!kq.doiTen) khoa = khoaTen(hienTai.ten); // chỉ sửa ghi chú: khoá tên theo đúng tên đang lưu, KHÔNG kiểm lại tên (tên cũ có thể ngắn hơn luật mới)
      const at = new Date().toISOString();
      const res = await chayLo(env.DB, [
        suaMucTaStatement(env.DB, { code, ten: kq.tenMoi, khoa, ghiChu: kq.ghiChuMoi, at, staffId: staff.id, truocLuc: kq.updatedAt as string }),
        ...nhatKySuaDanhMuc(env.DB, { staffId: staff.id, at, code, tenCu: hienTai.ten, tenMoi: kq.tenMoi, doiTen: kq.doiTen, doiGhiChu: kq.doiGhiChu, actionTen: "prc_rate_tier_renamed", actionGhiChu: "prc_rate_tier_note" }),
      ]);
      if (res instanceof Response) return res;
      if (dongDaDong(res)) return error(409, "da_doi", "Cấp độ đại lý này vừa được người khác sửa, mở lại để xem bản mới.");
      return json({ muc: (await docMucTa(env.DB, vnToday(new Date()))).find((m) => m.code === code)! } satisfies MucTaResponse);
    }),
    route("POST", "/api/pricing/muc-ta/gan", "office", async ({ env, request, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const kq = kiemThanGan(await readJson(request));
      if (!kq.ok) return error(400, "invalid_input", kq.message);
      const v = kq.value;
      const daXoa = (await chanGhiCauHinhDaXoa("loai_doi_tac", v.roleTypeCode)) ?? (await chanGhiCauHinhDaXoa("cap", v.tierCode)); // ADR-0238 Phần 3 (ruling 1)
      if (daXoa) return daXoa;
      const muc = await timMuc(env.DB, v.tierCode);
      if (!muc) return MUC_KHONG_CO();
      const tenVai = await tenLoaiVai(env.DB);
      const at = new Date().toISOString();
      const id = crypto.randomUUID();
      const res = await chayLo(env.DB, [
        insertRoleTierStatement(env.DB, id, v, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_role_tier_set", at,
          detail: `${tenVai.get(v.roleTypeCode) ?? v.roleTypeCode} → ${muc.name} · từ ${v.validFrom}${v.validTo === null ? "" : ` đến ${v.validTo}`}` }),
      ]);
      if (res instanceof Response) return res;
      const homNay = vnToday(new Date());
      const [gan, dongRieng] = await Promise.all([roleTierById(env.DB, id), roleRulesForTierLink(env.DB, v.roleTypeCode, v.validFrom, v.validTo)]);
      const than: GanLoaiMucResponse = { gan: dtoGan(gan!, tenVai, new Map([[muc.code, muc.name]]), homNay), dongRieng: dongRieng.map((r) => dtoMuc(r, tenVai, homNay)) };
      return kemLocation(json(than, 201), "/hoa-hong");
    }),
    route("POST", "/api/pricing/muc-ta/gan/:id/ket-thuc", "office", async ({ env, request, params, staff, hoiDaChup }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      const row = PARTY_RE.test(id) ? await roleTierById(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy lần áp dụng cấp độ đại lý này cho vai trò.");
      const chup = await ngayChupCua(hoiDaChup, qGanLoai(row));
      if (chup instanceof Response) return chup;
      const den = kiemNgung({ raw: await readJson(request), cu: dongCoNgay(row), ngayChup: chup.ngay, homNay: vnToday(new Date()) });
      if (!den.ok) return error(400, "invalid_input", den.message);
      const [tenVai, muc] = await Promise.all([tenLoaiVai(env.DB), rateTierByCode(env.DB, row.tier_code)]);
      const tenMuc = new Map([[row.tier_code, muc?.name ?? row.tier_code]]);
      const at = new Date().toISOString();
      const res = await chayLo(env.DB, [
        closeRoleTierStatement(env.DB, id, den.value, row.valid_to_date, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_role_tier_closed", at,
          detail: `${tenVai.get(row.role_type_code) ?? row.role_type_code} → ${tenMuc.get(row.tier_code)} · đến ${den.value}` }, "changes() > 0"),
      ]);
      if (res instanceof Response) return res;
      if (dongDaDong(res)) return error(409, "stale", "Lần áp dụng cấp độ đại lý này vừa được ngừng — tải lại.");
      return json({ gan: dtoGan((await roleTierById(env.DB, id))!, tenVai, tenMuc, vnToday(new Date())) });
    }),
    // «Đổi chính sách» của một loại (đặc tả A3): ngừng gắn cũ hết ngày liền trước `tuNgay` và gắn loại đó vào mức mới từ `tuNgay` trong MỘT lô (khuôn «Đổi mức»).
    route("POST", "/api/pricing/muc-ta/gan/:id/doi", "office", async ({ env, request, params, staff, hoiDaChup, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      const row = PARTY_RE.test(id) ? await roleTierById(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy lần áp dụng cấp độ đại lý này cho vai trò.");
      const than = kiemThanDoiChinhSach(await readJson(request));
      if (!than.ok) return error(400, "invalid_input", than.message);
      const daXoa = (await chanGhiCauHinhDaXoa("loai_doi_tac", row.role_type_code)) ?? (await chanGhiCauHinhDaXoa("cap", than.value.tierCode)); // ADR-0238 Phần 3 (ruling 1): gắn mới chép vai trò của gắn cũ
      if (daXoa) return daXoa;
      const chup = await ngayChupCua(hoiDaChup, qGanLoai(row));
      if (chup instanceof Response) return chup;
      const homNay = vnToday(new Date());
      const doi = kiemDoi({ cu: dongCoNgay(row), tuNgay: than.value.tuNgay, homNay, ngayChup: chup.ngay });
      if (!doi.ok) return error(400, "invalid_input", doi.error);
      if (than.value.tierCode === row.tier_code) return error(400, "invalid_input", "Cấp mới giống hệt cấp đang áp dụng.");
      const [tenVai, mucCu, mucMoi] = await Promise.all([tenLoaiVai(env.DB), rateTierByCode(env.DB, row.tier_code), timMuc(env.DB, than.value.tierCode)]);
      if (!mucMoi) return MUC_KHONG_CO();
      const tenLoai = tenVai.get(row.role_type_code) ?? row.role_type_code;
      const at = new Date().toISOString();
      const moiId = crypto.randomUUID();
      const res = await chayLo(env.DB, [
        ...cauDoiChinhSach(env.DB, id, moiId, doi.denNgayCu, row.role_type_code, mucMoi.code, doi.tuNgay, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_role_tier_closed", at, detail: `${tenLoai} → ${mucCu?.name ?? row.tier_code} · đến ${doi.denNgayCu}` }, "changes() > 0"),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_role_tier_set", at, detail: `${tenLoai} → ${mucMoi.name} · từ ${doi.tuNgay}` }, "changes() > 0"),
      ]);
      if (res instanceof Response) return res;
      // Lưới dự phòng (giữ): câu chèn VALUES + CASE làm cả lô lỗi NOT NULL (→ 409 ở loiBang) khi gắn cũ không đóng được nên thường không tới đây.
      if (dongDaDong(res)) return error(409, "stale", "Lần áp dụng cấp độ đại lý này vừa được người khác ngừng hoặc đổi. Tải lại trang.");
      const [moi, dongRieng] = await Promise.all([roleTierById(env.DB, moiId), roleRulesForTierLink(env.DB, row.role_type_code, doi.tuNgay, null)]);
      return json({ gan: dtoGan(moi!, tenVai, new Map([[mucMoi.code, mucMoi.name]]), homNay), dongRieng: dongRieng.map((r) => dtoMuc(r, tenVai, homNay)) } satisfies GanLoaiMucResponse);
    }),
    // ADR-0148 Đ1 — «Sửa» một lần áp dụng chính sách cho loại: thân { muc, tuNgay, denNgay?, lyDo } (chính sách và hai ngày đổi được; loại giữ). Cùng luật, cùng khuôn lô với Sửa dòng mức.
    // «Đã chụp» của gắn (Q1) = có bản chụp trỏ dòng của chính sách đó, ngày chụp trong khoảng gắn — thừa chứ không thiếu.
    route("GET", "/api/pricing/muc-ta/gan/:id/sua", "office", async ({ env, params, staff, hoiDaChup }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      const row = PARTY_RE.test(id) ? await roleTierById(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy lần áp dụng cấp độ đại lý này cho vai trò.");
      const chup = await ngayChupCua(hoiDaChup, qGanLoai(row));
      return chup instanceof Response ? chup : xemTruoc(row, chup.ngay);
    }),
    route("POST", "/api/pricing/muc-ta/gan/:id/sua", "office", async ({ env, request, params, staff, hoiDaChup, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      const row = PARTY_RE.test(id) ? await roleTierById(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy lần áp dụng cấp độ đại lý này cho vai trò.");
      const body = await readJson(request);
      const than = kiemThanSuaGan(body);
      if (!than.ok) return error(400, "invalid_input", than.message);
      const daXoa = (await chanGhiCauHinhDaXoa("loai_doi_tac", row.role_type_code)) ?? (await chanGhiCauHinhDaXoa("cap", than.value.tierCode)); // ADR-0238 Phần 3 (ruling 1)
      if (daXoa) return daXoa;
      const mucMoi = await timMuc(env.DB, than.value.tierCode);
      if (!mucMoi) return MUC_KHONG_CO();
      const chup = await ngayChupCua(hoiDaChup, qGanLoai(row));
      if (chup instanceof Response) return chup;
      const homNay = vnToday(new Date());
      const k = kiemSua({ cu: dongCoNgay(row), moi: { validFrom: than.value.validFrom, validTo: than.value.validTo }, ngayChup: chup.ngay, homNay, lyDo: lyDoCua(body), giongSo: than.value.tierCode === row.tier_code });
      if (!k.ok) return error(400, "invalid_input", k.error);
      const [tenVai, mucCu] = await Promise.all([tenLoaiVai(env.DB), rateTierByCode(env.DB, row.tier_code)]);
      const tenLoai = tenVai.get(row.role_type_code) ?? row.role_type_code;
      const at = new Date().toISOString();
      const moiId = crypto.randomUUID();
      const res = await chayLo(env.DB, [
        ...cauSuaGanLoai(env.DB, id, row.valid_to_date, xuLyCu(k), moiId, row.role_type_code, than.value, k.lyDo, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: k.duong === "HUY_THAY" ? "prc_role_tier_voided" : "prc_role_tier_closed", at,
          detail: `${tenLoai} → ${mucCu?.name ?? row.tier_code} · ${k.duong === "HUY_THAY" ? "huỷ, thay bằng dòng sửa" : `đến ${k.denNgayCu}`}` }, "changes() > 0"),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_role_tier_set", at,
          detail: `${tenLoai} → ${mucMoi.name} · từ ${than.value.validFrom}${than.value.validTo === null ? "" : ` đến ${than.value.validTo}`} · sửa` }, "changes() > 0"),
      ]);
      if (res instanceof Response) return res;
      if (dongDaDong(res)) return error(409, "stale", "Lần áp dụng cấp độ đại lý này vừa được người khác sửa hoặc ngừng. Tải lại trang.");
      const tenMuc = new Map([[row.tier_code, mucCu?.name ?? row.tier_code], [mucMoi.code, mucMoi.name]]);
      const [cu, moi, dongRieng] = await Promise.all([roleTierById(env.DB, id), roleTierById(env.DB, moiId), roleRulesForTierLink(env.DB, row.role_type_code, than.value.validFrom, than.value.validTo)]);
      return json({ duong: k.duong, cu: dtoGan(cu!, tenVai, tenMuc, homNay), moi: dtoGan(moi!, tenVai, tenMuc, homNay), dongRieng: dongRieng.map((r) => dtoMuc(r, tenVai, homNay)) } satisfies SuaGanLoaiResponse);
    }),
    route("POST", "/api/pricing/muc-ta/:code/tat", "office", async ({ env, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const capXoa = await chanGhiCauHinhDaXoa("cap", MUC_TA_RE.test(params.code ?? "") ? params.code : null); // ADR-0238 Phần 3 (ruling 1)
      if (capXoa) return capXoa;
      return doiTrangThaiMuc(env.DB, params.code!, false, staff.id);
    }),
    route("POST", "/api/pricing/muc-ta/:code/bat", "office", async ({ env, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const capXoa = await chanGhiCauHinhDaXoa("cap", MUC_TA_RE.test(params.code ?? "") ? params.code : null); // ADR-0238 Phần 3 (ruling 1)
      if (capXoa) return capXoa;
      return doiTrangThaiMuc(env.DB, params.code!, true, staff.id);
    }),
    // Thêm MỘT DÒNG cho mức (đích = mức). Mức đã tắt ⇒ trigger chặn (409 muc_tat). Đóng dòng: route đóng dòng chung.
    route("POST", "/api/pricing/muc-ta/:code/dong", "office", async ({ env, request, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const muc = await timMuc(env.DB, params.code!);
      if (!muc) return MUC_KHONG_CO();
      const capXoa = await chanGhiCauHinhDaXoa("cap", muc.code); // ADR-0238 Phần 3 (ruling 1): cấp ở Thùng rác ⇒ 410
      if (capXoa) return capXoa;
      const kq = kiemThanDongMucTa(await readJson(request), muc.code);
      if (!kq.ok) return error(400, "invalid_input", kq.message);
      const v = kq.value;
      const dvXoa = await chanGhiCauHinhDaXoa("dich_vu", v.scope === "SERVICE" ? v.catalogCode : null); // ADR-0238 Phần 3 (ruling 1): dịch vụ ở Thùng rác ⇒ 410
      if (dvXoa) return dvXoa;
      if (v.scope === "SERVICE" && !(await danhMucConSong(env.DB, [v.catalogCode!])).has(v.catalogCode!)) return error(400, "invalid_input", "Không có dịch vụ này trong danh mục.");
      const chanSo = await kiemSoMucMoi(env.DB, v, { scope: v.scope, catalogCode: v.catalogCode });
      if (chanSo) return chanSo;
      const at = new Date().toISOString();
      const id = crypto.randomUUID();
      const res = await chayLo(env.DB, [
        insertRuleStatement(env.DB, id, v, at, staff.id),
        ...(v.theoLoai ? [insertRulePaxStatement(env.DB, id, v.theoLoai, at, staff.id)] : []),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_commission_rule_added", at, detail: moTaMuc({ doiTuong: `chính sách ${muc.name}`, ...v }) }),
      ]);
      if (res instanceof Response) return res;
      return kemLocation(json({ dong: dtoMuc((await ruleById(env.DB, id))!, await tenLoaiVai(env.DB), vnToday(new Date())) }, 201), "/hoa-hong");
    }),
    // Màn «Cấp độ đại lý» (đặc tả 2026-11-04-man-cap-dai-ly): danh sách gom tên đối tác với cấp của họ. Cổng hẹp hơn cột: ô GHI `partner.commission.write` và không giữ quyền Đối tác; Bán hàng có ô xem nhưng không đọc được danh sách này.
    route("GET", "/api/pricing/cap-dai-ly", "office", async ({ env, staff }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      return json(await capDaiLyMoiHoSo(env.DB));
    }),
    // ADR-0155 Đ2.5: cấp hiện hành của mọi hồ sơ được hưởng — một route chỉ đọc cho cột «Cấp độ đại lý» ở Quản lý tài khoản. Cùng cổng với route hồ sơ phía dưới: `partner.commission.view`
    // và KHÔNG giữ quyền Đối tác (tài khoản lai cũng bị chặn). Không nhận danh sách mã; trả mọi hồ sơ đang mang vai trò được hưởng, đường dẫn cố định đứng trước các đường có `:id`.
    route("GET", "/api/pricing/cap-hien-hanh", "office", async ({ env, staff }) => {
      if (!can(staff, "partner.commission.view") || holdsPartner(staff)) return FORBIDDEN();
      return json(await capHienHanhMoiHoSo(env.DB));
    }),
    // ADR-0213 (mốc B1 Task 14): cấp đại lý của MỘT tổ chức, cho người quản lý có hiệu lực của tổ chức đó xem ở màn tổ chức. Chỉ đọc, cổng `staff`; đường dẫn có `:id` nên đứng SAU hai đường cố định
    // cùng tiền tố. Hỏi `ctx.laQuanLyCuaBen` (cùng định nghĩa Đ5 với đơn và Trả sau); người khác (văn phòng, thành viên, người lạ) ⇒ 403. Không đổi gì ở máy chủ, không quyền mới.
    route("GET", "/api/pricing/cap-cua-to-chuc/:id", "staff", async ({ env, params, staff, laQuanLyCuaBen }) => {
      const id = params.id!;
      if (!PARTY_RE.test(id)) return error(400, "invalid_input", "Mã hồ sơ không hợp lệ.");
      if (!can(staff, "order.create") || !holdsPartner(staff) || !(await laQuanLyCuaBen(id))) return error(403, "forbidden", "Chỉ người quản lý của tổ chức xem được cấp độ đại lý của tổ chức.");
      const { homNay, hoSo } = await capHienHanhMoiHoSo(env.DB);
      return json({ homNay, cap: hoSo.find((x) => x.partyId === id) ?? null } satisfies CapCuaToChucResponse);
    }),
    // ADR-0209 Đ2, Đ5: «Cấp cho đối tác tự đăng ký». Xem: ô sẵn có `partner.commission.view` (Bán hàng, Kế toán, Quản trị, Toàn quyền; Quản lý bán hàng nhờ mã Bán hàng đi kèm), không giữ quyền Đối tác.
    route("GET", "/api/pricing/cap-mac-dinh", "office", async ({ env, staff }) => {
      if (!can(staff, "partner.commission.view") || holdsPartner(staff)) return FORBIDDEN();
      return json(await docCapMacDinh(env.DB, new Date().toISOString()));
    }),
    // ADR-0209 Đ4 (Task 12, I-1): «cấp sẽ áp» cho người xác minh — vai `loai` (loại người đăng ký xin), hồ sơ đích `hoSo` (vắng = hồ sơ mới). Cùng cổng với route xem ở trên; chỉ đọc.
    route("GET", "/api/pricing/cap-mac-dinh/se-ap", "office", async ({ env, staff, url }) => {
      if (!can(staff, "partner.commission.view") || holdsPartner(staff)) return FORBIDDEN();
      const loai = url.searchParams.get("loai") ?? "";
      const hoSo = url.searchParams.get("hoSo");
      if (!MA_RE.test(loai) || (hoSo !== null && !PARTY_RE.test(hoSo))) return error(400, "invalid_input", "Yêu cầu không hợp lệ.");
      const at = new Date().toISOString();
      return json(ketQuaCapChoNguoiXem(await capSeApChoDuyet(env.DB, { roleCode: loai, partyId: hoSo, at, ngay: vnToday(new Date(at)) }), true));
    }),
    // Đặt: ô MỚI `partner.signup_tier.write` (Quản lý bán hàng, Quản trị, Toàn quyền — Kế toán KHÔNG). Chỉ chọn trong cấp đang bật; không tạo cấp, không sửa mức, không đổi cấp riêng đã có.
    // MỘT lô: câu chèn có khoá lạc quan (dòng hiệu lực đã thấy) → nhật ký `changes() > 0` mang loại, cấp cũ, cấp mới. Chỉ áp cho phiếu duyệt về sau (lô duyệt đọc dòng hiệu lực lúc duyệt).
    route("POST", "/api/pricing/cap-mac-dinh", "office", async ({ env, request, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.signup_tier.write") || holdsPartner(staff)) return CAM_CAP_MAC_DINH();
      const k = kiemThanCapMacDinh(await readJson(request));
      if (!k.ok) return error(400, "invalid_input", k.message);
      const daXoa = (await chanGhiCauHinhDaXoa("loai_doi_tac", k.loai)) ?? (await chanGhiCauHinhDaXoa("cap", k.muc)); // ADR-0238 Phần 3 (ruling 1)
      if (daXoa) return daXoa;
      const at = new Date().toISOString();
      const [huong, tenVai, hienTai] = await Promise.all([beneficiaryRolesAll(env.DB), tenLoaiVai(env.DB), csDangKyCuaLoai(env.DB, k.loai, at)]);
      if (!huong.some((h) => h.role_type_code === k.loai && h.active === 1)) return error(400, "invalid_input", "Vai trò này không nằm trong danh sách được hưởng hoa hồng hoặc đã tắt.");
      if ((hienTai?.id ?? null) !== k.dangHieuLuc) return CS_DA_DOI();
      const moi = k.muc === null ? null : await timMuc(env.DB, k.muc);
      if (k.muc !== null && !moi) return MUC_KHONG_CO();
      if (moi && moi.active !== 1) return error(409, "muc_tat", "Cấp độ đại lý này đang khoá — mở lại cấp trước khi chọn.");
      const tenLoai = tenVai.get(k.loai) ?? k.loai;
      const cu = hienTai?.tier_code ? (hienTai.tier_name ?? hienTai.tier_code) : THEO_CAP_VAI;
      const res = await chayLo(env.DB, [
        cauThemCsDangKy(env.DB, { id: crypto.randomUUID(), loai: k.loai, tierCode: moi?.code ?? null, at, by: staff.id, dangHieuLuc: k.dangHieuLuc }),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_signup_tier_set", at, targetType: "ledger", targetId: k.loai, detail: `${tenLoai} (${k.loai}) · ${cu} → ${moi?.name ?? THEO_CAP_VAI}` }, "changes() > 0"),
      ]);
      if (res instanceof Response) return res;
      if (dongDaDong(res)) return CS_DA_DOI();
      return json(await docCapMacDinh(env.DB, new Date().toISOString()));
    }),
    // Góp ý YC-0020: khối «Hoa hồng hiện hành» trên hồ sơ đại lý — loại hồ sơ đang mang, mức TA mỗi loại gắn hôm nay, có dòng riêng đè lên không, có xung đột mức không. Chỉ đọc, cùng quyền «Thử tra».
    route("GET", "/api/pricing/ho-so/:id/hoa-hong", "office", async ({ env, params, staff }) => {
      if (!can(staff, "partner.commission.view") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      if (!PARTY_RE.test(id)) return error(400, "invalid_input", "Mã hồ sơ không hợp lệ.");
      // ADR-0238 Phần 2 (Task 6): mở thẳng hồ sơ ở Thùng rác (cả tập) ⇒ 410 với ghế xem được khối này (sau ô xem); Toàn quyền mở thẳng được (ruling 8a).
      if (!can(staff, "data.restore") && (await hoSoTrongThungRac(env.DB, id))) return error(HTTP_DA_XOA, MA_DA_XOA, CAU_DA_XOA);
      return json(await hoaHongHoSo(env.DB, id));
    }),
    // ADR-0138: gắn mức TA RIÊNG cho một hồ sơ đối tác (Kế toán, Quản trị, Toàn quyền — `partner.commission.write`; giữ quyền Đối tác thì không). CSDL chặn: hồ sơ không mang
    // loại được hưởng, mức tắt, chồng ngày. Một lô: câu ghi → nhật ký (chỉ tên mức + ngày). Trả lại khối «Hoa hồng hiện hành» của hồ sơ.
    route("POST", "/api/pricing/ho-so/:id/muc-rieng", "office", async ({ env, request, params, staff, chanGhiHoSoDaXoa, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const partyId = params.id!;
      if (!PARTY_RE.test(partyId)) return error(400, "invalid_input", "Mã hồ sơ không hợp lệ.");
      const daXoa = await chanGhiHoSoDaXoa(partyId);
      if (daXoa) return daXoa;
      const kq = kiemThanGanRieng(await readJson(request));
      if (!kq.ok) return error(400, "invalid_input", kq.message);
      const v = kq.value;
      const capXoa = await chanGhiCauHinhDaXoa("cap", v.tierCode); // ADR-0238 Phần 3 (ruling 1)
      if (capXoa) return capXoa;
      const muc = await timMuc(env.DB, v.tierCode);
      if (!muc) return MUC_KHONG_CO();
      const at = new Date().toISOString();
      const res = await chayLo(env.DB, [
        insertPartyTierStatement(env.DB, crypto.randomUUID(), { partyId, ...v }, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_party_tier_set", at, detail: `mức riêng ${muc.name} · từ ${v.validFrom}${v.validTo === null ? "" : ` đến ${v.validTo}`}` }),
      ]);
      if (res instanceof Response) return res;
      return kemLocation(json(await hoaHongHoSo(env.DB, partyId), 201), `/parties?id=${partyId}`);
    }),
    route("POST", "/api/pricing/muc-rieng/:id/ket-thuc", "office", async ({ env, request, params, staff, hoiDaChup }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      const row = PARTY_RE.test(id) ? await partyTierById(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy cấp riêng này.");
      const chup = await ngayChupCua(hoiDaChup, qGanRieng(row));
      if (chup instanceof Response) return chup;
      const den = kiemNgung({ raw: await readJson(request), cu: dongCoNgay(row), ngayChup: chup.ngay, homNay: vnToday(new Date()) });
      if (!den.ok) return error(400, "invalid_input", den.message);
      const muc = await rateTierByCode(env.DB, row.tier_code);
      const at = new Date().toISOString();
      const res = await chayLo(env.DB, [
        closePartyTierStatement(env.DB, id, den.value, row.valid_to_date, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_party_tier_closed", at, detail: `mức riêng ${muc?.name ?? row.tier_code} · đến ${den.value}` }, "changes() > 0"),
      ]);
      if (res instanceof Response) return res;
      if (dongDaDong(res)) return error(409, "stale", "Cấp riêng này vừa được ngừng — tải lại.");
      return json(await hoaHongHoSo(env.DB, row.party_id));
    }),
    // ADR-0151 «Đổi cấp riêng»: ngừng cấp riêng cũ hết ngày liền trước `tuNgay` và mở cấp mới cho cùng hồ sơ từ `tuNgay` (không thời hạn) trong MỘT lô (khuôn route Đổi của
    // loại, `/muc-ta/gan/:id/doi`). Thân { muc, tuNgay }; hồ sơ lấy từ dòng cũ. Trả lại khối «Hoa hồng hiện hành» của hồ sơ (khuôn ba lệnh anh em đặt, ngừng, sửa).
    route("POST", "/api/pricing/muc-rieng/:id/doi", "office", async ({ env, request, params, staff, hoiDaChup, chanGhiHoSoDaXoa, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      const row = PARTY_RE.test(id) ? await partyTierById(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy cấp riêng này.");
      const daXoa = await chanGhiHoSoDaXoa(row.party_id);
      if (daXoa) return daXoa;
      const than = kiemThanDoiChinhSach(await readJson(request));
      if (!than.ok) return error(400, "invalid_input", than.message);
      const capXoa = await chanGhiCauHinhDaXoa("cap", than.value.tierCode); // ADR-0238 Phần 3 (ruling 1)
      if (capXoa) return capXoa;
      const chup = await ngayChupCua(hoiDaChup, qGanRieng(row));
      if (chup instanceof Response) return chup;
      const homNay = vnToday(new Date());
      const cu = dongCoNgay(row);
      const xet = xetTruocDoiCapRieng(cu, than.value.tuNgay, homNay);
      if (xet !== null) return error(400, "invalid_input", xet);
      const doi = kiemDoi({ cu, tuNgay: than.value.tuNgay, homNay, ngayChup: chup.ngay });
      if (!doi.ok) return error(400, "invalid_input", doi.error);
      if (than.value.tierCode === row.tier_code) return error(400, "invalid_input", "Cấp mới giống hệt cấp đang áp dụng.");
      const [mucCu, mucMoi] = await Promise.all([rateTierByCode(env.DB, row.tier_code), timMuc(env.DB, than.value.tierCode)]);
      if (!mucMoi) return MUC_KHONG_CO();
      const at = new Date().toISOString();
      const res = await chayLo(env.DB, [
        ...cauDoiCapRieng(env.DB, id, crypto.randomUUID(), doi.denNgayCu, row.party_id, mucMoi.code, doi.tuNgay, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_party_tier_closed", at, detail: `mức riêng ${mucCu?.name ?? row.tier_code} · đến ${doi.denNgayCu}` }, "changes() > 0"),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_party_tier_set", at, detail: `mức riêng ${mucMoi.name} · từ ${doi.tuNgay}` }, "changes() > 0"),
      ]);
      if (res instanceof Response) return res;
      // Lưới dự phòng (giữ): câu chèn VALUES + CASE làm cả lô lỗi NOT NULL (→ 409 stale ở loiBang) khi dòng cũ không đóng được nên thường không tới đây.
      if (dongDaDong(res)) return error(409, "stale", "Cấp riêng này vừa được người khác sửa hoặc ngừng. Tải lại trang.");
      return json(await hoaHongHoSo(env.DB, row.party_id));
    }),
    // ADR-0148 Đ1 — «Sửa» chính sách riêng của một đối tác: thân { muc, tuNgay, denNgay?, lyDo }; hồ sơ giữ. Cùng luật với Sửa dòng mức; «đã chụp» thêm điều kiện người hưởng = hồ sơ.
    // Trả lại khối «Hoa hồng hiện hành» của hồ sơ (khuôn route gắn / kết thúc mức riêng).
    route("GET", "/api/pricing/muc-rieng/:id/sua", "office", async ({ env, params, staff, hoiDaChup }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      const row = PARTY_RE.test(id) ? await partyTierById(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy cấp riêng này.");
      const chup = await ngayChupCua(hoiDaChup, qGanRieng(row));
      return chup instanceof Response ? chup : xemTruoc(row, chup.ngay);
    }),
    route("POST", "/api/pricing/muc-rieng/:id/sua", "office", async ({ env, request, params, staff, hoiDaChup, chanGhiHoSoDaXoa, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "partner.commission.write") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      const row = PARTY_RE.test(id) ? await partyTierById(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy cấp riêng này.");
      const daXoa = await chanGhiHoSoDaXoa(row.party_id);
      if (daXoa) return daXoa;
      const body = await readJson(request);
      const than = kiemThanSuaGan(body);
      if (!than.ok) return error(400, "invalid_input", than.message);
      const capXoa = await chanGhiCauHinhDaXoa("cap", than.value.tierCode); // ADR-0238 Phần 3 (ruling 1)
      if (capXoa) return capXoa;
      const mucMoi = await timMuc(env.DB, than.value.tierCode);
      if (!mucMoi) return MUC_KHONG_CO();
      const chup = await ngayChupCua(hoiDaChup, qGanRieng(row));
      if (chup instanceof Response) return chup;
      const k = kiemSua({ cu: dongCoNgay(row), moi: { validFrom: than.value.validFrom, validTo: than.value.validTo }, ngayChup: chup.ngay, homNay: vnToday(new Date()), lyDo: lyDoCua(body),
        giongSo: than.value.tierCode === row.tier_code });
      if (!k.ok) return error(400, "invalid_input", k.error);
      const mucCu = await rateTierByCode(env.DB, row.tier_code);
      const at = new Date().toISOString();
      const res = await chayLo(env.DB, [
        ...cauSuaGanRieng(env.DB, id, row.valid_to_date, xuLyCu(k), crypto.randomUUID(), row.party_id, than.value, k.lyDo, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: k.duong === "HUY_THAY" ? "prc_party_tier_voided" : "prc_party_tier_closed", at,
          detail: `mức riêng ${mucCu?.name ?? row.tier_code} · ${k.duong === "HUY_THAY" ? "huỷ, thay bằng dòng sửa" : `đến ${k.denNgayCu}`}` }, "changes() > 0"),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_party_tier_set", at,
          detail: `mức riêng ${mucMoi.name} · từ ${than.value.validFrom}${than.value.validTo === null ? "" : ` đến ${than.value.validTo}`} · sửa` }, "changes() > 0"),
      ]);
      if (res instanceof Response) return res;
      if (dongDaDong(res)) return error(409, "stale", "Cấp riêng này vừa được người khác sửa hoặc ngừng. Tải lại trang.");
      return json(await hoaHongHoSo(env.DB, row.party_id));
    }),
    // "Thử tra" cho văn phòng: một đối tác + một dịch vụ + một ngày ⇒ mức nào thắng (cùng hàm `chonMuc` với lúc Xác nhận đơn, cùng `gan` của `docBangChoChup`). Chỉ đọc.
    route("GET", "/api/pricing/thu-tra", "office", async ({ env, url, staff }) => {
      if (!can(staff, "partner.commission.view") || holdsPartner(staff)) return FORBIDDEN();
      const doiTac = url.searchParams.get("doiTac") ?? "";
      const loai = url.searchParams.get("loai") ?? "";
      const dichVu = url.searchParams.get("dichVu") ?? "";
      const ngay = url.searchParams.get("ngay") || vnToday(new Date());
      // Đúng MỘT trong hai: doiTac (hồ sơ) hoặc loai (mã loại đối tác).
      if ((doiTac === "") === (loai === "") || (doiTac !== "" && !PARTY_RE.test(doiTac)) || (loai !== "" && !MA_RE.test(loai)) || !MA_RE.test(dichVu) || !laNgay(ngay)) {
        return error(400, "invalid_input", "Chọn một đối tác hoặc một vai người dùng, dịch vụ và ngày hợp lệ.");
      }
      let theoLoai: { code: string; ten: string } | undefined;
      if (loai !== "") {
        const l = (await docLoaiDoiTac(env.DB)).find((x) => x.code === loai);
        if (!l || !l.dangBat) return error(400, "invalid_input", "Vai trò này không có trong danh sách được hưởng hoa hồng hoặc đã tắt.");
        theoLoai = { code: l.code, ten: l.ten };
      }
      // ADR-0238 Phần 3 (ruling 23 (2)): mã dịch vụ đầu vào ở Thùng rác ⇒ 410 TRƯỚC khi chọn cho ghế văn phòng; Toàn quyền xem đủ (ruling 2). Nhánh `loai` giữ nguyên (vai trò đã xoá
      // luôn đã tắt ⇒ 400 ở trên).
      const vaoXoa = await xetMoThangDaXoa(staff, () => dichVuTrongThungRac(env.DB, dichVu));
      if ("chan" in vaoXoa) return vaoXoa.chan;
      const [bang, tenVai] = await Promise.all([docBangChoChup(env.DB, { bookerPartyId: theoLoai ? null : doiTac, catalogCodes: [dichVu], ngay }), tenLoaiVai(env.DB)]);
      // Tra theo loại: người hưởng dựng sẵn, chuỗi rỗng không khớp hồ sơ nào ⇒ bậc 1–3 và 10–12 không bao giờ khớp; ganRieng bỏ trống. Cùng MỘT chonMuc.
      const nh: NguoiHuong = theoLoai ? { loai: "HUONG", partyId: "", vai: [theoLoai.code] } : bang.nguoiHuong;
      const nguoiHuong = theoLoai ? { loai: "HUONG" as const, vai: [theoLoai.code] } : { loai: nh.loai, vai: nh.loai === "HUONG" ? nh.vai.map((c) => tenVai.get(c) ?? c) : [] };
      const them = theoLoai ? { theoLoai } : {};
      const ganRieng = theoLoai ? [] : bang.ganRieng;
      const chon = { nguoiHuong: nh, ngay, catalogCode: dichVu, groupCode: bang.nhom.get(dichVu) ?? null, dong: bang.muc, gan: bang.gan, ganRieng };
      const kq = chonMuc(chon);
      // Ruling 23 (1), (3): chọn trên ĐỦ ứng viên (không bỏ dòng nào, không tính mức thay thế); kết quả được chọn QUA cấu hình ở Thùng rác — dòng thắng, dịch vụ / vai trò / cấp dòng
      // thắng trỏ tới, cấp của gắn vai trò↔cấp hay cấp riêng dùng để chọn ở ngày đó — ⇒ 410 cho ghế văn phòng, kể cả «thiếu mức»; Toàn quyền xem đủ. DTO không đổi.
      const chamXoa = await xetMoThangDaXoa(staff, () => thuTraChamCauHinhDaXoa(env.DB, { kq, chon }));
      if ("chan" in chamXoa) return chamXoa.chan;
      if (kq.trangThai === "NONE") return json({ ngay, nguoiHuong, ...them, ketQua: { trangThai: "NONE" } } satisfies ThuTraResponse);
      if (kq.trangThai === "MISSING") return json({ ngay, nguoiHuong, ...them, ketQua: { trangThai: "MISSING", lyDo: NHAN_LY_DO_THIEU[kq.lyDo] } } satisfies ThuTraResponse);
      const dong = await ruleById(env.DB, kq.dong.id);
      if (!dong) return error(409, "stale", "Bảng mức vừa đổi — thử lại.");
      return json({ ngay, nguoiHuong, ...them, ketQua: { trangThai: "SET", bac: kq.bac, muc: dtoMuc(dong, tenVai, ngay) } } satisfies ThuTraResponse);
    }),
    route("GET", "/api/pricing/cung-ung", "office", async ({ env, staff }) => {
      if (!can(staff, "supply.terms.view") || holdsPartner(staff)) return FORBIDDEN();
      const [tatCa, ncc, cty, dvXoa] = await Promise.all([allTerms(env.DB), suppliers(env.DB), ownerCompany(env.DB), maDichVuDaXoa(env.DB)]);
      // ADR-0238 Phần 3 (ruling 16, Task 4): bỏ điều khoản của dịch vụ ở Thùng rác (đều đã hết — điều kiện Xoá); dòng giữ nguyên, `terms_on` (chụp, tính tiền) không lọc (ruling 4).
      const dong = tatCa.filter((r) => r.catalog_code === null || !dvXoa.has(r.catalog_code));
      const homNay = vnToday(new Date());
      return json({
        homNay, dong: dong.map((r) => dtoDk(r, cty?.partyId ?? null, homNay)), nhaCungCap: ncc.map((r) => ({ partyId: r.id, ten: r.display_name })),
        congTyChu: cty ? { partyId: cty.partyId, ten: cty.displayName } : null,
      } satisfies SupplyTermListResponse);
    }),
    route("POST", "/api/pricing/cung-ung", "office", async ({ env, request, staff, chanGhiHoSoDaXoa, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "supply.terms.write") || holdsPartner(staff)) return FORBIDDEN();
      const kq = kiemThanDieuKhoan(await readJson(request));
      if (!kq.ok) return error(400, "invalid_input", kq.message);
      const v = kq.value;
      // Người bán (cũng là nhà cung cấp khi khác công ty chủ) — công ty chủ không bao giờ ở Thùng rác.
      const daXoa = await chanGhiHoSoDaXoa(v.sellerPartyId);
      if (daXoa) return daXoa;
      const cty = await ownerCompany(env.DB);
      if (!cty) return error(503, "owner_company_missing", "Chưa có hồ sơ công ty chủ — báo người phụ trách hệ thống.");
      const supplierPartyId = v.sellerPartyId === cty.partyId ? null : v.sellerPartyId;
      // Trigger chỉ kiểm "có nhà cung cấp ⇔ người bán không phải công ty", còn "có nhà cung cấp ⇔ có tỷ lệ" là ràng buộc CHECK của bảng (lỗi không có mã) ⇒ kiểm trước ở đây.
      if ((supplierPartyId === null) !== (v.costRateBp === null)) return error(400, "invalid_input", CAU_TY_LE_MUA_LAI);
      const dvXoa = await chanGhiCauHinhDaXoa("dich_vu", v.scope === "SERVICE" ? v.catalogCode : null); // ADR-0238 Phần 3 (ruling 1): dịch vụ ở Thùng rác ⇒ 410
      if (dvXoa) return dvXoa;
      if (v.scope === "SERVICE" && !(await danhMucConSong(env.DB, [v.catalogCode!])).has(v.catalogCode!)) return error(400, "invalid_input", "Không có dịch vụ này trong danh mục.");
      const at = new Date().toISOString();
      const id = crypto.randomUUID();
      const phamVi = v.scope === "ALL" ? "mọi dịch vụ" : v.scope === "GROUP" ? `nhóm ${v.groupCode}` : `dịch vụ ${v.catalogCode}`;
      const res = await chayLo(env.DB, [
        insertTermStatement(env.DB, id, { ...v, supplierPartyId }, at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "prc_supply_term_added", at, detail: `${phamVi} · nhà cung cấp ${supplierPartyId === null ? "Tour Đảo" : supplierPartyId}` }),
      ]);
      if (res instanceof Response) return res;
      return kemLocation(json({ dong: dtoDk((await termById(env.DB, id))!, cty.partyId, vnToday(new Date())) }, 201), "/nguoi-ban");
    }),
    route("POST", "/api/pricing/cung-ung/:id/dong", "office", async ({ env, request, params, staff }) => {
      if (!can(staff, "supply.terms.write") || holdsPartner(staff)) return FORBIDDEN();
      const id = params.id!;
      // Mã dòng gieo sẵn (`prc-st-goc-all`) không phải UUID ⇒ chỉ kiểm dạng chữ-số-gạch, rồi tra.
      const row = PARTY_RE.test(id) ? await termById(env.DB, id) : null;
      if (!row) return error(404, "not_found", "Không tìm thấy điều khoản.");
      const cty = await ownerCompany(env.DB);
      // Việc 15 (đặc tả 2026-11-23-viec-15-nha-cung-cap.md B1): dòng «Mọi dịch vụ» không ngừng trơn được. Xét TRƯỚC thân yêu cầu: không ngày nào làm nó ngừng được.
      const cach = cachNgungDieuKhoan({ scope: row.scope, sellerPartyId: row.seller_party_id, validTo: row.valid_to_date }, cty?.partyId ?? null);
      if (row.scope === "ALL" && row.valid_to_date === null && cach === "KHONG_NGUNG") {
        return cty ? error(409, "moi_dich_vu_bat_buoc", CAU_KHONG_NGUNG_MOI_DICH_VU) : error(503, "owner_company_missing", "Chưa có hồ sơ công ty chủ — báo người phụ trách hệ thống.");
      }
      const den = kiemNgayDong(await readJson(request), row.valid_from_date);
      if (!den.ok) return error(400, "invalid_input", den.message);
      const at = new Date().toISOString();
      const phamVi = row.scope === "ALL" ? "mọi dịch vụ" : row.scope === "GROUP" ? `nhóm ${row.group_code}` : `dịch vụ ${row.catalog_code}`;
      // Dòng của công ty chủ CŨ: cùng lô mở dòng thay cho công ty chủ hiện tại từ ngày hôm sau (không khe). Thua tranh chấp (người khác vừa ngừng cùng dòng): dòng cũ chỉ
      // ngừng được qua chính nhánh này nên đã có một dòng «Mọi dịch vụ» thay còn mở ⇒ câu chèn chạm trigger `prc_supply_term_overlap`, CẢ LÔ rơi (D1 batch là một giao dịch),
      // trả 409 `prc_overlap`, không ghi gì — lớp chặn thật của ca tranh chấp là trigger đó, không phải lính gác nhật ký. (Câu chèn dạng `INSERT … SELECT … WHERE changes() > 0` bị bài ranh giới module bắt vì kế hoạch truy vấn đọc ord_service_terms.)
      const thay = cach === "NGUNG_VA_THAY" && cty ? { id: crypto.randomUUID(), tuNgay: ngaySau(den.value) } : null;
      const res = await chayLo(env.DB, [
        closeTermStatement(env.DB, id, den.value, at, staff.id),
        // Nhật ký «đã ngừng» đứng NGAY sau câu đóng: `changes() > 0` đo đúng câu đóng (người kiểm độc lập việc 15).
        auditStatement(env.DB, { staffId: staff.id, action: "prc_supply_term_closed", at, detail: `${phamVi} · đến ${den.value}` }, "changes() > 0"),
        ...(thay && cty ? [insertTermStatement(env.DB, thay.id, { scope: "ALL", catalogCode: null, groupCode: null, sellerPartyId: cty.partyId, supplierPartyId: null, costRateBp: null,
          validFrom: thay.tuNgay, validTo: null, note: "Thay dòng «Mọi dịch vụ» của công ty chủ cũ (việc 15)" }, at, staff.id)] : []),
        // Nhật ký «đã thêm» đứng ngay sau câu chèn dòng thay (`changes() > 0` đo câu chèn).
        ...(thay ? [auditStatement(env.DB, { staffId: staff.id, action: "prc_supply_term_added", at, detail: `mọi dịch vụ · nhà cung cấp Tour Đảo · từ ${thay.tuNgay} (thay dòng của công ty chủ cũ)` }, "changes() > 0")] : []),
      ]);
      if (res instanceof Response) return res;
      if (dongDaDong(res)) return error(409, "stale", "Điều khoản vừa được đóng — tải lại.");
      return json({ dong: dtoDk((await termById(env.DB, id))!, cty?.partyId ?? null, vnToday(new Date())) });
    }),
    // Tìm người hưởng theo tên cho form lập đơn (bên đặt là công ty lữ hành…) và trang Hoa hồng: người LẬP ĐƠN hoặc người ĐẶT MỨC (Kế toán), không phải tài khoản Đối tác (ADR-0141, cổng = `coTheTimDoiTac`). Chỉ id, tên, loại hồ sơ — không liên hệ.
    // Việc 3 (21/11/2026): gõ đủ một số điện thoại ⇒ tìm theo số liên hệ đang mở — chỉ với người vốn tra được hồ sơ theo số (`soTimDoiTac` = cổng GET /api/parties/lookup); không thì theo tên.
    route("GET", "/api/pricing/nguoi-huong", "orders", async ({ env, url, staff }) => {
      // Hai vế cố ý trùng: `can(` trực tiếp để hàng rào route-write-guard (không thêm tên vào GUARDS) nhận ra cổng; `coTheTimDoiTac` để máy chủ và trang dùng chung một hàm (ADR-0141 Đ1).
      if (!(can(staff, "order.create") || can(staff, "partner.commission.write")) || !coTheTimDoiTac(staff)) return FORBIDDEN();
      const q = (url.searchParams.get("q") ?? "").trim().slice(0, 60);
      const so = soTimDoiTac(staff, q);
      // Câu SQL tự bọc '%' || ?1 || '%': đưa vào phần giữa của mauLikeChua (≤ 48 byte) để cả mẫu ≤ 50 byte (D1 từ chối quá giới hạn).
      const rows = so
        ? await findBeneficiariesAmong(env.DB, (await findPartiesByPhone(env.DB, so, vnToday(new Date()))).map((p) => p.id))
        : await findBeneficiaries(env.DB, mauLikeChua(q).slice(1, -1), can(staff, "party.view") ? "" : LOAI_NGUOI_MUA_MOI); // sửa sau kiểm độc lập bản 3: không lộ khách mua lẻ cho người không xem được hồ sơ (ADR-0250 Đ6)
      // ADR-0250 lát B: tìm theo số (chỉ người có party.view — `soTimDoiTac`) ⇒ thêm hồ sơ cá nhân trùng số CHƯA là đối tác mà lô lưu đơn SẼ gắn được «Khách lẻ» — cùng luật thuần
      // `xetBenDat` của parties mà `resolveBooker` (orders) dùng, để màn không hứa «sẽ thành đối tác khi lưu» rồi lưu ra 409. Chỉ mã và tên.
      const daLa = new Set(rows.map((r) => r.id));
      const sapThanhDoiTac = so ? await ganDuocKhachLe(env.DB, staff, (await hoSoCaNhanTrungSo(env.DB, so)).filter((p) => !daLa.has(p.id))) : [];
      return json({ ketQua: rows.map((r) => ({ partyId: r.id, ten: r.display_name, loai: r.party_kind })), sapThanhDoiTac } satisfies NguoiHuongTimResponse);
    }),    ...chuongTrinhPhiDonRoutes, // ADR-0218 Đ2: chương trình miễn phí đưa đón (chuong-trinh-phi-don-route.ts)
    ...giamPhiDonRoutes, // ADR-0218 Đ1.4: mức giảm phí đưa đón theo cấp (giam-phi-don-route.ts; đã khai ở TEP_ROUTE_PHU của tests/audit/gom-route.mjs)
    ...phiDonRoutes, // ADR-0147 Đ2: bảng phí đưa đón (phi-don-route.ts; đã khai ở TEP_ROUTE_PHU của tests/audit/gom-route.mjs)
    ...thungRacHoaHongRoutes(), // ADR-0238 Phần 3 Task 3: Xoá / Khôi phục / Thùng rác của vai trò, cấp độ đại lý, mức hoa hồng (thung-rac-route.ts; TEP_ROUTE_PHU)
  ],
};
// ADR-0291: phần của pricing trong «Xoá hẳn» từng loại; gốc lắp ráp ghép (`lapRapXoaHanLoai`).
export { xoaHanLoai as xoaHanLoaiPricing } from "./xoa-han-loai-repo";
