// Phần DÙNG CHUNG của bước xác nhận đơn (Task 3.2b, ADR-0136): cổng trước khi xác nhận, bản chụp mức, dịch lỗi/kết quả thua của lô, chạy lô nối chuyến.
// Ba nơi gọi: `POST /api/orders/:id/status` (confirmed) hôm nay; `quyet-dinh` (Còn vé) và `gui-don` nhánh B ở Task 3.3, 3.4 — nên đứng một tệp riêng để
// `index.ts` và tệp route sau này không import vòng nhau. KHÔNG tự kiểm quyền người gọi (route đã làm); KHÔNG đổi hành vi so với thân nhánh `confirmed` cũ.
import { CAU_CHON_DOI_TAC } from "../../shared/o-doi-tac";
import { auditStatement } from "../audit";
import { chupDon, docBangChoChup, laNguoiHuong, soKhachTinhHoaHong, type BanChup, type DuLieuChup } from "../pricing";
import type { ChuaGioSatNgayBody, DongBoChuyenDto, IncompleteTripBody, LyDoCanXacNhan, OrderDetailDto, OrderStatus, PaxCounts, ShortNoticeRequiredBody, StaffProfile, XacNhanTrenDonDto } from "../../shared/contracts";
import { can, chiGiaDanhMuc, holdsIntern, holdsPartner, passesAdminGate } from "../../shared/permissions";
import { error, json } from "../../shared/http";
import { CAU_CHECKIN_DICH_VU_KHONG_CHO, checkinTheoBenDat } from "../../shared/tra-luc-checkin";
import { vnToday } from "../../shared/vn-date";
import { dauSoLucXacNhan, tinhNhapTheoMoc } from "../../shared/so-luong-a";
import { congThuHoXacNhan, type DonXetThuHo } from "./thu-ho";
import { CHU_SO_MOI } from "../../shared/so-luong-a-chu";
import { maskLongDigits } from "../../shared/text-guards";
import { PAX_LABEL, parseUnit } from "../../shared/order-lines";
import type { DongBoTheoDon } from "../../shared/dong-bo-chuyen";
import { CAU_THIEU_NGUOI_LON, donThieuNguoiLon } from "../../shared/nguoi-di-kem";
import { cauThieuChonDon, thieuChonDon } from "../../shared/cong-chon-don";
import { cauChuaGioSatNgay, changChuaGioVaoHanChot, type MocToiThieu } from "../../shared/moc-toi-thieu";
import { canXacNhan, duocQuyetDinh, quaHanXacNhan } from "../../shared/xac-nhan-don";
import { trangThaiLoiMoi } from "../../shared/ban-hang-phu-trach";
import type { BanHangNoi } from "../../shared/router";
import { thieuGioChangDau } from "../../shared/chang-dua-don";
import { tuCachCuaDon, type KetQuaChonTuCach } from "../../shared/booker";
import { chiNguoiLapGhiNhap, type CheDoThanhVien, type NgoaiLeToChuc } from "../../shared/xem-don-nhap";
import { canhBaoMocCua } from "./dat-gap";
import { coHienHanh, docChanChuaGioSatNgay, docKhongCanGioDon, nhomTheoMa, quyenMoCuaNguoiLap, tuXacNhanNoiBo, yeuCauMoCuaDon, type YeuCauRow } from "./xac-nhan-repo";
import { diNhanhAViThieuGio } from "./gio-don-cai-dat";
import { benDatChoHauKiem, hoSoLaDoiTac, legDatGapByOrder } from "./chang-hanh-khach-repo";
import { checkinDichVuChoPhep } from "./checkin-dich-vu-route";
import { KHONG_COC, findOrder, getMeta, getStoredServices, type KemCoc } from "./repository";
import { cauVuotTong, nhanSoKhai, vuotTong } from "../../shared/dat-coc-truoc";
import type { CauCocXacNhan, VaoCauCoc } from "../../shared/dat-coc-kieu";
import { KHONG_PHI_SO, type CauPhiSo, type KetQuaPhiSo, type VaoPhiSo } from "../../shared/phi-don-so-kieu";
import { viPhamGiaDanhMuc, viPhamTranGiamGia } from "./price-guards";
import { cauChupChuoi, kemTangMuaVu, tangMuaVuTheoDichVu } from "./thuong-mai-repo";
import { doiTacTraTheoBanChup, donChoTran, dongGhiTuChup, moTaChup } from "./thuong-mai";
import { catalogStatusOf, confirmGaps, giaDanhMucHienHanh, summarizeDeviations } from "./service-rules";
import { getEffectiveServices, giaMuaVuChoDon } from "../catalog";
import { coSoHoaHong } from "../../shared/gia-mua-vu";
import { CAU_BEN_DAT_KHONG_HUONG, chuanBiPhiDonXacNhan, kiemNhomChoPhepDuaDon, type PhiDonXacNhan } from "./service";
import { moTaPhiDonNhatKy, tomTatTuDto, tomTatTuKetQua, type DoiTayLuu } from "./phi-don-don";
import { cauThieuPhiDon } from "./phi-don-don";
import { CAU_BAN_CU, CAU_VAN_PHONG_DOI_PHI_DON } from "../../shared/phi-don-gia-goc";
import { congLuatBan, congNgungBanNgay } from "./cong-ban";
import { CHO_HAU_KIEM_LUOI, traSauChoXacNhan, type HamTraSau, type KemTraSau } from "./tra-sau-cong";
import { cauChoHauKiem, laDoiTacTraSau, laLoiChoHauKiem } from "../../shared/tra-sau";
import { dichVuCanHoiDuaDon, type CuaDuaDon } from "./rules";

/**
 * ADR-0257 Đ5.3 — MỘT chốt «Trả lúc check-in» theo bên đặt chờ hậu kiểm cho các cửa xác nhận (`kiemCongXacNhan`) và Gửi kiểm vé (chốt riêng, cửa đó không qua `kiemCongXacNhan`).
 * Chỉ đọc khi đơn mang «Trả lúc check-in». `laDoiTac` = người GỬI lệnh là đối tác (câu Đ5.7); `null` = qua.
 */
export async function congCheckinChoHauKiem(db: D1Database, order: { traLucCheckin: boolean; bookerPartyId: string | null }, laDoiTac: boolean): Promise<Response | null> {
  if (!order.traLucCheckin) return null;
  const hk = checkinTheoBenDat({ chon: true, choHauKiem: await benDatChoHauKiem(db, order.bookerPartyId) });
  return hk.ok ? null : error(409, hk.ma, cauChoHauKiem(laDoiTac));
}

/** Đơn đã nạp đầy đủ (dịch vụ, chặng, dòng tiền) — kết quả `findOrder`. */
export type DonXacNhan = NonNullable<Awaited<ReturnType<typeof findOrder>>>;

// ---- Phản hồi lỗi dùng chung (trước đây là hằng riêng của `index.ts`; `index.ts` import lại từ đây để MỘT nguồn chữ).
export const STALE = () => error(409, "stale", "Đơn vừa được người khác sửa, hãy tải lại rồi sửa tiếp.");
export const RACED = () => error(409, "invalid_transition", "Đơn vừa được người khác đổi trạng thái, hãy tải lại.");
/** Luật giá R2 (Đối tác ADR-0027, Thực tập ADR-0100): `cau` là câu lỗi của `viPhamGiaDanhMuc`. */
export const GIA_DANH_MUC = (cau: string) => error(403, "forbidden", cau);
/** Phản hồi lỗi trần giảm giá (`viPhamTranGiamGia`): 403 luật theo quyền, 400 `discount_exceeds_commission` trần hoa hồng. */
export const TRAN_GIAM_GIA = (v: NonNullable<ReturnType<typeof viPhamTranGiamGia>>) => error(v.status, v.code, v.cau);
/** Mốc tối thiểu chưa có (bảng chính sách rỗng / môi trường không tiêm) — CHẶN lệnh cần mốc, không đoán con số (I25). */
export const MOC_CHUA_CO = () => error(503, "moc_toi_thieu_chua_co", "Chưa có chính sách điều phối đang hiệu lực (hạn chốt trước giờ đón) — báo người phụ trách hệ thống.");
/**
 * Đợt C, Task 4 (trang ghép 2026-10-28 §3 cổng 6); ADR-0214 Đ3: còn lượt đón mở chưa chọn phí ⇒ 409 `transfer_fee_missing`, câu nêu chiều + dịch vụ của lượt thiếu ĐẦU TIÊN
 * (`cauThieuPhiDon`). MỘT chốt cho `kiemCongXacNhan` (chế độ «Từ chối»), Gửi xác nhận và Còn vé (chốt sớm). Trả `null` khi qua.
 */
export function congThieuPhiDon(phiDon: Pick<PhiDonXacNhan, "thieu">): Response | null {
  const t = phiDon.thieu[0];
  return t ? error(409, "transfer_fee_missing", cauThieuPhiDon({ direction: t.direction, tenDichVu: t.tenDichVu, lyDo: t.lyDo })) : null;
}
// ADR-0258 Đ2 (chủ duyệt 11/12/2026): cổng 409 `pickup_place_required` của ADR-0221 Đ3 ĐÃ BỎ — lượt mang chữ tạm ở nơi đón không chặn xác nhận ở cửa nào; vai nội bộ điền sau
// («Còn vé» không bắt buộc, hoặc «Sửa đưa đón»), Điều phối xe giữ lượt đó (`CHUA_CO_NOI_DON`). Đừng dựng lại cổng ở đây.
/** ADR-0214 Đ2 (ruling P4): tài khoản giữ quyền Đối tác gửi mức phí đưa đón ở bất kỳ đường nào (lập, lưu nháp, sửa chặng, sửa chuyến, Gửi đơn, Còn vé) ⇒ 400, không lặng lẽ bỏ. */
export const TRANSFER_FEE_NOT_ALLOWED = () => error(400, "transfer_fee_not_allowed", CAU_VAN_PHONG_DOI_PHI_DON);
/** ADR-0218 (Review Focus 2): trình duyệt còn bản cũ gửi khoá `phiDon` (danh sách mức của ADR-0214) ⇒ 400 `client_outdated`, không lặng lẽ bỏ qua. Tài khoản Đối tác gặp `transfer_fee_not_allowed` trước. */
export const BAN_CU = () => error(400, "client_outdated", CAU_BAN_CU);
/** Lô xác nhận có câu chốt phí mà câu đổi trạng thái thua ⇒ `db.batch` ném lỗi này (cả lô lui). Nơi gọi coi như lô thua (`daXacNhan` false): đọc lại lý do bằng `chanDoanXacNhan`. */
export const laThuaChotPhiDon = (e: unknown): boolean => /\btransfer_fee_confirm_lost\b/.test(e instanceof Error ? e.message : String(e));

