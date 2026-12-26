// Gốc lắp ráp: danh sách module + nối auth vào router + Cron. Thêm module mới = thêm một dòng vào `modules`.
// Đây cũng là nơi TIÊM hàm nối chéo module (ADR-0007 điều 4(b)): `orders` cần biết "người dùng có phải người phụ trách đơn", cần câu "mở người phụ trách do
// người lập CHỌN cho đơn mới" (ADR-0030 S20-4 — đơn mới không bao giờ tự gắn người lập), cần biết "trong các đơn này đơn nào đang có người" và "đơn nào tôi
// đang phụ trách" (ADR-0030 S20-13) nhưng KHÔNG được import `dispatch` (dispatch → orders là chiều được phép, chiều ngược lại sẽ thành vòng) và không đọc view
// `v_dsp_*` của nó. Router chỉ chuyển chúng vào `ctx`.
// `parties` cần biết hồ sơ gắn tài khoản nào (ADR-0013) nhưng KHÔNG được import `staff` — tiêm `partyAccount`.
// GỘP HỒ SƠ (ADR-0068): parties nhận "việc đang mở", đơn theo người đặt, câu đổi người đặt, số dòng nợ, SĐT đăng nhập qua ctx.gopHoSo — không cạnh phụ thuộc mới.
// BẢNG TIN (ADR-0022): module `bangtin` là lá, không đọc cơ sở dữ liệu (KHONG_DB) — gốc lắp ráp đọc mã đơn/người lập (`orders`) + người phụ trách
// (`dispatch`), tính nhãn người nhận (`nhanSuKien`) rồi đưa cho `phatDon`. Đây cũng là NƠI DUY NHẤT nạp lớp Durable Object `BangTin` (`tram.ts`) —
// wrangler cần lớp đó được export từ tệp chính.
// WEB PUSH (ADR-0036): cũng ở `baoThayDoi` gốc lắp ráp gõ cửa màn hình khoá (`dayGoCua` của `thongbao`) độc lập với phát Bảng tin; `thongbao` giao lô
// cho trạm qua hàm tiêm `giaoLoDay` (không cạnh thongbao → bangtin); `dongBangTin` còn tắt máy nhận của tài khoản vừa đổi (mọi máy / trừ máy mới / chỉ máy của phiên bị gỡ).
// TIN CHUYẾN (ADR-0052 D6): route van-chuyen gọi `ctx.baoThayDoiChuyen` sau lô thành công; gốc lắp ráp đọc hành động theo requestId (van-chuyen), phát Bảng tin
// chuyến (nhóm `dieu-xe` + tài xế có dòng lái lúc sự kiện) và gõ cửa tin chuyến (`dayGoCua` với `{ chuyen }`); hộp thông báo đọc dữ kiện qua `ctx.chuyenChoTin`.

import { baoLoiDinhGio } from "./bao-loi-dinh-gio.ts";
// ADR-0288 («Xoá hẳn» đơn): phần của từng module, ghép ở `lapRapXoaHan` bên dưới.
import { goTepXoaHanAnhBanGiao, xoaHanAnhBanGiao } from "./modules/anh-ban-giao";
import { verifyPinThrottled } from "./modules/auth";
import { donDinhTien, goTepXoaHanBienLai, tomTatTienXoaHan, xoaHanSoTien } from "./modules/billing";
import { xoaHanPhanCong } from "./modules/dispatch";
import { xoaHanPhieuHoTro } from "./modules/feedback";
import { xoaHanVanChuyen } from "./modules/van-chuyen";
import { xoaHanVe } from "./modules/ve-dien-tu";
import { error } from "./shared/http";
// ADR-0291 («Xoá hẳn» từng loại): ghép ở `lapRapXoaHanLoai` bên dưới.
import { xoaHanLoaiBilling } from "./modules/billing";
import { xoaHanLoaiCatalog } from "./modules/catalog";
import { xoaHanLoaiDangKy } from "./modules/dang-ky";
import { xoaHanLoaiDispatch } from "./modules/dispatch";
import { xoaHanLoaiLocations } from "./modules/locations";
import { xoaHanLoaiOrders } from "./modules/orders";
import { goTepHoSoTheoKhoa, xoaHanLoaiParties } from "./modules/parties";
import { xoaHanLoaiPricing } from "./modules/pricing";
import { xoaHanLoaiStaff } from "./modules/staff";
import { xoaHanLoaiVanChuyen } from "./modules/van-chuyen";
import { xoaHanLoaiVeDienTu } from "./modules/ve-dien-tu";
import { goTepXoaHanLoai } from "./modules/audit";
import type { PhanMotLoai, PhanLoaiXoaHan } from "./shared/xoa-han-loai-sql";
import { xoaHanLoaiAuth } from "./modules/auth";
import { xoaHanLoaiFeedback } from "./modules/feedback";
import { xoaHanLoaiThongBao } from "./modules/thongbao";
import { xoaHanLoaiTroLy } from "./modules/tro-ly";
import { CAU_XOA_HAN_LOAI, XOA_HAN_NGUOI_CO_TAI_KHOAN, type LoaiXoaHan } from "./shared/xoa-han-loai";
import type { XoaHanCtx, XoaHanLoaiCtx } from "./shared/router";
import { CAU_XOA_HAN } from "./shared/xoa-han";
import type { PhanXoaHan } from "./shared/xoa-han-sql";
import { fetchBanDungThu, lamMoiNeuDenMoc } from "./ban-dung-thu.ts";
import { laBanDungThu } from "./shared/ban-dung-thu.ts";
// Soát tiền hằng ngày (Đợt 2 sau kiểm toán): gốc lắp ráp tiêm CHÍNH danh sách kiểm của script soát vào module audit (module không nhập scripts/).
import { CHECKS, demViPham } from "../scripts/audit-checks.mjs";
import { accountsModule, dungLoKhoiPhucTaiKhoanChoGoc, dungLoXoaTaiKhoanChoGoc } from "./modules/accounts";
import { auditModule, auditStatement, auditToChucStatement, soatTienHangNgay } from "./modules/audit";
import { anDanhPhienCuaTaiKhoanStatement, authModule, checkAuthConfig, clearAttempts, currentStaff, reserveAttempts } from "./modules/auth";
import { bangtinModule, dongCua, phatChuyen, phatDon, xepHangDay } from "./modules/bangtin";
import { billingModule, mocSoLuongAHienHanh, kiemDuyetTraSau, chinhSachDuyetHienHanh, cauChanXoaDonCoTien, cauGacDauTraSauTheoDichVu, demDauTraSauTheoDichVu, tienCuaTapDeXoa, donDaCoDongTien, nhacHanTraSauAnToan, cauDatCocKhiXacNhan, cauPhiDonTrenSo, cauGacPhienBan, chanKhaiCocLai, daThuCuaDon, kiemTraSau, tienDonVe, nhapKeToanCuaDon, soDongNoCuaNguoi, noCuaBenDat, maDonTraSauDaXacNhan, traSauCuaDon, kenhThuHienTai, coHanMucTraSauMo, cauDongHanMucKhiHetVai, doiTacTuGhiDuoc } from "./modules/billing";
import { receiptModule, soCanThuKhach } from "./modules/receipt";
import { catalogModule, maDichVuDaXoa, cauGacDacDiemCatalog, cauGacDiemDenCatalog, cauGacNhomCatalog, dacDiemTrongThungRac, demVuongDacDiemCatalog, demVuongDiemDenCatalog, demVuongNhomCatalog, maDacDiemDaXoa, maNhomDaXoa, nhomTrongThungRac, cauGacDichVuCatalog, danhMucChoTraSauDichVu, demVuongDichVuCatalog, dichVuTrongThungRac } from "./modules/catalog";
import { companyModule } from "./modules/company";
import { cauAnDanhBanKhai, cauAnDanhBanKhaiToChuc, cauGacLoaiDoiTacDangKy, cauGacPhieuDangKyCuaTap, demPhieuDangKyCuaTap, demVuongLoaiDoiTacDangKy, cauChotDuyet, cauDuyetPhieu, chuaKichHoat, dangKyModule, taiKhoanCuaPhieuDaXoa, hauKiemDaKetLuan, donPhieuDangKyDinhGio, phieuDangKyMoi, suKienLenhStatement, taiKhoanChuaKichHoat } from "./modules/dang-ky";
import { banHangNoi, cauGacDiaDiemDispatch, cauGacPhuTrachCuaTap, demPhuTrachCuaTap, demVuongDiaDiemDispatch, dispatchModule, handledOrderIdsOf, handlerOf, isOrderHandler, newOrderHandler, ordersWithHandler, soDonDangPhuTrachCua } from "./modules/dispatch";
import { chinhSachChoNguoi, giaoDienModule } from "./modules/giao-dien";
import { checkLanGuiConfig, lanGuiNoi } from "./modules/lan-gui";
import { cauGacDiemDenLocations, cauGacKhuVuc, demVuongDiemDenLocations, demVuongKhuVuc, diemDenTrongThungRac, khuVucTrongThungRac, maDiemDenDaXoa, maKhuVucDaXoa, diaDiemTrongThungRac, diemDenChoPhiDon, locationsModule, maDiaDiemDaXoa, vungDangBat } from "./modules/locations";
import { cauGacPhieuHoTroDangGiu, demPhieuHoTroDangGiu, feedbackModule } from "./modules/feedback";
import { canBangVeTheoSoKhach, cauChanDuoiSoDaDung, cauGacLoVeTheoDichVu, demLoVeTheoDichVu, cauChanVeDaDung, capVeChoDon, conThieuVe, dichVuThieuVe, donHangChoXoaVe, nhatKyThat, soVeDaDungTheoDichVu, soanTraVeKhiHuy, cauChanXoaVeDaCap, veDaCapChuaDongCuaDon, veDaMoCuaDon, veDienTuModule, veHangNgoaiDaMoCuaDon } from "./modules/ve-dien-tu";
import { maintenanceBlock, maintenanceModule, type MaintenanceState } from "./modules/maintenance";
import {
  LY_DO_GO_TEP_CHO, cauChuyenTepCho, cauChuyenTepChoToChuc, cauDongYTuPhieu, cauGhiGiaTriDaXacMinh, cauGhiGiaTriToChuc, cauGoTepCho, cauLienKetNguoiToChuc, cauMoHoSoDangKy, cauMoHoSoToChucDangKy, cauQuanLyToChucDangKy,
  cauQuanHeGioiThieu, cauXacMinhToChucTuPhieu, cauXacMinhTuPhieu, giayChungNhanHienHanh, hanGiuPhienNgay, soNamGiuAnh, partiesModule, tcCheDo, tcQuanLyMo, tcToChucCuaNguoi, cauGacQuanHeCuaTap, cauGacTapHoSo, demQuanHeCuaTap, tapHoSoXoa, cauBoGiuChoLoiMoi, cauDungLoiMoiPhieu, cauThanhVienTuLoiMoi,
  cauHoSoTaiKhoanRaThungRac, cauHoSoTaiKhoanVaoThungRac, hoSoTrongThungRac, cauGacToChucCuaTap, demToChucCuaTap,
  cauGacLoaiDoiTacParties, demVuongLoaiDoiTacParties, loaiDoiTacTrongThungRac, maLoaiDoiTacDaXoa,
  cauGacDiaDiemParties, demVuongDiaDiemParties, giayToNguoiTrongThungRac, giayToToChucTrongThungRac, maGiayToNguoiDaXoa, maGiayToToChucDaXoa,
} from "./modules/parties";
import { cauGacDacDiemPricing, cauGacNhomPricing, cauGacPhiDonTheoKhuVuc, demPhiDonTheoKhuVuc, demVuongDacDiemPricing, demVuongNhomPricing, capMacDinhChoDuyet, capSeApChoDuyet, capTrongThungRac, maCapDaXoa, mucTrongThungRac, thoiHanMuc, cauGacCapPricing, cauGacDichVuPricing, cauGacLoaiDoiTacPricing, demVuongCapPricing, demVuongDichVuPricing, demVuongLoaiDoiTacPricing, cauCapMacDinhChoHoSo, cauGacKyDieuKhoanCuaTap, cauGacThoaThuanCuaTap, demThoaThuanCuaTap, kyDieuKhoanCuaTap, kiemLuatBan, nguoiHuongCuaHoSo, pricingModule, viecDoKhiThoiVai } from "./modules/pricing";
import { benDatHuong, haiSoKhachNhieuDon, cauGacDiemDenOrders, demVuongDiemDenOrders, cauGacDiaDiemOrders, demVuongDiaDiemOrders, cauGacDichVuOrders, cauGacDonChoChupBuTheoMuc, demDonChoChupBuTheoMuc, demVuongDichVuOrders, cauGacDonChoChupBuTrongKy, cauGacDonDangLam, cauGacDonGanHoSo, demDonChoChupBuTrongKy, demDonDangLam, demDonGanHoSo, demDonXacNhanTheoMaVaNgay, cauDoiNguoiDat, dichVuChoDoiChieu, dichVuChoVe, dienDoiTacCuaDon, donChoQuet, donChuaXacNhanCua, donTrongThungRac, donXacNhanTheoMa, donCuaNguoiDat, findOrderRef, locDonConSong, ngayChupGanNhat, ordersModule, chupHanChoVeAnToan, chupHanNeuDuVe, type HoiVeChoHan } from "./modules/orders";
import { maHoacNhanDaXoa } from "./shared/thung-rac";
import { vuongTuDem, type MaVuongXoa, type VuongXoa } from "./shared/thung-rac-ho-so";
import type { LoaiCauHinhXoa } from "./shared/thung-rac-cau-hinh";
import { accountOfParty, cauGacHoSoChuaCoTaiKhoan, cauGacTaiKhoan, demQuyenCuoi, createAccountOnPartyStatements, createPartnerAccountOnPartyStatements, getStaffAccount, getStaffAccountOfParty, goEmailDangNhapStatements, listStaffAccounts, nhanNhanVienTheoId, soDangNhapTheoHoSo, taiKhoanChoXacMinh, taiKhoanTrongThungRac } from "./modules/staff";
import { dayGoCua, dayGoCuaDoi, dongChuyenTheoId, tatMayCuaCacPhienStatement, tatMayCuaPhienStatement, tatMayStatement, tatMayTruPhienStatement, thongbaoModule } from "./modules/thongbao";
import { troLyModule } from "./modules/tro-ly";
import { cauGacChuyen, cauGacDiemDenVanChuyen, chuyenTrongThungRac, demVuongChuyen, demVuongDiemDenVanChuyen, maChuyenDaXoa, cauGacDiaDiemVanChuyen, cauGacXe, demVuongDiaDiemVanChuyen, demVuongXe, giayToXeTrongThungRac, maGiayToXeDaXoa, maXeDaXoa, xeTrongThungRac, cauChanXoaKhachTrenChuyen, cauGacXeChuyenCuaTap, chuyenChoTinTheoId, demXeChuyenCuaTap, dongBoChuyenChoDon, mocToiThieuHienHanh, nguongHetHanHienHanh, soKhachTrenChuyenChuaXong, suKienTheoYeuCau, taiXeLaiChang, vanChuyenModule, viecXeCuaNguoi } from "./modules/van-chuyen";
import { anhBanGiaoModule, cauXoaAnhTheoPhieu, xoaKhoAnhTheoPhieu } from "./modules/anh-ban-giao";
import { HANDLER_TRUOC_KHONG_BIET, nhanSuKien, nhanSuKienChuyen, type ThayDoiDon } from "./shared/bang-tin";
import { dangChayLucSuKien, dongCoTheSinhTin, taiXeNhanSuKien, thayDoiCuaHanhDongChuyen } from "./shared/tin-chuyen";
import { hanhDongCuaThayDoi, khoaVapid } from "./shared/web-push";
import { can, holdsPartner } from "./shared/permissions";
import { vnToday } from "./shared/vn-date";
import { dichVuXetTuDanhMuc } from "./shared/tra-sau-dich-vu";
import { createApp, type AppOptions, type KetLuanGanToChuc, type NguoiQuanLyHieuLuc } from "./shared/router";
import { chonTuCach, type TuCachDong } from "./shared/booker";
import type { StaffProfile } from "./shared/contracts";
import { maNguoiLam, nhatKyNguoiLam, type LoDuyetDangKyRa, type LoDuyetDangKyVao } from "./shared/dang-ky-duyet";
import { isRoleCode, type RoleCode } from "./shared/roles";

export { BangTin } from "./modules/bangtin/tram";

