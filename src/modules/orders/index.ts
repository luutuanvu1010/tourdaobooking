// Module orders — sổ đơn hàng (spec §2.1 order/order_service/order_item, §2.3 bất biến). Route: /api/orders*.
// Mọi nhân viên đang hoạt động xem được mọi đơn (§2.4-4); chỉ người lập đơn, người phụ trách đang mở của đơn (ADR-0009) hoặc admin được sửa/xác nhận/huỷ.
// "Người phụ trách" do module `dispatch` giữ: `orders` KHÔNG import `dispatch` mà hỏi qua `ctx.isAssigned(orderId)` (gốc lắp ráp tiêm — ADR-0007 điều 4(b)).
import { khongCoDuaDon } from "../../shared/order-view";
import { auditStatement, donDuocTraLai, getAuditTrail } from "../audit";
import { chupDon, docBangChoChup, laNguoiHuong, ngayBatDauApPhiDon, soKhachTinhHoaHong, type BanChup } from "../pricing";
import { ownerCompany } from "../parties";
import { taiKhoanTrongThungRac } from "../staff";
import type {
  CanhBaoMocDto, CatalogChangeDto, ChoChupBuResponse, ChupBuResponse, CatalogChangedBody, DashboardResponse, DongBoChuyenDto, DongLichSuSoKhachDto, DraftCountResponse, KhungGioDonResponse, MoneyEditResponse, MyAssignmentDto, NhapTayResponse, OrderDetailDto,
  OrderDetailResponse, OrderListResponse, MocToiThieuResponse, ThanhVienTrenDonDto, PhiDonApResponse, NguoiLapResponse, OrderResponse, PassengerListResponse, PaxCounts, PoolResponse,
  SuaSoKhachDichVuDto, StaffProfile, ThuongMaiResponse, TinhThuHoaHongResponse, TinhThuHoResponse,
} from "../../shared/contracts";
import type { NhapThanhVienResponse } from "../../shared/contracts";
import { UUID_RE, error, intParam, json, readJson, trangDon } from "../../shared/http";
import { CAU_DIEM_DEN_KHONG_CO, MA_DIEM_DEN_RE } from "../../shared/diem-den";
import { diemDenCoThat, diemDenMacDinh } from "../locations";
import { apCongTacAnKhach } from "../../shared/an-thong-tin-khach";
import { can, seesOnlyAssignedOrders, type PermissionHolder } from "../../shared/permissions";
import { laTaiKhoanDoiTac, lamThayBenDat, xemDuocPhieuCongNo } from "../../shared/cong-no-dai-ly";
import { cheDonLapGium, laBenDatCuaDon } from "../../shared/ben-dat-cua-toi";
import { keToanThuan } from "../../shared/no-doi-tac-ke-toan";
import { donDaiLyTrongTap, tongCongNoTruocSau } from "./gia-dai-ly";
import { CAU_CHUA_KIEM_DUOC_VE_DA_DUNG, CAU_DUOI_SO_VE_DA_DUNG, chanDoiTacHuy, chanDoiTacSuaSoKhach, dichLoiDuoiSoVeDaDung } from "../../shared/chan-doi-tac-huy";
import { duocGiaoTheoO, laVaChamOBanHang } from "../../shared/ban-hang-phu-trach";
import { route, type AppModule, type BanHangNoi } from "../../shared/router";
import { vnToday, vnWeekRange } from "../../shared/vn-date";
import { chiThaySoCanThu } from "../../shared/can-thu-khach";
import { boGiaCuaDon, boSoTienTrongLichSu, boSoTrongLoi, boTamTinh } from "../../shared/an-gia-hdv";
import { dauSoLucXacNhan } from "../../shared/so-luong-a";
import { CHU_SO_MOI } from "../../shared/so-luong-a-chu";
import { benDatChoTaiKhoan, benDatDoiTacBiCam, parseBooker, tuCachCuaDon, type BookerInput, type KetQuaChonTuCach, type TuCachDong } from "../../shared/booker";
import { docLocDon } from "../../shared/loc-don";
import { LOC_NHAP_TOI_DA_NGAY, LOC_NHAP_TOI_DA_UNG_VIEN, laDongNhapKeToan, soNgayKhoang } from "../../shared/nhap-ke-toan";
import { maDonTuNoiDung } from "../../shared/noi-dung-chuyen-khoan";
import { dungLichSuSoKhach } from "../../shared/lich-su-so-khach";
import { editablePaxCodesOf, effectiveMoney, effectiveSubtotal, planMoneyEdit, tienHieuLuc, type AdjustmentEntry } from "./money-adjustment";
import { phiTrongPhaiThuTheoCo } from "../../shared/phi-ben-dat";
import type { KetQuaPhiSo, VaoPhiSo } from "../../shared/phi-don-so-kieu";
import {
  type OrderMeta, type BookerWrite, addLeg, cauTienNhapSauPhi, cauTienXacNhanPhi, changeBooker, daXacNhan, soanDoiKhach, soanHuyDon, soanXacNhan, soanSuaChang, soanThayChang, thangCauDau, changeLeg, cocCuNhap, countDrafts, createOrder, effectivePax, findOrder, getDashboard, getDepartDates, getGiamGia, getLatestAdjustment, getMeta, getOrderRef, bookerLaDoiTacCuaDon, nextStamp,
  chayLoSuaSoKhach, demThanCu, getPhiChoHieuLuc, getServicesForSubtotal, getStoredPax, getStoredServices, type StoredServiceRow, insertMoneyAdjustment, listAdjustments, listOrderIds, listOrders, listPoolSources, updateDraftOrder, updateTrip,
} from "./repository";
import {
  legById, legDatGapByOrder, legLichChungNhapRows, legLichChungRows, legShortNotice, legTripRows, manualPolicy, manualPolicyInsert, khungGioDonTheoDiemDen, slotPolicyInsert, openLegsByOrders, orderContactRows, passengerRowsByOrders,
  servicePaxByIds, servicePaxByOrder, serviceChoVe, dichVuXacNhanTheoNgay, donXacNhanTheoMa as docDonXacNhanTheoMa, passengerInsertDriver, nguoiDaLapDon, type DauChepNhap, type DauDatGapMoi,
  dichVuTatDuaDon,
} from "./chang-hanh-khach-repo";
import { coVeTheoMa, nguonVeTheoMa } from "../catalog";
import type { NguonVe } from "../../shared/nguon-ve.ts";
import { benDatChoHauKiem, benDatHuong, checkinDangLuu, dongDuyetTraSau, chuAnhCuaDiemDen, diemDenCuaCacDon, diemDenCuaDon, mocTraSauCuaDon, nhapThanhVienCuaToChuc, tvLyDoTraLaiGanNhat, noiHanTraSauStatement, soHanhKhachDangLuu, tenHaiDiemDen, tienKhachUpdate } from "./chang-hanh-khach-repo";
import { CAU_LUI_HAN_CHO_VE, cauChoHauKiem, kiemNoiHan, laDoiTacTraSau, ngayCuaMoc, trangThaiHan } from "../../shared/tra-sau";
import { checkinTheoBenDat, traLucCheckinHopLe } from "../../shared/tra-luc-checkin";
import { checkinDichVuChoPhep, checkinDichVuRoutes } from "./checkin-dich-vu-route";
import { duocDuyetTraSau, duyetTraSauRoutes, maDonKhongDuyet, thayNguoiDuyet, theoDuyetTrenDon } from "./duyet-tra-sau-route";
import { khoaNoi } from "../../shared/khoa-noi";
import { CHIEU_LABEL, LY_DO_DAT_GAP, type LyDoDatGap } from "../../shared/chang-dua-don";
import { duoiMocKhiSua, nguongMocVn, type MocToiThieu } from "../../shared/moc-toi-thieu";
import { canhBaoMocCua, chepDatGapNhap, docDatGap, ghiDatGapNhatKy, lichSuTheoVai, type GiayDatGap, type XetDatGapSua } from "./dat-gap";
import { dongHienHanh, kiemHanhKhach, soKhachDoan } from "../../shared/hanh-khach";
import { thanhTienDong, type PaxCode } from "../../shared/order-lines";
import { cauKhongDoiDuocTrangThai } from "../../shared/order-status-label";
import { soNguoiChang, tongKhach } from "../../shared/so-nguoi-chang";
import { maskLongDigits } from "../../shared/text-guards";
import { CHUA_CO_NOI_DON, laNoiDonTam } from "../../shared/noi-don-tam";
import { doanSoKhach, ghepLyDo } from "../../shared/tin-doi-don";
import type { HanhDongDoiSoKhach } from "../../shared/audit-actions";
import { kiemCauLuuY, kiemDanhSachKhung, type KhungGio } from "../../shared/khung-gio-don";
import { canhBaoGiamGiaVuot, canhBaoKhuyenMai, docThanSuaSoKhach, duocSuaSoKhachVanPhong, soKhachTraTien } from "../../shared/so-khach-van-phong";
import { docLyDoHuy, docPhanLoai, nhanNhomHuy, type LyDoHuy } from "../../shared/ly-do-huy";
import { lyDoHienHanh, phanLoaiStatement } from "./huy-don-repo";
import { toPoolOrders } from "./pool";
import { soNguoiSauSuaKhach, type ChangSoNguoi } from "./dong-bo-chuyen-don";
import type { NoiChuyen } from "../../shared/dong-bo-chuyen";
import { CAU_X3_THUE_XE } from "../../shared/so-dai-ly-nhan";
import { lichSuChoDoiTac } from "../../shared/lich-su-doi-tac";
import { cheTienKhach, lichSuNoiBo } from "../../shared/lich-su-noi-bo";
import { apGhiTay, banChupTuDb, cheDoThuongMai, chuaCoBanChup, coDongVuotDon, coNguoiHuongDon, donChoTran, dongGhiTuChup, dungThuongMai, kiemGhiTayVoiBanChup, kiemThanGhiTay, moTaChup, moTaGhiTay, tongHoaHongDon, type PhanThuongMai } from "./thuong-mai";
import { banChupHienHanh, cauChupChuoi, cauDoiMocSauGhiTay, cauGhiTayKemPax, cauKhoaChupBu, demBanChup, donChoChupBu, kemTangMuaVu, laDichVuThueXe, laNhaCungCap, tangMuaVuTheoDichVu, tenHoSo } from "./thuong-mai-repo";
import { laThanDonCu, laThanTripCu } from "./than-cu";
import { chupThuTheoThan, dungTinhThu, phanTourDaoCuaThan, soDoTraSauKhiLuu } from "./tinh-thu";
import { congThuHoKhiLuu, loiTienKhach } from "./thu-ho";
import { MA_HOI_TIEN_KHACH, docThuHo, moTaSuaTienKhach, phanTourDao, thuHoDienSan, xetSuaTienKhach, type HaiSoCuaKhach, type HoiTienKhachDto } from "../../shared/tien-khach";
import { canhBaoGiamGiaDon, cauDoiBenDatVuotHoaHong, duocNhapTay, holdsPartner, lyDoKhongNhapTay, manualFreezeViolation, viPhamGiaDanhMuc, viPhamTranGiamGia } from "./price-guards";
import { NHAN_LY_DO_TRA_LAI, laMaLyDoTraLai } from "../../shared/to-chuc";
import { chiNguoiLapGhiNhap, donDaGuiLen, ketQuaXemDon, quanLyThayNhapThanhVien, thanhVienCungToChucXemDonNguoiKhac, type CheDoThanhVien, type NgoaiLeToChuc } from "../../shared/xem-don-nhap";
import { canTransition, coPhiDonKieuCu, coPhiDonTrongThan, docDiemDen, hasHandlerPick, kiemDichVuCuaThan, parseBanHangMoi, parseHandlerPick, validateBookerChange, validateOrder, type Failure, type OrderStatus, type ValidOrder } from "./rules";
import { doiTayTheoThan, moTaPhiDonNhatKy, tomTatTuKetQua, type PhiNhap, type TomTatPhi } from "./phi-don-don";
import {
  keHoachChangTrip, kiemNhomChoPhepDuaDon, loadOrderView, passengerList, planAddLeg, planCloseLeg, planEditLeg, planPassengerChange, planPaxOverrideNhap, planReplaceLeg, resolveBooker, resolveLegPlaces, laLoiDuaHoSo, type NguoiGhiBenDat, type ResolvedBooker,
  validationContext, diemDenChoLenh, cauPhiNhap, congPhiVaoDon, dichVuDangLuuChoPhi, dichVuNhapChoPhi, docPhiDaLuu, idChangMoi, tinhPhiNhap,
  type OrderValidationContext,
} from "./service";
import { CAU_CHUA_GAN_HO_SO, CAU_CHUA_GAN_HO_SO_VAN_PHONG, cauVuotTong, docLoiKhai, nhanSoKhai, vuotTong } from "../../shared/dat-coc-truoc";
import type { ChanKhaiLai } from "../../shared/dat-coc-kieu";
import { CAN_YEU_CAU, CAU_LUU_THIEU_DOI_TAC, GIA_DANH_MUC, MOC_CHUA_CO, dauSoDuKienCuaLenh, kemMocNhap, mocSoLuongAChoLenh, nhapTheoLuatSoMoi, NOT_ACTING_FOR_ORG, RACED, chanGhiNhap, conThayMatToChuc, quyenGhiNhap, STALE, BAN_CU, TRANSFER_DISABLED, TRANSFER_FEE_NOT_ALLOWED, TRAN_GIAM_GIA, catChoXetDuyet, chanChuaGioSatNgay, chanDoanXacNhan, changDangLuu, chayLoNoiChuyen, cocChoXacNhan, dichLoiXacNhan, kemChupXacNhan, khoaKhiCho, kiemCongXacNhan, laThuaChotPhiDon, nguoiLapLaNguoiBam, phiSoChoLenh, tienChoHoaHong, tinhCanXacNhan, xacNhanTrenDon, type KetQuaLenhDon } from "./xac-nhan-chung";
import { PHAI_GUI_DON, phaiGuiDon, xacNhanRoutes } from "./xac-nhan-route";
import { thanhVienRoutes } from "./thanh-vien-route";
import { congHuyNhieuDon, laChanTienHuyNhieu, nhapThungRacChoToanQuyen, thungRacRoutes, xetDonDaXoa } from "./thung-rac-route";
import { xoaHanRoutes } from "./xoa-han-route";
import { congCungMua, congLuatBan, congNgungBanNgay } from "./cong-ban";
import { congDoiBenDatTraSau, congHuyTraSau, congSuaTangTraSau, congTraSauKhiLuu, dichLoiLoHuy, dichLoiTraSau, VE_CHUA_SOAN_DUOC, type HamNoTraSau, type HamTraSau, type NguoiGuiTraSau } from "./tra-sau-cong";
import { thanLapDonKhiAn, thanNhapKhiAn, type AnKhach } from "./an-thong-tin-khach";
import { apTruongDichVu, boHanhKhachKhiAn, thanKhiAnTruong, thieuBatBuoc, traDichVu, truongTaoDon } from "./an-truong-giao-dien";
import { thanKhiKhongNhapNoiDon } from "./noi-don-doi-tac";
import { anKhachBat, cauGhiNguoiMoi, docChanChuaGioSatNgay, docHienODatCoc, docKhongNhapHanhKhach, docMienDuTen, haiSoDangLuu, loiKhaiDangLuu, nguoiDuocMoiCuaDon, nguoiLapGiuDoiTac, soKhaiCuaDoiTac, quyenMoCuaNguoiLap, thongTinKhachDangLuu, tuyChonDangLuu, yeuCauMoCuaDon, nhapDangChoCuaBen } from "./xac-nhan-repo";
import { cauKhepLoiMoi, docKhungGio, soanGhiNhan } from "./ban-hang-ghi-nhan";
import { describeTripUpdates, giaiOPhuNhap, validateTripUpdate } from "./service-rules";

/** `soNguoi` (ADR-0104 Đ2 điểm gọi 4): số người hiệu lực của chặng trước / sau — chỉ khi lệnh đụng số người chiều về. */
type LenhChang = { res: Response } | { sua: Parameters<typeof changeLeg>[4] | null; soNguoi?: { truoc: number; sau: number } };

const FORBIDDEN = () => error(403, "forbidden", "Chỉ người lập đơn, Hướng dẫn viên của đơn hoặc quản trị viên mới được thay đổi đơn này.");
const CANNOT_CREATE = () => error(403, "forbidden", "Tài khoản này không được lập đơn.");

/**
 * Câu nhật ký phí đưa đón của lần lập / lưu nháp / đổi bên đặt (ADR-0218 Đ1.7): mỗi lượt đón có phí — số cũ (dòng đã lưu theo id chặng) so với số sẽ ghi (nguồn, tên chương trình, lý do đổi — qua `maskLongDigits`).
 * Chỉ khi phí đang áp (chưa áp thì không dòng nào được ghi, không có gì để nói). Không tên khách.
 */
function nhatKyPhiDon(phi: PhiNhap, services: readonly ValidOrder["services"][number][], daLuu: ReadonlyMap<string, TomTatPhi>): string | null {
  if (!phi.apDung) return null;
  return moTaPhiDonNhatKy(services.flatMap((s, i) => s.legs.flatMap((l, j) => {
    const moi = phi.chiTiet.get(`${i}|${j}`);
    return moi ? [{ chieu: l.direction, tenDichVu: s.name, cu: l.id !== null ? (daLuu.get(l.id) ?? null) : null, moi: tomTatTuKetQua(moi) }] : [];
  })));
}
/** Chọn người phụ trách lúc lập đơn cần `dispatch.assign` trên đơn của chính mình (ADR-0030 S20-4, G4) — Thực tập, Đối tác không có. */
const CANNOT_PICK_HANDLER = () => error(403, "forbidden", "Tài khoản này không được chọn người phụ trách khi lập đơn. Bỏ chọn hướng dẫn viên rồi lưu lại.");
/** Từ chối XEM (đơn, tiền, liên hệ khách — ADR-0019 điều 2): không cắt bớt trường, trả 403 cả phản hồi. */
const FORBIDDEN_VIEW = () => error(403, "forbidden", "Tài khoản này không được xem thông tin này.");
const NOT_FOUND = () => error(404, "not_found", "Không tìm thấy đơn.");
/**
 * ADR-0135 Đ1: MỘT chỗ canh đường ĐỌC một đơn (thay cho `if (!can(order.view)) …`). `coQuyenXem` = `can(order.view, scope)`. Trả `null` khi xem được; không thì Response từ chối:
 * đơn nháp của người khác → 404 (không dò được); đơn đã xác nhận / huỷ giữ nguyên hành vi cũ (chỉ-HDV không phụ trách → 404, còn lại 403 do `quaFORBIDDEN`).
 * `xet` (ADR-0136 Đ6): chỉ route chi tiết đơn truyền thật (`dangCho` = nháp có yêu cầu mở, `xetDuyetDuoc` = ô `order.confirm.review`); các route khác giữ false ⇒ đơn chờ vẫn 404 với người xét duyệt (hành khách, biên nhận, QR).
 */
function tuChoiXem(staff: PermissionHolder & { id: string }, o: { status: OrderStatus; staffId: string }, coQuyenXem: boolean, quaFORBIDDEN: () => Response, xet: { dangCho: boolean; xetDuyetDuoc: boolean; quanLyBenDat?: boolean; ngoaiLeToChuc?: NgoaiLeToChuc; nhapThungRacToanQuyen?: boolean } = { dangCho: false, xetDuyetDuoc: false }): Response | null {
  const kq = ketQuaXemDon({ coQuyenXem, status: o.status, laNguoiLap: o.staffId === staff.id, dangCho: xet.dangCho, xetDuyetDuoc: xet.xetDuyetDuoc, quanLyBenDat: xet.quanLyBenDat, ngoaiLeToChuc: xet.ngoaiLeToChuc, nhapThungRacToanQuyen: xet.nhapThungRacToanQuyen, chiXemDonDuocGiao: seesOnlyAssignedOrders(staff) });
  return kq === "ok" ? null : kq === "404" ? NOT_FOUND() : quaFORBIDDEN();
}
/**
 * Chủ duyệt 17/11/2026 (Q3; ADR-0213 mục «Xem»): một lần ĐỌC đơn đã bị từ chối 403 ⇒ đổi thành 404 khi người xem là thành viên cùng tổ chức của đơn thành viên khác lập (luật thuần
 * `thanhVienCungToChucXemDonNguoiKhac`). Chỉ đổi mã từ chối, không bao giờ cho xem. Không giữ quyền Đối tác ⇒ false, không truy vấn. Dùng chung cho billing / receipt (qua index).
 */
export async function donThanhVienCungToChuc(db: D1Database, staff: PermissionHolder & { id: string }, orderId: string, tuCachCuaToi: () => Promise<readonly { partyId: string; laToChuc: boolean; loai?: string }[]>): Promise<boolean> {
  if (!holdsPartner(staff)) return false;
  const meta = await getMeta(db, orderId);
  if (!meta || meta.actingLinkKind !== "MEMBER" || meta.staffId === staff.id) return false;
  // Vòng sửa cuối (m-a): chỉ tổ chức người xem là THÀNH VIÊN (liên kết «Thành viên của» — `loai` MEMBER); người quản lý giữ mã từ chối cũ (lời chủ duyệt Q3 chỉ nói thành viên).
  const toChuc = (await tuCachCuaToi()).filter((t) => t.laToChuc && t.loai === "MEMBER").map((t) => t.partyId);
  return thanhVienCungToChucXemDonNguoiKhac({ laNguoiLap: false, actingLinkKind: meta.actingLinkKind, toChucCuaDon: meta.actingPartyId, toChucCuaToi: toChuc });
}
/**
 * ADR-0243 Đ2: trong các người hưởng của một đơn, những hồ sơ mà người gọi ĐANG là người quản lý có hiệu lực (`ctx.laQuanLyCuaBen`, MỘT định nghĩa Đ2.8). Không giữ quyền Đối tác ⇒ [] ngay;
 * bỏ qua null, hồ sơ của chính người gọi, và trùng lặp. Chỉ tham số của `cheDoThuongMai` — không phải cờ của `can`.
 */
async function quanLyCuaCacBen(staff: Pick<StaffProfile, "partyId" | "permissions">, nguoiHuong: readonly (string | null)[], laQuanLyCuaBen: (p: string | null) => Promise<boolean>): Promise<string[]> {
  if (!holdsPartner(staff)) return [];
  const khac = [...new Set(nguoiHuong.filter((b): b is string => b !== null && b !== staff.partyId))];
  const kq = await Promise.all(khac.map((b) => laQuanLyCuaBen(b)));
  return khac.filter((_, i) => kq[i]);
}
/**
 * ADR-0213 Đ5 (mốc B1 Task 12): cờ `quanLyBenDat` của đường ĐỌC một đơn — người gọi là người quản lý có hiệu lực của bên đặt (`ctx.laQuanLyCuaBen`, gốc lắp ráp tiêm) VÀ đơn đã gửi lên Tour Đảo
 * (`donDaGuiLen`: đã xác nhận / huỷ / nháp đang chờ). Người lập, tài khoản không giữ quyền Đối tác ⇒ false KHÔNG truy vấn. `dangCho` = nháp của người khác đang có yêu cầu mở (đọc khi cần).
 */
async function coQuanLyBenDat(db: D1Database, staff: PermissionHolder, o: { id: string; status: OrderStatus; staffId: string; bookerPartyId: string | null }, laQuanLyCuaBen: (p: string | null) => Promise<boolean>): Promise<{ quanLyBenDat: boolean; dangCho: boolean }> {
  if (o.staffId === staff.id || !holdsPartner(staff) || o.bookerPartyId === null) return { quanLyBenDat: false, dangCho: false };
  const dangCho = o.status === "draft" && (await yeuCauMoCuaDon(db, o.id)) !== null;
  if (!donDaGuiLen({ status: o.status, coYeuCauMo: dangCho })) return { quanLyBenDat: false, dangCho };
  return { quanLyBenDat: await laQuanLyCuaBen(o.bookerPartyId), dangCho };
}
/**
 * ADR-0271 Đ2: tài khoản Đối tác mở được phiếu công nợ của đơn đứng tên TỔ CHỨC này không — người quản lý có hiệu lực (mọi đơn của tổ chức), hoặc người ĐANG gắn với tổ chức
 * trên đơn CHÍNH MÌNH lập. Tính mỗi lần gọi (rời tổ chức là hết). Bên đặt là chính mình / không giữ quyền Đối tác ⇒ false, không truy vấn (đường khác lo). Chỉ trả lời «xem phiếu»,
 * KHÔNG thay cho `order.view`. MỘT hàm cho chi tiết đơn, route phiếu (receipt) và ảnh biên lai khoản nộp (billing).
 */
export async function xemPhieuToChuc(
  staff: PermissionHolder & { id: string; partyId: string | null }, o: { staffId: string; bookerPartyId: string | null },
  q: { laQuanLyCuaBen: (p: string | null) => Promise<boolean>; tuCachCuaToi: () => Promise<readonly { partyId: string; laToChuc: boolean }[]> },
): Promise<boolean> {
  if (!holdsPartner(staff) || o.bookerPartyId === null || o.bookerPartyId === staff.partyId) return false;
  if (await q.laQuanLyCuaBen(o.bookerPartyId)) return true;
  return o.staffId === staff.id && (await q.tuCachCuaToi()).some((t) => t.laToChuc && t.partyId === o.bookerPartyId);
}
/**
 * ADR-0213 Đ8 (Task 16): dữ kiện ngoại lệ có tên cho đường ĐỌC một nháp — chỉ nháp tư cách tổ chức của THÀNH VIÊN lúc lập (acting_link_kind MEMBER, R10), người gọi không phải người lập, giữ
 * quyền Đối tác. Ngoài ca đó ⇒ undefined KHÔNG truy vấn (luật ADR-0135 nguyên vẹn).
 */
async function ngoaiLeNhapThanhVien(
  db: D1Database, staff: PermissionHolder & { id: string }, o: { id: string; status: OrderStatus; staffId: string; bookerPartyId: string | null },
  laQuanLyCuaBen: (p: string | null) => Promise<boolean>, cheDoThanhVien: (org: string) => Promise<CheDoThanhVien>,
): Promise<NgoaiLeToChuc | undefined> {
  if (o.status !== "draft" || o.staffId === staff.id || !holdsPartner(staff)) return undefined;
  const meta = await getMeta(db, o.id);
  if (!meta || meta.actingLinkKind !== "MEMBER" || meta.actingPartyId === null || meta.actingPartyId !== o.bookerPartyId) return undefined;
  const [laQuanLyCoHieuLuc, cheDo] = await Promise.all([laQuanLyCuaBen(meta.actingPartyId), cheDoThanhVien(meta.actingPartyId)]);
  return { laQuanLyCoHieuLuc, nguoiLapLaThanhVienLucLap: true, cheDo, dangChoQuanLy: meta.dangChoQuanLy };
}
/**
 * Task 17 (giao diện B2): khối CHỈ ĐỌC cho trang đơn — nháp tư cách tổ chức của THÀNH VIÊN (acting_link_kind MEMBER). Người lập (thành viên) và người quản lý đang thay nháp (ngoại lệ có
 * tên đã qua) nhận trạng thái chờ + chế độ; mọi người khác / đơn khác ⇒ null. Không thêm quyền: giao diện chỉ ẩn / hiện nút, máy chủ kiểm lại ở từng route.
 * Task 18 (1c): `rutDuoc` = route «Rút lại» (`rut-xac-nhan`) sẽ nhận người xem — tính bằng CHÍNH cổng của route (`quyenGhiNhap` với người mở yêu cầu, ô `order.modify` theo chủ nháp, chưa
 * Đã giao, chủ nháp là người xem). Người quản lý đã gửi lên ở «Soạn và gửi» không còn ngoại lệ có tên (dòng chờ đã đóng) nhưng vẫn nhận khối khi cờ đúng — để có chỗ hiện nút.
 */
async function thanhVienTrenDon(
  db: D1Database, staff: StaffProfile, o: { id: string; status: OrderStatus; staffId: string }, ngoaiLe: NgoaiLeToChuc | undefined, thayNhap: boolean,
  q: { cheDoThanhVien: (org: string) => Promise<CheDoThanhVien>; laQuanLyCuaBen: (p: string | null) => Promise<boolean>; benDangThayMat: (t: unknown) => Promise<KetQuaChonTuCach>; assigned: boolean },
): Promise<ThanhVienTrenDonDto | null> {
  if (o.status !== "draft" || !holdsPartner(staff)) return null;
  const [y, meta] = await Promise.all([yeuCauMoCuaDon(db, o.id), getMeta(db, o.id)]);
  // `choVanPhong`: người quản lý đã «Gửi đơn» và yêu cầu xác nhận đang chờ văn phòng — không còn nút gửi người quản lý / Gửi đơn / sửa / huỷ cho ai trong hai người (máy chủ 409).
  const choVanPhong = y !== null;
  if (!meta || meta.actingLinkKind !== "MEMBER" || meta.actingPartyId === null) return null;
  const rutDuoc = await (async (): Promise<boolean> => {
    if (!y || y.submitted_by !== staff.id || o.staffId === staff.id || meta.deliveredAt) return false;
    const quyen = await quyenGhiNhap(meta, staff, { benDangThayMat: q.benDangThayMat, laQuanLyCuaBen: q.laQuanLyCuaBen }, () => error(404, "not_found", ""), { yeuCauMoBoi: y.submitted_by });
    return !("chan" in quyen) && quyen.chuNhap === staff.id && can(staff, "order.modify", { ownerId: quyen.chuNhap, assigned: q.assigned });
  })();
  if (thayNhap && ngoaiLe) return { dangCho: ngoaiLe.dangChoQuanLy, cheDo: ngoaiLe.cheDo, quanLyThay: true, choVanPhong, rutDuoc };
  if (rutDuoc) return { dangCho: false, cheDo: await q.cheDoThanhVien(meta.actingPartyId), quanLyThay: true, choVanPhong, rutDuoc };
  if (o.staffId !== staff.id) return null;
  const [cheDo, maTraLai] = await Promise.all([q.cheDoThanhVien(meta.actingPartyId), tvLyDoTraLaiGanNhat(db, o.id)]);
  // Kiểm toàn mốc B2 (I-B): nhãn lý do trả lại chỉ cho NGƯỜI LẬP (nhãn tiếng Việt, không mã thô).
  return { dangCho: meta.dangChoQuanLy, cheDo, quanLyThay: false, choVanPhong, rutDuoc: false, lyDoTraLai: laMaLyDoTraLai(maTraLai) ? NHAN_LY_DO_TRA_LAI[maTraLai] : null };
}
/** ADR-0135 Đ2: MỘT chỗ canh đường GHI của đơn nháp — chỉ người lập (luật thuần `chiNguoiLapGhiNhap`); người khác nhận 404 như đơn không tồn tại. */
const ghiDuocNhap = (meta: { status: OrderStatus; staffId: string }, staff: { id: string }): boolean => chiNguoiLapGhiNhap({ status: meta.status, laNguoiLap: meta.staffId === staff.id });
/** Ghi mức hoa hồng tay (sổ đại lý đợt 1): chỉ Kế toán, Quản trị, Toàn quyền; không bao giờ cho tài khoản có quyền Đối tác. */
const FORBIDDEN_TERMS = () => error(403, "forbidden", "Chỉ Kế toán, Quản trị hoặc Quản trị hệ thống mới sửa được hoa hồng, nhà cung cấp.");
/** «Chụp bù» (sổ đại lý đợt 2): cùng ô `order.terms.override` và cùng luật không cho tài khoản có quyền Đối tác với ghi mức tay. */
const FORBIDDEN_CHUP_BU = () => error(403, "forbidden", "Chỉ Kế toán, Quản trị hoặc Quản trị hệ thống mới lấy được hoa hồng theo bảng mức.");
const NOT_EDITABLE = () => error(409, "not_editable", "Chỉ sửa được đơn chưa xác nhận. Muốn đổi đơn đã xác nhận, hãy huỷ và tạo đơn mới.");
const CANCELLED = () => error(409, "not_editable", "Đơn đã huỷ, không sửa được.");
/** Sổ tiền lượt 1 (ADR-0025 đ5): đơn đã "Đã giao – đã thu đủ" bị khoá — mọi route ghi từ chối SỚM bằng câu tiếng Việt (trigger 0044 là lưới cuối). */
/** ADR-0283 Đ9: ở đơn theo luật sổ mới «Sửa khoản thu đã ghi» không dùng được sau bước chốt nên câu trỏ sang yêu cầu điều chỉnh; đơn khác giữ câu cũ. */
const DA_GIAO = (don: { soLuongA: boolean | null }) => error(409, "order_delivered", `Đơn đã ở bước Đối tác đã trả đủ: không sửa, huỷ hay đổi người phụ trách được nữa. ${don.soLuongA === true ? CHU_SO_MOI.sauChotDuongSua : "Sai sót thì Kế toán dùng “Sửa khoản thu đã ghi”."}`);
/** ADR-0063 D1: văn phòng sửa số khách — ô `order.money.edit` KHÔNG ngữ cảnh "đang phụ trách" (Bán hàng chỉ đơn mình lập; HDV dùng "Việc của tôi"). */
const MONEY_EDIT_FORBIDDEN = () => error(403, "forbidden", "Chỉ người lập đơn (Bán hàng), Kế toán, Quản trị hoặc Quản trị hệ thống mới sửa được số khách của đơn này.");
const MONEY_EDIT_DRAFT = () => error(409, "use_order_form", "Đơn nháp: sửa số khách ngay trong form đơn.");
/** ADR-0047 Ruling R1: chặng / danh sách khách của ĐƠN NHÁP đi trong thân `POST/PUT /api/orders`; route riêng chỉ nhận đơn đã xác nhận. */
const USE_ORDER_FORM = () => error(409, "use_order_form", "Đơn nháp: sửa đưa đón và danh sách hành khách ngay trong form đơn.");
const LEG_NOT_FOUND = () => error(404, "leg_not_found", "Không tìm thấy lượt đưa đón của đơn này.");
const LEG_CLOSED = (message = "Lượt đưa đón này đã bỏ — không sửa được.") => error(409, "leg_closed", message);
const CANNOT_WRITE_PASSENGERS = () => error(403, "forbidden", "Tài khoản này không được nhập danh sách hành khách của đơn này.");
/** ADR-0054 D10.3 (Q-L4-B "Chỉ văn phòng"): số người chiều về chỉ người qua ô `order.trip.edit` đổi — kể cả khi lập / lưu nháp. */
const CANNOT_PAX_OVERRIDE = () => error(403, "forbidden", "Chỉ văn phòng đổi được số người chiều về.");

/**
 * Lập / lưu nháp (kế hoạch ô mới Task 3.3): giải hai ô phụ của chặng (`giaiOPhuNhap` — khoá vắng = chép giá trị đang lưu) rồi hỏi `order.trip.edit` khi số người
 * chiều về ĐỔI (403, trước khi ghi) và L-R1 (400). Trả dịch vụ đã giải.
 */
function oPhuNhap(
  staff: PermissionHolder, scope: { ownerId: string; assigned: boolean }, order: ValidOrder, storedLegs: readonly { id: string; flightCode: string | null; paxOverride: number | null; exclusiveVehicle: boolean; minVehicleSeats: number | null }[],
): { ok: true; value: ValidOrder } | { ok: false; res: Response } {
  const g = giaiOPhuNhap(order.services, storedLegs);
  if (g.doiSoNguoi && !can(staff, "order.trip.edit", scope)) return { ok: false, res: CANNOT_PAX_OVERRIDE() };
  if (g.vuot) return { ok: false, res: error(400, "invalid_input", g.vuot) };
  return { ok: true, value: { ...order, services: g.services } };
}
/** ADR-0049 D3 + ADR-0107 ý (i): đặt gấp chặng dưới mốc — Bán hàng, Quản trị, Toàn quyền (ô `order.leg.short_notice`). */
const CANNOT_SHORT_NOTICE = () => error(403, "forbidden", "Bạn không có quyền đặt gấp lượt đưa đón.");
/** I14 (Q3 chủ): sửa / thêm / thay chặng đơn ĐÃ XÁC NHẬN dưới mốc cần lý do đặt gấp trong CHÍNH lệnh (ô `order.leg.short_notice` — ADR-0107: cả Bán hàng). */
const SUA_DUOI_MOC = () => error(409, "short_notice_required", "Lượt đưa đón có giờ đón đã qua hạn chốt — cần kèm lý do đặt gấp.");
/** ADR-0107 ý (ii): lệnh kèm lý do đặt gấp mà không chặng nào của lệnh dưới mốc (cũ lẫn mới) — kể cả Quản trị, Toàn quyền. Không ghi gì. */
const KHONG_CAN_DAT_GAP = () => error(409, "short_notice_not_needed", "Lượt đưa đón chưa qua hạn chốt — không cần đặt gấp.");

// Kiểu `GiayDatGap` / `XetDatGapSua` nay ở `dat-gap.ts` (ADR-0154 Đ1.4); hàm DỰNG dấu vẫn chỉ là `xetDatGapSua` dưới đây.
const KHONG_LY_DO: GiayDatGap = { lyDo: null, dauCho: () => null };

/**
 * MỘT chỗ canh đặt gấp (ADR-0049 I14 + ADR-0107 — SÁU cửa: nút Đặt gấp, sửa / thêm / thay chặng, `PUT …/trip`, và (ADR-0154 Đ1.4) `datGap` theo từng lượt của Còn vé, route `xac-nhan-route.ts`
 * nhận hàm này qua `xacNhanRoutes(xetDatGap)`). `duoiMoc` = cổng của lệnh do nơi gọi tính
 * bằng `duoiMocKhiSua` (nút: giờ hiện tại; sửa / thay: giờ cũ hoặc mới; thêm: giờ mới; `PUT …/trip`: một chặng bất kỳ của lệnh). Thân CÓ `datGap`: ô
 * `order.leg.short_notice` (403) → lý do hợp lệ (400) → cổng sai → 409 `short_notice_not_needed`. VẮNG: cổng đúng → 409 `short_notice_required`; sai → không lý
 * do, không dấu. CHỖ DUY NHẤT dựng dấu mới (`DauDatGapMoi`, số phút = mốc hiện hành) — bài tĩnh ở dat-gap-sat-gio.test.ts khoá chỗ ép kiểu.
 */
function xetDatGapSua(
  staff: PermissionHolder & { id: string }, body: unknown, duoiMoc: boolean, moc: MocToiThieu, nowMs: number,
): { ok: true; value: GiayDatGap } | { ok: false; res: Response } {
  const raw = body !== null && typeof body === "object" && !Array.isArray(body) ? (body as Record<string, unknown>).datGap : undefined;
  if (raw === undefined || raw === null) return duoiMoc ? { ok: false, res: SUA_DUOI_MOC() } : { ok: true, value: KHONG_LY_DO };
  if (!can(staff, "order.leg.short_notice")) return { ok: false, res: CANNOT_SHORT_NOTICE() };
  const d = docDatGap(raw);
  if (!d.ok) return { ok: false, res: error(400, "invalid_input", d.message) };
  if (!duoiMoc) return { ok: false, res: KHONG_CAN_DAT_GAP() };
  const dau = { lyDo: d.value.lyDo, ghiChu: d.value.ghiChu, by: staff.id, at: new Date(nowMs).toISOString(), phut: moc.phut } as DauDatGapMoi;
  return { ok: true, value: { lyDo: d.value.lyDo, dauCho: (moi) => (duoiMocKhiSua(null, moi, nowMs, moc.phut) ? dau : null) } };
}
/** Chủ H4 / N-14: người xem thấy ĐỦ dấu đặt gấp (lý do, người duyệt, lúc, ghi chú) hay chỉ cờ — MỘT câu hỏi bảng quyền cho mọi phản hồi chi tiết đơn. */
const xemDuDatGap = (staff: PermissionHolder): boolean => can(staff, "order.leg.short_notice.view");
/** Đuôi nhật ký " · đặt gấp: <nhãn lý do>" (ADR-0062 — khuôn không đổi) theo LÝ DO của lệnh (G16), không theo dấu. */
const kemDatGap = (detail: string, lyDo: LyDoDatGap | null) => (lyDo ? `${detail}${ghiDatGapNhatKy(LY_DO_DAT_GAP[lyDo])}` : detail);

/** Tài khoản Đối tác chưa gắn hồ sơ: không có hồ sơ nào để ghi làm bên đặt (sổ đại lý đợt 1) hoặc để hiện tên trên biên nhận (công tắc «Ẩn thông tin khách» BẬT, ADR-0154 Đ2.3). */
const KENH_THU_CHUA_DOC = () => error(503, "kenh_thu_chua_doc_duoc", "Chưa đọc được cài đặt kênh thu của đối tác — thử lại sau hoặc báo người phụ trách hệ thống.");
const PARTNER_NO_PARTY = () => error(409, "partner_no_party", "Tài khoản đối tác chưa gắn hồ sơ — nhờ văn phòng");
/**
 * ADR-0159 Đ1 mục 1, 4 + ADR-0274 Đ1: cổng số khai lúc LẬP / LƯU. Người giữ quyền Đối tác: «Khách đặt cọc cho đối tác» (theo công tắc ADR-0236). Người lập còn lại (văn phòng):
 * «Khách thanh toán trước» — không theo công tắc, gửi 0 là xoá số. Trả số SẼ lưu: `null` = giữ số đang lưu (thân không có khoá — trình duyệt còn bản cũ). Tổng là tổng sau giảm của thân này.
 * Chưa gắn hồ sơ khai > 0 ⇒ 409 (`partner_no_party` / `staff_no_party`): lúc xác nhận khoản thu cần hồ sơ người thu.
 */
async function congLoiKhaiKhiLuu(staff: StaffProfile, gui: number | null, dangLuu: number, tong: number, chanKhaiLai: (id: string) => Promise<ChanKhaiLai>, hienODatCoc: () => Promise<boolean>,
  /** ADR-0284 Đ8 mục 6: nháp theo luật sổ mới thì số khai không vào sổ nên không tính hai lần được — bỏ chặn khai lại (ADR-0159 Đ2 mục 1). Chỉ hỏi khi sắp chặn. */
  theoLuatSoMoi: () => Promise<boolean>,
): Promise<{ loi: Response } | { giaTri: number | null }> {
  const laDoiTac = holdsPartner(staff);
  // ADR-0236 Đ1: công tắc «Ô khách đặt cọc cho đối tác» Tắt ⇒ lời khai MỚI > 0 bị từ chối rõ (không lặng lẽ bỏ số); không gửi khoá / gửi 0 ⇒ giữ số đang lưu như ADR-0225 Đ1 mục 5. Chỉ đọc công tắc khi cần.
  if (laDoiTac && gui !== null && gui > 0 && !(await hienODatCoc())) return { loi: O_DAT_COC_DANG_TAT() };
  const giaTri = gui;
  const seLuu = giaTri ?? dangLuu;
  if (seLuu === 0) return { giaTri };
  if (giaTri !== null && staff.partyId === null) return { loi: error(409, laDoiTac ? "partner_no_party" : "staff_no_party", laDoiTac ? CAU_CHUA_GAN_HO_SO : CAU_CHUA_GAN_HO_SO_VAN_PHONG) };
  if (vuotTong(seLuu, tong)) return { loi: error(409, "declared_deposit_exceeds_total", cauVuotTong(laDoiTac)) };
  const chan = await chanKhaiLai(staff.id);
  if (chan && !(await theoLuatSoMoi())) return { loi: error(chan.status, chan.code, chan.message) };
  return { giaTri };
}

const O_DAT_COC_DANG_TAT = () => error(409, "o_dat_coc_dang_tat", "Văn phòng đã tắt ô «Khách đặt cọc cho đối tác». Tải lại trang rồi lưu lại đơn; cần ghi tiền khách đặt cọc thì nhờ văn phòng.");
const BEN_DAT_DOI_TAC_CAM = () => error(403, "partner_booker_forbidden", "Đơn qua đại lý hoặc cộng tác viên do văn phòng lập hộ — tài khoản đối tác không chọn được bên đặt này.");

/**
 * Luật K1 (lời chủ 2026-10-09; hàm thuần `benDatDoiTacBiCam` ở `src/shared/booker.ts`): tài khoản giữ quyền Đối tác — kể cả tài khoản lai — gửi hồ sơ CÓ SẴN đang được
 * hưởng mà khác hồ sơ của chính mình và khác bên đặt đang lưu (`dangLuu`; đơn mới = null) ⇒ 403 `partner_booker_forbidden`. `guiLaHuong` truyền sẵn khi nơi gọi đã hỏi
 * `laNguoiHuong` (tránh hỏi hai lần); không truyền thì chỉ hỏi CSDL khi tài khoản giữ quyền Đối tác VÀ gửi hồ sơ có sẵn (nhân viên văn phòng không tốn thêm câu đọc).
 * Dùng chung cho ba đường: lập đơn, lưu nháp (qua `benDatCuaTaiKhoan`) và đổi khách (`PUT …/booker`, gọi thẳng — đường này KHÔNG ép bên đặt, không 409 chưa gắn hồ sơ).
 */
async function chanBenDatDoiTac(
  db: D1Database, staff: Pick<StaffProfile, "partyId" | "permissions">, guiLen: BookerInput, dangLuu: string | null, guiLaHuong?: boolean,
): Promise<Response | null> {
  const laDoiTac = holdsPartner(staff);
  if (!laDoiTac || guiLen.kind !== "existing") return null;
  const huong = guiLaHuong ?? (await laNguoiHuong(db, guiLen.partyId));
  // ADR-0213 Đ4.1: «bên đang thay mặt». Hai nơi gọi chỉ tới đây khi KHÔNG có tư cách (đường hôm nay: lập / lưu nháp không tư cách, đổi khách) ⇒ bên đang thay mặt = hồ sơ của tài khoản.
  return benDatDoiTacBiCam({ laDoiTac, benThayMat: staff.partyId, guiLen, guiLaNguoiHuong: huong, benDatDangLuu: dangLuu }) ? BEN_DAT_DOI_TAC_CAM() : null;
}

/**
 * ADR-0284 Đ4: MỘT chỗ xét việc đổi hai số của khách trên đơn đã xác nhận theo luật sổ mới — lệnh «Sửa tiền khách đã trả» và lúc đổi đối tác. null = được. Nơi gọi đã kiểm quyền sửa,
 * trạng thái đơn, và khoá theo lần sửa số khách gần nhất (đọc TRƯỚC `order`).
 */
async function xetDoiHaiSo(db: D1Database, i: { staff: PermissionHolder; order: OrderDetailDto; cu: HaiSoCuaKhach; moi: HaiSoCuaKhach; daThuCuaDon: (id: string) => Promise<number | null> }): Promise<Response | null> {
  const { order, cu, moi } = i;
  if (moi.x !== cu.x && order.deliveredAt) return error(409, "order_delivered", CHU_SO_MOI.thuHoDaChot);
  // ADR-0236 Đ1: công tắc «Ô khách đặt cọc cho đối tác» Tắt ⇒ tài khoản Đối tác không NÂNG được số khách đã trả, cả ở lệnh này; hạ thì luôn được (ADR-0284 Đ4 mục 5).
  if (moi.k > cu.k && holdsPartner(i.staff) && !(await docHienODatCoc(db, new Date().toISOString()))) return O_DAT_COC_DANG_TAT();
  const [ck, phan, daThu] = await Promise.all([checkinDangLuu(db, order.id), phanThuongMaiCuaDon(db, order.id), i.daThuCuaDon(order.id)]);
  if (!phan) return NOT_FOUND();
  if (daThu === null) return error(503, "money_unavailable", CHU_SO_MOI.suaTienKhachChuaDocTien);
  return loiTienKhach(xetSuaTienKhach({
    cu, moi, phaiThu: order.total, daThu, checkin: order.traLucCheckin, kenhTat: ck.congTyThuLucLap === 0,
    phanTourDao: phanTourDao({ dong: phan.dichVu, chup: phan.chup, giamGiaHieuLuc: phan.giamGiaHieuLuc, phiKhachTra: phan.phiTrongPhaiThu }),
  }));
}
/** Lời chủ 25/12/2026: đơn theo luật sổ mới đổi THẬT sang đối tác khác. `ghi` = hai số đi kèm câu đổi (null = giữ nguyên). Từ chối thì chưa ghi gì. */
async function doiHaiSoKhiDoiBen(
  db: D1Database,
  i: { id: string; staff: PermissionHolder; tienKhach: HaiSoCuaKhach | null; expected: string; suaDuoc: boolean; daThuCuaDon: (id: string) => Promise<number | null> },
): Promise<{ loi: Response } | { ghi: { k: number; x: number; seq: number; detail: string } | null }> {
  const seq = (await getLatestAdjustment(db, i.id))?.seq ?? 0;
  const order = await loadOrderView(db, i.id, false);
  if (!order) return { loi: NOT_FOUND() };
  if (order.updatedAt !== i.expected) return { loi: STALE() };
  const cu = { k: order.declaredDeposit, x: order.nhoThuHo ?? 0 };
  if (i.tienKhach === null) {
    if (cu.k === 0 && cu.x === 0) return { ghi: null };
    const tienKhach = { khachDaTraDoiTac: cu.k, nhoThuHo: cu.x, traLucCheckin: order.traLucCheckin, suaDuoc: i.suaDuoc } satisfies HoiTienKhachDto;
    return { loi: json({ error: { code: MA_HOI_TIEN_KHACH, message: CHU_SO_MOI.doiBenDatHoiTienKhach, tienKhach } }, 409) };
  }
  const detail = moTaSuaTienKhach(cu, i.tienKhach);
  if (detail === null) return { ghi: null };
  // Đổi số là việc của người sửa được đơn (ADR-0284 Đ4 mục 3); người chỉ đổi được đối tác (Bán hàng phụ trách) thì giữ số.
  if (!i.suaDuoc) return { loi: error(403, "forbidden", CHU_SO_MOI.suaTienKhachKhongQuyen) };
  const loi = await xetDoiHaiSo(db, { staff: i.staff, order, cu, moi: i.tienKhach, daThuCuaDon: i.daThuCuaDon });
  return loi ? { loi } : { ghi: { ...i.tienKhach, seq, detail } };
}

/** ADR-0250 Đ2: người đang lập / sửa đơn cho `resolveBooker` — `xemHoSo` theo ô `party.view`; người giữ quyền Đối tác không bao giờ đi nhánh tạo / gắn loại. */
const nguoiGhiBenDat = (staff: Pick<StaffProfile, "id" | "permissions">): NguoiGhiBenDat =>
  ({ staffId: staff.id, xemHoSo: can(staff, "party.view"), giuDoiTac: holdsPartner(staff), permissions: staff.permissions });
/** ADR-0250 Đ3: lưu đơn / «Đổi khách» thiếu bên đặt (người không giữ quyền Đối tác). */
const THIEU_DOI_TAC = () => error(400, "invalid_input", CAU_LUU_THIEU_DOI_TAC);
/** ADR-0250 B3-R13: loại đối tác mà CHÍNH lô lưu sắp mở cho bên đặt (null = không mở gì). */
const loaiSeMo = (b: Exclude<ResolvedBooker, { ok: false }>): string | null => (b.ok === true ? (b.seMangLoai ?? null) : null);
/**
 * ADR-0250 Đ6 (thu hẹp ADR-0098 Đ3b) + phán quyết B3-R12: người KHÔNG có `party.view` VÀ không giữ quyền Đối tác (Thực tập) không nhận mã, tên bên đặt qua phản hồi lưu đơn, chi tiết đơn,
 * lịch sử đơn — chỉ cờ `coBenDat`. Tài khoản Đối tác vẫn thấy bên đặt trên đơn của mình.
 */
const cheBenDat = (staff: PermissionHolder): boolean => !can(staff, "party.view") && !holdsPartner(staff);
/**
 * ADR-0284 Đ6 mục 1: người chỉ xem đơn được giao (hướng dẫn viên) không nhận số nhờ thu hộ thô, chỉ nhận số cần thu đã tính (`GET /api/orders/:id/tien-khach`). Số khách đã trả đối tác của
 * đơn luật sổ mới cũng không gửi (lời chủ 25/12/2026: hướng dẫn viên không thấy hai số): trả 0 như mọi đơn đã rời nháp trước ADR-0284. Đơn luật cũ giữ nguyên.
 */
const cheNhoThuHo = <T extends object>(staff: PermissionHolder, o: T): T => {
  if (!seesOnlyAssignedOrders(staff)) return o;
  const x = "nhoThuHo" in o && o.nhoThuHo !== 0 ? { ...o, nhoThuHo: null } : o;
  if (!("soLuongA" in x && x.soLuongA === true)) return x;
  // ADR-0295 C2: đơn đã rời nháp thì mọi số giá bán cũng không gửi (kèm cờ `chiCanThu`). Nháp theo luật mới giữ như ADR-0284.
  const don = x as unknown as OrderDetailDto;
  return chiCanThuCua(staff, don) ? (boGiaCuaDon(don) as unknown as T) : "declaredDeposit" in x ? { ...x, declaredDeposit: 0 } : x;
};
/** Người này ở đơn này chỉ được biết số cần thu (ADR-0284 Đ6, ADR-0295 C2). */
const chiCanThuCua = (staff: PermissionHolder, o: Pick<OrderDetailDto, "soLuongA" | "status">): boolean => chiThaySoCanThu(o, seesOnlyAssignedOrders(staff));
function dtoBenDat<T extends { bookerPartyId: string | null; bookerName: string | null }>(staff: PermissionHolder, o: T): T {
  const d = cheNhoThuHo(staff, o);
  return cheBenDat(staff) ? { ...d, bookerPartyId: null, bookerName: null, coBenDat: o.bookerPartyId !== null } : d;
}
/** Lịch sử đơn cho người bị che bên đặt: bỏ tên hồ sơ trong mẩu «gắn / bỏ gắn / đổi hồ sơ khách “…”» (`describeBookerChange`), giữ nguyên phần còn lại. */
const cheTenBenDatTrongChu = (s: string | null): string | null => (s === null ? null : s.replace(/hồ sơ khách “[^”]*”(?: → “[^”]*”)?/g, "hồ sơ khách"));

/** 400 / 409 của «bảo đảm là đối tác»; trùng số kèm danh sách (chỉ mã và tên — chỉ người xem được hồ sơ mới tới nhánh này). */
const loiBenDat = (b: Extract<ResolvedBooker, { ok: false }>): Response =>
  b.trung ? json({ error: { code: b.code, message: b.message, trung: b.trung } }, b.status) : error(b.status, b.code, b.message);
/** Khoá phản hồi lưu đơn của ADR-0250 / ADR-0098 Đ3: dùng lại hồ sơ có sẵn theo số; nháp lưu không bên đặt (người không xem được hồ sơ). */
const dauBenDat = (b: Exclude<ResolvedBooker, { ok: false }>): { bookerReused?: true; benDatChuaGan?: string } =>
  b.ok === "khong_gan" ? { benDatChuaGan: b.message } : b.dungLai ? { bookerReused: true } : {};
/**
 * ADR-0098 Đ5: ghi lô với bên đặt đã xét; lô vấp cổng «chỉ khi chưa có hồ sơ mang số này» (lỗi NOT NULL do parties công bố) (người khác vừa tạo hồ sơ cùng số) ⇒ xét lại MỘT lần (giờ trùng đúng một hồ sơ ⇒ dùng lại) rồi
 * ghi lại. Lần hai vẫn đòi tạo mới, hoặc lỗi khác ⇒ ném tiếp. Kết quả xét lại 400 / 409 ⇒ trả về cho route.
 */
async function ghiVoiThuLaiBenDat<T>(
  b: Exclude<ResolvedBooker, { ok: false }>, xetLai: () => Promise<ResolvedBooker>, ghi: (w: BookerWrite) => Promise<T>,
): Promise<{ kq: T; ben: Exclude<ResolvedBooker, { ok: false }> } | { loi: Response }> {
  try {
    return { kq: await ghi(b.write), ben: b };
  } catch (e) {
    if (!(b.ok === true && b.taoMoi && laLoiDuaHoSo(e))) throw e;
    const lai = await xetLai();
    if (lai.ok === false) return { loi: loiBenDat(lai) };
    if (lai.ok === true && lai.taoMoi) throw e;
    return { kq: await ghi(lai.write), ben: lai };
  }
}

/**
 * Bên đặt của đơn do tài khoản này lập / lưu nháp (sổ đại lý đợt 1, ADR-0077 đ3 (i) — THU HẸP theo lời chủ 2026-10-08): Đối tác có hồ sơ cá nhân đang mang vai được
 * hưởng ⇒ chính hồ sơ đó (`ep` = true: bỏ qua điều trình duyệt gửi, kể cả khi thân cũ không có khoá bên đặt). Thứ tự nhánh: ép bên đặt → Đối tác CHƯA gắn hồ sơ mà gửi
 * bên đặt đang được hưởng ⇒ 409 (không có hồ sơ nào để ghi — không đoán) → luật K1 (403, `chanBenDatDoiTac`: Đối tác không tự chọn đại lý / cộng tác viên khác; `dangLuu` =
 * bên đặt đang lưu trên đơn, đơn mới null). Còn lại giữ nguyên điều thân gửi (kể cả cá nhân khách lẻ, tổ chức không được hưởng → 400 ở `resolveBooker`). Gọi TRƯỚC `resolveBooker`.
 */
async function benDatCuaTaiKhoan(
  db: D1Database,
  staff: Pick<StaffProfile, "partyId" | "permissions">,
  thayMat: TuCachDong | null,
  guiLen: BookerInput,
  dangLuu: string | null,
): Promise<{ ok: true; booker: BookerInput; ep: boolean } | { ok: false; res: Response }> {
  const laDoiTac = holdsPartner(staff);
  // ADR-0213 Đ4.1 (Task 11): ép bên đặt = hồ sơ của TƯ CÁCH đã chọn (`benDangThayMat`). Tư cách cá nhân có đúng khi hồ sơ của tài khoản mang vai được hưởng — cùng điều kiện
  // `laNguoiHuong(staff.partyId)` hôm nay, nên đường cá nhân và đường «không tư cách» (`thayMat` null) giữ nguyên hành vi.
  const ep = laDoiTac && thayMat !== null;
  if (laDoiTac && !ep && guiLen.kind === "existing") {
    const guiLaHuong = await laNguoiHuong(db, guiLen.partyId);
    if (staff.partyId === null && guiLaHuong) return { ok: false, res: PARTNER_NO_PARTY() };
    const cam = await chanBenDatDoiTac(db, staff, guiLen, dangLuu, guiLaHuong);
    if (cam) return { ok: false, res: cam };
  }
  return { ok: true, booker: benDatChoTaiKhoan({ laDoiTac, benThayMat: thayMat?.partyId ?? null, laNguoiHuong: ep, guiLen }), ep };
}

/** ADR-0213 Đ3.2: lỗi chọn tư cách → phản hồi (một chỗ cho lập đơn và lưu nháp). */
function loiTuCach(loi: "CAN_CHON" | "KHONG_CON_THAY_MAT" | "KHONG_HOP_LE"): Response {
  if (loi === "CAN_CHON") return error(400, "tu_cach_required", "Hãy chọn tư cách");
  if (loi === "KHONG_HOP_LE") return error(400, "invalid_input", "Tư cách không hợp lệ.");
  return NOT_ACTING_FOR_ORG();
}
const BOOKER_LOCKED = () => error(409, "booker_locked", "Đơn đã lập theo một tư cách nên không đổi bên đặt được. Hãy lập đơn mới.");
/** ADR-0251 Q1.4: đơn đã xác nhận mang dấu «phí đưa đón do bên đặt trả» chỉ đổi sang bên đặt cũng là đối tác được hưởng. Chữ TẠM (chưa có trong bảng tham chiếu — chờ chủ chọn, sổ điều phối bản 4). */
/** ADR-0251 (B4-R10): phí đưa đón của đơn — `luu` = Σ dòng `TRANSFER_FEE` đã lưu (cổng Q1.4), `hieuLuc` = phí hiện hành sau sửa số khách (số ghi lên sổ). */
async function phiCuaDon(db: D1Database, id: string): Promise<{ luu: number; hieuLuc: number }> {
  const [sv, phi, latest] = await Promise.all([getServicesForSubtotal(db, [id]), getPhiChoHieuLuc(db, [id]), getLatestAdjustment(db, id)]);
  const dong = phi.get(id) ?? [];
  return { luu: dong.reduce((t, d) => t + d.lineTotal, 0), hieuLuc: tienHieuLuc(sv.get(id) ?? [], dong, latest?.after ?? []).phi };
}
const PHI_DON_CAN_DOI_TAC = () => error(409, "phi_don_can_doi_tac", "Đơn đã chuyển phí đưa đón sang đối tác nên chỉ đổi được sang một đối tác khác.");
/** Thân lệnh lập đơn: trường `tuCach` (Đ3.1 — tên giữ chỗ của ADR). Đọc từ thân GỐC (thân «Ẩn thông tin khách» viết lại không giữ khoá này). */
const tuCachGui = (than: unknown): unknown => (than !== null && typeof than === "object" && !Array.isArray(than) ? (than as Record<string, unknown>).tuCach : undefined);

/**
 * ADR-0213 Đ3.4 — bên đặt CHỐT của đơn lập theo tư cách (lưu nháp). null = đơn không tư cách (đường hôm nay). `{ giu: true }` = giữ bên đặt đang lưu. Thứ tự: liên kết (403) → bên đặt khác (409).
 * Tư cách cá nhân không kiểm liên kết (hồ sơ của chính mình). Hồ sơ mới (`newBooker`) cũng là «khác».
 */
async function bookerChot(
  meta: Pick<OrderMeta, "actingPartyId" | "actingLinkKind" | "bookerPartyId">, gui: BookerInput, benDangThayMat: (t: unknown) => Promise<KetQuaChonTuCach>,
): Promise<{ giu: true } | { res: Response } | null> {
  if (tuCachCuaDon(meta.actingLinkKind) === null || meta.actingPartyId === null) return null;
  if (!(await conThayMatToChuc(meta, benDangThayMat))) return { res: NOT_ACTING_FOR_ORG() };
  if (gui.kind === "new" || (gui.kind === "existing" && gui.partyId !== meta.bookerPartyId)) return { res: BOOKER_LOCKED() };
  return { giu: true };
}

/** Cảnh báo mốc (I27) + con số mốc (I31) cho phản hồi LẬP / SỬA NHÁP. `moc` null = nháp không chặng (không hỏi mốc). */
async function phanHoiMoc(db: D1Database, orderId: string, order: OrderDetailDto, moc: MocToiThieu | null): Promise<{ canhBaoMoc: CanhBaoMocDto[]; mocToiThieuPhut: number | null }> {
  if (!moc) return { canhBaoMoc: [], mocToiThieuPhut: null };
  const daDatGap = new Set((await legDatGapByOrder(db, orderId)).map((r) => r.id));
  return { canhBaoMoc: canhBaoMocCua(order.services.flatMap((s) => s.legs), daDatGap, Date.now(), moc.phut), mocToiThieuPhut: moc.phut };
}
/** Thân yêu cầu CÓ khoá `passengers` (kể cả `[]`) — ADR-0047 R2b: vắng = giữ danh sách đang lưu, không hỏi ô. */
const hasPassengersKey = (body: Record<string, unknown> | null): boolean => body !== null && typeof body === "object" && "passengers" in body;

/** Lỗi lập kế hoạch sửa/đóng chặng → phản hồi. */
function legFailure(f: { code: "invalid_input" | "leg_not_found" | "leg_closed" | "transfer_disabled"; message: string }): Response {
  if (f.code === "leg_not_found") return LEG_NOT_FOUND();
  if (f.code === "leg_closed") return LEG_CLOSED(f.message);
  if (f.code === "transfer_disabled") return TRANSFER_DISABLED(f.message); // ADR-0118 Đ3
  return error(400, "invalid_input", f.message);
}

/** Kết quả `resolveLegPlaces` lỗi → phản hồi: chốt chặn đưa đón 409; điểm danh mục không còn dùng 400. */
const loiViTriChang = (p: { message: string; code?: "transfer_disabled" }): Response => (p.code === "transfer_disabled" ? TRANSFER_DISABLED(p.message) : error(400, "invalid_input", p.message));

/** Đầu vào `sau` + `tangTheoChang` của máy đồng bộ chuyến cho lệnh SỬA chặng (ADR-0104 Đ2 điểm gọi 4): chỉ số người; giờ / nơi theo VK1-B (giữ + nút). */
function sauSuaChang(trangThai: string, legId: string, sn: { truoc: number; sau: number } | undefined) {
  if (!sn) return { sau: { trangThai } };
  return { sau: { trangThai, soNguoiTheoChang: { [legId]: sn.sau } }, tangTheoChang: { [legId]: Math.max(0, sn.sau - sn.truoc) } };
}

/**
 * Phí đưa đón của ĐƠN NHÁP sau một lệnh sửa chặng (Đợt C, Task 3; ADR-0214): chặng đang lưu + lệnh (trong bộ nhớ) + mức đã lưu theo id chặng → câu `cauPhiNhap` (đứng trước câu khoá
 * lạc quan, gác bằng `g`) + câu dòng phí của chặng mới (cuối lô). Tổng mới (dịch vụ đang lưu + phí − giảm giá) nhỏ hơn lời khai đặt cọc ⇒ 409 như lưu nháp (trigger 0136
 * là lưới cuối). Đơn nháp không chặng nào trước và sau lệnh ⇒ không câu nào.
 */
async function phiSauSuaChang(
  db: D1Database, id: string, bookerPartyId: string | null, stored: readonly StoredServiceRow[],
  sua: NonNullable<Parameters<typeof dichVuDangLuuChoPhi>[1]>, g: Parameters<typeof cauPhiNhap>[3],
): Promise<{ res: Response } | { cau: { truoc: D1PreparedStatement[]; sau: D1PreparedStatement[]; tien: { subtotal: number; total: number } } } | null> {
  const dv = dichVuDangLuuChoPhi(stored, sua);
  if (!stored.some((s) => s.legs.length > 0) && !dv.some((s) => s.legs.length > 0)) return null;
  // ADR-0218: số đổi của chặng ĐÃ CÓ = số đã lưu trong dòng phí theo id chặng (lệnh sửa chặng không mang số đổi); chặng THÊM chưa có số đổi ⇒ máy tính; ngày đón mới (lệnh «update») tính theo ngày MỚI.
  const phi = await tinhPhiNhap(db, dv, { bookerPartyId, doiTay: (await docPhiDaLuu(db, id)).doiTay, ngay: vnToday(new Date()), diemDen: (await diemDenCuaDon(db, id)) ?? (await diemDenMacDinh(db)) });
  const dongDichVu = stored.flatMap((s) => s.lines);
  // Tạm tính = Σ thành tiền dòng dịch vụ đang lưu (một hàm `thanhTienDong`) + phí; tổng qua hàm phải thu duy nhất `effectiveMoney` (giảm giá ≤ dòng dịch vụ ⇒ = tạm tính − giảm giá).
  const dichVu = dongDichVu.reduce((t, l) => t + thanhTienDong(l), 0);
  // ADR-0251 Q1.3: nháp có bên đặt là đối tác được hưởng ⇒ phí không vào tạm tính / tổng của khách.
  const phiKhach = phiTrongPhaiThuTheoCo(await benDatHuong(db, bookerPartyId), phi.tong);
  const tien = { subtotal: dichVu + phiKhach, total: effectiveMoney(dichVu, await getGiamGia(db, id), phiKhach).total };
  if (vuotTong(await loiKhaiDangLuu(db, id), tien.total)) return { res: error(409, "declared_deposit_exceeds_total", cauVuotTong(await soKhaiCuaDoiTac(db, id))) };
  const changMoi = new Set((sua.ops ?? []).flatMap((op) => (op.kind === "insert" && op.leg.id !== null ? [op.leg.id] : [])));
  return { cau: { ...cauPhiNhap(db, id, phi, g, changMoi, dongDichVu.length), tien } };
}

/**
 * NHÁNH NHÁP của `PUT /api/orders/:id/legs/:legId` (ADR-0054 D10.3 "đường mới cho đơn nháp"; kế hoạch ô mới Task 3.5): thân CHỈ `paxOverride` +
 * `expectedUpdatedAt` (mốc CỦA CHẶNG); có khoá khác → 409 `use_order_form` như cũ (giờ, nơi của nháp đi trong thân PUT /api/orders). Ô `order.trip.edit` đã
 * hỏi ở route. Không xét mốc 6 giờ. `sua` null = không đổi gì.
 */
async function lenhSoNguoiVeNhap(db: D1Database, id: string, legId: string, request: Request): Promise<LenhChang> {
  const nhap = await readJson(request);
  const khoa = nhap && typeof nhap === "object" && !Array.isArray(nhap) ? Object.keys(nhap) : [];
  if (!khoa.includes("paxOverride") || khoa.some((k) => k !== "paxOverride" && k !== "expectedUpdatedAt")) return { res: USE_ORDER_FORM() };
  if (!UUID_RE.test(legId)) return { res: LEG_NOT_FOUND() };
  const pn = await planPaxOverrideNhap(db, id, legId, nhap!);
  if (!pn.ok) return { res: legFailure(pn) };
  return { sua: pn.value.detail === null ? null : { kind: "paxNhap", ...pn.value, detail: pn.value.detail } };
}

/**
 * Sửa chặng đơn ĐÃ XÁC NHẬN (ADR-0047 A1). ADR-0049 I14 (Q3 chủ): min(giờ cũ, giờ mới) dưới mốc → cần `datGap` (ô `order.leg.short_notice`); dấu cũ KHÔNG miễn.
 * ADR-0107: dấu mới chỉ khi giờ MỚI dưới mốc (dời ra xa kèm lý do → 200, không dấu, nhật ký vẫn ghi lý do — G15, G16); không dấu mới → dấu cũ bỏ (I16).
 * Kế hoạch ô mới Task 3.4 (ADR-0055 C2, ADR-0054 D10.3): CHỈ đổi số hiệu / số người (`chiOPhu`) mà thân không có `datGap` → không xét mốc, GIỮ dấu đặt gấp cũ
 * (chủ Q-B 1/10); thân CÓ `datGap` → xét như mọi lệnh (giờ không đổi: dưới mốc → dấu mới; trên mốc → 409 `short_notice_not_needed`).
 */
async function lenhSuaChang(
  db: D1Database, id: string, legId: string, request: Request, staff: PermissionHolder & { id: string }, status: OrderStatus, mocToiThieu: () => Promise<MocToiThieu | null>,
): Promise<LenhChang> {
  if (status === "cancelled") return { res: CANCELLED() };
  if (!UUID_RE.test(legId)) return { res: LEG_NOT_FOUND() };
  const body = await readJson(request);
  const plan = await planEditLeg(db, id, legId, body, vnToday(new Date()));
  if (!plan.ok) return { res: legFailure(plan) };
  if (plan.value.detail === null) return { sua: null };
  const coDatGap = body !== null && typeof body === "object" && body.datGap !== undefined && body.datGap !== null;
  const giuDatGap = plan.value.chiOPhu && !coDatGap;
  let giay = KHONG_LY_DO;
  if (!giuDatGap) {
    const moc = await mocToiThieu();
    if (!moc) return { res: MOC_CHUA_CO() };
    const nowMs = Date.now();
    const x = xetDatGapSua(staff, body, duoiMocKhiSua(plan.value.cu, plan.value.fields, nowMs, moc.phut), moc, nowMs);
    if (!x.ok) return { res: x.res };
    giay = x.value;
  }
  const { soNguoi, ...v } = plan.value;
  return { sua: { kind: "update", ...v, detail: kemDatGap(plan.value.detail, giay.lyDo), datGap: giay.dauCho(plan.value.fields), giuDatGap }, ...(soNguoi ? { soNguoi } : {}) };
}

/** Câu đầu lô sửa/đóng chặng không áp dụng: vì chặng vừa bị bỏ, đơn vừa huỷ, hay vì mốc chặng đã cũ? Đọc lại để trả đúng lý do. */
async function legRaced(db: D1Database, orderId: string, legId: string): Promise<Response> {
  const [now, leg] = await Promise.all([getMeta(db, orderId), legById(db, legId, orderId)]);
  if (now?.status === "cancelled") return CANCELLED();
  if (leg?.closed_at) return LEG_CLOSED();
  return STALE();
}

/**
 * DK-T3-01 (kiểm toán 24/9; chủ dự án trả lời 2026-09-26) — các kiểm RIÊNG chạy SAU `validateOrder` ở POST/PUT đơn (luật thuần: `price-guards.ts`),
 * theo thứ tự: R1 — khi KHÔNG `duocNhapTay` (ADR-0061: tài khoản có quyền Đối tác TRƯỚC, rồi công tắc TẮT, rồi không có ô `order.service.manual`) dịch vụ
 * nhập tay mới / sửa tên-giá dịch vụ nhập tay cũ → 400 `invalid_input` (câu theo lý do); R2 (tài khoản có quyền Đối tác hoặc Thực tập — `chiGiaDanhMuc`, ADR-0100) đơn giá khác
 * giá danh mục → 403 `forbidden`; R3 (cùng `chiGiaDanhMuc`) giảm giá cấp đơn vượt trần — hôm nay trần 0: Đối tác "tạm không cho giảm" (chủ dự án 26/9), Thực tập không giảm
 * theo ADR-0100 (trần riêng, không đổi theo trần Đối tác) → 403 `forbidden`.
 * `batNhapTay` = công tắc nhập tay, route đọc MỘT lần mỗi request (`manualPolicy`). null = đạt. MỌI route gọi `validateOrder` phải gọi hàm này (bài tĩnh
 * `src/nhap-tay-guard.test.ts` — route sửa sau xác nhận C2 tương lai không lách được).
 */
function priceGuard(staff: PermissionHolder, order: Pick<ValidOrder, "services" | "items">, ctx: OrderValidationContext, batNhapTay: boolean): Response | null {
  const lyDo = lyDoKhongNhapTay(staff, batNhapTay);
  const frozen = lyDo === null ? null : manualFreezeViolation(order.services, ctx.stored, lyDo);
  if (frozen) return error(400, "invalid_input", frozen);
  const giaLoi = viPhamGiaDanhMuc(staff, order.items); // R2 cho tài khoản có quyền Đối tác HOẶC Thực tập (`chiGiaDanhMuc`) — theo NGƯỜI THAO TÁC
  return giaLoi ? GIA_DANH_MUC(giaLoi) : null;
}



/**
 * Sổ đại lý đợt 2, Task 7 (ADR-0079 điều 8, 9; C8 = A; đặc tả P7) — R3 ở LẬP ĐƠN / LƯU NHÁP, chạy SAU khi biết bên đặt (`resolveBooker`; Đối tác có hồ sơ được hưởng bị ép bên đặt là
 * chính mình nên trần không xét được trước bước đó). Đơn có người hưởng ⇒ trần = tổng hoa hồng tính thử theo bảng mức HÔM NAY (cùng `docBangChoChup` + `chupDon` với Xác nhận; dòng
 * thiếu mức tính 0, không lưu gì); đơn không người hưởng ⇒ luật hôm nay (Đối tác kể cả lai 0, Thực tập 0). Giảm giá 0 thì không đọc bảng (0 luôn trong trần). null = đạt.
 */
async function tranGiamGiaNhap(db: D1Database, staff: PermissionHolder & { partyId: string | null }, order: ValidOrder, bookerPartyId: string | null, /** ADR-0250 B3-R13 */ vaiSeCo: string | null = null): Promise<Response | null> {
  if (order.discount === 0) return null;
  let don = { coNguoiHuong: false, tongHoaHong: 0, beneficiaryPartyId: null as string | null, benDatKhongHuong: false, coDongVuot: false };
  if (bookerPartyId !== null) {
    // ADR-0243 Đ1: MỘT chỗ dựng bản chụp dự kiến của dịch vụ chưa lưu (khoá tạm `dv-<thứ tự>`) — cùng hàm với route tính thử.
    const { chup, dichVu } = await chupThuTheoThan(db, order.services, bookerPartyId, vnToday(new Date()), vaiSeCo);
    don = donChoTran(chup, dichVu);
  }
  const v = viPhamTranGiamGia(staff, order.discount, don);
  return v ? TRAN_GIAM_GIA(v) : null;
}

/** Lỗi kiểm đầu vào → phản hồi: tab cũ 409, giá danh mục vừa đổi 409 kèm chi tiết, còn lại 400. */
function failure(f: Failure): Response {
  if (f.code === "client_outdated") return error(409, "client_outdated", f.message);
  if (f.code === "catalog_changed") {
    return json({ error: { code: "catalog_changed", message: f.message, changes: f.details as CatalogChangeDto[] } } satisfies CatalogChangedBody, 409);
  }
  return error(400, f.code ?? "invalid_input", f.message);
}

/**
 * API công khai cho module khác (`dispatch`, cạnh dispatch → orders — ADR-0006 điều 8): đơn có tồn tại không, AI LẬP, trạng thái, và mốc `updated_at`
 * (để `dispatch` truyền vào khoá lạc quan khi tự ghi qua `cancelOrderByHandler` — khoá theo CẢ `status` VÀ `updated_at`, T1d). Chỉ trả các trường này,
 * không lộ gì khác của đơn; null nếu không có đơn.
 */
/**
 * ADR-0238 Đ1 (Task 3): đơn đang ở Thùng rác (`donTrongThungRac`) và lọc danh sách id còn sống (`locDonConSong` — trả các mã CÓ THẬT, KHÔNG ở Thùng rác) cho module khác lọc đường đọc
 * (Task 5, 6). Đoạn điều kiện SQL `DIEU_KIEN_DON_CON_SONG` CHỈ dùng trong orders (đọc thẳng bảng ord_order_trash) — không xuất ở đây; module có cạnh tới orders đọc view `v_ord_order_trash`.
 */
export { donTrongThungRac, locDonConSong } from "./thung-rac-repo";
/** ADR-0288: đơn đã xoá hẳn — đường đọc theo mã đơn của module khác trả 410 cho MỌI người, kể cả Toàn quyền. */
export { donDaXoaHan } from "./xoa-han-repo";
// ADR-0238 Phần 2 (Task 2): điều kiện chặn Xoá hồ sơ / tài khoản phần của orders + câu gác cùng định nghĩa — CHỈ gốc lắp ráp gọi.
export { cauGacDonDangLam, cauGacDonGanHoSo, demDonDangLam, demDonGanHoSo } from "./thung-rac-repo";
// ADR-0238 Phần 3 (Task 2): điều kiện chặn Xoá dịch vụ — đơn chưa xong có mã (kể cả đơn ở Thùng rác, ruling 3) và dấu «Trả lúc check-in». CHỈ gốc lắp ráp gọi.
export { cauGacDichVuOrders, demVuongDichVuOrders } from "./thung-rac-repo";
// ADR-0247 (gói NỀN): phần của orders trong điều kiện chặn Xoá địa điểm (chặng đưa đón của đơn chưa xong) — CHỈ gốc lắp ráp gọi. Thân do gói Địa điểm điền (dia-diem-vuong-repo.ts).
export { cauGacDiaDiemOrders, demVuongDiaDiemOrders } from "./dia-diem-vuong-repo";
export { cauGacDiemDenOrders, demVuongDiemDenOrders } from "./diem-den-vuong-repo"; // ADR-0267 bản một: đơn chưa xong mang điểm đến — chặn Xoá điểm đến
export { cauGacDonChoChupBuTrongKy, demDonChoChupBuTrongKy } from "./thuong-mai-repo"; // vòng sửa 1 (ruling 14): đơn chờ «Chụp bù» trong thời hạn điều khoản của tập
export { cauGacDonChoChupBuTheoMuc, demDonChoChupBuTheoMuc } from "./thuong-mai-repo"; // ADR-0238 Phần 3 Task 3 (ruling 6): đơn chờ «Chụp bù» trong thời hạn một mức — chặn Xoá mức

export async function findOrderOwner(db: D1Database, id: string): Promise<{ staffId: string; status: OrderStatus; updatedAt: string } | null> {
  const meta = await getMeta(db, id);
  return meta ? { staffId: meta.staffId, status: meta.status, updatedAt: meta.updatedAt } : null;
}

/**
 * API công khai cho GỐC LẮP RÁP (src/index.ts — Bảng tin, ADR-0022): mã đơn (`orders.order_code`) + AI LẬP, để dựng sự kiện 5 khoá (điều 4) và tính nhãn
 * người nhận `nguoi:<người lập>` (NT-2). Chỉ hai trường này — không tên/SĐT khách, không tiền; null nếu không có đơn. Module bảng tin KHÔNG gọi hàm này
 * (hạng KHONG_DB, không import module nào): gốc lắp ráp đọc rồi truyền dữ liệu vào.
 */
export async function findOrderRef(db: D1Database, id: string): Promise<{ staffId: string; orderCode: string; status: OrderStatus } | null> {
  return getOrderRef(db, id);
}

/**
 * API công khai cho `dispatch` (DK-T4-02): ngày khởi hành của từng dịch vụ trong đơn (null = chưa có ngày). `dispatch` đưa vào luật thuần
 * `tripDeparted` (`src/shared/trip-rules.ts`) để chặn hướng dẫn viên huỷ tour đã qua ngày đi — không đọc thẳng bảng `order_service`.
 */
export async function findOrderDepartDates(db: D1Database, id: string): Promise<(string | null)[]> {
  return getDepartDates(db, id);
}

/**
 * API công khai (ADR-0047 A3) — SỐ KHÁCH HIỆU LỰC của từng dịch vụ: số đã lưu ở `order_service`, phủ dòng điều chỉnh GẦN NHẤT của chính đơn chứa dịch
 * vụ đó (ADR-0014 điều 6) qua ĐÚNG `getLatestAdjustments` → `money-adjustment.ts:parseAdjustmentAfter` → `applyAdjustedPax` — một nguồn với danh sách
 * đơn, Trang chủ, hàng chờ (bài học Đợt E: không viết bộ phân tích `after_json` thứ hai). Id lạ: không có trong Map. Không module nào khác đọc
 * `order_money_adjustment`/`after_json` (bài quét src/orders-cong-bo.test.ts).
 * KHÔNG tự kiểm quyền — nơi gọi phải đứng sau `can()` (bài quét nơi gọi ở src/orders-cong-bo.test.ts).
 */
export async function soKhachHieuLuc(db: D1Database, serviceIds: readonly string[]): Promise<Map<string, PaxCounts>> {
  return effectivePax(db, await servicePaxByIds(db, serviceIds));
}

/**
 * API công khai cho GỐC LẮP RÁP (ADR-0153 Đ1 mục 4) — các dịch vụ của đơn có thể giữ vé điện tử, kèm SỐ KHÁCH HIỆU LỰC (qua ĐÚNG `effectivePax`: số đã lưu phủ dòng điều
 * chỉnh gần nhất — một nguồn, không viết bộ phân tích thứ hai). Số hiệu lực nằm ở JSON của bảng điều chỉnh nên KHÔNG làm được bằng view SQL; gốc lắp ráp đọc rồi
 * đưa dữ liệu sang `ve-dien-tu` (hai module không import nhau). Chỉ khoá + mã danh mục + ngày đi + số khách — không tên khách, không tiền.
 * KHÔNG tự kiểm quyền — chỉ gọi từ hàm tiêm của gốc lắp ráp, ngay trong thân route đã qua `can()`.
 */
export interface DichVuChoVe { orderId: string; serviceId: string; catalogCode: string; ngayDi: string; pax: PaxCounts; /** ADR-0174: ô «Có vé» theo giá trị hiện tại (Đ7 cách a). Nơi dùng quyết việc giữ vé, báo thiếu. */ coVe: boolean; /** ADR-0175 Đ1.5, ADR-0230 Đ3: ô «Vé do ai phát» theo giá trị hiện tại, đã gộp nhóm ở `catalog` (`nguonVeTheoMa`). */ nguonVe: NguonVe }
export async function dichVuChoVe(db: D1Database, orderId: string): Promise<DichVuChoVe[]> {
  const rows = await serviceChoVe(db, orderId);
  if (rows.length === 0) return [];
  const ma = rows.map((r) => r.catalog_code);
  const [pax, coVe, nguon] = await Promise.all([effectivePax(db, rows), coVeTheoMa(db, ma), nguonVeTheoMa(db, ma)]);
  return rows.map((r) => ({ orderId, serviceId: r.id, catalogCode: r.catalog_code, ngayDi: r.depart_date, coVe: coVe.get(r.catalog_code) === true, nguonVe: nguon.get(r.catalog_code) ?? "HANG_NGOAI", pax: pax.get(r.id) ?? { adult: r.pax_adult, child: r.pax_child, senior: r.pax_senior, infant: r.pax_infant } }));
}

/**
 * ADR-0213 Đ3.4 (cổng ghi nháp CHUNG) cho route ghi đơn của module KHÁC (billing — ghi thay khoản nộp, ADR-0246 Đ3): đọc `getMeta` rồi gọi đúng `chanGhiNhap` — nháp của người khác ⇒
 * `khongThay()`, nháp thay mặt tổ chức đã thôi ⇒ 403. Đơn lạ ⇒ `khongThay()`. Không viết luật thứ hai; KHÔNG tự kiểm ô quyền của route.
 */
export async function chanGhiNhapCuaDon(db: D1Database, orderId: string, staff: { id: string }, benDangThayMat: (t: unknown) => Promise<KetQuaChonTuCach>, khongThay: () => Response): Promise<Response | null> {
  const meta = await getMeta(db, orderId);
  if (!meta) return khongThay();
  return chanGhiNhap(meta, staff, benDangThayMat, khongThay);
}

/**
 * API công khai cho GỐC LẮP RÁP (ADR-0175 Đ2.2, Đ2.4) — diện đối tác của MỘT đơn cho cổng mở vé Tour Đảo: `doiTacLap` = người lập HIỆN GIỮ quyền Đối tác (ADR-0170 Đ2,
 * cùng hàm `nguoiLapGiuDoiTac`); `benDatDoiTac` = cùng nghĩa `bookerLaDoiTac` của chi tiết đơn. `null` = không có đơn. KHÔNG tự kiểm quyền: chỉ gọi từ hàm tiêm, trong
 * thân route vé (route đã hỏi `can(` hoặc là đường dẫn khách đã qua băm token).
 */
export async function dienDoiTacCuaDon(db: D1Database, orderId: string): Promise<{ doiTacLap: boolean; benDatDoiTac: boolean } | null> {
  const ref = await getOrderRef(db, orderId);
  if (!ref) return null;
  const [doiTacLap, benDatDoiTac] = await Promise.all([nguoiLapGiuDoiTac(db, ref.staffId), bookerLaDoiTacCuaDon(db, orderId)]);
  return { doiTacLap, benDatDoiTac };
}

/**
 * API công khai cho GỐC LẮP RÁP (ADR-0175 Đ3, quét vé Tour Đảo) — dữ kiện hẹp của MỘT dòng dịch vụ: người lập đơn (để gốc hỏi `can(order.view, money.view)`), trạng thái đơn, ngày đi hiện
 * hành, số khách hiệu lực KHÔNG gồm em bé (một nguồn với `dichVuChoVe`), mã đơn. Không tên khách, không SĐT, không tiền. KHÔNG tự kiểm quyền: gốc lắp ráp tự quyết `maDon` nào được
 * đưa tiếp (chỉ khi người quét có `order.view` trên đơn) — chỉ gọi từ hàm tiêm `donChoQuet`, trong thân route quét đã qua `can(ve.quet.*)`. Dòng không thuộc đơn ⇒ `null`.
 */
export async function donChoQuet(db: D1Database, orderId: string, serviceId: string): Promise<{ ownerId: string; trangThai: string; ngayDi: string | null; soKhachHieuLuc: number; maDon: string } | null> {
  const [ref, rows] = await Promise.all([getOrderRef(db, orderId), serviceChoVe(db, orderId)]);
  const dong = rows.find((r) => r.id === serviceId);
  if (!ref || !dong) return null;
  const p = (await effectivePax(db, [dong])).get(dong.id) ?? { adult: dong.pax_adult, child: dong.pax_child, senior: dong.pax_senior, infant: dong.pax_infant };
  return { ownerId: ref.staffId, trangThai: ref.status, ngayDi: dong.depart_date, soKhachHieuLuc: p.adult + p.child + p.senior, maDon: ref.orderCode };
}

/**
 * API công khai cho GỐC LẮP RÁP (ADR-0175 §2.7, màn đối chiếu): dịch vụ của đơn ĐÃ XÁC NHẬN (không ở Thùng rác) đi ngày `ngay` (dạng YYYY-MM-DD) với số khách hiệu lực KHÔNG gồm em bé (một nguồn với
 * `dichVuChoVe`). Không tên khách, không SĐT, không tiền. KHÔNG tự kiểm quyền: chỉ gọi từ hàm tiêm `dichVuChoDoiChieu`, trong thân route đã qua `can(ve.doi-chieu.view)`.
 */
export async function dichVuChoDoiChieu(db: D1Database, ngay: string): Promise<{ serviceId: string; catalogCode: string; tenDichVu: string; soKhach: number }[]> {
  const rows = await dichVuXacNhanTheoNgay(db, ngay);
  const pax = await effectivePax(db, rows);
  return rows.map((r) => {
    const p = pax.get(r.id) ?? { adult: r.pax_adult, child: r.pax_child, senior: r.pax_senior, infant: r.pax_infant };
    return { serviceId: r.id, catalogCode: r.catalog_code, tenDichVu: r.ten, soKhach: p.adult + p.child + p.senior };
  });
}

/**
 * API công khai cho GỐC LẮP RÁP (ADR-0175 Đ1.5a, cấp bù khi lô vào kho): id các đơn ĐÃ XÁC NHẬN có dòng dịch vụ mã `catalogCode`, ngày đi ≥ `tuNgay` (hôm nay giờ Việt Nam),
 * ngày đi gần trước, không ở Thùng rác (ADR-0238 Đ1). Chỉ khoá đơn — «Có vé» và «còn thiếu» gốc lắp ráp lọc tiếp. KHÔNG tự kiểm quyền: chỉ gọi từ hàm tiêm, trong thân route đã qua cửa quyền của lô.
 */
export const donXacNhanTheoMa = (db: D1Database, catalogCode: string, tuNgay: string, gioiHan: number): Promise<string[]> => docDonXacNhanTheoMa(db, catalogCode, tuNgay, gioiHan);

/**
 * Đợt 5 A-1b (ADR-0052 D5b): câu ghi MỘT hành khách do tài xế nhập — van-chuyen đặt câu này vào lô của mình (sau dòng nhật ký `auditId`). Số tối đa = số khách
 * hiệu lực của dịch vụ đông nhất của đơn (đọc lúc dựng câu; câu so lại số người hiện hành TRONG lô). KHÔNG tự kiểm quyền — chỉ gọi trong thân route, sau
 * `can(staff, "trip.passenger.add", { assigned })` + trong ngày chạy (bài src/orders-cong-bo.test.ts). Thân kiểm bằng `kiemHanhKhachTaiXe`.
 */
export interface HanhKhachTaiXeVao { id: string; orderId: string; fullName: string; birthYear: number; paxCode: PaxCode | null; at: string; by: string }
export async function cauThemHanhKhachTaiXe(db: D1Database, v: HanhKhachTaiXeVao, auditId: string): Promise<D1PreparedStatement> {
  const pax = await effectivePax(db, await servicePaxByOrder(db, v.orderId));
  const toiDa = soKhachDoan([...pax.values()]);
  return passengerInsertDriver(db, { id: v.id, orderId: v.orderId, ten: v.fullName, birthYear: v.birthYear, paxCode: v.paxCode, at: v.at, by: v.by }, auditId, toiDa);
}
/** Thân "Bổ sung tên" của tài xế: họ tên, năm sinh, loại khách (được null) — cùng luật `kiemHanhKhach` của văn phòng. `today` = ngày VN. */
export function kiemHanhKhachTaiXe(body: unknown, today: string): { ok: true; value: { fullName: string; birthYear: number; paxCode: PaxCode | null } } | { ok: false; message: string } {
  const r = kiemHanhKhach(body, { at: "Khách", today });
  return r.ok ? { ok: true, value: { fullName: r.value.fullName, birthYear: r.value.birthYear, paxCode: r.value.paxCode } } : r;
}

/** Một chặng cho tài xế / chuyến xe (ADR-0047 A3) — ĐÚNG các khoá này; thêm khoá = sửa bài liệt kê khoá ở src/modules/orders/ham-cong-bo.test.ts. */
export interface ChangChoChuyen {
  legId: string;
  orderId: string;
  orderCode: string;
  /** Tên dịch vụ (nhập tay là chữ tự do) — đã che dãy từ 8 chữ số. */
  serviceName: string;
  direction: "OUT" | "RETURN";
  pickupDate: string | null;
  pickupTime: string | null;
  /** Tên điểm danh mục hoặc chữ tự do — đã che dãy số. */
  noiDon: string;
  noiTra: string | null;
  /** Số người HIỆU LỰC của CHẶNG (`soNguoiChang` — ADR-0054 D10.3: chặng về có số riêng → min(số riêng, số khách hiệu lực của dịch vụ)). */
  soNguoi: number;
  /** Cam kết xe riêng của chặng (ADR-0056 VK3-A, ADR A4). */
  xeRieng: boolean;
  /** Cam kết xe tối thiểu N chỗ, không kể tài xế (ADR-0056 VK3-A); null = không cam kết. */
  choToiThieu: number | null;
  /** Người có tên (dòng hiện hành): khoá bền `personKey`, bản tên đã dùng `rowId`. */
  nguoi: { personKey: string; rowId: string; fullName: string; birthYear: number }[];
}

/**
 * API công khai — hàm đọc HẸP cho Vận chuyển (ADR-0047 A3): chặng CÒN MỞ của đơn ĐÃ XÁC NHẬN, KHÔNG ở Thùng rác (ADR-0238 Đ1) theo danh sách id chặng, mỗi phần tử dựng MỚI TỪNG KHOÁ (danh
 * sách trường được phép — khuôn `pool.ts`, Hiến chương 4.4): không tiền, ghi chú, người lập, SĐT, email. Chữ tự do (nơi, tên dịch vụ) che dãy số. Liên hệ
 * cho tài xế: chờ lượt 2 (Q3). Chưa module nào gọi hàm này (hôm nay 0 nơi gọi).
 * KHÔNG tự kiểm quyền — nơi gọi phải đứng sau `can()` (bài quét nơi gọi ở src/orders-cong-bo.test.ts).
 */
export async function hanhKhachChoChuyen(db: D1Database, legIds: readonly string[]): Promise<ChangChoChuyen[]> {
  const legs = await legTripRows(db, legIds);
  if (legs.length === 0) return [];
  const orderIds = [...new Set(legs.map((l) => l.order_id))];
  const [paxRows, people] = await Promise.all([servicePaxByIds(db, [...new Set(legs.map((l) => l.service_id))]), passengerRowsByOrders(db, orderIds)]);
  const pax = await effectivePax(db, paxRows);
  const current = new Map<string, ChangChoChuyen["nguoi"]>();
  for (const orderId of orderIds) {
    const rows = people.filter((p) => p.order_id === orderId).map((p) => ({
      id: p.id, personKey: p.person_key, previousId: p.previous_id, voided: p.voided === 1, fullName: p.ten, birthYear: p.birth_year, paxCode: p.pax_code, updatedAt: p.updated_at,
    }));
    current.set(orderId, dongHienHanh(rows).map((p) => ({ personKey: p.personKey, rowId: p.id, fullName: p.fullName, birthYear: p.birthYear })));
  }
  return legs.map((l) => {
    const p = pax.get(l.service_id);
    return {
      legId: l.id,
      orderId: l.order_id,
      orderCode: l.order_code,
      serviceName: maskLongDigits(l.service_name),
      direction: l.direction,
      pickupDate: l.pickup_date,
      pickupTime: l.pickup_time,
      noiDon: maskLongDigits(l.noi_don),
      noiTra: maskLongDigits(l.noi_tra),
      soNguoi: soNguoiChang({ direction: l.direction, paxOverride: l.pax_override }, p ? tongKhach(p) : 0),
      xeRieng: l.exclusive_vehicle === 1,
      choToiThieu: l.min_vehicle_seats,
      nguoi: (current.get(l.order_id) ?? []).map((n) => ({ personKey: n.personKey, rowId: n.rowId, fullName: n.fullName, birthYear: n.birthYear })),
    };
  });
}

/** Một chặng cho LỊCH CHUNG điều phối (ADR-0049 D1) — ĐÚNG các khoá này; thêm khoá = sửa bài liệt kê khoá ở src/modules/orders/lich-chung-chang.test.ts. */
export interface ChangLichChung {
  legId: string;
  orderId: string;
  orderCode: string;
  /** Tên dịch vụ — đã che dãy từ 8 chữ số. */
  serviceName: string;
  direction: "OUT" | "RETURN";
  pickupDate: string;
  pickupTime: string | null;
  /** Tên điểm danh mục hoặc chữ tự do — ĐÃ CHE dãy số (hiển thị). Chặng mang chữ tạm ⇒ «Chưa có nơi đón» (ADR-0258 Đ3 — chữ tạm không ra màn Điều phối). */
  noiDon: string;
  noiDonDiemId: string | null;
  /** ADR-0258 Đ3: false = chặng còn mang CHỮ TẠM ở nơi đón (`laNoiDonTam` trên cột thô — `orders` giữ nghĩa của chữ tạm) ⇒ Điều phối không xếp lên xe (CHUA_CO_NOI_DON). */
  coNoiDon: boolean;
  noiTra: string | null;
  noiTraDiemId: string | null;
  /** Số người HIỆU LỰC của CHẶNG (`soNguoiChang` — ADR-0054 D10.3; số khách dịch vụ = cả bốn loại tuổi — LC-02). */
  soNguoi: number;
  /** Số hiệu chuyến bay của chặng (ADR-0055 VK2-C C3); null = chưa có. */
  soHieuChuyenBay: string | null;
  /** Cam kết xe riêng của chặng (ADR-0056 VK3-A, ADR A4). */
  xeRieng: boolean;
  /** Cam kết xe tối thiểu N chỗ, không kể tài xế (ADR-0056 VK3-A); null = không cam kết. */
  choToiThieu: number | null;
  /** Khoá người (`person_key`) của hành khách HIỆN HÀNH của đơn — chỉ khoá, không tên (I12). */
  nguoiCuaDon: string[];
  /** Chặng mang dấu đặt gấp. */
  datGap: boolean;
  /**
   * ADR-0154 Đ3: ĐƠN của chặng mang dấu miễn danh sách khách (`orders.manifest_exempt` — chụp MỘT lần lúc lập đơn khi công tắc «Ẩn thông tin khách» BẬT; không đọc công tắc hiện hành,
   * không qua `v_ord_order_flag`). Chỉ là cờ đúng / sai: cổng xuất bến dùng nó để NHẮC thay vì giữ vì thiếu tên.
   */
  mienDanhSach: boolean;
  /** ADR-0253 Đ2.5: mã điểm đến CHỤP trên đơn của chặng — luật «một chuyến một điểm đến» (`kiemXep`) và bộ lọc điều phối. */
  diemDen: string;
  /**
   * ADR-0050 VK1-B: KHOÁ SO SÁNH NƠI (`khoaNoi`, src/shared/khoa-noi.ts) tính trên chữ CHƯA che — CHỈ để so với `vc_trip_stop.place_key`; KHÔNG BAO GIỜ vào
   * DTO, nhật ký, bản chụp của van-chuyen. `khoaNoiTra` null = chặng chưa có nơi trả.
   */
  khoaNoiDon: string;
  khoaNoiTra: string | null;
}
/** Chặng của đơn NHÁP trên lịch chung (I11) — chỉ khoá, mã đơn, ngày giờ, cờ đặt gấp. */
export interface ChangNhapLichChung {
  legId: string;
  orderId: string;
  orderCode: string;
  pickupDate: string;
  pickupTime: string | null;
  datGap: boolean;
}

/**
 * API công khai — hàm đọc HẸP cho LỊCH CHUNG điều phối (ADR-0049 D1, lát 1.4; kế hoạch A11): chặng CÒN MỞ của đơn ĐÃ XÁC NHẬN (không ở Thùng rác — ADR-0238 Đ1) có ngày đón trong
 * [tuNgay, denNgay] + chặng của đơn NHÁP (chỉ để đếm / duyệt đặt gấp). Dựng MỚI TỪNG KHOÁ (khuôn `pool.ts`): không tiền, ghi chú, người lập, liên hệ khách,
 * họ tên. Số người qua CÙNG `effectivePax` với `soKhachHieuLuc` (một nguồn). Hàm async vì băm khoá nơi (Web Crypto).
 * KHÔNG tự kiểm quyền — nơi gọi phải đứng sau `can()` (bài quét nơi gọi ở src/orders-cong-bo.test.ts).
 */
export async function lichChungChang(db: D1Database, tuNgay: string, denNgay: string): Promise<{ chang: ChangLichChung[]; nhap: ChangNhapLichChung[] }> {
  const [legs, nhap] = await Promise.all([legLichChungRows(db, tuNgay, denNgay), legLichChungNhapRows(db, tuNgay, denNgay)]);
  const orderIds = [...new Set(legs.map((l) => l.order_id))];
  const [paxRows, people] = legs.length === 0 ? [[], []] : await Promise.all([servicePaxByIds(db, [...new Set(legs.map((l) => l.service_id))]), passengerRowsByOrders(db, orderIds)]);
  const pax = await effectivePax(db, paxRows);
  const khoaNguoi = new Map<string, string[]>();
  for (const orderId of orderIds) {
    const rows = people.filter((p) => p.order_id === orderId).map((p) => ({
      id: p.id, personKey: p.person_key, previousId: p.previous_id, voided: p.voided === 1, fullName: p.ten, birthYear: p.birth_year, paxCode: p.pax_code, updatedAt: p.updated_at,
    }));
    khoaNguoi.set(orderId, dongHienHanh(rows).map((p) => p.personKey));
  }
  const chang = await Promise.all(legs.map(async (l): Promise<ChangLichChung> => {
    const p = pax.get(l.service_id);
    const coNoiDon = !laNoiDonTam({ pickupLocationId: l.pickup_location_id, pickupPlace: l.pickup_place }); // ADR-0258 Đ3: xét trên cột THÔ, không trên nhãn đã che
    return {
      legId: l.id,
      orderId: l.order_id,
      orderCode: l.order_code,
      serviceName: maskLongDigits(l.service_name),
      direction: l.direction,
      pickupDate: l.pickup_date,
      pickupTime: l.pickup_time,
      noiDon: coNoiDon ? maskLongDigits(l.noi_don) : CHUA_CO_NOI_DON,
      noiDonDiemId: l.pickup_location_id,
      coNoiDon,
      noiTra: maskLongDigits(l.noi_tra),
      noiTraDiemId: l.dropoff_location_id,
      soNguoi: soNguoiChang({ direction: l.direction, paxOverride: l.pax_override }, p ? tongKhach(p) : 0),
      soHieuChuyenBay: l.flight_code,
      xeRieng: l.exclusive_vehicle === 1,
      choToiThieu: l.min_vehicle_seats,
      nguoiCuaDon: [...(khoaNguoi.get(l.order_id) ?? [])],
      datGap: l.dat_gap === 1,
      mienDanhSach: l.manifest_exempt === 1,
      diemDen: l.destination_code,
      khoaNoiDon: (await khoaNoi({ locationId: l.pickup_location_id, placeText: l.pickup_place }))!,
      khoaNoiTra: await khoaNoi({ locationId: l.dropoff_location_id, placeText: l.dropoff_place }),
    };
  }));
  return {
    chang,
    nhap: nhap.map((n) => ({ legId: n.id, orderId: n.order_id, orderCode: n.order_code, pickupDate: n.pickup_date, pickupTime: n.pickup_time, datGap: n.dat_gap === 1 })),
  };
}

/** Liên hệ khách cho tài xế (ADR-0049 D3) — ĐÚNG bốn khoá. */
export interface LienHeTaiXe {
  orderId: string;
  orderCode: string;
  tenLienHe: string;
  sdtLienHe: string;
}
/**
 * API công khai — tên + SĐT người liên hệ của các đơn ĐÃ XÁC NHẬN (không ở Thùng rác) được hỏi (ADR-0049 D3: tài xế chỉ thấy TRONG ngày chạy — route van-chuyen kiểm
 * `trongNgayChay` trước khi gọi). Rỗng → [] (không truy vấn).
 * KHÔNG tự kiểm quyền — nơi gọi phải đứng sau `can()` (bài quét nơi gọi ở src/orders-cong-bo.test.ts).
 */
export async function lienHeChoTaiXe(db: D1Database, orderIds: readonly string[]): Promise<LienHeTaiXe[]> {
  return (await orderContactRows(db, orderIds)).map((r) => ({ orderId: r.id, orderCode: r.order_code, tenLienHe: r.customer_name, sdtLienHe: r.customer_phone }));
}

/**
 * Huỷ đơn qua đường hẹp của người phụ trách CẤP HẸP (`FIELD`, ADR-0014 điều 11) — CHỈ đổi `status`/`updated_at`, không đụng dịch vụ hay cột tiền (đúng khoá
 * "đơn đã xác nhận không đổi tiền" — xem `docs/superpowers/specs/2026-09-22-khoa-tien-don-da-xac-nhan.md`). Route gọi hàm này SAU KHI đã tự kiểm
 * `status === "confirmed"` bằng `findOrderOwner`; hàm này chỉ còn lo tranh chấp (khoá lạc quan khoá theo CẢ `status` VÀ `updated_at`, T1d) nên vẫn
 * ràng buộc `from: "confirmed"` cho chắc.
 */
export async function cancelOrderByHandler(
  db: D1Database, id: string, staffId: string, prevUpdatedAt: string, lyDo: LyDoHuy, reasonLabel: string, congHuy: HamNoTraSau & Pick<HamTraSau, "cauGacPhienBanTraSau">, laDoiTac: boolean,
  /** ADR-0251 Q2.2: `ctx.cauPhiDonTrenSo` của route (dòng bù phí đưa đón về 0). */
  cauPhi: (i: VaoPhiSo) => Promise<KetQuaPhiSo | null>,
  cauSauHuy: (auditId: string, chanVeDaMoTraSau: boolean) => Promise<readonly D1PreparedStatement[] | null>, noiChuyen: NoiChuyen,
): Promise<KetQuaLenhDon> {
  // ADR-0104 Đ2 (điểm gọi 2): route dispatch truyền `noiChuyen` = ctx.dongBoChuyen (orders không xuất hàm soạn, không import van-chuyen). MỘT lô: câu huỷ đứng
  // đầu, khúc chuyến sau.
  // ADR-0032 điều 1 (kế hoạch 2026-10-23 mục 4c): `cauSauHuy` = câu CHƯA CHẠY do route của dispatch dựng (sự kiện ABORT, `changes() > 0` sau câu nhật ký huỷ) —
  // nối NGAY sau câu nhật ký, TRƯỚC khúc chuyến; `orders` không đọc chỉ số của chúng (`huy.thang` biết chỗ câu đổi trạng thái). Tham số đứng TRƯỚC `noiChuyen` (bài NT-6 bóc thân hàm
  // theo `noiChuyen: NoiChuyen` rồi dấu `)` kế tiếp).
  // ADR-0168 Đ3 mục 3: đơn Trả sau còn nợ mà vé đã mở thì không huỷ được (cổng đứng trước câu soạn lô huỷ).
  // Kế hoạch 2026-11-05 Task 2: `cauSauHuy` nhận cờ `qua.chanVeDaMo` để câu trả vé mang câu bảo vệ «vé vừa mở»; lỗi của câu đó / câu gác phiên bản dịch ở đây (`laDoiTac` chọn câu).
  const meta = await getMeta(db, id);
  if (!meta) return { kq: "thua" };
  const cong = await congHuyTraSau(congHuy, { id, paymentTerm: meta.paymentTerm, status: "confirmed", laDoiTac });
  if ("loi" in cong) return { kq: "loi", res: cong.loi };
  // ADR-0251 Q2.1: huỷ đơn dấu 1 ⇒ dòng bù đưa phí trên sổ về 0 (cùng lô, gác bằng nhật ký huỷ).
  const phiSo = await phiSoChoLenh(cauPhi, { orderId: id, benDat: meta.bookerPartyId, phiMoi: 0, ngay: vnToday(new Date()), lyDo: "huy", by: staffId }, meta.phiBenDatTra);
  if ("loi" in phiSo) return { kq: "loi", res: phiSo.loi };
  const huy = soanHuyDon(db, id, staffId, "confirmed", prevUpdatedAt, lyDo, cong.qua, phiSo.cau, { action: "order_cancelled_by_field", detail: reasonLabel });
  const sau = await cauSauHuy(huy.auditId, cong.qua.chanVeDaMo);
  if (sau === null) return { kq: "loi", res: VE_CHUA_SOAN_DUOC() }; // Task 5 việc B: không soạn được câu trả vé mang câu bảo vệ ⇒ không chạy lô
  const cauDon = [...huy.cau, ...sau]; // ADR-0142: nơi gọi nhận id dòng nhật ký huỷ để gác câu khép lời mời
  const dong = await noiChuyen({ orderId: id, auditIdDon: huy.auditId, bayGioMs: Date.now(), sau: { trangThai: "cancelled" }, cauDon });
  try {
    return await chayLoNoiChuyen(db, dong, huy.thang);
  } catch (e) {
    const res = dichLoiLoHuy(e, cong.qua, laDoiTac);
    if (res) return { kq: "loi", res };
    throw e;
  }
}

export type { KetQuaLenhDon };

// ---- Sổ tiền lượt 1 (ADR-0024 điều 3–4, ADR-0025): `orders` công bố trạng thái + "phải thu hiện hành" + hai câu mốc CHƯA CHẠY cho billing gộp vào
// MỘT db.batch() (quy tắc 3 ADR-0002). `orders` không đọc bảng của billing. KHÔNG tự kiểm quyền — route của billing hỏi can() trước.
export { donDangThuTien, phaiThuNhieuDon, thongTinGiaoDon, type PhaiThuDon, type ThongTinGiaoDon } from "./hoan-tat";
export { datGiaoStatement, hoanThanhStatement, type DatGiaoInput } from "./hoan-tat-repo";
/** ADR-0251 (B4-R8): MỘT vị từ «hồ sơ đang mang vai được hưởng» — billing dùng cho dấu của lệnh xác nhận và lớp an toàn dòng phí (`billing/phi-don-so.ts`). */
export { benDatHuong } from "./chang-hanh-khach-repo";
// ADR-0278 Đ2, Đ3: chụp hạn trả của đơn duyệt lúc chờ vé — gốc lắp ráp gọi sau mỗi lần giữ vé (`chupHanNeuDuVe`) và ở Cron (`chupHanChoVeAnToan`); kho vé hỏi qua hàm truyền vào.
export { chupHanChoVeAnToan, chupHanNeuDuVe, type HoiVeChoHan } from "./cho-ve-han";

/** ADR-0170 Đ3: khoá `coVeDaMo` của chi tiết đơn cho người giữ quyền Đối tác; không đọc được ⇒ không có khoá (không nói sai «đã mở vé»). */
const coVeDaMoTrenDon = async (hoi: (orderId: string) => Promise<boolean | null>, orderId: string): Promise<{ coVeDaMo?: boolean }> => {
  const r = await hoi(orderId);
  return r === null ? {} : { coVeDaMo: r };
};

/**
 * API công khai cho module `receipt` (biên nhận — ADR-0024 đ1): chi tiết đơn HIỆN HÀNH (đã áp điều chỉnh) để receipt CHÉP TỪNG trường được phép vào
 * `ReceiptDto` (danh sách trắng — không trải đối tượng). KHÔNG tự kiểm quyền — route của receipt hỏi can() trước khi trả.
 */
/** Đơn cho biên nhận + ADR-0254 Đ3.2: hai câu của điểm đến của đơn (`chuAnh`) cho đầu ảnh mẫu đối tác — receipt không đọc locations. */
export async function donChoBienNhan(db: D1Database, id: string, /** `ctx.mocSoLuongA`: truyền thì nháp cũng mang cờ luật sổ mới (ADR-0284 Đ1). */ mocSoLuongA?: () => Promise<{ moc: string | null } | null>): Promise<(OrderDetailDto & { chuAnh: { thuongHieu: string; khauHieu: string } }) | null> {
  const doc = await loadOrderView(db, id, false);
  if (!doc) return null;
  const order = mocSoLuongA ? await kemMocNhap(doc, mocSoLuongA) : doc;
  return { ...order, chuAnh: await chuAnhCuaDiemDen(db, order.diemDen.ma) };
}

/** `detail` (ADR-0062 Đ2) = chữ dòng nhật ký VỪA ghi; vắng = y nguyên số khách, không ghi gì. Route KHÔNG chuyển nó đi đâu: màn hình khoá do gốc lắp ráp tự đọc lại dòng đổi của chính request (`dayGoCuaDoi`, mốc `batDau` của router). */
export type MoneyEditResult =
  | { ok: true; detail?: string; dongBoChuyen?: DongBoChuyenDto }
  | { ok: false; code: "not_found" | "not_confirmed" | "invalid_input" | "stale"; message?: string }
  /** ADR-0114 D3: lần sửa đưa tổng người đi kèm của đơn từ ≥ 1 xuống 0 — route hướng dẫn viên (`dispatch`) trả 409 `thieu_nguoi_lon` với `message` này. */
  | { ok: false; code: "thieu_nguoi_lon"; message: string }
  /** ADR-0104 Đ2: lỗi của PHẦN CHUYẾN trong lô (đã dịch — 409 `trip_rule`). */
  | { ok: false; code: "trip_rule"; res: Response };

/**
 * Kết quả SOẠN một lần sửa số khách (chưa chạy gì): `cau` = câu ghi đơn chưa chạy (dòng điều chỉnh + nhật ký cùng id), `auditId` = id đó (sinh trước),
 * `truoc` / `sau` = số khách từng dịch vụ trước / sau (để nối đồng bộ chuyến — ADR-0104 Đ2, thi công sau — tính "số người lệnh này tăng ở từng chặng").
 */
export type SoanSuaSoKhach =
  | { ok: true; ghi: false }
  | { ok: true; ghi: true; auditId: string; cau: D1PreparedStatement[]; detail: string; truoc: AdjustmentEntry[]; sau: AdjustmentEntry[];
      /** ADR-0251 Q2.1: đầu vào dòng phí trên sổ — phí hiện hành SAU lần sửa (`plan.tienSau.phi`) và luật của đơn (dấu 1). Nơi gọi đưa qua `phiSoChoLenh`. */
      phiSo: { vao: VaoPhiSo; luatMoi: boolean } }
  | { ok: false; code: "invalid_input" | "thieu_nguoi_lon"; message: string }
  /** ADR-0168 Đ2 mục 5: đơn Trả sau đã xác nhận mà lần sửa làm tiền TĂNG vượt hạn mức (hoặc không kiểm được) — `res` đã dịch. */
  | { ok: false; code: "tra_sau"; res: Response };

/**
 * MỘT đường soạn lần sửa số khách cho CẢ HAI route (HDV `handler-money-edit` qua `editMoneyAsHandler`, văn phòng `money-edit` — ADR-0063 D1): đọc D1 → luật
 * thuần `money-adjustment.ts:planMoneyEdit` (kiểm dạng, y nguyên thì không ghi, tiền trước/sau theo ĐƠN GIÁ ĐÃ THOẢ THUẬN bằng `effectiveSubtotal` trên MỌI
 * dịch vụ kể cả nhập tay — Hiến chương 5.4 một luật tiền) → `detail` khuôn A3 → câu ghi CHƯA chạy (`insertMoneyAdjustment`). Nơi gọi chạy MỘT `db.batch`
 * (`chayLoSuaSoKhach`). Không tự kiểm quyền / trạng thái đơn — route đã làm trước khi gọi.
 */
type CauGacDuoiSoVe = (orderId: string, serviceId: string, soKhachMoi: number) => D1PreparedStatement | null;
async function soanSuaSoKhach(
  db: D1Database,
  orderId: string,
  staffId: string,
  body: Record<string, unknown> | null,
  action: HanhDongDoiSoKhach,
  traSau: HamTraSau & Pick<HamNoTraSau, "traSauCuaDon"> & NguoiGuiTraSau,
  soVeDaDung?: (orderId: string) => Promise<Map<string, number> | null>,
  cauGacDuoiSo?: CauGacDuoiSoVe,
): Promise<SoanSuaSoKhach> {
  const [stored, latest, servicesByOrder, phiByOrder, meta] = await Promise.all([
    getStoredServices(db, orderId),
    getLatestAdjustment(db, orderId),
    getServicesForSubtotal(db, [orderId]),
    getPhiChoHieuLuc(db, [orderId]),
    getMeta(db, orderId),
  ]);
  if (!meta) return { ok: false, code: "invalid_input", message: "Không tìm thấy đơn." };
  const services = servicesByOrder.get(orderId) ?? [];
  const plan = planMoneyEdit({
    services,
    phi: phiByOrder.get(orderId) ?? [],
    phiBenDatTra: meta.phiBenDatTra, // ADR-0251 Q1.5: đơn dấu 1 ⇒ cột tạm tính của dòng điều chỉnh không gồm phí
    storedPax: new Map(stored.map((s) => [s.id, s.pax])),
    latestAfter: latest?.after ?? null,
    body,
  });
  if (!plan.ok) return { ok: false, code: plan.code, message: plan.message };
  if (!plan.write) return { ok: true, ghi: false }; // y nguyên số khách: không ghi dòng điều chỉnh, không đổi tiền (DK-T2-01)
  // ADR-0062 Đ2: đoạn đầu có khuôn "số khách: …" (tên danh mục, hoặc nhãn "dịch vụ nhập tay"), lý do LUÔN ở cuối.
  // ADR-0175 Đ3 mục 3: không giảm số khách (không tính em bé, miễn vé) xuống dưới số khách đã dùng vé của dòng đó. Không đọc được ⇒ chặn (không đoán «chưa dùng»). Dùng chung mã `tra_sau`
  // (mã kết quả mang sẵn `res` đã dịch) để không thêm nhánh mới ở hai route.
  if (soVeDaDung) {
    const dung = await soVeDaDung(orderId);
    if (dung === null) return { ok: false, code: "tra_sau", res: error(503, "chua_kiem_duoc_ve", CAU_CHUA_KIEM_DUOC_VE_DA_DUNG) };
    for (const a of plan.after) {
      if (a.pax.adult + a.pax.child + a.pax.senior < (dung.get(a.serviceId) ?? 0)) return { ok: false, code: "tra_sau", res: error(409, "duoi_so_ve_da_dung", CAU_DUOI_SO_VE_DA_DUNG) };
    }
  }
  const detail = ghepLyDo(doanSoKhach(plan.before, plan.after, services), plan.reason);
  // ADR-0168 Đ2 mục 5: cùng MỘT cổng hạn mức cho cả hai route, đứng TRƯỚC câu ghi: `insertMoneyAdjustment` đòi kiểu `QuaCongSuaTang` mà chỉ cổng tạo được (kế hoạch 2026-11-05 Task 2).
  // Chỉ đơn Trả sau mới tốn thêm câu đọc tiền; câu gác phiên bản (nếu có) nối CUỐI phần câu đơn.
  const giam = meta.paymentTerm === "CREDIT" ? await getGiamGia(db, orderId) : 0;
  // ADR-0273 Đ1 mục 7: đơn Trả sau đã xác nhận mà cột loại để trống có thể là đơn theo duyệt — orders đọc dòng duyệt của chính mình (chỉ đơn như vậy mới tốn câu đọc).
  const theoDuyet = meta.paymentTerm === "CREDIT" && meta.status === "confirmed" && meta.creditBasis === null && (await dongDuyetTraSau(db, orderId)) !== null;
  // Quyết định A Đ4 (đề xuất 2026-12-24, chủ duyệt 25/12/2026): đơn Trả sau đã xác nhận CÓ Phiếu mà bên đặt là đối tác trả phí ⇒ số đo trước / sau là TỔNG CÔNG NỢ (cùng
  // `ghepGiaDaiLy` của Phiếu, đọc một lượt) — qua cổng khi nợ tăng, kể cả khi tổng bán lẻ giảm; nợ không tăng thì không qua cổng dù tổng bán lẻ tăng. Đơn khác (bên đặt chỉ
  // mang «Khách lẻ», đơn không có Phiếu): giữ tổng đơn trước / sau như cũ (Đ8). Chỉ đơn Trả sau đã xác nhận mới tốn thêm câu đọc.
  const congNo = meta.paymentTerm === "CREDIT" && meta.status === "confirmed" && (await benDatHuong(db, meta.bookerPartyId))
    ? await tongCongNoTruocSau(db, orderId, latest?.after ?? null, plan.after)
    : null;
  const soDo = congNo ?? {
    truoc: effectiveMoney(plan.tienTruoc.dichVu, giam, plan.tienTruoc.phi).total,
    sau: effectiveMoney(plan.tienSau.dichVu, giam, plan.tienSau.phi).total, // Đợt C: phần phí theo khách tăng cũng tính vào «sửa tăng»
  };
  const cong = await congSuaTangTraSau(
    traSau, { id: orderId, paymentTerm: meta.paymentTerm, status: meta.status, bookerPartyId: meta.bookerPartyId, soDo: soDo.truoc, creditBasis: meta.creditBasis, theoDuyet, maDichVu: services.map((s) => s.catalogCode ?? null) },
    soDo.sau,
  );
  if ("loi" in cong) return { ok: false, code: "tra_sau", res: cong.loi };
  const { auditId, cau } = insertMoneyAdjustment(db, orderId, staffId, (latest?.seq ?? 0) + 1, plan.before, plan.after, plan.subtotalBefore, plan.subtotalAfter, action, detail, cong.qua);
  // Câu gác cuối lô (sau các câu cũ nên chỉ số kết quả không đổi): lượt quét chen giữa lúc đọc ở trên và lúc ghi ⇒ cả lô lui, `dichLoiDuoiSoVeDaDung` dịch ra 409.
  const gac = cauGacDuoiSo ? plan.after.flatMap((a) => cauGacDuoiSo(orderId, a.serviceId, a.pax.adult + a.pax.child + a.pax.senior) ?? []) : [];
  const phiSo = { vao: { orderId, benDat: meta.bookerPartyId, phiMoi: plan.tienSau.phi, ngay: vnToday(new Date()), lyDo: "sua_so_khach" as const, by: staffId }, luatMoi: meta.status === "confirmed" && meta.phiBenDatTra };
  return { ok: true, ghi: true, auditId, cau: [...cau, ...gac], detail, truoc: plan.before, sau: plan.after, phiSo };
}

/**
 * ADR-0114 D1 — lời nhắc khuyến mại khi bớt khách, cho phản hồi `money-edit` VÀ chi tiết đơn (MỘT hàm, hai nơi gọi). `khachLucXacNhan` = số khách trả tiền ĐÃ LƯU của mọi dịch
 * vụ (đóng băng sau xác nhận); `khachHienHanh` = số khách của đơn HIỆN HÀNH (`order` đã áp dòng điều chỉnh gần nhất). Giảm giá hiệu lực 0 thì không có gì để nhắc nên khỏi đọc thêm.
 * Không lưu cờ, không đổi số tiền (luật thuần: `canhBaoKhuyenMai` của src/shared/so-khach-van-phong.ts).
 */
async function nhacKhuyenMaiCuaDon(db: D1Database, order: OrderDetailDto): Promise<string | null> {
  if (order.giamGiaHieuLuc <= 0) return null; // lối thoát sớm cho đỡ đọc CSDL; luật vẫn ở `canhBaoKhuyenMai` (cùng một khoá giảm giá hiệu lực)
  const daLuu = await getStoredPax(db, order.id);
  return canhBaoKhuyenMai(order, soKhachTraTien(Array.from(daLuu.values(), (pax) => ({ pax }))), soKhachTraTien(order.services));
}

/**
 * ADR-0114 D2 — khối "Lịch sử số khách" của chi tiết đơn: dòng LÚC XÁC NHẬN (số khách đã lưu + tạm tính gốc), mỗi lần sửa, kết quả hiện hành. Chỉ GỌI sau khi route đã hỏi
 * `order.history.view` với đơn này (cùng điều kiện khối `history`). Nguồn: `order_service` (đóng băng) + `order_money_adjustment` theo `seq`; tạm tính mỗi dòng tính lại bằng
 * MỘT nguồn `effectiveSubtotal` trên MỌI dịch vụ (kể cả nhập tay) — không tin cột `subtotal_after` đã lưu; KHÔNG đọc chữ nhật ký. Dựng dòng ở src/shared/lich-su-so-khach.ts.
 */
async function lichSuSoKhachCuaDon(db: D1Database, order: OrderDetailDto): Promise<DongLichSuSoKhachDto[]> {
  const [daLuu, lanSua, dichVuTien, phiTien] = await Promise.all([getStoredPax(db, order.id), listAdjustments(db, order.id), getServicesForSubtotal(db, [order.id]), getPhiChoHieuLuc(db, [order.id])]);
  const tien = dichVuTien.get(order.id) ?? [];
  const phi = phiTien.get(order.id) ?? []; // Đợt C: tạm tính mỗi dòng gồm phí đưa đón theo khách tính lại
  return dungLichSuSoKhach({
    dichVu: order.services.map((s) => ({ id: s.id, catalogCode: s.catalogCode, name: s.name, pax: daLuu.get(s.id) ?? s.pax })),
    tamTinhKhoiTao: effectiveSubtotal(tien, phi, [], order.phiBenDatTra),
    lanSua: lanSua.map((l) => ({ seq: l.seq, sau: l.after, tamTinhSau: effectiveSubtotal(tien, phi, l.after, order.phiBenDatTra) })),
  });
}

/**
 * Sửa số khách qua đường hẹp của người phụ trách CẤP HẸP (FIELD, ADR-0014 điều 6) — CHỈ ghi thêm một dòng điều chỉnh, không đụng
 * order_service/order_item/cột tiền của orders. `body` là thân JSON THÔ (đã đọc từ request, route chưa kiểm; lý do chữ tự gõ — hành vi cũ, chưa đổi sang mã).
 * Soạn qua `soanSuaSoKhach` (một đường với văn phòng), chạy MỘT lô. Lưới e2e ở `tests/e2e/dispatch.mjs` khối D3 đọc thẳng cột đã lưu.
 */
/** Đầu vào `sau` + `tangTheoChang` của máy đồng bộ chuyến cho lệnh SỬA SỐ KHÁCH (cả hai đường — ADR-0104 Đ2, điểm gọi 6 và 7). */
function sauSuaSoKhach(trangThai: string, chang: readonly ChangSoNguoi[], truoc: readonly AdjustmentEntry[], sau: readonly AdjustmentEntry[]) {
  const s = soNguoiSauSuaKhach(chang, new Map(truoc.map((e) => [e.serviceId, e.pax])), new Map(sau.map((e) => [e.serviceId, e.pax])));
  return { sau: { trangThai, soNguoiTheoChang: s.soNguoiTheoChang }, tangTheoChang: s.tangTheoChang };
}

export async function editMoneyAsHandler(
  db: D1Database, orderId: string, staffId: string, body: Record<string, unknown> | null, traSau: HamTraSau & Pick<HamNoTraSau, "traSauCuaDon"> & NguoiGuiTraSau & { /** Người gọi chỉ xem đơn được giao (ADR-0295 C2). */ chiDuocGiao?: boolean }, noiChuyen: NoiChuyen,
  /** ADR-0251 Q2.2: `ctx.cauPhiDonTrenSo` của route (billing dựng câu dòng phí). */
  cauPhi: (i: VaoPhiSo) => Promise<KetQuaPhiSo | null>,
  soVeDaDung?: (orderId: string) => Promise<Map<string, number> | null>,
  cauGacDuoiSo?: CauGacDuoiSoVe,
): Promise<MoneyEditResult> {
  const meta = await getMeta(db, orderId);
  if (!meta) return { ok: false, code: "not_found" };
  if (meta.status !== "confirmed") return { ok: false, code: "not_confirmed" };
  const soan = await soanSuaSoKhach(db, orderId, staffId, body, "order_money_adjusted_by_field", traSau, soVeDaDung, cauGacDuoiSo);
  const loi = async (res: Response): Promise<Response> => (chiThaySoCanThu(meta, traSau.chiDuocGiao === true) ? boSoTrongLoi(res) : res); // ADR-0295 C2: câu từ chối không mang số nợ, hạn mức
  if (!soan.ok) return soan.code === "tra_sau" ? { ok: false, code: "trip_rule", res: await loi(soan.res) } : { ok: false, code: soan.code, message: soan.message };
  if (!soan.ghi) return { ok: true };
  const phiSo = await phiSoChoLenh(cauPhi, soan.phiSo.vao, soan.phiSo.luatMoi);
  if ("loi" in phiSo) return { ok: false, code: "trip_rule", res: phiSo.loi };
  // ADR-0104 Đ2 (điểm gọi 7): route dispatch truyền `noiChuyen` = ctx.dongBoChuyen; MỘT lô câu đơn + khúc chuyến (Q-2 = a: chỉ mở tối đa số vừa tăng).
  const dong = await noiChuyen({
    orderId, auditIdDon: soan.auditId, bayGioMs: Date.now(), cauDon: soan.cau,
    ...sauSuaSoKhach(meta.status, await openLegsByOrders(db, [orderId]), soan.truoc, soan.sau),
  });
  let kq: D1Result[] | null;
  try {
    kq = await chayLoSuaSoKhach(db, dong.lo, phiSo.cau, soan.auditId);
  } catch (e) {
    const res = dong.dichLoi(e) ?? dichLoiDuoiSoVeDaDung(e) ?? dichLoiTraSau(e);
    if (res) return { ok: false, code: "trip_rule", res: await loi(res) };
    throw e;
  }
  return kq !== null ? { ok: true, detail: soan.detail, dongBoChuyen: dong.sauKhiGhi(kq).dto } : { ok: false, code: "stale" };
}

/**
 * Dữ liệu cho màn "việc của tôi" (`GET /api/dispatch/mine`, module dispatch) — tái dùng `loadOrderView` (đã có overlay điều chỉnh, ADR-0014 điều 6)
 * rồi dựng lại TỪNG trường được phép (không trải đối tượng nguồn). Từ bản 1.6 (ADR-0030 S23-8, lượt 1): trả CẢ đơn nháp, chỉ loại đơn đã huỷ — trước đó
 * chỉ trả đơn đã xác nhận, nay HDV cũng thấy đơn nháp mình đang phụ trách (chưa có nút huỷ/sửa số khách cho đơn nháp: `myJobActions` ở giao diện quyết
 * theo `status`). Tiền: chủ dự án quyết 2026-09-27 (Task 1.8): HDV cần biết còn thu bao nhiêu — mở ĐÚNG ba trường tiền cấp đơn (`total`,
 * `depositAmount`, `remainingAmount`, số hiện hành sau điều chỉnh của `loadOrderView` — ADR-0017 điều 5), dựa trên quyền `money.view` (assigned) đã
 * cấp từ Task 1.5/ADR-0017; route hỏi ô đó trước khi gọi hàm này. Không giá từng dòng, không giảm giá, không ghi chú thanh toán.
 * `orderIds` do `dispatch` truyền vào (đơn mà staff gọi đang là người phụ trách — dispatch tự tra, orders
 * không biết khái niệm "người phụ trách"). `editablePaxCodes` tính từ đơn GỐC (`findOrder`, trước overlay) qua `editablePaxCodesOf` — KHÔNG tính từ
 * `items` của bản đã overlay (`loadOrderView`), vì overlay có thể bỏ hẳn dòng của một loại khách đã bị sửa về 0, làm loại đó biến mất khỏi ô nhập
 * (lỗi thật, kiểm độc lập 2026-09-22).
 */
export async function getMyAssignments(db: D1Database, orderIds: readonly string[], /** ADR-0295 C2: người gọi chỉ xem đơn được giao ⇒ đơn theo luật sổ mới không kèm Tổng tiền (màn hiện số cần thu). */ chiDuocGiao: boolean): Promise<MyAssignmentDto[]> {
  const [views, originals] = await Promise.all([
    Promise.all(orderIds.map((id) => loadOrderView(db, id, false))), // "việc của tôi" không trả chặng — không cần dấu đặt gấp
    Promise.all(orderIds.map((id) => findOrder(db, id))),
  ]);
  const originalById = new Map(originals.flatMap((o) => (o ? [[o.id, o] as const] : [])));
  return views
    .filter((o): o is OrderDetailDto => o !== null && o.status !== "cancelled")
    .map((o) => {
      const editableById = new Map(originalById.get(o.id)!.services.map((s) => [s.id, editablePaxCodesOf(s)]));
      return {
        orderId: o.id,
        orderCode: o.orderCode,
        customerName: o.customerName,
        customerPhone: o.customerPhone,
        status: o.status,
        ...(chiThaySoCanThu(o, chiDuocGiao) ? {} : { total: o.total }),
        traLucCheckin: o.traLucCheckin, // ADR-0230 Đ2: nhắc HDV thu tiền mặt lúc check-in
        services: o.services.map((s) => ({
          id: s.id,
          name: s.name,
          catalogCode: s.catalogCode,
          pax: s.pax,
          editablePaxCodes: [...(editableById.get(s.id) ?? [])],
          departDate: s.departDate,
          departTime: s.departTime,
          pickupTime: s.pickupTime,
          pickupPlace: s.pickupPlace,
          checkinDate: s.checkinDate,
          checkinTime: s.checkinTime,
          checkinPlace: s.checkinPlace,
          note: s.note,
        })),
      };
    });
}

/**
 * HÀM CÔNG BỐ (sổ đại lý đợt 1; đợt 2 billing dùng lại): phần thương mại của một đơn, ĐÃ đọc nhưng CHƯA phân quyền — nơi gọi hỏi `can(...)` rồi qua `dungThuongMai` để chọn DTO theo người xem.
 * Thành tiền / số khách mỗi dòng lấy từ DTO đơn HIỆN HÀNH (`loadOrderView`, đã áp dòng điều chỉnh) — một công thức `soKhachTinhHoaHong`; mức là mức ĐÃ CHỤP (A-2). Đơn nháp ⇒ bản tính
 * thử theo bảng hôm nay (`duKien`, KHÔNG ghi); đơn xác nhận chưa có bản chụp (trước đợt 1) ⇒ `chuaChup`; đơn huỷ / không có ⇒ null.
 * KHÔNG tự kiểm quyền — chỉ gọi trong THÂN một `route(…)`, SAU `can()` (bài src/orders-cong-bo.test.ts).
 */
export async function phanThuongMaiCuaDon(db: D1Database, orderId: string): Promise<PhanThuongMai | null> {
  const don = await loadOrderView(db, orderId, false);
  if (!don || don.status === "cancelled") return null;
  // ADR-0229 Đ10: DTO đơn không mang số tăng mùa vụ — đọc từ bản chụp dòng đơn rồi gắn vào chỉ để tính cơ sở hoa hồng.
  const tang = await tangMuaVuTheoDichVu(db, [orderId]);
  const dichVu = kemTangMuaVu(don.services, tang).map((s) => ({ id: s.id, name: s.name, ...tienChoHoaHong(s) }));
  let chup: BanChup[];
  let duKien = false;
  let chuaChup = false;
  const ghiTay = new Set<string>();
  if (don.status === "draft") {
    duKien = true;
    const ngay = vnToday(new Date());
    const bang = await docBangChoChup(db, { bookerPartyId: don.bookerPartyId, catalogCodes: don.services.flatMap((s) => (s.catalogCode ? [s.catalogCode] : [])), ngay });
    chup = chupDon({
      nguoiHuong: bang.nguoiHuong, ngay, muc: bang.muc, gan: bang.gan, ganRieng: bang.ganRieng, dieuKhoan: bang.dieuKhoan,
      dong: don.services.map((s) => ({ serviceId: s.id, catalogCode: s.catalogCode, groupCode: s.catalogCode ? (bang.nhom.get(s.catalogCode) ?? null) : null })),
    });
  } else {
    const rows = await banChupHienHanh(db, orderId);
    if (rows.length === 0) {
      chuaChup = true;
      chup = don.services.map((s) => chuaCoBanChup(s.id));
    } else {
      chup = rows.map(banChupTuDb);
      for (const r of rows) if (r.source === "MANUAL") ghiTay.add(r.order_service_id);
    }
  }
  const cty = await ownerCompany(db);
  const ids = chup.flatMap((c) => [c.beneficiaryPartyId, ...(c.cungUng.status === "SET" ? [c.cungUng.sellerPartyId] : [])]).filter((x): x is string => x !== null);
  // Đợt C, Task 5: Σ phí đưa đón HIỆN HÀNH (`loadOrderView` đã tính lại theo số khách mới) — không vào hoa hồng (`dichVu` chỉ dòng dịch vụ), chỉ để billing cộng vào thành tiền trước giảm.
  const phiDon = (don.phiDuaDon?.dong ?? []).reduce((t, d) => t + d.lineTotal, 0);
  return { duKien, chuaChup, chup, dichVu, ten: await tenHoSo(db, ids), congTyChuId: cty?.partyId ?? null, giamGiaHieuLuc: don.giamGiaHieuLuc, phiDon, phiTrongPhaiThu: phiTrongPhaiThuTheoCo(don.phiBenDatTra, phiDon), phiThieu: (don.phiDuaDon?.thieu.length ?? 0) > 0, ghiTay };
}

/** Bán hàng người lập đã mời trên đơn NHÁP, kiểm lại hôm nay (mất quyền / ngưng ⇒ null). Chỉ gọi sau cổng «người lập». */
async function banHangMoiCuaNhap(db: D1Database, banHang: BanHangNoi, orderId: string): Promise<{ staffId: string; name: string } | null> {
  const party = await nguoiDuocMoiCuaDon(db, orderId);
  if (party === null) return null;
  const x = await banHang.kiemBanHangMoiTheoHoSo(party);
  return x.ok ? { staffId: x.staffId, name: x.name } : null;
}

/** ADR-0172 Đ3 mục 3 / ADR-0173 Đ1 mục 3: khối Trả sau trên màn đơn (đơn Trả sau đã xác nhận). Không đọc được nợ ⇒ null (giao diện không vẽ, máy chủ vẫn chặn ở cổng). */
async function traSauTrenDon(
  db: D1Database, traSauCuaDon: HamNoTraSau["traSauCuaDon"], staff: StaffProfile, order: { id: string; hanTra: string | null; hetAnHan: string | null },
): Promise<NonNullable<OrderDetailResponse["traSau"]> | null> {
  const t = await traSauCuaDon(order.id);
  if (!t) return null;
  // ADR-0273 Đ1 mục 8, 12: ai duyệt, lý do, cờ tự duyệt — KHÔNG gửi cho tài khoản giữ quyền Đối tác (họ chỉ thấy «Trả sau» và hạn trả), và cũng không gửi cho người không có ô
  // duyệt (Hướng dẫn viên, Thực tập…): lý do là chữ tự do (`thayNguoiDuyet`).
  const theoDuyet = thayNguoiDuyet(staff) ? await theoDuyetTrenDon(db, order.id) : undefined;
  return {
    no: t.no, trangThai: trangThaiHan({ hanTra: order.hanTra, hetAnHan: order.hetAnHan, bayGio: new Date().toISOString(), no: t.no }),
    coQuyenAnHan: can(staff, "credit.due.extend") && !holdsPartner(staff) && t.no > 0,
    ...(theoDuyet ? { theoDuyet } : {}),
  };
}

/**
 * ADR-0273 Đ1 mục 12 — cờ nút «Duyệt trả sau» của trang đơn: đủ quyền với ĐÚNG đơn này, đơn ở trạng thái duyệt được (cùng hàm `maDonKhongDuyet` với lệnh) và công tắc đang bật.
 * Thứ tự rẻ trước: quyền và trạng thái không tốn câu đọc; công tắc chỉ đọc khi hai điều trên đã đạt. Vé, công nợ, hai mức trần… lệnh xét lúc bấm.
 */
async function nutDuyetTraSau(
  duyetTraSauBat: () => Promise<boolean>, staff: StaffProfile,
  order: { staffId: string; status: string; paymentTerm: "PREPAID" | "CREDIT"; deliveredAt: string | null; traLucCheckin: boolean; bookerPartyId: string | null; bookerLaDoiTac: boolean }, giao: boolean,
): Promise<boolean> {
  if (!duocDuyetTraSau(staff, { nguoiLapId: order.staffId, giao, bookerPartyId: order.bookerPartyId })) return false;
  if (maDonKhongDuyet({ status: order.status, paymentTerm: order.paymentTerm, deliveredAt: order.deliveredAt, traLucCheckin: order.traLucCheckin, bookerPartyId: order.bookerPartyId, laDonDoiTac: order.bookerLaDoiTac }) !== null) return false;
  return duyetTraSauBat();
}

export const ordersModule: AppModule = {
  name: "orders",
  routes: [
    // ADR-0136 (Task 3.3): Gửi xác nhận / Rút lại / Quyết định / danh sách chờ / cài đặt cờ. ĐỨNG ĐẦU mảng: `GET /api/orders/cho-xac-nhan` phải thắng `GET /api/orders/:id` (router lấy route ĐẦU TIÊN khớp).
    // ADR-0238 Đ6 (Task 3): Xoá / Khôi phục / trang Thùng rác. ĐỨNG ĐẦU mảng: `GET /api/orders/thung-rac` phải thắng `GET /api/orders/:id`.
    ...thungRacRoutes(),
    ...xoaHanRoutes(), // ADR-0288
    ...xacNhanRoutes(xetDatGapSua satisfies XetDatGapSua),
    ...duyetTraSauRoutes(), // ADR-0273: lệnh «Duyệt trả sau» cho từng đơn — thân ở duyet-tra-sau-route.ts
    ...checkinDichVuRoutes(), // ADR-0237: dấu «Trả lúc check-in» theo nhóm / dịch vụ — thân ở checkin-dich-vu-route.ts
    ...thanhVienRoutes(), // ADR-0213 Đ8 (mốc B2 Task 16): gửi người quản lý / rút lại / trả lại — thân ở thanh-vien-route.ts
    // «NHÁP CHỜ» TRÊN MÀN TỔ CHỨC (ADR-0213 Đ8; mốc B2 Task 18 phần 1a): chỉ đọc. Cổng `staff` + `order.create` + giữ quyền Đối tác + người quản lý CÓ HIỆU LỰC của chính tổ chức `:id` —
    // `ctx.laQuanLyCuaBen` (gốc lắp ráp; MỘT định nghĩa Đ2.8 `laQuanLyCoHieuLuc`, cùng định nghĩa `quyenToChuc().quanLy` của parties — orders không import được hàm vai của parties), đúng khuôn
    // route anh em GET /api/pricing/cap-cua-to-chuc/:id. Toàn quyền, văn phòng, thành viên, người quản lý tổ chức khác ⇒ 403 trước mọi câu đọc đơn. «Ai thấy nháp nào»: câu SQL chỉ chọn ỨNG VIÊN
    // (nháp tư cách thành viên lúc lập có bên đặt là tổ chức này), từng dòng lọc bằng `quanLyThayNhapThanhVien` (xem-don-nhap.ts — cùng hàm của đường đọc một nháp) nên mọi dòng mở được bằng
    // GET /api/orders/:id. Không tên / số điện thoại khách. Đường dẫn 4 đoạn: không đụng GET /api/to-chuc/:id của parties.
    route("GET", "/api/to-chuc/:id/nhap-thanh-vien", "staff", async ({ env, params, staff, laQuanLyCuaBen, cheDoThanhVien }) => {
      const org = params.id!;
      if (!can(staff, "order.create") || !holdsPartner(staff) || !(await laQuanLyCuaBen(org))) return error(403, "forbidden", "Chỉ người quản lý của tổ chức mới xem được nháp của thành viên.");
      const [cheDo, dong] = await Promise.all([cheDoThanhVien(org), nhapThanhVienCuaToChuc(env.DB, org, staff.id)]);
      const nhap = dong
        .filter((d) => quanLyThayNhapThanhVien({ laQuanLyCoHieuLuc: true, nguoiLapLaThanhVienLucLap: true, cheDo, dangChoQuanLy: d.cho_quan_ly === 1 }))
        .map((d) => ({ id: d.id, maDon: d.order_code, nguoiLap: d.nguoi_lap, ngayDi: d.ngay_di, choQuanLy: d.cho_quan_ly === 1, choVanPhong: d.cho_van_phong === 1 }));
      return json({ nhap } satisfies NhapThanhVienResponse);
    }),
    // ADR-0061 điều 6: công tắc "Dịch vụ nhập tay". Hai route thuộc module orders (bảng ord_manual_service_policy) nhưng CỐ Ý không nằm dưới /api/orders:
    // đổi chính sách không phải thay đổi một đơn (không thuộc bài baoThayDoi của src/bang-tin-guard.test.ts), và tránh bẫy router ":id".
    // ĐỌC (cổng orders): form lập đơn biết hiện nút theo `duocDung` (= duocNhapTay của CHÍNH người gọi). Chỉ người lập đơn cần biết → hỏi order.create
    // (ADR-0019 điều 6: route sau cổng phải hỏi bảng; chỉ-HDV, Kế toán không lập đơn → 403). Toàn quyền có order.create nên màn cài đặt đọc cùng route.
    route("GET", "/api/cai-dat/nhap-tay", "orders", async ({ env, staff }) => {
      if (!can(staff, "order.create")) return error(403, "forbidden", "Tài khoản này không lập đơn nên không dùng dịch vụ nhập tay.");
      const { bat } = await manualPolicy(env.DB, new Date().toISOString());
      return json({ batNhapTay: bat, duocDung: duocNhapTay(staff, bat), doiDuoc: can(staff, "settings.ops") } satisfies NhapTayResponse);
    }),
    // GHI (cổng admin): chỉ ô settings.ops (hôm nay chỉ Toàn quyền — Quản trị qua cổng nhưng 403). Đổi = chèn dòng mới, valid_from_at = lúc ghi, không lùi
    // (đi SAU dòng mới nhất, không trùng UNIQUE). Gửi CÙNG trạng thái đang hiệu lực = 200, không ghi dòng, không nhật ký. Nhật ký không gắn đơn (orderId NULL).
    // Hai lệnh cùng lúc cùng mốc ⇒ lệnh thua va UNIQUE ⇒ 409 `stale` (lô không áp).
    // Miễn trừ có tên ở bài NT-F7 (src/modules/billing/sau-da-giao.test.ts): không ghi đơn nào, không có đơn để khoá sau "Đã giao".
    route("POST", "/api/cai-dat/nhap-tay", "admin", async ({ env, request, staff }) => {
      if (!can(staff, "settings.ops")) return error(403, "forbidden", "Chỉ Quản trị hệ thống bật / tắt được dịch vụ nhập tay.");
      const body = (await readJson(request)) as { batNhapTay?: unknown } | null;
      if (!body || typeof body !== "object" || typeof body.batNhapTay !== "boolean") return error(400, "invalid_input", "Chọn bật hoặc tắt dịch vụ nhập tay.");
      const muon = body.batNhapTay;
      const now = new Date();
      const hienTai = await manualPolicy(env.DB, now.toISOString());
      if (hienTai.bat !== muon) {
        const sau = hienTai.moiNhat && Date.parse(hienTai.moiNhat) >= now.getTime() ? new Date(Date.parse(hienTai.moiNhat) + 1) : now;
        const at = sau.toISOString();
        try {
          await env.DB.batch([
            manualPolicyInsert(env.DB, crypto.randomUUID(), muon, at, staff.id),
            auditStatement(env.DB, { staffId: staff.id, action: "manual_service_policy_changed", at, targetType: "system", detail: muon ? "Bật dịch vụ nhập tay" : "Tắt dịch vụ nhập tay" }),
          ]);
        } catch (e) {
          // Hai lệnh đổi cùng lúc (kiểm độc lập VỪA-2): lệnh sau va UNIQUE valid_from_at ⇒ cả lô không áp (không dòng, không nhật ký) — báo tải lại, không 500.
          if (/UNIQUE/i.test(String((e as Error)?.message ?? e))) return error(409, "stale", "Công tắc vừa được đổi — tải lại rồi thử lại.");
          throw e;
        }
      }
      return json({ batNhapTay: muon, duocDung: duocNhapTay(staff, muon), doiDuoc: true } satisfies NhapTayResponse);
    }),

    // ADR-0134 Đ5, Đ6: bộ khung giờ đón dùng chung + câu lưu ý (bảng ord_pickup_slot_policy). Khuôn đúng hai route công tắc nhập tay ở trên (cùng lý do không
    // nằm dưới /api/orders). ĐỌC (cổng orders): người lập đơn — ô order.create — HOẶC người điền giờ ở bảng «Còn vé» — ô order.confirm.review (Kế toán, HDV nội bộ; ADR-0154 Đ1.5:
    // khung chỉ có nghĩa với người chọn giờ, mà người chốt giờ cho đơn Đối tác không phải người lập). Tài khoản không có ô nào → 403. Dòng đọc được kiểm lại bằng luật thuần;
    // hỏng (không thể xảy ra qua route ghi) → trả bộ mặc định thay vì 500, form vẫn dùng được.
    route("GET", "/api/cai-dat/khung-gio-don", "orders", async ({ env, staff, url }) => {
      if (!can(staff, "order.create") && !can(staff, "order.confirm.review")) return error(403, "forbidden", "Tài khoản này không dùng khung giờ đón.");
      // ADR-0254 Đ1.6: `?diemDen=` = một mã (tra riêng rồi chung) | `chung` (đúng dòng chung — màn cài đặt) | vắng (điểm đến mặc định). Mã lạ ⇒ 400.
      const q = (url.searchParams.get("diemDen") ?? "").trim();
      let diemDen: string | null;
      if (q === "chung") diemDen = null;
      else if (q === "") diemDen = await diemDenMacDinh(env.DB);
      else if (MA_DIEM_DEN_RE.test(q) && (await diemDenCoThat(env.DB, q))) diemDen = q;
      else return error(400, "invalid_input", CAU_DIEM_DEN_KHONG_CO);
      const p = await khungGioDonTheoDiemDen(env.DB, new Date().toISOString(), diemDen);
      return json({ khung: p.khung, luuY: p.luuY, doiDuoc: can(staff, "settings.ops"), rieng: p.rieng } satisfies KhungGioDonResponse);
    }),
    // GHI (cổng admin): chỉ ô settings.ops (hôm nay chỉ Toàn quyền). Chèn dòng mới, valid_from_at = max(lúc ghi, mới nhất CẢ BẢNG + 1 ms), MỘT lô kèm nhật ký không
    // gắn đơn (`pickup_slot_policy_changed`, ghi số khung + TÊN phạm vi — không chép chữ người gõ); va UNIQUE (hai lệnh cùng mốc) → 409 `stale`, lô không áp.
    // Không ghi đơn nào (như công tắc nhập tay — miễn trừ NT-F7). ADR-0254 Đ1.3, Đ1.6: thân thêm `diemDen` (mã | vắng / null / rỗng = CHUNG, như trước bản này) và
    // `dungChung` (true = điểm đến quay về giá trị chung: dòng mang use_common = 1, khung và câu chép của dòng chung đang áp lúc ghi). KHÔNG thêm khoá đọc-rồi-ghi
    // (ADR-0254 «Điều đi kèm»): hai người lưu liền nhau thì người sau thắng, như hôm nay.
    route("POST", "/api/cai-dat/khung-gio-don", "admin", async ({ env, request, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "settings.ops")) return error(403, "forbidden", "Chỉ Quản trị hệ thống đổi được khung giờ đón.");
      const body = (await readJson(request)) as { khung?: unknown; luuY?: unknown; diemDen?: unknown; dungChung?: unknown } | null;
      if (!body || typeof body !== "object") return error(400, "invalid_input", "Dữ liệu khung giờ đón không hợp lệ.");
      if (body.diemDen !== undefined && body.diemDen !== null && typeof body.diemDen !== "string") return error(400, "invalid_input", CAU_DIEM_DEN_KHONG_CO);
      if (body.dungChung !== undefined && typeof body.dungChung !== "boolean") return error(400, "invalid_input", "Dữ liệu khung giờ đón không hợp lệ.");
      const ma = typeof body.diemDen === "string" ? body.diemDen.trim() : "";
      const diemDen = ma === "" ? null : ma;
      const dungChung = body.dungChung === true;
      if (dungChung && diemDen === null) return error(400, "invalid_input", "Dữ liệu khung giờ đón không hợp lệ."); // «dùng chung» chỉ có nghĩa với một điểm đến
      let tenPhamVi = "Chung cho mọi điểm đến";
      if (diemDen !== null) {
        // ADR-0267 bản một (người kiểm độc lập 12/12, V-1): điểm đến đã xoá ⇒ 410. Bảng `ord_pickup_slot_policy` không có trigger đọc dấu của điểm đến và câu tra tên bên dưới đọc
        // view không lọc (lịch sử giữ tên) — cổng này là lớp chặn duy nhất.
        const daXoa = MA_DIEM_DEN_RE.test(diemDen) ? await chanGhiCauHinhDaXoa("diem_den", diemDen) : null;
        if (daXoa) return daXoa;
        const ten = MA_DIEM_DEN_RE.test(diemDen) ? (await tenHaiDiemDen(env.DB, diemDen, diemDen)).get(diemDen) : undefined;
        if (ten === undefined) return error(400, "invalid_input", CAU_DIEM_DEN_KHONG_CO);
        tenPhamVi = ten;
      }
      const now = new Date();
      const hienTai = await khungGioDonTheoDiemDen(env.DB, now.toISOString(), null); // dòng CHUNG đang áp (+ mốc mới nhất cả bảng)
      let khung: KhungGio[];
      let luuYCau: string;
      if (dungChung) {
        khung = hienTai.khung;
        luuYCau = hienTai.luuY;
      } else {
        const k = kiemDanhSachKhung(body.khung);
        if (!k.ok) return error(400, "invalid_input", k.loi);
        const luuY = kiemCauLuuY(body.luuY);
        if (!luuY.ok) return error(400, "invalid_input", luuY.loi);
        khung = k.khung;
        luuYCau = luuY.cau;
      }
      const at = (hienTai.moiNhat && Date.parse(hienTai.moiNhat) >= now.getTime() ? new Date(Date.parse(hienTai.moiNhat) + 1) : now).toISOString();
      const detail = dungChung ? `Dùng giá trị chung — ${tenPhamVi}` : `Đặt ${khung.length} khung giờ đón — ${tenPhamVi}`;
      try {
        await env.DB.batch([
          slotPolicyInsert(env.DB, crypto.randomUUID(), JSON.stringify(khung), luuYCau, at, staff.id, diemDen, dungChung),
          auditStatement(env.DB, { staffId: staff.id, action: "pickup_slot_policy_changed", at, targetType: "system", detail }),
        ]);
      } catch (e) {
        if (/UNIQUE/i.test(String((e as Error)?.message ?? e))) return error(409, "stale", "Khung giờ đón vừa được đổi — tải lại rồi thử lại.");
        throw e;
      }
      return json({ khung, luuY: luuYCau, doiDuoc: true, rieng: !dungChung && diemDen !== null } satisfies KhungGioDonResponse);
    }),

    // Trang chủ (docs/superpowers/sdd/2026-09-23-trang-chu-moi): số liệu TOÀN CÔNG TY + "Chuyến đón hôm nay" (`OrderSummaryDto[]` có tên/SĐT khách, tiền).
    // ADR-0019 điều 1–2: cổng "orders" chỉ lọc thô; thân hỏi ba ô KHÔNG ngữ cảnh (= xem được MỌI đơn, mọi tiền, mọi liên hệ) TRƯỚC mọi truy vấn —
    // Đối tác/Thực tập (`own`) → 403. Nếu sau này `money.view`/`contact.view` của một mã bị thu hẹp (vd `assigned`), Trang chủ của mã đó 403 chứ
    // không trả số toàn công ty (Review Focus 4).
    // PHẢI đứng TRƯỚC route "GET /api/orders/:id" ở dưới: router (`match()`) khớp path theo VỊ TRÍ đoạn, nên ":id" cũng khớp chuỗi "dashboard" —
    // `createApp` lấy candidate ĐẦU TIÊN cùng method trong mảng `routes` (thứ tự khai ở đây), route này đứng trước nên thắng.
    // `ordersWithHandler` (ADR-0030 S20-13): tập đơn đang có người phụ trách cho ô "Chưa phụ trách" — gốc lắp ráp nối vào dispatch, orders không tự đọc.
    route("GET", "/api/orders/dashboard", "orders", async ({ env, staff, ordersWithHandler }) => {
      if (!can(staff, "order.view") || !can(staff, "money.view") || !can(staff, "contact.view")) return FORBIDDEN_VIEW();
      const today = vnToday(new Date());
      const { from, to } = vnWeekRange(today);
      const data = await getDashboard(env.DB, staff.id, today, from, to, ordersWithHandler);
      // ADR-0226: ba ngày «Chuyến đón» cũng bỏ Tổng bán lẻ của đơn đối tác cho Kế toán thuần (cùng hàm với danh sách).
      const [homNay, ngayMai, ngayKia] = await Promise.all([data.today, data.tomorrow, data.dayAfter].map((ds) => boTongDonDaiLy(env.DB, staff, ds)));
      return json({ ...data, today: homNay!, tomorrow: ngayMai!, dayAfter: ngayKia!, revenueWeek: { ...data.revenueWeek, from, to } } satisfies DashboardResponse);
    }),

    // Huy hiệu "Đơn hàng" ở thanh bên: CHỈ số đơn chưa xác nhận, một câu D1 (trước: nguyên Bảng điều khiển ~15 câu ở mọi trang). CÙNG ba ô quyền với dashboard
    // (bài `dem-nhap.test.ts` ép cùng mã trạng thái cho mọi loại tài khoản). PHẢI đứng TRƯỚC "GET /api/orders/:id" (":id" cũng khớp chữ "dem-nhap").
    route("GET", "/api/orders/dem-nhap", "orders", async ({ env, staff }) => {
      if (!can(staff, "order.view") || !can(staff, "money.view") || !can(staff, "contact.view")) return FORBIDDEN_VIEW();
      return json({ draftCount: await countDrafts(env.DB, staff.id) } satisfies DraftCountResponse);
    }),

    // Hàng chờ nhận (ADR-0030 S23-1, S23-2): PHẦN HẸP của các đơn chưa có người phụ trách, chưa huỷ, chưa qua ngày đi — hướng dẫn viên xem để bấm Nhận
    // (`PUT /api/orders/:id/handler`, module dispatch). PHẢI đứng TRƯỚC "GET /api/orders/:id" (cùng lý do với route dashboard ở trên — ":id" cũng khớp
    // chữ "pool"; Review Focus 3). Kiểm quyền TRƯỚC mọi đọc: ô `order.pool.view` (Hướng dẫn viên, Toàn quyền — Quản trị KHÔNG có: đã thấy đủ mọi đơn
    // qua `order.view`) VÀ không mang quyền Đối tác (tài khoản lai, Q-M — một trong "bốn cửa" của S20-5). Không đòi `contact.view`: nơi đón/giờ đón ở
    // phần hẹp là ngoại lệ có tên của ô đó, bù bằng che dãy số (`pool.ts`). Tập đơn đang có người hỏi qua `ordersWithHandler` (gốc lắp ráp nối vào
    // dispatch — S20-13), không SQL nào của orders đọc view của dispatch.
    route("GET", "/api/orders/pool", "orders", async ({ env, url, staff, ordersWithHandler }) => {
      if (!can(staff, "order.pool.view") || holdsPartner(staff)) return FORBIDDEN_VIEW();
      // ADR-0253 Đ2.5: «Chờ nhận» lọc theo điểm đến chụp trên đơn — vắng / rỗng ⇒ mọi điểm đến; sai dạng ⇒ 400. Lọc ở máy chủ, không thêm trường vào phần hẹp (`pool.ts`).
      const ddLoc = (url.searchParams.get("diemDen") ?? "").trim();
      if (ddLoc !== "" && !MA_DIEM_DEN_RE.test(ddLoc)) return error(400, "invalid_input", CAU_DIEM_DEN_KHONG_CO);
      const today = vnToday(new Date());
      const tatCa = await listPoolSources(env.DB, today);
      const ddCua = ddLoc === "" ? null : await diemDenCuaCacDon(env.DB, tatCa.map((o) => o.id));
      const sources = ddCua === null ? tatCa : tatCa.filter((o) => ddCua.get(o.id) === ddLoc);
      const ids = sources.map((o) => o.id);
      const [withHandler, traLai] = await Promise.all([ordersWithHandler(ids), donDuocTraLai(env.DB, ids)]);
      return json({ orders: toPoolOrders(sources, withHandler, today, traLai) } satisfies PoolResponse);
    }),

    // Mốc tối thiểu cho biểu mẫu đơn CHƯA lưu (ruling R-P15 của điều phối, 29/9 — kế hoạch I31 cách (a)): người LẬP đơn đọc con số mốc + cảnh báo sát mốc
    // của chính sách HIỆN HÀNH để màn cảnh báo "dưới mốc" ngay khi gõ (CHỈ hiển thị — máy chủ vẫn quyết lúc lưu / xác nhận: `canhBaoMoc`, 409). Không đọc
    // bảng vc_: qua hàm tiêm `ctx.mocToiThieu` (gốc lắp ráp); thiếu hàm tiêm / chính sách rỗng → 503 như cổng Xác nhận (không đoán con số). PHẢI đứng TRƯỚC
    // "GET /api/orders/:id" (cùng lý do với route dashboard, pool ở trên — ":id" cũng khớp chữ "moc-toi-thieu").
    route("GET", "/api/orders/moc-toi-thieu", "orders", async ({ staff, mocToiThieu }) => {
      if (!can(staff, "order.create")) return error(403, "forbidden", "Bạn không lập đơn nên không cần hạn chốt trước giờ đón.");
      const moc = await mocToiThieu();
      if (!moc) return MOC_CHUA_CO();
      return json({ mocToiThieuPhut: moc.phut, canhBaoPhut: moc.canhBaoPhut } satisfies MocToiThieuResponse);
    }),

    // ADR-0214 Đ3 (Task 6): công tắc phí đưa đón cho biểu mẫu đơn CHƯA lưu — người lập đơn đọc «phí có đang áp hôm nay không» để hiện / ẩn ô chọn phí của mỗi lượt đón. Máy chủ so ngày (giờ
    // Việt Nam), trình duyệt không tính. CHỈ hiển thị: máy chủ vẫn quyết lúc lưu / xác nhận. PHẢI đứng TRƯỚC "GET /api/orders/:id" (cùng lý do với route mốc ở trên).
    // ADR-0254 Đ2.6: `?diemDen=` = điểm đến của biểu mẫu (vắng = điểm đến mặc định); mã lạ ⇒ 400.
    route("GET", "/api/orders/phi-don-ap", "orders", async ({ env, staff, url }) => {
      if (!can(staff, "order.create")) return error(403, "forbidden", "Bạn không lập đơn nên không cần biết phí đưa đón có đang áp không.");
      const q = (url.searchParams.get("diemDen") ?? "").trim();
      if (q !== "" && !(MA_DIEM_DEN_RE.test(q) && (await diemDenCoThat(env.DB, q)))) return error(400, "invalid_input", CAU_DIEM_DEN_KHONG_CO);
      const batDau = await ngayBatDauApPhiDon(env.DB, q === "" ? await diemDenMacDinh(env.DB) : q);
      return json({ dangAp: batDau !== null && vnToday(new Date()) >= batDau } satisfies PhiDonApResponse);
    }),

    // ADR-0243 Đ1, Đ2, Đ3: TÍNH THỬ hoa hồng của đơn CHƯA gửi cho tài khoản giữ quyền Đối tác (kể cả lai). Thân như thân lập đơn, không đòi khách. CHỈ ĐỌC dạng POST: không lô, không nhật ký
    // (hàng rào tĩnh ở src/modules/orders/tinh-thu-route.test.ts). Kiểm bằng ĐÚNG các hàm của lệnh lập đơn (`kiemDichVuCuaThan` = phần dịch vụ của validateOrder, `priceGuard`, tư cách
    // `benDangThayMat`), tính bằng ĐÚNG công thức của đơn nháp và lệnh Xác nhận (`chupThuTheoThan` = docBangChoChup + chupDon, `dungThuongMai`, `tinhPhiNhap`). Ai thấy: MỘT hàm
    // `cheDoThuongMai` như route đọc phần hoa hồng; mọi kết quả khác «doiTac» ⇒ 404. Không chạy lại luật bán theo loại, ngừng bán theo ngày, Trả sau, chính sách trường (phán quyết R5):
    // các cổng đó từ chối lúc gửi, không đổi con số. PHẢI đứng TRƯỚC "/api/orders/:id" (cùng lý do với route mốc ở trên).
    route("POST", "/api/orders/tinh-thu", "orders", async ({ env, request, staff, benDangThayMat, laQuanLyCuaBen }) => {
      if (!can(staff, "order.create")) return CANNOT_CREATE();
      if (!holdsPartner(staff)) return FORBIDDEN();
      const thanGui = await readJson(request);
      if (coPhiDonTrongThan(thanGui)) return TRANSFER_FEE_NOT_ALLOWED(); // ADR-0214 Đ2: Đối tác không gửi mức phí — cùng mã với lệnh lập đơn
      const body = await thanKhiKhongNhapNoiDon(env.DB, staff, thanGui, new Date().toISOString());
      if (!body || typeof body !== "object" || Array.isArray(body)) return error(400, "invalid_input", "Dữ liệu đơn không hợp lệ.");
      // ADR-0253 Đ2.5: cùng luật điểm đến với lệnh lập đơn (đọc từ thân GỐC).
      const ddGui = docDiemDen(thanGui);
      if (!ddGui.ok) return failure(ddGui);
      const dd = await diemDenChoLenh(env.DB, ddGui.ma, null);
      if (!dd.ok) return error(400, "invalid_input", dd.message);
      const ctx = await validationContext(env.DB, null, dd.ma);
      const kiem = kiemDichVuCuaThan(body, ctx);
      if (!kiem.ok) return failure(kiem);
      const guard = priceGuard(staff, kiem.value, ctx, (await manualPolicy(env.DB, new Date().toISOString())).bat); // ADR-0061: công tắc đọc một lần
      if (guard) return guard;
      const thayMat = await benDangThayMat(tuCachGui(thanGui));
      if (!thayMat.ok) return loiTuCach(thayMat.loi);
      if (thayMat.chon === null) return NOT_FOUND();
      const benDat = thayMat.chon.partyId; // cùng hồ sơ mà `benDatCuaTaiKhoan` ép khi gửi (tư cách đã chọn)
      const ngay = vnToday(new Date());
      const { services } = kiem.value;
      const { chup, dichVu } = await chupThuTheoThan(env.DB, services, benDat, ngay);
      if (!coNguoiHuongDon(chup)) return NOT_FOUND();
      const nguoiHuong = chup.map((c) => c.beneficiaryPartyId);
      const che = cheDoThuongMai({
        laDoiTac: true, laDonCuaMinh: true, coXemDon: true, coXemThuongMai: can(staff, "order.terms.view", { ownerId: staff.id }), chiXemDonDuocGiao: false, partyId: staff.partyId,
        nguoiHuong, quanLyCuaBen: await quanLyCuaCacBen(staff, nguoiHuong, laQuanLyCuaBen),
      });
      if (che !== "doiTac") return NOT_FOUND();
      const phi = await tinhPhiNhap(env.DB, dichVuNhapChoPhi(services), { bookerPartyId: benDat, doiTay: doiTayTheoThan(services, new Map(), staff.id), ngay, diemDen: dd.ma });
      const tm = dungThuongMai({ laDoiTac: true, xemNguoiBan: false, duKien: true, chuaChup: false, chup, dichVu, ten: new Map(), congTyChuId: null, giamGiaHieuLuc: 0, phiDon: 0, phiTrongPhaiThu: 0, phiThieu: false }); // phí và số trả Công ty của màn tính thử do `dungTinhThu` tính (DTO dòng + tổng, không đọc hai trường phí)
      if (!("doiTac" in tm)) return NOT_FOUND();
      return json(dungTinhThu({ doiTac: tm.doiTac, phi }) satisfies TinhThuHoaHongResponse);
    }),

    // ADR-0284 Đ4 mục 1: số ĐIỀN SẴN của ô «Nhờ Tour Đảo thu hộ lúc check-in» cho đơn CHƯA lưu. CHỈ ĐỌC dạng POST như tính thử hoa hồng: thân như lệnh lập đơn (dịch vụ, giảm giá, số khách đã trả
    // đối tác, hình thức, bên đặt), không đòi khách; kiểm dịch vụ và giá bằng ĐÚNG hàm của lệnh lập đơn. Trả một con số và một cờ — không mức hoa hồng, không người bán.
    route("POST", "/api/orders/tinh-thu-ho", "orders", async ({ env, request, staff, benDangThayMat, kenhThuHienTai, mocSoLuongA }) => {
      if (!can(staff, "order.create")) return CANNOT_CREATE();
      const thanGui = await readJson(request);
      const body = await thanKhiKhongNhapNoiDon(env.DB, staff, thanGui, new Date().toISOString());
      if (!body || typeof body !== "object" || Array.isArray(body)) return error(400, "invalid_input", "Dữ liệu đơn không hợp lệ.");
      const b = body as Record<string, unknown>;
      const ddGui = docDiemDen(thanGui);
      if (!ddGui.ok) return failure(ddGui);
      const dd = await diemDenChoLenh(env.DB, ddGui.ma, null);
      if (!dd.ok) return error(400, "invalid_input", dd.message);
      const khai = docLoiKhai(b.declaredDeposit);
      if (!khai.ok) return error(400, "invalid_input", khai.message);
      const giamGia = b.discount ?? 0;
      if (typeof giamGia !== "number" || !Number.isInteger(giamGia) || giamGia < 0) return error(400, "invalid_input", "Giảm giá phải là số nguyên, không âm (đồng).");
      const ctx = await validationContext(env.DB, null, dd.ma);
      const kiem = kiemDichVuCuaThan(b, ctx);
      if (!kiem.ok) return failure(kiem);
      const guard = priceGuard(staff, kiem.value, ctx, (await manualPolicy(env.DB, new Date().toISOString())).bat);
      if (guard) return guard;
      // Bên đặt: tài khoản Đối tác theo tư cách (như lệnh lập đơn ép); văn phòng theo thân. Người mua gõ mới chỉ mang «Khách lẻ» ⇒ luật cũ.
      const laDoiTac = holdsPartner(staff);
      const thayMat = laDoiTac ? await benDangThayMat(tuCachGui(thanGui)) : null;
      if (thayMat && !thayMat.ok) return loiTuCach(thayMat.loi);
      const benThan = parseBooker(b.bookerPartyId, b.newBooker);
      if (!benThan.ok) return error(400, "invalid_input", benThan.message);
      const benDat = thayMat ? (thayMat.ok ? thayMat.chon?.partyId ?? null : null) : benThan.value.kind === "existing" ? benThan.value.partyId : null;
      const m = await mocSoLuongAChoLenh(mocSoLuongA);
      if ("loi" in m) return m.loi;
      const soLuongA = benDat !== null && dauSoLucXacNhan({ benDatTraPhi: await benDatHuong(env.DB, benDat), moc: m.moc, homNay: vnToday(new Date()) }) === 1;
      if (!soLuongA) return json({ soLuongA, dienSan: 0 } satisfies TinhThuHoResponse);
      const kenhThu = laDoiTac ? await kenhThuHienTai() : null;
      if (laDoiTac && kenhThu === null) return KENH_THU_CHUA_DOC();
      const phan = await phanTourDaoCuaThan(env.DB, { services: kiem.value.services, bookerPartyId: benDat, giamGia });
      return json({ soLuongA, dienSan: thuHoDienSan({ phanTourDao: phan, k: khai.value ?? 0, checkin: b.traLucCheckin === true, kenhTat: kenhThu === 0 }) } satisfies TinhThuHoResponse);
    }),

    // ADR-0067 (chủ duyệt 30/9): danh sách NHỮNG NGƯỜI ĐÃ TỪNG LẬP ĐƠN cho ô "Người lập" của bộ lọc danh sách đơn. Hỏi ĐÚNG ba câu của nhánh "xem mọi
    // đơn" của `GET /api/orders` ngay dưới (order.view / money.view / contact.view, KHÔNG ngữ cảnh) TRƯỚC mọi truy vấn: tập người nhận danh sách = tập
    // người dùng được bộ lọc "mọi người" — ghép bằng bài ghim hành vi trên 512 tập con quyền (src/modules/orders/nguoi-lap-route.test.ts). Danh sách trắng
    // `{ id, ten, ganNhat }` (tên đã hiện trên thẻ đơn cho đúng những người này); không SĐT, vai, trạng thái nghỉ. Chỉ đọc — không nhật ký.
    // PHẢI đứng TRƯỚC "GET /api/orders/:id" (cùng lý do với route dashboard, pool ở trên — ":id" cũng khớp chữ "nguoi-lap").
    route("GET", "/api/orders/nguoi-lap", "orders", async ({ env, staff }) => {
      if (!can(staff, "order.view") || !can(staff, "money.view") || !can(staff, "contact.view")) return FORBIDDEN_VIEW();
      const rows = await nguoiDaLapDon(env.DB);
      return json({ nguoiLap: rows.map((r) => ({ id: r.id, ten: r.ten, ganNhat: vnToday(new Date(r.gan_nhat)) })) } satisfies NguoiLapResponse);
    }),

    // «CHỤP BÙ» (sổ đại lý đợt 2, Task 6 — ADR-0079 điều 7 (b2), đặc tả P6, C4 = A): đơn đã xác nhận TRƯỚC khi có bảng mức, chưa có bản chụp nào, không thuộc tập
    // chụp bù tự động (b1) của migration 0113. Cổng `office`, ô `order.terms.override` (Kế toán, Quản trị, Toàn quyền); không bao giờ cho tài khoản giữ quyền Đối tác
    // (kể cả lai — phản hồi là bản chụp văn phòng có tỷ lệ và giá vốn). Hai route PHẢI đứng TRƯỚC "/api/orders/:id" (":id" khớp chữ "cho-chup-bu").
    // Danh sách: chỉ khoá + nhãn (mã đơn, ngày xác nhận giờ VN, tên bên đặt, lý do) — không tên / SĐT khách, không tiền. Chỉ đọc — không nhật ký.
    route("GET", "/api/orders/cho-chup-bu", "office", async ({ env, staff }) => {
      if (!can(staff, "order.terms.override") || holdsPartner(staff)) return FORBIDDEN_CHUP_BU();
      const rows = await donChoChupBu(env.DB);
      // Lý do (Ruling R-52): có dòng nhập tay đứng trước (chụp bù chụp cả đơn, rồi Kế toán ghi mức tay dòng đó — R-P13); rồi bên đặt được hưởng; còn lại là đơn khách lẻ 0113 chưa chụp.
      const don = rows.map((r) => ({
        orderId: r.id, maDon: r.order_code, ngayXacNhan: vnToday(new Date(r.confirmed_at ?? r.created_at)), benDat: r.ben_dat,
        lyDo: r.co_nhap_tay ? "nhap_tay" as const : r.ben_dat_doi_tac ? "co_nguoi_huong" as const : "khach_le" as const,
      }));
      return json({ don } satisfies ChoChupBuResponse);
    }),

    // Chụp bù MỘT đơn: CÙNG `docBangChoChup` + `chupDon` với lệnh Xác nhận, `ngay` = ngày giờ VN của `confirmed_at` (trống ⇒ `created_at`). Ruling R-P13 (điều phối 19/10):
    // một dòng DANH MỤC ra thiếu vì chưa có mức ngày đó / mức xung đột (NO_RULE, RULE_CONFLICT) hoặc thiếu người bán ⇒ 409 `chup_bu_thieu_muc`, KHÔNG ghi gì — Kế toán cài
    // mức rồi bấm lại được, đừng đóng băng một chỗ thiếu sửa được (đặc tả P6 b2). Dòng NHẬP TAY ra thiếu (MANUAL_LINE / người bán) và dòng bên đặt không được hưởng
    // (BOOKER_NOT_BENEFICIARY), dòng bên đặt chính là nhà cung cấp (RULE_CONFLICT của nhánh nhà cung cấp — R-P17) KHÔNG chặn: chụp cả đơn như lệnh Xác nhận, rồi dòng đó đi đường ghi mức tay / sửa bên đặt đã có (A-14, ADR-0078 điều 5). Một lô: CỔNG (khoá lạc quan
    // `updated_at` + «chưa có bản chụp nào», đổi `updated_at` để lô «Đã giao» đang chạy dở thua — chủ duyệt 19/10) → các câu chụp (`changes() > 0`) → nhật ký
    // `ord_terms_backfilled` (chỉ đếm dòng, không tỷ lệ / tiền). «Bấm cả danh sách» ở giao diện = gọi route này lần lượt từng đơn.
    route("POST", "/api/orders/:id/chup-bu", "office", async ({ chanGhiDonDaXoa, env, params, staff, baoThayDoi, benDangThayMat }) => {
      if (!can(staff, "order.terms.override") || holdsPartner(staff)) return FORBIDDEN_CHUP_BU();
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const meta = await getMeta(env.DB, id);
      if (!meta) return NOT_FOUND();
      { const chan = await chanGhiNhap(meta, staff, benDangThayMat, NOT_FOUND); if (chan) return chan; } // ADR-0135 Đ2 (người khác 404) + ADR-0213 Đ3.4 (đã thôi thay mặt tổ chức 403)
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (meta.status !== "confirmed") return error(409, "not_confirmed", "Chỉ lấy hoa hồng theo bảng mức cho đơn đã xác nhận.");
      if (meta.deliveredAt) return DA_GIAO(meta);
      if ((await demBanChup(env.DB, id)) > 0) return error(409, "da_co_ban_chup", "Đơn đã có bản chụp — bấm «Sửa hoa hồng, nhà cung cấp» ở dịch vụ còn thiếu");
      const order = await findOrder(env.DB, id);
      if (!order) return NOT_FOUND();
      const ngay = vnToday(new Date(order.confirmedAt ?? order.createdAt));
      const bang = await docBangChoChup(env.DB, { bookerPartyId: order.bookerPartyId, catalogCodes: order.services.flatMap((s) => (s.catalogCode ? [s.catalogCode] : [])), ngay });
      const chup = chupDon({
        nguoiHuong: bang.nguoiHuong, ngay, muc: bang.muc, gan: bang.gan, ganRieng: bang.ganRieng, dieuKhoan: bang.dieuKhoan,
        dong: order.services.map((s) => ({ serviceId: s.id, catalogCode: s.catalogCode, groupCode: s.catalogCode ? (bang.nhom.get(s.catalogCode) ?? null) : null })),
      });
      // Ruling R-P17 (người kiểm Task 6 m-1): bên đặt CHÍNH LÀ nhà cung cấp bán dòng đó ⇒ `chupDon` ra RULE_CONFLICT (nhánh `laNhaCungCap` của pricing) — cài mức không gỡ được,
      // nên KHÔNG chặn (như dòng nhập tay, R-P13): chụp cả đơn, dòng đó đi đường ghi mức tay. Câu báo tách «mức» với «người bán» (m-6).
      const laBenDatBan = (c: BanChup): boolean => c.cungUng.status === "SET" && c.beneficiaryPartyId !== null && c.cungUng.supplierPartyId === c.beneficiaryPartyId;
      const banChupCua = (sid: string): BanChup | undefined => chup.find((c) => c.serviceId === sid);
      const danhMuc = order.services.filter((s) => s.catalogCode !== null);
      const thieuMuc = danhMuc.filter((s) => {
        const c = banChupCua(s.id);
        return !!c && c.hoaHong.status === "MISSING" && (c.hoaHong.reason === "NO_RULE" || (c.hoaHong.reason === "RULE_CONFLICT" && !laBenDatBan(c)));
      });
      const thieuNguoiBan = danhMuc.filter((s) => banChupCua(s.id)?.cungUng.status === "MISSING");
      if (thieuMuc.length > 0 || thieuNguoiBan.length > 0) {
        const cau = [
          ...(thieuMuc.length > 0 ? [`Còn thiếu mức cho ${thieuMuc.map((s) => s.name).join(", ")} — cài mức rồi bấm lại`] : []),
          ...(thieuNguoiBan.length > 0 ? [`Còn thiếu nhà cung cấp cho ${thieuNguoiBan.map((s) => s.name).join(", ")} — thêm điều khoản ở trang Nhà cung cấp rồi bấm lại`] : []),
        ].join("; ");
        return error(409, "chup_bu_thieu_muc", cau);
      }
      const at = new Date().toISOString();
      let kq: D1Result[];
      try {
        kq = await env.DB.batch([
          cauKhoaChupBu(env.DB, { orderId: id, at, expectedUpdatedAt: meta.updatedAt }),
          ...cauChupChuoi(env.DB, chup.map((c) => dongGhiTuChup(c, { id: crypto.randomUUID(), orderId: id, ngay, at, by: staff.id, source: "AUTO", reason: null, supersedesId: null }))),
          auditStatement(env.DB, { orderId: id, staffId: staff.id, action: "ord_terms_backfilled", at, detail: `theo ngày xác nhận ${ngay}: ${moTaChup(chup)}` }, "changes() > 0"),
        ]);
      } catch (e) {
        const loi = e instanceof Error ? e.message : String(e);
        // Bảng mức / điều khoản đổi giữa lúc đọc và lúc ghi (cùng trigger với lệnh Xác nhận): cả lô rơi — bấm lại là chụp theo bảng mới.
        if (/\bterms_(rule|term)_stale:/.test(loi)) return error(409, "bang_muc_doi", "Bảng mức vừa đổi — thử lại");
        if (/\bterms_order_delivered:/.test(loi)) return DA_GIAO(meta);
        if (/\bterms_(one_current|service_mismatch):|UNIQUE constraint failed: ord_service_terms/.test(loi)) return STALE();
        throw e;
      }
      // Cổng 0 dòng: người khác vừa sửa đơn / chụp / «Đã giao» / huỷ giữa lúc đọc và lúc ghi — cả lô không áp.
      if ((kq[0]!.meta.changes ?? 0) === 0) return STALE();
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ chup } satisfies ChupBuResponse);
    }),

    route("GET", "/api/orders", "orders", async ({ env, url, staff, myHandledOrderIds, nhapKeToanCuaDon, ordersWithHandler, toChucToiQuanLy, tuCachCuaToi }) => {
      // BA NHÁNH LỌC (ADR-0030 S23-4, Review Focus 1), mỗi nhánh hỏi bảng quyền với ĐÚNG ngữ cảnh của tập đơn nó trả:
      //  (1) `can(order.view)` KHÔNG ngữ cảnh ("any" — SALES/ACCOUNTING/ADMIN/SUPER_ADMIN) → mọi đơn, không lọc;
      //  (2) "mình lập": `can(order.view, { ownerId: chính mình })` ("own" — PARTNER/INTERN) → đơn có người lập = chính mình;
      //  (3) "mình phụ trách": `can(order.view, { assigned: true })` ("assigned" — FIELD) → đơn đang phụ trách, tập lấy qua `ctx.myHandledOrderIds` (gốc
      //      lắp ráp nối vào dispatch; orders không đọc dữ liệu phân công). Tài khoản ghép (vd FIELD + INTERN) thấy HỢP (2) ∪ (3).
      // Không nhánh nào đúng → 403 (mã `none` lọt qua cổng cũng không bao giờ thành "mọi đơn"). ADR-0019 điều 2: danh sách trả tiền (`total`…) và liên
      // hệ khách (`customerPhone`) → hỏi `money.view`/`contact.view` cho TỪNG tập sẽ trả với đúng ngữ cảnh đó. Mọi câu hỏi quyền đứng TRƯỚC đọc tham
      // số và trước mọi truy vấn (403 không đứng sau 400).
      const seesAll = can(staff, "order.view");
      const mine = { ownerId: staff.id };
      const handling = { assigned: true };
      const own = !seesAll && can(staff, "order.view", mine);
      const handled = !seesAll && can(staff, "order.view", handling);
      if (!seesAll && !own && !handled) return FORBIDDEN_VIEW();
      if (seesAll && (!can(staff, "money.view") || !can(staff, "contact.view"))) return FORBIDDEN_VIEW();
      if (own && (!can(staff, "money.view", mine) || !can(staff, "contact.view", mine))) return FORBIDDEN_VIEW();
      if (handled && (!can(staff, "money.view", handling) || !can(staff, "contact.view", handling))) return FORBIDDEN_VIEW();
      // ADR-0060 điều 5 (4): tham số lọc dấu kế toán CHỈ cho người có ô `accounting.entry.view` KHÔNG ngữ cảnh (any — Bán hàng, Kế toán, Quản trị, Toàn quyền);
      // HDV, Thực tập, Đối tác gửi tham số → 403 (họ chỉ thấy nhãn trên thẻ đơn của mình). Đứng TRƯỚC mọi 400 của tham số.
      const locNhapTho = url.searchParams.get("nhapKeToan");
      if (locNhapTho !== null && !can(staff, "accounting.entry.view")) return error(403, "forbidden", "Tài khoản này không lọc được theo dấu nhập phần mềm kế toán.");
      // Góp ý YC-0013: «Chưa có người phụ trách» — cùng nghĩa ô «Chưa phụ trách» của Trang chủ, nên chỉ người xem MỌI đơn (nhánh 1) dùng được; người khác
      // gửi tham số → 403 (đứng TRƯỚC mọi 400). Tập «đang có người» hỏi qua `ordersWithHandler` (gốc lắp ráp nối vào dispatch), orders không đọc phân công.
      const locPhuTrachTho = url.searchParams.get("phuTrach");
      if (locPhuTrachTho !== null && !seesAll) return error(403, "forbidden", "Tài khoản này không lọc được theo người phụ trách.");
      // Bộ lọc nhiều điều kiện (góp ý T4): kiểm ở `docLocDon` (thuần) SAU mọi câu hỏi quyền; listOrders AND bộ lọc với phạm vi ở trên — không bao giờ nới.
      const loc = docLocDon(url.searchParams);
      if (!loc.ok) return error(400, "invalid_input", loc.message);
      // ADR-0253: dạng mã điểm đến kiểm ở đây (không ở loc-don — trần gói trang Đơn hàng); hai giá trị cũng 400.
      const ddLoc = url.searchParams.getAll("diemDen").filter((v) => v.trim() !== "");
      if (ddLoc.length > 1 || (loc.loc.diemDen !== null && !MA_DIEM_DEN_RE.test(loc.loc.diemDen))) return error(400, "invalid_input", CAU_DIEM_DEN_KHONG_CO);
      let locNhap: "da" | "chua" | null = null;
      if (locNhapTho !== null) {
        if (locNhapTho !== "da" && locNhapTho !== "chua") return error(400, "invalid_input", "Bộ lọc nhập phần mềm kế toán không hợp lệ.");
        // A-6: bắt buộc kèm khoảng ngày đi, tối đa 92 ngày (tính cả hai đầu) — giữ tập ứng viên nhỏ, không phình theo năm tháng.
        if (loc.loc.tu === null || loc.loc.den === null) return error(400, "invalid_input", "Lọc theo nhập phần mềm kế toán phải chọn Từ ngày và Đến ngày.");
        if (soNgayKhoang(loc.loc.tu, loc.loc.den) > LOC_NHAP_TOI_DA_NGAY) {
          return error(400, "invalid_input", `Lọc theo nhập phần mềm kế toán chỉ trong tối đa ${LOC_NHAP_TOI_DA_NGAY} ngày.`);
        }
        locNhap = locNhapTho;
      }
      if (locPhuTrachTho !== null && locPhuTrachTho !== "chua") return error(400, "invalid_input", "Bộ lọc người phụ trách không hợp lệ.");
      const locChuaPhuTrach = locPhuTrachTho === "chua";
      // Nhãn "đã nhập" trên thẻ (A-12): ô xem hỏi theo TỪNG đơn — any; own (đơn mình lập); assigned (tập đơn đang phụ trách lấy MỘT lần mỗi request).
      const xemNhapMoi = can(staff, "accounting.entry.view");
      const xemNhapCuaMinh = can(staff, "accounting.entry.view", mine);
      const xemNhapPhuTrach = can(staff, "accounting.entry.view", handling);
      const phuTrach = handled || (!xemNhapMoi && xemNhapPhuTrach) ? await myHandledOrderIds() : null;
      // Đặc tả QR §4.3: chữ tìm chứa nội dung chuyển khoản (mã đơn bỏ gạch) ⇒ tìm theo mã đơn chuẩn; câu SQL không đổi (query-plan.test.mjs ghim nó).
      const qGo = (url.searchParams.get("q") ?? "").trim().slice(0, 100);
      // «Chưa phụ trách» chỉ tính đơn ĐÃ XÁC NHẬN (như Trang chủ, ADR-0135 Đ3): không chọn trạng thái ⇒ chỉ «Đã xác nhận»; chọn «Đơn nháp» / «Đã huỷ» thì bỏ chúng đi.
      const trangThaiLoc = locChuaPhuTrach
        ? (loc.loc.trangThai.length ? loc.loc.trangThai.filter((t) => t === "confirmed") : (["confirmed"] as const).slice())
        : loc.loc.trangThai;
      if (locChuaPhuTrach && trangThaiLoc.length === 0) return json({ orders: [], hasMore: false } satisfies OrderListResponse);
      // ADR-0213 Đ5 (Task 12): «Đơn của tôi» của người quản lý có hiệu lực gồm đơn ĐÃ GỬI LÊN của tổ chức (đơn đã xác nhận / huỷ + nháp đang chờ văn phòng). Chỉ nhánh «mình lập» (cột Đối tác `own`);
      // tập tổ chức do gốc lắp ráp tiêm (orders không đọc bảng parties); không giữ quyền Đối tác ⇒ [] không truy vấn.
      const toChucQl = own ? await toChucToiQuanLy() : [];
      const laDT = own && holdsPartner(staff); // ADR-0271 Đ1 mục 3: cộng đơn đứng tên chính mình
      const phamVi = {
        q: maDonTuNoiDung(qGo) ?? qGo,
        loc: { ...loc.loc, trangThai: trangThaiLoc },
        ownerId: own ? staff.id : null,
        // Tập rỗng (chưa phụ trách đơn nào) = danh sách rỗng, KHÔNG phải "không lọc" (listOrders coi [] là "không đơn nào").
        orderIds: handled ? phuTrach : null,
        nguoiXem: staff.id, // ADR-0135 Đ1: đơn nháp chỉ hiện cho người lập
        quanLy: toChucQl.length > 0 ? { toChuc: toChucQl, nhapDangCho: await nhapDangChoCuaBen(env.DB, toChucQl) } : null,
        benDat: laDT ? staff.partyId : null,
      };
      const limit = intParam(url.searchParams.get("limit"), 30, 1, 100);
      const offset = intParam(url.searchParams.get("offset"), 0, 0, 100000);
      let result: Awaited<ReturnType<typeof listOrders>>;
      let daNhap: Set<string> | null = null;
      if (locNhap !== null || locChuaPhuTrach) {
        // ADR-0060 điều 5 (2): tập ứng viên (CÙNG phạm vi + bộ lọc) → hàm tiêm của module khác → lọc + phân trang trên tập đã lọc. Hai bộ lọc tiêm
        // (dấu kế toán của billing, người phụ trách của dispatch) dùng chung một tập ứng viên và một trần.
        const ungVien = await listOrderIds(env.DB, phamVi, LOC_NHAP_TOI_DA_UNG_VIEN);
        if (ungVien.length > LOC_NHAP_TOI_DA_UNG_VIEN) {
          return error(400, "invalid_input", locNhap !== null
            ? "Khoảng ngày có quá nhiều đơn để lọc theo nhập phần mềm kế toán — thu hẹp khoảng ngày."
            : "Có quá nhiều đơn để lọc theo người phụ trách — chọn thêm khoảng ngày đi.");
        }
        let daLoc = ungVien;
        if (locNhap !== null) {
          daNhap = await nhapKeToanCuaDon(ungVien);
          if (daNhap === null) return error(503, "chua_san_sang", "Chưa lọc được theo nhập phần mềm kế toán. Thử lại sau.");
          const set = daNhap;
          daLoc = daLoc.filter((id) => set.has(id) === (locNhap === "da"));
        }
        if (locChuaPhuTrach) {
          const coNguoi = await ordersWithHandler(daLoc);
          daLoc = daLoc.filter((id) => !coNguoi.has(id));
        }
        const trang = daLoc.slice(offset, offset + limit);
        const r = await listOrders(env.DB, { ...phamVi, chiTrongIds: trang, limit, offset: 0 });
        result = { ...r, hasMore: daLoc.length > offset + limit };
      } else {
        result = await listOrders(env.DB, { ...phamVi, limit, offset });
      }
      const phuTrachSet = new Set(phuTrach ?? []);
      const duocXem = result.orders
        .map((o) => o.id)
        .filter((id) => xemNhapMoi || (xemNhapCuaMinh && result.owners.get(id) === staff.id) || (xemNhapPhuTrach && phuTrachSet.has(id)));
      if (daNhap === null && duocXem.length) daNhap = await nhapKeToanCuaDon(duocXem);
      const choXem = new Set(duocXem);
      // ADR-0271 Đ2: cờ nút phiếu công nợ theo từng hàng — chỉ tài khoản Đối tác. Tổ chức của người xem tra MỘT lần cho cả trang (cùng luật `xemPhieuToChuc`, dạng tập).
      const toChucToi = laTaiKhoanDoiTac(staff) && result.orders.some((o) => o.status === "confirmed" && result.benDat.get(o.id) !== staff.partyId)
        ? new Set((await tuCachCuaToi()).filter((t) => t.laToChuc).map((t) => t.partyId)) : new Set<string>();
      // Cùng tập «đơn đại lý» với phiếu (`donDaiLyTrongTap` = luật `laDonDaiLy` của giá đại lý): đơn ngoài tập không có phiếu ⇒ không cờ, khỏi bấm nút gặp 409.
      const coPhieuDL = laTaiKhoanDoiTac(staff) ? await donDaiLyTrongTap(env.DB, result.orders.filter((o) => o.status === "confirmed").map((o) => o.id)) : new Set<string>();
      const hang = !holdsPartner(staff) ? result.orders : result.orders.map((o) => {
        const ben = result.benDat.get(o.id) ?? null;
        const minhLap = result.owners.get(o.id) === staff.id;
        const toChuc = ben !== null && (toChucQl.includes(ben) || (minhLap && toChucToi.has(ben)));
        const xemPhieu = coPhieuDL.has(o.id) && xemDuocPhieuCongNo(staff, ben, toChuc);
        return { ...cheDonLapGium(o, !minhLap && laBenDatCuaDon(staff, { status: o.status, bookerPartyId: ben })), ...(xemPhieu ? { xemPhieu: true as const } : {}) };
      });
      const coDau = hang.map((o) => (daNhap?.has(o.id) && choXem.has(o.id) ? { ...o, nhapKeToan: true as const } : o));
      // ADR-0226: Kế toán thuần không nhận Tổng bán lẻ của đơn đối tác (số nợ lấy ở `POST /api/ledger/balances`).
      // ADR-0284 Đ6 mục 2: đơn theo luật sổ mới, màn của hướng dẫn viên chỉ hiện số cần thu (web/don-can-thu.ts). ADR-0295 C2: Tổng (giá bán) cũng không gửi nữa.
      const chiGiao = seesOnlyAssignedOrders(staff);
      const orders = (await boTongDonDaiLy(env.DB, staff, coDau)).map((o) => (chiThaySoCanThu({ soLuongA: result.soLuongA.has(o.id), status: o.status }, chiGiao) ? { ...o, total: undefined, chiCanThu: true as const } : o));
      return json({ orders, hasMore: result.hasMore } satisfies OrderListResponse);
    }),

    // Lập đơn. Đơn mới KHÔNG tự gắn người lập (ADR-0030 S20-4, ADR-0020 điều 1, Q-C): người lập chọn người phụ trách ngay trong form (`handlerStaffId`,
    // tuỳ chọn); không chọn → đơn chờ người nhận. Thứ tự: 403 (không lập đơn được) → đọc thân → 403 (có chọn người mà không có `dispatch.assign` trên đơn
    // của chính mình — Thực tập, Đối tác: G4; đứng TRƯỚC mọi 400 và mọi đọc CSDL) → 400 (dạng mã người được chọn) → 400/409 (đơn: validateOrder,
    // priceGuard, người đặt) → 400 `invalid_assignee` (người được chọn không đủ điều kiện — `dispatch` xét bằng `checkAssignee`; KHÔNG tạo đơn) → ghi.
    route("POST", "/api/orders", "orders", async ({ mocSoLuongA, env, request, staff, newOrderHandler, baoThayDoi, mocToiThieu, chanKhaiCocLai, banHang, kiemTraSau, kenhThuHienTai, chinhSachGiaoDien, benDangThayMat, chanGhiHoSoDaXoa, chanGhiTaiKhoanDaXoa }) => {
      if (!can(staff, "order.create")) return CANNOT_CREATE();
      const thanGui = await readJson(request);
      // ADR-0047 A2: thân có khoá `passengers` (danh sách khách của đơn nháp — Ruling R1) → hỏi thêm ô nhập tên khách trên đơn của chính mình.
      if (hasPassengersKey(thanGui) && !can(staff, "order.passenger.write", { ownerId: staff.id })) return CANNOT_WRITE_PASSENGERS();
      if (hasHandlerPick(thanGui) && !can(staff, "dispatch.assign", { ownerId: staff.id })) return CANNOT_PICK_HANDLER();
      if (coPhiDonKieuCu(thanGui) && !holdsPartner(staff)) return BAN_CU(); // ADR-0218: khoá `phiDon` kiểu cũ (danh sách mức) ⇒ trình duyệt còn bản cũ, không lặng lẽ bỏ; Đối tác gặp dòng dưới trước
      if (holdsPartner(staff) && coPhiDonTrongThan(thanGui)) return TRANSFER_FEE_NOT_ALLOWED(); // ADR-0214 Đ2: quét thân GỐC (trước khi «Ẩn thông tin khách» viết lại), trước mọi đọc CSDL
      // ADR-0154 Đ2.3 + ADR-0228 Đ1: HAI công tắc khách (tên, SĐT; danh sách hành khách) đọc ĐÚNG MỘT lần mỗi cái (chỉ tài khoản Đối tác thuần — C2; người khác không tốn câu đọc), SAU hai cổng 403 ở trên.
      // ADR-0228 Đ2 (chủ 22/11): dấu `manifest_exempt` theo công tắc RIÊNG «Đơn đối tác không cần đủ tên khách» (gieo Bật), đọc MỘT lần, chỉ Đối tác thuần; chụp lúc lập (`mien` → `createOrder`).
      const lucAn = new Date().toISOString();
      const an: AnKhach = apCongTacAnKhach(staff) ? { ten: await anKhachBat(env.DB, lucAn), ds: await docKhongNhapHanhKhach(env.DB, lucAn) } : { ten: false, ds: false };
      if (an.ten && staff.partyId === null) return PARTNER_NO_PARTY();
      const mien = apCongTacAnKhach(staff) && (await docMienDuTen(env.DB, lucAn));
      // ADR-0178 Đ1 mục 2: tài khoản Đối tác (kể cả lai) lập đơn thì công tắc «Khách của đối tác trả cho Công ty» đọc ĐÚNG MỘT lần, chụp lên đơn; không đọc được ⇒ 503, không đoán.
      const kenhThu = holdsPartner(staff) ? await kenhThuHienTai() : null;
      if (holdsPartner(staff) && kenhThu === null) return KENH_THU_CHUA_DOC();
      // ADR-0194 đợt 1: chính sách hiện / ẩn / bắt buộc của Toàn quyền (đọc ĐÚNG MỘT lần; bảng rỗng ⇒ [] ⇒ không đổi gì). Công tắc ADR-0154 đang áp ⇒ nó quyết các trường khách, chính sách không chen vào.
      const dsCs = an.ten ? [] : await chinhSachGiaoDien(); // ADR-0195: danh sách ĐẦY ĐỦ (kể cả mục theo điều kiện) — đọc ĐÚNG MỘT lần, dùng cho cả cấp đơn lẫn cấp dịch vụ
      const cs = boHanhKhachKhiAn(truongTaoDon(dsCs), an.ds); // ADR-0228 Đ1: công tắc danh sách đang áp ⇒ chính sách không đòi «Danh sách khách»
      // ADR-0221 Đ2: người gọi giữ quyền Đối tác VÀ công tắc «Đối tác không nhập nơi đón» bật ⇒ lượt chiều đi không nơi đón được điền chữ tạm TRƯỚC `validateOrder`; còn lại giữ nguyên thân (400 như trước).
      const body = await thanKhiKhongNhapNoiDon(env.DB, staff, thanKhiAnTruong(thanLapDonKhiAn(thanGui, { fullName: staff.fullName, phone: staff.phone }, an), cs.an, null), new Date().toISOString());
      if (laThanDonCu(body)) await demThanCu(env.DB, staff.id, "lap_don"); // ADR-0047 §6 — đếm máy cũ (cổng Đợt 8); sau 403, trước 400
      const pick = parseHandlerPick(body);
      if (!pick.ok) return error(400, "invalid_input", pick.message);
      // ADR-0142 L1: mọi người giữ `order.create` mời được một Bán hàng (ô riêng, không phải `dispatch.assign`). Đọc từ thân GỐC (thân «Ẩn thông tin khách» được viết lại không cần giữ khoá này).
      const moi = parseBanHangMoi(thanGui);
      if (!moi.ok) return error(400, "invalid_invitee", moi.message);
      // ADR-0253 Đ1.5, Đ2.5: điểm đến đọc từ thân GỐC (thân «Ẩn thông tin khách» được viết lại); vắng ⇒ mặc định; điểm đến đang tắt ⇒ 400, không ghi.
      const ddGui = docDiemDen(thanGui);
      if (!ddGui.ok) return failure(ddGui);
      const dd = await diemDenChoLenh(env.DB, ddGui.ma, null);
      if (!dd.ok) return error(400, "invalid_input", dd.message);
      const ctx = await validationContext(env.DB, null, dd.ma);
      const parsed = validateOrder(body, ctx);
      if (!parsed.ok) return failure(parsed);
      { const thieu = thieuBatBuoc(parsed.value, cs.batBuoc, null); if (thieu) return error(400, "invalid_input", thieu); } // ADR-0194: trường chính sách đòi bắt buộc
      const guard = priceGuard(staff, parsed.value, ctx, (await manualPolicy(env.DB, new Date().toISOString())).bat); // ADR-0061: công tắc đọc một lần
      if (guard) return guard;
      // ADR-0047 (R7, R3): điểm danh mục của chặng phải đang dùng; đặt hai khoá cũ = dẫn xuất từ chặng (ghi kép vào cột cũ).
      const placed0 = await resolveLegPlaces(env.DB, parsed.value, ctx);
      if (!placed0.ok) return loiViTriChang(placed0);
      // ADR-0195 Đ4–Đ6: chính sách cấp DỊCH VỤ (ghi chú, số hiệu chuyến bay, số người chiều về) SAU validateOrder: ô ẩn bỏ giá trị gửi lên; ô bắt buộc kiểm. Lập đơn: chưa có gì đang lưu. Công tắc ADR-0154 đang áp ⇒ `dsCs` rỗng.
      const dvLap = apTruongDichVu(placed0.value, [], traDichVu(dsCs));
      if (dvLap.thieu) return error(400, "invalid_input", dvLap.thieu);
      const placed = oPhuNhap(staff, { ownerId: staff.id, assigned: false }, dvLap.order, []); // kế hoạch ô mới Task 3.3
      if (!placed.ok) return placed.res;
      // Sổ đại lý đợt 1 (ADR-0077 đ3 (i), thu hẹp): Đối tác có hồ sơ được hưởng ⇒ bên đặt luôn là hồ sơ của tài khoản, bỏ qua điều trình duyệt gửi.
      // ADR-0213 Đ3.1, Đ3.2 (Task 11): tư cách chọn theo từng đơn — kiểm ở MỘT chỗ (`benDangThayMat`, gốc lắp ráp tiêm); chỉ tài khoản giữ quyền Đối tác (văn phòng không có tư cách).
      const thayMat = holdsPartner(staff) ? await benDangThayMat(tuCachGui(thanGui)) : { ok: true as const, chon: null };
      if (!thayMat.ok) return loiTuCach(thayMat.loi);
      const ben = await benDatCuaTaiKhoan(env.DB, staff, thayMat.chon, placed.value.booker, null);
      if (!ben.ok) return ben.res;
      // ADR-0250 Đ3: đơn mới phải có đối tác — người không giữ quyền Đối tác gửi thân không bên đặt ⇒ 400 (tài khoản Đối tác: máy chủ ép bên đặt theo tư cách như hôm nay).
      if (!holdsPartner(staff) && ben.booker.kind === "none") return THIEU_DOI_TAC();
      // ADR-0238 Phần 2 (Task 6): bên đặt có sẵn (đã qua luật bên đặt theo ghế — Đối tác chỉ tới hồ sơ được phép), người phụ trách chọn sẵn, Bán hàng được mời ở Thùng rác ⇒ 410, trước
      // resolveBooker / newOrderHandler / kiemBanHangMoi (ba hàm báo «không còn dùng được», «đã ngưng hoạt động» với mọi bản ghi ngưng) và lô. Lỡ giữa lúc kiểm và lúc ghi: câu gác của lô.
      const daXoaBen = await chanGhiHoSoDaXoa(ben.booker.kind === "existing" ? ben.booker.partyId : null);
      if (daXoaBen) return daXoaBen;
      // Đợt sửa cuối Task 7b (mục 12): người được mời đọc TRƯỚC cổng (trả 400 ở chỗ cũ bên dưới); cổng chỉ hỏi khi tài khoản lẽ ra mời được (`ngung`) — mã không mời được kể cả khi còn
      // sống (Thực tập, Đối tác…) đã xoá nhận câu y như tài khoản sống cùng loại, không 410 (chưa từng hiện ở danh sách mời).
      const xMoi = moi.staffId === null ? null : await banHang.kiemBanHangMoi(moi.staffId);
      const daXoaNguoi = await chanGhiTaiKhoanDaXoa(pick.staffId, xMoi && !xMoi.ok && xMoi.ngung ? moi.staffId : null);
      if (daXoaNguoi) return daXoaNguoi;
      const booker = await resolveBooker(env.DB, ben.booker, nguoiGhiBenDat(staff), new Date());
      if (booker.ok === false) return loiBenDat(booker);
      const seCo = loaiSeMo(booker); // ADR-0250 B3-R13: luật đọc trước lô tính như hồ sơ đã mang loại «Khách lẻ» mà chính lô này mở
      // ADR-0146 Đ3 (cửa 1 — lập đơn): luật bán theo loại đối tác của bên đặt đã chốt; 409 không ghi dòng nào.
      const chanBanLap = await congLuatBan(env.DB, { bookerPartyId: booker.write.partyId, dong: placed.value.services, vaiSeCo: seCo });
      if (chanBanLap) return chanBanLap;
      { const ngung = await congNgungBanNgay(env.DB, placed.value.services.map((s) => ({ catalogCode: s.catalogCode, name: s.name, departDate: s.trip.departDate }))); if (ngung) return ngung; } // ADR-0220 Đ3 (lập đơn)
      const tranLoi = await tranGiamGiaNhap(env.DB, staff, placed.value, booker.write.partyId, seCo); // Task 7: trần giảm giá theo người hưởng của đơn
      if (tranLoi) return tranLoi;
      // Phí đưa đón (Đợt C; ADR-0214: mức văn phòng chọn trong thân): tính TRƯỚC lô theo công tắc HÔM NAY, cộng vào tạm tính / tổng TRƯỚC các cổng đọc tổng (lời khai đặt cọc,
      // Trả sau) — số cổng thấy = số được ghi. Giảm giá đã kiểm trên dòng dịch vụ ở `validateOrder` (phí không bị giảm giá trừ). Chặng không mức ⇒ «chưa chọn», không dòng.
      const doiTayLap = doiTayTheoThan(placed.value.services, new Map(), staff.id);
      const phi = await tinhPhiNhap(env.DB, dichVuNhapChoPhi(placed.value.services), { bookerPartyId: booker.write.partyId, doiTay: doiTayLap, ngay: vnToday(new Date()), vaiSeCo: seCo, diemDen: dd.ma });
      // ADR-0251 Q1.3: bên đặt sẽ ghi là đối tác được hưởng ⇒ phí không vào tổng của khách; cổng Trả sau vẫn đo đủ phí (Q1.6), trần lời khai đặt cọc theo tổng của khách.
      // ADR-0251 sửa đổi 9/12: người mua chỉ mang «Khách lẻ» (kể cả hồ sơ lô này mở loại đó) trả phí trong tổng ⇒ không cộng `seCo`.
      const phiBenDatTraLap = await benDatHuong(env.DB, booker.write.partyId);
      const donGhi = congPhiVaoDon(placed.value, phi, phiBenDatTraLap);
      // ADR-0049 D2 (I25, I27): nháp CÓ chặng cần mốc tối thiểu để cảnh báo (không chặn lưu) — gọi ĐÚNG MỘT lần; chưa có mốc → 503 (không đoán).
      const coChang = placed.value.services.some((s) => s.legs.length > 0);
      const moc = coChang ? await mocToiThieu() : null;
      if (coChang && !moc) return MOC_CHUA_CO();
      // Người được chọn: `dispatch` trả câu lệnh (mở dòng `HANDLE` + nhật ký `order_handler_changed`) để gộp vào CÙNG db.batch() tạo đơn — dựng theo id
      // đơn và mốc `at` của TỪNG lần thử của `createOrder`, nên dòng phụ trách và nhật ký cùng mốc với dòng `created`. Không đạt → 400, không tạo đơn.
      const handler = pick.staffId === null ? null : await newOrderHandler(pick.staffId);
      if (handler && !handler.ok) return error(400, "invalid_assignee", handler.message);
      const khai = await congLoiKhaiKhiLuu(staff, donGhi.declaredDeposit, 0, donGhi.total, chanKhaiCocLai, () => docHienODatCoc(env.DB, new Date().toISOString()), () => nhapTheoLuatSoMoi(mocSoLuongA, phiBenDatTraLap)); // ADR-0159 Đ1 mục 4
      if ("loi" in khai) return khai.loi;
      // ADR-0230 Đ2 mục 3: «Trả lúc check-in» chỉ đi với Thanh toán ngay; đơn Đối tác lập lúc công tắc «Khách của đối tác trả cho Công ty» Tắt thì không có. Đối tác còn
      // hạn mức trả sau chọn được như đối tác khác (ADR-0285 Đ1 mục 4).
      // ADR-0257 Đ5.3: bên đặt SẼ ghi đang chờ hậu kiểm ⇒ không chọn được (kể cả văn phòng lập thay) — chỉ đọc khi đơn chọn «Trả lúc check-in».
      {
        const chonCk = donGhi.traLucCheckin === true;
        const ck = traLucCheckinHopLe({ chon: chonCk, hinhThuc: donGhi.paymentTerm ?? "PREPAID", congTyThuLucLap: kenhThu, choHauKiem: chonCk && (await benDatChoHauKiem(env.DB, booker.write.partyId)) });
        if (!ck.ok) return error(409, ck.ma, ck.ma === "cho_hau_kiem" ? cauChoHauKiem(laDoiTacTraSau(staff)) : ck.cau);
      }
      // ADR-0284 Đ4 mục 5: số «nhờ thu hộ» lúc lập (vắng khoá ⇒ 0; máy chủ không tự điền thay người lập). Đơn luật cũ hoặc không phải «Trả lúc check-in» mà số > 0 ⇒ 409.
      const chanThuHoLap = await congThuHoKhiLuu({ seLuu: donGhi.nhoThuHo ?? 0, khachDaTra: khai.giaTri ?? 0, checkin: donGhi.traLucCheckin === true, kenhTat: kenhThu === 0, benDatTraPhi: phiBenDatTraLap }, () => mocSoLuongAChoLenh(mocSoLuongA),
        () => phanTourDaoCuaThan(env.DB, { services: placed.value.services, bookerPartyId: booker.write.partyId, vaiSeCo: seCo, giamGia: donGhi.discount }));
      if (chanThuHoLap) return chanThuHoLap;
      // ADR-0237 Đ3: mọi dịch vụ của đơn phải được bật «Trả lúc check-in» (dấu theo nhóm / dịch vụ).
      if (donGhi.traLucCheckin === true) { const chan = await checkinDichVuChoPhep(env.DB, placed.value.services.map((s) => s.catalogCode ?? null)); if (chan) return chan; }
      // ADR-0168 Đ2 mục 1, 3: Trả sau chỉ nhận khi bên đặt có hạn mức còn hiệu lực và đơn không kèm lời khai đặt cọc — báo sớm lúc lưu, chốt thật ở lô xác nhận.
      const chanTraSauLap = await congTraSauKhiLuu({ kiemTraSau, nguoiGuiLaDoiTac: laDoiTacTraSau(staff) }, { id: null, paymentTerm: donGhi.paymentTerm ?? "PREPAID", bookerPartyId: booker.write.partyId, soDo: () => soDoTraSauKhiLuu(env.DB, { services: placed.value.services, bookerPartyId: booker.write.partyId, vaiSeCo: seCo, benDatTraPhi: phiBenDatTraLap, tongDon: donGhi.total, phi: phi.tong, ngay: vnToday(new Date()) }), maDichVu: placed.value.services.map((s) => s.catalogCode ?? null), benDatSeLaDoiTac: seCo !== null }); // quyết định A Đ4: đo «Đối tác trả Công ty»
      if (chanTraSauLap) return chanTraSauLap;
      // ADR-0142: người được mời (đã đọc ở trên, trước cổng) — có hồ sơ, giữ Bán hàng, không giữ Đối tác, đang hoạt động; sai ⇒ 400, không tạo đơn. Ghi hồ sơ của họ trên đơn nháp CÙNG lô tạo đơn (chưa có lời mời — chỉ có từ lúc ghi nhận).
      if (xMoi && !xMoi.ok) return error(400, "invalid_invitee", xMoi.message);
      const taoThem = handler || xMoi
        ? (orderId: string, at: string) => [...(handler?.statements(orderId, at) ?? []), ...(xMoi?.ok ? [cauGhiNguoiMoi(env.DB, { orderId, partyId: xMoi.partyId })] : [])]
        : undefined;
      const tuCachDon = thayMat.chon ? { partyId: thayMat.chon.partyId, loai: thayMat.chon.loai } : null; // Đ3.4: loại liên kết LÚC LẬP, ghi trong chính câu chèn đơn
      const tao = await ghiVoiThuLaiBenDat(booker, () => resolveBooker(env.DB, ben.booker, nguoiGhiBenDat(staff), new Date()),
        (w) => createOrder(env.DB, staff.id, { ...donGhi, declaredDeposit: khai.giaTri, diemDen: dd.ma, soKhaiCuaDoiTac: holdsPartner(staff) }, taoThem, w, mien, kenhThu, phi.theoChang, tuCachDon, nhatKyPhiDon(phi, placed.value.services, new Map())));
      if ("loi" in tao) return tao.loi;
      const id = tao.kq;
      // Bảng tin (ADR-0022 điều 4/7): "tao" — KHÔNG truyền `handlerTruoc` (ADR-0030 Review Focus 5); gốc lắp ráp (src/index.ts) tự đổi thành
      // "tao_cho_nhan" khi đơn không có người phụ trách (chỉ làm mới màn hình, KHÔNG thông báo nổi/gõ cửa — ADR-0045). Không bao giờ phát "giao" cho đơn vừa lập.
      baoThayDoi({ orderId: id, thayDoi: "tao" });
      const taoXong = await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA);
      return json({ order: dtoBenDat(staff, taoXong), ...(await phanHoiMoc(env.DB, id, taoXong, moc)), ...dauBenDat(tao.ben) } satisfies OrderResponse, 201, { location: trangDon(id) });
    }),

    route("GET", "/api/orders/:id", "orders", async ({ mocSoLuongA, env, params, staff, isAssigned, isSalesOwner, mocToiThieu, banHang, veDaMoCuaDon, traSauCuaDon, laQuanLyCuaBen, cheDoThanhVien, benDangThayMat, tuCachCuaToi, doiTacTuGhiDuoc, duyetTraSauBat }) => {
      if (!UUID_RE.test(params.id!)) return NOT_FOUND();
      // ADR-0049 I31: kèm mốc tối thiểu đang hiệu lực (biểu mẫu cảnh báo trước khi xác nhận) — đọc không bị chặn khi chưa có mốc (null).
      const [order, assigned, laBanHang, moc] = await Promise.all([loadOrderView(env.DB, params.id!, xemDuDatGap(staff)).then((o) => (o ? kemMocNhap(o, mocSoLuongA) : null)), isAssigned(params.id!), isSalesOwner(params.id!), mocToiThieu()]);
      if (!order) return NOT_FOUND();
      // ADR-0007/0009: ô `order.history.view` quyết ai MỞ khối lịch sử (SALES chỉ đơn của mình hoặc đơn mình đang phụ trách; ACCOUNTING và ADMIN mọi đơn); ADR-0131: người mở được
      // KHÔNG đọc đủ nhật ký — chỉ người qua `audit.view` (Toàn quyền) thấy đủ, còn lại qua lớp rút gọn không tên (xem khối `history` dưới).
      // `assigned` tính MỘT lần cho cả nhật ký và `canModify`.
      // ADR-0213 Đ8 (Task 16): ngoại lệ có tên — người quản lý có hiệu lực đọc nháp của thành viên (cờ quanLyBenDat ở các ô xem R13) và thấy nút sửa (chỉ canModify). Luật ở xem-don-nhap.ts; ở đây chỉ nạp dữ kiện.
      const ngoaiLeToChuc = await ngoaiLeNhapThanhVien(env.DB, staff, order, laQuanLyCuaBen, cheDoThanhVien);
      const thayNhap = quanLyThayNhapThanhVien(ngoaiLeToChuc);
      const scope = { ownerId: order.staffId, assigned }; // vòng sửa 1 (m-2): ngoại lệ KHÔNG đổi phạm vi các ô own khác — chỉ ô sửa (canModify) dưới
      // ADR-0142: Bán hàng phụ trách được cộng như «người được giao» CHỈ ở ô `order.history.view` (danh sách trắng) — `scope` giữ nguyên cho mọi ô khác (nút huỷ, ô tiền không rò theo cờ mới).
      const scopeDuocGiao = { ownerId: order.staffId, assigned: assigned || laBanHang };
      // ADR-0014 điều 3 (D-01): PARTNER chỉ xem được chi tiết đơn của chính mình — SALES/ACCOUNTING/ADMIN/SUPER_ADMIN (order.view = any) luôn qua.
      // ADR-0030 S23-4: tài khoản CHỈ xem đơn mình phụ trách (chỉ-FIELD) nhận 404 như đơn không tồn tại (không dò được đơn người khác, kể cả đơn chờ nhận —
      // hàng chờ có route riêng ở dạng phần hẹp); Đối tác/Thực tập mở đơn người khác vẫn 403 (Review Focus 2).
      const dangCho = order.status === "draft" && order.staffId !== staff.id && (await yeuCauMoCuaDon(env.DB, order.id)) !== null;
      const xetDuyetDuoc = can(staff, "order.confirm.review");
      // ADR-0213 Đ5 (Task 12): người quản lý có hiệu lực của bên đặt — CHỈ các ô của danh sách R13 nhận cờ (`scopeXem`); `scope` giữ nguyên cho nút sửa / huỷ, phần thương mại, dấu kế toán.
      const quanLyBenDat = thayNhap || (order.staffId !== staff.id && holdsPartner(staff) && donDaGuiLen({ status: order.status, coYeuCauMo: dangCho }) && (await laQuanLyCuaBen(order.bookerPartyId)));
      const laBenDat = laBenDatCuaDon(staff, order); // ADR-0271 Đ1
      const scopeXem = { ownerId: order.staffId, assigned, quanLyBenDat, laBenDat };
      // C6 (chủ 1/12; ngoại lệ có tên của ADR-0135): Toàn quyền đọc nháp người lập đã tự xoá — mở từ trang «Thùng rác». Luật ở xem-don-nhap.ts; ở đây chỉ nạp dữ kiện.
      const nhapThungRacToanQuyen = await nhapThungRacChoToanQuyen(env.DB, staff, order);
      const choXem = tuChoiXem(staff, order, can(staff, "order.view", scopeXem), FORBIDDEN, { dangCho, xetDuyetDuoc, quanLyBenDat, ngoaiLeToChuc, nhapThungRacToanQuyen });
      if (choXem) return choXem.status === 403 && (await donThanhVienCungToChuc(env.DB, staff, order.id, tuCachCuaToi)) ? NOT_FOUND() : choXem; // Q3 (chủ 17/11)
      // Task 3.5: trạng thái bước xác nhận theo người xem (đơn nháp) — giao diện chỉ ẩn/hiện theo khối này.
      const xacNhan = await xacNhanTrenDon(env.DB, { staff, order, moc, nowMs: Date.now(), banHang });
      // ADR-0294 Đ1: cùng nguồn với chốt chặn `kiemNhomChoPhepDuaDon`; còn chặng thì khỏi đọc. Gửi ở cả nhánh người xét duyệt.
      const coKhongDuaDon = order.services.every((s) => s.legs.length === 0)
        && khongCoDuaDon(order.services, await dichVuTatDuaDon(env.DB, order.services.flatMap((s) => (s.catalogCode ? [s.catalogCode] : []))), order.status === "draft") ? { khongDuaDon: true as const } : {};
      // ADR-0136 Đ6 — NHÁNH RIÊNG cho người xét duyệt KHÔNG phải người lập đọc đơn ĐANG CHỜ: bỏ qua cổng `money.view` / `contact.view` (HDV chưa phụ trách vẫn mở được), KHÔNG dùng DTO hẹp của Đối tác (kể cả
      // tài khoản lai) mà CẮT trường (SĐT, email, tên, ghi chú); không lịch sử, không bảng sửa số khách, không nút sửa. Tiền giữ nguyên (chỉ đọc).
      if (dangCho && xetDuyetDuoc) {
        // ADR-0238 Đ1: đơn ở Thùng rác — người xét duyệt đã qua cổng xem của nhánh này; người khác 410 không nội dung, Toàn quyền mở được kèm `daXoa: true`.
        const xoaCho = await xetDonDaXoa(env.DB, staff, order.id);
        if ("chan" in xoaCho) return xoaCho.chan;
        return json({
          order: dtoBenDat(staff, catChoXetDuyet(order, { cheGhiChu: await nguoiLapGiuDoiTac(env.DB, order.staffId) })), history: [], canModify: false, mocToiThieuPhut: moc?.phut ?? null, suaSoKhach: null, canhBaoKhuyenMai: null, lichSuSoKhach: null, canhBaoGiamGia: null, xacNhan, laBanHangPhuTrach: false,
          ...(xoaCho.daXoa ? { daXoa: true as const } : {}),
          ...coKhongDuaDon,
        } satisfies OrderDetailResponse);
      }
      // ADR-0019 điều 2: chi tiết đơn trả tiền và liên hệ khách — hỏi hai ô với phạm vi CỦA ĐƠN NÀY; sai thì 403 (không cắt bớt trường).
      if (!can(staff, "money.view", scopeXem) || !can(staff, "contact.view", scopeXem)) return FORBIDDEN_VIEW();
      // ADR-0238 Đ1: đơn ở Thùng rác — SAU mọi cổng xem ở trên (cùng chỗ với route hành khách): người khác 410 không nội dung, Toàn quyền mở được kèm `daXoa: true`.
      const xoa = await xetDonDaXoa(env.DB, staff, order.id);
      if ("chan" in xoa) return xoa.chan;
      const dauXoa = xoa.daXoa ? { daXoa: true as const } : {};
      // R-P21 (áp lời chủ H4): dòng đặt gấp của lịch sử rút gọn theo vai (Đối tác, HDV, Thực tập không thấy lý do, tên người duyệt).
      // ADR-0060 điều 3 (ii): dòng order_accounting_entry_* chỉ cho người qua ô accounting.entry.view với ĐƠN NÀY (luật theo ô, không theo danh tính "Đối tác").
      const xemNhapKeToan = can(staff, "accounting.entry.view", scope);
      // D-1 (kiểm toán 13/10/2026): người giữ quyền Đối tác — tài khoản lai cũng bị áp ("có quyền Đối tác là áp") — chỉ thấy các hành động trong DANH SÁCH CHO PHÉP
      // (`LICH_SU_DOI_TAC_CHO_PHEP`: chữ chi tiết rút gọn theo từng hành động; riêng dòng nhập kế toán vẫn theo ô `accounting.entry.view` — ADR-0060), KHÔNG còn kiểu "lọc bỏ vài loại" (loại dòng thêm sau sẽ tự lộ). Dấu đặt gấp
      // luôn rút gọn cho Đối tác (R-P21), kể cả tài khoản lai có ô xem đủ. Người nội bộ không đổi (vẫn lọc dòng nhập kế toán theo ô quyền như cũ).
      // ADR-0131 Quyết định 1–2: người KHÔNG qua `audit.view` (mọi vai nội bộ trừ Toàn quyền) nhận `lichSuNoiBo` — danh sách cho phép, MỌI dòng không tên / không mã người làm
      // (dòng nhập kế toán vẫn theo ô `accounting.entry.view`). Nhánh `holdsPartner` xét TRƯỚC (tài khoản lai, kể cả Toàn quyền + Đối tác, nhận lớp Đối tác); nhánh đầy đủ giữ nguyên.
      const scopeLichSu = { ...scopeDuocGiao, quanLyBenDat, laBenDat };
      const chiCanThu = chiCanThuCua(staff, order); // ADR-0295 C2: không số giá bán nào ra phản hồi, kể cả trong chữ lịch sử và câu cảnh báo giảm giá
      const history = can(staff, "order.history.view", scopeLichSu)
        ? holdsPartner(staff)
          ? lichSuChoDoiTac(lichSuTheoVai(await getAuditTrail(env.DB, order.id), false), xemNhapKeToan)
          : can(staff, "audit.view")
            ? lichSuTheoVai(await getAuditTrail(env.DB, order.id), xemDuDatGap(staff)).filter((e) => xemNhapKeToan || !laDongNhapKeToan(e.action))
            : (chiCanThu ? (h: ReturnType<typeof lichSuNoiBo>) => boSoTienTrongLichSu(cheTienKhach(h)) : order.soLuongA && seesOnlyAssignedOrders(staff) ? cheTienKhach : (h: ReturnType<typeof lichSuNoiBo>) => h)(lichSuNoiBo(lichSuTheoVai(await getAuditTrail(env.DB, order.id), xemDuDatGap(staff)), xemNhapKeToan, can(staff, "ledger.write")))
              .map((e) => (cheBenDat(staff) ? { ...e, detail: cheTenBenDatTrongChu(e.detail ?? null) ?? e.detail } : e)) // ADR-0250 Đ6, B3-R12: không tên bên đặt cho Thực tập
        : [];
      // ADR-0063 D1: dữ liệu bảng "Sửa số khách dịch vụ" — chỉ khi người xem sửa được (cùng hàm ẩn/hiện của giao diện); loại khách sửa được tính từ BẢN CHỤP GỐC
      // (`findOrder`, trước điều chỉnh — loại đã về 0 vẫn còn ô, cùng cách "Việc của tôi").
      const suaSoKhach: SuaSoKhachDichVuDto[] | null = duocSuaSoKhachVanPhong(staff, order)
        ? ((await findOrder(env.DB, order.id))?.services ?? []).filter((s) => s.catalogCode !== null).map((s) => ({ serviceId: s.id, loaiKhach: [...editablePaxCodesOf(s)] }))
        : null;
      // Task 7 (ADR-0079 điều 8 gạch 3): sau Xác nhận, giảm giá hiệu lực > tổng hoa hồng (bớt khách) ⇒ cảnh báo «vượt X», không chặn. Chỉ cho người xem được phần thương mại của
      // đơn theo đúng luật `cheDoThuongMai` (số vượt suy ra được hoa hồng): tài khoản giữ quyền Đối tác (kể cả lai) chỉ thấy trên đơn của chính mình mà người hưởng là hồ sơ của mình, hoặc là tổ chức mà tài khoản đang là người quản lý có hiệu lực (ADR-0243 Đ2).
      const canhBaoGiamGiaCuaDon = async (): Promise<{ vuot: number } | null> => {
        if (order.status === "draft" || order.status === "cancelled" || order.bookerPartyId === null || order.giamGiaHieuLuc <= 0) return null;
        const dauVao = {
          laDoiTac: holdsPartner(staff), laDonCuaMinh: order.staffId === staff.id, coXemDon: true, coXemThuongMai: can(staff, "order.terms.view", scope),
          chiXemDonDuocGiao: seesOnlyAssignedOrders(staff), partyId: staff.partyId,
        };
        const truoc = cheDoThuongMai({ ...dauVao, nguoiHuong: [], quanLyCuaBen: [] });
        if (truoc !== "doiTac" && truoc !== "vanPhong") return null;
        const phan = await phanThuongMaiCuaDon(env.DB, order.id);
        if (!phan || phan.duKien || phan.chuaChup) return null;
        const nguoiHuong = phan.chup.map((c) => c.beneficiaryPartyId);
        const che = cheDoThuongMai({ ...dauVao, nguoiHuong, quanLyCuaBen: await quanLyCuaCacBen(staff, nguoiHuong, laQuanLyCuaBen) });
        if (che !== "doiTac" && che !== "vanPhong") return null;
        return canhBaoGiamGiaDon({ coNguoiHuong: coNguoiHuongDon(phan.chup), tongHoaHong: tongHoaHongDon(phan.chup, phan.dichVu, "null"), giamGiaHieuLuc: order.giamGiaHieuLuc });
      };
      // Đơn đã "Đã giao" bị khoá (ADR-0025 đ5) ⇒ không còn nút sửa (giao diện chỉ ẩn/hiện; máy chủ từ chối ở mọi route ghi).
      // Ruling 7d (ADR-0238 Phần 2, Task 6): ghế bên ngoài (giữ quyền Đối tác, kể cả tài khoản lai) không nhận MÃ tài khoản người lập đã xoá — chỉ tên (đơn cũ, P2-1); khuôn mã rỗng của
      // Phần 1. Mọi ô quyền ở trên đã tính trên mã thật.
      const orderRa = holdsPartner(staff) && (await taiKhoanTrongThungRac(env.DB, order.staffId)) ? { ...order, staffId: "" } : order;
      // ADR-0246 Đ1, Đ2: người xem làm thay bên đặt được — chỉ đơn đối tác đã xác nhận có bên đặt, người xem không giữ quyền Đối tác; `duocGiao` = người phụ trách (`assigned`), KHÔNG Bán hàng
      // phụ trách. Hỏi ô trước (không tốn lượt đọc), chỉ khi qua mới đọc tài khoản người lập. Không có thì không trả khoá. Máy chủ vẫn kiểm lại ở route phiếu và route ghi thay.
      const lamThay = !holdsPartner(staff) && order.status === "confirmed" && order.bookerPartyId !== null && order.bookerLaDoiTac && can(staff, "dai-ly.nop.ghi-thay", { ownerId: order.staffId, assigned })
        && lamThayBenDat({ nguoi: staff, nguoiLapId: order.staffId, duocGiao: assigned, doiTacTuGhi: await doiTacTuGhiDuoc(order.staffId, order.bookerPartyId) });
      // ADR-0271 Đ2: MỘT cờ cho nút phiếu công nợ, cùng luật với route phiếu (trang không tự tính lại).
      // Tài khoản Đối tác: đúng tập «đơn đại lý» của phiếu (`donDaiLyTrongTap`), không chỉ dấu bên đặt — đơn cũ dấu 0 không có phiếu thì không có nút.
      const xemPhieu = lamThay || (order.status !== "cancelled" && (order.bookerLaDoiTac || (laTaiKhoanDoiTac(staff) && (await donDaiLyTrongTap(env.DB, [order.id])).has(order.id)))
        && xemDuocPhieuCongNo(staff, order.bookerPartyId, await xemPhieuToChuc(staff, order, { laQuanLyCuaBen, tuCachCuaToi })));
      return json({
        order: dtoBenDat(staff, cheDonLapGium(orderRa, laBenDat && order.staffId !== staff.id)), history, // ADR-0250 Đ6, B3-R12
        canModify: can(staff, "order.modify", { ownerId: thayNhap ? staff.id : order.staffId, assigned }) && order.deliveredAt === null, mocToiThieuPhut: moc?.phut ?? null, suaSoKhach,
        canhBaoKhuyenMai: chiCanThu ? null : await nhacKhuyenMaiCuaDon(env.DB, order), // ADR-0114 D1: người xem đã qua `money.view` ở trên (giảm giá là dữ liệu tiền) — không lộ thêm gì
        // ADR-0114 D2: lịch sử số khách CHỈ cho người qua `order.history.view` với đơn này (cùng điều kiện khối `history` ở trên), còn lại null — không đổi ai được xem gì.
        lichSuSoKhach: can(staff, "order.history.view", scopeLichSu) ? await lichSuSoKhachCuaDon(env.DB, order).then((d) => (chiCanThu ? boTamTinh(d) : d)) : null,
        canhBaoGiamGia: chiCanThu ? null : await canhBaoGiamGiaCuaDon(), xacNhan, laBanHangPhuTrach: laBanHang,
        thanhVien: await thanhVienTrenDon(env.DB, staff, order, ngoaiLeToChuc, thayNhap, { cheDoThanhVien, laQuanLyCuaBen, benDangThayMat, assigned }), // Task 17: nút thành viên / người quản lý ở trang đơn (chỉ đọc)
        // ADR-0295 C2: khối Trả sau mang số đối tác nợ (`no`) và trạng thái hạn suy từ số đó ⇒ người chỉ xem đơn được giao không nhận ở đơn theo luật sổ mới.
        ...(order.paymentTerm === "CREDIT" && order.status === "confirmed" && !chiCanThu ? { traSau: await traSauTrenDon(env.DB, traSauCuaDon, staff, order) } : {}),
        ...((await nutDuyetTraSau(duyetTraSauBat, staff, order, duocGiaoTheoO("credit.order.approve", { laNguoiPhuTrach: assigned, laBanHangPhuTrach: laBanHang }))) ? { duyetTraSau: true as const } : {}),
        ...(lamThay ? { lamThayBenDat: true as const } : {}),
        ...(xemPhieu ? { xemPhieu: true as const, ...(keToanThuan(staff) ? { phieuGiuTen: true as const } : {}) } : {}), // ADR-0295 Đ-D1: tên nút mở phiếu do máy chủ nói, màn không hỏi vai
        ...coKhongDuaDon,
        ...(holdsPartner(staff) ? await coVeDaMoTrenDon(veDaMoCuaDon, order.id) : {}), // ADR-0170 Đ3: chỉ để giao diện ẩn nút Huỷ (không đọc được ⇒ bỏ khoá, nút còn và máy chủ nói «chưa kiểm tra được»); máy chủ vẫn chặn ở hai đường huỷ
        // ADR-0142: Bán hàng người lập đã mời — CHỈ người lập đơn nháp thấy (tên + mã tài khoản để chọn lại), và chỉ khi người đó còn mời được.
        ...(order.status === "draft" && order.staffId === staff.id ? { banHangMoi: await banHangMoiCuaNhap(env.DB, banHang, order.id) } : {}),
        ...dauXoa,
      } satisfies OrderDetailResponse);
    }),

    route("PUT", "/api/orders/:id", "orders", async ({ mocSoLuongA, chanGhiDonDaXoa, chanGhiHoSoDaXoa, chanGhiTaiKhoanDaXoa, env, request, params, staff, isAssigned, isSalesOwner, baoThayDoi, mocToiThieu, chanKhaiCocLai, banHang, kiemTraSau, chinhSachGiaoDien, benDangThayMat, laQuanLyCuaBen, cheDoThanhVien }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [meta, assigned, laBanHang] = await Promise.all([getMeta(env.DB, id), isAssigned(id), isSalesOwner(id)]);
      if (!meta) return NOT_FOUND();
      // ADR-0135 Đ2 (người khác 404) + ADR-0213 Đ3.4 (đã thôi thay mặt 403) + Đ8 (Task 16): người quản lý sửa nháp thành viên theo ngoại lệ có tên; thành viên đang chờ người quản lý ⇒ 409.
      const quyen = await quyenGhiNhap(meta, staff, { benDangThayMat, laQuanLyCuaBen, cheDoThanhVien }, NOT_FOUND);
      if ("chan" in quyen) return quyen.chan;
      const chuNhap = quyen.chuNhap;
      { const khoa = await khoaKhiCho(env.DB, id, meta.status); if (khoa) return khoa; } // ADR-0136 Đ3: đang chờ xác nhận ⇒ phải Rút lại trước
      if (!can(staff, "order.modify", { ownerId: chuNhap, assigned })) return FORBIDDEN();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (meta.deliveredAt) return DA_GIAO(meta);
      if (meta.status !== "draft") return NOT_EDITABLE();
      const thanGui = await readJson(request);
      if (coPhiDonKieuCu(thanGui) && !holdsPartner(staff)) return BAN_CU(); // ADR-0218: như lúc lập
      if (holdsPartner(staff) && coPhiDonTrongThan(thanGui)) return TRANSFER_FEE_NOT_ALLOWED(); // ADR-0214 Đ2: quét thân GỐC, trước «Ẩn thông tin khách»
      // ADR-0154 Đ2.3 + câu đã áp số 7: công tắc «Ẩn thông tin khách» BẬT, tài khoản Đối tác thuần (C2) ⇒ GIỮ bốn trường khách đang lưu (tên, SĐT, email, ghi chú), bỏ `passengers`, `newBooker`, `bookerPartyId`
      // (danh sách hành khách và bên đặt đang lưu giữ nguyên — luật «giữ bên đặt cũ» ở `noBookerKeys` chạy như hôm nay). Đọc công tắc MỘT lần, sau mọi cổng 404 / 403 / 409 của đơn; dấu `manifest_exempt` của nháp
      // KHÔNG đổi theo công tắc hiện hành (chụp lúc lập; trigger 0133 cấm). Không có luật «chưa gắn hồ sơ» ở đây: bốn trường đã nằm trên đơn.
      const lucAn = new Date().toISOString();
      const an: AnKhach = apCongTacAnKhach(staff) ? { ten: await anKhachBat(env.DB, lucAn), ds: await docKhongNhapHanhKhach(env.DB, lucAn) } : { ten: false, ds: false }; // ADR-0228 Đ1: hai công tắc
      const dangLuu = an.ten ? await thongTinKhachDangLuu(env.DB, id) : null;
      if (an.ten && !dangLuu) return NOT_FOUND();
      // ADR-0194 đợt 1: như ở lập đơn; ẨN lúc SỬA ⇒ giữ giá trị đang lưu (email, ghi chú) / danh sách khách đang lưu. Chỉ đọc đơn thêm khi có trường ẩn thuộc diện cần giá trị lưu.
      const dsCs = an.ten ? [] : await chinhSachGiaoDien(); // ADR-0195: một lần đọc cho cả cấp đơn lẫn cấp dịch vụ
      const cs = boHanhKhachKhiAn(truongTaoDon(dsCs), an.ds); // ADR-0228 Đ1
      const luuTuyChon = !an.ten && ["customerEmail", "customerNote", "paymentNote"].some((k) => cs.an.has(k)) ? await tuyChonDangLuu(env.DB, id) : null;
      // ADR-0221 Đ2: như ở lập đơn — xét theo NGƯỜI GỌI (người quản lý tổ chức sửa nháp thành viên cũng là tài khoản giữ quyền Đối tác).
      const body = await thanKhiKhongNhapNoiDon(env.DB, staff, thanKhiAnTruong(thanNhapKhiAn(thanGui, dangLuu, an), cs.an, luuTuyChon), new Date().toISOString());
      // ADR-0047 A2: thân có khoá `passengers` → hỏi thêm ô nhập tên khách với phạm vi CỦA ĐƠN NÀY (trước validateOrder).
      const giao = duocGiaoTheoO("order.passenger.write", { laNguoiPhuTrach: assigned, laBanHangPhuTrach: laBanHang }); // ADR-0142: danh sách trắng (tính ra biến trước — bài bang-su-kien-van-chuyen quét thân `can(` tới dấu `}` đầu)
      if (hasPassengersKey(body) && !can(staff, "order.passenger.write", { ownerId: chuNhap, assigned: giao })) return CANNOT_WRITE_PASSENGERS();
      if (laThanDonCu(body)) await demThanCu(env.DB, staff.id, "luu_nhap"); // ADR-0047 §6 — trước PM-1
      // PM-1: khoá lạc quan kiểm TRƯỚC thân — mốc gửi lên đã cũ thì thân so với chặng/dịch vụ ĐANG lưu (phiên khác vừa đổi) sẽ báo lỗi sai chỗ
      // ("chặng không thuộc dịch vụ"); trả 409 stale cho form bảo tải lại. Lính gác `updated_at = ?` trong câu ghi vẫn giữ (đua sau bước này).
      const mocGui = body?.expectedUpdatedAt;
      if (typeof mocGui === "string" && mocGui !== "" && mocGui !== meta.updatedAt) return STALE();
      // ADR-0253 Đ2.4, Đ2.5: thân vắng `diemDen` ⇒ GIỮ điểm đến đang lưu (kể cả đã tắt); nháp đổi sang mã khác ⇒ mã đó phải có thật và đang bật.
      const ddGui = docDiemDen(thanGui);
      if (!ddGui.ok) return failure(ddGui);
      const ddDangLuu = await diemDenCuaDon(env.DB, id);
      const dd = await diemDenChoLenh(env.DB, ddGui.ma, ddDangLuu);
      if (!dd.ok) return error(400, "invalid_input", dd.message);
      const ctx = await validationContext(env.DB, id, dd.ma);
      const parsed = validateOrder(body, ctx);
      if (!parsed.ok) return failure(parsed);
      { const thieu = thieuBatBuoc(parsed.value, cs.batBuoc, cs.batBuoc.has("passengers") ? await soHanhKhachDangLuu(env.DB, id) : null); if (thieu) return error(400, "invalid_input", thieu); } // ADR-0194
      const guard = priceGuard(staff, parsed.value, ctx, (await manualPolicy(env.DB, new Date().toISOString())).bat); // ADR-0061: công tắc đọc một lần
      if (guard) return guard;
      const placed0 = await resolveLegPlaces(env.DB, parsed.value, ctx); // ADR-0047 (R7, R3); ADR-0118 Đ3: cũng là chốt chặn «nhóm tắt đưa đón»
      if (!placed0.ok) return loiViTriChang(placed0);
      // Kế hoạch ô mới Task 3.3: số hiệu chuyến bay / số người chiều về — khoá vắng = chép giá trị đang lưu của chặng cùng id; đổi số người cần order.trip.edit.
      // ADR-0195 Đ4–Đ6: như ở lập đơn, giữ giá trị ĐANG LƯU của dịch vụ / chặng cùng id cho ô ẩn.
      const dvSua = apTruongDichVu(placed0.value, ctx.stored, traDichVu(dsCs));
      if (dvSua.thieu) return error(400, "invalid_input", dvSua.thieu);
      const placed = oPhuNhap(staff, { ownerId: chuNhap, assigned }, dvSua.order, ctx.stored.flatMap((s) => s.legs));
      if (!placed.ok) return placed.res;
      const expected = placed.value.expectedUpdatedAt;
      if (!expected) return error(400, "invalid_input", "Thiếu expectedUpdatedAt (mốc cập nhật của đơn mà form đã đọc).");
      // ADR-0142 L1: vắng khoá `banHangMoiStaffId` ⇒ GIỮ lời mời đang lưu; `null` ⇒ xoá; mã tài khoản ⇒ kiểm rồi ghi (ghi trong chính câu UPDATE của lần lưu). Đọc từ thân GỐC.
      const moi = parseBanHangMoi(thanGui);
      if (!moi.ok) return error(400, "invalid_invitee", moi.message);
      // ADR-0238 Phần 2 (Task 6): Bán hàng được mời là tài khoản ở Thùng rác ⇒ 410, trước câu 400 («đã ngưng hoạt động» với mọi tài khoản ngưng). Đợt sửa cuối Task 7b (mục 12): cổng chỉ hỏi
      // khi tài khoản lẽ ra mời được (`ngung`) — mã không mời được kể cả khi còn sống (Thực tập, Đối tác…) đã xoá nhận câu y như tài khoản sống cùng loại.
      const xMoi = moi.co && moi.staffId !== null ? await banHang.kiemBanHangMoi(moi.staffId) : null;
      const daXoaMoi = await chanGhiTaiKhoanDaXoa(xMoi && !xMoi.ok && xMoi.ngung ? moi.staffId : null);
      if (daXoaMoi) return daXoaMoi;
      if (xMoi && !xMoi.ok) return error(400, "invalid_invitee", xMoi.message);
      const partyMoi = xMoi?.ok ? xMoi.partyId : null;
      // Thân yêu cầu không có CẢ HAI khoá `bookerPartyId`/`newBooker` (một `order-form.js` PWA cũ trong bộ nhớ đệm chưa biết trường người đặt) → GIỮ NGUYÊN
      // người đặt đang lưu, không gọi resolveBooker (đơn đang phụ trách bởi hồ sơ đã bị ngưng sẽ 400 nếu resolveBooker chạy lại). `bookerPartyId: null`
      // tường minh vẫn bỏ gắn như cũ. Giới hạn đã biết: BOOKER_VALUE ghi NULL nếu hồ sơ giữ lại không còn đủ điều kiện (cá nhân đang hoạt động, hoặc tổ chức đang mang vai được hưởng) — chấp nhận được.
      const noBookerKeys = body !== null && typeof body === "object" && !("bookerPartyId" in body) && !("newBooker" in body);
      // ADR-0213 Đ3.4 (Task 11): đơn do Đối tác lập theo một tư cách ⇒ bên đặt CHỐT. Thân thiếu khoá bên đặt, gửi rỗng hoặc gửi trùng ⇒ giữ; gửi khác (kể cả hồ sơ mới) ⇒ 409, không
      // âm thầm đổi. Tư cách tổ chức: mỗi lần lưu kiểm lại liên kết (Đ3.2) — người đã rời không lưu được (403). Đơn tư cách NULL (văn phòng, nháp trước B1): hành vi hôm nay.
      const chot = await bookerChot(meta, placed.value.booker, benDangThayMat);
      if (chot && "res" in chot) return chot.res;
      // Sổ đại lý đợt 1: Đối tác có hồ sơ được hưởng luôn ghi hồ sơ của mình — kể cả khi thân cũ không có khoá bên đặt (nhường nhánh "giữ bên đặt cũ").
      const thayMat = chot || !holdsPartner(staff) ? { ok: true as const, chon: null } : await benDangThayMat(undefined);
      const ben = chot ? { ok: true as const, booker: placed.value.booker, ep: false } : await benDatCuaTaiKhoan(env.DB, staff, thayMat.ok ? thayMat.chon : null, placed.value.booker, meta.bookerPartyId);
      if (!ben.ok) return ben.res;
      // ADR-0238 Phần 2 (Task 6): bên đặt có sẵn gửi lên (sau luật bên đặt theo ghế) ở Thùng rác ⇒ 410, trước resolveBooker («không còn dùng được») và lô (câu gác của lô cho khoảng giữa).
      const daXoaBen = await chanGhiHoSoDaXoa(!chot && !noBookerKeys && ben.booker.kind === "existing" ? ben.booker.partyId : null);
      if (daXoaBen) return daXoaBen;
      const xetBen = (): Promise<ResolvedBooker> => resolveBooker(env.DB, ben.booker, nguoiGhiBenDat(staff), new Date(), { id: meta.bookerPartyId, name: meta.bookerName });
      // ADR-0250 Đ3 + phán quyết B3-R12: người không giữ quyền Đối tác — thân thiếu khoá bên đặt ⇒ giữ bên đặt đang lưu (như hôm nay); người KHÔNG xem được hồ sơ (dữ liệu đơn chỉ trả
      // `coBenDat`, không mã) gửi `bookerPartyId: null` cũng là «giữ», không bao giờ bỏ gắn. Không còn bên đặt nào để giữ, hoặc người xem được hồ sơ gửi `null` ⇒ 400 «Chọn đối tác cho đơn.».
      const giuBenDat = !chot && !ben.ep && !holdsPartner(staff) && (noBookerKeys || (ben.booker.kind === "none" && cheBenDat(staff)));
      if (!chot && !ben.ep && !holdsPartner(staff) && (giuBenDat ? meta.bookerPartyId === null : ben.booker.kind === "none")) return THIEU_DOI_TAC();
      const booker: ResolvedBooker = chot || giuBenDat || (noBookerKeys && !ben.ep)
        ? { ok: true as const, write: { partyId: meta.bookerPartyId, before: [], note: null }, dungLai: false, taoMoi: false }
        : await xetBen();
      if (booker.ok === false) return loiBenDat(booker);
      const seCo = loaiSeMo(booker); // ADR-0250 B3-R13
      // ADR-0146 Đ3 (cửa 2 — lưu nháp): xét lại cả nháp lập trước luật («nháp cũ bị chặn khi lưu»).
      const chanBanLuu = await congLuatBan(env.DB, { bookerPartyId: booker.write.partyId, dong: placed.value.services, vaiSeCo: seCo });
      if (chanBanLuu) return chanBanLuu;
      { const ngung = await congNgungBanNgay(env.DB, placed.value.services.map((s) => ({ catalogCode: s.catalogCode, name: s.name, departDate: s.trip.departDate }))); if (ngung) return ngung; } // ADR-0220 Đ3 (lưu nháp — nháp cũ trúng khoảng bị chặn)
      const tranLoi = await tranGiamGiaNhap(env.DB, staff, placed.value, booker.write.partyId, seCo); // Task 7: trần giảm giá theo người hưởng của đơn
      if (tranLoi) return tranLoi;
      // Phí đưa đón (Đợt C; ADR-0214): như lúc lập — mức theo thân (khoá `phiDon` vắng ⇒ giữ mức đã lưu của chặng cùng id; null ⇒ bỏ chọn), tính lại theo số khách mới, cộng vào
      // tổng TRƯỚC các cổng đọc tổng; dòng phí cũ xoá cùng mọi dòng tiền (lô xoá–chèn: dòng tiền trước chặng — khoá ngoại).
      const phiCu = await docPhiDaLuu(env.DB, id);
      const doiTayLuu = doiTayTheoThan(placed.value.services, phiCu.doiTay, staff.id);
      const phi = await tinhPhiNhap(env.DB, dichVuNhapChoPhi(placed.value.services), { bookerPartyId: booker.write.partyId, doiTay: doiTayLuu, ngay: vnToday(new Date()), vaiSeCo: seCo, diemDen: dd.ma });
      // ADR-0251 Q1.3: như lúc lập — theo bên đặt SẼ lưu. ADR-0251 sửa đổi 9/12: người mua chỉ mang «Khách lẻ» (kể cả hồ sơ lô này mở loại đó) trả phí trong tổng.
      const phiBenDatTraLuu = await benDatHuong(env.DB, booker.write.partyId);
      const donGhi = congPhiVaoDon(placed.value, phi, phiBenDatTraLuu);
      // ADR-0047: lưu nháp xoá–chèn lại chặng — giữ `created_*` của chặng gửi lại cùng id.
      const legMeta = new Map(ctx.stored.flatMap((s) => s.legs.map((l) => [l.id, { createdAt: l.createdAt, createdBy: l.createdBy }] as const)));
      // ADR-0049 D2: nháp có chặng → mốc (một lần; chưa có → 503). Q1 = (a): chặng khớp ĐÚNG MỘT chặng cũ đã đặt gấp thì mang dấu cũ (đọc từ CSDL).
      const coChang = placed.value.services.some((s) => s.legs.length > 0);
      const moc = coChang ? await mocToiThieu() : null;
      if (coChang && !moc) return MOC_CHUA_CO();
      const datGapNhap = coChang ? chepDatGapNhap(await legDatGapByOrder(env.DB, id), placed.value.services) : new Map<string, DauChepNhap>();
      // Q2 (chủ trả lời 2026-09-30 "Đưa cọc cũ về 0, ghi nhật ký"): nháp CŨ còn cọc ghi trên đơn mà tổng mới < cọc cũ → câu lưu nháp đưa cột cọc về 0 (số tiền
      // không mất — đã là khoản thu "chưa rõ" trong sổ của billing); ghi số cọc cũ vào dòng nhật ký `updated` (không SĐT).
      const cocCu = await cocCuNhap(env.DB, id);
      const ghiChuCoc = cocCu > donGhi.total ? `đưa tiền thu trước cũ ${cocCu.toLocaleString("vi-VN")} ₫ ghi trên đơn về 0 (tiền đã nằm ở khoản thu "chưa rõ" trong sổ)` : null;
      // ADR-0159 Đ1 mục 2, 4: khoá khi chờ và sau xác nhận đã do các cổng trên chặn (trigger 0136 là lưới cuối); ở đây kiểm quyền, hồ sơ, trần tổng theo số SẼ lưu.
      const { k: dangKhai, x: dangThuHo } = await haiSoDangLuu(env.DB, id);
      const khai = await congLoiKhaiKhiLuu(staff, donGhi.declaredDeposit, dangKhai, donGhi.total, chanKhaiCocLai, () => docHienODatCoc(env.DB, new Date().toISOString()), () => nhapTheoLuatSoMoi(mocSoLuongA, phiBenDatTraLuu));
      if ("loi" in khai) return khai.loi;
      // ADR-0168 Đ2 mục 1, 3: như lúc lập — hình thức SẼ lưu = hình thức gửi lên, vắng thì giữ hình thức đang lưu; đơn đã rời nháp không tới được đây (NOT_EDITABLE ở trên).
      // ADR-0230 Đ2 mục 3: lựa chọn SẼ lưu = khoá gửi lên, vắng thì giữ lựa chọn đang lưu; dấu công tắc là dấu CHỤP LÚC LẬP của đơn (không phải công tắc hôm nay).
      {
        const ckLuu = await checkinDangLuu(env.DB, id);
        const chonCk = donGhi.traLucCheckin ?? ckLuu.daChon;
        // ADR-0257 Đ5.3: theo bên đặt SẼ lưu (đổi bên đặt trong lần lưu cũng tính).
        const ck = traLucCheckinHopLe({ chon: chonCk, hinhThuc: donGhi.paymentTerm ?? meta.paymentTerm, congTyThuLucLap: ckLuu.congTyThuLucLap, choHauKiem: chonCk && (await benDatChoHauKiem(env.DB, booker.write.partyId)) });
        if (!ck.ok) return error(409, ck.ma, ck.ma === "cho_hau_kiem" ? cauChoHauKiem(laDoiTacTraSau(staff)) : ck.cau);
        // ADR-0237 Đ3: mọi dịch vụ SẼ lưu phải được bật «Trả lúc check-in» (dấu theo nhóm / dịch vụ hôm nay).
        if (chonCk) { const chan = await checkinDichVuChoPhep(env.DB, placed.value.services.map((s) => s.catalogCode ?? null)); if (chan) return chan; }
        // ADR-0284 Đ4 mục 5: xét số SẼ lưu (vắng khoá ⇒ số đang lưu). Nháp đổi khỏi «Trả lúc check-in» mà số còn > 0 ⇒ 409: form gửi 0, máy chủ không tự đổi.
        const chanThuHo = await congThuHoKhiLuu({ seLuu: donGhi.nhoThuHo ?? dangThuHo, khachDaTra: khai.giaTri ?? dangKhai, checkin: chonCk, kenhTat: ckLuu.congTyThuLucLap === 0, benDatTraPhi: phiBenDatTraLuu }, () => mocSoLuongAChoLenh(mocSoLuongA),
          () => phanTourDaoCuaThan(env.DB, { services: placed.value.services, bookerPartyId: booker.write.partyId, vaiSeCo: seCo, giamGia: donGhi.discount }));
        if (chanThuHo) return chanThuHo;
      }
      const chanTraSauLuu = await congTraSauKhiLuu({ kiemTraSau, nguoiGuiLaDoiTac: laDoiTacTraSau(staff) }, { id, paymentTerm: donGhi.paymentTerm ?? meta.paymentTerm, bookerPartyId: booker.write.partyId, soDo: () => soDoTraSauKhiLuu(env.DB, { services: placed.value.services, bookerPartyId: booker.write.partyId, vaiSeCo: seCo, benDatTraPhi: phiBenDatTraLuu, tongDon: donGhi.total, phi: phi.tong, ngay: vnToday(new Date()) }), maDichVu: placed.value.services.map((s) => s.catalogCode ?? null), benDatSeLaDoiTac: seCo !== null }); // quyết định A Đ4: như lúc lập
      if (chanTraSauLuu) return chanTraSauLuu;
      const ghiChuKhai = khai.giaTri !== null && khai.giaTri !== dangKhai ? `đổi khai ${nhanSoKhai(holdsPartner(staff)).replace(/^K/, "k")} ${dangKhai.toLocaleString("vi-VN")} ₫ → ${khai.giaTri.toLocaleString("vi-VN")} ₫` : null;
      const ghiChuThuHo = donGhi.nhoThuHo === null ? null : moTaSuaTienKhach({ k: 0, x: dangThuHo }, { k: 0, x: donGhi.nhoThuHo });
      // ADR-0253: nháp đổi điểm đến ⇒ nhật ký «updated» ghi trước → sau bằng TÊN (khuôn nhật ký đổi điểm đến của nhóm / địa điểm).
      let ghiChuDD: string | null = null;
      if (dd.doi && ddDangLuu !== null && ddDangLuu !== dd.ma) {
        const ten = await tenHaiDiemDen(env.DB, ddDangLuu, dd.ma);
        ghiChuDD = `điểm đến: ${ten.get(ddDangLuu) ?? ddDangLuu} → ${ten.get(dd.ma) ?? dd.ma}`;
      }
      let luuDuoc: boolean;
      let benLuu: Exclude<ResolvedBooker, { ok: false }> = booker;
      try {
        const luu = await ghiVoiThuLaiBenDat(booker, xetBen, (w) => updateDraftOrder(env.DB, id, staff.id, { ...donGhi, declaredDeposit: khai.giaTri, expectedUpdatedAt: expected, diemDen: dd.doi ? dd.ma : null }, w, legMeta, datGapNhap,
          [ghiChuDD, ghiChuCoc, ghiChuKhai, ghiChuThuHo, nhatKyPhiDon(phi, placed.value.services, phiCu.tomTat)].filter(Boolean).join("; ") || null,
          moi.co ? { partyId: partyMoi } : undefined, phi.theoChang));
        if ("loi" in luu) return luu.loi;
        luuDuoc = luu.kq;
        benLuu = luu.ben;
      } catch (e) {
        const loiGhi = e instanceof Error ? e.message : String(e);
        if (/\bdeclared_deposit_exceeds_total:/.test(loiGhi)) return error(409, "declared_deposit_exceeds_total", cauVuotTong(await soKhaiCuaDoiTac(env.DB, id)));
        if (/\b(declared_deposit|collect_on_behalf)_locked:/.test(loiGhi)) return STALE();
        throw e;
      }
      if (!luuDuoc) {
        const now = await getMeta(env.DB, id);
        return now && now.status !== "draft" ? NOT_EDITABLE() : STALE();
      }
      baoThayDoi({ orderId: id, thayDoi: "sua" });
      const suaXong = await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA);
      return json({ order: dtoBenDat(staff, suaXong), ...(await phanHoiMoc(env.DB, id, suaXong, moc)), ...dauBenDat(benLuu) } satisfies OrderResponse);
    }),

    // Sửa trường vận hành (ngày giờ khởi hành, đón, check-in, ghi chú) — kể cả đơn ĐÃ XÁC NHẬN (Q9). Không đổi khách/tiền.
    route("PUT", "/api/orders/:id/trip", "orders", async ({ mocSoLuongA, chanGhiDonDaXoa, env, request, params, staff, isAssigned, isSalesOwner, baoThayDoi, mocToiThieu, canBangVeSauSuaKhach, benDangThayMat }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [meta, assigned, laBanHang] = await Promise.all([getMeta(env.DB, id), isAssigned(id), isSalesOwner(id)]);
      if (!meta) return NOT_FOUND();
      { const chan = await chanGhiNhap(meta, staff, benDangThayMat, NOT_FOUND); if (chan) return chan; } // ADR-0135 Đ2 (người khác 404) + ADR-0213 Đ3.4 (đã thôi thay mặt tổ chức 403)
      { const khoa = await khoaKhiCho(env.DB, id, meta.status); if (khoa) return khoa; } // ADR-0136 Đ3: đang chờ xác nhận ⇒ phải Rút lại trước
      const giao = duocGiaoTheoO("order.trip.edit", { laNguoiPhuTrach: assigned, laBanHangPhuTrach: laBanHang }); // ADR-0142: danh sách trắng (tính ra biến trước — bài bang-su-kien-van-chuyen quét thân `can(` tới dấu `}` đầu)
      if (!can(staff, "order.trip.edit", { ownerId: meta.staffId, assigned: giao })) return FORBIDDEN();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (meta.deliveredAt) return DA_GIAO(meta);
      if (meta.status === "cancelled") return CANCELLED();
      const stored = await getStoredServices(env.DB, id);
      const tripBody = await readJson(request);
      if (holdsPartner(staff) && coPhiDonTrongThan(tripBody)) return TRANSFER_FEE_NOT_ALLOWED(); // ADR-0214 Đ2 (ruling P4): sửa chuyến không nhận mức; Đối tác gửi kèm ⇒ 400
      if (laThanTripCu(tripBody)) await demThanCu(env.DB, staff.id, "sua_chuyen"); // ADR-0047 §6 — đếm máy cũ
      const parsed = validateTripUpdate(tripBody, stored.map((s) => ({ id: s.id, departDate: s.trip.departDate })), meta.status, vnToday(new Date()));
      if (!parsed.ok) return error(400, "invalid_input", parsed.message);
      // ADR-0047 (R2c, R4e, R3): trộn hai khoá cũ CÓ MẶT vào chặng chiều đi đầu, dời chặng theo ngày đi mới; `trip` mang giá trị dẫn xuất (ghi kép + nhật ký).
      const planned = keHoachChangTrip(stored, parsed.value.updates);
      // ADR-0118 Đ3 (Ruling R-T): thao tác THÊM / SỬA chặng của dịch vụ nhóm tắt đưa đón bị từ chối (đóng chặng và thân không đụng chặng vẫn qua) — TRƯỚC mọi ghi.
      const dichVuDoiChang = planned.ops.flatMap((op) => {
        if (op.kind === "close") return [];
        const sv = op.kind === "insert" ? stored.find((x) => x.id === op.serviceId) : stored.find((x) => x.legs.some((l) => l.id === op.legId));
        return sv ? [sv] : [];
      });
      // ADR-0220 Đ3: dịch vụ ĐỔI NGÀY khởi hành (nháp lẫn đã xác nhận) vào một khoảng ngừng bán ⇒ 409, không ghi. Dịch vụ không đổi ngày không bị xét lại.
      {
        const doiNgay = planned.updates.flatMap((u) => {
          const sv = stored.find((x) => x.id === u.id);
          return sv && sv.trip.departDate !== u.trip.departDate ? [{ catalogCode: sv.catalogCode, name: sv.name, departDate: u.trip.departDate }] : [];
        });
        const ngung = await congNgungBanNgay(env.DB, doiNgay);
        if (ngung) return ngung;
        // ADR-0229 Đ6: dời ngày sang mùa giá khác ⇒ 409, không ghi (tiền đơn giữ nguyên, không tính lại).
        const muaKhac = await congCungMua(env.DB, planned.updates.flatMap((u) => {
          const sv = stored.find((x) => x.id === u.id);
          return sv ? [{ catalogCode: sv.catalogCode, name: sv.name, ngayCu: sv.trip.departDate, ngayMoi: u.trip.departDate, quyTacDaChup: sv.items.map((i) => i.seasonalRuleId), chinhSachDaChup: sv.items.map((i) => i.pricePolicyId) }] : [];
        }), meta.status === "draft");
        if (muaKhac) return muaKhac;
      }
      const camSuaChuyen = await kiemNhomChoPhepDuaDon(env.DB, dichVuDoiChang, "sua");
      if (!camSuaChuyen.ok) return TRANSFER_DISABLED(camSuaChuyen.message);
      const moTa = describeTripUpdates(stored, planned.updates) ?? (planned.ops.length ? "cập nhật chặng đưa đón" : null);
      if (moTa === null) return json({ order: dtoBenDat(staff, await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA)) } satisfies OrderResponse); // không đổi gì
      // ADR-0049 I14: đơn ĐÃ XÁC NHẬN mà lệnh đổi / thêm chặng dưới mốc (min giờ cũ, giờ mới) → cần `datGap` (ô `order.leg.short_notice`). ADR-0107 ý (ii), G11:
      // thân kèm `datGap` mà không chặng nào của lệnh dưới mốc → 409 `short_notice_not_needed` (kể cả lệnh không đổi chặng nào); dấu xét TỪNG chặng theo giờ
      // mới (`dauCho`) — chặng đổi mà không dấu mới → dấu cũ bỏ (I16); chặng lệnh không đụng giữ nguyên. Đơn nháp: mốc xét lúc xác nhận; khoá `datGap` không
      // dùng ở đây (dấu nháp đi qua route đặt gấp).
      let giay = KHONG_LY_DO;
      const doiChang = planned.ops.filter((op) => op.kind !== "close");
      const coDatGap = tripBody !== null && typeof tripBody === "object" && tripBody.datGap !== undefined && tripBody.datGap !== null;
      if (meta.status === "confirmed" && (doiChang.length > 0 || coDatGap)) {
        const moc = await mocToiThieu();
        if (!moc) return MOC_CHUA_CO();
        const cuTheoId = new Map(stored.flatMap((s) => s.legs).map((l) => [l.id, l] as const));
        const nowMs = Date.now();
        const duoi = doiChang.some((op) => (op.kind === "update" ? duoiMocKhiSua(cuTheoId.get(op.legId) ?? null, op.fields, nowMs, moc.phut) : duoiMocKhiSua(null, op.kind === "insert" ? op.leg : null, nowMs, moc.phut)));
        const x = xetDatGapSua(staff, tripBody, duoi, moc, nowMs);
        if (!x.ok) return x.res;
        giay = x.value;
      }
      const detail = kemDatGap(moTa, giay.lyDo);
      // G17: dòng `order_leg_updated` của chặng đổi ngày / giờ mang cùng đuôi đặt gấp như route sửa chặng (hàm đọc tin bóc đuôi — `bocDatGap`).
      const ops0 = planned.ops.map((op) =>
        op.kind === "update" ? { ...op, datGap: giay.dauCho(op.fields), ...(op.nhatKy !== undefined ? { nhatKy: kemDatGap(op.nhatKy, giay.lyDo) } : {}) }
          : op.kind === "insert" ? { ...op, datGap: giay.dauCho(op.leg) } : op);
      // Phí đưa đón (Đợt C, Task 3): ĐƠN NHÁP — tính lại phí và tạm tính trong CÙNG lô (số «dự kiến» không cũ); chặng thêm nhận id sinh sẵn để dòng phí trỏ đúng chặng.
      // Đơn đã xác nhận: không đụng dòng phí (ADR-0147 Đ3). Tổng mới nhỏ hơn lời khai đặt cọc ⇒ 409 như lúc lưu nháp.
      const ops = meta.status === "draft" ? idChangMoi(ops0) : ops0;
      const phiTrip = meta.status === "draft" ? await phiSauSuaChang(env.DB, id, meta.bookerPartyId, stored, { ops }, { orderId: id, mocDon: parsed.value.expectedUpdatedAt, legId: null, mocChang: null }) : null;
      if (phiTrip && "res" in phiTrip) return phiTrip.res;
      if (!(await updateTrip(env.DB, id, staff.id, planned.updates, parsed.value.expectedUpdatedAt, detail, ops, phiTrip?.cau))) {
        const now = await getMeta(env.DB, id);
        return now?.status === "cancelled" ? CANCELLED() : STALE();
      }
      baoThayDoi({ orderId: id, thayDoi: "chuyen" });
      // V1 (kiểm toán 14/11): đơn ĐÃ XÁC NHẬN dời ngày đi ⇒ cân lại vé theo ngày (lô riêng sau lô lệnh, nuốt lỗi — đổi ngày đã thắng, thiếu vé hiện ở màn đơn). Chỉ đổi giờ/ghi chú thì không gọi.
      if (meta.status === "confirmed" && planned.updates.some((u) => stored.find((x) => x.id === u.id)?.trip.departDate !== u.trip.departDate)) await canBangVeSauSuaKhach(id);
      return json({ order: dtoBenDat(staff, await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA)) } satisfies OrderResponse);
    }),

    // ---- Chặng đưa đón SAU XÁC NHẬN (ADR-0047 A1, Ruling R1): thêm / sửa trường vận hành / bỏ (= đóng dòng có lý do). Ô `order.trip.edit` { ownerId,
    // assigned } (cùng loại dữ liệu với "Sửa thông tin chuyến"), hỏi TRƯỚC khi đọc thân. Đơn nháp → 409 `use_order_form` (chặng của nháp đi trong thân
    // PUT /api/orders); đơn huỷ → 409. Khoá lạc quan: thêm theo mốc ĐƠN, sửa/đóng theo mốc CHẶNG. Mỗi lần ghi báo Bảng tin "chuyen" đúng một lần.
    route("POST", "/api/orders/:id/legs", "orders", async ({ mocSoLuongA, chanGhiDonDaXoa, env, request, params, staff, isAssigned, isSalesOwner, baoThayDoi, mocToiThieu, benDangThayMat }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [meta, assigned, laBanHang] = await Promise.all([getMeta(env.DB, id), isAssigned(id), isSalesOwner(id)]);
      if (!meta) return NOT_FOUND();
      { const chan = await chanGhiNhap(meta, staff, benDangThayMat, NOT_FOUND); if (chan) return chan; } // ADR-0135 Đ2 (người khác 404) + ADR-0213 Đ3.4 (đã thôi thay mặt tổ chức 403)
      { const khoa = await khoaKhiCho(env.DB, id, meta.status); if (khoa) return khoa; } // ADR-0136 Đ3: đang chờ xác nhận ⇒ phải Rút lại trước
      const giao = duocGiaoTheoO("order.trip.edit", { laNguoiPhuTrach: assigned, laBanHangPhuTrach: laBanHang }); // ADR-0142: danh sách trắng (tính ra biến trước — bài bang-su-kien-van-chuyen quét thân `can(` tới dấu `}` đầu)
      if (!can(staff, "order.trip.edit", { ownerId: meta.staffId, assigned: giao })) return FORBIDDEN();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (meta.deliveredAt) return DA_GIAO(meta);
      if (meta.status === "draft") return USE_ORDER_FORM();
      if (meta.status === "cancelled") return CANCELLED();
      const body = await readJson(request);
      const plan = await planAddLeg(env.DB, id, body, vnToday(new Date()));
      if (!plan.ok) return legFailure(plan); // invalid_input → 400; transfer_disabled → 409 (ADR-0118 Đ3)
      // ADR-0049 I14: chặng MỚI dưới mốc → cần `datGap` (dấu ghi cùng dòng); ADR-0107: chặng mới trên mốc kèm `datGap` → 409 `short_notice_not_needed`.
      const moc = await mocToiThieu();
      if (!moc) return MOC_CHUA_CO();
      const nowMs = Date.now();
      const x = xetDatGapSua(staff, body, duoiMocKhiSua(null, plan.value.leg, nowMs, moc.phut), moc, nowMs);
      if (!x.ok) return x.res;
      if (!(await addLeg(env.DB, id, staff.id, { ...plan.value, detail: kemDatGap(plan.value.detail, x.value.lyDo), datGap: x.value.dauCho(plan.value.leg) }))) {
        const now = await getMeta(env.DB, id);
        return now?.status === "cancelled" ? CANCELLED() : STALE();
      }
      baoThayDoi({ orderId: id, thayDoi: "chuyen" });
      return json({ order: dtoBenDat(staff, await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA)) } satisfies OrderResponse, 201, { location: trangDon(id) });
    }),

    route("PUT", "/api/orders/:id/legs/:legId", "orders", async ({ mocSoLuongA, chanGhiDonDaXoa, env, request, params, staff, isAssigned, isSalesOwner, baoThayDoi, mocToiThieu, dongBoChuyen, benDangThayMat }) => {
      const id = params.id!;
      const legId = params.legId!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [meta, assigned, laBanHang] = await Promise.all([getMeta(env.DB, id), isAssigned(id), isSalesOwner(id)]);
      if (!meta) return NOT_FOUND();
      { const chan = await chanGhiNhap(meta, staff, benDangThayMat, NOT_FOUND); if (chan) return chan; } // ADR-0135 Đ2 (người khác 404) + ADR-0213 Đ3.4 (đã thôi thay mặt tổ chức 403)
      { const khoa = await khoaKhiCho(env.DB, id, meta.status); if (khoa) return khoa; } // ADR-0136 Đ3: đang chờ xác nhận ⇒ phải Rút lại trước
      const giao = duocGiaoTheoO("order.trip.edit", { laNguoiPhuTrach: assigned, laBanHangPhuTrach: laBanHang }); // ADR-0142: danh sách trắng (tính ra biến trước — bài bang-su-kien-van-chuyen quét thân `can(` tới dấu `}` đầu)
      if (!can(staff, "order.trip.edit", { ownerId: meta.staffId, assigned: giao })) return FORBIDDEN();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (meta.deliveredAt) return DA_GIAO(meta);
      // ADR-0214 Đ2 (ruling P4): sửa chặng không nhận mức; Đối tác gửi kèm ⇒ 400 (đọc bản sao thân — hai nhánh dưới tự đọc thân của mình).
      if (holdsPartner(staff) && coPhiDonTrongThan(await readJson(request.clone()))) return TRANSFER_FEE_NOT_ALLOWED();
      // NHÁNH NHÁP (ADR-0054 D10.3 "đường mới cho đơn nháp"; kế hoạch ô mới Task 3.5) — `lenhNhap` (dưới đây); đơn đã xác nhận đi đường cũ. Cả hai về MỘT chỗ
      // ghi + một lời gọi Bảng tin.
      const lenh = meta.status === "draft" ? await lenhSoNguoiVeNhap(env.DB, id, legId, request) : await lenhSuaChang(env.DB, id, legId, request, staff, meta.status, mocToiThieu);
      if ("res" in lenh) return lenh.res;
      if (lenh.sua === null) return json({ order: dtoBenDat(staff, await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA)) } satisfies OrderResponse); // không đổi gì
      // Phí đưa đón (Đợt C, Task 3): NHÁNH NHÁP (chỉ đổi số người chiều về) — tính lại phí và tạm tính trong CÙNG lô; các câu dòng phí đứng TRƯỚC câu khoá lạc quan của
      // chặng (gác bằng đúng điều kiện của câu đó), nên câu «thắng» dời xuống sau chúng; câu tính lại tiền đứng cuối, gác wonGuard. Đơn đã xác nhận: không đụng dòng phí (ADR-0147 Đ3).
      const sua = lenh.sua;
      const phiChang = sua.kind === "paxNhap"
        ? await phiSauSuaChang(env.DB, id, meta.bookerPartyId, await getStoredServices(env.DB, id), { paxOverride: { legId, giaTri: sua.paxOverride } }, { orderId: id, mocDon: null, legId, mocChang: sua.expected })
        : null;
      if (phiChang && "res" in phiChang) return phiChang.res;
      const truocPhi = phiChang?.cau.truoc ?? [];
      // ADR-0104 Đ2 (điểm gọi 4): lô sửa chặng (câu đơn đứng đầu) + khúc chuyến của máy — chỉ theo SỐ NGƯỜI của chặng; đơn nháp không có suất (lc09).
      const soan = soanSuaChang(env.DB, id, staff.id, meta.updatedAt, sua);
      const tienPhi = phiChang ? [cauTienNhapSauPhi(env.DB, id, soan.auditId, phiChang.cau.tien)] : [];
      const dong = await dongBoChuyen({ orderId: id, auditIdDon: soan.auditId, bayGioMs: Date.now(), cauDon: [...truocPhi, ...soan.cau, ...tienPhi], ...sauSuaChang(meta.status, legId, lenh.soNguoi) });
      const r = await chayLoNoiChuyen(env.DB, dong, truocPhi.length === 0 ? thangCauDau : (kq) => thangCauDau(kq.slice(truocPhi.length)));
      if (r.kq === "loi") return r.res;
      if (r.kq === "thua") return legRaced(env.DB, id, legId);
      baoThayDoi({ orderId: id, thayDoi: "chuyen" });
      return json({ order: dtoBenDat(staff, await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA)), dongBoChuyen: r.dongBoChuyen } satisfies OrderResponse);
    }),

    route("POST", "/api/orders/:id/legs/:legId/close", "orders", async ({ mocSoLuongA, chanGhiDonDaXoa, env, request, params, staff, isAssigned, isSalesOwner, baoThayDoi, dongBoChuyen, benDangThayMat }) => {
      const id = params.id!;
      const legId = params.legId!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [meta, assigned, laBanHang] = await Promise.all([getMeta(env.DB, id), isAssigned(id), isSalesOwner(id)]);
      if (!meta) return NOT_FOUND();
      { const chan = await chanGhiNhap(meta, staff, benDangThayMat, NOT_FOUND); if (chan) return chan; } // ADR-0135 Đ2 (người khác 404) + ADR-0213 Đ3.4 (đã thôi thay mặt tổ chức 403)
      { const khoa = await khoaKhiCho(env.DB, id, meta.status); if (khoa) return khoa; } // ADR-0136 Đ3: đang chờ xác nhận ⇒ phải Rút lại trước
      const giao = duocGiaoTheoO("order.trip.edit", { laNguoiPhuTrach: assigned, laBanHangPhuTrach: laBanHang }); // ADR-0142: danh sách trắng (tính ra biến trước — bài bang-su-kien-van-chuyen quét thân `can(` tới dấu `}` đầu)
      if (!can(staff, "order.trip.edit", { ownerId: meta.staffId, assigned: giao })) return FORBIDDEN();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (meta.deliveredAt) return DA_GIAO(meta);
      if (meta.status === "draft") return USE_ORDER_FORM();
      if (meta.status === "cancelled") return CANCELLED();
      if (!UUID_RE.test(legId)) return LEG_NOT_FOUND();
      const plan = await planCloseLeg(env.DB, id, legId, await readJson(request));
      if (!plan.ok) return legFailure(plan);
      // ADR-0104 Đ2 (điểm gọi 3): lô bỏ chặng (câu đơn đứng đầu) + khúc chuyến của máy (đóng suất của chặng — REMOVED).
      const soan = soanSuaChang(env.DB, id, staff.id, meta.updatedAt, { kind: "close", ...plan.value });
      const dong = await dongBoChuyen({ orderId: id, auditIdDon: soan.auditId, bayGioMs: Date.now(), cauDon: soan.cau, sau: { trangThai: meta.status, changDong: [legId] } });
      const r = await chayLoNoiChuyen(env.DB, dong, thangCauDau);
      if (r.kq === "loi") return r.res;
      if (r.kq === "thua") return legRaced(env.DB, id, legId);
      baoThayDoi({ orderId: id, thayDoi: "chuyen" });
      return json({ order: dtoBenDat(staff, await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA)), dongBoChuyen: r.dongBoChuyen } satisfies OrderResponse);
    }),

    // ---- THAY chặng (C14 — đánh giá ERP 2026-10-07): "Đổi sang chặng khác" / "Nhập nhầm" = đóng chặng cũ (`reasonCode` REPLACED | WRONG_ENTRY, vắng = REPLACED)
    // + thêm chặng mới cùng dịch vụ, cùng chiều, trong
    // MỘT lô và MỘT khoá lạc quan (mốc ĐƠN) — không còn cảnh bỏ được mà thêm bị chặn (đơn đã xác nhận còn 0 chặng). Ô, thứ tự từ chối như route thêm chặng.
    // Mốc 6 giờ (ADR-0049 D2, I14) xét như lệnh SỬA chặng — min(giờ chặng cũ, giờ chặng mới) — vì thay chặng thực chất là sửa chặng đó (người điều phối quyết
    // 2026-10-08), TRƯỚC khi ghi: dưới mốc → 409 `short_notice_required` (kèm `datGap` thì qua — dấu ghi lên chặng mới nếu giờ MỚI dưới mốc, ADR-0107) và chặng cũ KHÔNG
    // bị đóng. Lệnh BỎ chặng đứng riêng vẫn không có luật mốc. Phản hồi 200 `{ order }` như route sửa / bỏ chặng: lệnh đổi chặng của một đơn có sẵn, trả lại
    // chính đơn đó (không có tài nguyên mới để trỏ `Location`).
    route("POST", "/api/orders/:id/legs/:legId/replace", "orders", async ({ mocSoLuongA, chanGhiDonDaXoa, env, request, params, staff, isAssigned, isSalesOwner, baoThayDoi, mocToiThieu, dongBoChuyen, benDangThayMat }) => {
      const id = params.id!;
      const legId = params.legId!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [meta, assigned, laBanHang] = await Promise.all([getMeta(env.DB, id), isAssigned(id), isSalesOwner(id)]);
      if (!meta) return NOT_FOUND();
      { const chan = await chanGhiNhap(meta, staff, benDangThayMat, NOT_FOUND); if (chan) return chan; } // ADR-0135 Đ2 (người khác 404) + ADR-0213 Đ3.4 (đã thôi thay mặt tổ chức 403)
      { const khoa = await khoaKhiCho(env.DB, id, meta.status); if (khoa) return khoa; } // ADR-0136 Đ3: đang chờ xác nhận ⇒ phải Rút lại trước
      const giao = duocGiaoTheoO("order.trip.edit", { laNguoiPhuTrach: assigned, laBanHangPhuTrach: laBanHang }); // ADR-0142: danh sách trắng (tính ra biến trước — bài bang-su-kien-van-chuyen quét thân `can(` tới dấu `}` đầu)
      if (!can(staff, "order.trip.edit", { ownerId: meta.staffId, assigned: giao })) return FORBIDDEN();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (meta.deliveredAt) return DA_GIAO(meta);
      if (meta.status === "draft") return USE_ORDER_FORM();
      if (meta.status === "cancelled") return CANCELLED();
      if (!UUID_RE.test(legId)) return LEG_NOT_FOUND();
      const body = await readJson(request);
      const plan = await planReplaceLeg(env.DB, id, legId, body, vnToday(new Date()));
      if (!plan.ok) return legFailure(plan);
      const moc = await mocToiThieu();
      if (!moc) return MOC_CHUA_CO();
      const nowMs = Date.now();
      const x = xetDatGapSua(staff, body, duoiMocKhiSua(plan.value.cu, plan.value.leg, nowMs, moc.phut), moc, nowMs);
      if (!x.ok) return x.res;
      // ADR-0104 Đ2 (điểm gọi 8): lô thay chặng (câu đơn đứng đầu; mã nhật ký = dòng `order_leg_closed`) + khúc chuyến của máy (đóng suất của chặng CŨ).
      const soan = soanThayChang(env.DB, id, staff.id, { ...plan.value, detailThem: kemDatGap(plan.value.detailThem, x.value.lyDo), datGap: x.value.dauCho(plan.value.leg) });
      const dong = await dongBoChuyen({ orderId: id, auditIdDon: soan.auditId, bayGioMs: Date.now(), cauDon: soan.cau, sau: { trangThai: meta.status, changDong: [legId] } });
      const r = await chayLoNoiChuyen(env.DB, dong, thangCauDau);
      if (r.kq === "loi") return r.res;
      if (r.kq === "thua") return legRaced(env.DB, id, legId);
      baoThayDoi({ orderId: id, thayDoi: "chuyen" });
      return json({ order: dtoBenDat(staff, await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA)), dongBoChuyen: r.dongBoChuyen } satisfies OrderResponse);
    }),

    // ---- ĐẶT GẤP (ADR-0049 D2, D3; kế hoạch Task A10, TC-22, TC-25, TC-28; ADR-0107): Bán hàng / Quản trị / Toàn quyền đóng dấu "đặt gấp" lên MỘT chặng còn
    // mở của đơn nháp hoặc đã xác nhận → chặng đó được xác nhận / xếp dưới mốc tối thiểu. Ô hỏi ĐẦU thân (403 trước 400). ADR-0107 ý (ii): chỉ chặng có giờ
    // HIỆN TẠI dưới mốc (chưa chốt giờ hay còn xa → 409 `short_notice_not_needed`, kể cả Quản trị) — qua `xetDatGapSua` như bốn lệnh kia; câu ghi kèm đúng giờ đã
    // xét. Số phút = mốc HIỆN HÀNH (chụp tại mốc — 5.6); mốc chưa có → 503. Ghi chú che dãy số, lưu trên chặng, KHÔNG vào nhật ký (I18). Nhật ký: mã đơn +
    // chiều + nhãn lý do.
    route("POST", "/api/orders/:id/legs/:legId/short-notice", "orders", async ({ mocSoLuongA, chanGhiDonDaXoa, env, request, params, staff, baoThayDoi, mocToiThieu }) => {
      if (!can(staff, "order.leg.short_notice")) return CANNOT_SHORT_NOTICE();
      const id = params.id!;
      const legId = params.legId!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const raw = await readJson(request);
      const than = docDatGap(raw); // MỘT bộ đọc với nhánh `datGap` của lệnh sửa chặng
      if (!than.ok) return error(400, "invalid_input", than.message);
      const [meta, moc] = await Promise.all([getMeta(env.DB, id), mocToiThieu()]);
      if (!meta) return NOT_FOUND();
      // ADR-0135 Đ2: đơn nháp chỉ người lập ghi được — người khác 404. NGOẠI LỆ CÓ TÊN (ADR-0136 Đ1; plan Task 2.3): nháp đang có yêu cầu xác nhận MỞ thì người giữ ô Đặt gấp (đã hỏi ở đầu route) đặt gấp được.
      const nhapDangCho = !ghiDuocNhap(meta, staff) && (await yeuCauMoCuaDon(env.DB, id)) !== null;
      if (!ghiDuocNhap(meta, staff) && !nhapDangCho) return NOT_FOUND();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (meta.deliveredAt) return DA_GIAO(meta);
      if (meta.status === "cancelled") return CANCELLED();
      if (!UUID_RE.test(legId)) return LEG_NOT_FOUND();
      const [leg, ref] = await Promise.all([legById(env.DB, legId, id), getOrderRef(env.DB, id)]);
      if (!leg) return LEG_NOT_FOUND();
      if (leg.closed_at) return LEG_CLOSED();
      if (!moc) return MOC_CHUA_CO();
      const gio = { pickupDate: leg.pickup_date, pickupTime: leg.pickup_time };
      const nowMs = Date.now();
      const x = xetDatGapSua(staff, { datGap: raw }, duoiMocKhiSua(null, gio, nowMs, moc.phut), moc, nowMs);
      if (!x.ok) return x.res;
      const dau = x.value.dauCho(gio);
      if (!dau) return KHONG_CAN_DAT_GAP(); // không xảy ra: cùng giờ, cùng mốc, cùng lúc với cổng ở trên
      const detail = `${ref?.orderCode ?? ""} · ${CHIEU_LABEL[leg.direction]}${ghiDatGapNhatKy(LY_DO_DAT_GAP[than.value.lyDo])}`;
      const results = await env.DB.batch([
        legShortNotice(env.DB, legId, id, dau, gio),
        auditStatement(env.DB, { orderId: id, staffId: staff.id, action: "order_leg_short_notice", at: dau.at, detail }, "changes() > 0"),
      ]);
      if ((results[0]!.meta.changes ?? 0) === 0) return legRaced(env.DB, id, legId);
      baoThayDoi({ orderId: id, thayDoi: "chuyen" });
      const xemLai = await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA);
      return json({ order: dtoBenDat(staff, nhapDangCho ? catChoXetDuyet(xemLai, { cheGhiChu: await nguoiLapGiuDoiTac(env.DB, xemLai.staffId) }) : xemLai) } satisfies OrderResponse); // người xét duyệt không phải người lập: bỏ SĐT / email / tên khách (Đ6)
    }),

    // ---- Danh sách hành khách (ADR-0047 A2). ĐỌC: khuôn chi tiết đơn — `order.view` theo phạm vi đơn (chỉ-FIELD không phụ trách → 404 như đơn không tồn
    // tại), rồi `contact.view` (nay gồm họ tên + năm sinh). Chỉ dòng hiện hành; cờ "nhiều hơn số khách" (R9). Không tên/năm sinh trong nhật ký/Bảng tin.
    route("GET", "/api/orders/:id/passengers", "orders", async ({ env, params, staff, isAssigned, laQuanLyCuaBen, tuCachCuaToi }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [meta, assigned] = await Promise.all([getMeta(env.DB, id), isAssigned(id)]);
      if (!meta) return NOT_FOUND();
      const { quanLyBenDat, dangCho } = await coQuanLyBenDat(env.DB, staff, { id, status: meta.status, staffId: meta.staffId, bookerPartyId: meta.bookerPartyId }, laQuanLyCuaBen); // ADR-0213 Đ5
      const scopeXem = { ownerId: meta.staffId, assigned, quanLyBenDat, laBenDat: laBenDatCuaDon(staff, meta) }; // ADR-0271 Đ1
      const choXem = tuChoiXem(staff, meta, can(staff, "order.view", scopeXem), FORBIDDEN, { dangCho, xetDuyetDuoc: false, quanLyBenDat });
      if (choXem) return choXem.status === 403 && (await donThanhVienCungToChuc(env.DB, staff, id, tuCachCuaToi)) ? NOT_FOUND() : choXem; // Q3 (chủ 17/11)
      if (!can(staff, "contact.view", scopeXem)) return FORBIDDEN_VIEW();
      { const xoa = await xetDonDaXoa(env.DB, staff, id); if ("chan" in xoa) return xoa.chan; } // ADR-0238 Đ1: đơn ở Thùng rác — sau mọi cổng xem (Toàn quyền vẫn mở được)
      return json((await passengerList(env.DB, id)) satisfies PassengerListResponse);
    }),

    // GHI (đơn ĐÃ XÁC NHẬN — Ruling R1; đơn nháp đi trong thân PUT /api/orders): ô `order.passenger.write` { ownerId, assigned } TRƯỚC khi đọc thân; khoá
    // lạc quan theo `orders.updated_at`; chỉ-thêm (R8); nhật ký ĐÚNG khuôn "thêm N, sửa N, huỷ N khách"; Bảng tin "sua" đúng một lần.
    route("POST", "/api/orders/:id/passengers", "orders", async ({ chanGhiDonDaXoa, env, request, params, staff, isAssigned, isSalesOwner, baoThayDoi, dongBoChuyen, benDangThayMat }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [meta, assigned, laBanHang] = await Promise.all([getMeta(env.DB, id), isAssigned(id), isSalesOwner(id)]);
      if (!meta) return NOT_FOUND();
      { const chan = await chanGhiNhap(meta, staff, benDangThayMat, NOT_FOUND); if (chan) return chan; } // ADR-0135 Đ2 (người khác 404) + ADR-0213 Đ3.4 (đã thôi thay mặt tổ chức 403)
      { const khoa = await khoaKhiCho(env.DB, id, meta.status); if (khoa) return khoa; } // ADR-0136 Đ3: đang chờ xác nhận ⇒ phải Rút lại trước
      const giao = duocGiaoTheoO("order.passenger.write", { laNguoiPhuTrach: assigned, laBanHangPhuTrach: laBanHang }); // ADR-0142: danh sách trắng (tính ra biến trước — bài bang-su-kien-van-chuyen quét thân `can(` tới dấu `}` đầu)
      if (!can(staff, "order.passenger.write", { ownerId: meta.staffId, assigned: giao })) return CANNOT_WRITE_PASSENGERS();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (meta.deliveredAt) return DA_GIAO(meta);
      if (meta.status === "draft") return USE_ORDER_FORM();
      if (meta.status === "cancelled") return CANCELLED();
      const plan = await planPassengerChange(env.DB, id, await readJson(request), vnToday(new Date()));
      if (!plan.ok) return error(400, "invalid_input", plan.message);
      if (plan.value.none) return json((await passengerList(env.DB, id)) satisfies PassengerListResponse); // không đổi gì
      // ADR-0104 Đ2 (điểm gọi 5): lô sửa khách (câu đơn đứng đầu) + khúc chuyến của máy — khoá người của đơn SAU lệnh; số người không đổi ở route này.
      const soan = soanDoiKhach(env.DB, id, staff.id, plan.value);
      const dong = await dongBoChuyen({ orderId: id, auditIdDon: soan.auditId, bayGioMs: Date.now(), cauDon: soan.cau, sau: { trangThai: meta.status, nguoi: plan.value.nguoiSau } });
      const r = await chayLoNoiChuyen(env.DB, dong, thangCauDau);
      if (r.kq === "loi") return r.res;
      if (r.kq === "thua") {
        const now = await getMeta(env.DB, id);
        return now?.status === "cancelled" ? CANCELLED() : STALE();
      }
      baoThayDoi({ orderId: id, thayDoi: "sua" });
      return json({ ...(await passengerList(env.DB, id)), dongBoChuyen: r.dongBoChuyen } satisfies PassengerListResponse);
    }),

    // ---- VĂN PHÒNG SỬA SỐ KHÁCH sau xác nhận (ADR-0063 D1, chủ duyệt 2026-10-08). Ô `order.money.edit` hỏi KHÔNG truyền `assigned`: Bán hàng chỉ đơn MÌNH lập
    // (own), Kế toán / Quản trị / Toàn quyền mọi đơn (any); HDV giữ route hẹp `handler-money-edit` (dispatch). Thứ tự: 404 → 403 → 409 Đã giao (trước khi đọc
    // thân; trigger 0044 là lưới cuối) → 409 nháp / huỷ → 400 thân (lý do MÃ ĐÓNG ADR-0023 điều 4, không chữ tự gõ, không số tiền) → 409 stale. KHÔNG chặn theo
    // ngày đi; KHÔNG chặn giảm giá vượt tạm tính (chỉ cảnh báo — ADR-0109; phải thu kẹp 0 ở effectiveMoney). Tiền: `planMoneyEdit` (một luật với đường HDV) — không bao giờ tin số từ trình duyệt. Đây không phải đường
    // thêm / sửa dịch vụ nhập tay (chỉ số khách của dịch vụ danh mục đã có — ADR-0061 điều 5 không áp, câu duyệt của chủ).
    route("POST", "/api/orders/:id/money-edit", "office", async ({ chanGhiDonDaXoa, env, request, params, staff, baoThayDoi, dongBoChuyen, canBangVeSauSuaKhach, kiemTraSau, cauGacPhienBanTraSau, traSauCuaDon, veDaMoCuaDon, soVeDaDungTheoDichVu, cauChanDuoiSoDaDung, benDangThayMat, cauPhiDonTrenSo }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const meta = await getMeta(env.DB, id);
      if (!meta) return NOT_FOUND();
      { const chan = await chanGhiNhap(meta, staff, benDangThayMat, NOT_FOUND); if (chan) return chan; } // ADR-0135 Đ2 (người khác 404) + ADR-0213 Đ3.4 (đã thôi thay mặt tổ chức 403)
      if (!can(staff, "order.money.edit", { ownerId: meta.staffId })) return MONEY_EDIT_FORBIDDEN();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (meta.deliveredAt) return DA_GIAO(meta);
      if (meta.status === "draft") return MONEY_EDIT_DRAFT();
      if (meta.status === "cancelled") return CANCELLED();
      { const chan = await chanDoiTacSuaSoKhach(staff, id, veDaMoCuaDon); if (chan) return chan; } // ADR-0171 Đ1: người giữ quyền Đối tác (kể cả lai) không tự sửa số khách đơn đã mở vé (không đọc được ⇒ chặn)
      const than = docThanSuaSoKhach(await readJson(request));
      if (!than.ok) return error(400, "invalid_input", than.message);
      // Lý do đi vào luật chung dưới dạng NHÃN cố định do máy chủ chọn (planMoneyEdit nhận `reason` chữ — cùng bộ đọc với đường HDV).
      const soan = await soanSuaSoKhach(env.DB, id, staff.id, { reason: than.nhan, services: than.services }, "order_money_adjusted", { kiemTraSau, cauGacPhienBanTraSau, traSauCuaDon, nguoiGuiLaDoiTac: laDoiTacTraSau(staff) }, soVeDaDungTheoDichVu, cauChanDuoiSoDaDung);
      if (!soan.ok && soan.code === "tra_sau") return soan.res; // ADR-0168 Đ2 mục 5
      if (!soan.ok) return soan.code === "thieu_nguoi_lon" ? error(409, "thieu_nguoi_lon", soan.message) : error(400, "invalid_input", soan.message); // ADR-0114 D3: 409, cùng mã với đường hướng dẫn viên
      if (!soan.ghi) {
        const order = (await loadOrderView(env.DB, id, xemDuDatGap(staff)))!;
        return json({ order: dtoBenDat(staff, order), daGhi: false, canhBaoTongAm: canhBaoGiamGiaVuot(order), canhBaoKhuyenMai: await nhacKhuyenMaiCuaDon(env.DB, order) } satisfies MoneyEditResponse);
      }
      // ADR-0251 Q2.1: dòng phần chênh phí đưa đón (đơn dấu 1) — dựng TRƯỚC lô; billing từ chối ⇒ không ghi gì.
      const phiSo = await phiSoChoLenh(cauPhiDonTrenSo, soan.phiSo.vao, soan.phiSo.luatMoi);
      if ("loi" in phiSo) return phiSo.loi;
      // ADR-0104 Đ2 (điểm gọi 6): máy đồng bộ chuyến nối khúc chuyến SAU câu đơn — MỘT lô; số người từng chặng sau lệnh + phần vừa tăng (Q-2 = a).
      const dong = await dongBoChuyen({
        orderId: id, auditIdDon: soan.auditId, bayGioMs: Date.now(), cauDon: soan.cau,
        ...sauSuaSoKhach(meta.status, await openLegsByOrders(env.DB, [id]), soan.truoc, soan.sau),
      });
      let kq: D1Result[] | null;
      try {
        kq = await chayLoSuaSoKhach(env.DB, dong.lo, phiSo.cau, soan.auditId);
      } catch (e) {
        const loi = dong.dichLoi(e) ?? dichLoiDuoiSoVeDaDung(e) ?? dichLoiTraSau(e);
        if (loi) return loi;
        throw e;
      }
      if (!kq) return STALE();
      const { dto } = dong.sauKhiGhi(kq);
      if (meta.status === "confirmed") await canBangVeSauSuaKhach(id); // ADR-0153: trả bớt vé chưa lộ / cấp thêm theo số khách mới (lô riêng, nuốt lỗi)
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      const order = (await loadOrderView(env.DB, id, xemDuDatGap(staff)))!;
      return json({ order: dtoBenDat(staff, order), daGhi: true, canhBaoTongAm: canhBaoGiamGiaVuot(order), canhBaoKhuyenMai: await nhacKhuyenMaiCuaDon(env.DB, order), dongBoChuyen: dto } satisfies MoneyEditResponse);
    }),

    // Đổi khách (hồ sơ người đặt + tên/SĐT trên đơn) — đơn nháp HOẶC đã xác nhận: coi như thông tin vận hành, cùng quyền với sửa chuyến (ADR-0011 điều 2).
    // ADR-0173 Đ1 mục 3 — nút «Ân hạn» (chủ chọn tên 2026-11-06): Quản trị, Toàn quyền lùi hạn trả của MỘT đơn Trả sau đã xác nhận còn nợ. Thân { hanMoi (mốc ISO), lyDo }.
    // Thiếu lý do 400; rút ngắn / bằng hạn cũ 409; hết ân hạn mới = hạn mới + số giờ ân hạn CỦA ĐƠN. Lô: câu lùi hạn đứng đầu (gác hạn cũ) → nhật ký (`changes() > 0`, ghi mốc cũ,
    // mốc mới, lý do; người nới = dòng nhật ký) → gác phiên bản bên đặt (khoản thu chen giữa ⇒ 409). Câu ghi nằm ở `orders` vì cột thuộc `orders`; nợ đọc qua hàm tiêm của `billing`.
    route("POST", "/api/tra-sau/don/:id/an-han", "office", async ({ chanGhiDonDaXoa, env, request, params, staff, traSauCuaDon, cauGacPhienBanTraSau }) => {
      if (!can(staff, "credit.due.extend") || holdsPartner(staff)) return error(403, "forbidden", "Chỉ Quản trị, Quản trị hệ thống mới lùi được hạn trả của đơn trả sau.");
      const id = params.id!;
      const d = UUID_RE.test(id) ? await mocTraSauCuaDon(env.DB, id) : null;
      if (!d) return NOT_FOUND();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      // ADR-0181 Đ1: NGOẠI LỆ CÓ TÊN duy nhất của NT-F7 — đơn đã tới bước «Đối tác đã trả đủ» mà còn nợ (đối tác chưa nộp, ADR-0177) vẫn «Ân hạn» được. KHÔNG chặn sớm theo
      // `delivered_at` ở route này; chỉ ba cột hạn trả đổi, lớp CSDL (trigger `orders_delivered_lock`, migration 0146) cho đúng trường hợp đó. Bài: sau-da-giao.test.ts (NGOAI_LE).
      // ADR-0278 Đ2 mục 7: đơn Trả sau đã xác nhận còn trống hạn (duyệt lúc chờ vé) ⇒ câu riêng; hạn chưa có thì không có gì để lùi.
      if (d.payment_term === "CREDIT" && d.status === "confirmed" && d.credit_due_at === null) return error(409, "chua_co_han_tra", CAU_LUI_HAN_CHO_VE);
      if (d.payment_term !== "CREDIT" || d.status !== "confirmed" || d.credit_due_at === null || d.credit_grace_until === null) {
        return error(409, "khong_phai_don_tra_sau", "Chỉ lùi được hạn trả của đơn trả sau đã xác nhận.");
      }
      const t = await traSauCuaDon(id);
      if (!t || t.version === undefined) return error(503, "tra_sau_chua_dung_duoc", "Chưa đọc được số nợ của đơn nên chưa lùi được hạn trả — thử lại sau ít phút.");
      if (t.no <= 0) return error(409, "da_het_no", "Đơn này đã hết nợ nên không cần lùi hạn trả.");
      const b = ((await readJson(request)) ?? {}) as Record<string, unknown>;
      const at = new Date().toISOString();
      const kq = kiemNoiHan({ hanCu: d.credit_due_at, hetAnHanCu: d.credit_grace_until, hanMoi: b.hanMoi, lyDo: b.lyDo, bayGio: at });
      if (!kq.ok) return error(kq.status, kq.ma, kq.cau);
      const lyDo = String(b.lyDo).trim();
      let results: D1Result[];
      try {
        results = await env.DB.batch([
          noiHanTraSauStatement(env.DB, { orderId: id, hanMoi: kq.hanMoi, hetAnHanMoi: kq.hetAnHanMoi, ngayMoi: ngayCuaMoc(kq.hanMoi), at, hanCu: d.credit_due_at }),
          auditStatement(env.DB, {
            staffId: staff.id, action: "credit_due_extended", at, targetType: "order", targetId: id, orderId: id,
            detail: `hạn trả ${d.credit_due_at} → ${kq.hanMoi} · hết ân hạn ${d.credit_grace_until} → ${kq.hetAnHanMoi} · lý do: ${lyDo}`,
          }, "changes() > 0"),
          ...(d.booker_party_id ? cauGacPhienBanTraSau(d.booker_party_id, t.version, at) : []),
        ]);
      } catch (e) {
        const thua = dichLoiTraSau(e);
        if (thua) return thua;
        throw e;
      }
      if ((results[0]!.meta.changes ?? 0) === 0) return error(409, "han_vua_doi", "Hạn trả vừa được người khác đổi. Mở lại đơn rồi thử lại.");
      return json({ ok: true, hanTra: kq.hanMoi, hetAnHan: kq.hetAnHanMoi, trangThai: trangThaiHan({ hanTra: kq.hanMoi, hetAnHan: kq.hetAnHanMoi, bayGio: at, no: t.no }) });
    }),
    route("PUT", "/api/orders/:id/booker", "orders", async ({ mocSoLuongA, chanGhiDonDaXoa, chanGhiHoSoDaXoa, daThuCuaDon, env, request, params, staff, isAssigned, isSalesOwner, baoThayDoi, traSauCuaDon, kiemTraSau, cauGacPhienBanTraSau, benDangThayMat, cauPhiDonTrenSo }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [meta, assigned, laBanHang] = await Promise.all([getMeta(env.DB, id), isAssigned(id), isSalesOwner(id)]);
      if (!meta) return NOT_FOUND();
      { const chan = await chanGhiNhap(meta, staff, benDangThayMat, NOT_FOUND); if (chan) return chan; } // ADR-0135 Đ2 (người khác 404) + ADR-0213 Đ3.4 (đã thôi thay mặt tổ chức 403)
      { const khoa = await khoaKhiCho(env.DB, id, meta.status); if (khoa) return khoa; } // ADR-0136 Đ3: đang chờ xác nhận ⇒ phải Rút lại trước
      const giao = duocGiaoTheoO("order.trip.edit", { laNguoiPhuTrach: assigned, laBanHangPhuTrach: laBanHang }); // ADR-0142: danh sách trắng (tính ra biến trước — bài bang-su-kien-van-chuyen quét thân `can(` tới dấu `}` đầu)
      if (!can(staff, "order.trip.edit", { ownerId: meta.staffId, assigned: giao })) return FORBIDDEN();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (meta.deliveredAt) return DA_GIAO(meta);
      if (meta.status === "cancelled") return CANCELLED();
      // ADR-0213 Đ3.4 (Task 11): bên đặt của đơn lập theo tư cách đã chốt — tài khoản giữ quyền Đối tác không đổi được ở đường này (chỉ văn phòng đổi khách, PF10).
      if (meta.actingLinkKind !== null && holdsPartner(staff)) return BOOKER_LOCKED();
      const parsed = validateBookerChange(await readJson(request));
      if (!parsed.ok) return error(400, "invalid_input", parsed.message);
      const v = parsed.value;
      // ADR-0250 Đ3: «Đổi khách» không còn lối bỏ gắn — với MỌI người gọi, kể cả tài khoản lai Bán hàng + Đối tác (sửa sau kiểm độc lập bản 3). Tài khoản Đối tác thuần không có
      // `order.trip.edit` nên không tới đây; luật «lưu» của Đ3 (chỉ áp người không giữ quyền Đối tác) không áp cho route này.
      if (v.booker.kind === "none") return THIEU_DOI_TAC();
      // K1 (lời chủ 2026-10-09): tài khoản giữ quyền Đối tác (kể cả lai, qua ô `order.trip.edit`) không tự chọn đại lý / cộng tác viên khác — văn phòng lập hộ. Đường này
      // KHÔNG ép bên đặt (đổi khách là việc của người sửa đơn) và không có 409 chưa gắn hồ sơ: chỉ luật 403, đứng TRƯỚC mọi đọc / ghi khác.
      const cam = await chanBenDatDoiTac(env.DB, staff, v.booker, meta.bookerPartyId);
      if (cam) return cam;
      // ADR-0238 Phần 2 (Task 6): bên đặt mới ở Thùng rác ⇒ 410 (sau luật bên đặt theo ghế), trước resolveBooker và lô; trigger 0198 chặn câu đổi ở CSDL.
      const daXoaBen = await chanGhiHoSoDaXoa(v.booker.kind === "existing" ? v.booker.partyId : null);
      if (daXoaBen) return daXoaBen;
      const booker = await resolveBooker(env.DB, v.booker, nguoiGhiBenDat(staff), new Date(), { id: meta.bookerPartyId, name: meta.bookerName });
      if (booker.ok === false) return loiBenDat(booker);
      // ADR-0250 Đ2/Đ3: «Đổi khách» không có nhánh «nháp không bên đặt» — người không xem được hồ sơ gặp hồ sơ không gắn được thì 409 câu chung, bên đặt đang lưu giữ nguyên.
      if (booker.ok === "khong_gan") return error(409, "ben_dat_chua_gan", booker.message);
      const seCo = loaiSeMo(booker); // ADR-0250 B3-R13: luật bán, bản chụp lại, phí đọc trước lô tính như hồ sơ đã mang loại lô này mở
      // ADR-0146 Đ3 tiêu chí 3 (cửa 3 — đổi bên đặt): chỉ khi bên đặt ĐỔI THẬT, cả nháp lẫn đơn đã xác nhận; không đổi bên đặt ⇒ không xét.
      if (booker.write.partyId !== meta.bookerPartyId && booker.write.partyId) {
        const donBen = await findOrder(env.DB, id);
        if (!donBen) return NOT_FOUND();
        const chanBanBen = await congLuatBan(env.DB, { bookerPartyId: booker.write.partyId, dong: donBen.services, vaiSeCo: seCo });
        if (chanBanBen) return chanBanBen;
      }
      const snapshotChanged = v.customerName !== meta.customerName || v.customerPhone !== meta.customerPhone;
      const detail = [booker.write.note, snapshotChanged ? "sửa tên/SĐT khách trên đơn" : null].filter(Boolean).join(" | ");
      if (!detail) return json({ order: dtoBenDat(staff, await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA)) } satisfies OrderResponse); // không đổi gì
      // Sổ đại lý đợt 1 (ADR-0077 điều 8): đơn ĐÃ XÁC NHẬN có bản chụp mà bên đặt đổi thật ⇒ chụp lại mức CÙNG lô với việc đổi (bản mới trỏ bản cũ, bản cũ còn). Đơn
      // xác nhận trước đợt 1 (chưa có bản chụp) KHÔNG chụp — N15, đợt 2 chụp bù; đơn nháp chụp ở lúc xác nhận.
      const benMoi = booker.write.partyId;
      // ADR-0257 Đ5.3: đơn Trả sau hoặc «Trả lúc check-in» — NHÁP lẫn đã xác nhận — đổi sang bên đặt đang chờ hậu kiểm ⇒ 409, đứng TRƯỚC cổng Trả sau (câu nợ / hạn mức của bên mới
      // không có nghĩa khi bên mới chưa được trả sau kiểu nào). Đơn đã xác nhận trả sau còn qua `congDoiBenDatTraSau` → `kiemTraSau` (cùng dấu, `quyetTraSau`); trigger
      // `orders_cho_hau_kiem_upd` (vế bên đặt) là lưới cuối.
      if (benMoi !== meta.bookerPartyId) {
        const chonCk = (await checkinDangLuu(env.DB, id)).daChon;
        const hk = checkinTheoBenDat({ chon: meta.paymentTerm === "CREDIT" || chonCk, choHauKiem: await benDatChoHauKiem(env.DB, benMoi) });
        if (!hk.ok) return error(409, hk.ma, cauChoHauKiem(laDoiTacTraSau(staff)));
      }
      // ADR-0168 Đ2 mục 6: đơn Trả sau đã xác nhận còn nợ thì không đổi bên đặt (nợ không được chuyển sang bên khác); chỉ xét khi bên đặt đổi thật.
      // ADR-0188: hết nợ thì chỉ đổi sang bên có hạn mức trả sau còn hiệu lực, không đơn quá hạn; không sang khách lẻ. Lô gác phiên bản cả bên cũ lẫn bên mới.
      const congDoiBen = await congDoiBenDatTraSau(
        { traSauCuaDon, kiemTraSau, cauGacPhienBanTraSau },
        { id, paymentTerm: meta.paymentTerm, status: meta.status, doiThat: benMoi !== meta.bookerPartyId, benMoi },
      );
      if ("loi" in congDoiBen) return congDoiBen.loi;
      // ADR-0251 Q1.4 (hẹp theo B4-R10 — «phí không ai nợ»): đơn đã xác nhận mang dấu 1 CÓ phí đưa đón (Σ dòng phí đã lưu > 0) ⇒ bên đặt mới phải là đối tác được hưởng. Đơn dấu 1
      // không có phí đổi được như trước (ADR-0077 Đ9, ADR-0213 PF10). Đứng SAU cổng Trả sau (ADR-0188: đơn Trả sau đổi sang khách lẻ nhận câu riêng của nó). Câu đổi của lô có vế
      // gác cùng luật; billing là lớp thứ ba (phí > 0 mà bên đặt không gánh được ⇒ từ chối).
      const phiDon = meta.status === "confirmed" && meta.phiBenDatTra ? await phiCuaDon(env.DB, id) : { luu: 0, hieuLuc: 0 };
      if (phiDon.luu > 0 && benMoi !== meta.bookerPartyId && !(await benDatHuong(env.DB, benMoi))) return PHI_DON_CAN_DOI_TAC(); // ADR-0251 sửa đổi 9/12: hồ sơ chỉ mang «Khách lẻ» không gánh phí
      // ADR-0283 Đ1: đơn theo luật sổ mới chỉ đổi được sang «đối tác trả phí», có phí đưa đón hay không (sổ ghi nợ cho bên đặt). Câu đổi của lô có vế gác cùng luật.
      if (meta.soLuongA === true && benMoi !== meta.bookerPartyId && !(await benDatHuong(env.DB, benMoi))) return error(409, "don_can_doi_tac", CHU_SO_MOI.doiBenDatCanDoiTac);
      // Lời chủ 25/12/2026: hai số của khách là số của đối tác CŨ — đổi thật mà còn số nào > 0 thì người bấm phải xác nhận giữ hay sửa, máy không đoán. Đơn luật cũ, đổi tên khách: không hỏi.
      const hoiTien = meta.soLuongA === true && benMoi !== meta.bookerPartyId ? await doiHaiSoKhiDoiBen(env.DB, { id, staff, tienKhach: v.tienKhach, expected: v.expectedUpdatedAt, suaDuoc: can(staff, "order.modify", { ownerId: meta.staffId, assigned }), daThuCuaDon }) : { ghi: null };
      if ("loi" in hoiTien) return hoiTien.loi;
      // ADR-0251 Q2.1: đổi khách đơn dấu 1 ⇒ bù hết phí cho bên cũ, ghi đủ cho bên mới (cùng lô, gác bằng nhật ký `booker_changed`).
      const phiSo = await phiSoChoLenh(cauPhiDonTrenSo, { orderId: id, benDat: benMoi, phiMoi: phiDon.hieuLuc, ngay: vnToday(new Date()), lyDo: "doi_ben_dat", by: staff.id },
        meta.status === "confirmed" && meta.phiBenDatTra && benMoi !== meta.bookerPartyId);
      if ("loi" in phiSo) return phiSo.loi;
      let kemChup: ((at: string) => D1PreparedStatement[]) | undefined;
      if (meta.status === "confirmed" && benMoi !== meta.bookerPartyId && (await demBanChup(env.DB, id)) > 0) {
        const order = await findOrder(env.DB, id); // chỉ cần mã dòng dịch vụ + mã danh mục: không phụ thuộc điều chỉnh số khách / tiền
        if (!order) return NOT_FOUND();
        const cu = new Map((await banChupHienHanh(env.DB, id)).map((r) => [r.order_service_id, r.id]));
        const homNay = vnToday(new Date());
        const bang = await docBangChoChup(env.DB, { bookerPartyId: benMoi, catalogCodes: order.services.flatMap((s) => (s.catalogCode ? [s.catalogCode] : [])), ngay: homNay, vaiSeCo: seCo });
        const chup = chupDon({
          nguoiHuong: bang.nguoiHuong, ngay: homNay, muc: bang.muc, gan: bang.gan, ganRieng: bang.ganRieng, dieuKhoan: bang.dieuKhoan,
          dong: order.services.map((s) => ({ serviceId: s.id, catalogCode: s.catalogCode, groupCode: s.catalogCode ? (bang.nhom.get(s.catalogCode) ?? null) : null })),
        });
        // Task 7 (đặc tả P7): bên đặt mới làm đơn có người hưởng mà giảm giá HIỆU LỰC (số của hàm phải thu `effectiveMoney`) > tổng hoa hồng theo bản chụp mới ⇒ từ chối đổi, nêu hai số.
        // Tiền dòng HIỆN HÀNH (`loadOrderView`, đã áp dòng điều chỉnh số khách); dòng thiếu mức tính 0 (thận trọng như trần nháp).
        const hienHanh = await loadOrderView(env.DB, id, false);
        if (!hienHanh) return NOT_FOUND();
        const tien = kemTangMuaVu(hienHanh.services, await tangMuaVuTheoDichVu(env.DB, [id])).map((s) => ({ id: s.id, ...tienChoHoaHong(s) })); // ADR-0229 Đ10
        const vuotTran = cauDoiBenDatVuotHoaHong({ coNguoiHuong: coNguoiHuongDon(chup), tongHoaHong: tongHoaHongDon(chup, tien, "tinh0") ?? 0, giamGiaHieuLuc: hienHanh.giamGiaHieuLuc, coDongVuot: coDongVuotDon(chup, tien) });
        if (vuotTran) return error(409, "discount_exceeds_commission", vuotTran);
        kemChup = (at) => [
          ...cauChupChuoi(env.DB, chup.map((c) => dongGhiTuChup(c, { id: crypto.randomUUID(), orderId: id, ngay: homNay, at, by: staff.id, source: "AUTO", reason: null, supersedesId: cu.get(c.serviceId) ?? null }))),
          auditStatement(env.DB, { orderId: id, staffId: staff.id, action: "order_terms_recaptured", at, detail: moTaChup(chup) }, "changes() > 0"),
        ];
      }
      // ADR-0218 (Review Focus 4): đổi bên đặt trên NHÁP đổi cấp và chương trình theo đối tác ⇒ tính lại phí CÙNG lô (xoá–chèn dòng phí, tạm tính / tổng), đúng đường tính duy nhất. Số đổi của văn phòng giữ nguyên.
      // Tổng mới nhỏ hơn lời khai đặt cọc ⇒ 409 như lưu nháp. Đơn đã xác nhận: phí là bản chụp, không tính lại.
      let phiTruoc: D1PreparedStatement[] = [];
      let detailLo = detail;
      if (meta.status === "draft" && benMoi !== meta.bookerPartyId) {
        const stored = await getStoredServices(env.DB, id);
        if (stored.some((sv) => sv.legs.length > 0) || ((await docPhiDaLuu(env.DB, id)).tomTat.size > 0)) {
          const luu = await docPhiDaLuu(env.DB, id);
          const phi = await tinhPhiNhap(env.DB, dichVuDangLuuChoPhi(stored), { bookerPartyId: benMoi, doiTay: luu.doiTay, ngay: vnToday(new Date()), vaiSeCo: seCo, diemDen: (await diemDenCuaDon(env.DB, id)) ?? (await diemDenMacDinh(env.DB)) });
          const dongDichVu = stored.flatMap((sv) => sv.lines);
          const dichVu = dongDichVu.reduce((t, l) => t + thanhTienDong(l), 0);
          // ADR-0251 Q1.3: luật của nháp theo bên đặt MỚI (đổi khách có thể đổi luật: sang / khỏi đối tác được hưởng).
          const phiKhach = phiTrongPhaiThuTheoCo(await benDatHuong(env.DB, benMoi), phi.tong);
          const tien = { subtotal: dichVu + phiKhach, total: effectiveMoney(dichVu, await getGiamGia(env.DB, id), phiKhach).total };
          if (vuotTong(await loiKhaiDangLuu(env.DB, id), tien.total)) return error(409, "declared_deposit_exceeds_total", cauVuotTong(await soKhaiCuaDoiTac(env.DB, id)));
          const g = { orderId: id, mocDon: v.expectedUpdatedAt, legId: null, mocChang: null };
          phiTruoc = [...cauPhiNhap(env.DB, id, phi, g, new Set(), dongDichVu.length).truoc, cauTienXacNhanPhi(env.DB, id, v.expectedUpdatedAt, tien)];
          const nk = phi.apDung ? moTaPhiDonNhatKy(stored.flatMap((sv) => sv.legs.flatMap((l) => {
            const moi = phi.chiTiet.get(l.id);
            return moi ? [{ chieu: l.direction, tenDichVu: sv.name, cu: luu.tomTat.get(l.id) ?? null, moi: tomTatTuKetQua(moi) }] : [];
          }))) : null;
          if (nk) detailLo = [detail, nk].filter(Boolean).join(" | ");
        }
      }
      let daDoi: boolean;
      try {
        // ADR-0098 Đ5: lô vấp cổng hồ sơ mới (người khác vừa tạo cùng số) ⇒ 409 «vừa được sửa» — bấm lại là dùng lại hồ sơ kia (không xét lại cả chuỗi cổng ở trên).
        daDoi = await changeBooker(env.DB, id, staff.id, v, booker.write, detailLo, congDoiBen.qua, phiSo.cau, kemChup, benMoi !== meta.bookerPartyId && meta.actingLinkKind !== null, phiTruoc, hoiTien.ghi);
      } catch (e) {
        if (laLoiDuaHoSo(e)) return STALE();
        const loi = e instanceof Error ? e.message : String(e);
        const traSauThua = dichLoiTraSau(e); // ADR-0168, ADR-0188: phiên bản bên đặt cũ hoặc mới vừa đổi chen giữa (khoản thu bị đảo, hạn mức đổi…)
        if (traSauThua) return traSauThua;
        // Bảng mức / điều khoản đổi giữa lúc đọc và lúc ghi (trigger terms_rule_stale / terms_term_stale): cả lô rơi, bên đặt cũ giữ nguyên — bấm lại là chụp theo bảng mới.
        if (/\bterms_(rule|term)_stale:/.test(loi)) return error(409, "bang_muc_doi", "Bảng mức vừa đổi — thử lại");
        // Bản chụp hiện hành bị bản khác thay giữa lúc đọc và lúc ghi (ghi mức tay chen vào: UNIQUE supersedes_id / terms_one_current), hoặc dòng dịch vụ không còn ⇒ cả lô rơi.
        if (/ord_service_terms\.supersedes_id|\bterms_(one_current|supersede_mismatch|service_mismatch):/.test(loi)) return STALE();
        // Đơn vừa "Đã giao" giữa lúc đọc và lúc ghi (trigger terms_order_delivered).
        if (/\bterms_order_delivered:/.test(loi)) return DA_GIAO(meta);
        throw e;
      }
      if (!daDoi) {
        const now = await getMeta(env.DB, id);
        return now?.status === "cancelled" ? CANCELLED() : STALE();
      }
      baoThayDoi({ orderId: id, thayDoi: "sua" });
      return json({ order: dtoBenDat(staff, await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA)) } satisfies OrderResponse);
    }),

    // «Sửa tiền khách đã trả» (ADR-0284 Đ4 mục 2–6): hai số của khách trên đơn ĐÃ XÁC NHẬN theo luật sổ mới. Ô quyền `order.modify` như mọi lệnh sửa đơn: Đối tác, Thực tập với đơn mình
    // lập; Bán hàng với đơn mình lập hoặc đang phụ trách; Quản trị, Quản trị hệ thống mọi đơn. Bên đặt của đơn văn phòng lập, người quản lý và thành viên tổ chức, Bán hàng phụ trách, Kế
    // toán, hướng dẫn viên: 403. Trần (`xetSuaTienKhach`) chỉ xét ô được đổi, chỉ cấm nâng. Không ghi dòng sổ nào.
    route("PUT", "/api/orders/:id/tien-khach", "orders", async ({ mocSoLuongA, chanGhiDonDaXoa, daThuCuaDon, env, request, params, staff, isAssigned, baoThayDoi, benDangThayMat }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [meta, assigned] = await Promise.all([getMeta(env.DB, id), isAssigned(id)]);
      if (!meta) return NOT_FOUND();
      { const chan = await chanGhiNhap(meta, staff, benDangThayMat, NOT_FOUND); if (chan) return chan; } // ADR-0135 Đ2: nháp của người khác 404
      { const khoa = await khoaKhiCho(env.DB, id, meta.status); if (khoa) return khoa; } // ADR-0136 Đ3: đang chờ xác nhận ⇒ phải Rút lại trước (câu «sửa ở form đơn» chỉ đúng với nháp chưa gửi)
      if (!can(staff, "order.modify", { ownerId: meta.staffId, assigned })) return error(403, "forbidden", CHU_SO_MOI.suaTienKhachKhongQuyen);
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; }
      if (meta.status === "cancelled") return CANCELLED();
      if (meta.status === "draft") return error(409, "invalid_state", CHU_SO_MOI.suaTienKhachNhap);
      if (meta.soLuongA !== true) return meta.deliveredAt ? DA_GIAO(meta) : error(409, "tien_khach_don_cu", CHU_SO_MOI.suaTienKhachKhongAp);
      const b = (await readJson(request)) as Record<string, unknown> | null;
      const [gk, gx] = [docLoiKhai(b?.declaredDeposit), docThuHo(b?.nhoThuHo)];
      if (!gk.ok) return error(400, "invalid_input", gk.message);
      if (!gx.ok) return error(400, "invalid_input", gx.message);
      if (gk.value === null && gx.value === null) return error(400, "invalid_input", CHU_SO_MOI.suaTienKhachThieu);
      const expected = b?.expectedUpdatedAt;
      if (typeof expected !== "string" || !expected) return error(400, "invalid_input", "Thiếu expectedUpdatedAt (mốc cập nhật của đơn mà trang đã đọc).");
      // Lần sửa số khách gần nhất đọc TRƯỚC đơn: ai sửa chen giữa thì câu ghi thua (409), trần không tính theo số cũ.
      const seq = (await getLatestAdjustment(env.DB, id))?.seq ?? 0;
      const order = await loadOrderView(env.DB, id, false);
      if (!order) return NOT_FOUND();
      if (order.updatedAt !== expected) return STALE();
      if (order.completedAt) return error(409, "order_completed", CHU_SO_MOI.suaTienKhachXong);
      const cu = { k: order.declaredDeposit, x: order.nhoThuHo ?? 0 };
      const moi = { k: gk.value ?? cu.k, x: gx.value ?? cu.x };
      const detail = moTaSuaTienKhach(cu, moi);
      if (detail === null) return json({ order: dtoBenDat(staff, await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA)) } satisfies OrderResponse); // không đổi gì
      const chan = await xetDoiHaiSo(env.DB, { staff, order, cu, moi, daThuCuaDon });
      if (chan) return chan;
      const at = nextStamp(expected);
      let kq: D1Result[];
      try {
        kq = await env.DB.batch([
          tienKhachUpdate(env.DB, { orderId: id, at, expectedUpdatedAt: expected, ...moi, seq }),
          auditStatement(env.DB, { orderId: id, staffId: staff.id, action: "customer_paid_changed", at, detail }, "changes() > 0"),
        ]);
      } catch (e) {
        // Đơn vừa chốt / hoàn thành / huỷ giữa lúc đọc và lúc ghi: trigger 0242 là lưới cuối.
        if (/\b(declared_deposit_locked|collect_on_behalf_locked|order_delivered):/.test(e instanceof Error ? e.message : String(e))) return STALE();
        throw e;
      }
      if ((kq[0]!.meta.changes ?? 0) === 0) return STALE();
      baoThayDoi({ orderId: id, thayDoi: "sua" });
      return json({ order: dtoBenDat(staff, await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA)) } satisfies OrderResponse);
    }),

    route("POST", "/api/orders/:id/status", "orders", async ({ mocSoLuongA, chanGhiDonDaXoa, env, request, params, staff, isAssigned, baoThayDoi, mocToiThieu, dongBoChuyen, capVeSauXacNhan, traVeKhiHuy, cauCocKhiXacNhan, cauPhiDonTrenSo, banHang, kiemTraSau, cauGacPhienBanTraSau, traSauCuaDon, veDaMoCuaDon, veHangNgoaiDaMoCuaDon, benDangThayMat, laQuanLyCuaBen, cheDoThanhVien, donDaCoTien, cauChanDonCoTien }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const body = await readJson(request);
      const to = body?.status;
      if (to !== "confirmed" && to !== "cancelled") return error(400, "invalid_input", "Trạng thái đích phải là confirmed hoặc cancelled.");
      const [meta, assigned] = await Promise.all([getMeta(env.DB, id), isAssigned(id)]);
      if (!meta) return NOT_FOUND();
      // ADR-0135 Đ2 (người khác 404) + ADR-0213 Đ3.4 (đã thôi thay mặt 403) + Đ8 (Task 16): người quản lý HUỶ được nháp thành viên theo ngoại lệ có tên (Đ5: «gửi lên hoặc huỷ»).
      const quyen = await quyenGhiNhap(meta, staff, { benDangThayMat, laQuanLyCuaBen, cheDoThanhVien }, NOT_FOUND);
      if ("chan" in quyen) return quyen.chan;
      { const khoa = await khoaKhiCho(env.DB, id, meta.status); if (khoa) return khoa; } // ADR-0136 Đ3: đang chờ xác nhận ⇒ phải Rút lại trước
      if (!can(staff, "order.modify", { ownerId: quyen.chuNhap, assigned })) return FORBIDDEN();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      // ADR-0136 Đ13.5: người LẬP đơn giữ quyền Đối tác (kể cả tài khoản lai) không xác nhận thẳng — chỉ có «Gửi đơn». Luật ở route vì `can()` lấy HỢP các ô; huỷ đơn của mình giữ như hôm nay.
      // ADR-0213 Đ8.5: người quản lý thay nháp thành viên cũng chỉ gửi lên bằng «Gửi đơn» (không xác nhận thẳng).
      if (to === "confirmed" && (phaiGuiDon(staff, meta) || quyen.thayNguoiLap)) return PHAI_GUI_DON();
      if (meta.deliveredAt) return DA_GIAO(meta);
      const from = meta.status;
      if (!canTransition(from, to)) return error(409, "invalid_transition", cauKhongDoiDuocTrangThai(from, to)); // nhãn tiếng Việt, không mã thô (Task 14, nợ (g)); mã `invalid_transition` giữ nguyên
      // Xoá nhiều đơn đợt 2 (T2, câu 1 = A): cờ `nhieuDon` chỉ siết — đòi ô `data.trash.bulk`, đơn có tiền bị từ chối; câu gác tiền nối CUỐI lô huỷ (sau mọi câu của đơn, không đổi chỉ số câu).
      const nhieu = await congHuyNhieuDon(env.DB, staff, body, id, to, { donDaCoTien, cauChanDonCoTien });
      if ("loi" in nhieu) return nhieu.loi;

      let dongBo: DongBoChuyenDto | undefined;
      if (to === "cancelled") {
        { const chan = await chanDoiTacHuy(staff, id, veDaMoCuaDon); if (chan) return chan; } // ADR-0170 Đ3: đối tác không tự huỷ đơn đã mở vé (không đọc được ⇒ chặn)
        // ADR-0089 đ8 (H-C4): lý do bắt buộc; nhóm "Công ty huỷ" chỉ khi có ô `order.cancel.classify` (Quản trị, Toàn quyền — Đ-2).
        const lyDo = docLyDoHuy(body, { coTheChonCongTy: can(staff, "order.cancel.classify") });
        if (!lyDo.ok) return error(lyDo.status, lyDo.status === 403 ? "forbidden" : "invalid_input", lyDo.message);
        // ADR-0168 Đ3 mục 3: đơn Trả sau còn nợ mà vé đã mở thì không huỷ được (đứng TRƯỚC mọi câu soạn lô huỷ).
        const congHuy = await congHuyTraSau({ traSauCuaDon, veHangNgoaiDaMoCuaDon, cauGacPhienBanTraSau }, { id, paymentTerm: meta.paymentTerm, status: from, laDoiTac: holdsPartner(staff) });
        if ("loi" in congHuy) return congHuy.loi;
        // ADR-0251 Q2.1: huỷ đơn đã xác nhận mang dấu 1 ⇒ dòng bù đưa phí trên sổ về 0 (cùng lô, gác bằng nhật ký huỷ). Nháp: không có dòng phí.
        const phiSo = await phiSoChoLenh(cauPhiDonTrenSo, { orderId: id, benDat: meta.bookerPartyId, phiMoi: 0, ngay: vnToday(new Date()), lyDo: "huy", by: staff.id }, from === "confirmed" && meta.phiBenDatTra);
        if ("loi" in phiSo) return phiSo.loi;
        // ADR-0104 Đ2 (điểm gọi 1): lô huỷ (câu đơn đứng đầu) + khúc chuyến của máy đồng bộ — MỘT db.batch. Chỉ nhánh huỷ nối máy (xác nhận không đụng chuyến).
        const huy = soanHuyDon(env.DB, id, staff.id, from, meta.updatedAt, lyDo.lyDo, congHuy.qua, phiSo.cau);
        // ADR-0142: lời mời Bán hàng đang mở (nếu có) khép «đơn huỷ» CÙNG lô, gác theo dòng nhật ký huỷ; đứng sau câu trả vé nên chỉ số câu đơn không đổi.
        const khepMoi = cauKhepLoiMoi(banHang, { orderId: id, outcome: "HUY_DON", at: nextStamp(meta.updatedAt), actorId: staff.id, auditId: huy.auditId });
        const traVe = await traVeKhiHuy(id, "DON_HUY", congHuy.qua.chanVeDaMo);
        if (traVe === null) return VE_CHUA_SOAN_DUOC(); // Task 5 việc B: thiếu câu bảo vệ thì không chạy lô
        const dong = await dongBoChuyen({ orderId: id, auditIdDon: huy.auditId, bayGioMs: Date.now(), sau: { trangThai: "cancelled" }, cauDon: [...huy.cau, ...traVe, khepMoi, ...nhieu.gac] }); // ADR-0153: trả vé cùng nguyên tử với việc huỷ
        let r: KetQuaLenhDon;
        // ADR-0170 Đ3 + kế hoạch 2026-11-05 Task 2: vé vừa mở xen giữa (người giữ quyền Đối tác, hoặc đơn Trả sau còn nợ) ⇒ câu bảo vệ trong lô làm cả lô lui; câu gác phiên bản thua ⇒ 409.
        try { r = await chayLoNoiChuyen(env.DB, dong, huy.thang); } catch (e) { const res = (nhieu.gac.length > 0 ? laChanTienHuyNhieu(e) : null) ?? dichLoiLoHuy(e, congHuy.qua, holdsPartner(staff)); if (res) return res; throw e; }
        if (r.kq === "loi") return r.res;
        if (r.kq === "thua") return RACED();
        dongBo = r.dongBoChuyen;
      } else {
        const order = await findOrder(env.DB, id);
        if (!order) return NOT_FOUND();
        // Task 3.2b: các cổng (R2 giá, người lớn, nhóm tắt đưa đón — ADR-0118 Đ3 (b), chọn đón, mốc, R3 trần) gom ở `kiemCongXacNhan` (xac-nhan-chung.ts).
        // MỘT mốc (`ctx.mocToiThieu`, TC-26) cho cổng, câu ghi và việc đọc lại lý do; chưa có → 503 (cổng trả).
        const moc = await mocToiThieu();
        const nowMs = Date.now();
        // ADR-0136 Đ3: đơn thuộc diện cần xác nhận (cờ dịch vụ / nhóm, hoặc chặng dưới mốc chưa đặt gấp) không xác nhận thẳng được — phải Gửi xác nhận. Đứng SAU `can()`/khoá khi chờ,
        // TRƯỚC mọi cổng của lô xác nhận. (Cổng 409 `partner_submit_required` đã đặt ngay sau `can()` ở trên.) Mốc chưa có thì chỉ xét cờ; `kiemCongXacNhan` sẽ trả 503 sau.
        // ADR-0146 Đ3 + Q-1 (a) của chủ: luật bán đứng TRƯỚC «cần xác nhận» — đơn vừa cần xác nhận vừa bị chặn nhận `sales_blocked`, không bị đẩy sang Gửi xác nhận vô ích.
        // (`kiemCongXacNhan` gọi lại ở dòng đầu — cửa Gửi đơn / Còn vé dùng chung; lần gọi thứ hai chỉ là đọc.)
        const chanBanXn = await congLuatBan(env.DB, { bookerPartyId: order.bookerPartyId, dong: order.services });
        if (chanBanXn) return chanBanXn;
        { const ngung = await congNgungBanNgay(env.DB, order.services); if (ngung) return ngung; } // ADR-0220 Đ3 (`/status` — trước «cần xác nhận», như luật bán)
        if ((await tinhCanXacNhan(env.DB, order, moc, nowMs)).can) return CAN_YEU_CAU();
        // ADR-0185 Đ1: người bấm là người lập (nháp chỉ người lập ghi được); người lập giữ quyền Đối tác đã bị Đ13.5 chặn ở trên — cổng vai trò ở đây là lưới.
        // Đợt C, Task 4: thiếu phí đưa đón ⇒ 409 `transfer_fee_missing`, đơn ở lại nháp (trang ghép §3).
        const cong = await kiemCongXacNhan(env.DB, { actor: staff, order, kiemMoc: true, mocToiThieu: moc, nguoiLapDoiTac: nguoiLapLaNguoiBam(staff), traSau: { kiemTraSau, cauGacPhienBanTraSau }, cheDoThieuPhi: "TU_CHOI" });
        if ("loi" in cong) return cong.loi;
        // ADR-0159: đường thứ ba chỉ còn cho tài khoản đã thôi giữ quyền Đối tác khi đơn còn nháp — lời khai vẫn thành khoản thu của người lập. Đợt C: so với tổng ĐÃ GỒM phí.
        // ADR-0283 Đ1: mốc bắt đầu luật sổ mới, đọc MỘT lần cho cả lệnh; không đọc được ⇒ 503, không xác nhận.
        const mocSo = await mocSoLuongAChoLenh(mocSoLuongA);
        if ("loi" in mocSo) return mocSo.loi;
        const dauSo = dauSoDuKienCuaLenh(mocSo.moc, cong.phiDon.dauSeGhi, cong.today); // ADR-0283 Đ2: một dấu cho số khai và câu xác nhận
        const cocXn = await cocChoXacNhan(cauCocKhiXacNhan, { order: { ...order, total: cong.phiDon.totalMoi }, nguoiBamId: staff.id, chup: cong.chup, today: cong.today, dauSo });
        if ("loi" in cocXn) return cocXn.loi;
        const gio = await docKhungGio(banHang); // ADR-0142: khung giờ hành chính MỘT lần; thiếu ⇒ 503 trước khi ghi
        if ("loi" in gio) return gio.loi;
        // ADR-0193 câu (ii): lượt chưa giờ mà ngày đón đã vào hạn chốt ⇒ 409 TRƯỚC khi dựng lô (`kiemCongXacNhan` đã bảo đảm có mốc). Cửa này không đổi ngày / giờ: xét lượt đang lưu.
        // ADR-0227: công tắc đọc MỘT lần; cùng giá trị vào hàm thuần, vế ?8 của câu xác nhận và chẩn đoán lô thua.
        const chanGio = await docChanChuaGioSatNgay(env.DB, new Date(nowMs).toISOString());
        const chuaGio = chanChuaGioSatNgay(changDangLuu(order.services), nowMs, moc!.phut, chanGio);
        if (chuaGio) return chuaGio;
        // ADR-0251 Q2.1: dòng phí bên đặt nợ Công ty — đúng phí sẽ chốt trong lô (`cong.phiDon.phiGhiSo`), chỉ khi lô sẽ ghi dấu 1.
        const phiSo = await phiSoChoLenh(cauPhiDonTrenSo, { orderId: id, benDat: order.bookerPartyId, phiMoi: cong.phiDon.phiGhiSo, ngay: cong.today, lyDo: "xac_nhan", by: staff.id }, cong.phiDon.dauSeGhi === 1);
        if ("loi" in phiSo) return phiSo.loi;
        let thang = false;
        try {
          // ADR-0049 D2 (I15, I25): điều kiện mốc nằm TRONG câu xác nhận — ngưỡng chuỗi giờ VN tính bằng `nguongMocVn` (MỘT luật với `kiemMocDat`).
          // ADR-0142: điểm ghi nhận «đơn không cần kiểm» — Bán hàng được mời mở lời mời, hoặc người lập tự mời mình thì thành Bán hàng phụ trách ngay; nối CUỐI lô, gác bằng id nhật ký `confirmed`.
          const xn = soanXacNhan(env.DB, id, staff.id, cong.today, meta.updatedAt, nguongMocVn(nowMs, moc!.phut), cong.detail, kemChupXacNhan(env.DB, { orderId: id, staffId: staff.id, today: cong.today, chup: cong.chup }), cocXn.coc, cong.traSau, cong.phiDon.cauLenh, phiSo.cau, mocSo.moc, dauSo, { chanChuaGio: chanGio });
          const gn = await soanGhiNhan({ db: env.DB, banHang, orderId: id, nguoiLap: { id: staff.id, partyId: staff.partyId }, at: xn.at, auditId: xn.auditId, canKiem: false, khung: gio.khung });
          thang = daXacNhan(await env.DB.batch([...xn.cau, ...gn.cau]), xn.chiSoXacNhan);
        } catch (e) {
          if (laVaChamOBanHang(e)) return error(409, "stale", "Đơn vừa có người phụ trách, hãy tải lại.");
          // Đợt C, Task 4: câu chốt phí ném khi câu xác nhận thua (cả lô lui) ⇒ coi như lô thua, đọc lại lý do như hôm nay.
          if (!laThuaChotPhiDon(e)) {
            const res = dichLoiXacNhan(e, order.declaredDepositCuaDoiTac);
            if (res) return res;
            throw e;
          }
        }
        if (!thang) return chanDoanXacNhan(env.DB, { id, today: cong.today, mocToiThieu: moc!, nowMs, chanChuaGio: chanGio });
        await capVeSauXacNhan(id); // ADR-0153: lô cấp vé RIÊNG sau lô xác nhận; lỗi nuốt, xác nhận đã thắng
      }
      baoThayDoi({ orderId: id, thayDoi: to === "cancelled" ? "huy" : "xac_nhan" });
      return json({ order: dtoBenDat(staff, await kemMocNhap((await loadOrderView(env.DB, id, xemDuDatGap(staff)))!, mocSoLuongA)), ...(dongBo ? { dongBoChuyen: dongBo } : {}) } satisfies OrderResponse);
    }),

    // PHÂN LOẠI lý do huỷ "chưa kết luận" (ADR-0089 đ8, X-2; NT-L5, NT-L6): ô `order.cancel.classify` (Quản trị, Toàn quyền — Đ-2), không phạm vi đơn.
    // Chỉ từ "chưa kết luận" sang nhóm khác, lý do bắt buộc. MỘT lô: dòng phân loại (chỉ chèn khi dòng hiện hành đã đọc còn hiện hành) → nhật ký
    // `changes() > 0`. Thua (người khác vừa phân loại) ⇒ 409, không dòng nào. Trigger `ord_cancel_reason_reclassify` là lưới cuối.
    route("POST", "/api/orders/:id/cancel-reason", "orders", async ({ chanGhiDonDaXoa, env, request, params, staff, baoThayDoi, benDangThayMat }) => {
      if (!can(staff, "order.cancel.classify")) return error(403, "forbidden", "Chỉ Quản trị hoặc Quản trị hệ thống mới phân loại được lý do huỷ.");
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const meta = await getMeta(env.DB, id);
      if (!meta) return NOT_FOUND();
      { const chan = await chanGhiNhap(meta, staff, benDangThayMat, NOT_FOUND); if (chan) return chan; } // ADR-0135 Đ2 (người khác 404) + ADR-0213 Đ3.4 (đã thôi thay mặt tổ chức 403)
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      if (meta.status !== "cancelled") return error(409, "invalid_state", "Đơn chưa huỷ — không có lý do huỷ để phân loại.");
      const doc = docPhanLoai(await readJson(request));
      if (!doc.ok) return error(400, "invalid_input", doc.message);
      const hien = await lyDoHienHanh(env.DB, id);
      if (!hien || hien.group_code !== "CHUA_KET_LUAN") return error(409, "invalid_state", "Lý do huỷ của đơn này đã được phân loại.");
      const at = new Date().toISOString();
      const kq = await env.DB.batch([
        phanLoaiStatement(env.DB, { orderId: id, hienHanhId: hien.id, nhom: doc.nhom, ghiChu: doc.ghiChu, at, staffId: staff.id }),
        auditStatement(env.DB, { orderId: id, staffId: staff.id, action: "order_cancel_reason_classified", at, detail: `${nhanNhomHuy(doc.nhom)}: ${doc.ghiChu}` }, "changes() > 0"),
      ]);
      if ((kq[0]!.meta.changes ?? 0) === 0) return error(409, "stale", "Lý do huỷ vừa được người khác phân loại — tải lại.");
      baoThayDoi({ orderId: id, thayDoi: "huy" });
      return json({ ok: true }, 201, { location: trangDon(id) });
    }),

    // ---- Phần thương mại của đơn (sổ đại lý đợt 1 — ADR-0077 điều 10–11; đặc tả §6). ĐỌC: khuôn chi tiết đơn — `order.view` theo phạm vi đơn (chỉ-FIELD không phụ trách → 404), rồi
    // `order.terms.view`. Tài khoản giữ quyền Đối tác (`holdsPartner`, KỂ CẢ tài khoản lai — "có quyền Đối tác là áp") nhận DTO HẸP: chỉ số tiền hoa hồng của mình (C9 = A), không tỷ lệ.
    // VÒNG SỬA 1 (Ruling 18): tài khoản giữ quyền Đối tác CHỈ mở được đơn của chính mình, và chỉ khi mọi dòng không có người hưởng khác ngoài hồ sơ của mình — còn lại 404 cho cả đơn
    // (tài khoản lai Bán hàng / Kế toán + Đối tác từng thấy số tiền hoa hồng của đại lý khác). ADR-0243 Đ2: người quản lý có hiệu lực của tổ chức hưởng hoa hồng thấy phần của đơn CHÍNH MÌNH lập thay tổ chức
    // (`quanLyCuaBen`); thành viên và đơn do người khác lập vẫn 404. Luật nằm ở MỘT hàm thuần `cheDoThuongMai`; route gọi hai lần: lần đầu (chưa biết người hưởng) chặn
    // TRƯỚC khi đọc đơn, lần hai với người hưởng thật của các dòng. Chỉ kết quả đúng "doiTac" / "vanPhong" mới ra DTO (mặc định từ chối).
    route("GET", "/api/orders/:id/thuong-mai", "orders", async ({ env, params, staff, isAssigned, laQuanLyCuaBen }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [meta, assigned] = await Promise.all([getMeta(env.DB, id), isAssigned(id)]);
      if (!meta) return NOT_FOUND();
      const scope = { ownerId: meta.staffId, assigned };
      const coXemDon = can(staff, "order.view", scope);
      // ADR-0135 Đ1: nháp của người khác → 404 trước mọi luật thương mại (đơn đã xác nhận / huỷ đi tiếp như cũ: coQuyenXem = true chỉ để hỏi riêng luật nháp).
      if (ketQuaXemDon({ coQuyenXem: true, status: meta.status, laNguoiLap: meta.staffId === staff.id, dangCho: false, xetDuyetDuoc: false, chiXemDonDuocGiao: false }) !== "ok") return NOT_FOUND();
      const dauVao = {
        laDoiTac: holdsPartner(staff), laDonCuaMinh: meta.staffId === staff.id, coXemDon, coXemThuongMai: can(staff, "order.terms.view", scope),
        chiXemDonDuocGiao: seesOnlyAssignedOrders(staff), partyId: staff.partyId,
      };
      const truoc = cheDoThuongMai({ ...dauVao, nguoiHuong: [], quanLyCuaBen: [] });
      if (truoc === "404") return NOT_FOUND();
      if (truoc === "403") return coXemDon ? FORBIDDEN_VIEW() : FORBIDDEN();
      if (chiThaySoCanThu(meta, dauVao.chiXemDonDuocGiao)) return NOT_FOUND(); // ADR-0295 C2: hướng dẫn viên không nhận giá đại lý, hoa hồng của đơn theo luật sổ mới
      const phan = await phanThuongMaiCuaDon(env.DB, id);
      if (!phan) return NOT_FOUND();
      const nguoiHuong = phan.chup.map((c) => c.beneficiaryPartyId);
      const che = cheDoThuongMai({ ...dauVao, nguoiHuong, quanLyCuaBen: await quanLyCuaCacBen(staff, nguoiHuong, laQuanLyCuaBen) });
      if (che !== "doiTac" && che !== "vanPhong") return NOT_FOUND();
      { const xoa = await xetDonDaXoa(env.DB, staff, id); if ("chan" in xoa) return xoa.chan; } // ADR-0238 Đ1: đơn ở Thùng rác — sau mọi cổng xem (Toàn quyền vẫn mở được)
      const ra = dungThuongMai({ laDoiTac: che === "doiTac", xemNguoiBan: can(staff, "supply.terms.view"), ...phan });
      // ADR-0250 Đ6, phán quyết B3-R18: người bị che bên đặt nhận tên người hưởng RỖNG (giao diện hiện «Đã có đối tác»); số tiền giữ nguyên.
      if ("vanPhong" in ra && ra.vanPhong.nguoiHuong && cheBenDat(staff)) ra.vanPhong.nguoiHuong = { ten: "" };
      return json(ra satisfies ThuongMaiResponse);
    }),

    // GHI MỨC TAY (cổng `office`, ô `order.terms.override`; không bao giờ cho tài khoản giữ quyền Đối tác — kể cả lai, vì phản hồi là DTO văn phòng có tỷ lệ): chỉ đơn ĐÃ XÁC NHẬN, chưa "Đã giao", dòng
    // dịch vụ đã có bản chụp hiện hành. Một lô: câu chèn bản MANUAL (trỏ `supersedes_id` bản hiện hành; lính gác trạng thái ngay trong câu) → đổi `orders.updated_at` → nhật ký `order_terms_manual` (`changes() > 0`). Hai người ghi
    // cùng lúc: `supersedes_id UNIQUE` chặn người sau ⇒ 409 (cả lô rơi — không dòng thừa, không nhật ký).
    route("POST", "/api/orders/:id/thuong-mai/:serviceId", "office", async ({ chanGhiDonDaXoa, chanGhiHoSoDaXoa, env, request, params, staff, baoThayDoi, benDangThayMat }) => {
      if (!can(staff, "order.terms.override") || holdsPartner(staff)) return FORBIDDEN_TERMS();
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const than = kiemThanGhiTay(await readJson(request));
      if (!than.ok) return error(400, "invalid_input", than.message);
      const meta = await getMeta(env.DB, id);
      if (!meta) return NOT_FOUND();
      { const chan = await chanGhiNhap(meta, staff, benDangThayMat, NOT_FOUND); if (chan) return chan; } // ADR-0135 Đ2 (người khác 404) + ADR-0213 Đ3.4 (đã thôi thay mặt tổ chức 403)
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      // ADR-0238 Phần 2 (Task 6): bên bán ghi tay là hồ sơ ở Thùng rác ⇒ 410 (ghế ghi tay là văn phòng — xem được Danh bạ), trước trạng thái và lô; trigger 0198 chặn chèn bản chụp.
      const daXoaBan = await chanGhiHoSoDaXoa(than.value.nguoiBan?.partyId);
      if (daXoaBan) return daXoaBan;
      if (meta.status !== "confirmed") return error(409, "not_confirmed", "Chỉ sửa hoa hồng, nhà cung cấp cho đơn đã xác nhận.");
      if (meta.deliveredAt) return DA_GIAO(meta);
      const hienHanh = await banChupHienHanh(env.DB, id);
      if (hienHanh.length === 0) return error(409, "chua_chup", "Đơn xác nhận trước khi có bảng mức, chưa chụp mức — Kế toán bấm «Lấy hoa hồng theo bảng mức» trước, rồi bấm «Sửa hoa hồng, nhà cung cấp» ở dịch vụ còn thiếu.");
      const dong = hienHanh.find((r) => r.order_service_id === params.serviceId);
      if (!dong) return error(404, "not_found", "Không tìm thấy dịch vụ này trong đơn.");
      const truoc = banChupTuDb(dong);
      const cty = await ownerCompany(env.DB);
      const ktra = kiemGhiTayVoiBanChup(truoc, than.value, cty?.partyId ?? null);
      if (!ktra.ok) return error(ktra.status, ktra.status === 409 ? "khong_nguoi_huong" : "invalid_input", ktra.message);
      const nb = than.value.nguoiBan;
      if (nb && nb.partyId !== cty?.partyId && !(await laNhaCungCap(env.DB, nb.partyId))) return error(400, "invalid_input", "Chỉ chọn được Tour Đảo hoặc hồ sơ mang vai trò Nhà cung cấp.");
      const sau = apGhiTay(truoc, than.value, cty?.partyId ?? null);
      const [view, ten] = await Promise.all([loadOrderView(env.DB, id, false), tenHoSo(env.DB, [truoc, sau].flatMap((c) => (c.cungUng.status === "SET" ? [c.cungUng.sellerPartyId] : [])))]);
      const dichVu = view?.services.find((s) => s.id === params.serviceId);
      // Luật X3 (đặc tả Phần A điểm 2): dòng nhóm Thuê xe không ghi nhà cung cấp mua lại. Trigger `prc_supply_term_x3` chỉ phủ bảng điều khoản, không phủ bản chụp của đơn ⇒ kiểm ở đây, cùng nguồn
      // (dấu «nhóm thuê xe» qua view v_ctl_vehicle_rental_service — ADR-0253 Đ2.7) và cùng câu với route điều khoản. Chỉ khi THÂN ghi người bán là nhà cung cấp (đổi riêng mức hoa hồng của dòng Thuê xe vẫn được).
      if (than.value.nguoiBan && sau.cungUng.status === "SET" && sau.cungUng.supplierPartyId !== null && dichVu?.catalogCode && (await laDichVuThueXe(env.DB, dichVu.catalogCode))) {
        return error(409, "prc_transfer_no_supplier", CAU_X3_THUE_XE);
      }
      const at = new Date().toISOString();
      const tenDv = dichVu?.name ?? "";
      const moi = dongGhiTuChup(sau, { id: crypto.randomUUID(), orderId: id, ngay: vnToday(new Date()), at, by: staff.id, source: "MANUAL", reason: than.value.lyDo, supersedesId: dong.id });
      let kq: D1Result[];
      try {
        // Câu thứ hai đổi `orders.updated_at` (chỉ khi bản MANUAL đã chèn): lô «Đã giao» đang chạy dở với `updated_at` cũ thua ⇒ 409 (chủ duyệt 19/10, I-2). `kq[0]` vẫn là câu chèn.
        kq = await env.DB.batch([
          ...cauGhiTayKemPax(env.DB, moi), cauDoiMocSauGhiTay(env.DB, id, at),
          auditStatement(env.DB, { orderId: id, staffId: staff.id, action: "order_terms_manual", at, detail: moTaGhiTay(truoc, sau, tenDv, ten) }, "changes() > 0"),
        ]);
      } catch (e) {
        const loi = e instanceof Error ? e.message : String(e);
        // Người khác ghi tay (hoặc chụp lại) cùng dòng giữa lúc đọc và lúc ghi: bản hiện hành đã có người thay ⇒ UNIQUE supersedes_id / trigger terms_one_current.
        if (/UNIQUE constraint failed: ord_service_terms\.supersedes_id|\bterms_one_current:/.test(loi)) return error(409, "stale", "Mức của dòng này vừa được người khác ghi — tải lại.");
        if (/\bterms_order_delivered:/.test(loi)) return DA_GIAO(meta);
        throw e;
      }
      if ((kq[0]!.meta.changes ?? 0) === 0) return error(409, "stale", "Đơn vừa đổi trạng thái — tải lại.");
      const phan = await phanThuongMaiCuaDon(env.DB, id);
      // Đơn vừa bị huỷ sau lô (người khác huỷ giữa lúc ghi và lúc dựng phản hồi): bản ghi tay đã vào sổ nhưng không còn phần thương mại để trả ⇒ 409, không 500. Lệnh huỷ đã tự báo thay đổi của nó.
      if (!phan) return STALE();
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json(dungThuongMai({ laDoiTac: false, xemNguoiBan: can(staff, "supply.terms.view"), ...phan }) satisfies ThuongMaiResponse);
    }),
  ],
};
export type { PhanThuongMai } from "./thuong-mai";
/**
 * HD-02-DT: người lập đơn HIỆN LÀ Đối tác thuần (giữ quyền Đối tác và không giữ quyền nào ngoài nhóm bên ngoài) — cùng luật `apCongTacAnKhach` của công tắc ẩn khách. Chỉ để CHỌN MẪU IN biên
 * nhận (mã quyền là điều kiện DỮ LIỆU, không phải điều kiện cho phép); đọc hiện trạng, không chụp lúc lập. Không tự kiểm quyền: chỉ gọi trong thân route SAU `can(` (src/orders-cong-bo.test.ts).
 */
export { nguoiLapDoiTacThuan } from "./gia-dai-ly";
// ADR-0182 Đ1: giá đại lý của nhiều đơn đã xác nhận (phần «Tổng công nợ» của «Công nợ đại lý» ở billing). Không tự kiểm quyền; chỉ trả số tiền.
/**
 * ADR-0226 (Việc 6): bỏ `total` (Tổng bán lẻ) của đơn ĐẠI LÝ khỏi danh sách tóm tắt khi người xem là Kế toán thuần (`keToanThuan`). Người khác: trả nguyên, không truy vấn thêm.
 * Chỉ gọi trong thân route SAU `can(` (danh sách, Trang chủ).
 */
async function boTongDonDaiLy<T extends { id: string; total?: number }>(db: D1Database, staff: PermissionHolder, ds: readonly T[]): Promise<(Omit<T, "total"> & { total?: number })[]> {
  if (!keToanThuan(staff) || ds.length === 0) return [...ds];
  const daiLy = await donDaiLyTrongTap(db, ds.map((o) => o.id));
  return ds.map((o) => {
    if (!daiLy.has(o.id)) return o;
    const { total: _bo, ...con } = o;
    return con;
  });
}
export { laDonLuatSoMoi, haiSoKhachNhieuDon, type HaiSoCuaDon } from "./chang-hanh-khach-repo"; // ADR-0284 Đ6: receipt ghép số cần thu; lát L6: gốc lắp ráp tiêm cho chuyển cọc và gộp hồ sơ
export { donDaiLyTrongTap, giaDaiLyNhieuDon, type DongGiaDaiLy, type DongPhiGiaDaiLy, type GiaDaiLyDon } from "./gia-dai-ly";
// ADR-0068 Đ1 bước 5: CHỈ gốc lắp ráp gọi (ctx.gopHoSo của route gộp hồ sơ) — bài siết ở src/architecture.test.ts.
export { cauDoiNguoiDat, donChuaXacNhanCua, donCuaNguoiDat } from "./nguoi-dat-gop-repo";
// ADR-0142: `dispatch` hỏi đơn có yêu cầu xác nhận đang mở không, và lúc ghi nhận của đơn (đơn cũ). Chỉ trả kết luận / mốc, không dữ liệu khách.
export { docHienODatCoc, donDangChoXacNhan, ghiNhanCuaDon, hienRiengPhiDonBienNhan } from "./xac-nhan-repo";
// ADR-0148 Đ1: «dòng mức / gắn này đã được chụp chưa» — CHỈ gốc lắp ráp gọi, tiêm vào `ctx.hoiDaChup` cho route của pricing (pricing không phụ thuộc orders).
export { ngayChupGanNhat } from "./thuong-mai-repo";
/** ADR-0220 Đ5: chỉ con số, chỉ gốc lắp ráp gọi (tiêm cho `catalog`). */
export { demDonXacNhanTheoMaVaNgay } from "./chang-hanh-khach-repo";
/** Bản vá L1 (24/12/2026): hồ sơ của người lập ở các đơn lập THAY MẶT tổ chức — billing đọc để không tin tiền người đó cầm như tiền nhân viên Tour Đảo (`phiaDoiTacNhieuDon`). Chỉ khoá, không tự kiểm quyền. */
export { nguoiLapThayMat } from "./chang-hanh-khach-repo";
// ADR-0291: phần của orders trong «Xoá hẳn» từng loại; gốc lắp ráp ghép (`lapRapXoaHanLoai`).
export { xoaHanLoai as xoaHanLoaiOrders } from "./xoa-han-loai-repo";