/** ADR-0118 Đ3 (Ruling R-D): nhóm dịch vụ đã tắt đưa đón → 409 `transfer_disabled`, câu nêu tên dịch vụ + nhóm + cách sửa (từ `kiemNhomChoPhepDuaDon`). */
export const TRANSFER_DISABLED = (message: string): Response => error(409, "transfer_disabled", message);

/**
 * ADR-0118 Đ3 (b) — MỘT chốt cho mọi cửa xác nhận (Xác nhận đơn, Gửi xác nhận, Còn vé, Gửi đơn cả hai nhánh): đơn nháp còn lượt đưa đón MỞ của dịch vụ thuộc nhóm đã
 * TẮT đưa đón → 409, đọc cờ TRƯỚC mọi ghi (Ruling R-F). `cua` chỉ chọn câu hướng dẫn. Trả `null` khi qua.
 */
export async function congNhomTatDuaDon(db: D1Database, order: DonXacNhan, cua: CuaDuaDon): Promise<Response | null> {
  const cam = await kiemNhomChoPhepDuaDon(db, dichVuCanHoiDuaDon(order.services), cua);
  return cam.ok ? null : TRANSFER_DISABLED(cam.message);
}

// ---- ADR-0185 Đ1 (a) (chủ duyệt 2026-11-08): cổng «Đối tác chưa có vai trò». Mỗi câu một hằng ở ĐÂY (chủ chọn chữ 8/11; đổi chữ chỉ sửa hằng — Hiến chương 5.27).
/** Ca 1: người lập (chính người bấm Gửi đơn) giữ quyền Đối tác mà hồ sơ chưa mang vai trò được hưởng. */
export const CAU_DOI_TAC_CHUA_CO_VAI_TRO = "Tài khoản của bạn chưa được gán vai trò đối tác nên chưa gửi được đơn. Đơn vẫn được giữ ở dạng nháp. Vui lòng báo Tour Đảo, rồi bấm Gửi đơn lại.";
/** Ca 2: hồ sơ đã mang vai trò được hưởng nhưng đơn nháp lưu từ trước (bên đặt đã lưu là khách hoặc trống) — lưu lại thì máy chủ ép lại bên đặt. */
export const CAU_NHAP_LUU_TRUOC_KHI_CO_VAI_TRO = "Đơn nháp này lưu khi tài khoản chưa có vai trò đối tác. Bấm Sửa, bấm Lưu thay đổi, rồi bấm Gửi đơn.";
/** Ca 3: văn phòng bấm Còn vé cho đơn mà người lập là tài khoản Đối tác chưa có vai trò. */
export const CAU_NGUOI_LAP_CHUA_CO_VAI_TRO = "Người lập đơn là tài khoản Đối tác chưa gán vai trò đối tác. Quản trị, Nhân sự hoặc Quản trị hệ thống gán vai trò ở màn Quản lý tài khoản, rồi người lập bấm Rút lại, Sửa, Lưu thay đổi và Gửi đơn lại.";
export const DOI_TAC_CHUA_CO_VAI_TRO = (cau: string): Response => error(409, "doi_tac_chua_co_vai_tro", cau);

/** ADR-0213 Đ3.2 (Task 11): người gọi không còn thay mặt tổ chức là bên đặt chốt của đơn. */
export const NOT_ACTING_FOR_ORG = (): Response => error(403, "not_acting_for_org", "Bạn không còn thay mặt tổ chức này");
/**
 * ADR-0213 Đ3.4, Đ5 (Task 11): đơn lập THAY MẶT TỔ CHỨC — mỗi lệnh đưa nháp đi tiếp (lưu nháp, Gửi đơn) kiểm lại người gọi còn tư cách tổ chức đó (`benDangThayMat`, một chỗ kiểm);
 * người đã rời tổ chức không lưu, không gửi được. Đơn cá nhân, đơn văn phòng, đơn trước B1 ⇒ luôn đạt (không truy vấn).
 */
/**
 * MỘT chỗ canh đường GHI cho mọi route ghi đơn của `orders` (ADR-0135 Đ2 + ADR-0213 Đ3.4 «kiểm lại mỗi lần lưu» — Task 11/12 vòng sửa 1): nháp của người khác ⇒ `khongThay()` (404 của route);
 * nháp lập THAY MẶT TỔ CHỨC mà người lập đã thôi thay mặt (liên kết đóng, mất hiệu lực) ⇒ 403 `not_acting_for_org`. Đơn đã xác nhận / huỷ: luật này không chặn. Route gọi thẳng
 * `chiNguoiLapGhiNhap` / `ghiDuocNhap` phải có tên trong danh sách miễn của src/cong-ghi-nhap-chung.test.ts.
 */
export async function chanGhiNhap(meta: MetaGhiNhap, staff: { id: string }, benDangThayMat: (t: unknown) => Promise<KetQuaChonTuCach>, khongThay: () => Response): Promise<Response | null> {
  const q = await quyenGhiNhap(meta, staff, { benDangThayMat }, khongThay);
  return "chan" in q ? q.chan : null;
}

/** Phần của đơn mà cổng ghi nháp cần (`getMeta`). `dangChoQuanLy` (B2) vắng ⇒ coi như không chờ — chỉ khung thử cũ dựng meta tay. */
export type MetaGhiNhap = { status: OrderStatus; staffId: string; bookerPartyId?: string | null; actingPartyId: string | null; actingLinkKind: string | null; dangChoQuanLy?: boolean };
/** ADR-0213 Đ8.2 (Task 16): người lập là thành viên ghi lên nháp đang chờ người quản lý ⇒ 409 (khuôn «Gửi kiểm vé … Rút lại»). */
/** Vòng sửa 1 (I-1): thành viên bấm Rút lại yêu cầu xác nhận do người quản lý mở. */
export const CHI_NGUOI_GUI_RUT = (): Response => error(403, "forbidden", "Chỉ người quản lý đã gửi đơn lên Tour Đảo mới rút lại được yêu cầu này.");
export const MEMBER_SUBMIT_PENDING = (): Response => error(409, "member_submit_pending", "Đơn đang chờ người quản lý xác nhận. Bấm Rút lại nếu muốn sửa.");

/**
 * Cổng ghi nháp ĐẦY ĐỦ (ADR-0135 Đ2 + ADR-0213 Đ3.4, Đ8 — ngoại lệ có tên; Task 16). `chanGhiNhap` là bản rút gọn không có ngoại lệ (mọi route ghi khác: người quản lý vẫn 404 — chặt hơn).
 * Route mở ngoại lệ cho người quản lý (lưu nháp, huỷ nháp, Gửi đơn, Trả lại) truyền `laQuanLyCuaBen` + `cheDoThanhVien` và dùng `chuNhap` làm `ownerId` cho các ô của chính nháp
 * (`order.modify`, `order.passenger.write` — R13 không đổi: ô không nhận cờ, ngoại lệ chỉ ở MỘT nơi `xem-don-nhap.ts`). `choPhepDangCho` = lệnh «Rút lại gửi người quản lý» (người lập ghi được
 * trong lúc chờ, vẫn phải còn liên kết). Luật đọc / ghi ở `chiNguoiLapGhiNhap` — hàm này chỉ nạp dữ kiện.
 */
export async function quyenGhiNhap(
  meta: MetaGhiNhap,
  staff: { id: string },
  q: { benDangThayMat: (t: unknown) => Promise<KetQuaChonTuCach>; laQuanLyCuaBen?: (p: string | null) => Promise<boolean>; cheDoThanhVien?: (org: string) => Promise<CheDoThanhVien> },
  khongThay: () => Response,
  opts: { choPhepDangCho?: boolean; yeuCauMoBoi?: string | null } = {},
): Promise<{ chan: Response } | { chuNhap: string; thayNguoiLap: boolean }> {
  if (meta.status !== "draft") return { chuNhap: meta.staffId, thayNguoiLap: false };
  const laNguoiLap = meta.staffId === staff.id;
  // Vòng sửa 1 (I-1; ADR-0213 Đ8.1, Đ8.5 «yêu cầu xác nhận mở với người gửi»): RÚT LẠI yêu cầu xác nhận của nháp tư cách thành viên — chỉ NGƯỜI MỞ yêu cầu (người quản lý đã gửi lên), và
  // người đó phải vẫn là người quản lý có hiệu lực, còn thay mặt tổ chức. Người lập (thành viên) không rút được yêu cầu người quản lý đã mở.
  if (opts.yeuCauMoBoi !== undefined && opts.yeuCauMoBoi !== null && meta.actingLinkKind === "MEMBER" && meta.actingPartyId !== null) { // kiểm toàn mốc B2 (m2): không có yêu cầu mở ⇒ đường thường (route trả 409 confirm_not_open)
    if (opts.yeuCauMoBoi !== staff.id) return { chan: laNguoiLap ? CHI_NGUOI_GUI_RUT() : khongThay() };
    if (!q.laQuanLyCuaBen || !(await q.laQuanLyCuaBen(meta.actingPartyId))) return { chan: khongThay() };
    if (!(await conThayMatToChuc(meta, q.benDangThayMat))) return { chan: NOT_ACTING_FOR_ORG() };
    return { chuNhap: staff.id, thayNguoiLap: !laNguoiLap };
  }
  const dangChoQuanLy = meta.dangChoQuanLy === true;
  if (laNguoiLap) {
    if (dangChoQuanLy && !opts.choPhepDangCho) return { chan: MEMBER_SUBMIT_PENDING() };
  } else {
    const org = meta.actingLinkKind === "MEMBER" ? meta.actingPartyId : null;
    // Ngoại lệ chỉ cho nháp tổ chức của thành viên lúc lập (R10); bên đặt phải vẫn là chính tổ chức đó (Đổi khách đặt acting_* = NULL — PF10 P33 — nên hai giá trị không lệch).
    if (org === null || !q.laQuanLyCuaBen || !q.cheDoThanhVien || (meta.bookerPartyId !== undefined && meta.bookerPartyId !== org)) return { chan: khongThay() };
    const [laQuanLyCoHieuLuc, cheDo] = await Promise.all([q.laQuanLyCuaBen(org), q.cheDoThanhVien(org)]);
    const ngoaiLeToChuc: NgoaiLeToChuc = { laQuanLyCoHieuLuc, nguoiLapLaThanhVienLucLap: true, cheDo, dangChoQuanLy };
    if (!chiNguoiLapGhiNhap({ status: meta.status, laNguoiLap: false, ngoaiLeToChuc })) return { chan: khongThay() };
  }
  if (!(await conThayMatToChuc(meta, q.benDangThayMat))) return { chan: NOT_ACTING_FOR_ORG() };
  return { chuNhap: staff.id, thayNguoiLap: !laNguoiLap };
}