/**
 * Gộp kết quả `allSettled` của các việc ĐỘC LẬP (đặt tên): một lỗi → ném lại chính nó; nhiều lỗi → một Error có `name` = "tram:<tên lỗi>; day:<tên lỗi>"
 * (router chỉ ghi `name` vào dòng `bang_tin_loi` — biết nửa nào hỏng, không lộ nội dung lỗi). Không nuốt lỗi.
 */
/** Loại báo KHÔNG cần đọc Bán hàng phụ trách / lời mời hiện tại (ADR-0142): không đổi người nhận, và không tự sinh tin phụ. Mọi loại khác đọc thêm hai lần. */
const LOAI_KHONG_CAN_BAN_HANG: ReadonlySet<ThayDoiDon> = new Set<ThayDoiDon>(["tao", "tao_cho_nhan", "sua", "chuyen", "tien", "chot_giao", "tu_choi"]);

/**
 * ADR-0278 Đ2 mục 3: ngay sau mỗi lần giữ vé (`capVeSauXacNhan`, `canBangVeSauSuaKhach`) — đơn «Trả sau theo duyệt» duyệt lúc chờ vé mà nay đã đủ vé thì chụp hạn trả, người làm
 * = người của lần giữ vé. Lần ghi thứ hai: NUỐT lỗi (khai ở src/shared/lan-gui-no.ts); lượt Cron `tinh-han-khi-du-ve` bắt bù.
 */
async function chupHanSauGiuVe(env: Env, actor: StaffProfile, orderId: string): Promise<void> {
  try {
    await chupHanNeuDuVe(env.DB, orderId, async () => conThieuVe(env.DB, await dichVuChoVe(env.DB, orderId)), actor);
  } catch (e) { console.error("tinh_han_khi_du_ve_loi", orderId, e instanceof Error ? e.name : "loi"); }
}
/**
 * «XOÁ HẲN» ĐƠN (ADR-0288 Đ3): ghép phần của từng module thành MỘT danh sách câu cho lô của orders (orders không import module nào ở đây), và gỡ tệp ảnh sau lô.
 * Thứ tự có nghĩa: van-chuyen trước (điều kiện của nó đọc chặng của đơn), sổ tiền và phân công trước khi orders xoá dịch vụ mà chúng trỏ tới bằng khoá ngoại.
 */
const PHAN_XOA_HAN: readonly PhanXoaHan[] = [xoaHanVanChuyen, xoaHanVe, xoaHanAnhBanGiao, xoaHanPhieuHoTro, xoaHanSoTien, xoaHanPhanCong];

/** Gỡ tệp còn ở hàng chờ của hai kho. Không ném: tệp gỡ hỏng ở lại hàng chờ, lần xoá hẳn sau hoặc việc định giờ `don-tep-xoa-han` chạy lại. */
async function donTepXoaHan(env: Env): Promise<void> {
  await goTepXoaHanBienLai(env);
  await goTepXoaHanAnhBanGiao(env);
  await goTepLoai(env);
}

const lapRapXoaHan = (env: Env, request: Request, soDienThoai: string): XoaHanCtx => ({
  tomTatTien: async (id) => ({ ...(await tomTatTienXoaHan(env.DB, id)), coDongTien: await donDaCoDongTien(env.DB, id) }),
  donDinhTien: (id) => donDinhTien(env.DB, id),
  dem: (id) => Promise.all(PHAN_XOA_HAN.map((p) => p.dem(env.DB, id))),
  gac: (id, soDong) => PHAN_XOA_HAN.map((p, i) => p.gac(env.DB, id, soDong[i]!)),
  xoa: (v) => PHAN_XOA_HAN.flatMap((p) => p.xoa(env.DB, v)),
  // Xác nhận lại danh tính ngay trước mỗi lần chạy (Hiến pháp N5 điều kiện (1)); cùng bộ chống dò với đăng nhập.
  kiemPin: async (pin) => {
    const kq = await verifyPinThrottled(request, env, soDienThoai, pin);
    return kq.ok ? null : kq.response.status === 401 ? error(401, "invalid_pin", CAU_XOA_HAN.pin_sai) : kq.response;
  },
  donTep: () => donTepXoaHan(env),
});

/**
 * «XOÁ HẲN» TỪNG LOẠI (ADR-0291): thứ tự module trong một lô = `THU_TU_MODULE` của scripts/xoa-han/khai.mjs (bên trỏ tới trước, bên được trỏ sau); module chủ của loại — phần có `doc` —
 * luôn chạy cuối để dòng gốc ghi rỗng sau khi mọi dòng thuộc riêng đã mất.
 */
const PHAN_XOA_HAN_LOAI: readonly PhanLoaiXoaHan[] = [
  xoaHanLoaiBilling, xoaHanLoaiOrders, xoaHanLoaiDispatch, xoaHanLoaiVanChuyen, xoaHanLoaiVeDienTu, xoaHanLoaiDangKy, xoaHanLoaiPricing, xoaHanLoaiCatalog, xoaHanLoaiParties,
  xoaHanLoaiLocations, xoaHanLoaiAuth, xoaHanLoaiThongBao, xoaHanLoaiTroLy, xoaHanLoaiFeedback, xoaHanLoaiStaff,
];
export const phanCuaLoai = (loai: LoaiXoaHan): PhanMotLoai[] => {
  const ds = PHAN_XOA_HAN_LOAI.flatMap((p) => { const x = p[loai]; return x ? [x] : []; });
  return [...ds.filter((p) => !p.doc), ...ds.filter((p) => p.doc)];
};
const goTepLoai = (env: Env): Promise<void> => goTepXoaHanLoai(env.DB, { ho_so: (k) => goTepHoSoTheoKhoa(env, k) });
/** `moNguoi` chỉ khung thử truyền (thử từng trạng thái); mã chạy thật luôn theo hằng số. */
export const lapRapXoaHanLoai = (env: Env, request: Request, soDienThoai: string, moNguoi: boolean = XOA_HAN_NGUOI_CO_TAI_KHOAN): XoaHanLoaiCtx => ({
  phan: phanCuaLoai,
  moNguoi,
  kiemPin: async (pin) => {
    const kq = await verifyPinThrottled(request, env, soDienThoai, pin);
    return kq.ok ? null : kq.response.status === 401 ? error(401, "invalid_pin", CAU_XOA_HAN_LOAI.pin_sai) : kq.response;
  },
  donTep: () => goTepLoai(env),
});

/** ADR-0278 Đ2 mục 4, 6: lượt Cron hỏi kho vé cho một đơn đang chờ hạn — còn thiếu không, ngày đi sớm nhất trong các dịch vụ còn thiếu. Đọc lỗi ⇒ null (bỏ qua lượt này). */
const hoiVeChoHan = (env: Env): HoiVeChoHan => async (orderId) => {
  try {
    const thieu = await dichVuThieuVe(env.DB, await dichVuChoVe(env.DB, orderId));
    return { thieu: thieu.length > 0, ngayDiThieuSomNhat: thieu.length === 0 ? null : thieu.map((d) => d.ngayDi).sort()[0]! };
  } catch { return null; }
};

async function nemNeuLoi(viec: [string, Promise<unknown> | null][]): Promise<void> {
  const kq = await Promise.allSettled(viec.map(([, p]) => p));
  const loi = kq.flatMap((r, i) => (r.status === "rejected" ? [[viec[i]![0], r.reason] as const] : []));
  if (loi.length === 1) throw loi[0]![1];
  if (loi.length > 1) {
    const e = new Error(loi.map(([ten, r]) => `${ten}:${r instanceof Error ? r.name : "unknown"}`).join("; "));
    e.name = e.message;
    throw e;
  }
}

/**
 * LÔ DUYỆT PHIẾU ĐĂNG KÝ (ADR-0207 Đ5; ADR-0206 Đ2; ADR-0209 Đ6; đợt 1 Task 8). Gốc lắp ráp là NƠI DUY NHẤT ghép câu chưa chạy của dang-ky, parties, staff (và pricing — câu 8,
 * cấp độ đại lý mặc định, Task 11) theo ĐÚNG thứ tự Đ5. Không chạy gì; đọc ĐÚNG MỘT lần: dòng chính sách cấp mặc định đang hiệu lực của vai người duyệt chọn (ADR-0209 Đ3 — để nhật ký
 * mang mã cấp; câu 8 tự xét lại dòng đó còn hiệu lực cùng mọi điều kiện trigger, nên lần đọc không quyết gì). Mọi giá trị khác route đã đọc trước lô, mọi mã dòng sinh ở đây. Câu 1 (chốt)
 * làm hỏng CẢ lô khi phiếu không còn hợp lệ; các câu sau không đọc kết quả của nhau (trừ dòng nhật ký / lịch sử `changes() > 0` ngay sau câu nó ghi lại, khuôn chung).
 */
/**
 * NGƯỜI QUẢN LÝ CÓ HIỆU LỰC (ADR-0213 Đ2.8; mốc B1 Task 10) — gốc lắp ráp ghép parties (liên kết «Người quản lý của» đang mở, hồ sơ chưa gộp, tổ chức còn vai nhóm bên ngoài
 * hoặc loại đối tác) với staff (tài khoản `active = 1`, còn quyền Đối tác). CÙNG điều kiện với bất biến R-TC-4 (bài to-chuc-route.test.ts đối chiếu). Hai lượt đọc.
 */
async function nguoiQuanLyCoHieuLuc(db: D1Database, org: string): Promise<NguoiQuanLyHieuLuc | null> {
  const q = await tcQuanLyMo(db, org);
  if (!q || q.daGop || !q.toChucCoVai) return null;
  const tk = await getStaffAccountOfParty(db, q.personPartyId);
  return tk && tk.active && tk.permissions.includes("PARTNER") ? { personPartyId: q.personPartyId, staffId: tk.id } : null;
}
/**
 * TÀI KHOẢN GẮN ĐƯỢC VÀO TỔ CHỨC (ADR-0213 Đ2.6): có tài khoản, giữ quyền Đối tác và KHÔNG giữ quyền nào khác (nội bộ, Tài xế đối tác — cùng vế R-TC-3), đang bật HOẶC đã duyệt
 * từ phiếu mà chưa kích hoạt (ADR-0207 Đ7: lô duyệt sinh tài khoản tắt) — tách khỏi tài khoản ngưng hẳn bằng `chuaKichHoat` của dang-ky.
 */
async function taiKhoanGanDuoc(db: D1Database, personPartyId: string): Promise<KetLuanGanToChuc> {
  const tk = await getStaffAccountOfParty(db, personPartyId);
  if (!tk) return "KHONG_TAI_KHOAN";
  if (tk.permissions.some((p) => p !== "PARTNER")) return "QUYEN_KHAC";
  if (!tk.permissions.includes("PARTNER")) return "KHONG_DOI_TAC";
  if (!tk.active && !(await chuaKichHoat(db, tk.id))) return "NGUNG";
  return "DUOC";
}

/**
 * NGƯỜI MỜI CÒN QUYỀN MỜI (ADR-0213 Đ7.4, Đ7.5; mốc B2 Task 15): người tạo lời mời vẫn là người quản lý có hiệu lực của tổ chức (`laQuanLyCoHieuLuc` — MỘT định nghĩa Đ2.8), HOẶC
 * vẫn là văn phòng giữ ô `partner.org.manager.write` (tài khoản đang bật, không giữ quyền Đối tác — cùng cổng của route văn phòng ở parties). Tài khoản không còn ⇒ false.
 */
async function conQuyenMoi(db: D1Database, staffId: string, org: string): Promise<boolean> {
  const tk = await getStaffAccount(db, staffId);
  if (!tk || !tk.active) return false;
  if (holdsPartner(tk)) return laQuanLyCoHieuLuc(db, tk, org);
  return can(tk, "partner.org.manager.write");
}

/**
 * TƯ CÁCH CỦA MỘT TÀI KHOẢN (ADR-0213 Đ3.1–Đ3.3; mốc B1 Task 11) — gốc lắp ráp ghép pricing (vai được hưởng), parties (liên kết đang mở) và `nguoiQuanLyCoHieuLuc` (Đ2.8 — MỘT định nghĩa).
 * - Cá nhân: hồ sơ của tài khoản mang vai được hưởng — ĐÚNG điều kiện ép bên đặt hôm nay (`benDatChoTaiKhoan`), nên «chỉ cá nhân» = hành vi hôm nay.
 * - Tổ chức: nơi tài khoản là người quản lý có hiệu lực, HOẶC thành viên đang mở (B2, Task 16), VÀ tổ chức còn vai được hưởng (pricing — bên đặt phải ghi được).
 * Không giữ quyền Đối tác hoặc chưa gắn hồ sơ ⇒ `[]`, không truy vấn (đường hôm nay).
 */
/**
 * NGƯỜI GỌI CÓ PHẢI NGƯỜI QUẢN LÝ CÓ HIỆU LỰC CỦA `org` (ADR-0213 Đ2.8, Đ5) — MỘT định nghĩa cho tư cách tổ chức (Đ3), cờ `quanLyBenDat` của `can()` và «tổ chức tôi quản lý» (Task 12):
 * `nguoiQuanLyCoHieuLuc(org)` trỏ đúng hồ sơ VÀ tài khoản của người gọi. Không giữ quyền Đối tác / chưa gắn hồ sơ ⇒ false, không truy vấn.
 */
async function laQuanLyCoHieuLuc(db: D1Database, actor: StaffProfile, org: string): Promise<boolean> {
  if (!holdsPartner(actor) || actor.partyId === null) return false;
  const ql = await nguoiQuanLyCoHieuLuc(db, org);
  return ql !== null && ql.personPartyId === actor.partyId && ql.staffId === actor.id;
}
/** Các tổ chức người gọi đang là người quản lý có hiệu lực (liên kết `MANAGER_OF` mở + `laQuanLyCoHieuLuc`) — «Đơn của tôi», sổ Trả sau tổ chức (ADR-0213 Đ5; Task 12). */
async function toChucToiQuanLy(db: D1Database, actor: StaffProfile): Promise<string[]> {
  if (actor.partyId === null || !holdsPartner(actor)) return [];
  const lienKet = (await tcToChucCuaNguoi(db, actor.partyId)).filter((k) => k.loai === "MANAGER_OF");
  const co = await Promise.all(lienKet.map((k) => laQuanLyCoHieuLuc(db, actor, k.orgPartyId)));
  return lienKet.filter((_, i) => co[i]).map((k) => k.orgPartyId);
}
async function tuCachCuaToi(db: D1Database, actor: StaffProfile): Promise<TuCachDong[]> {
  if (!holdsPartner(actor) || actor.partyId === null) return [];
  const minh = actor.partyId;
  const [caNhan, lienKet] = await Promise.all([nguoiHuongCuaHoSo(db, minh), tcToChucCuaNguoi(db, minh)]);
  const toChuc = await Promise.all(lienKet.map(async (k): Promise<TuCachDong | null> => {
    // B2 (Task 16, preflight P30): liên kết «Thành viên của» đang mở cũng cho tư cách tổ chức (`loai` MEMBER ⇒ acting_link_kind = 'MEMBER', Ruling R10) — chỉ cần tổ chức còn vai được hưởng;
    // KHÔNG đòi tổ chức có người quản lý có hiệu lực (Đ8.7: thành viên vẫn soạn được, chỉ không ai gửi lên được). Người quản lý: như B1 (phải có hiệu lực — Đ2.8).
    if (k.loai === "MANAGER_OF" && !(await laQuanLyCoHieuLuc(db, actor, k.orgPartyId))) return null;
    const huong = await nguoiHuongCuaHoSo(db, k.orgPartyId);
    return huong ? { partyId: huong.partyId, ten: huong.ten, laToChuc: true, loai: k.loai === "MANAGER_OF" ? "MANAGER" : "MEMBER" } : null;
  }));
  const ds: TuCachDong[] = caNhan ? [{ partyId: caNhan.partyId, ten: caNhan.ten, laToChuc: false, loai: "CA_NHAN" }] : [];
  return [...ds, ...toChuc.filter((t): t is TuCachDong => t !== null).sort((a, b) => a.ten.localeCompare(b.ten, "vi"))];
}
/** Tư cách MẶC ĐỊNH (không gửi `tuCach`) — «Bên đặt của tôi» ở `/api/auth/me` và lọc danh mục theo luật bán (Đ4.4, nhóm THAY_MAT) tới khi màn Tạo đơn gửi ô «Tư cách» (Task 14). */
async function tuCachMacDinh(db: D1Database, actor: StaffProfile): Promise<TuCachDong | null> {
  const t = chonTuCach(await tuCachCuaToi(db, actor), undefined);
  return t.ok ? t.chon : null;
}

async function loDuyetDangKy(db: D1Database, v: LoDuyetDangKyVao): Promise<LoDuyetDangKyRa> {
  // Vai là RoleCode (đường cũ) HOẶC loại đối tác do Kế toán thêm (ADR-0212 Đ3); mã khác ⇒ lỗi lạ (route đã kiểm theo `vaiDangKyDuoc`).
  // Vai rỗng (phiếu «chỉ tổ chức», mốc B1 Task 13): CHỈ khi lô mở «Người quản lý của» cho tổ chức MỚI — nếu không, tài khoản sẽ không vai, không liên kết (route đã chặn: Đ7.7).
  const vaiRieng = v.roleCode;
  // ADR-0213 Đ7.5 (mốc B2 Task 15): vai rỗng cũng được khi lô mở «Thành viên của» từ lời mời đang giữ (route đã kiểm số, người mời còn quyền).
  const coThanhVien = v.loiMoi?.kieu === "MO_LIEN_KET";
  if (vaiRieng === null ? !coThanhVien && (v.toChuc?.lienKet !== "MANAGER_OF" || v.toChuc.hoSo.kieu !== "MOI") : !v.laLoaiDoiTac && !isRoleCode(vaiRieng)) throw new Error("loDuyetDangKy: mã vai không hợp lệ");
  // Người duyệt (ADR-0257 Task 2): cột người làm dạng chữ nhận `nguoi`; nhật ký nhận `nhatKy` (tác nhân: staff_id rỗng, agent_code mang mã — ADR-0186 Đ4).
  const nguoi = maNguoiLam(v.nguoiDuyet);
  const nhatKy = nhatKyNguoiLam(v.nguoiDuyet);
  const partyId = v.hoSo.kieu === "MOI" ? crypto.randomUUID() : v.hoSo.partyId;
  const docId = v.giayTo ? crypto.randomUUID() : null;
  const tk = vaiRieng === null
    ? await createPartnerAccountOnPartyStatements(db, { partyId, phone: v.loginPhone, reason: "Người làm cho tổ chức, đăng ký đợt 2", loginEmail: v.loginEmail ?? null }, nguoi, v.at)
    : v.laLoaiDoiTac
      ? await createPartnerAccountOnPartyStatements(db, { partyId, phone: v.loginPhone, reason: `Vai người dùng do Kế toán thêm: ${v.roleLabel}`.slice(0, 200), loginEmail: v.loginEmail ?? null }, nguoi, v.at)
      : await createAccountOnPartyStatements(db, { partyId, phone: v.loginPhone, roles: [vaiRieng as RoleCode], loginEmail: v.loginEmail ?? null }, nguoi, v.at);
  type MucXacMinh = { id: string; targetKind: "ATTRIBUTE" | "PERSON_DOCUMENT"; targetId: string | null; attributeCode: string | null };
  const mucXacMinh = v.mucDat.flatMap((m): MucXacMinh[] => {
    if (m.loai === "ATTRIBUTE") return m.ma === "NGAY_SINH" && !v.birthDate ? [] : [{ id: crypto.randomUUID(), targetKind: "ATTRIBUTE" as const, targetId: null, attributeCode: m.ma }];
    return docId && v.giayTo?.typeCode === m.ma ? [{ id: crypto.randomUUID(), targetKind: "PERSON_DOCUMENT" as const, targetId: docId, attributeCode: null }] : [];
  });
  const base = { actorId: nguoi, at: v.at };
  // Vai rỗng ⇒ không cấp mặc định cho hồ sơ người; «cấp sẽ áp» báo cho người duyệt là cấp của HỒ SƠ TỔ CHỨC mới (câu 8b) — xem `cap` ở cuối.
  const [capMacDinh, duDoanNguoi] = vaiRieng === null ? [null, null] : await Promise.all([
    capMacDinhChoDuyet(db, vaiRieng, v.at),
    capSeApChoDuyet(db, { roleCode: vaiRieng, partyId: v.hoSo.kieu === "CO_SAN" ? v.hoSo.partyId : null, at: v.at, ngay: v.today }),
  ]);
  let viTriCap: number | null = null;
  const cauCap = capMacDinh && vaiRieng ? cauCapMacDinhChoHoSo(db, { partyId, roleCode: vaiRieng, ngayDuyet: v.today, approverId: nguoi, at: v.at, policyId: capMacDinh.policyId }) : null;
  // PHẦN TỔ CHỨC (ADR-0212 Đ6; đợt 2 Task 7). Mã hồ sơ tổ chức mới do parties sinh; mã dòng giấy tờ, dòng xác minh sinh ở đây. Gắn tổ chức CÓ SẴN không bao giờ sinh «người quản lý của»
  // (ADR-0212 Đ5 mục 3, Đ6; ADR-0213 Đ6; chủ 16/11) — không dòng liên kết nào (B2: «Thành viên của» khi có lời mời); tổ chức MỚI ⇒ «Người quản lý của» (mốc B1 Task 13, `tc.lienKet`).
  const tc = v.toChuc ?? null;
  // ADR-0256 Đ3: phiếu không số GPKD gắn tổ chức CÓ SẴN đã có dòng giấy chứng nhận hiện hành ⇒ không thêm dòng (không bao giờ thay số đang có bằng dòng trống), tệp nối vào dòng đó.
  const gpkdCoSan = tc && tc.gpkd.number === null && tc.hoSo.kieu === "CO_SAN" ? await giayChungNhanHienHanh(db, tc.hoSo.partyId) : null;
  const toChuc = tc ? (() => {
    const mo = cauMoHoSoToChucDangKy(db, {
      ...base, coSan: tc.hoSo.kieu === "CO_SAN" ? tc.hoSo.partyId : null, roleId: crypto.randomUUID(), roleCode: tc.roleCode, today: v.today,
      org: { displayName: tc.displayName, legalName: tc.legalName, taxCode: tc.taxCode, address: tc.address, invoiceEmail: tc.invoiceEmail },
    });
    // Không số và không có dòng hiện hành để nối ⇒ không dòng GPKD (Danh bạ đòi dòng GPKD có số — CHECK 0103); lệnh gửi phiếu đã chặn ảnh ô GPKD không kèm số.
    const gpkdId = gpkdCoSan ?? (tc.gpkd.number !== null ? crypto.randomUUID() : null);
    const extraId = tc.giayPhepThem ? crypto.randomUUID() : null;
    const giaTriKhai: Record<string, string | null> = { TEN_PHAP_LY: tc.legalName, MA_SO_THUE: tc.taxCode, DIA_CHI_TO_CHUC: tc.address, EMAIL_HOA_DON: tc.invoiceEmail };
    type MucToChuc = { id: string; loai: "ATTRIBUTE"; ma: string; giaTriKhai: string | null } | { id: string; loai: "DOCUMENT"; docId: string };
    const muc = tc.mucDat.flatMap((m): MucToChuc[] => m.loai === "ATTRIBUTE"
      ? [{ id: crypto.randomUUID(), loai: "ATTRIBUTE" as const, ma: m.ma, giaTriKhai: giaTriKhai[m.ma] ?? null }]
      : m.ma === "GPKD" && gpkdId ? [{ id: crypto.randomUUID(), loai: "DOCUMENT" as const, docId: gpkdId }] : []);
    return { partyId: mo.partyId, moStatements: mo.statements, gpkdId, extraId, muc };
  })() : null;
  const [capToChuc, duDoanToChuc] = await Promise.all([
    toChuc && tc?.roleCode ? capMacDinhChoDuyet(db, tc.roleCode, v.at) : Promise.resolve(null),
    vaiRieng === null && tc?.roleCode ? capSeApChoDuyet(db, { roleCode: tc.roleCode, partyId: null, at: v.at, ngay: v.today }) : Promise.resolve(null),
  ]);
  const cauCapToChuc = toChuc && tc?.roleCode && capToChuc
    ? cauCapMacDinhChoHoSo(db, { partyId: toChuc.partyId, roleCode: tc.roleCode, ngayDuyet: v.today, approverId: nguoi, at: v.at, policyId: capToChuc.policyId })
    : null;
  const statements: D1PreparedStatement[] = [
    // 1 — dang-ky: câu chốt (dòng quyết định DUYET).
    cauChotDuyet(db, { id: crypto.randomUUID(), registrationId: v.registrationId, version: v.version, by: nguoi, co: v.co, at: v.at }),
    // 2 — parties: hồ sơ mới (hoặc hồ sơ có sẵn) + vai đối tác (trước câu cấp quyền: LC-1c). Vai rỗng ⇒ chỉ hồ sơ.
    ...cauMoHoSoDangKy(db, { ...base, partyId, moi: v.hoSo.kieu === "MOI", name: v.ten, gender: v.gender, roleId: crypto.randomUUID(), roleCode: vaiRieng, today: v.today }),
    // 2b — parties: hồ sơ tổ chức mới (hoặc có sẵn) + vai của tổ chức. 2c — liên kết người → tổ chức, SAU câu mở vai của tổ chức (trigger hai đầu đòi vai được hưởng) và TRƯỚC câu cấp
    //      quyền (LC-1c / lc1d đọc liên kết): tổ chức MỚI ⇒ «Người quản lý của»; có sẵn ⇒ không dòng nào (không bao giờ người quản lý); mốc A (hằng tắt) ⇒ «Người liên hệ của» (chống trùng PF7).
    ...(toChuc && tc ? [
      ...toChuc.moStatements,
      ...(tc.lienKet === "MANAGER_OF" && tc.hoSo.kieu === "MOI" ? [cauQuanLyToChucDangKy(db, { ...base, personPartyId: partyId, orgPartyId: toChuc.partyId, today: v.today })]
        : tc.lienKet === "CONTACT_OF" ? [cauLienKetNguoiToChuc(db, { ...base, personPartyId: partyId, orgPartyId: toChuc.partyId, today: v.today })] : []),
    ] : []),
    // 2d — parties: lời mời đang giữ (ADR-0213 Đ7.5). Dùng lời mời (lính gác NULL-on-invalid: đang giữ cho đúng phiếu này, số của bản khai trùng — không thì CẢ lô hỏng) rồi mở «Thành viên
    //      của» tổ chức đã mời — TRƯỚC câu cấp quyền (LC-1c / lc1d đọc liên kết, Đ9). Số đã đổi ⇒ chỉ bỏ giữ chỗ, không liên kết.
    ...(v.loiMoi?.kieu === "MO_LIEN_KET" ? [
      cauDungLoiMoiPhieu(db, { id: v.loiMoi.id, registrationId: v.registrationId, phoneKey: v.loginPhone, staffId: tk.id, at: v.at, by: nguoi }),
      cauThanhVienTuLoiMoi(db, { id: crypto.randomUUID(), person: partyId, org: v.loiMoi.orgPartyId, ngay: v.today, at: v.at, by: nguoi, inviteId: v.loiMoi.id }),
      auditToChucStatement(db, { ...nhatKy, action: "org_invite_accepted", at: v.at, targetId: v.loiMoi.orgPartyId, detail: `lời mời ${v.loiMoi.id} · thành viên ${partyId} · qua phiếu đăng ký ${v.registrationId}` }, "changes() > 0"),
    ] : v.loiMoi?.kieu === "BO_GIU" ? [cauBoGiuChoLoiMoi(db, { id: v.loiMoi.id, registrationId: v.registrationId, at: v.at, by: nguoi })] : []),
    // 3 — staff: tài khoản TẮT + quyền theo vai (biến thể «trên hồ sơ có sẵn»; PIN ngẫu nhiên không trả ra).
    ...tk.statements,
    // 4 — parties: giá trị đã xác minh.
    ...cauGhiGiaTriDaXacMinh(db, {
      ...base, partyId, birthDate: v.birthDate, today: v.today,
      lienHe: v.lienHe.map((c) => ({ ...c, id: crypto.randomUUID() })),
      giayTo: v.giayTo && docId ? { ...v.giayTo, id: docId } : null,
    }),
    // 4b — parties: giá trị của tổ chức (cột pháp lý trống của hồ sơ có sẵn; số điện thoại tổ chức; dòng GPKD + giấy phép thêm — dòng gia hạn nếu đã có dòng hiện hành cùng loại).
    ...(toChuc && tc ? cauGhiGiaTriToChuc(db, {
      ...base, partyId: toChuc.partyId, coSan: tc.hoSo.kieu === "CO_SAN", today: v.today,
      legal: { legalName: tc.legalName, taxCode: tc.taxCode, address: tc.address, invoiceEmail: tc.invoiceEmail },
      phone: tc.phone ? { id: crypto.randomUUID(), ...tc.phone } : null,
      giayTo: [...(gpkdCoSan || !toChuc.gpkdId ? [] : [{ id: toChuc.gpkdId, ...tc.gpkd }]), ...(tc.giayPhepThem && toChuc.extraId ? [{ id: toChuc.extraId, ...tc.giayPhepThem }] : [])],
    }) : []),
    // 5 — parties: dòng xác minh (người + giờ XÁC MINH).
    ...cauXacMinhTuPhieu(db, { partyId, muc: mucXacMinh, co: v.co, verifiedBy: v.verifiedBy, verifiedAt: v.verifiedAt, tenKhai: v.ten }),
    // 5b — parties: dòng xác minh của TỔ CHỨC — chỉ mục tổ chức (PF5), người + giờ XÁC MINH.
    ...(toChuc ? cauXacMinhToChucTuPhieu(db, { partyId: toChuc.partyId, muc: toChuc.muc, co: v.co, verifiedBy: v.verifiedBy, verifiedAt: v.verifiedAt }) : []),
    // 6 — parties: dòng đồng ý, người tạo = tài khoản mới; câu LUÔN chạy này mang lính gác hồ sơ đích còn dùng, chưa gộp (I1).
    cauDongYTuPhieu(db, { id: crypto.randomUUID(), partyId, policyId: v.policyId, consentedAt: v.consentedAt, staffId: tk.id }),
    // 7a — parties: tệp ô của phần tổ chức (GPKD / GIAY_PHEP_THEM / TEP_KHAC_TO_CHUC — ADR-0233) thành tệp của hồ sơ TỔ CHỨC (nối dòng giấy tờ tổ chức). Đứng TRƯỚC câu 7 vì câu 7 gỡ mọi tệp chờ còn lại.
    ...(toChuc ? cauChuyenTepChoToChuc(db, { registrationId: v.registrationId, orgPartyId: toChuc.partyId, gpkdDocId: toChuc.gpkdId, extraDocId: toChuc.extraId, approverId: nguoi, at: v.at }) : []),
    // 7 — parties: tệp của phiếu (trừ ô tổ chức) thành tệp của hồ sơ người (nối dòng giấy tờ); không có dòng giấy tờ thì tệp chờ còn lại nhận quyết gỡ.
    ...(docId
      ? cauChuyenTepCho(db, { registrationId: v.registrationId, version: v.version, partyId, documentId: docId, approverId: nguoi, at: v.at })
      : cauGoTepCho(db, v.registrationId, LY_DO_GO_TEP_CHO.KHONG_THUOC_BAN_KHAI, v.at)),
    // 8 — pricing: cấp độ đại lý mặc định (ADR-0209 Đ3, Đ6): MỘT cấp riêng cho hồ sơ kết quả, từ ngày duyệt; thiếu điều kiện ⇒ chèn 0 dòng, lô vẫn chạy. Nhật ký mang mã cấp CHỈ khi câu
    //     liền trước đã chèn (`changes() > 0`), người làm = người duyệt (ghi thay mặt chính sách — Đ4). Loại chưa đặt / «Theo cấp của vai trò» ⇒ không câu nào.
    ...(capMacDinh && cauCap ? [
      cauCap,
      auditStatement(db, { ...nhatKy, action: "prc_party_tier_set", at: v.at, targetType: "party", targetId: partyId,
        detail: `mức riêng ${capMacDinh.tierName} (${capMacDinh.tierCode}) · từ ${v.today} · cấp cho đối tác tự đăng ký, phiếu ${v.registrationId}` }, "changes() > 0"),
    ] : []),
    // 8b — pricing: cấp độ đại lý mặc định cho HỒ SƠ TỔ CHỨC theo vai của tổ chức (ADR-0209 Đ3); nhật ký ngay sau, chỉ khi câu đã chèn. `cap.viTri` vẫn trỏ câu 8 của hồ sơ người.
    ...(cauCapToChuc && capToChuc && toChuc ? [
      cauCapToChuc,
      auditStatement(db, { ...nhatKy, action: "prc_party_tier_set", at: v.at, targetType: "party", targetId: toChuc.partyId,
        detail: `mức riêng ${capToChuc.tierName} (${capToChuc.tierCode}) · từ ${v.today} · cấp cho tổ chức tự đăng ký, phiếu ${v.registrationId}` }, "changes() > 0"),
    ] : []),
    // 9 — parties: quan hệ «Người giới thiệu của».
    ...(v.referrerPartyId ? [cauQuanHeGioiThieu(db, { ...base, referrerPartyId: v.referrerPartyId, partyId, today: v.today })] : []),
    // 10 — dang-ky: phiếu ĐÃ DUYỆT + hạn đặt PIN (cùng câu), dòng lịch sử, ẩn danh bản khai (trừ danh tính và email).
    cauDuyetPhieu(db, { registrationId: v.registrationId, version: v.version, partyId, staffId: tk.id, at: v.at, deadlineAt: v.deadlineAt, by: nguoi }),
    suKienLenhStatement(db, { registrationId: v.registrationId, nguoi: v.nguoiDuyet, command: "DUYET", lyDo: null, at: v.at }),
    cauAnDanhBanKhai(db, { registrationId: v.registrationId, at: v.at, by: nguoi }),
    // 10b — dang-ky: ẩn danh phần tổ chức cùng câu điều kiện (ADR-0212 Đ7).
    cauAnDanhBanKhaiToChuc(db, { registrationId: v.registrationId, at: v.at, by: nguoi }),
    // 11 — audit: `staff_created` trỏ TÀI KHOẢN MỚI, người làm = người duyệt (ADR-0207 Đ6). Không SĐT, email, số giấy tờ.
    auditStatement(db, { ...nhatKy, action: "staff_created", at: v.at, targetType: "staff", targetId: tk.id,
      detail: `phiếu đăng ký ${v.registrationId}; vai trò: ${v.roleLabel}; ${v.hoSo.kieu === "MOI" ? "hồ sơ mới" : "dùng hồ sơ có sẵn"}${tc ? (tc.hoSo.kieu === "MOI" ? "; kèm hồ sơ tổ chức mới" : "; gắn tổ chức có sẵn") : ""}${tc?.lienKet === "MANAGER_OF" && tc.hoSo.kieu === "MOI" ? "; là người quản lý tổ chức" : ""}${coThanhVien ? "; thành viên tổ chức theo lời mời" : ""}; chưa kích hoạt${v.co ? "; Quản trị hệ thống làm cả hai bước" : ""}` }),
  ];
  // Vai rỗng: «cấp» báo cho người duyệt là cấp của hồ sơ tổ chức mới (câu 8b); không có vai tổ chức ⇒ lý do «không hưởng» (không để route rơi về «vừa đổi»).
  const cauBao = vaiRieng === null ? cauCapToChuc : cauCap;
  if (cauBao) viTriCap = statements.indexOf(cauBao);
  const capBao = vaiRieng === null ? capToChuc : capMacDinh;
  const duDoan = duDoanNguoi ?? duDoanToChuc ?? { cap: null, lyDo: "VAI_KHONG_HUONG" as const };
  return { partyId, staffId: tk.id, statements, cap: { viTri: viTriCap !== null && viTriCap >= 0 ? viTriCap : null, duDoan, capCau8: capBao ? { code: capBao.tierCode, ten: capBao.tierName } : null } };
}