export async function conThayMatToChuc(meta: { actingPartyId: string | null; actingLinkKind: string | null }, benDangThayMat: (t: unknown) => Promise<KetQuaChonTuCach>): Promise<boolean> {
  if (tuCachCuaDon(meta.actingLinkKind) !== "TO_CHUC" || meta.actingPartyId === null) return true;
  const t = await benDangThayMat(meta.actingPartyId);
  return t.ok && t.chon?.partyId === meta.actingPartyId;
}

/**
 * Người LẬP đơn có giữ quyền Đối tác không, và ai đang bấm (chỉ để chọn câu). Xét theo người lập, không theo người bấm (ADR-0185 Đ1): ở Gửi đơn người bấm là người lập, xét bộ quyền
 * HIỆU LỰC của phiên (Toàn quyền đang «xem như» Đối tác cũng bị áp — ADR-0180 Đ1.4) — `nguoiLapLaNguoiBam`; ở Còn vé xét quyền THẬT của người lập (`nguoiLapGiuDoiTac`, view
 * `v_stf_quyen_mo` — kế hoạch K2) ⇒ `{ cua: "xet-duyet" }`. `null` = người lập không giữ quyền Đối tác ⇒ cổng không đọc câu nào.
 */
export type NguoiLapDoiTac = { cua: "nguoi-lap"; partyId: string | null } | { cua: "xet-duyet" } | null;
// ADR-0213 Đ8.5 (B2, Task 16): ở Gửi đơn «người bấm» là người lập HOẶC người quản lý có hiệu lực của bên đặt gửi nháp thành viên lên — hàm nhận NGƯỜI BẤM (`staff` của request), nên mốc
// giờ, luật bán, bộ quyền hiệu lực xét theo người quản lý lúc bấm; `orders.staff_id` (người lập) không đổi. Tên giữ nguyên để khỏi đổi các nơi gọi.
export const nguoiLapLaNguoiBam = (staff: Pick<StaffProfile, "permissions" | "partyId">): NguoiLapDoiTac => (holdsPartner(staff) ? { cua: "nguoi-lap", partyId: staff.partyId } : null);

/** Mã danh mục của các dịch vụ — MỘT biểu thức cho cổng vai trò và cho bản chụp, để hai lần đọc bảng (nếu có) cùng tham số. */
const maDanhMucCua = (services: DonXacNhan["services"]): string[] => services.flatMap((s) => (s.catalogCode ? [s.catalogCode] : []));

/**
 * ADR-0185 Đ1 (a): người lập giữ quyền Đối tác mà người hưởng tính ở bước xác nhận ra «không người hưởng» ⇒ 409 `doi_tac_chua_co_vai_tro`, không ghi gì. Xét trên KẾT QUẢ (`nguoiHuongCua` qua
 * `docBangChoChup` của `pricing` — kế hoạch K1) nên bắt mọi nguyên nhân: tài khoản kiểu cũ, chưa gắn hồ sơ, nháp lưu trước khi được gán, vai trò bị kết thúc bằng sửa tay. Trả `bang` vừa đọc
 * để `kiemCongXacNhan` dựng bản chụp mà không đọc lần hai; người lập không giữ quyền Đối tác ⇒ `{ bang: null }` ngay, không một câu đọc (Review Focus 4).
 * Ca 2 hay ca 1 (chỉ ở Gửi đơn): hồ sơ của người lập ĐÃ mang vai trò được hưởng (`laNguoiHuong`, cùng điều kiện máy chủ ép bên đặt) ⇒ đơn nháp lưu từ trước, lưu lại là qua.
 */
export async function congDoiTacChuaCoVaiTro(
  db: D1Database,
  i: { nguoiLap: NguoiLapDoiTac; order: Pick<DonXacNhan, "bookerPartyId" | "services">; today: string },
): Promise<{ loi: Response } | { bang: DuLieuChup | null }> {
  if (i.nguoiLap === null) return { bang: null };
  const bang = await docBangChoChup(db, { bookerPartyId: i.order.bookerPartyId, catalogCodes: maDanhMucCua(i.order.services), ngay: i.today });
  if (bang.nguoiHuong.loai !== "NONE") return { bang };
  if (i.nguoiLap.cua === "xet-duyet") return { loi: DOI_TAC_CHUA_CO_VAI_TRO(CAU_NGUOI_LAP_CHUA_CO_VAI_TRO) };
  const daCoVaiTro = i.nguoiLap.partyId !== null && (await laNguoiHuong(db, i.nguoiLap.partyId));
  return { loi: DOI_TAC_CHUA_CO_VAI_TRO(daCoVaiTro ? CAU_NHAP_LUU_TRUOC_KHI_CO_VAI_TRO : CAU_DOI_TAC_CHUA_CO_VAI_TRO) };
}

const dongVn = (n: number): string => `${n.toLocaleString("vi-VN")} ₫`;
const HUONG_DAN_GIA_DOI = {
  "xac-nhan": "Mở đơn nháp, bỏ dịch vụ này rồi chọn lại từ danh mục để nhận giá mới, lưu rồi xác nhận lại.",
  "xet-duyet": "Người lập đơn cần Rút lại yêu cầu, bỏ dịch vụ này rồi chọn lại từ danh mục để nhận giá mới, sau đó gửi lại.",
} as const;

/**
 * Cổng «giá danh mục đã đổi sau khi lưu nháp» (kiểm toán 14/11, T3; chủ chọn «Chặn Đối tác, Thực tập» — nơi gọi quyết ai bị áp). Dùng lại `catalogStatusOf` — đúng phép so mà màn đơn nháp dùng để hiện «Giá danh mục
 * đã đổi»: so `catalog_price` ĐÃ LƯU của từng dòng với giá hiệu lực HÔM NAY (đã áp ghi đè). Chỉ bắt `price_changed`; dịch vụ đã ẩn khỏi danh mục và dòng nhập tay KHÔNG thuộc cổng này.
 * Mã lỗi riêng `gia_danh_muc_da_doi` (không dùng `catalog_changed` của lúc lưu, mã đó khiến form tự nạp lại giá). Lưu lại nháp KHÔNG tự nhận giá mới (Q11: dịch vụ cùng mã, cùng số khách
 * giữ bản chụp), nên câu chỉ đường nói «bỏ rồi chọn lại». Người xét duyệt không sửa được nháp của người khác ⇒ câu bảo người lập Rút lại.
 */
export async function congGiaDanhMucDoi(db: D1Database, order: DonXacNhan, cua: keyof typeof HUONG_DAN_GIA_DOI): Promise<Response | null> {
  const ma = [...new Set(order.services.map((s) => s.catalogCode).filter((c): c is string => c !== null))];
  if (ma.length === 0) return null;
  // ADR-0229 Đ7b: so với giá hiện hành THEO NGÀY ĐI (đã cộng mùa vụ) — `catalog_price` đã lưu gồm mùa vụ, so với giá không theo ngày thì mọi nháp trong mùa đều «đã đổi».
  const [danhMuc, muaVu] = await Promise.all([getEffectiveServices(db, ma), giaMuaVuChoDon(db, { tuNgay: "0000-01-01" })]);
  for (const s of order.services) {
    const eff = s.catalogCode === null ? undefined : danhMuc.get(s.catalogCode);
    if (!eff || catalogStatusOf(s, eff, muaVu) !== "price_changed") continue;
    const hienHanh = giaDanhMucHienHanh(eff, s.departDate ?? null, muaVu);
    const dong = s.items.find((it) => it.paxCode !== null && it.catalogPrice !== null && hienHanh[it.paxCode] !== it.catalogPrice);
    const chiTiet = dong && dong.paxCode !== null && dong.catalogPrice !== null ? ` (${PAX_LABEL[dong.paxCode].toLowerCase()}: ${dongVn(dong.catalogPrice)} → ${hienHanh[dong.paxCode] === null || hienHanh[dong.paxCode] === undefined ? "không còn giá" : dongVn(hienHanh[dong.paxCode]!)})` : "";
    return error(409, "gia_danh_muc_da_doi", `Giá danh mục của «${s.name}» đã đổi sau khi lưu đơn nháp${chiTiet}. ${HUONG_DAN_GIA_DOI[cua]}`);
  }
  return null;
}

/**
 * Thành tiền (Σ thành tiền dòng, trước giảm giá cấp đơn) và số khách tính hoa hồng (`soKhachTinhHoaHong`) của MỘT dịch vụ — MỘT công thức cho phần thương mại (`phanThuongMaiCuaDon`)
 * và trần giảm giá (Task 7). Đứng ngoài thân route (bài `src/so-khach-mot-luat-tien.test.ts` (4): thân route không tính trên tiền dòng).
 */