/*
 * ĐIỀU KIỆN CHẶN «XOÁ» HỒ SƠ VÀ TÀI KHOẢN (ADR-0238 Phần 2, Task 2; ADR-0164 Đ2, Đ4; kế hoạch 2026-12-03 mục «Quyết định»; ruling 6 của sổ điều phối). Gốc lắp ráp là NƠI DUY NHẤT ghép
 * điều kiện của từng module chủ dữ liệu (không module nào đọc bảng của module khác; khuôn ctx.gopHoSo). Hai cặp hàm, tiêm vào ctx cho lệnh Xoá (Task 3):
 *   - `vuong…`: đọc, trả danh sách còn vướng (rỗng = được xoá) để trả 409 nói rõ từng điều.
 *   - `cauGac…`: câu gác CHƯA CHẠY cùng định nghĩa, đọc lại tập hồ sơ — lệnh Xoá đặt chúng ĐẦU lô, trước câu chèn dòng Thùng rác (khuôn DAU_CHAN_XOA của Phần 1): điều kiện đổi giữa
 *     lúc đọc và lúc ghi ⇒ cả lô lui, lời báo mang dấu `DAU_VUONG_XOA` (`loaiVuongXoa` dịch).
 * Tập hồ sơ = hồ sơ + hồ sơ phụ đã gộp vào nó (parties dựng; câu gác `tap_ho_so_doi` giữ tập không đổi). Tài khoản = việc riêng của tài khoản (đơn mình lập, yêu cầu hỗ trợ đang giữ,
 * Toàn quyền / quản trị viên cuối) CỘNG mọi điều kiện của hồ sơ gắn với nó (một lệnh xoá cả hai — kế hoạch «Quyết định»). Ngày «hôm nay» là ngày Việt Nam lúc gọi.
 */
async function demVuongHoSo(db: D1Database, tap: readonly string[]): Promise<Partial<Record<MaVuongXoa, number>>> {
  const homNay = vnToday(new Date());
  const [don, phuTrach, xeChuyen, tien, thoaThuan, chupBu, quanHe, phieu, toChuc] = await Promise.all([
    demDonGanHoSo(db, tap), demPhuTrachCuaTap(db, tap), demXeChuyenCuaTap(db, tap), tienCuaTapDeXoa(db, tap, homNay), demThoaThuanCuaTap(db, tap, homNay),
    kyDieuKhoanCuaTap(db, tap).then((ky) => demDonChoChupBuTrongKy(db, ky)), demQuanHeCuaTap(db, tap), demPhieuDangKyCuaTap(db, tap),
    demToChucCuaTap(db, tap), // ruling 16 (Task 5 vòng 2): lời mời đang giữ chỗ cho phiếu chưa xong, yêu cầu đổi người quản lý đang mở
  ]);
  // `xeChuyen` (van-chuyen): chuyến chưa kết thúc, xe đang dùng, và chi phí xe thuê chưa chốt của chuyến chưa kết thúc (ruling 37(a)) — câu gác cùng biểu thức ở cauGacXeChuyenCuaTap.
  // `tien` (billing): số dư từng cột theo từng đơn (ruling 38, T1-A), hạn mức, nợ Trả sau, và khoản tiền ĐANG CHỜ trỏ tập (bổ sung ruling 38 — lớp chặn khoản chờ).
  return {
    ...don, ...phuTrach, ...xeChuyen, so_du: tien.so_du, han_muc_tra_sau: tien.han_muc_tra_sau, tra_sau_con_no: tien.tra_sau_con_no,
    dieu_chinh_cho_duyet: tien.dieu_chinh_cho_duyet, khoan_thu_cho_xac_nhan: tien.khoan_thu_cho_xac_nhan, khoan_nop_cho_xac_nhan: tien.khoan_nop_cho_xac_nhan,
    ...thoaThuan, ...chupBu, ...quanHe, ...phieu, ...toChuc,
  };
}
/** Câu gác theo tập đã đọc. Tiền (billing): số dư, hạn mức, nợ Trả sau — nợ Trả sau đếm và phiên bản công nợ đọc NGAY LÚC DỰNG (khuôn cauGacPhienBan của ADR-0168). */
async function cauGacHoSoTheoTap(db: D1Database, partyId: string, tap: readonly string[]): Promise<D1PreparedStatement[]> {
  const homNay = vnToday(new Date());
  const [tien, ky] = await Promise.all([tienCuaTapDeXoa(db, tap, homNay), kyDieuKhoanCuaTap(db, tap)]);
  return [
    cauGacTapHoSo(db, partyId, tap), ...cauGacDonGanHoSo(db, tap), ...cauGacPhuTrachCuaTap(db, tap), ...cauGacXeChuyenCuaTap(db, tap), ...tien.cauGac,
    ...cauGacThoaThuanCuaTap(db, tap, homNay), cauGacKyDieuKhoanCuaTap(db, tap, ky), cauGacDonChoChupBuTrongKy(db, ky), ...cauGacQuanHeCuaTap(db, tap), cauGacPhieuDangKyCuaTap(db, tap),
    ...cauGacToChucCuaTap(db, tap),
  ];
}
/** Hồ sơ KHÔNG gắn tài khoản (quyền xét trước bằng `quyenXoaHoSo`). */
export async function vuongXoaHoSo(db: D1Database, partyId: string): Promise<VuongXoa[]> {
  return vuongTuDem(await demVuongHoSo(db, await tapHoSoXoa(db, partyId)));
}
export async function cauGacXoaHoSo(db: D1Database, partyId: string): Promise<D1PreparedStatement[]> {
  return await cauGacHoSoTheoTap(db, partyId, await tapHoSoXoa(db, partyId));
}
async function taiKhoanDeXoa(db: D1Database, staffId: string): Promise<{ partyId: string | null }> {
  const tk = await getStaffAccount(db, staffId);
  if (!tk) throw new Error("xoa_tai_khoan_khong_co");
  return { partyId: tk.partyId };
}
/** Tài khoản (quyền xét trước bằng `quyenXoaTaiKhoan`). Tài khoản chưa có hồ sơ (dữ liệu cũ) ⇒ chỉ việc riêng của tài khoản. */
export async function vuongXoaTaiKhoan(db: D1Database, staffId: string): Promise<VuongXoa[]> {
  const { partyId } = await taiKhoanDeXoa(db, staffId);
  const [don, phieu, quyen, hoSo] = await Promise.all([
    demDonDangLam(db, staffId), demPhieuHoTroDangGiu(db, staffId), demQuyenCuoi(db, staffId),
    partyId === null ? Promise.resolve({}) : tapHoSoXoa(db, partyId).then((tap) => demVuongHoSo(db, tap)),
  ]);
  return vuongTuDem({ ...hoSo, ...don, ...phieu, ...quyen });
}
/**
 * `partyId` = mã hồ sơ mà ROUTE đã đọc và dùng cho dòng Thùng rác hồ sơ của cùng lô (đợt sửa cuối Task 7b mục 10; soát Task 3, nhỏ 3) — không đọc lại: hồ sơ gắn tài khoản đổi ở bất kỳ lúc
 * nào sau lần đọc của route ⇒ câu gác `ho_so_tai_khoan_doi` (so `staff.party_id` với ĐÚNG mã này) ném, cả lô lui.
 */
export async function cauGacXoaTaiKhoan(db: D1Database, staffId: string, partyId: string | null): Promise<D1PreparedStatement[]> {
  const hoSo = partyId === null ? [] : await cauGacHoSoTheoTap(db, partyId, await tapHoSoXoa(db, partyId));
  return [...cauGacTaiKhoan(db, staffId, partyId), cauGacDonDangLam(db, staffId), cauGacPhieuHoTroDangGiu(db, staffId), ...hoSo];
}

/*
 * ĐIỀU KIỆN CHẶN «XOÁ» CẤU HÌNH (ADR-0238 Phần 3; kế hoạch «không còn gì đang áp theo»; ruling 3, 12, 14). Khuôn hồ sơ / tài khoản ở trên: gốc lắp ráp ghép điều kiện của từng module chủ dữ liệu
 * (catalog không đọc bảng của module khác). `vuong…` đọc, `cauGac…` câu gác CHƯA CHẠY cùng định nghĩa (lệnh Xoá đặt ĐẦU lô, trước câu chèn dòng Thùng rác). «Hôm nay» là ngày Việt Nam, «bây
 * giờ» là mốc ISO lúc gọi. Task 3 thêm loại đối tác, cấp, mức: mỗi loại một nhánh; loại chưa dựng ⇒ ném ⇒ router trả 503 (từ chối kín).
 */
async function demVuongDichVu(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  const homNay = vnToday(new Date());
  const bayGio = new Date().toISOString();
  const [don, catalog, gia, traSau, ve] = await Promise.all([
    demVuongDichVuOrders(db, ma, bayGio), demVuongDichVuCatalog(db, ma, homNay), demVuongDichVuPricing(db, ma, homNay, bayGio), demDauTraSauTheoDichVu(db, ma, bayGio), demLoVeTheoDichVu(db, ma, homNay),
  ]);
  return { ...don, ...catalog, ...gia, ...traSau, ...ve };
}
function cauGacDichVu(db: D1Database, ma: string): D1PreparedStatement[] {
  const homNay = vnToday(new Date());
  const bayGio = new Date().toISOString();
  return [...cauGacDichVuOrders(db, ma, bayGio), ...cauGacDichVuCatalog(db, ma, homNay), ...cauGacDichVuPricing(db, ma, homNay, bayGio), cauGacDauTraSauTheoDichVu(db, ma, bayGio), cauGacLoVeTheoDichVu(db, ma, homNay)];
}
/**
 * VAI TRÒ (loại đối tác — ADR-0238 Phần 3, Task 3): hồ sơ đang mang vai theo vị từ `conMo`, kể cả hồ sơ đã xoá (parties — ruling 10); mức, gắn cấp mặc định, «Cấp cho đối tác tự đăng ký»,
 * luật bán (pricing); phiếu đang chờ văn phòng, mã trong danh sách mở đăng ký (dang-ky — Trọng tâm 4). Nửa «dòng được hưởng đã tắt» là câu gác riêng của route pricing (ruling 11).
 */
async function demVuongLoaiDoiTac(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  const homNay = vnToday(new Date());
  const bayGio = new Date().toISOString();
  const [hoSo, gia, dangKy] = await Promise.all([demVuongLoaiDoiTacParties(db, ma, homNay), demVuongLoaiDoiTacPricing(db, ma, homNay, bayGio), demVuongLoaiDoiTacDangKy(db, ma, bayGio)]);
  return { ...hoSo, ...gia, ...dangKy };
}
function cauGacLoaiDoiTac(db: D1Database, ma: string): D1PreparedStatement[] {
  const homNay = vnToday(new Date());
  const bayGio = new Date().toISOString();
  return [cauGacLoaiDoiTacParties(db, ma, homNay), ...cauGacLoaiDoiTacPricing(db, ma, homNay, bayGio), ...cauGacLoaiDoiTacDangKy(db, ma, bayGio)];
}
/**
 * CẤP ĐỘ ĐẠI LÝ (ADR-0238 Phần 3, Task 3): vai trò và đối tác đang gắn (kể cả sắp áp, kể cả hồ sơ đã xoá — ruling 5, 10), mức của cấp, «Cấp cho đối tác tự đăng ký», giảm phí, điều kiện phí
 * (pricing). Số gợi ý Trả sau theo cấp (billing) KHÔNG chặn — ruling 19 (P3-Q2 = A): dòng gợi ý nằm yên, khôi phục cấp thì về y nguyên.
 */
async function demVuongCap(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  const homNay = vnToday(new Date());
  const bayGio = new Date().toISOString();
  return demVuongCapPricing(db, ma, homNay, bayGio);
}
function cauGacCap(db: D1Database, ma: string): D1PreparedStatement[] {
  const homNay = vnToday(new Date());
  return cauGacCapPricing(db, ma, homNay, new Date().toISOString());
}
/**
 * MỨC HOA HỒNG (ADR-0238 Phần 3, Task 3; ruling 6): còn đơn chờ «Chụp bù» (CÙNG `DK_CHO_CHUP_BU` của orders) có ngày xác nhận trong thời hạn của mức — chụp bù chọn mức theo ngày đó (`rulesOn`
 * không lọc mức đã xoá); thêm đơn ĐÃ XOÁ có cùng ba vế (khôi phục xong thì chụp bù được — phía an toàn của câu hỏi tiền). Thời hạn đọc từ pricing (pricing, orders không import nhau). Mức
 * không có ⇒ ném ⇒ router trả 503 (route đã kiểm tồn tại trước).
 */
async function thoiHanMucCanCo(db: D1Database, ma: string): Promise<{ tu: string; den: string | null }> {
  const k = await thoiHanMuc(db, ma);
  if (!k) throw new Error("xoa_muc_khong_co");
  return k;
}
async function demVuongMuc(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  const k = await thoiHanMucCanCo(db, ma);
  return demDonChoChupBuTheoMuc(db, k.tu, k.den);
}
async function cauGacMuc(db: D1Database, ma: string): Promise<D1PreparedStatement[]> {
  const k = await thoiHanMucCanCo(db, ma);
  return cauGacDonChoChupBuTheoMuc(db, k.tu, k.den);
}
/*
 * XE, GIẤY TỜ, ĐỊA ĐIỂM (ADR-0247 Đ4; kế hoạch docs/superpowers/plans/2026-12-08-nut-xoa-xe-giay-to-dia-diem.md mục «Tên đã chốt»). Năm loại dùng CHUNG bốn hàm rẽ loại bên dưới và cổng
 * `ctx.*CauHinh*`. Xe: chuyến chưa kết thúc, khung bận chưa rút ở tương lai (van-chuyen). Giấy tờ (xe, người, tổ chức): KHÔNG có điều kiện «còn vướng» nào — danh sách rỗng, không câu gác (dòng
 * đã có dòng gia hạn, dòng đã ẩn danh là trạng thái của CHÍNH dòng, route xét). Địa điểm: mỗi điều kiện ở module chủ dữ liệu của nó — chặng của đơn chưa xong (orders); điểm dừng của chuyến
 * chưa kết thúc, mẫu chặng hiện hành, đề nghị chuyển khách đang chờ (van-chuyen); vai chưa kết thúc gắn địa điểm (parties); phân công đang mở (dispatch). locations không đọc bảng của module
 * nào. Mọi hàm đếm / gác của năm loại đã dựng (gói ghép 2026-12-08); loại lạ vẫn ném ở cuối hàm ⇒ router trả 503 (từ chối kín).
 */
async function demVuongXeGhep(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  return demVuongXe(db, ma, vnToday(new Date()), new Date().toISOString());
}
function cauGacXeGhep(db: D1Database, ma: string): D1PreparedStatement[] {
  return cauGacXe(db, ma, vnToday(new Date()), new Date().toISOString());
}
async function demVuongDiaDiem(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  const homNay = vnToday(new Date());
  const bayGio = new Date().toISOString();
  const [don, chuyen, vai, phanCong] = await Promise.all([
    demVuongDiaDiemOrders(db, ma, homNay, bayGio), demVuongDiaDiemVanChuyen(db, ma, homNay, bayGio), demVuongDiaDiemParties(db, ma, homNay, bayGio), demVuongDiaDiemDispatch(db, ma, homNay, bayGio),
  ]);
  return { ...don, ...chuyen, ...vai, ...phanCong };
}
function cauGacDiaDiem(db: D1Database, ma: string): D1PreparedStatement[] {
  const homNay = vnToday(new Date());
  const bayGio = new Date().toISOString();
  return [...cauGacDiaDiemOrders(db, ma, homNay, bayGio), ...cauGacDiaDiemVanChuyen(db, ma, homNay, bayGio), ...cauGacDiaDiemParties(db, ma, homNay, bayGio), ...cauGacDiaDiemDispatch(db, ma, homNay, bayGio)];
}
// ---- ADR-0267 bản một: «còn vướng» của năm loại. Mỗi mã do module chủ dữ liệu đếm và gác; ở đây chỉ ghép (kế hoạch 2026-12-11 mục B). ----
async function demVuongChuyenGhep(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  return demVuongChuyen(db, ma, vnToday(new Date()), new Date().toISOString());
}
function cauGacChuyenGhep(db: D1Database, ma: string): D1PreparedStatement[] {
  return cauGacChuyen(db, ma, vnToday(new Date()), new Date().toISOString());
}
/** Điểm đến: nhóm dịch vụ (catalog), địa điểm (locations), đơn chưa xong (orders), chuyến chưa kết thúc (van-chuyen). */
async function demVuongDiemDen(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  const [nhom, diaDiem, don, chuyen] = await Promise.all([demVuongDiemDenCatalog(db, ma), demVuongDiemDenLocations(db, ma), demVuongDiemDenOrders(db, ma), demVuongDiemDenVanChuyen(db, ma)]);
  return { ...nhom, ...diaDiem, ...don, ...chuyen };
}
function cauGacDiemDen(db: D1Database, ma: string): D1PreparedStatement[] {
  return [...cauGacDiemDenCatalog(db, ma), ...cauGacDiemDenLocations(db, ma), ...cauGacDiemDenOrders(db, ma), ...cauGacDiemDenVanChuyen(db, ma)];
}
/** Khu vực địa điểm: địa điểm mang khu vực (locations); mức phí đưa đón chưa hết hạn khoá theo khu vực (pricing). */
async function demVuongKhuVucGhep(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  const [diaDiem, phi] = await Promise.all([demVuongKhuVuc(db, ma), demPhiDonTheoKhuVuc(db, ma, vnToday(new Date()))]);
  return { ...diaDiem, ...phi };
}
function cauGacKhuVucGhep(db: D1Database, ma: string): D1PreparedStatement[] {
  return [...cauGacKhuVuc(db, ma), cauGacPhiDonTheoKhuVuc(db, ma, vnToday(new Date()))];
}
/** Nhóm dịch vụ: dịch vụ, đặc điểm, giá (catalog); mức hoa hồng, điều khoản, luật bán (pricing). */
async function demVuongNhom(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  const homNay = vnToday(new Date());
  const [danhMuc, gia] = await Promise.all([demVuongNhomCatalog(db, ma, homNay), demVuongNhomPricing(db, ma, homNay)]);
  return { ...danhMuc, ...gia };
}
function cauGacNhom(db: D1Database, ma: string): D1PreparedStatement[] {
  const homNay = vnToday(new Date());
  return [...cauGacNhomCatalog(db, ma, homNay), ...cauGacNhomPricing(db, ma, homNay)];
}
/** Đặc điểm dịch vụ: dòng gán đang mở (catalog); luật bán chưa hết hạn (pricing). */
async function demVuongDacDiem(db: D1Database, ma: string): Promise<Partial<Record<MaVuongXoa, number>>> {
  const [gan, luat] = await Promise.all([demVuongDacDiemCatalog(db, ma), demVuongDacDiemPricing(db, ma, vnToday(new Date()))]);
  return { ...gan, ...luat };
}
function cauGacDacDiem(db: D1Database, ma: string): D1PreparedStatement[] {
  return [...cauGacDacDiemCatalog(db, ma), ...cauGacDacDiemPricing(db, ma, vnToday(new Date()))];
}
/** Ba loại giấy tờ của ADR-0247: không điều kiện «còn vướng», không câu gác. */
const laGiayTo = (loai: LoaiCauHinhXoa): loai is "giay_to_xe" | "giay_to_nguoi" | "giay_to_to_chuc" => loai === "giay_to_xe" || loai === "giay_to_nguoi" || loai === "giay_to_to_chuc";
const loaiChuaDung = (loai: never): never => {
  throw new Error(`xoa_cau_hinh_loai_chua_dung:${String(loai)}`);
};
export async function cauHinhTrongThungRac(db: D1Database, loai: LoaiCauHinhXoa, ma: string): Promise<boolean> {
  if (loai === "dich_vu") return dichVuTrongThungRac(db, ma);
  if (loai === "loai_doi_tac") return loaiDoiTacTrongThungRac(db, ma);
  if (loai === "cap") return capTrongThungRac(db, ma);
  if (loai === "muc") return mucTrongThungRac(db, ma);
  if (loai === "xe") return xeTrongThungRac(db, ma);
  if (loai === "giay_to_xe") return giayToXeTrongThungRac(db, ma);
  if (loai === "giay_to_nguoi") return giayToNguoiTrongThungRac(db, ma);
  if (loai === "giay_to_to_chuc") return giayToToChucTrongThungRac(db, ma);
  if (loai === "dia_diem") return diaDiemTrongThungRac(db, ma);
  if (loai === "chuyen_xe") return chuyenTrongThungRac(db, ma);
  if (loai === "diem_den") return diemDenTrongThungRac(db, ma);
  if (loai === "khu_vuc") return khuVucTrongThungRac(db, ma);
  if (loai === "nhom_dich_vu") return nhomTrongThungRac(db, ma);
  if (loai === "dac_diem") return dacDiemTrongThungRac(db, ma);
  return loaiChuaDung(loai);
}
/** ADR-0238 Phần 3 (Task 4): tập mã đã xoá theo loại — màn ĐỌC của module không có cạnh tới module chủ (billing). Mức: chưa màn nào cần ⇒ ném (route chặn 503 — từ chối kín). */
export async function maCauHinhDaXoa(db: D1Database, loai: LoaiCauHinhXoa): Promise<ReadonlySet<string>> {
  if (loai === "dich_vu") return maDichVuDaXoa(db);
  if (loai === "loai_doi_tac") return maLoaiDoiTacDaXoa(db);
  if (loai === "cap") return maCapDaXoa(db);
  if (loai === "muc") throw new Error("xoa_cau_hinh_ma_da_xoa_chua_dung:muc");
  if (loai === "xe") return maXeDaXoa(db);
  if (loai === "giay_to_xe") return maGiayToXeDaXoa(db);
  if (loai === "giay_to_nguoi") return maGiayToNguoiDaXoa(db);
  if (loai === "giay_to_to_chuc") return maGiayToToChucDaXoa(db);
  if (loai === "dia_diem") return maDiaDiemDaXoa(db);
  if (loai === "chuyen_xe") return maChuyenDaXoa(db);
  if (loai === "diem_den") return maDiemDenDaXoa(db);
  if (loai === "khu_vuc") return maKhuVucDaXoa(db);
  if (loai === "nhom_dich_vu") return maNhomDaXoa(db);
  if (loai === "dac_diem") return maDacDiemDaXoa(db);
  return loaiChuaDung(loai);
}
export async function vuongXoaCauHinh(db: D1Database, loai: LoaiCauHinhXoa, ma: string): Promise<VuongXoa[]> {
  if (loai === "dich_vu") return vuongTuDem(await demVuongDichVu(db, ma));
  if (loai === "loai_doi_tac") return vuongTuDem(await demVuongLoaiDoiTac(db, ma));
  if (loai === "cap") return vuongTuDem(await demVuongCap(db, ma));
  if (loai === "muc") return vuongTuDem(await demVuongMuc(db, ma));
  if (loai === "xe") return vuongTuDem(await demVuongXeGhep(db, ma));
  if (laGiayTo(loai)) return [];
  if (loai === "dia_diem") return vuongTuDem(await demVuongDiaDiem(db, ma));
  if (loai === "chuyen_xe") return vuongTuDem(await demVuongChuyenGhep(db, ma));
  if (loai === "diem_den") return vuongTuDem(await demVuongDiemDen(db, ma));
  if (loai === "khu_vuc") return vuongTuDem(await demVuongKhuVucGhep(db, ma));
  if (loai === "nhom_dich_vu") return vuongTuDem(await demVuongNhom(db, ma));
  if (loai === "dac_diem") return vuongTuDem(await demVuongDacDiem(db, ma));
  return loaiChuaDung(loai);
}
export async function cauGacXoaCauHinh(db: D1Database, loai: LoaiCauHinhXoa, ma: string): Promise<D1PreparedStatement[]> {
  if (loai === "dich_vu") return cauGacDichVu(db, ma);
  if (loai === "loai_doi_tac") return cauGacLoaiDoiTac(db, ma);
  if (loai === "cap") return cauGacCap(db, ma);
  if (loai === "muc") return cauGacMuc(db, ma);
  if (loai === "xe") return cauGacXeGhep(db, ma);
  if (laGiayTo(loai)) return [];
  if (loai === "dia_diem") return cauGacDiaDiem(db, ma);
  if (loai === "chuyen_xe") return cauGacChuyenGhep(db, ma);
  if (loai === "diem_den") return cauGacDiemDen(db, ma);
  if (loai === "khu_vuc") return cauGacKhuVucGhep(db, ma);
  if (loai === "nhom_dich_vu") return cauGacNhom(db, ma);
  if (loai === "dac_diem") return cauGacDacDiem(db, ma);
  return loaiChuaDung(loai);
}