export function tienChoHoaHong(s: { unit: string; pax: PaxCounts; items: readonly { quantity: number; lineTotal: number; seasonalIncrease?: number | null }[] }): { thanhTien: number; coSoHoaHong: number; soKhachTinh: number; pax: { adult: number; child: number; senior: number } | null } {
  // ADR-0133: số khách theo loại cho mức «mỗi khách theo loại»; dịch vụ tính theo nhóm/lượt không tách loại ⇒ null (soKhachTinh là số lượt).
  // ADR-0229 Đ10: cơ sở hoa hồng theo tỷ lệ bỏ phần tăng mùa vụ (số tăng MỖI ĐƠN VỊ × số lượng HIỆN HÀNH); dòng không có số tăng ⇒ bằng thành tiền. Đơn giá = thành tiền / số lượng (trigger 0007).
  return { thanhTien: s.items.reduce((t, i) => t + i.lineTotal, 0),
    coSoHoaHong: coSoHoaHong(s.items.map((i) => ({ donGia: i.quantity > 0 ? i.lineTotal / i.quantity : 0, soTang: i.seasonalIncrease ?? null, soLuong: i.quantity }))),
    soKhachTinh: soKhachTinhHoaHong({ unit: s.unit, pax: s.pax, items: s.items }),
    pax: parseUnit(s.unit).kind === "group" ? null : { adult: s.pax.adult ?? 0, child: s.pax.child ?? 0, senior: s.pax.senior ?? 0 } };
}

/** Kết quả lệnh đơn có nối máy đồng bộ chuyến, cho route của module KHÁC (dispatch): thắng kèm phần "chuyến" của phản hồi; thua khoá lạc quan; lỗi đã dịch. */
export type KetQuaLenhDon = { kq: "thang"; dongBoChuyen: DongBoChuyenDto } | { kq: "thua" } | { kq: "loi"; res: Response };

/** Chạy MỘT lô (câu đơn + khúc chuyến) rồi hỏi `thang(kq)` (đọc câu đơn ở chỉ số cũ); lỗi phần chuyến → 409 `trip_rule` qua `dichLoi`, lỗi khác ném tiếp. */
export async function chayLoNoiChuyen(db: D1Database, dong: DongBoTheoDon, thang: (kq: readonly D1Result[]) => boolean): Promise<KetQuaLenhDon> {
  let kq: D1Result[];
  try {
    kq = await db.batch(dong.lo);
  } catch (e) {
    const res = dong.dichLoi(e);
    if (res) return { kq: "loi", res };
    throw e;
  }
  return thang(kq) ? { kq: "thang", dongBoChuyen: dong.sauKhiGhi(kq).dto } : { kq: "thua" };
}

/**
 * CÁC CỔNG trước khi xác nhận — gom từ thân nhánh `confirmed` của `POST /status`, theo thứ tự: luật bán (ADR-0146 R-7) → Đối tác chưa có vai trò (ADR-0185 Đ1) → hạn mức Trả sau
 * (ADR-0168 Đ2) → R2 giá danh mục (Đối tác / Thực tập) → thiếu người lớn (ADR-0114 D3) →
 * nhóm tắt đưa đón (ADR-0118 Đ3 (b), thêm 28/10 — đứng TRƯỚC cổng chọn đón để câu báo nói đúng việc phải làm) → chọn Đón/Không đón (ADR-0134 Đ2) → [mốc tối thiểu, chỉ khi `kiemMoc`: chưa có → 503] → dựng bản chụp mức hoa hồng theo bảng HÔM NAY → R3 trần giảm giá theo bản chụp vừa tính.
 * `kiemMoc` = lô sau đó có vế mốc trong câu xác nhận (Còn vé, `/status`); lúc chỉ GỬI yêu cầu thì không đòi mốc (mốc chỉ chặn ở Còn vé — Review Focus 10).
 * Đợt C, Task 4: phí đưa đón tính lại ở ĐẦU hàm (`chuanBiPhiDonXacNhan`, chỉ đọc) — cổng Trả sau đọc tổng ĐÃ GỒM phí; lỗi thiếu phí chỉ báo SAU cổng chọn Đón, TRƯỚC cổng mốc
 * (trang ghép §3 cổng 6). `cheDoThieuPhi`: «TU_CHOI» (`/status`, Còn vé) ⇒ 409; «NHANH_A» (Gửi đơn) ⇒ không lỗi, nơi gọi đọc `phiDon.thieu` để đi nhánh A. Trả `phiDon` để nơi gọi đưa
 * `phiDon.cauLenh` vào `soanXacNhan` và `phiDon.totalMoi` vào `cocChoXacNhan`. Trần giảm giá R3 vẫn tính trên dòng dịch vụ (`tienChoHoaHong`, không có dòng phí).
 * `nguoiLapDoiTac` BẮT BUỘC (ADR-0185): `nguoiLapLaNguoiBam(staff)` ở Gửi đơn và `/status`; ở Còn vé tính theo quyền thật của người lập (`nguoiLapGiuDoiTac`).
 * Trả `{ loi }` (Response đã dịch) hoặc `{ ok, chup, detail, today }`: `chup` + `detail` đưa vào `kemChupXacNhan` / `soanXacNhan`.
 */
/** ADR-0250 Đ3 — câu của luật «đơn mới phải có đối tác» (chữ mục 7 bản thiết kế). */
export const CAU_LUU_THIEU_DOI_TAC = CAU_CHON_DOI_TAC; // một nguồn chữ với giao diện (src/shared/o-doi-tac.ts)
export const CAU_XAC_NHAN_THIEU_DOI_TAC = "Đơn chưa có đối tác. Chọn đối tác rồi xác nhận.";
/**
 * ADR-0250 Đ3 — cổng «phải có đối tác» của ba cửa xác nhận (`/status`, «Còn vé, xác nhận đơn», «Gửi đơn» — gọi trong `kiemCongXacNhan`, ĐỨNG SAU cổng tài khoản Đối tác chưa có vai trò
 * của ADR-0185 để mã đó không bị che). Không bên đặt ⇒ 409 `don_chua_co_doi_tac`; bên đặt không còn là đối tác được hưởng (MỘT định nghĩa `benDatLaDoiTacSql` — vd vừa bị gỡ loại, bị
 * gộp sang hồ sơ thường, công ty chủ) ⇒ 409 `ben_dat_khong_huong`. Lưới ở cơ sở dữ liệu: chính câu `ORDER_CONFIRM` mang cùng vế.
 */
export async function congPhaiCoDoiTac(db: D1Database, don: { bookerPartyId: string | null }): Promise<Response | null> {
  if (don.bookerPartyId === null) return error(409, "don_chua_co_doi_tac", CAU_XAC_NHAN_THIEU_DOI_TAC);
  return (await hoSoLaDoiTac(db, don.bookerPartyId)) ? null : error(409, "ben_dat_khong_huong", CAU_BEN_DAT_KHONG_HUONG);
}