const APP_OPTIONS: AppOptions = {
  modules: [authModule, accountsModule, ordersModule, dispatchModule, billingModule, pricingModule, receiptModule, catalogModule, auditModule, locationsModule, partiesModule, companyModule, maintenanceModule, giaoDienModule, feedbackModule, bangtinModule, thongbaoModule, vanChuyenModule, troLyModule, veDienTuModule, dangKyModule, anhBanGiaoModule],
  currentStaff,
  // Cấu hình bắt buộc: khoá phiên (auth) VÀ khoá HMAC của lớp vé (lan-gui, ADR-0094 đ4) — mỗi module kiểm khoá của mình; thiếu một ⇒ mọi API 500.
  checkConfig: (env) => checkAuthConfig(env) ?? checkLanGuiConfig(env),
  injected: {
    isAssigned: (env, staffId, orderId) => isOrderHandler(env.DB, staffId, orderId),
    newOrderHandler: (env, actor, staffId) => newOrderHandler(env.DB, actor.id, staffId),
    // BÁN HÀNG PHỤ TRÁCH (ADR-0142): `orders` không import `dispatch` — gốc lắp ráp là nơi duy nhất tiêm hàm công bố của dispatch (khuôn isAssigned).
    banHang: (env) => banHangNoi(env.DB),
    ordersWithHandler: (env, orderIds) => ordersWithHandler(env.DB, orderIds),
    handledOrderIdsOf: (env, staffId) => handledOrderIdsOf(env.DB, staffId),
    maintenanceBlock: (env, staff, truoc) => maintenanceBlock(env.DB, () => staff.permissions, truoc as MaintenanceState | undefined), // ADR-0071 điều 3a: theo QUYỀN của phiên, không theo SĐT
    partyAccount: (env, staff, partyId) => accountOfParty(env.DB, staff, partyId),
    // BẢNG TIN (ADR-0022). Router gọi bắn-và-quên (exec.waitUntil + bắt lỗi → một dòng `bang_tin_loi`): việc phát được BẮT ĐẦU ở một microtask ngay khi route gọi, chạy SONG SONG
    // với việc dựng phản hồi HTTP nên khung tin có thể tới trình duyệt TRƯỚC hoặc SAU phản hồi của chính thao tác đó; lỗi ở đây không làm hỏng/chậm thao tác ghi (DP-3). `_actor` (người vừa thao tác) giữ trong chữ ký cho Web Push giai đoạn sau — KHÔNG đưa vào sự kiện (điều 4: đúng 5 khoá).
    baoThayDoi: async (env, actor, e, batDau) => {
      // Kiểm TRƯỚC hai lần đọc D1: không trạm VÀ không khoá gõ cửa (khung thử, e2e) → không đọc gì.
      if (!env.BANG_TIN && !khoaVapid(env)) return;
      // ADR-0142: loại báo cần biết Bán hàng phụ trách / lời mời HIỆN TẠI (hai lần đọc thêm); các loại khác không đọc gì thêm.
      const canBanHang = !LOAI_KHONG_CAN_BAN_HANG.has(e.thayDoi);
      const bhNoi = banHangNoi(env.DB);
      const [ref, handlerSau, banHangMap, loiMo, daXoa] = await Promise.all([
        findOrderRef(env.DB, e.orderId), handlerOf(env.DB, e.orderId),
        canBanHang ? bhNoi.banHangCuaDon([e.orderId]) : null, canBanHang ? bhNoi.loiMoiMoCua(e.orderId) : null,
        donTrongThungRac(env.DB, e.orderId),
      ]);
      // ADR-0164 Đ3, ADR-0238 Đ1 (Task 5): đơn đang ở Thùng rác — không sự kiện Bảng tin, không báo đẩy (lệnh sổ ADR-0165 Đ3 vẫn chạy trên đơn đó và vẫn gọi tới đây).
      // Lệnh Xoá không gọi tới đây (ADR-0165 Đ4): màn đang mở thấy đơn đã xoá ở lần tải / bấm kế tiếp (410).
      if (!ref || daXoa) return;
      const banHang = banHangMap?.get(e.orderId)?.staffId ?? null;
      const nguoiDuocMoi = loiMo?.staffId ?? null;
      const loiMoi = loiMo && nguoiDuocMoi !== null ? { staffId: nguoiDuocMoi, hanIso: loiMo.hanIso } : null;
      // Đơn mới mà không ai phụ trách (người lập không chọn ai — ADR-0030 S20-4 — hoặc không đủ điều kiện: Đối tác, chưa có hồ sơ) → loại sự kiện
      // riêng (màn hình làm mới); ADR-0045: lưu nháp KHÔNG thông báo nổi / gõ cửa ai — tin "chờ nhận" nảy ra lúc xác nhận (luật ở src/shared/thong-bao.ts).
      const thayDoi = e.thayDoi === "tao" && !handlerSau.coNguoi ? "tao_cho_nhan" : e.thayDoi;
      // ADR-0142 L9: tin PHỤ suy từ trạng thái hiện tại (route chỉ gọi một lần). Có lời mời mở sau khi gửi xác nhận / xác nhận ⇒ báo lời mời cho X; đơn đã xác nhận mà chưa ai phụ trách và không còn lời mời
      // (xác nhận không mời ai, hoặc X vừa từ chối) ⇒ «Chờ Bán hàng nhận» (chỉ Bảng tin, không báo đẩy).
      const moiThem = (thayDoi === "cho_xac_nhan" || thayDoi === "xac_nhan") && nguoiDuocMoi !== null;
      const choBanHang = (thayDoi === "xac_nhan" && ref.status === "confirmed" && banHang === null && loiMo === null) || thayDoi === "ban_hang_tu_choi";
      // ADR-0030 S20-8/9: route không tự đọc lại trạng thái trước khi ghi (chỉ `PUT .../handler` mới truyền `e.handlerTruoc` thật) mặc định
      // là "KHÔNG BIẾT" — hằng dùng chung `HANDLER_TRUOC_KHONG_BIET` (`null`), KHÔNG PHẢI "chưa ai phụ trách": coi nhầm thành "chưa ai" làm
      // `nhanSuKien` gắn `cho-nhan` sai cho đơn ĐÃ có người, lộ tin sang mọi HDV khác (xem chú thích `nhanSuKien`). KHÔNG viết tay giá trị
      // mặc định ở đây: bài hàng rào "(2)" ở `src/shared/bang-tin.test.ts` đọc chính dòng này và đỏ nếu đối số khác `e.handlerTruoc ?? HANDLER_TRUOC_KHONG_BIET`.
      const luc = new Date().toISOString();
      /** Phát MỘT sự kiện (Bảng tin + báo đẩy): sự kiện chính hoặc tin phụ. `moi` = người được mời gắn vào nhãn / DongDon của riêng sự kiện này. */
      const phatMot = (t: ThayDoiDon, moi: string | null, khongDay: boolean): [string, Promise<unknown> | null][] => {
        const action = hanhDongCuaThayDoi(t);
        return [
          ["tram", phatDon(
            env,
            { loai: "don", orderId: e.orderId, maDon: ref.orderCode, thayDoi: t, luc },
            nhanSuKien({ ownerId: ref.staffId, handlerTruoc: e.handlerTruoc ?? HANDLER_TRUOC_KHONG_BIET, handlerSau, laNhap: ref.status === "draft", choXacNhan: t === "cho_xac_nhan", thayDoi: t, banHang, banHangTruoc: e.banHangTruoc ?? null, nguoiMoi: moi }), // ADR-0135 Đ4; ADR-0136 Đ10: gửi xác nhận thêm nhãn xet-duyet: tin của nháp chỉ tới người lập; ADR-0142: Bán hàng phụ trách
          )],
          ["day", khongDay || action === null ? null : dayGoCua(env, {
            don: {
              id: "day", orderId: e.orderId, maDon: ref.orderCode, action, actorId: actor.id, tenNguoiLam: null, luc, ownerId: ref.staffId,
              phuTrach: handlerSau, lapChuaCoNguoi: t === "tao_cho_nhan", cungLoLap: false, laNhap: ref.status === "draft", banHangStaffId: banHang, loiMoi,
            },
            quanTrong: false,
          }, (ds) => xepHangDay(env, ds))],
        ];
      };
      // ADR-0062 Đ4 + ADR-0052 D6.2 MQ-07: lệnh báo "chuyen" (chuyến / chặng / đặt gấp) hay "tien" (số khách, sổ tiền) → gõ cửa theo DÒNG ĐỔI mà CHÍNH request
      // này ghi (đọc lại từ v_aud_order_change qua thongbao, của người này trên đơn, ghi từ `batDau` — mốc router chụp trước handler). Lệnh không ghi dòng đổi (ghi khoản thu, đặt gấp,
      // số khách y nguyên) → không có dòng → không gõ cửa. Route KHÔNG truyền chữ nhật ký qua ctx, nên sự kiện Bảng tin vẫn đúng id + loại; cùng hàm locHopThongBao với hộp thư
      // (mỗi người tối đa một tin: MQ-07 hoặc tin đơn đổi). Câu trên màn hình khoá do GET …/moi-nhat đọc lại từ hộp thư.
      const action = hanhDongCuaThayDoi(thayDoi);
      const tinDoi = action === null && (thayDoi === "chuyen" || thayDoi === "tien") && khoaVapid(env) !== null;
      const viec = phatMot(thayDoi, thayDoi === "ban_hang_nhan" ? (e.nguoiMoi ?? null) : nguoiDuocMoi, moiThem && thayDoi === "cho_xac_nhan"); // có tin phụ lời mời thì bỏ đẩy của chính nó: X chỉ nhận MỘT cú gõ cửa
      if (tinDoi) viec[1] = ["day", dayGoCuaDoi(env, e.orderId, actor.id, batDau, (q) => chuyenChoTinTheoId(env.DB, q), (ds) => xepHangDay(env, ds))];
      if (moiThem) viec.push(...phatMot("moi_ban_hang", nguoiDuocMoi, false));
      if (choBanHang) viec.push(...phatMot("cho_ban_hang", null, false));
      // Các việc ĐỘC LẬP: trạm lỗi thì vẫn gõ cửa, và ngược lại.
      await nemNeuLoi(viec);
    },
    // TIN CHUYẾN (ADR-0052 D6.3, D6.4). Bảng tin: MỌI lệnh chuyến (màn đang mở tự tải lại) — chuyến nguồn và chuyến liên quan (dời khách); gõ cửa: chỉ
    // hành động sinh tin (HANH_DONG_TIN_CHUYEN). Hai việc độc lập. Kiểm TRƯỚC mọi lần đọc D1: không trạm VÀ không khoá gõ cửa (khung thử, e2e) → thôi.
    baoThayDoiChuyen: async (env, _actor, e) => {
      if (!env.BANG_TIN && !khoaVapid(env)) return;
      const ev = await suKienTheoYeuCau(env.DB, e.requestId);
      if (!ev || (ev.tripId !== e.tripId && ev.relatedTripId !== e.tripId)) return;
      const noi = (q: { tripIds: readonly string[]; suKienIds: readonly string[] }) => chuyenChoTinTheoId(env.DB, q);
      const tripIds = ev.relatedTripId ? [ev.tripId, ev.relatedTripId] : [ev.tripId];
      // Một lần gọi dữ kiện chuyến cho cả dòng nhật ký lẫn chuyến liên quan (vòng sửa 1, V1).
      const [kq, taiKhoan] = await Promise.all([dongChuyenTheoId(env.DB, ev.id, noi, tripIds), listStaffAccounts(env.DB)]);
      if (!kq) return;
      const { dong, f } = kq;
      const dangHoatDong = taiKhoan.filter((s) => s.active);
      const thayDoi = thayDoiCuaHanhDongChuyen(dong.action, dangChayLucSuKien(dong)); // Đợt 5: đổi khi xe đang chạy → "xe_chay"
      await nemNeuLoi([
        ["tram", Promise.all(f.chuyen.map((c) => phatChuyen(env, { loai: "chuyen", maChuyen: c.ma, thayDoi, luc: dong.luc }, nhanSuKienChuyen(taiXeNhanSuKien(dangHoatDong, c.lai, dong.luc)))))],
        // Phiếu kiểm D1 CAO-3: xếp / rút / dời KHÔNG khẩn cấp không sinh tin cho ai — không gõ cửa (không đọc máy nhận, tài khoản).
        ["day", dongCoTheSinhTin(dong) ? dayGoCua(env, { chuyen: dong, quanTrong: false }, (ds) => xepHangDay(env, ds)) : null],
      ]);
    },
    // Đóng kết nối Bảng tin (mọi lần gọi) + tắt mọi máy nhận thông báo điện thoại của tài khoản đó CHỈ khi `tatThongBao` (ADR-0046: thao tác bảo
    // mật; đổi vai/quyền không tắt — thay ADR-0036 điều 6). Chạy cả khi không có trạm. "tat-ca" (bật bảo trì) KHÔNG tắt máy.
    // Nhánh theo PHIÊN (ADR-0075 điều 6, đăng nhập tài khoản một máy): trạm chỉ nhận `{ sessionIds }` — KHÔNG kèm staffId (trạm đóng theo staffId là đóng
    // luôn máy mới); tắt mọi máy nhận của tài khoản trừ máy mang phiên mới (`giuPhien`), lý do bi-thay. Hai việc độc lập.
    // Nhánh CHỈ PHIÊN (ADR-0075 điều 6b, IT/Toàn quyền gỡ phiên): trạm chỉ nhận `{ sessionIds }`; tắt CHỈ máy nhận mang đúng các phiên đó, lý do bi-go.
    // Phải xét TRƯỚC nhánh "sessionIds" (dạng này cũng có sessionIds; lọt xuống dưới là giuPhien undefined ⇒ tắt mọi máy).
    dongBangTin: async (env, muc) => {
      // ADR-0085 Q3 — danh sách phiên do lưu chính sách: xét TRƯỚC mọi nhánh khác (không có staffId; khoá riêng phienKetThuc).
      if (typeof muc === "object" && "phienKetThuc" in muc) {
        if (muc.phienKetThuc.length === 0) return;
        await nemNeuLoi([
          ["tram", dongCua(env, { sessionIds: muc.phienKetThuc })],
          ["tat-may", tatMayCuaCacPhienStatement(env.DB, muc.phienKetThuc, new Date().toISOString()).run()],
        ]);
        return;
      }
      if (typeof muc === "object" && "chiPhien" in muc) {
        await nemNeuLoi([
          ["tram", dongCua(env, { sessionIds: muc.sessionIds })],
          ["tat-may", tatMayCuaPhienStatement(env.DB, muc.staffId, muc.sessionIds, new Date().toISOString()).run()],
        ]);
        return;
      }
      if (typeof muc === "object" && "sessionIds" in muc) {
        await nemNeuLoi([
          ["tram", dongCua(env, { sessionIds: muc.sessionIds })],
          ["tat-may", tatMayTruPhienStatement(env.DB, muc.staffId, muc.giuPhien, new Date().toISOString()).run()],
        ]);
        return;
      }
      await nemNeuLoi([
        ["tram", dongCua(env, muc)],
        // updated_by = NULL (hệ thống): tắt kèm khi tài khoản đổi — người làm thay đổi đó có trong audit_log của chính thao tác.
        ["tat-may", typeof muc === "object" && muc.tatThongBao ? tatMayStatement(env.DB, muc.staffId, null, "tai-khoan-doi", new Date().toISOString(), null).run() : null],
      ]);
    },
    giaoLoDay: (env, ds) => xepHangDay(env, ds),
    // MỐC TỐI THIỂU (ADR-0049 D2, I25): `orders` không đọc bảng vc_ — gốc lắp ráp là NƠI DUY NHẤT gọi hàm công bố của van-chuyen (TC-26, A12 quét nơi gọi).
    mocToiThieu: (env) => mocToiThieuHienHanh(env.DB),
    // TÀI KHOẢN CHƯA KÍCH HOẠT (ADR-0207 Đ7): `accounts` không import `dang-ky` — gốc lắp ráp tiêm hàm công bố (khuôn isAssigned).
    chuaKichHoat: (env, staffId) => chuaKichHoat(env.DB, staffId),
    // HẬU KIỂM ĐÃ CÓ KẾT LUẬN CUỐI (ADR-0257 Đ5.6): parties không import dang-ky — cổng gộp hồ sơ hỏi qua ctx (khuôn chuaKichHoat).
    hauKiemDaKetLuan: (env, partyId) => hauKiemDaKetLuan(env.DB, partyId),
    taiKhoanChuaKichHoat: (env) => taiKhoanChuaKichHoat(env.DB),
    // LÔ DUYỆT PHIẾU ĐĂNG KÝ (ADR-0207 Đ5): dang-ky không import pricing — gốc lắp ráp ghép lô (hàm ở trên), route dang-ky chạy.
    loDuyetDangKy: (env, v) => loDuyetDangKy(env.DB, v),
    // ADR-0264 Đ2 mục 4, 6: lô ghép «xoá / khôi phục phiếu đã có tài khoản» dùng ĐÚNG lô Xoá / Khôi phục tài khoản của accounts (dang-ky không import accounts; khuôn loDuyetDangKy).
    // Nguồn điều kiện chặn là CÙNG các hàm tiêm cho route tài khoản; đọc lỗi ⇒ null ⇒ 503 (từ chối kín, khuôn hoiKin của router).
    loXoaTaiKhoanChoPhieu: (env, actor, staffId, v) => dungLoXoaTaiKhoanChoGoc(env.DB, {
      vuong: (id) => vuongXoaTaiKhoan(env.DB, id).catch(() => null),
      cauGac: (id, partyId) => cauGacXoaTaiKhoan(env.DB, id, partyId).catch(() => null),
      cauHoSo: (partyId, x) => { try { return cauHoSoTaiKhoanVaoThungRac(env.DB, partyId, x); } catch (e) { console.error(JSON.stringify({ level: "error", event: "lo_phieu_cau_ho_so", message: e instanceof Error ? e.message : String(e) })); return null; } },
      cauTatThongBao: (id, at, by) => { try { return tatMayStatement(env.DB, id, null, "tai-khoan-doi", at, by); } catch (e) { console.error(JSON.stringify({ level: "error", event: "lo_phieu_tat_may", message: e instanceof Error ? e.message : String(e) })); return null; } },
    }, actor, staffId, v),
    loKhoiPhucTaiKhoanChoPhieu: (env, actorId, staffId, v) => dungLoKhoiPhucTaiKhoanChoGoc(env.DB, (partyId, x) => { try { return cauHoSoTaiKhoanRaThungRac(env.DB, partyId, x); } catch { return null; } }, actorId, staffId, v),
    taiKhoanCuaPhieuDaXoa: (env, staffId) => taiKhoanCuaPhieuDaXoa(env.DB, staffId),
    // CHÍNH SÁCH GIAO DIỆN (ADR-0194 đợt 1): `orders` không import `giao-dien` — gốc lắp ráp tiêm hàm công bố (khuôn mocToiThieu).
    // KHU VỰC ĐÓN (Task 4, phí đưa đón): `pricing` không import `locations` — gốc lắp ráp là NƠI DUY NHẤT gọi hàm công bố (khuôn mocToiThieu).
    vungDon: (env) => vungDangBat(env.DB),
    // ĐIỂM ĐẾN CHO PHÍ ĐƯA ĐÓN (ADR-0254 Đ2.3): cùng khuôn `vungDon` — pricing kiểm mã điểm đến bằng danh sách gốc lắp ráp đưa, không thêm cạnh module.
    diemDenPhiDon: (env) => diemDenChoPhiDon(env.DB),
    chinhSachGiaoDien: (env, actor) => chinhSachChoNguoi(env.DB, actor.permissions),
    // ĐỒNG BỘ CHUYẾN THEO ĐƠN (ADR-0104 Đ2.1): orders / dispatch không import van-chuyen — gốc lắp ráp là NƠI DUY NHẤT gọi hàm công bố (bài siết architecture.test.ts).
    // `env` ở đây là env BỌC của lệnh (router truyền envH): câu chuyến đi vào CHÍNH lô của lệnh đơn. Không gọi hàm hẹp của orders (src/CLAUDE.md, phán quyết G10).
    dongBoChuyen: (env, actor, x) => dongBoChuyenChoDon(env.DB, actor, x),
    // TIN CHUYẾN (ADR-0052 D6.3): thongbao không đọc bảng vc_ — gốc lắp ráp là NƠI DUY NHẤT gọi hàm công bố của van-chuyen (bài siết architecture.test.ts).
    chuyenChoTin: (env, q) => chuyenChoTinTheoId(env.DB, q),
    // PHIẾU ĐĂNG KÝ MỚI: thongbao không import dang-ky — gốc lắp ráp nối hộp thông báo và gõ cửa màn hình khoá. Thiếu khoá gõ cửa ⇒ không đọc D1.
    phieuDangKyMoi: (env, tu) => phieuDangKyMoi(env.DB, tu),
    baoPhieuDangKyMoi: async (env, maPhieu) => {
      if (!khoaVapid(env)) return;
      const dong = (await phieuDangKyMoi(env.DB, "", maPhieu))[0];
      if (dong) await dayGoCua(env, { phieuDangKy: dong, quanTrong: false }, (ds) => xepHangDay(env, ds));
    },
    // MỐC SẮP HẾT HẠN (ADR-0040 D1, GB2/R23): parties không đọc bảng vc_ — gốc lắp ráp là NƠI DUY NHẤT gọi hàm công bố của van-chuyen.
    nguongHetHan: (env) => nguongHetHanHienHanh(env.DB),
    // NHÃN NGƯỜI BẤM (ruling R-P20): van-chuyen không import staff — gốc lắp ráp gọi hàm công bố của staff (chỉ tên hiển thị).
    nhanNhanVien: (env, ids) => nhanNhanVienTheoId(env.DB, ids),
    // XÁC MINH PHIẾU TỰ KHAI (ADR-0125 đ3, đ5): parties không import staff — gốc lắp ráp tiêm MỘT truy vấn đọc mọi tài khoản (id, quyền hiện hiệu lực, hoạt động, hồ sơ).
    taiKhoanXacMinh: (env) => taiKhoanChoXacMinh(env.DB),
    // NGƯỜI QUẢN LÝ TỔ CHỨC (ADR-0213 Đ2.6, Đ2.8): parties không import staff — gốc lắp ráp ghép (khuôn partyAccount).
    nguoiQuanLyCoHieuLuc: (env, org) => nguoiQuanLyCoHieuLuc(env.DB, org),
    taiKhoanGanDuoc: (env, p) => taiKhoanGanDuoc(env.DB, p),
    conQuyenMoi: (env, staffId, org) => conQuyenMoi(env.DB, staffId, org),
    // LƯỢT GÕ SAI MÃ VÀO TỔ CHỨC (ADR-0213 Đ7.3): parties không import auth — gốc lắp ráp tiêm bộ đếm chống dò của auth (không gian khoá `moi:`, câu dọn riêng).
    luotThuGiu: (env, key, max, ms) => reserveAttempts(env.DB, [{ key, max }], Date.now(), ms),
    luotThuBo: (env, ids) => clearAttempts(env.DB, null, ids),
    // ẨN DANH SỔ PHIÊN (ADR-0126 đ8): parties không import auth / accounts không import parties — gốc lắp ráp tiêm câu của auth và số ngày giữ (chính sách riêng tư) của parties.
    cauAnDanhPhien: (env, staffId, at, by) => anDanhPhienCuaTaiKhoanStatement(env.DB, staffId, at, by),
    // EMAIL ĐĂNG NHẬP (ADR-0259 Đ6, câu 1 = a): parties không import staff — gốc lắp ráp tiêm câu gỡ email đăng nhập của staff vào lô Thực hiện phiếu xoá (khuôn cauAnDanhPhien).
    cauGoEmailDangNhap: (env, staffId) => goEmailDangNhapStatements(env.DB, staffId),
    hanGiuPhienNgay: (env) => hanGiuPhienNgay(env.DB),
    // ẢNH BÀN GIAO (ADR-0232): anh-ban-giao không import van-chuyen / parties — gốc lắp ráp tiêm (khuôn isAssigned). Lô Thực hiện phiếu xoá của parties gộp câu
    // xoá ảnh đã đánh dấu (biến thể 7B, lính gác cùng lô), rồi xoá kho SAU lô.
    taiXeLaiChang: (env, driverPartyId, legId) => taiXeLaiChang(env.DB, driverPartyId, legId),
    soNamGiuAnh: (env) => soNamGiuAnh(env.DB),
    cauXoaAnhTheoPhieu: (env, phieuId, at, by) => cauXoaAnhTheoPhieu(env.DB, phieuId, at, by),
    xoaKhoAnhTheoPhieu: (env, phieuId) => xoaKhoAnhTheoPhieu(env.DB, env.ANH_BAN_GIAO, phieuId),
    // BÊN ĐẶT MÁY CHỦ ÉP (sổ đại lý đợt 1, Task 11 — Ruling 21): `auth` không import `pricing` (không nới ALLOWED_EDGES) — gốc lắp ráp là NƠI DUY NHẤT nối. Chỉ tài khoản giữ quyền Đối tác
    // CÓ hồ sơ mới tốn một truy vấn; mọi người khác trả null ngay (`/api/auth/me` đi qua đây ở MỌI trang). Điều kiện y hệt `benDatChoTaiKhoan` (holdsPartner + hồ sơ mang vai được hưởng).
    // ADR-0213 Đ4.4 (Task 11): đọc qua tư cách mặc định — người có tư cách cá nhân thấy đúng như cũ; người chỉ làm cho tổ chức ⇒ null (chọn tư cách ở form — Task 14).
    benDatCuaToi: async (env, actor) => {
      const t = await tuCachMacDinh(env.DB, actor);
      return t ? { partyId: t.partyId, ten: t.ten } : null;
    },
    tuCachCuaToi: (env, actor) => tuCachCuaToi(env.DB, actor),
    // ADR-0213 Đ5 (Task 12): cờ `quanLyBenDat` và tập tổ chức cho «Đơn của tôi» — CÙNG hàm `laQuanLyCoHieuLuc` với tư cách tổ chức ở trên.
    laQuanLyCuaBen: (env, actor, partyId) => laQuanLyCoHieuLuc(env.DB, actor, partyId),
    // ADR-0213 Đ8.2 (Task 16): chế độ thành viên hiện hành của tổ chức (parties) cho ngoại lệ nháp có tên ở orders — không dòng ⇒ «Soạn và gửi».
    // ADR-0213 Đ5 (Task 16 vòng sửa 1, I-2): người lập (thành viên) còn thay mặt tổ chức — CÙNG `tuCachCuaToi` của Đ3.2; tài khoản ngưng ⇒ false.
    nguoiLapConThayMat: async (env, staffId, org) => {
      const tk = await getStaffAccount(env.DB, staffId);
      return tk !== null && tk.active && (await tuCachCuaToi(env.DB, tk)).some((t) => t.partyId === org && t.laToChuc);
    },
    cheDoThanhVien: async (env, org) => (await tcCheDo(env.DB, org, new Date().toISOString())) ?? "SOAN_VA_GUI",
    toChucToiQuanLy: (env, actor) => toChucToiQuanLy(env.DB, actor),
    // LỌC DANH MỤC FORM LẬP ĐƠN THEO LUẬT BÁN (ADR-0146 Đ4; T9, R-3): `catalog` không import `pricing` — gốc lắp ráp nối. Cùng điều kiện ép bên đặt như dòng trên (bên đặt máy chủ ép);
    // văn phòng / Thực tập không bị ép ⇒ không truy vấn, thấy đủ. Ngày xét = ngày Việt Nam lúc gọi.
    dichVuBiChanChoToi: async (env, actor, codes) => {
      const ben = await tuCachMacDinh(env.DB, actor); // ADR-0213 Đ4.4: bên đang thay mặt (mặc định), không phải staff.partyId
      if (!ben) return new Set<string>();
      return new Set((await kiemLuatBan(env.DB, { bookerPartyId: ben.partyId, catalogCodes: codes, ngay: vnToday(new Date()) })).map((t) => t.catalogCode));
    },
    // DANH MỤC CHO DẤU «TRẢ SAU THEO DỊCH VỤ» (ADR-0178 Đ2, ADR-0230 Đ1): billing không import catalog — gốc lắp ráp nối. Route billing kiểm quyền trước khi gọi.
    danhMucTraSauDichVu: (env) => danhMucChoTraSauDichVu(env.DB, { boDaXoa: true }), // ADR-0238 Phần 3: danh sách / chọn mới bỏ dịch vụ ở Thùng rác; cổng kiemTraSau dưới dùng bản đủ
    // NGƯỜI ĐI KÈM (lời chủ 2026-10-01 — "Chỉ hướng dẫn viên"): van-chuyen không import staff — gốc lắp ráp đọc tài khoản FIELD đang hoạt động, chỉ tên.
    huongDanVien: async (env) => {
      const ds = (await listStaffAccounts(env.DB)).filter((a) => a.active && a.partyId !== null && a.permissions.includes("FIELD"));
      const nhan = await nhanNhanVienTheoId(env.DB, ds.map((a) => a.id));
      return ds.map((a) => ({ partyId: a.partyId!, ten: nhan.get(a.id) ?? "" })).sort((x, y) => x.ten.localeCompare(y.ten, "vi"));
    },
    // GỘP HỒ SƠ (ADR-0068 Đ2, Đ6, Đ8): parties không import orders / dispatch / van-chuyen / billing / staff — gốc lắp ráp là NƠI DUY NHẤT gọi các hàm công bố này.
    gopHoSo: (env) => ({
      // KIỂM "ĐANG BẬN" (Đ2): giữa lúc kiểm này và lô ghi gộp có khe thời gian CHẤP NHẬN ĐƯỢC (không có câu bảo vệ trong lô); lưới an toàn = bất biến
      // kiểm toán R-PTY-MERGE-4 (Task 10) bắt nếu có việc lọt sang hồ sơ phụ.
      viecCua: async (partyId) => {
        const [phuTrachDon, xe] = await Promise.all([soDonDangPhuTrachCua(env.DB, partyId), viecXeCuaNguoi(env.DB, partyId)]);
        return { phuTrachDon, ...xe };
      },
      // ADR-0168 Đ2 mục 6: orders liệt kê đơn của hồ sơ, billing cho biết đơn nào Trả sau còn nợ — gốc lắp ráp ghép (hai module không import nhau).
      donNguoiDat: (partyId) => donCuaNguoiDat(env.DB, partyId),
      // A4 (đợt sửa cuối 02/12; ADR-0238 Đ1): nợ Trả sau vẫn tính đơn đã xoá (chủ C2) nên vẫn chặn gộp, nhưng mã đơn đã xoá thay bằng «Đơn đã xoá» trong câu chặn.
      conNoTraSau: async (partyId) => {
        const don = (await noCuaBenDat(env.DB, partyId)).don;
        const song = await locDonConSong(env.DB, don.map((d) => d.orderId));
        return maHoacNhanDaXoa(don.map((d) => ({ ma: d.maDon, daXoa: !song.has(d.orderId) })));
      },
      // ADR-0188 mục 4(a): hồ sơ phụ có đơn Trả sau đã xác nhận (kể cả hết nợ) ⇒ route gộp hỏi cổng hạn mức của hồ sơ chính.
      donTraSauDaXacNhan: (partyId) => maDonTraSauDaXacNhan(env.DB, partyId),
      // ADR-0181 Đ2 (b): gỡ vai được hưởng cuối cùng (parties, accounts) đóng hạn mức Trả sau trong cùng lô — billing dựng câu, hai module kia không ghi bảng bil_.
      coHanMucTraSauMo: (partyId) => coHanMucTraSauMo(env.DB, partyId),
      cauDongHanMucKhiHetVai: (partyId, at, by) => cauDongHanMucKhiHetVai(env.DB, partyId, at, by),
      cauDoiDon: (tu, sang, at) => cauDoiNguoiDat(env.DB, tu, sang, at),
      laDoiTacTraPhi: (partyId) => benDatHuong(env.DB, partyId), // ADR-0283 Đ1: đơn luật sổ mới chỉ đứng tên đối tác
      soDongNo: (partyId) => soDongNoCuaNguoi(env.DB, partyId),
      soDangNhap: () => soDangNhapTheoHoSo(env.DB),
    }),
    // GỠ VAI ĐƯỢC HƯỞNG CUỐI CÙNG (ADR-0155 C3): parties không import orders / pricing — gốc lắp ráp ghép đơn nháp (orders) với cấp riêng, mức riêng, vai còn lại (pricing).
    viecDoKhiThoiVai: async (env, partyId, vaiConLai) => {
      const [don, gia] = await Promise.all([donChuaXacNhanCua(env.DB, partyId), viecDoKhiThoiVai(env.DB, { partyId, homNay: vnToday(new Date()), vaiConLai })]);
      return { ...don, ...gia };
    },
    // DẤU "ĐÃ NHẬP PHẦN MỀM KẾ TOÁN" (ADR-0060 điều 5): `orders` không đọc bảng bil_ — gốc lắp ráp gọi hàm đọc tập id của billing (lọc + nhãn danh sách đơn).
    nhapKeToanCuaDon: (env, ids) => nhapKeToanCuaDon(env.DB, ids),
    // SỐ ĐÃ THU RÒNG CỦA ĐƠN (ADR-0136 Đ3): `orders` không đọc bảng bil_ — gốc lắp ráp gọi hàm công bố của billing (chặn mở yêu cầu xác nhận khi đơn đã có khoản thu).
    daThuCuaDon: (env, id) => daThuCuaDon(env.DB, id),
    // KHÁCH ĐẶT CỌC TRƯỚC (ADR-0159 Đ1 mục 3; ADR-0024 đ4): `orders` không đọc, không ghi bảng bil_ — billing dựng câu, lô xác nhận của `orders` chạy chung.
    cauCocKhiXacNhan: (env, i) => cauDatCocKhiXacNhan(env.DB, i),
    // PHÍ ĐƯA ĐÓN BÊN ĐẶT TRẢ (ADR-0251 Q2.2): dòng PHI_DUA_DON của bốn lệnh làm phí đổi — billing dựng câu, lô của orders chạy chung.
    cauPhiDonTrenSo: (env, i) => cauPhiDonTrenSo(env.DB, i),
    // TRẢ SAU THEO HẠN MỨC (ADR-0168): `orders` không import `billing` — gốc lắp ráp tiêm cổng hạn mức, câu gác phiên bản và hạn trả / nợ của một đơn.
    // ADR-0230 Đ1: đơn kèm mã dịch vụ ⇒ gốc lắp ráp dựng dòng xét «Trả sau theo dịch vụ» từ danh mục ĐÃ GỘP của catalog (billing không import catalog). Danh mục không đọc được ⇒
    // coi như không đủ điều kiện (phía an toàn về tiền); riêng đơn đã chụp loại SERVICE thì trả null (cổng chặn 503, không đoán «hết đủ điều kiện»).
    kiemTraSau: async (env, i) => {
      const { maDichVu, ...hoi } = i;
      if (!maDichVu) return kiemTraSau(env.DB, hoi);
      const dm = await danhMucChoTraSauDichVu(env.DB).catch(() => null);
      if (dm === null && hoi.coSo === "SERVICE") return null;
      return kiemTraSau(env.DB, { ...hoi, dichVu: dichVuXetTuDanhMuc(maDichVu, dm) });
    },
    cauGacPhienBanTraSau: (env, partyId, version, at) => cauGacPhienBan(env.DB, partyId, version, at),
    traSauCuaDon: (env, id) => traSauCuaDon(env.DB, id),
    // «DUYỆT TRẢ SAU» CHO TỪNG ĐƠN (ADR-0273 Đ1 mục 11): cổng duyệt và công tắc của billing; «đủ vé» của kho vé ghép với hàm công bố `orders.dichVuChoVe` (số khách hiệu lực).
    // `donDuVe` KHÔNG nuốt lỗi thành «đủ»: đọc lỗi ⇒ router trả "khong_doc_duoc" ⇒ lệnh duyệt 503.
    kiemDuyetTraSau: (env, i) => kiemDuyetTraSau(env.DB, i),
    duyetTraSauBat: async (env) => (await chinhSachDuyetHienHanh(env.DB, new Date().toISOString()))?.bat === true,
    // ADR-0278 Đ2 mục 9 (i): «thiếu» kèm mã danh mục các dịch vụ đang thiếu (orders so với cờ «Cần kiểm vé» của chính mình).
    donDuVe: async (env, orderId) => {
      const thieu = await dichVuThieuVe(env.DB, await dichVuChoVe(env.DB, orderId));
      return thieu.length === 0 ? "du" : { thieu: thieu.map((d) => d.catalogCode) };
    },
    doiTacTuGhiDuoc: (env, nguoiLap, ben) => doiTacTuGhiDuoc(env.DB, nguoiLap, ben), // ADR-0246 Đ1: cờ «văn phòng làm thay» của chi tiết đơn (orders không import billing)
    veDaMoCuaDon: (env, id) => veDaMoCuaDon(env.DB, id),
    soVeDaDungTheoDichVu: (env, id) => soVeDaDungTheoDichVu(env.DB, id), // ADR-0175 Đ3 mục 3: chặn giảm số khách dưới số vé đã dùng
    cauChanDuoiSoDaDung: (env, orderId, serviceId, n) => cauChanDuoiSoDaDung(env.DB, orderId, serviceId, n), // câu gác trong lô sửa số khách (đóng cửa sổ đọc–ghi)
    veHangNgoaiDaMoCuaDon: (env, id) => veHangNgoaiDaMoCuaDon(env.DB, id), // ADR-0175 Đ2.6: cổng huỷ Trả sau còn nợ chỉ tính vé hãng ngoài
    // THÙNG RÁC (ADR-0238 Đ3, Đ4; ADR-0164 Đ2): lệnh Xoá đơn của orders hỏi ba điều của module khác — orders không import billing / van-chuyen / ve-dien-tu (khuôn isAssigned).
    donDaCoTien: (env, id) => donDaCoDongTien(env.DB, id),
    xoaHan: lapRapXoaHan, // ADR-0288
    xoaHanLoai: (e, r, sdt) => lapRapXoaHanLoai(e, r, sdt), // ADR-0291
    donConKhachTrenChuyenMo: (env, id) => soKhachTrenChuyenChuaXong(env.DB, id),
    donConVeMo: (env, id) => veDaCapChuaDongCuaDon(env.DB, id),
    donTrongThungRac: (env, id) => donTrongThungRac(env.DB, id), // cổng ghi đơn đã xoá (`chanGhiDonDaXoa` — ADR-0238 Đ1, ADR-0164 Đ4)
    // Hai cổng ghi hồ sơ / tài khoản đã xoá (`chanGhiHoSoDaXoa`, `chanGhiTaiKhoanDaXoa` — ADR-0238 Phần 2, Task 5 Bước 4; ruling 3): hồ sơ theo TẬP (v_pty_party_trash), tài khoản theo dòng mở.
    hoSoTrongThungRac: (env, id) => hoSoTrongThungRac(env.DB, id),
    taiKhoanTrongThungRac: (env, id) => taiKhoanTrongThungRac(env.DB, id),
    // Vòng sửa 1 (I-1): ba câu gác CHƯA CHẠY cùng định nghĩa — route Xoá đặt chúng TRƯỚC câu chèn dòng Thùng rác trong CÙNG lô (`env` = env bọc của lệnh, như cauChanDuoiSoDaDung).
    cauChanKhachTrenChuyen: (env, id) => cauChanXoaKhachTrenChuyen(env.DB, id),
    cauChanVeMo: (env, id) => cauChanXoaVeDaCap(env.DB, id),
    cauChanDonCoTien: (env, id) => cauChanXoaDonCoTien(env.DB, id),
    // XOÁ HỒ SƠ / TÀI KHOẢN (ADR-0238 Phần 2, Task 2): điều kiện chặn và câu gác ghép ở trên (vuongXoaHoSo…) — `env` = env bọc của lệnh (câu gác vào CHÍNH lô Xoá).
    vuongXoaHoSo: (env, id) => vuongXoaHoSo(env.DB, id),
    cauGacXoaHoSo: (env, id) => cauGacXoaHoSo(env.DB, id),
    vuongXoaTaiKhoan: (env, id) => vuongXoaTaiKhoan(env.DB, id),
    cauGacXoaTaiKhoan: (env, id, partyId) => cauGacXoaTaiKhoan(env.DB, id, partyId),
    // XOÁ CẤU HÌNH (ADR-0238 Phần 3, ruling 1): cổng ghi cấu hình đã xoá và điều kiện chặn Xoá ghép ở trên (cauHinhTrongThungRac, vuongXoaCauHinh…) — `env` = env bọc của lệnh.
    cauHinhTrongThungRac: (env, loai, ma) => cauHinhTrongThungRac(env.DB, loai, ma),
    maCauHinhDaXoa: (env, loai) => maCauHinhDaXoa(env.DB, loai),
    vuongXoaCauHinh: (env, loai, ma) => vuongXoaCauHinh(env.DB, loai, ma),
    cauGacXoaCauHinh: (env, loai, ma) => cauGacXoaCauHinh(env.DB, loai, ma),
    // LÔ XOÁ / KHÔI PHỤC TÀI KHOẢN (ADR-0238 Phần 2, Task 3): accounts không import parties / thongbao — gốc lắp ráp tiêm câu chưa chạy (khuôn cauChanDonCoTien). Dòng Thùng rác của hồ sơ
    // gắn tài khoản (`nguon = 'TAI_KHOAN'`) và câu tắt mọi máy nhận tin đẩy (lý do «tai-khoan-doi», cùng lý do của dongBangTin khi tài khoản đổi) đi vào CHÍNH lô của accounts.
    cauHoSoTaiKhoanVaoThungRac: (env, partyId, v) => cauHoSoTaiKhoanVaoThungRac(env.DB, partyId, v),
    cauHoSoTaiKhoanRaThungRac: (env, partyId, v) => cauHoSoTaiKhoanRaThungRac(env.DB, partyId, v),
    cauTatThongBaoTaiKhoan: (env, staffId, at, by) => tatMayStatement(env.DB, staffId, null, "tai-khoan-doi", at, by),
    // Lô Xoá HỒ SƠ: câu gác của staff «hồ sơ vẫn chưa có tài khoản» (parties không đọc bảng staff).
    cauGacHoSoChuaCoTaiKhoan: (env, partyId) => cauGacHoSoChuaCoTaiKhoan(env.DB, partyId),
    // KÊNH THU ĐỐI TÁC (ADR-0178 Đ1): `orders` không import billing — gốc lắp ráp tiêm hàm đọc công tắc «Khách của đối tác trả cho Công ty» (chụp lên đơn lúc lập).
    kenhThuHienTai: (env) => kenhThuHienTai(env.DB),
    // LUẬT SỔ MỚI (ADR-0283 Đ1): cùng khuôn — câu xác nhận của `orders` ghi dấu theo mốc do billing giữ.
    mocSoLuongA: (env) => mocSoLuongAHienHanh(env.DB),
    chanKhaiCocLai: (env, staffId) => chanKhaiCocLai(env.DB, staffId),
    // KHO VÉ ĐIỆN TỬ (ADR-0153 Đ1 mục 4): `orders` và `ve-dien-tu` không import nhau — gốc lắp ráp đọc dịch vụ qua hàm công bố của orders (số khách hiệu lực) rồi đưa sang kho vé.
    // Cấp / cân bằng chạy SAU lô của lệnh và NUỐT lỗi (lệnh đã thắng; thiếu vé là suy ra lúc đọc); câu trả vé khi huỷ nối vào CHÍNH lô huỷ. Log chỉ ghi mã đơn lỗi, không mã vé.
    dichVuChoVe: (env, orderId) => dichVuChoVe(env.DB, orderId),
    tienDonVe: (env, orderId) => tienDonVe(env.DB, orderId),
    soCanThuKhach: (env, orderId) => soCanThuKhach(env.DB, orderId),
    // CHUYỂN CỌC VÀO ĐƠN LUẬT SỔ MỚI (ADR-0284 Đ8 mục 5): billing không đọc số khách đã trả đối tác — gốc lắp ráp lấy từ orders. Đơn luật cũ không có mặt ⇒ 0.
    soKhachTraDoiTac: async (env, orderId) => (await haiSoKhachNhieuDon(env.DB, [orderId])).get(orderId)?.k ?? 0,
    // `chiBaoMa` (cấp bù khi lô vào kho): đơn không còn thiếu ở đúng mã của lô ⇒ không chạy lô giữ vé (lọc dần, vòng sửa 1 I-1); có thiếu thì giữ vé, chỉ báo thiếu mã đó (I-2).
    capVeSauXacNhan: async (env, actor, orderId, chiBaoMa) => {
      try {
        const dichVu = await dichVuChoVe(env.DB, orderId);
        if (chiBaoMa !== undefined) {
          const homNay = vnToday(new Date());
          if (!(await conThieuVe(env.DB, dichVu.filter((d) => d.catalogCode === chiBaoMa && d.ngayDi >= homNay)))) return;
        }
        await capVeChoDon(env.DB, dichVu, actor.id, nhatKyThat(env.DB), new Date().toISOString(), chiBaoMa);
      } catch (e) { console.error("ve_cap_loi", orderId, e instanceof Error ? e.name : "loi"); }
      await chupHanSauGiuVe(env, actor, orderId);
    },
    // Cờ câu bảo vệ «vé vừa mở» (ADR-0170 Đ3; kế hoạch 2026-11-05 Task 2): người giữ quyền Đối tác HOẶC cổng huỷ Trả sau đòi. Có cờ (lô huỷ) mà soạn lỗi thì trả null — nơi gọi
    // trả 503 và KHÔNG chạy lô (Task 5 việc B; trước đó NÉM ra 500 thô). Nuốt lỗi ở đây sẽ bỏ mất câu bảo vệ (mở cửa); không cờ thì nuốt như cũ (thiếu câu trả vé chỉ để lại
    // vé giữ thừa, suy ra lúc đọc). RUT_XAC_NHAN không mang câu bảo vệ nên không bao giờ null.
    // ADR-0175 Đ2.6: câu bảo vệ tách theo mục đích — người giữ quyền Đối tác: mọi loại vé (ADR-0170 Đ3); cổng huỷ Trả sau còn nợ của văn phòng: chỉ vé hãng ngoài (ADR-0168 Đ3 mục 3).
    traVeKhiHuy: async (env, actor, orderId, lyDo, chanVeDaMoTraSau) => {
      const chan = holdsPartner(actor) ? "MOI_VE" : chanVeDaMoTraSau ? "HANG_NGOAI" : null;
      // ADR-0175 Đ3 mục 3: lỗi soạn câu trả vé KHÔNG được làm mất câu chặn «vé đã dùng» (nuốt lỗi mà bỏ câu này là mở cửa huỷ đơn đã quét) — câu chặn dựng riêng, không đọc DB.
      try { return await soanTraVeKhiHuy(env.DB, { orderId, lyDo, by: actor.id, at: new Date().toISOString(), homNay: vnToday(new Date()), chan }, nhatKyThat(env.DB)); } catch (e) { console.error("ve_tra_loi", orderId, e instanceof Error ? e.name : "loi"); return chan !== null && lyDo === "DON_HUY" ? null : [cauChanVeDaDung(env.DB, orderId)]; }
    },
    canBangVeSauSuaKhach: async (env, actor, orderId) => {
      try { await canBangVeTheoSoKhach(env.DB, await dichVuChoVe(env.DB, orderId), actor.id, nhatKyThat(env.DB), new Date().toISOString(), vnToday(new Date())); } catch (e) { console.error("ve_can_bang_loi", orderId, e instanceof Error ? e.name : "loi"); }
      await chupHanSauGiuVe(env, actor, orderId);
    },
    // DIỆN ĐỐI TÁC CỦA ĐƠN (ADR-0175 Đ2.4): kho vé không đọc orders — gốc lắp ráp gọi hàm công bố; router bọc lỗi thành null (diện đối tác).
    dienDoiTacCuaDon: (env, orderId) => dienDoiTacCuaDon(env.DB, orderId),
    // QUÉT VÉ (ADR-0175 Đ3): `ve-dien-tu` không import orders — gốc lắp ráp đọc dữ kiện hẹp của dòng dịch vụ rồi tự hỏi quyền của NGƯỜI QUÉT trên đơn đó: mã đơn chỉ khi `order.view`, cờ tiền theo `money.view`.
    donChoQuet: async (env, actor, orderId, serviceId) => {
      const d = await donChoQuet(env.DB, orderId, serviceId);
      if (!d) return null;
      const ctx = { ownerId: d.ownerId, assigned: await isOrderHandler(env.DB, actor.id, orderId) };
      return { trangThai: d.trangThai, ngayDi: d.ngayDi, soKhachHieuLuc: d.soKhachHieuLuc, maDon: can(actor, "order.view", ctx) ? d.maDon : null, xemTien: can(actor, "money.view", ctx) };
    },
    // ĐỐI CHIẾU KHÁCH THỰC TẾ (ADR-0175 §2.7): `ve-dien-tu` không import orders — orders cho dịch vụ đã xác nhận của một ngày; route đã hỏi `can(ve.doi-chieu.view)`.
    dichVuChoDoiChieu: (env, ngay) => dichVuChoDoiChieu(env.DB, ngay),
    // CẤP BÙ KHI LÔ VÀO KHO (ADR-0175 Đ1.5a): orders cho tối đa `toiDa` ứng viên (đơn đã xác nhận có dòng mã đó, ngày đi chưa qua, gần trước) — một câu; kho vé lọc «còn thiếu»
    // dần trong vòng lặp của route (vòng sửa 1 I-1: trước đây lọc trước cả 200 đơn, ~5 câu mỗi đơn, vượt trần câu D1).
    donChoCapBu: async (env, code, toiDa) => {
      const ids = await donXacNhanTheoMa(env.DB, code, vnToday(new Date()), toiDa + 1);
      return { ids: ids.slice(0, toiDa), conNua: ids.length > toiDa };
    },
    // «ĐÃ CHỤP CHƯA» (ADR-0148 Đ1): pricing không đọc bảng ord_, không phụ thuộc orders — gốc lắp ráp là NƠI DUY NHẤT gọi hàm công bố của orders (bài siết architecture.test.ts).
    hoiDaChup: (env, q) => ngayChupGanNhat(env.DB, q),
    // ADR-0220 Đ5: catalog không đọc bảng đơn — gốc lắp ráp tiêm con số đơn đã xác nhận trong khoảng ngày.
    demDonTrongKhoangNgay: (env, q) => demDonXacNhanTheoMaVaNgay(env.DB, q.codes, q.tuNgay, q.denNgay),
    // LỚP CHỐNG GHI TRÙNG (ADR-0094 đ2): router không import module — gốc lắp ráp tiêm phần của `lan-gui` (vân tay HMAC, tra / chèn / cập nhật vé).
    lanGui: lanGuiNoi,
  },
};
const app = createApp(APP_OPTIONS);