export async function kiemCongXacNhan(
  db: D1Database,
  i: { actor: StaffProfile; order: DonXacNhan; kiemMoc: boolean; mocToiThieu: MocToiThieu | null; cuaDuaDon?: CuaDuaDon; traSau: HamTraSau; nguoiLapDoiTac: NguoiLapDoiTac; cheDoThieuPhi: "TU_CHOI" | "NHANH_A"; /** ADR-0220: Còn vé kèm ngày đi mới — cổng ngừng bán theo ngày xét ngày SẼ GHI thay ngày đang lưu. */ ngayKhoiHanhMoi?: string; doiTayThem?: ReadonlyMap<string, DoiTayLuu | null> },
): Promise<{ loi: Response } | { ok: true; chup: BanChup[]; detail: string | undefined; today: string; traSau: KemTraSau; phiDon: PhiDonXacNhan }> {
  const { actor, order } = i;
  const today = vnToday(new Date());
  // ADR-0218: phí tính từ giá gốc Sheet (dòng phí đã lưu theo id chặng + `doiTayThem` — phí văn phòng đổi tay ở Còn vé), số khách hiện tại, công tắc ở NGÀY XÁC NHẬN (chỉ đọc). Tính trước mọi
  // cổng vì cổng Trả sau (và lời khai đặt cọc ở nơi gọi) đọc tổng đã gồm phí.
  const phiDon = await chuanBiPhiDonXacNhan(db, order, today, i.doiTayThem);
  // ADR-0146 Đ3 + R-7 (Q-8 (a) của chủ): luật bán đứng ĐẦU mọi cổng xác nhận — đơn vừa bị chặn bán vừa vướng cổng khác luôn nhận `sales_blocked` (sửa cổng kia cũng vô ích).
  const chanBan = await congLuatBan(db, { bookerPartyId: order.bookerPartyId, dong: order.services });
  if (chanBan) return { loi: chanBan };
  { const ngung = await congNgungBanNgay(db, order.services.map((s) => ({ catalogCode: s.catalogCode, name: s.name, departDate: i.ngayKhoiHanhMoi ?? s.departDate }))); if (ngung) return { loi: ngung }; } // ADR-0220 Đ3: ngay sau luật bán — `/status`, Gửi đơn, Còn vé
  // ADR-0185 Đ1 (a): đứng NGAY SAU luật bán, TRƯỚC mọi cổng khác — các cổng sau (hạn mức Trả sau, trần giảm giá) đọc bên đặt, mà ở đơn bị chặn bên đặt đang sai. Ở Gửi đơn, `/status`
  // đây là chỗ chặn; ở Còn vé route đã gọi sớm (kế hoạch K3), lần này là lưới. `vaiTro.bang` (khác null khi người lập giữ quyền Đối tác) dùng lại cho bản chụp bên dưới.
  const vaiTro = await congDoiTacChuaCoVaiTro(db, { nguoiLap: i.nguoiLapDoiTac, order, today });
  if ("loi" in vaiTro) return { loi: vaiTro.loi };
  // ADR-0250 Đ3: mọi đơn xác nhận từ bản này phải có bên đặt là đối tác được hưởng — sau cổng ADR-0185 (mã của nó đứng trước), trước các cổng đọc bên đặt (Trả sau, trần giảm giá).
  { const chan = await congPhaiCoDoiTac(db, order); if (chan) return { loi: chan }; }
  // Bản chụp của lô (Sổ đại lý đợt 1 — ADR-0077 điều 8; đặc tả §5): đọc bảng ở ngày xác nhận, tính MỘT lần mỗi lượt, kết quả ghi trong CÙNG lô (`kemChupXacNhan`). Đơn đang
  // nháp nên dịch vụ đọc từ `order` là số hiện hành. ADR-0185 (kế hoạch K1): cổng vai trò đã đọc bảng (cùng tham số, cùng `today`) khi người lập giữ quyền Đối tác — dùng lại.
  // `tien`: ADR-0229 Đ10 — trần giảm giá theo hoa hồng không tính phần tăng mùa vụ. Hàm lười (quyết định A Đ4): cổng Trả sau cần bản chụp TRƯỚC chỗ tính cũ; các cổng khác
  // từ chối trước thì không tốn câu đọc nào.
  let chupCuaLo: Promise<{ chup: BanChup[]; tien: ({ id: string } & ReturnType<typeof tienChoHoaHong>)[] }> | null = null;
  const tinhChup = () => (chupCuaLo ??= (async () => {
    const bang = vaiTro.bang ?? (await docBangChoChup(db, { bookerPartyId: order.bookerPartyId, catalogCodes: maDanhMucCua(order.services), ngay: today }));
    const chup = chupDon({
      nguoiHuong: bang.nguoiHuong, ngay: today, muc: bang.muc, gan: bang.gan, ganRieng: bang.ganRieng, dieuKhoan: bang.dieuKhoan,
      dong: order.services.map((s) => ({ serviceId: s.id, catalogCode: s.catalogCode, groupCode: s.catalogCode ? (bang.nhom.get(s.catalogCode) ?? null) : null })),
    });
    const tien = kemTangMuaVu(order.services, await tangMuaVuTheoDichVu(db, [order.id])).map((s) => ({ id: s.id, ...tienChoHoaHong(s) }));
    return { chup, tien };
  })());
  // ADR-0168 Đ2 mục 3, 4: cổng hạn mức Trả sau — MỘT chỗ cho cả ba đường xác nhận (`/status`, `quyet-dinh` Còn vé, `gui-don` nhánh B). Đơn Trả trước: không tốn một câu đọc.
  // Thứ tự (kế hoạch ADR-0185 K4): ADR-0168 ghi cổng này «ngay sau luật bán»; từ ADR-0185 cổng vai trò đối tác xen giữa, vì cổng này đọc bên đặt.
  // Quyết định A Đ4 (đề xuất 2026-12-24, chủ duyệt 25/12/2026; Hiến chương 5.6): đơn sẽ mang dấu «bên đặt trả phí» (bên đặt là đối tác trả phí — cùng vị từ với câu xác nhận) ⇒ số
  // đo là «Đối tác trả Công ty» tính trên CHÍNH bản chụp sẽ ghi cùng lô (`tinhChup` — cũng là bản chụp dùng cho trần giảm giá và `kemChupXacNhan` bên dưới) + phí hiện hành sau lô
  // (`phiGhiSo`): đúng «Tổng công nợ» của Phiếu ngay sau xác nhận. Đơn khác: tổng gồm đủ phí như trước (ADR-0251 Q1.6). Bản chụp chỉ đọc khi cổng phải hỏi, hoặc ở chỗ cũ bên dưới.
  const traSau = await traSauChoXacNhan({ ...i.traSau, nguoiGuiLaDoiTac: laDoiTacTraSau(actor) }, db, {
    order: {
      id: order.id, paymentTerm: order.paymentTerm, bookerPartyId: order.bookerPartyId, maDichVu: order.services.map((s) => s.catalogCode ?? null),
      soDo: async () => {
        if (phiDon.dauSeGhi !== 1) return { soTien: phiDon.tongGomPhi, doiTacTra: false };
        const c = await tinhChup();
        return { soTien: doiTacTraTheoBanChup(c.chup, c.tien, phiDon.phiGhiSo), doiTacTra: true };
      },
    },
  });
  if ("loi" in traSau) return { loi: traSau.loi };
  // ADR-0237 Đ3: đơn mang «Trả lúc check-in» ⇒ mọi dịch vụ phải đang được bật (dấu HÔM NAY) — MỘT chỗ cho `/status`, Gửi đơn, Còn vé; trigger `orders_checkin_service_allowed` là lưới.
  if (order.traLucCheckin) { const chan = await checkinDichVuChoPhep(db, order.services.map((s) => s.catalogCode ?? null)); if (chan) return { loi: chan }; }
  // ADR-0257 Đ5.3: «Trả lúc check-in» theo BÊN ĐẶT của đơn (không theo người bấm) — bên đặt chờ hậu kiểm ⇒ 409 ở mọi cửa xác nhận (`/status`, Gửi đơn, Còn vé), kể cả đơn văn
  // phòng lập thay. Trả sau đã bị cổng ngay trên chặn (`kiemTraSau` → `quyetTraSau`). Trigger `orders_cho_hau_kiem_upd` (vế trạng thái) là lưới.
  { const chan = await congCheckinChoHauKiem(db, order, laDoiTacTraSau(actor)); if (chan) return { loi: chan }; }
  // DK-T3-01 R2: xác nhận là bước phát phiếu gửi khách mang tên/MST công ty → tài khoản có quyền Đối tác HOẶC Thực tập (ADR-0100) chỉ xác nhận được đơn
  // mà MỌI dòng đúng giá danh mục (bắt cả đơn nháp CŨ lập trước bản vá, và dòng nhập tay cũ — không có giá danh mục). R3 (trần giảm giá ĐÃ LƯU) kiểm SAU khi tính bản chụp (Task 7).
  const giaLoi = viPhamGiaDanhMuc(actor, order.services.flatMap((s) => s.items));
  if (giaLoi) return { loi: GIA_DANH_MUC(giaLoi) };
  // Kiểm toán 14/11 (T3), chủ chọn «Chặn Đối tác, Thực tập» (15/11): tài khoản chỉ được bán đúng giá danh mục thì «đúng giá» là giá HÔM NAY — nháp lưu ở giá cũ không chốt được sau khi
  // danh mục đổi giá. Áp khi NGƯỜI BẤM bị áp R2 (`chiGiaDanhMuc`) hoặc NGƯỜI LẬP đang giữ quyền Đối tác / Thực tập (đơn họ lập do người xét bấm Còn vé). Nhân viên nội bộ lập và xác nhận:
  // giữ Q11 của đặc tả 2026-09-19 (giữ bản chụp, chỉ cảnh báo — câu nhắc ở `canhBaoXacNhan`). Mã quyền người lập ở đây chỉ SIẾT, không cho thêm quyền.
  if (chiGiaDanhMuc(actor) || (await quyenMoCuaNguoiLap(db, order.staffId)).some((q) => q === "PARTNER" || q === "INTERN")) {
    const giaDoi = await congGiaDanhMucDoi(db, order, i.cuaDuaDon === "xet-duyet" ? "xet-duyet" : "xac-nhan");
    if (giaDoi) return { loi: giaDoi };
  }
  // ADR-0114 D3: cửa xác nhận đọc số khách ĐÃ LƯU (nháp cũ lập trước ADR có thể không có người lớn); lập đơn / lưu nháp đã chặn ở `validateOrder`.
  if (donThieuNguoiLon(order.services.map((s) => s.pax))) return { loi: error(409, "thieu_nguoi_lon", CAU_THIEU_NGUOI_LON) };
  // ADR-0118 Đ3 (b): nhóm đã tắt đưa đón mà nháp còn lượt mở → chặn (Còn vé truyền `xet-duyet`: câu nói người lập Rút lại).
  const tatDuaDon = await congNhomTatDuaDon(db, order, i.cuaDuaDon ?? "xac-nhan");
  if (tatDuaDon) return { loi: tatDuaDon };
  // ADR-0134 Đ2: mỗi dịch vụ phải chọn Đón (có chặng mở) hoặc Không đón (không chặng mở). Đọc từ `order` đã nạp (dịch vụ + chặng CÒN HIỆU LỰC).
  const thieuDon = thieuChonDon(order.services.map((s) => ({ pickupChoice: s.pickupChoice, soChangMo: s.legs.length })));
  if (thieuDon.length > 0) return { loi: error(409, "pickup_choice_required", cauThieuChonDon(thieuDon[0]!)) };
  // ADR-0258 Đ2: lượt mang chữ tạm ở nơi đón KHÔNG còn là cổng (đã bỏ 409 `pickup_place_required` của ADR-0221 Đ3) — không xét ở đây.
  // Đợt C, Task 4 (trang ghép §3 cổng 6): còn chặng chưa tính được phí — sau cổng chọn Đón (biết chặng nào còn mở), trước cổng mốc. Gửi đơn («NHANH_A») không lỗi: đi nhánh A.
  if (i.cheDoThieuPhi === "TU_CHOI") {
    const thieuPhi = congThieuPhiDon(phiDon);
    if (thieuPhi) return { loi: thieuPhi };
  }
  // ADR-0218 Đ1.7: nhật ký xác nhận ghi lượt đón có phí ĐỔI so với dòng nháp đã lưu (số, nguồn, tên chương trình, lý do đổi, người đổi = người ghi dòng nhật ký); không tên khách. Phí chưa áp ⇒ không ghi.
  const phiCu = new Map((order.phiDuaDon?.dong ?? []).map((d) => [d.legId, tomTatTuDto(d)] as const));
  const nhatKyPhi = phiDon.apDung
    ? moTaPhiDonNhatKy(order.services.flatMap((sv) => sv.legs.flatMap((l) => {
      const moi = phiDon.chiTiet.get(l.id);
      return moi ? [{ chieu: l.direction, tenDichVu: sv.name, cu: phiCu.get(l.id) ?? null, moi: tomTatTuKetQua(moi) }] : [];
    })))
    : null;
  const detail = [summarizeDeviations(order.services.flatMap((s) => s.items)), nhatKyPhi].filter(Boolean).join(" | ") || undefined;
  // ADR-0049 D2 (I15, I25): mốc chưa có → 503, không đoán.
  if (i.kiemMoc && !i.mocToiThieu) return { loi: MOC_CHUA_CO() };
  // Quyết định A Đ4: bản chụp và tiền dòng tính ở `tinhChup` (MỘT lần mỗi lượt — cổng Trả sau ở trên có thể đã gọi), nguyên phép cũ.
  // Task 7 (ADR-0079 điều 8 gạch 2): R3 theo BẢN CHỤP VỪA TÍNH — đơn có người hưởng: trần = tổng hoa hồng (dòng thiếu mức tính 0); không người hưởng: luật hôm nay (Đối tác, Thực tập 0).
  const { chup, tien } = await tinhChup();
  const tranLoi = viPhamTranGiamGia(actor, order.discount, donChoTran(chup, tien)); // I-1: Đối tác trên đơn đại lý KHÁC ⇒ luật cũ, không nêu số
  if (tranLoi) return { loi: TRAN_GIAM_GIA(tranLoi) };
  return { ok: true, chup, detail, today, traSau: traSau.traSau, phiDon };
}

/** Câu kèm của lô xác nhận: bản chụp mức hoa hồng + nhật ký `order_terms_captured`, cùng mốc `at` của lô (`soanXacNhan`/`confirmOrder` truyền `at`). */
export const kemChupXacNhan = (db: D1Database, i: { orderId: string; staffId: string; today: string; chup: readonly BanChup[] }) => (at: string): D1PreparedStatement[] => [
  ...cauChupChuoi(db, i.chup.map((c) => dongGhiTuChup(c, { id: crypto.randomUUID(), orderId: i.orderId, ngay: i.today, at, by: i.staffId, source: "AUTO", reason: null, supersedesId: null }))),
  auditStatement(db, { orderId: i.orderId, staffId: i.staffId, action: "order_terms_captured", at, detail: moTaChup(i.chup) }, "changes() > 0"),
];

/**
 * ADR-0159 Đ1 mục 3, 4: cổng và câu khoản thu của lời khai «Khách đặt cọc trước» — MỘT hàm cho MỌI đường xác nhận (bài src/dat-coc-noi-goi.test.ts). Khai 0 ⇒ không câu nào, không hỏi hàm tiêm.
 * Vượt tổng ⇒ 409 (`cauVuot` theo người đọc). Gốc lắp ráp không tiêm, hoặc hàm dựng ném lỗi ⇒ 503, KHÔNG xác nhận (đoán «không có cọc» là mất tiền âm thầm). Đối tượng `order` phải đọc SAU `getMeta`: đơn đổi sau đó thì lô thua khoá.
 */
export async function cocChoXacNhan(
  cauCoc: (i: VaoCauCoc) => Promise<CauCocXacNhan | null>,
  /** `declaredDepositCuaDoiTac` (ADR-0274): chỉ chọn TÊN số khai trong câu báo; vắng ⇒ tên của đối tác như cũ. */
  i: { order: { id: string; orderCode: string; staffId: string; staffName?: string; total: number; declaredDeposit: number; declaredDepositCuaDoiTac?: boolean } & DonXetThuHo; nguoiBamId: string; chup: readonly BanChup[]; today: string; cauVuot?: string; /** Người bấm là người duyệt, không phải người lập (cửa «Còn vé»). */ nguoiXet?: boolean; /** ADR-0283 Đ2: dấu luật sổ lô này sẽ ghi (`dauSoDuKienCuaLenh`) — BẮT BUỘC. */ dauSo: 0 | 1 },
): Promise<{ loi: Response } | { coc: KemCoc }> {
  { const chan = congThuHoXacNhan(i.order, i.chup, i.dauSo, i.nguoiXet, i.nguoiBamId === i.order.staffId ? null : (i.order.staffName ?? "")); if (chan) return { loi: chan }; } // ADR-0284 Đ4 mục 5: số «nhờ thu hộ» kiểm lại ở mọi cửa xác nhận, cùng chỗ với số khai
  const soTien = i.order.declaredDeposit;
  if (soTien === 0) return { coc: KHONG_COC };
  if (vuotTong(soTien, i.order.total)) return { loi: error(409, "declared_deposit_exceeds_total", i.cauVuot ?? cauVuotTong(i.order.declaredDepositCuaDoiTac ?? true)) };
  // ADR-0283 Đ2, ADR-0284 Đ8 mục 6: đơn sẽ theo luật sổ mới — số khai Ở LẠI trên đơn, không khoản thu, không dòng sổ, không cổng nào của billing chạy (kể cả chặn khai lại).
  if (i.dauSo === 1) return { coc: KHONG_COC };
  const ROI = () => ({ loi: error(503, "dat_coc_chua_dung_duoc", `Chưa ghi được khoản ${nhanSoKhai(i.order.declaredDepositCuaDoiTac ?? true).replace(/^K/, "k")} nên chưa xác nhận đơn — báo người phụ trách hệ thống.`) });
  let kq: CauCocXacNhan | null;
  try {
    kq = await cauCoc({ orderId: i.order.id, orderCode: i.order.orderCode, nguoiLapId: i.order.staffId, nguoiBamId: i.nguoiBamId, soTien, chup: i.chup, homNay: i.today });
  } catch {
    return ROI();
  }
  if (!kq) return ROI();
  return kq.ok ? { coc: kq.cau } : { loi: error(kq.status, kq.code, kq.message) };
}

/**
 * ADR-0251 Q2.2: câu dòng «Phí đưa đón» trên sổ cho lô của MỘT trong bốn lệnh làm phí đổi (xác nhận, sửa số khách, huỷ, đổi khách) — MỘT hàm cho mọi nơi gọi (bài
 * src/phi-don-so-noi-goi.test.ts). `luatMoi` = đơn mang (hoặc lô xác nhận sẽ ghi) dấu 1; sai ⇒ không câu nào, không hỏi hàm tiêm (đơn luật cũ / nháp chạy y như trước).
 * Gốc lắp ráp không tiêm, hoặc hàm dựng ném lỗi ⇒ 503: lệnh KHÔNG chạy (đoán «không có phí» là mất khoản bên đặt nợ âm thầm). Billing từ chối ⇒ đúng mã của billing.
 */
export async function phiSoChoLenh(
  cauPhi: (i: VaoPhiSo) => Promise<KetQuaPhiSo | null>, i: VaoPhiSo, luatMoi: boolean,
): Promise<{ loi: Response } | { cau: CauPhiSo }> {
  if (!luatMoi) return { cau: KHONG_PHI_SO };
  const ROI = () => ({ loi: error(503, "phi_don_so_chua_dung_duoc", "Chưa ghi được phí đưa đón lên sổ nên lệnh chưa chạy — báo người phụ trách hệ thống.") });
  let kq: KetQuaPhiSo | null;
  try {
    kq = await cauPhi(i);
  } catch {
    return ROI();
  }
  if (!kq) return ROI();
  return kq.ok ? { cau: kq.cau } : { loi: error(kq.status, kq.code, kq.message) };
}

/**
 * ADR-0283 Đ1: mốc bắt đầu luật sổ mới cho MỘT lệnh xác nhận — MỘT hàm cho mọi cửa (bài src/so-luong-a-xac-nhan.test.ts), đọc một lần; cùng giá trị vào câu xác nhận và mọi chỗ của lệnh hỏi
 * «đơn sẽ mang dấu gì» (`dauSoLucXacNhan`, với `today` của chính lệnh). Đọc lỗi ⇒ 503, KHÔNG xác nhận: dấu ghi một lần và không đổi được, đoán sai là sai mãi.
 */
export async function mocSoLuongAChoLenh(doc: () => Promise<{ moc: string | null } | null>): Promise<{ loi: Response } | { moc: string | null }> {
  return (await doc()) ?? { loi: error(503, "moc_so_chua_doc_duoc", CHU_SO_MOI.chuaDocDuocMoc) };
}
/**
 * Dấu luật sổ mà lô xác nhận SẼ ghi (ADR-0283 Đ1, Đ2): bên đặt là «đối tác trả phí» = dấu phí dự kiến của chính lệnh (`phiDon.dauSeGhi`, cùng vị từ `VE_BEN_DAT_HUONG`). Dùng cho
 * `cocChoXacNhan` và truyền vào `soanXacNhan` — câu xác nhận tự tính lại, khác thì cả lô thua.
 */
export const dauSoDuKienCuaLenh = (moc: string | null, dauPhiSeGhi: 0 | 1 | null, today: string): 0 | 1 => dauSoLucXacNhan({ benDatTraPhi: dauPhiSeGhi === 1, moc, homNay: today });
/** Nháp SẼ lưu có theo luật sổ mới không (cổng số khai lúc lưu). Chỉ gọi khi có số khai. Không đọc được mốc ⇒ coi như luật cũ (cổng chặn khai lại vẫn chạy — chặt hơn). */
export async function nhapTheoLuatSoMoi(doc: () => Promise<{ moc: string | null } | null>, benDatTraPhi: boolean): Promise<boolean> {
  if (!benDatTraPhi) return false;
  const m = await doc();
  return m !== null && dauSoLucXacNhan({ benDatTraPhi, moc: m.moc, homNay: vnToday(new Date()) }) === 1;
}
/** Điền cờ `soLuongA` cho đơn NHÁP trước khi trả ra (đơn đã rời nháp giữ nguyên, không đọc mốc). Đọc mốc lỗi ⇒ giữ null («chưa xét»), không làm hỏng việc xem đơn. */
export async function kemMocNhap<T extends { status: string; phiBenDatTra: boolean; soLuongA: boolean | null }>(o: T, doc: () => Promise<{ moc: string | null } | null>): Promise<T> {
  if (o.status !== "draft") return o;
  const m = await doc();
  return m ? tinhNhapTheoMoc(o, m.moc, vnToday(new Date())) : o;
}

/**
 * Dịch LỖI do trigger khi chạy lô xác nhận → phản hồi, hoặc `null` (lỗi lạ: nơi gọi ném tiếp). F-03 (0081): tạm tính lệch Σ thành tiền dòng; bảng mức / điều khoản
 * đổi giữa lúc đọc và lúc ghi (`terms_rule_stale` / `terms_term_stale`) — cả lô rơi, đơn vẫn nháp; dịch vụ đổi mã giữa lúc đọc và lúc ghi (`terms_service_mismatch`).
 * KHÔNG dịch `transfer_fee_confirm_lost` (câu chốt phí của Đợt C): đó không phải lỗi người dùng mà là «câu xác nhận thua» — nơi gọi hỏi `laThuaChotPhiDon` TRƯỚC hàm này và đi
 * đường lô thua (`chanDoanXacNhan`, cùng câu báo như khi câu xác nhận đổi 0 dòng).
 */