/**
 * CHỈ khung thử (`tests/audit/harness.mjs`) gọi: dựng CÙNG ứng dụng với vài hàm tiêm GHI ĐÈ (vd mốc giả cho bài KHÔNG kiểm mốc — Ruling N-9 (iii); bỏ
 * `mocToiThieu` cho bài TC-26). Không đọc env / binding nào: mã chạy thật (`export default` dưới) luôn dùng APP_OPTIONS nguyên vẹn — không có công tắc lách
 * được từ production.
 */
export function taoAppChoKhungThu(ghiDe: Partial<AppOptions["injected"]>): ReturnType<typeof createApp> {
  return createApp({ ...APP_OPTIONS, injected: { ...APP_OPTIONS.injected, ...ghiDe } });
}

export default {
  // BẢN DÙNG THỬ (ADR-0223): chỉ khi BAN_DUNG_THU = "bat" mới qua cửa vào riêng; bản chính thức và Development đi thẳng router như cũ.
  fetch: (request: Request, env: Env, ctx: ExecutionContext) => (laBanDungThu(env) ? fetchBanDungThu(request, env, ctx, app.fetch) : app.fetch(request, env, ctx)),
  // Cron Trigger (wrangler.jsonc "triggers.crons"): dọn ảnh vé còn ở hàng chờ xoá (ADR-0156); nhắc hạn trả sau (ADR-0173 Đ3 mục 2); dọn phiếu đăng ký (ADR-0208 Đ8).
  async scheduled(event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    // BẢN DÙNG THỬ (ADR-0223 Đ2): đúng mốc giờ chẵn giờ VN thì làm sạch TRƯỚC, các việc dưới (dọn ảnh vé…) chạy trên dữ liệu mới. Bản khác: hàm trả về ngay.
    if (laBanDungThu(env)) await lamMoiNeuDenMoc(env, event.scheduledTime).catch((e: unknown) => console.error(JSON.stringify({ level: "error", event: "ban_dung_thu_lam_moi", message: e instanceof Error ? e.message : String(e) })));
    // Đợt 2 sau kiểm toán: gom kết quả năm việc — việc hỏng vẫn log; lượt 7 giờ sáng giờ VN gửi MỘT thư liệt kê việc đang hỏng (src/bao-loi-dinh-gio.ts).
    const viec = {
      // ADR-0242 Đ1.2: Cron thôi đồng bộ danh mục từ Google Sheet (Nền tảng là nguồn duy nhất).
      "don-anh-ve": donHangChoXoaVe(env),
      "don-tep-xoa-han": donTepXoaHan(env), // ADR-0288 Đ3 mục 5: tệp ảnh của đơn đã xoá hẳn mà lần gỡ ngay sau lô chưa xong
      "nhac-han-tra-sau": nhacHanTraSauAnToan(env),
      "don-phieu-dang-ky": donPhieuDangKyDinhGio(env), // ADR-0208 Đ8 (đợt 1 Task 9): tác nhân dọn phiếu đăng ký
      "tinh-han-khi-du-ve": chupHanChoVeAnToan(env, hoiVeChoHan(env)), // ADR-0278 Đ2 mục 4, Đ3: lượt bắt bù hạn trả của đơn duyệt lúc chờ vé (tác nhân TINH_HAN_KHI_DU_VE)
      "soat-tien": soatTienHangNgay(env, event.scheduledTime, { kiem: CHECKS, demViPham }), // Đợt 2 sau kiểm toán: chỉ lượt 7 giờ sáng giờ VN; chỉ đọc, thư khi lệch; lượt soát hỏng ⇒ vào thư lỗi
    } as const;
    for (const p of Object.values(viec)) ctx.waitUntil(p.catch(() => undefined)); // lỗi được baoLoiDinhGio log; không để lời từ chối trôi
    ctx.waitUntil(baoLoiDinhGio(env as unknown as Record<string, unknown>, event.scheduledTime, viec)); // hai địa chỉ thư là bí mật, không có trong kiểu Env (như mailConfig của feedback)
  },
} satisfies ExportedHandler<Env>;