/** `soKhaiCuaDoiTac` (ADR-0274): chọn TÊN số khai trong hai câu về số khai; vắng ⇒ tên của đối tác như cũ. */
export function dichLoiXacNhan(e: unknown, soKhaiCuaDoiTac = true): Response | null {
  if (/order_subtotal_mismatch/.test(String((e as Error)?.message ?? e))) {
    return error(409, "order_subtotal_mismatch", "Tiền của đơn chưa khớp các dòng dịch vụ — mở đơn, bấm Lưu rồi xác nhận lại.");
  }
  const loi = e instanceof Error ? e.message : String(e);
  // ADR-0159: lớp CSDL của lời khai và khoá tháng của câu khoản thu đặt cọc — cả lô rơi, đơn ở lại nháp.
  if (/\bdeclared_deposit_exceeds_total:/.test(loi)) return error(409, "declared_deposit_exceeds_total", cauVuotTong(soKhaiCuaDoiTac));
  if (/\bcollect_on_behalf_unreviewed:/.test(loi)) return error(409, "thu_ho_chua_xem", CHU_SO_MOI.thuHoChuaXem); // vừa đổi hình thức chen giữa lúc kiểm và lúc ghi: lưới của `congThuHoXacNhan`
  // ADR-0168 Đ2 mục 4: hai lệnh cùng làm tăng nợ của một bên đặt — lệnh thua cả lô huỷ, đơn ở lại nháp.
  if (/\bcredit_version_stale:/.test(loi)) return error(409, "credit_version_stale", "Hạn mức vừa thay đổi, mở lại đơn rồi thử lại.");
  if (/\bperiod_closed:/.test(loi)) return error(409, "period_closed", `Tháng này đã khoá sổ nên chưa ghi được khoản ${nhanSoKhai(soKhaiCuaDoiTac).replace(/^K/, "k")} — báo Kế toán.`);
  if (/\bterms_(rule|term)_stale:/.test(loi)) return error(409, "bang_muc_doi", "Bảng mức vừa đổi — thử lại");
  if (/\bterms_service_mismatch:/.test(loi)) return STALE();
  // ADR-0237 Đ3: dấu «Trả lúc check-in» bị tắt đúng giữa lúc kiểm và lô xác nhận — trigger `orders_checkin_service_allowed` huỷ cả lô, đơn ở lại nháp.
  if (/\bcheckin_service_not_allowed:/.test(loi)) return error(409, "tra_luc_checkin_dich_vu_khong_cho", CAU_CHECKIN_DICH_VU_KHONG_CHO);
  // ADR-0257 Đ5.4: bên đặt vào diện chờ hậu kiểm giữa lúc kiểm và lô xác nhận — trigger `orders_cho_hau_kiem_upd` huỷ cả lô, đơn ở lại nháp.
  if (laLoiChoHauKiem(e)) return CHO_HAU_KIEM_LUOI();
  return null;
}

/** Một lượt đưa đón theo trạng thái SAU lệnh cho câu (ii) của ADR-0193: `departDate` = ngày đi (sau lệnh) của dịch vụ chứa lượt. */
export interface ChangXetChuaGio { id: string; pickupDate: string | null; pickupTime: string | null; departDate: string | null }
/** Lượt (còn mở) của đơn ĐANG LƯU, kèm ngày đi của dịch vụ — đầu vào `chanChuaGioSatNgay` ở cửa không đổi ngày / giờ (`/status`, nhánh B Gửi đơn, chẩn đoán lô thua). */
export const changDangLuu = (services: readonly { departDate: string | null; legs: readonly { id: string; pickupDate: string | null; pickupTime: string | null }[] }[]): ChangXetChuaGio[] =>
  services.flatMap((s) => s.legs.map((l) => ({ id: l.id, pickupDate: l.pickupDate, pickupTime: l.pickupTime, departDate: s.departDate })));

/**
 * ADR-0193 câu (ii), câu hỏi chủ số 2 phương án (a): MỌI lượt còn mở (kể cả chiều về) CHƯA giờ mà ngày đón đã vào hạn chốt ⇒ 409 `chua_gio_sat_ngay` (kèm các lượt chạm luật); không có ⇒ `null`.
 * Gọi ở MỌI cửa xác nhận TRƯỚC khi dựng lô (ruling R6: lô không lui khi `ORDER_CONFIRM` đổi 0 dòng), trên trạng thái SAU lệnh. Vế SQL cùng luật trong `ORDER_CONFIRM` là lớp chặn cuối.
 * Câu báo nêu ngày đón sớm nhất trong các lượt chạm luật. `bat` = công tắc ADR-0227 (Tắt ⇒ luôn `null`).
 */
export function chanChuaGioSatNgay(chang: readonly ChangXetChuaGio[], nowMs: number, phut: number, bat: boolean): Response | null {
  if (!bat) return null; // ADR-0227: công tắc «Chặn đơn chưa có giờ đón khi sát ngày đón» Tắt — `bat` là giá trị đọc MỘT lần của request, cùng giá trị truyền vào ?8 của `ORDER_CONFIRM`
  const cham = chang.filter((l) => changChuaGioVaoHanChot(l, nowMs, phut));
  if (cham.length === 0) return null;
  const ngay = cham.map((l) => (l.pickupDate ?? l.departDate)!).sort()[0]!;
  return json({ error: { code: "chua_gio_sat_ngay", message: cauChuaGioSatNgay(ngay), legs: cham.map((l) => ({ legId: l.id })) } } satisfies ChuaGioSatNgayBody, 409);
}

/**
 * Lô xác nhận THUA (`daXacNhan` false) → đọc lại để trả đúng lý do (không ghi nhật ký): đơn đã đổi trạng thái → RACED; chưa đủ chuyến → 409 `incomplete_trip`;
 * còn chặng dưới mốc chưa đặt gấp → 409 `short_notice_required`; còn lại (vừa có người sửa, khoá `updated_at`) → STALE.
 */
export async function chanDoanXacNhan(db: D1Database, i: { id: string; today: string; mocToiThieu: MocToiThieu; nowMs: number; chanChuaGio: boolean }): Promise<Response> {
  const now = await getMeta(db, i.id);
  if (!now || now.status !== "draft") return RACED();
  const stored = await getStoredServices(db, i.id);
  const missing = confirmGaps(stored.map((s) => ({ id: s.id, name: s.name, departDate: s.trip.departDate, pax: s.pax })), i.today);
  if (missing.length > 0) {
    return json({ error: { code: "incomplete_trip", message: "Chưa đủ thông tin chuyến để xác nhận đơn.", missing } } satisfies IncompleteTripBody, 409);
  }
  // ADR-0193 câu (ii): lô thua vì vế «lượt chưa giờ đã vào hạn chốt» (bị đua: lượt vừa đổi giữa lúc kiểm và lúc ghi) — báo đúng câu bằng cùng hàm thuần.
  const chuaGio = chanChuaGioSatNgay(changDangLuu(stored.map((s) => ({ departDate: s.trip.departDate, legs: s.legs }))), i.nowMs, i.mocToiThieu.phut, i.chanChuaGio);
  if (chuaGio) return chuaGio;
  const daDatGap = new Set((await legDatGapByOrder(db, i.id)).map((r) => r.id));
  const duoi = canhBaoMocCua(stored.flatMap((s) => s.legs), daDatGap, i.nowMs, i.mocToiThieu.phut);
  if (duoi.length > 0) {
    const legs = duoi.map((d) => ({ legId: d.legKey, phutConLai: d.phutConLai }));
    const message = "Có lượt đưa đón mà giờ đón đã qua hạn chốt — cần đặt gấp trước khi xác nhận.";
    return json({ error: { code: "short_notice_required", message, legs } } satisfies ShortNoticeRequiredBody, 409);
  }
  return STALE(); // vừa có người sửa / bổ sung xong (kể cả khoá phiên bản `updated_at` của câu xác nhận) — tải lại rồi bấm lại
}

// ---- Bước xác nhận đơn (Task 3.3, ADR-0136) — phần dùng chung giữa `index.ts` (`/status`, khoá khi chờ) và `xac-nhan-route.ts` ------------------------------------------
export const CAN_YEU_CAU = () => error(409, "confirm_request_required", "Đơn có dịch vụ cần xác nhận, hãy bấm Gửi kiểm vé.");
export const KHOA_KHI_CHO = () => error(409, "confirm_pending_locked", "Đơn đang chờ xác nhận, hãy Rút lại trước khi sửa.");

/**
 * Đ1: đơn này có PHẢI qua bước xác nhận không (cờ dịch vụ → cờ nhóm hiện hành → không cần, và chặng dưới mốc 6 giờ chưa đặt gấp). Đọc cờ HIỆN HÀNH lúc `nowMs`.
 * `moc` null (khung thử không tiêm / bảng rỗng) ⇒ không xét được phần chặng dưới mốc, coi là KHÔNG có — nơi gọi phải tự trả 503 khi việc của nó cần mốc.
 */
export async function tinhCanXacNhan(db: D1Database, order: DonXacNhan, moc: MocToiThieu | null, nowMs: number): Promise<{ can: boolean; vi: LyDoCanXacNhan[] }> {
  const ma = order.services.flatMap((s) => (s.catalogCode ? [s.catalogCode] : []));
  const [co, nhom] = await Promise.all([coHienHanh(db, new Date(nowMs).toISOString()), nhomTheoMa(db, ma)]);
  const coDichVu = new Map<string, boolean>();
  const coNhom = new Map<string, boolean>();
  for (const r of co) (r.scope === "SERVICE" ? coDichVu : r.scope === "GROUP" ? coNhom : new Map<string, boolean>()).set(r.code, r.required === 1);
  let duoiMoc = false;
  if (moc) {
    const daDatGap = new Set((await legDatGapByOrder(db, order.id)).map((r) => r.id));
    duoiMoc = canhBaoMocCua(order.services.flatMap((s) => s.legs), daDatGap, nowMs, moc.phut).length > 0;
  }
  const kq = canXacNhan({
    dichVu: order.services.map((s) => ({ ma: s.catalogCode, nhom: s.catalogCode ? (nhom.get(s.catalogCode) ?? null) : null })),
    coDichVu, coNhom, coChangDuoiMocChuaDatGap: duoiMoc,
  });
  return { can: kq.can, vi: kq.vi };
}

/**
 * ADR-0278 Đ1 mục 1.b: trong các mã dịch vụ `ma`, mã nào CẦN KIỂM VÉ theo cờ có hiệu lực lúc `luc` — cùng cách đọc của `tinhCanXacNhan` (dòng riêng của dịch vụ, rồi dòng của nhóm;
 * nhóm đọc theo xếp nhóm hiện hành). Chỉ phần cờ dịch vụ, không xét chặng dưới mốc.
 */
export async function maCanKiemVeLuc(db: D1Database, ma: readonly string[], luc: string): Promise<Set<string>> {
  if (ma.length === 0) return new Set();
  const [co, nhom] = await Promise.all([coHienHanh(db, luc), nhomTheoMa(db, [...ma])]);
  const coDichVu = new Map<string, boolean>();
  const coNhom = new Map<string, boolean>();
  for (const r of co) (r.scope === "SERVICE" ? coDichVu : r.scope === "GROUP" ? coNhom : new Map<string, boolean>()).set(r.code, r.required === 1);
  return new Set(ma.filter((m) => canXacNhan({ dichVu: [{ ma: m, nhom: nhom.get(m) ?? null }], coDichVu, coNhom, coChangDuoiMocChuaDatGap: false }).can));
}

/**
 * ADR-0154 Đ1.2: người lập giữ quyền Đối tác (kể cả lai) mà LƯỢT ĐẦU của một dịch vụ chọn Đón chưa có giờ ⇒ «Gửi đơn» luôn vào nhánh A (cờ «cần chốt giờ»). MỘT luật cho route Gửi đơn VÀ khối `xacNhan`
 * của chi tiết đơn (`canXacNhan`: trang đơn dựa vào đó để biết đơn nháp này thuộc diện phải chờ văn phòng, chưa có ảnh xác nhận). Không nằm trong `tinhCanXacNhan` (đơn văn phòng không đổi).
 */
export const canChotGioCuaNguoiLap = (nguoiLap: Pick<StaffProfile, "permissions">, services: DonXacNhan["services"]): boolean => holdsPartner(nguoiLap) && thieuGioChangDau(services).length > 0;

/**
 * Lý do của MỘT yêu cầu đang mở = lý do TÍNH ĐƯỢC (`tinhCanXacNhan`, theo cờ dịch vụ / mốc hôm nay) cộng `CHOT_GIO` khi yêu cầu mang cờ «cần chốt giờ» (ADR-0154 Đ1.2) và `PHI_DON` khi mang cờ «thiếu phí đưa đón» (Đợt C). Cờ là DỮ LIỆU CHỤP lúc
 * Gửi đơn — không tính lại theo giờ đang lưu, để người xét thấy lý do đúng như lúc người lập gửi. Dùng ở danh sách chờ và khối `xacNhan` của chi tiết đơn.
 */
export const viCuaYeuCau = (y: Pick<YeuCauRow, "pickup_time_required" | "transfer_fee_missing">, viTinh: readonly LyDoCanXacNhan[]): LyDoCanXacNhan[] => {
  const vi = [...viTinh];
  if (y.pickup_time_required === 1 && !vi.includes("CHOT_GIO")) vi.push("CHOT_GIO");
  // Đợt C, Task 4: cờ «thiếu phí đưa đón» CHỤP lúc Gửi đơn (nhánh A vì có chặng chưa tính được phí) — người xét thấy đúng lý do như lúc gửi; Còn vé vẫn chốt phí thật lúc xác nhận.
  if (y.transfer_fee_missing === 1 && !vi.includes("PHI_DON")) vi.push("PHI_DON");
  return vi;
};

/**
 * KHOÁ KHI CHỜ (Đ3): đơn nháp đang có yêu cầu xác nhận mở ⇒ người lập không sửa / xác nhận / huỷ được — phải Rút lại. Gọi ngay SAU cổng 404 của nháp (`ghiDuocNhap`)
 * ở mọi route ghi của người lập, TRƯỚC các 409 khác (nếu không ca "sửa khi chờ" thấy `use_order_form`). Đơn đã xác nhận / huỷ: không truy vấn.
 */
export async function khoaKhiCho(db: D1Database, orderId: string, status: OrderStatus): Promise<Response | null> {
  if (status !== "draft") return null;
  return (await yeuCauMoCuaDon(db, orderId)) ? KHOA_KHI_CHO() : null;
}

/**
 * Đ6: chi tiết đơn ĐANG CHỜ cho người xét duyệt KHÔNG phải người lập — bỏ SĐT, email, tên khách, ghi chú khách, ghi chú thanh toán (liên hệ người đặt vốn không nằm trong DTO này, chỉ có
 * `bookerName`). Dịch vụ, ngày, số khách, giờ đón, tiền giữ nguyên. Hành khách (họ tên, năm sinh) không bao giờ nằm trong DTO đơn — route `…/passengers` vẫn 404.
 * ADR-0154 Đ1.6: `cheGhiChu` (người lập đơn HIỆN GIỮ quyền Đối tác — `nguoiLapGiuDoiTac`) thì ghi chú từng dịch vụ đi qua `maskLongDigits` (đối tác hay dán SĐT khách vào ô ghi chú); đơn
 * của nhân viên công ty giữ nguyên chữ. Tham số BẮT BUỘC để hai nơi gọi (chi tiết đơn đang chờ, phản hồi đặt gấp của người xét) không quên tính cờ. Dựng đối tượng MỚI, không sửa `o`.
 */
export const catChoXetDuyet = (o: OrderDetailDto, tuyChon: { cheGhiChu: boolean }): OrderDetailDto => ({
  ...o,
  customerName: "", customerPhone: "", customerEmail: null, customerNote: null, paymentNote: null,
  services: tuyChon.cheGhiChu ? o.services.map((s) => ({ ...s, note: s.note === null ? null : maskLongDigits(s.note) })) : o.services,
});

/**
 * Khối `xacNhan` của `GET /api/orders/:id` (Task 3.5): giao diện KHÔNG suy ra «đang chờ», «cần xác nhận», «quyết định được» — máy chủ quyết theo người xem, cùng hàm với các route
 * (`tinhCanXacNhan`, `duocQuyetDinh`, `tuXacNhanNoiBo`). Chỉ cho đơn NHÁP và chỉ người liên quan (người lập; hoặc người giữ ô xét duyệt khi đơn đang chờ); còn lại null.
 * `canXacNhan` chỉ tính cho người lập. Không chứa dữ liệu khách.
 */
export async function xacNhanTrenDon(db: D1Database, i: { staff: StaffProfile; order: { id: string; staffId: string; status: OrderStatus }; moc: MocToiThieu | null; nowMs: number; banHang: Pick<BanHangNoi, "loiMoiMoCua"> }): Promise<XacNhanTrenDonDto | null> {
  if (i.order.status !== "draft") return null;
  const laNguoiLap = i.order.staffId === i.staff.id;
  const coQuyenXetDuyet = can(i.staff, "order.confirm.review");
  const y = await yeuCauMoCuaDon(db, i.order.id);
  if (!laNguoiLap && !(y && coQuyenXetDuyet)) return null;
  let canXN = false;
  let vi: LyDoCanXacNhan[] = [];
  const don = await findOrder(db, i.order.id);
  if (don) {
    const kq = await tinhCanXacNhan(db, don, i.moc, i.nowMs);
    vi = y ? viCuaYeuCau(y, kq.vi) : kq.vi;
    // ADR-0154 Đ1.2: cùng luật với route Gửi đơn — người lập giữ quyền Đối tác mà còn lượt thiếu giờ lượt đầu thì đơn phải chờ văn phòng. ADR-0258 Đ2: lượt mang chữ tạm ở nơi đón
    // không còn là lý do chờ (thay ADR-0221 Đ3).
    // ADR-0228 Đ3: cùng luật nhánh của route Gửi đơn (`diNhanhAViThieuGio`); chưa có hạn chốt (`moc` null) ⇒ coi như đã vào hạn — giữ đường an toàn «chờ văn phòng».
    const thieuGio = laNguoiLap && canChotGioCuaNguoiLap(i.staff, don.services);
    // ADR-0227: lượt sát hạn chốt chỉ «chặn» khi công tắc chặn Bật — đọc công tắc đó chỉ khi cần (thiếu giờ VÀ không cần giờ đang Bật), cùng luật với route Gửi đơn.
    const luc = new Date(i.nowMs).toISOString();
    const khongCan = thieuGio && (await docKhongCanGioDon(db, luc));
    const satHan = khongCan && (i.moc === null || chanChuaGioSatNgay(changDangLuu(don.services), i.nowMs, i.moc.phut, await docChanChuaGioSatNgay(db, luc)) !== null);
    const viThieuGio = thieuGio && diNhanhAViThieuGio(true, khongCan, satHan);
    canXN = laNguoiLap && (kq.can || viThieuGio);
  }
  // ADR-0142: cùng phép tính «lời mời còn ưu tiên của người KHÁC» với route `quyet-dinh` (một lần đọc, chỉ khi có yêu cầu mở).
  const loiMoi = y !== null ? await i.banHang.loiMoiMoCua(i.order.id) : null;
  const uuTienCuaNguoiKhac = loiMoi !== null && loiMoi.staffId !== i.staff.id && trangThaiLoiMoi({ hanIso: loiMoi.hanIso, nowMs: i.nowMs, xConHopLe: loiMoi.xConHopLe, daKhep: false }) === "UU_TIEN";
  const quyetDinhDuoc = y !== null && duocQuyetDinh({
    laNguoiLap, laNoiBo: !holdsPartner(i.staff) && !holdsIntern(i.staff), coQuyenXetDuyet,
    choTuXacNhan: laNguoiLap ? await tuXacNhanNoiBo(db, new Date(i.nowMs).toISOString()) : false,
    uuTienCuaNguoiKhac,
    laQuanTriHoacToanQuyen: passesAdminGate(i.staff), giuDoiTac: holdsPartner(i.staff),
  });
  return { yeuCau: y ? { id: y.id, guiLuc: y.submitted_at, hanLuc: y.deadline_at, quaHan: quaHanXacNhan(y.deadline_at, i.nowMs), vi } : null, canXacNhan: canXN, quyetDinhDuoc };
}
