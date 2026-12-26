import { CHIP_CHUA_CHON_DON, KHONG_DUA_DON, nhanDuaDonTrangDon } from "../src/shared/dong-gap-the";
import { dungChiDan, loiXoaCoChiDan } from "./chi-dan-xoa";
import { dongChiDan } from "../src/shared/chi-dan-vuong-xoa";
import { CHINH_SACH_DAY_DU, taiChinhSach, type ChinhSachUi } from "./chinh-sach-giao-dien";
import { ApiError, api, vuaLamBoiTabNay, type Api, type AuditEntry, type Order, type Staff } from "./api";
import { nhanSoKhaiCho } from "../src/shared/dat-coc-truoc";
import { nhanHinhThucDon } from "../src/shared/han-muc-tra-sau-hien-thi";
import { NHAN_TRA_LUC_CHECKIN, nhacHinhThucCheckin } from "../src/shared/tra-luc-checkin";
import { dongTraSauDon } from "./an-han-tra-sau";
import { dongTheoDuyet, nutDuyetTraSau } from "./duyet-tra-sau";
import { renderBanner } from "./banner";
import { openBookerSheet } from "./booker-sheet";
import { openConfirmationDialog } from "./confirmation-dialog";
import { byId, h, replaceChildren } from "./dom";
import { cap, dauTrang, haiCot, khoi as khoiKhung, thanhDay, thanhNut, thanhViec } from "./khung";
import { CAU_BIEN_LAI_BAT_BUOC, NHAN_O_BIEN_LAI, NHAN_XEM_BIEN_LAI, canBienLai, cauTrangThaiBienLai, duongBienLai } from "../src/shared/bien-lai";
import { ACCEPT_ANH_PDF, chuanBiBienLai } from "./thu-nho-anh";
import { cauTienDangGiu, cauXacNhanDaNhan, duocHuyKhoanSo, ghiSoNoiBo, dongDangGiuHien, hienNutSuaKhoanThu } from "../src/shared/nut-khoan-thu";
import { cauConLaiGhiThu, cauLechConLai, soTienDienSan } from "../src/shared/so-tien-ghi-thu";
import { METHOD_LABEL, actionLabel, dateTime, ngayNganHomNay, parseMoney, trangThaiHienThi, vnd } from "./format";
import { regroupMoney, setMoneyValue } from "./money-input";
import { hoiXacNhan, moBangTruot } from "./bang-truot";
import { guiCoCanhBaoTrung } from "./canh-bao-trung";
import { oMaGiaoDich } from "./o-ma-giao-dich";
import { openHandlerSheet } from "./handler-sheet";
import { banHangDaLuu, banHangFailure, banHangTrang } from "../src/shared/ban-hang-view";
import { icon } from "./icons";
import { huyHieuTrangThai } from "./huy-hieu-don";
import { suKienVeDon, taoBoLamMoi } from "./lam-moi-logic";
import { renderServices } from "./order-services";
import { initAnhBanGiao } from "./anh-ban-giao";
import { goiSom } from "./goi-som";
import { taoKhoiGap } from "./khoi-gap";
import { layKhungNho } from "./khung-nho";
import { luuHoacChiaSe } from "./luu-anh";
import { dungAnhQr, veMaQr } from "./qr-ve";
import { TRANG } from "../src/shared/muc-giao-dien";
import { homeRedirect } from "../src/shared/start-page";
import { initShell, setBarTitle } from "./shell";
import { trangThaiToanTrang } from "./trang-thai-he-thong";
import { openTripSheet } from "./trip-sheet";
import { khoiCanhBaoMoc, khoiNhanDatGap } from "./dat-gap-ui";
import { khoiNhapKeToan } from "./nhap-ke-toan-ui";
import type { DiemChon } from "./khoi-dua-don";
import { openSheetDuaDon } from "./sheet-dua-don";
import { openSheetHanhKhach } from "./sheet-hanh-khach";
import { openSheetSoKhach } from "./sheet-so-khach";
import { canhBaoQuaTen } from "../src/shared/hanh-khach";
import { CAU_CAN_NOI_TRA, canhBaoXacNhan, cauThieuTen, laCauThieuTen, thieuNoiTra } from "../src/shared/canh-bao-xac-nhan";
import { dongChuyenKhoan, dongThongTinQr } from "../src/shared/qr-thong-tin";
import { PAX_LABEL } from "../src/shared/order-lines";
import { CHIEU_LABEL } from "../src/shared/chang-dua-don";
import { CAU_VAN_PHONG_DIEN_NOI_DON, laNoiDonTam, nhanNoiDon } from "../src/shared/noi-don-tam";
import { CHU_MIEN_PHI, TEN_PHI_DUA_DON, dongPhiTrenDon } from "../src/shared/phi-don-hien-thi";
import { nhanCamKet } from "../src/shared/cam-ket-xe";
import { can, canAccessOrders, holdsPartner, seesOnlyAssignedOrders } from "../src/shared/permissions";
import { anTienNhapNguoiKhac } from "../src/shared/tu-cach-hien-thi";
import { CAU_NHAC_NOP_TIEN, CAU_PHIEU_CHUA_XAC_NHAN, NHAN_DA_TRA_LAI, chuThieuMuc, doiTacPhaiXuLy, TEN_PHIEU_CONG_NO, cauMayGhiKhachDaTra, dongDaThu, laTaiKhoanDoiTac, soCanChuyen, soVuotCongNo } from "../src/shared/cong-no-dai-ly";
import { nhanNoDoiTac } from "../src/shared/nhan-no-doi-tac";
import { khoiKhoanNop } from "./khoan-nop-ui";
import { GHI_CHU_HUY_TOI_DA, NHOM_HUY_NHAN, luaChonLyDo, nhanNhomHuy } from "../src/shared/ly-do-huy";
import { nhanTienDaTra as nhanTienLuat } from "../src/shared/nhan-tien";
import { ngayDayDu } from "../src/shared/vn-date";
import { cauNhacKhoan, quaHanDoiChieu, soNgayCho } from "../src/shared/doi-chieu-hien-thi";
import { NHAN_O_THU_CHO, cauThayFormGhiThu, hinhThucChoPhep, luaChonNguoiThuSoKeToan, cauBenKiaDaNhan, cauCanhBaoGiamGia, cauCanhBaoGiamGiaDoiTac, cauChoKeToan, laBenKia, luaChonNguoiThu, luaChonThuCho, lyDoCanTaiLai, nguoiThuTuGiaTri, oThuCho } from "../src/shared/ben-kia-hien-thi";
import { boSoNoTrongCau } from "../src/shared/an-gia-hdv";
import { cauMoc, changDuoiMoc, tomTatChanXacNhan, type ChangCanDatGap } from "../src/shared/dat-gap-hien-thi";
import { NO_BOOKER_VALUE } from "../src/shared/booker";
import { CHU_DA_CO_DOI_TAC } from "../src/shared/o-doi-tac";
import { CAU_CHO_CAI_MUC, chuTongGiaDaiLy, chuTraCongTy, coODatQuaDoiTac, coXemNguoiBan, coXemPhanDoiTac, duocGhiTay, hienPhiBenDat, nhanBenDat, traDoiTacTheoSo } from "../src/shared/phan-doi-tac-hien-thi";
import { NHAN_TRA_CONG_TY } from "../src/shared/tinh-thu-hien-thi";
import { initPhanDoiTac } from "./phan-doi-tac";
import { initVeDon } from "./ve-don";
import { handlerControls, handlerFailure, handlerSaved, hoiDuocNguoiPhuTrach, nguoiPhuTrachTuPhien, nhanChoNhan } from "../src/shared/handler-view";
import { tuChoiQuaMuon } from "../src/shared/trip-rules";
import { vnToday } from "../src/shared/vn-date";
import { moHopTuChoi } from "./tu-choi-sheet";
import { HANDLER_HIDDEN } from "../src/shared/order-confirmation";
import { LOI_409_KHONG_CU, banner, classifyOrderError, type Banner } from "../src/shared/order-errors";
import { cauDongBoChuyen } from "../src/shared/dong-bo-chuyen-cau";
import { banHangSuaDuoc, cauChuaCoNgay, cauKhoaXacNhan, donDaDong, khongQuyenSuaText, orderActions, soKhachDon, suaChuyenDuoc, suaKhachDuoc, type ChoXacNhan } from "../src/shared/order-view";
import { bangXacNhanDon, daiChoXacNhan, nutGuiDon, nutGuiXacNhan, nutRutLai, type BoiCanhXacNhan } from "./xac-nhan-don-ui";
import { nutThanhVien, nutTraLai } from "./thanh-vien-don-ui";
import { cauLoiGuiDon } from "../src/shared/xac-nhan-hien-thi";
import { CAU_BAO_GUI_DON } from "../src/shared/gui-don-cau-bao";
import { CHUA_XEP_XE, dongXeTrenDon, duocXemXeTrenDon } from "../src/shared/xe-tren-don";
import { canhBaoGiamGiaVuot, duocSuaSoKhachVanPhong, nguonBangSuaSoKhach } from "../src/shared/so-khach-van-phong";
import { cauNhacSoKhach, daiSauSuaSoKhach, dongLichSuHienThi, type DongLichSuHienThi } from "../src/shared/so-khach-hien-thi";
import type { MoneyEditSource } from "../src/shared/viec-cua-toi";
import type { SuKienDon } from "../src/shared/bang-tin";
import { CAU_DON_DA_MO_VE, CAU_DON_DA_MO_VE_SUA_KHACH } from "../src/shared/chan-doi-tac-huy";
import { CAU_TU_CHOI_XOA, luatDonCoTienApCho, quyenXoaDon } from "../src/shared/quyen-xoa";
import { CAU_HOI_XOA } from "../src/shared/thung-rac";
import { CAU_HUY_TRUOC_KHI_XOA_LE, LY_DO_BO_LUOT_KHI_XOA_LE, cauKetQuaXoaLe, chayXoaNhieu, thanLenhHuyXoaLe } from "../src/shared/xoa-nhieu";
import { boLuotCuaDon } from "./bo-luot-don";
import { hopCoLyDo } from "./hop-ly-do";
import { nutViecDong } from "./viec-dong";
import { hienBoLocDiemDen } from "../src/shared/diem-den";
import { layDiemDen } from "./diem-den-tai";
import { layTienKhach, nhomTienKhach, veCanThu, type TienKhachDon } from "./tien-khach-don";
import { NHAN_KHACH_DA_TRA_DOI_TAC, NHAN_NHO_THU_HO, NUT_SUA_TIEN_KHACH, oSaiTienKhach } from "../src/shared/tien-khach";
import { NHAN_CHO_KE_TOAN, cauKhongThuThem, cauSauHoanKhach, chiThaySoCanThu } from "../src/shared/can-thu-khach";
import { cauCanThuGhiThu, cauLechCanThu } from "../src/shared/so-tien-ghi-thu";
import { CHU_SO_MOI, NHAN_NO_LAI_DOI_TAC, NUT_XAC_NHAN_TIEN_MAT } from "../src/shared/so-luong-a-chu";

const id = new URLSearchParams(location.search).get("id");
const bannerEl = byId("error");
const root = byId("order");
// Khung gốc (ADR-0222, khuôn Chi tiết): hai thanh của trang do mã dựng; `render` đặt chúng vào #order theo THỨ TỰ CỦA ĐIỆN THOẠI.
// `actions` = thanh việc (vùng nội dung từ 560 thì tệp kiểu đưa nó lên đầu trang; việc ít dùng nằm trong «⋯» ở cuối thanh, kể cả ở điện thoại — kế hoạch 2026-12-05
// lô 2, CT-2); `sendEl` = thanh dính đáy của điện thoại.
const actions = thanhViec({ id: "actions", "data-len-dau": "" });
const sendEl = thanhDay({ id: "send" });
let current: Order | null = null;
/** Khối «Lịch sử» đang mở hay đóng — giữ qua các lần trang tự vẽ lại (Bảng tin). */
let lichSuMo = false;
/** ADR-0195: chính sách ẩn hiển thị của màn «Chi tiết đơn» cho người đang xem — CHỈ ẩn trên màn này (dữ liệu vẫn có trong API, biên nhận / ảnh xác nhận không theo). Lỗi tải ⇒ hiện đủ. */
let chinhSach: ChinhSachUi = CHINH_SACH_DAY_DU;
const anChiTiet = (truong: string): boolean => chinhSach.an("chi-tiet-don", truong);
let staff: Staff | null = null; // gán sau `initShell()`; các hàm dưới chỉ chạy sau đó
/** Mốc tối thiểu đang hiệu lực (phút) từ GET /api/orders/:id (ADR-0049 I31); null = chưa có chính sách (máy chủ trả 503 lúc xác nhận). */
let mocPhut: number | null = null;
/** ADR-0136: khối bước xác nhận do máy chủ gửi kèm chi tiết đơn (null = đơn không phải nháp / người xem không liên quan; undefined → máy chủ cũ coi như null). */
let xacNhan: Api.XacNhanTrenDonDto | null = null;
/** ADR-0213 Đ8 (Task 17): nháp thành viên tổ chức — chỉ người lập (thành viên) và người quản lý đang thay nháp nhận; null = không phải. */
let thanhVien: Api.ThanhVienTrenDonDto | null = null;
/** Tiền của đơn từ billing (`GET /api/orders/:id/payments` — sổ tiền lượt 1); null = chưa tải được / không được xem (khối tiền hiện "—", không đoán). */
let tien: Api.OrderPaymentsResponse | null = null;
/** `tien` là null vì người xem KHÔNG ĐƯỢC xem tiền của đơn (máy chủ 403 / 404), không phải vì lỗi tải: thẻ bỏ dòng số thay vì ghi «Chưa tải được» (chủ dự án 26/12/2026). */
let tienKhongDuocXem = false;
/** Tiền của KHÁCH ở đơn theo luật sổ mới (ADR-0284 Đ7); null = đơn luật cũ hoặc nháp, thẻ «Thanh toán» giữ các dòng như trước; undefined = đơn luật mới mà chưa tải được. */
let tienKhach: TienKhachDon = null;
/** Đơn theo luật sổ mới đã rời nháp: tiền của khách tách khỏi số đối tác nợ. */
const luatSoMoi = (order: Order): boolean => order.soLuongA === true && order.status !== "draft";
/** Hướng dẫn viên ở đơn đó: chỉ thấy số cần thu (luật thuần `chiThaySoCanThu`). */
/** MỘT chỗ hỏi vai «chỉ xem đơn được giao» (hướng dẫn viên) của trang đơn; ba nơi dùng: `chiCanThuCua`, thẻ Thanh toán (ADR-0295 Đ-C1), nút «Biên lai khách lẻ» (Đ-F3). */
const chiXemDonDuocGiao = (): boolean => seesOnlyAssignedOrders(staff!);
const chiCanThuCua = (order: Order): boolean => chiThaySoCanThu(order, chiXemDonDuocGiao());
/** Mở form "Nhập khoản thu" có điền sẵn số tiền (nút "Khách đã chuyển khoản" của bảng QR). null khi người xem không ghi thu được đơn này. */
let moGhiThu: ((soTien: number) => void) | null = null;
/** Xe chở từng chặng (ADR-0059, route của van-chuyen); null = không được xem / chưa tải được — KHÔNG hiện khối (không nói "Chưa xếp xe" khi không biết). */
let xeDon: Api.XeCuaDonResponse | null = null;
/** Dấu "đã nhập phần mềm kế toán" (ADR-0060, route billing); null = không được xem / chưa tải được — ẩn khối. */
let nhapKt: Api.NhapKeToanResponse | null = null;
/** Danh sách hành khách (ADR-0047 A2, `GET /passengers`); null = chưa tải được — ẩn khối "Hành khách", bỏ cảnh báo thiếu tên (không đoán). */
let khachDon: Api.PassengerListResponse | null = null;
/** Loại khách văn phòng sửa được sau xác nhận (ADR-0063 D1) — máy chủ gửi kèm đơn; `null` = không có nút "Sửa số khách dịch vụ". */
let suaSoKhach: Api.SuaSoKhachDichVuDto[] | null = null;
/** Câu nhắc khuyến mại màu đỏ (ADR-0114 D1) — máy chủ gửi kèm đơn, luôn có mặt (câu hoặc `null`); giao diện KHÔNG tự tính gì về giảm giá, chỉ hiện đúng chữ này. */
let canhBaoKhuyenMai: string | null = null;
/** Sổ đại lý đợt 2 (Task 7, ADR-0079 điều 8 gạch 3): giảm giá hiệu lực vượt tổng hoa hồng sau xác nhận — máy chủ gửi `canhBaoGiamGia`; không chặn, chỉ cảnh báo. */
let canhBaoGiamGia: { vuot: number } | null = null;
/** Lịch sử số khách đủ dòng (ADR-0114 D2); `null` = người xem không có `order.history.view`. Khối chỉ hiện khi đơn đã có ít nhất một lần sửa (`dongLichSuHienThi`). */
let lichSuSoKhach: Api.DongLichSuSoKhachDto[] | null = null;

// Biểu mẫu lập đơn "Ghi đặt gấp" (ADR-0049 R-P15) tự lưu nháp rồi gọi lệnh đặt gấp; lệnh đó hỏng thì chuyển tới đây kèm `datgap=loi` — báo một lần, bỏ tham số
// NGAY (như `moi`) để tải lại trang không báo lại.
let baoDatGapLoi = new URLSearchParams(location.search).get("datgap") === "loi";
if (baoDatGapLoi) {
  const url = new URL(location.href);
  url.searchParams.delete("datgap");
  history.replaceState(history.state, "", url.pathname + url.search + url.hash);
}

// Form lập đơn MỚI chuyển tới `/order?id=…&moi=1`. Trước đây tham số này bật hộp «Ảnh gửi khách» một lần; từ lần nhập PR 14 của kho nhóm (26/12/2026) hộp KHÔNG còn tự mở: người dùng tự bấm
// «Biên lai khách lẻ». Vẫn bỏ `moi` khỏi URL để địa chỉ trang đơn gọn (form và liên kết cũ còn gửi tham số này).
if (new URLSearchParams(location.search).get("moi") === "1") {
  const url = new URL(location.href);
  url.searchParams.delete("moi");
  history.replaceState(history.state, "", url.pathname + url.search + url.hash);
}

// ADR-0271 Đ2: nút ở danh sách đơn của đối tác chuyển tới `/order?phieu=1&id=…` — bật phiếu công nợ một lần sau lần tải đầu. Bỏ khỏi URL NGAY như `moi`.
let tuMoPhieu = new URLSearchParams(location.search).get("phieu") === "1";
if (tuMoPhieu) {
  const url = new URL(location.href);
  url.searchParams.delete("phieu");
  history.replaceState(history.state, "", url.pathname + url.search + url.hash);
}

// Form lập đơn của người giữ quyền Đối tác chuyển tới `/order?id=…&gui=A|B` (đã Gửi đơn; MỘT chữ cái nhánh) hoặc `&guiloi=1` (đã lưu nháp nhưng Gửi đơn hỏng; câu máy chủ ở sessionStorage). Bỏ khỏi URL NGAY.
const thamSoGui: { nhanh: "A" | "B" | null; loi: boolean } = (() => {
  const p = new URLSearchParams(location.search);
  const nhanh = p.get("gui");
  const loi = p.get("guiloi") === "1";
  if (nhanh !== null || loi) {
    const url = new URL(location.href);
    url.searchParams.delete("gui");
    url.searchParams.delete("guiloi");
    history.replaceState(history.state, "", url.pathname + url.search + url.hash);
  }
  return { nhanh: nhanh === "A" || nhanh === "B" ? nhanh : null, loi };
})();
/** Đ11: ảnh XÁC NHẬN ĐƠN DỊCH VỤ có hay chưa — đơn nháp đang chờ hoặc thuộc diện phải gửi xác nhận thì CHƯA; còn lại (đã xác nhận, nháp thường) có. */
const anhXacNhanLuc = (): boolean => current?.status !== "draft" || !(xacNhan && (xacNhan.yeuCau !== null || xacNhan.canXacNhan));
/** Tải lại đơn rồi hiện một dòng báo (sau Gửi xác nhận / Rút lại / quyết định). */
async function lamMoiSauBuoc(thongBao?: { tone: "success" | "info"; text: string }): Promise<void> {
  await load();
  if (thongBao) show(banner("info", thongBao.text));
}

/** Nút «Biên lai khách lẻ» có hai bản (thanh việc ở máy tính, thanh dính đáy ở điện thoại): trả bản đang hiện. */
const sendButton = (): HTMLButtonElement | null => [...root.querySelectorAll<HTMLButtonElement>('[data-action="send-confirmation"]')].find((b) => b.getClientRects().length > 0) ?? null;
/** Ảnh xác nhận gửi khách của đơn đang xem (mọi trạng thái, mọi người xem được đơn — ảnh chỉ in lại dữ liệu họ đã thấy). */
function openConfirmation(): void {
  if (current && staff) openConfirmationDialog({ order: current, viewer: staff, opener: sendButton });
}

/** `null` ẩn banner. Liên kết "Sửa" của banner incomplete_trip mở form ĐÚNG thẻ (`?focus=`, Task 7). */
function show(b: Banner | null): void {
  renderBanner(bannerEl, b, {
    reloadOrder: () => void load(),
    reloadPage: () => location.reload(),
    editHref: (serviceId) => `/order-form?id=${encodeURIComponent(id!)}&focus=${encodeURIComponent(serviceId)}`,
  });
}

/**
 * Sau lệnh đơn nối máy đồng bộ chuyến (ADR-0104 Đ2, kế hoạch §8): có câu nhắc (xe đang chạy → "Báo huỷ"; cập nhật tay) thì dải VÀNG mang câu đó thay dải xanh
 * "đã lưu"; không có thì dải xanh như cũ (`xong` null = không dải xanh). `them` = dòng vàng sẵn có của lệnh (vd tổng tiền âm). Tải lại lỗi thì giữ banner lỗi.
 * `tone` (mặc định vàng): ADR-0114 D1 — lệnh sửa số khách đổi sang ĐỎ khi có câu nhắc khuyến mại; các nơi gọi khác không truyền nên không đổi.
 */
function baoSauLenh(xong: string, xanh: string | null, dongBo: readonly (Api.DongBoChuyenDto | undefined)[], them: readonly string[] = [], tone: "warning" | "danger" = "warning"): void {
  if (!bannerEl.hidden) return;
  const cau = [...them, ...cauDongBoChuyen(dongBo)];
  if (cau.length > 0) show(banner(tone, xong, { lines: cau.map((text) => ({ text })) }));
  else if (xanh !== null) show(banner("info", xanh));
}

/** Lỗi của máy chủ → banner theo ma trận đặc tả 5.2 (incomplete_trip có danh sách thiếu); lỗi mạng → câu chung. */
function errorBanner(err: unknown): Banner {
  if (!(err instanceof ApiError)) return banner("danger", "Không kết nối được máy chủ.");
  const b = classifyOrderError(
    { status: err.status, code: err.code, message: err.message, details: err.details },
    { serviceNames: current?.services.map((s) => s.name) ?? [], formatMoney: vnd, tenChang, mocPhut },
  );
  // 409 ở trang đơn (vd invalid_transition: đơn vừa đổi trạng thái ở nơi khác) phải có nút "Tải lại đơn" — PWA standalone không có tải lại của trình duyệt.
  // Trừ incomplete_trip: banner đó đã có liên kết "Sửa" tới đúng dịch vụ và ma trận đặc tả 5.2 ghi cột Hành động là "—" (stale đã có reload_order sẵn).
  // Trừ lỗi mã giao dịch (`bank_txn_*`, ADR-0092 Đ6): tải lại đơn xoá form đang nhập và số thực chuyển điền sẵn từ lần 409 — Kế toán cần sửa ngay tại form đó.
  // Trừ lỗi nghiệp vụ người dùng sửa tại chỗ (`LOI_409_KHONG_CU`, vd thieu_nguoi_lon — ADR-0114 D3): màn hình không cũ, câu máy chủ gửi đã nói việc cần làm.
  return b.action === "none" && err.status === 409 && err.code !== "incomplete_trip" && !err.code.startsWith("bank_txn_") && !LOI_409_KHONG_CU.has(err.code) ? { ...b, action: "reload_order" } : b;
}

/** Hiện banner lỗi của một thao tác ngay trong thẻ (form xác nhận / ghi khoản thu) và đưa nó vào tầm nhìn: banner nằm đầu trang, ngoài màn hình điện thoại khi người dùng đang ở thẻ Thanh toán. */
function hienLoiTaiCho(b: Banner): void {
  show(b);
  bannerEl.scrollIntoView({ block: "nearest" });
}

/** "Chiều đi · <dịch vụ>" của một chặng của đơn đang xem (dòng banner 409 `short_notice_required`). */
function tenChang(legId: string): string | null {
  for (const s of current?.services ?? []) {
    const l = s.legs.find((x) => x.id === legId);
    if (l) return `${CHIEU_LABEL[l.direction]} · ${s.name}`;
  }
  return null;
}

/**
 * Khối V12 dưới thông tin chuyến của một dịch vụ (bản vẽ 07): nhãn "Đặt gấp — …" của chặng đã đặt gấp (theo khoá có trong DTO — chủ H4) và dải cảnh báo dưới mốc
 * của chặng đơn NHÁP còn phải đặt gấp; người có ô order.leg.short_notice có nút "Đặt gấp" (route POST …/legs/:legId/short-notice).
 */
/**
 * ADR-0059: khối "Xe đón" dưới thông tin chuyến của một dịch vụ — mỗi chặng: "Xe … · Tài xế … · n khách · <trạng thái>" (chặng chia nhiều xe → nhiều dòng), chặng
 * chưa xếp → "Chưa xếp xe". Chỉ khi đã tải được `xeDon` (người không đủ quyền không gọi route — `duocXemXeTrenDon`).
 */
function khoiXe(order: Order, serviceId: string): HTMLElement | null {
  const s = order.services.find((x) => x.id === serviceId);
  if (!s || !xeDon || s.legs.length === 0) return null;
  const nhieuChang = s.legs.length > 1;
  const dong: HTMLElement[] = [];
  for (const l of s.legs) {
    const c = xeDon.chang.find((x) => x.legId === l.id);
    if (!c) continue;
    const nhan = nhieuChang ? `Xe đón · ${CHIEU_LABEL[l.direction]}` : "Xe đón";
    if (c.xe.length === 0 && order.status !== "cancelled" && !order.completedAt) dong.push(kv(nhan, CHUA_XEP_XE, "xe-don-dong")); // đơn huỷ, đơn Hoàn thành: không còn việc xếp xe để nhắc
    for (const x of c.xe) dong.push(kv(nhan, dongXeTrenDon(x), "xe-don-dong"));
  }
  return dong.length ? h("div", { class: "xe-don", "data-xe-don": s.id }, ...dong) : null;
}

function khoiChang(order: Order, serviceId: string, canDatGap: readonly ChangCanDatGap[], duocDatGap: boolean): HTMLElement | null {
  const s = order.services.find((x) => x.id === serviceId);
  if (!s) return null;
  const nhieuChang = s.legs.length > 1;
  const khoi: HTMLElement[] = [];
  for (const l of s.legs) {
    const duoi = canDatGap.find((c) => c.legId === l.id);
    if (!l.datGap && !duoi) continue;
    const dau = nhieuChang ? h("span", { class: "chip chip-unit" }, CHIEU_LABEL[l.direction]) : null;
    if (l.datGap) {
      khoi.push(h("div", { class: "dg-leg", "data-leg-id": l.id }, dau, khoiNhanDatGap(l.datGap)));
      continue;
    }
    const c = duoi!;
    const w = khoiCanhBaoMoc({
      cau: cauMoc(c.phutConLai, mocPhut!),
      duocDatGap,
      onDuyet: async (than) => {
        show(null);
        try {
          await api(`/api/orders/${encodeURIComponent(order.id)}/legs/${encodeURIComponent(l.id)}/short-notice`, { method: "POST", body: than });
        } catch (err) {
          show(errorBanner(err));
          bannerEl.scrollIntoView({ block: "nearest" });
          return;
        }
        await load();
        if (bannerEl.hidden) show(banner("info", `Đã duyệt đặt gấp: ${c.chieu} · ${c.tenDichVu}.`));
      },
    });
    khoi.push(h("div", { class: "dg-leg", "data-leg-id": l.id }, dau, w.root));
  }
  return khoi.length ? h("div", { class: "dg-legs" }, ...khoi) : null;
}

// ---- khối "Đưa đón" + "Hành khách" (ADR-0047 Phần B; bản vẽ M3 — docs/design/2026-10-01-dua-don-hanh-khach/trang-don.dc.html) ----
const nhacEl = (cau: string): HTMLElement => h("span", { class: "dd-nhac" }, cau);
const canhEl = (cau: string): HTMLElement => h("span", { class: "dd-canh" }, icon("alert", 16), cau);

/** Một chặng: chiều · ngày · giờ (hoặc "Chưa chốt giờ") · số hiệu · số người về; "nơi đón → nơi trả" (hoặc "Chưa chốt nơi trả"); văn phòng thấy câu nhắc. */
function dongChang(l: Api.LegDto, vanPhong: boolean, doiTac: boolean): HTMLElement {
  const ngay = l.pickupDate ? ngayNganHomNay(l.pickupDate) : "—";
  return h(
    "div",
    { class: "dd-dong", "data-leg-id": l.id },
    h(
      "div",
      { class: "dd-dong-dau" },
      h("span", { class: "chip chip-unit" }, CHIEU_LABEL[l.direction]),
      h("span", { class: "dd-dong-gio" }, l.pickupTime ? `${ngay} · ${l.pickupTime}` : ngay),
      l.pickupTime ? null : canhEl("Chưa chốt giờ"),
      // Trang đơn (bản vẽ M3): [XE RIÊNG][≥ N chỗ] TRƯỚC [✈︎]; ai xem được chặng đều thấy (ADR-0056 VK3-A; chủ 2/10).
      ...nhanCamKet(l.exclusiveVehicle, l.minVehicleSeats).map((x) => h("span", { class: x.tone === "navy" ? "chip dp-chip-navy" : "chip chip-unit" }, x.nhan)),
      l.flightCode ? h("span", { class: "chip chip-code" }, `✈︎ ${l.flightCode}`) : null,
      l.paxOverride !== null ? h("span", { class: "chip chip-muted" }, `${l.paxOverride} người về`) : null,
    ),
    // ADR-0221 Đ3: lượt mang chữ tạm hiện «Chưa có nơi đón» (không hiện nguyên văn chữ tạm) — `nhanNoiDon`, một luật với bảng Còn vé.
    h("div", { class: "dd-dong-noi" }, laNoiDonTam(l) ? canhEl(nhanNoiDon(l.pickupLabel)) : h("span", null, nhanNoiDon(l.pickupLabel)), h("span", { class: "muted", "aria-hidden": "true" }, "→"), l.dropoffLabel ? h("span", null, l.dropoffLabel) : canhEl("Chưa chốt nơi trả")),
    doiTac && laNoiDonTam(l) ? nhacEl(CAU_VAN_PHONG_DIEN_NOI_DON) : null, // tài khoản giữ quyền Đối tác biết mình không phải làm gì thêm; văn phòng thấy ô «Nơi đón» ở bảng Xác nhận đơn
    vanPhong && !l.pickupTime ? nhacEl("Cần giờ đón trước khi xếp xe") : null,
    vanPhong && thieuNoiTra(l) ? nhacEl(CAU_CAN_NOI_TRA) : null,
  );
}

function khoiDuaDonDon(order: Order, suaChuyen: boolean, viec: HTMLElement[], doiTac: boolean): HTMLElement {
  const vanPhong = suaChuyen && !donDaDong(order); // câu nhắc «cần … trước khi xếp xe» chỉ khi đơn còn chạy
  const coChang = order.services.filter((s) => s.legs.length > 0);
  // G-02: đơn nháp có dịch vụ chưa chọn Đón / Không đón thì nói «Chưa chọn đón», không «Không đưa đón».
  const nhan = order.services.some((s) => nhanDuaDonTrangDon({ status: order.status, pickupChoice: s.pickupChoice, soChang: s.legs.length }) === CHIP_CHUA_CHON_DON) ? CHIP_CHUA_CHON_DON : KHONG_DUA_DON;
  return khoiKhung(
    // Kín hàng, ngay dưới khối «Khách hàng» (CT-5). Không chia đôi với «Khách hàng»: ở 1280 cột chính chỉ ~620px nên số điện thoại khách gãy dòng (người chấm 05/12).
    { tieuDe: "Đưa đón", viec, thuoc: { class: "dd-card", "data-khoi": "dua-don" } },
    coChang.length === 0 ? h("p", { class: "muted" }, nhan) : null,
    ...coChang.map((s) => h("div", { class: "dd-dv" }, h("span", { class: "dd-dv-ten" }, s.name), ...s.legs.map((l) => dongChang(l, vanPhong, doiTac)))),
  );
}

/** `nhacThieuTen` = false khi câu thiếu tên không còn nghĩa (đơn đã đóng) hoặc đã có ở cảnh báo cạnh nút «Xác nhận đơn». Số x/y ở đầu khối luôn hiện. */
function khoiHanhKhachDon(ds: Api.PassengerListResponse, viec: HTMLElement[], nhacThieuTen: boolean, khongCan: boolean): HTMLElement {
  const du = ds.soNguoiCoTen;
  const mau = ds.soKhachDoan;
  const quaTen = canhBaoQuaTen(du, mau);
  // CT-9 (kế hoạch 2026-12-05 lô 2, bản vẽ): số «x/y khách đã có tên» đứng ở đầu khối, ngay sau tên khối (tên khối h2 vẫn chỉ là «Hành khách»).
  const dem = h("div", { class: "hk-dem" }, h("span", { class: "hk-dem-icon" }, icon("guests", 18)), h("span", { class: "hk-dem-so" }, `${du}/${mau}`), h("span", { class: "hk-dem-chu" }, "khách đã có tên"));
  const k = khoiKhung(
    { tieuDe: "Hành khách", viec, thuoc: { class: "hk-card-don", "data-khoi": "hanh-khach" } },
    nhacThieuTen && du > 0 && du < mau ? h("p", { class: "alert warn hk-nhac-don" }, icon("alert", 16), cauThieuTen(mau - du, khongCan)) : null,
    quaTen ? h("p", { class: "alert warn hk-nhac-don", "data-canh-bao": "qua-ten" }, icon("alert", 16), quaTen) : null,
    du === 0 ? h("p", { class: "muted" }, "Chưa có hành khách nào.") : null,
    du > 0
      ? h(
          "ol",
          { class: "hk-xem" },
          ...ds.passengers.map((p, i) =>
            h("li", null, h("span", { class: "hk-xem-ten" }, h("span", { class: "hk-so" }, `${i + 1}.`), ` ${p.fullName}`), h("span", { class: "muted" }, p.paxCode ? `${p.birthYear} · ${PAX_LABEL[p.paxCode]}` : String(p.birthYear))),
          ),
        )
      : null,
  );
  k.querySelector(".khoi-dau")?.append(dem);
  return k;
}

/** Điểm danh mục cho bảng "Sửa đưa đón" (tải khi mở bảng; lỗi → rỗng, vẫn gõ tự do được). */
async function layDiemChon(): Promise<DiemChon[]> {
  try {
    const r = await api<Api.LocationListResponse>("/api/locations");
    return r.locations.filter((l) => l.active).map((l) => ({ id: l.id, nhan: `${l.name} · ${l.locationTypeName.toLowerCase()}`, sanBay: l.locationTypeCode === "AIRPORT" }));
  } catch {
    return [];
  }
}

function nutSuaDuaDon(order: Order): HTMLButtonElement {
  const btn = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "sua-dua-don" }, "Sửa đưa đón");
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    const diem = await layDiemChon();
    btn.disabled = false;
    openSheetDuaDon(
      {
        order, diem, coDatGap: can(staff!, "order.leg.short_notice"), mocPhut,
        onSaved: (dongBo) =>
          void load().then(() => {
            baoSauLenh("Đã lưu đưa đón.", "Đã lưu đưa đón.", dongBo);
            document.querySelector<HTMLElement>('[data-action="sua-dua-don"]')?.focus();
          }),
        onReload: () => void load(),
      },
      btn,
    );
  });
  return btn;
}

function nutSuaDanhSach(order: Order, ds: Api.PassengerListResponse): HTMLButtonElement {
  const btn = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "sua-danh-sach" }, "Sửa danh sách hành khách");
  btn.addEventListener("click", () =>
    openSheetHanhKhach(
      {
        orderId: order.id, ds,
        onSaved: (dongBo) =>
          void load().then(() => {
            baoSauLenh("Đã lưu danh sách hành khách.", "Đã lưu danh sách hành khách.", [dongBo]);
            document.querySelector<HTMLElement>('[data-action="sua-danh-sach"]')?.focus();
          }),
        onReload: () => void load(),
      },
      btn,
    ),
  );
  return btn;
}

/** Cặp nhãn và giá trị của khung gốc. `cls`: "strong" = dòng nhấn mạnh; lớp khác (kv-…, xe-don-dong) giữ nguyên trên phần tử. `so` = giá trị canh phải (khối tiền ở cột phụ). */
function kv(label: string, value: string | null, cls = "", so = false): HTMLElement {
  return cap(label, value || "—", { kieu: so ? "so" : undefined, manh: cls === "strong", thuoc: cls && cls !== "strong" ? { class: cls } : undefined });
}
const kvSo = (label: string, value: string | null, cls = ""): HTMLElement => kv(label, value, cls, true);

/** Số điện thoại khách: bấm là gọi, như ở danh sách Đơn hàng và Trang chủ. */
const dongSdtKhach = (sdt: string): HTMLElement => (sdt ? cap("Số điện thoại", h("a", { class: "sdt-goi", href: `tel:${sdt.replace(/[^\d+]/g, "")}` }, sdt)) : kv("Số điện thoại", null));

// ---- người phụ trách (v1.0, Task 8) ----
// null = chưa có người phụ trách; undefined = CHƯA BIẾT (lời gọi lỗi) — xem handlerControls; HANDLER_HIDDEN = người xem không được biết (Đối tác, Thực tập — `hoiDuocNguoiPhuTrach`): ẩn cả khối
type Handler = Api.HandlerDto | null | undefined | typeof HANDLER_HIDDEN;

/**
 * Người phụ trách đang mở của đơn. KHÔNG bao giờ ném lỗi: lời gọi hỏng thì đơn vẫn hiển thị, khối người phụ trách báo "chưa tải được" (không đoán "chưa có người" rồi mời nhận).
 * Phản hồi thiếu khoá hoặc sai dạng cũng coi là chưa biết (dữ liệu từ ngoài trang).
 */
/** Cờ «được trả lại» của đơn đang xem (ADR-0030 điều 3) — `traLai` của `GET /api/dispatch/handlers`; bản máy chủ cũ không có trường → false. */
let donTraLai = false;
async function loadHandler(orderId: string): Promise<Handler> {
  try {
    const r = await api<Api.HandlersResponse>(`/api/dispatch/handlers?orderIds=${encodeURIComponent(orderId)}`);
    donTraLai = Array.isArray(r.traLai) && r.traLai.includes(orderId);
    const found = r.handlers[orderId];
    if (found === null) return null;
    return found && typeof found.name === "string" && found.name.trim() !== "" ? found : undefined;
  } catch {
    return undefined;
  }
}

// ---- người phụ trách (Bán hàng, ADR-0142; chủ dự án 5/11: khác khối «Hướng dẫn viên» bên dưới) ----
/** `undefined` = chưa tải được (không khối, không đoán). Cờ `laBanHang` lấy từ DTO TRANG ĐƠN (`laBanHangPhuTrach`), không từ lời gọi này. */
let banHang: Api.BanHangDonDto | undefined;
let laBanHang = false;
/** ADR-0170 Đ3: máy chủ báo đơn đã mở vé (chỉ gửi cho người giữ quyền Đối tác) ⇒ ẩn nút Huỷ, nói vì sao. Máy chủ vẫn chặn. */
let coVeDaMo = false;
/** Khối Trả sau của đơn Trả sau đã xác nhận (ADR-0172 Đ3, ADR-0173 Đ1 mục 3); null = không phải đơn đó. */
let traSauDon: Api.OrderDetailResponse["traSau"] = null;
/** ADR-0273 Đ1 mục 12: máy chủ cho người xem bấm «Duyệt trả sau» ở đơn này (cờ `duyetTraSau`). */
let duocDuyetTraSau = false;
/** ADR-0246 Đ1, Đ2: máy chủ báo người xem làm thay bên đặt được ⇒ hiện nút mở phiếu công nợ (máy chủ vẫn kiểm lại ở route phiếu). */
/** ADR-0271 Đ2: máy chủ nói người xem mở được phiếu công nợ của đơn (`OrderDetailResponse.xemPhieu`) — trang không tự tính lại. */
let coPhieuDon = false;
/** ADR-0295 Đ-D1: máy chủ nói nút mở phiếu giữ tên «Phiếu công nợ» (`OrderDetailResponse.phieuGiuTen`, gửi cho Kế toán thuần) — trang không tự hỏi vai. */
let phieuGiuTenDon = false;
/** ADR-0294 Đ1: máy chủ nói đơn không có đưa đón ⇒ ẩn khối «Đưa đón». Vắng = hiện. */
let khongDuaDonDon = false;
let banHangMoiNhap: { staffId: string; name: string } | null = null;
/**
 * ADR-0238 Đ1, Đ6: đơn đang ở Thùng rác — chỉ Toàn quyền mở được (máy chủ gửi `daXoa: true`; người khác nhận 410). Trang chia hai loại việc (chủ dự án 1/12, C8-1 = (a)):
 * việc SỬA ĐƠN (sửa, huỷ, xác nhận, giao / hoàn thành, đổi người phụ trách, sửa chuyến / khách / số khách, đặt gấp, vé, ảnh, phần đối tác, ghi khoản thu MỚI, QR, ân hạn)
 * ẩn hết — CSDL cũng từ chối; việc SỔ TIỀN trên đơn (khối Kế toán, cọc, phân định, sửa / đảo khoản thu, dấu nhập kế toán) giữ như đơn còn sống; thêm dải «Đơn này đang ở
 * Thùng rác» + «Khôi phục». Máy chủ vẫn trả `canModify` thật cho Toàn quyền — trang không mời sửa.
 */
let daXoaDon = false;
/** KHÔNG ném lỗi: 403 / lỗi mạng / thiếu khoá → undefined, đơn vẫn hiển thị. */
async function loadBanHang(orderId: string): Promise<Api.BanHangDonDto | undefined> {
  try {
    return (await api<Api.BanHangCuaDonResponse>(`/api/dispatch/ban-hang?orderIds=${encodeURIComponent(orderId)}`))[orderId];
  } catch {
    return undefined;
  }
}

const asErrorInput = (err: unknown) => (err instanceof ApiError ? { status: err.status, code: err.code, message: err.message } : null);
/** Sau đổi/nhận người phụ trách hoặc khi màn hình đã lỗi thời: tải lại đơn, báo bằng `b` (tải lại lỗi thì giữ banner lỗi của `load()`, không đè), trả focus. */
async function reloadWith(b: Banner): Promise<void> {
  await load();
  if (bannerEl.hidden) show(b);
  focusHandlerControl();
}
/** Nút đổi đã bị dựng lại sau khi tải lại → trả focus về nút mới; người dùng không còn nút nào (vd vừa giao đơn đi) thì focus tiêu đề khối để không rơi ra `body`. */
const focusHandlerControl = (): void => (document.querySelector<HTMLElement>('[data-action="change-handler"], [data-action="change-ban-hang"]') ?? document.getElementById("handler-title"))?.focus();

function changeButton(order: Order, handler: Api.HandlerDto | null, label: string): HTMLButtonElement {
  const btn = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "change-handler" }, label);
  btn.addEventListener("click", () =>
    openHandlerSheet(
      {
        order,
        current: handler,
        onSaved: (ten) => void reloadWith(banner("info", handlerSaved("assign", ten, handler !== null))),
        onOutdated: (b) => void reloadWith(b),
      },
      btn,
    ),
  );
  return btn;
}

/** "Nhận phụ trách": nhận cho CHÍNH MÌNH khi đơn chưa có người (máy chủ kiểm lại `dispatch.claim` và "chưa có người"). */
function claimButton(order: Order): HTMLButtonElement {
  const btn = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "claim-handler" }, "Nhận làm HDV");
  btn.addEventListener("click", async () => {
    btn.disabled = true;
    show(null);
    try {
      const { handler } = await api<Api.SetHandlerResponse>(`/api/orders/${encodeURIComponent(order.id)}/handler`, { method: "PUT", body: { staffId: staff!.id } });
      await reloadWith(banner("info", handlerSaved("claim", handler.name, false)));
    } catch (err) {
      const failure = handlerFailure(asErrorInput(err), "claim");
      if (failure.reload) await reloadWith(failure.banner);
      else {
        show(failure.banner);
        btn.disabled = false;
      }
    }
  });
  return btn;
}

/**
 * «Từ chối đơn» (ADR-0030 điều 1): người ĐANG phụ trách tự trả đơn (hộp chọn lý do — web/tu-choi-sheet.ts). Thành công: người chỉ xem đơn mình phụ trách
 * (hướng dẫn viên) không còn xem được đơn này (máy chủ 404) → về trang Tôi; người xem được mọi đơn (Bán hàng, Quản trị, Toàn quyền) → tải lại tại chỗ.
 */
function refuseButton(order: Order): HTMLButtonElement {
  const btn = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "refuse-handler" }, "Từ chối đơn");
  btn.addEventListener("click", () => {
    moHopTuChoi({
      orderId: order.id,
      orderCode: order.orderCode,
      moTa: `Đơn của ${order.customerName}.`,
      opener: btn,
      done: (kq) => {
        if (!kq.ok) return void reloadWith(kq.banner);
        if (nguoiPhuTrachTuPhien(staff!)) location.replace("/account");
        else void reloadWith(banner("info", handlerSaved("refuse", "", true)));
      },
    });
  });
  return btn;
}

/**
 * Khối "Người phụ trách": tên (hoặc chip "Chưa có người phụ trách") + nút đổi/nhận theo `can()` (src/shared/handler-view.ts). Chưa biết người phụ trách → chữ báo + "Thử lại", không nút nào khác.
 * Người xem không được biết (`HANDLER_HIDDEN` — Đối tác, Thực tập; lỗi báo 30/9, L2) → không dựng khối (như ảnh biên nhận: không dòng, không câu chờ).
 */
let giaoDonHuy: HTMLButtonElement | null = null;
function handlerCard(order: Order, handler: Handler): HTMLElement | null {
  giaoDonHuy = null;
  if (handler === HANDLER_HIDDEN) return null;
  const controls = handlerControls(
    staff!,
    { staffId: order.staffId, status: order.status, daGiao: Boolean(order.deliveredAt), quaMuon: tuChoiQuaMuon(order.services.map((s) => s.departDate), vnToday(new Date())) },
    handler,
    banHangSuaDuoc(order, laBanHang), // ADR-0142: Bán hàng phụ trách (chưa Đã giao) đổi được Hướng dẫn viên như người phụ trách
  );
  // Đơn đã đóng mà ô còn trống: không ai còn chờ nhận ⇒ không khối. Đơn huỷ vẫn GIAO được người theo dõi khách (ADR-0030 S20-5): nút «Chọn Hướng dẫn viên» của ca đó nằm trong «⋯» (`giaoDonHuy`).
  if (handler === null && donDaDong(order)) {
    if (order.status === "cancelled" && controls.assign && !order.deliveredAt) giaoDonHuy = changeButton(order, null, controls.assignLabel);
    return null;
  }
  const buttons: HTMLElement[] = [];
  let summary: HTMLElement;
  if (handler === undefined) {
    summary = h("p", { class: "handler-unknown" }, "Chưa tải được Hướng dẫn viên.");
    const retry = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "retry-handler" }, "Thử lại");
    retry.addEventListener("click", () => void load().then(focusHandlerControl));
    buttons.push(retry);
  } else {
    summary = h("p", { class: "handler-name" }, handler === null ? h("span", { class: "chip chip-warn" }, nhanChoNhan(donTraLai)) : handler.name);
    // Sổ tiền lượt 1 (ADR-0025 đ4): sau "Đã giao" máy chủ từ chối đổi / nhận người phụ trách (409 order_delivered) — không hiện nút.
    if (controls.assign && !order.deliveredAt) buttons.push(changeButton(order, handler, controls.assignLabel));
    if (controls.claim && !order.deliveredAt) buttons.push(claimButton(order));
    if (controls.refuse) buttons.push(refuseButton(order)); // handlerControls đã xét Đã giao, nháp, đơn huỷ, hạn hôm nay / ngày mai
  }
  return tenKhoiNhanTieuDiem(khoiKhung({ tieuDe: "Hướng dẫn viên", idTieuDe: "handler-title", viec: buttons, thuoc: { class: "handler-card" } }, summary));
}

/** Tên khối nhận được tiêu điểm: sau khi tải lại mà người xem không còn nút nào, tiêu điểm trả về tên khối thay vì rơi ra `body` (`focusHandlerControl`). */
function tenKhoiNhanTieuDiem(k: HTMLElement): HTMLElement {
  k.querySelector("h2")?.setAttribute("tabindex", "-1");
  return k;
}

/**
 * Khối «Người phụ trách» (Bán hàng chịu trách nhiệm chính cho đơn — ADR-0142, chủ 5/11): tên, chip «Chờ Bán hàng nhận» hoặc «Đang mời <X> · còn N phút»; nút Nhận phụ trách /
 * Từ chối chỉ người được mời (và Nhận cho Bán hàng, Quản trị, Toàn quyền khi đơn chưa có ai); Đổi người phụ trách cho Quản trị, Toàn quyền (đơn đã xác nhận). Đối tác, Thực tập chỉ
 * thấy dòng tên (DTO của họ không có mã tài khoản). Đơn đang chờ xác nhận: «Nhận phụ trách» mở bảng Còn vé / Hết vé có sẵn (nhận = bấm Còn vé).
 */
function banHangCard(order: Order): HTMLElement | null {
  const t = banHangTrang(staff!, banHang, { status: order.status, daGiao: Boolean(order.deliveredAt), dangChoQuyet: xacNhan?.yeuCau != null, quyetDinhDuoc: xacNhan?.quyetDinhDuoc ?? false, banHangMoi: banHangMoiNhap });
  if (!t) return null;
  const ghi = async (btn: HTMLButtonElement, kind: "nhan" | "tu-choi", duong: string): Promise<void> => {
    btn.disabled = true;
    show(null);
    try {
      await api(`/api/orders/${encodeURIComponent(order.id)}/ban-hang/${duong}`, { method: "POST" });
      await reloadWith(banner("info", banHangDaLuu(kind, "")));
    } catch (err) {
      const f = banHangFailure(asErrorInput(err), kind);
      if (f.reload) await reloadWith(f.banner);
      else {
        show(f.banner);
        btn.disabled = false;
      }
    }
  };
  const nut: HTMLElement[] = [];
  if (t.nhan) {
    const b = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "claim-ban-hang" }, "Nhận phụ trách");
    b.addEventListener("click", () => {
      if (order.status !== "draft") return void ghi(b, "nhan", "nhan");
      // Đơn đang chờ xác nhận: nhận = bấm «Còn vé, xác nhận đơn» ở bảng có sẵn (máy chủ trả 409 `can_quyet_dinh` nếu nhận thẳng) — cuộn tới bảng và đặt focus.
      const bang = document.querySelector<HTMLElement>('[data-khoi="xac-nhan-don"]');
      bang?.scrollIntoView({ block: "start" });
      bang?.querySelector<HTMLElement>("button, input")?.focus();
    });
    nut.push(b);
  }
  if (t.tuChoi) {
    const b = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "refuse-invite" }, "Từ chối");
    b.addEventListener("click", () => void ghi(b, "tu-choi", "tu-choi"));
    nut.push(b);
  }
  if (t.doi) {
    const b = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "change-ban-hang" }, t.doiNhan);
    b.addEventListener("click", () =>
      openHandlerSheet(
        { order, kieu: "ban-hang", current: banHang?.banHang ? { name: banHang.banHang.name, staffId: banHang.banHang.staffId ?? null } : null, onSaved: (ten) => void reloadWith(banner("info", banHangDaLuu("doi", ten))), onOutdated: (bn) => void reloadWith(bn) },
        b,
      ),
    );
    nut.push(b);
  }
  return tenKhoiNhanTieuDiem(
    khoiKhung(
      { tieuDe: "Người phụ trách", idTieuDe: "ban-hang-title", viec: nut, thuoc: { class: "handler-card", "data-khoi": "ban-hang-phu-trach" } },
      h("p", { class: "handler-name" }, t.dong.kieu === "ten" ? t.dong.text : h("span", { class: t.dong.kieu === "cho" ? "chip chip-warn" : "chip" }, t.dong.text)),
    ),
  );
}

/**
 * Dòng đầu trang của đơn (kế hoạch 2026-12-05 lô 2, CT-1 — thay dải tóm tắt nền xanh đậm của Bước 2 Đợt B): huy hiệu trạng thái; ngày đi · giờ đón của DỊCH VỤ ĐẦU
 * (cùng quy ước «dịch vụ đầu quyết định chuyến» của trang Đơn hàng; `tripRows` bỏ dòng «Khởi hành» của dịch vụ cùng ngày với đơn nên ngày PHẢI còn ở đây); số khách
 * cộng mọi dịch vụ, viết đủ chữ (bản 1.39); rồi dòng phụ «Lập … bởi … · Xác nhận …». Chỉ ghép giá trị bằng « · », không thêm nhãn chữ. Tiền không lên đây: mọi số
 * tiền của dải cũ đã có ở khối Thanh toán (Còn lại / Khách trả dư, «Tiền của đơn huỷ», «Chưa tải được»); tên dịch vụ có ở khối Dịch vụ.
 * Chạy được khi đơn CHƯA có dịch vụ nào (đơn nháp mới tạo, `services` rỗng): mọi trường của dịch vụ đọc qua `?.`, không văng lỗi.
 */
function dauDon(order: Order): HTMLElement {
  const dvDau = order.services[0];
  const ngay = dvDau?.departDate ? `${ngayNganHomNay(dvDau.departDate)}${dvDau.pickupTime ? ` · ${dvDau.pickupTime}` : ""}` : "Chưa có ngày khởi hành"; // bản 1.39: cùng chữ với dòng cảnh báo ở thẻ dịch vụ
  const khach = soKhachDon(order.services);
  return dauTrang(
    { "data-khoi": "dau-don" },
    h(
      "div",
      { class: "dong-chu" },
      h("div", { class: "hang" }, badgeTrangThai(order), h("span", null, khach ? `${ngay} · ${khach}` : ngay), hienDiemDen ? h("span", { class: "o-phu", "data-o": "diem-den" }, order.diemDen.ten) : null),
      // ADR-0195: tên người lập theo chính sách ẩn hiển thị của màn này.
      h("span", { class: "o-phu" }, anChiTiet("staffName") ? `Lập ${dateTime(order.createdAt)}` : `Lập ${dateTime(order.createdAt)} bởi ${order.staffName}`, order.confirmedAt && ` · Xác nhận ${dateTime(order.confirmedAt)}`),
    ),
  );
}

/** Huy hiệu trạng thái: "Đã giao – đã thu đủ" / "Hoàn thành" suy ra từ mốc (`trangThaiHienThi`, src/shared — một nguồn nhãn). */
function badgeTrangThai(order: Order): HTMLElement {
  // ADR-0166 câu 5: «Chờ xác nhận» khi đơn nháp có yêu cầu xác nhận đang mở (cùng dữ liệu với dải «Chờ xác nhận · còn N phút»); chưa gửi → «Chưa xác nhận».
  const tt = trangThaiHienThi({ ...order, dangCho: xacNhan?.yeuCau != null });
  return huyHieuTrangThai(tt);
}

// ---- Thanh toán (sổ tiền lượt 1 — ADR-0025, ADR-0026): số do billing tính; trình duyệt chỉ vẽ, ẩn/hiện nút theo cờ máy chủ gửi ----
/** H3 (đặc tả 2026-11-20): nút phiếu công nợ của tài khoản Đối tác và chỗ gốc của nó trong thẻ Thanh toán, để trao cho khối «Hoa hồng của bạn» dời xuống cuối khối đó. Từ ADR-0289 (26/12/2026)
 * Đối tác không còn khối đó và nút đứng ngay dưới dòng công nợ, nên biến này luôn null; đường `nutCuoi` của web/phan-doi-tac.ts giữ nguyên, chưa gỡ. */
let nutCongNoDoiTac: { el: HTMLElement; veCho: HTMLElement } | null = null;
function tienCard(order: Order): HTMLElement {
  nutCongNoDoiTac = null;
  const t = tien;
  moGhiThu = null;
  // Phí đưa đón Đợt C (ADR-0147 Đ3, ADR-0203 ĐB3): mục «Phí đưa đón» đứng TRÊN «Tạm tính» vì tạm tính đã gồm phí. Số do máy chủ tính và lưu; đơn nháp ghi «dự kiến»;
  // chặng thiếu mức ⇒ băng báo đúng câu 409 lúc xác nhận. Cổng tiền: route đơn chỉ trả đơn cho người qua `money.view` (hoặc nhánh người xét duyệt giữ tiền có chủ đích).
  // ADR-0251 Q1.2: đơn phí bên đặt trả — phí không nằm trong tạm tính của khách nên các dòng phí rời thẻ này (hiện ở khối đối tác); câu lượt thiếu phí vẫn giữ. Từ ADR-0289 tài khoản Đối tác không còn khối đối tác ở trang đơn: ở đơn CHƯA xác nhận dòng phí của họ hiện trong khung «dự kiến trả Công ty» của thẻ này (ADR-0289 Đ6, `napDuKienTraCongTy`).
  const phi = order.phiDuaDon ? dongPhiTrenDon(order.phiDuaDon, vnd) : null;
  const phiNgoai = order.phiBenDatTra;
  const rows: HTMLElement[] = [];
  if (phi && (!phiNgoai || phi.thieu.length > 0)) {
    rows.push(
      h(
        "div",
        { class: "phi-don-tien", "data-khoi": "phi-dua-don" },
        phiNgoai ? null : h("div", { class: "phi-don-tieu-de" }, phi.tieuDe),
        ...(phiNgoai ? [] : phi.dong).map((d) =>
          cap(h("span", null, d.nhan, d.chiTiet ? h("span", { class: "phi-don-chi-tiet" }, d.chiTiet) : null), d.giaTri, { kieu: "so", thuoc: { class: "kv-phi-don" } }),
        ),
        ...phi.thieu.map((c) => h("p", { class: "dd-canh-xn is-do", "data-canh-bao": "phi-don-thieu" }, icon("alert", 16), c)),
      ),
    );
  }
  const moi = luatSoMoi(order);
  // ADR-0284 Đ6 mục 2: hướng dẫn viên chỉ có dòng cần thu — không tổng tiền, không còn lại theo giá bán, không danh sách khoản thu.
  const chiCanThu = chiCanThuCua(order);
  // ADR-0295 C1: hướng dẫn viên không thấy số đối tác nợ, kể cả ở đơn cách cũ — thẻ của họ nói số khách còn phải trả («Còn lại»), câu «Đang giữ đơn» bỏ con số.
  const chiDuocGiao = chiXemDonDuocGiao();
  const noDoiTac = chiDuocGiao ? undefined : t?.noDoiTac;
  // Chỉ «Còn lại» (hoặc «Khách trả dư») là dòng nhấn mạnh: hai dòng cùng in to thì không biết số nào phải thu (người chấm giao diện 05/12; lô 2 đã bỏ dải tóm tắt).
  // Không giảm giá thì «Tạm tính» bằng «Tổng cộng» và «Giảm giá» là 0 ⇒ chỉ còn «Tổng cộng» (chủ dự án 26/12/2026; cùng luật với Tóm tắt của màn Tạo đơn).
  if (!moi) rows.push(...(order.subtotal !== order.total || order.discount ? [kvSo("Tạm tính", vnd(order.subtotal)), kvSo("Giảm giá", vnd(order.discount))] : []), kvSo("Tổng cộng", vnd(order.total)));
  // Đặc tả 2026-11-20 (H3, chủ duyệt): tài khoản Đối tác thấy nút «Nhập khoản thu» NGAY DƯỚI dòng «Còn lại» (nút tiền đứng cạnh con số nó xử lý). -1 = đơn không có dòng đó.
  let sauConLai = -1;
  // Chủ dự án 26/12/2026: nút «Quét QR thanh toán» của tài khoản Đối tác đứng NGAY DƯỚI dòng công nợ («Bạn còn phải trả Tour Đảo» / «Tour Đảo nợ lại đối tác»), ở mọi khổ màn. -1 = đơn không có dòng đó.
  let sauNoDoiTac = -1;
  // ADR-0159 Đ1 mục 6: lời khai chỉ có trên đơn nháp (máy chủ trả 0 khi đơn rời nháp); sau xác nhận số tiền là một khoản thu trong sổ, hiện như mọi khoản thu.
  if (order.status === "draft" && order.declaredDeposit > 0) rows.push(kvSo(nhanSoKhaiCho(order.declaredDepositCuaDoiTac !== false), vnd(order.declaredDeposit), "kv-dat-coc")); // ADR-0274; máy chủ bản cũ không gửi cờ ⇒ tên cũ
  if (moi) {
    // ADR-0284 Đ7: nhóm tiền của khách tách khỏi dòng chính «Đối tác nợ Tour Đảo» / «Bạn còn phải trả Tour Đảo» (số và nhãn máy chủ gửi, `noDoiTac`).
    if (tienKhach?.nhomKhach) rows.push(nhomTienKhach(tienKhach.nhomKhach, { giamGia: order.discount, tamTinh: order.subtotal, daChot: order.deliveredAt !== null, nutSua: daXoaDon ? null : nutSuaTienKhach(order, tienKhach.nhomKhach) }));
    else if (tienKhach?.canThu) rows.push(...veCanThu(tienKhach.canThu));
    else if (!tienKhach) rows.push(h("p", { class: "muted", "data-khoi": "tien-khach-loi" }, CHU_SO_MOI.chuaTaiTienKhach));
    if (noDoiTac && !t?.coc) {
      const no = noDoiTac.no;
      const sauHoan = tienKhach?.nhomKhach ? cauSauHoanKhach({ no, hoan: tienKhach.nhomKhach.hoanDu, cho: tienKhach.nhomKhach.choKeToan, daChot: order.deliveredAt !== null }, vnd) : null;
      rows.push(cap(no < 0 ? NHAN_NO_LAI_DOI_TAC : noDoiTac.nhan, vnd(Math.abs(no)), { kieu: "so", manh: true, thuoc: { "data-khoi": "no-doi-tac" } }));
      sauNoDoiTac = rows.length;
      if (sauHoan) rows.push(h("p", { class: "muted", "data-khoi": "sau-hoan-khach" }, sauHoan));
    }
  } else if (t?.coc) {
    // ADR-0089: đơn huỷ — không có "Còn lại" (khách không còn nợ); số cọc do máy chủ tính.
  } else if (t && noDoiTac) {
    // ADR-0280 Đ1 mục 6 (chủ duyệt 22/12/2026): đơn đi luật công nợ — DÒNG CHÍNH là số đối tác còn nợ Tour Đảo, đúng số và nhãn máy chủ gửi (`noDoiTac`; số âm hiện số dương với
    // nhãn đảo chiều, như cột «Còn thu»). Các dòng trên là phần giá bán cho khách: KHÔNG in dòng «Còn lại» của nó; khách trả dư vẫn báo, nhưng không còn là dòng nhấn mạnh
    // (một khối chỉ một dòng in to). Nút «Nhập khoản thu» của tài khoản Đối tác đứng ngay dưới dòng tiền khách đã trả (con số nó xử lý), trên dòng chính.
    if (hienDaTra(order, t)) rows.push(kvSo(nhanTienDaTra(order).nhan, vnd(t.daThu)));
    if (t.du > 0) rows.push(kvSo("Khách trả dư", `${vnd(t.du)} — chờ Kế toán hoàn`));
    sauConLai = rows.length;
    rows.push(cap(noDoiTac.nhan, vnd(Math.abs(noDoiTac.no)), { kieu: "so", manh: true, thuoc: { "data-khoi": "no-doi-tac" } }));
    sauNoDoiTac = rows.length;
  } else if (t) {
    if (hienDaTra(order, t)) rows.push(kvSo(nhanTienDaTra(order).nhan, vnd(t.daThu)));
    rows.push(t.du > 0 ? kvSo("Khách trả dư", `${vnd(t.du)} — chờ Kế toán hoàn`, "strong") : kvSo("Còn lại", vnd(t.conLai), "strong"));
    sauConLai = rows.length;
  } else if (!anTienNhapNguoiKhac({ status: order.status, laNguoiLap: order.staffId === staff!.id, giuDoiTac: holdsPartner(staff!) }) && !tienKhongDuocXem) rows.push(kvSo("Đã thu / còn lại", "Chưa tải được")); // Task 18 (1b); route tiền trả 403 / 404 = không được xem (người xét duyệt đơn chờ, nháp người khác ở Thùng rác) ⇒ không dòng nào. Chỉ lỗi tải THẬT mới báo.
  if (order.paymentTerm === "CREDIT") rows.push(kvSo("Hình thức thanh toán", nhanHinhThucDon(order.paymentTerm, order.hanTra)), ...dongTraSauDon(order, chiDuocGiao ? null : (traSauDon ?? null), () => load(true)), ...dongTheoDuyet(traSauDon?.theoDuyet));
  else if (order.traLucCheckin && (!chiCanThu || nhacHinhThucCheckin(tienKhach?.canThu?.canThu ?? null))) rows.push(kvSo("Hình thức thanh toán", NHAN_TRA_LUC_CHECKIN)); // ADR-0230 Đ2: khối ghi thu chỉ tiền mặt, không QR (cờ `chiTienMat` của sổ tiền)
  else if (duocDuyetTraSau) rows.push(nutDuyetTraSau(order.id, () => load(true))); // ADR-0273: đơn Thanh toán ngay đã xác nhận, người xem duyệt được (cờ máy chủ)
  if (!anChiTiet("paymentNote") && order.paymentNote) rows.push(kvSo("Ghi chú thanh toán", order.paymentNote));
  // ADR-0063 D1 + ADR-0109 QĐ3: bớt khách tới mức giảm giá lớn hơn tạm tính KHÔNG bị chặn — câu cảnh báo hiện thường trực trên khối tiền (phải thu đã kẹp 0).
  // ADR-0114 D1: thêm câu nhắc khuyến mại MÀU ĐỎ (máy chủ gửi `canhBaoKhuyenMai`) cạnh câu vàng cũ — hai câu có thể cùng hiện. Hiện đúng chỗ trang đã hiện giảm giá (khối này), không thêm cổng quyền.
  const daXacNhan = order.status === "confirmed" && !chiCanThu;
  const nhac = cauNhacSoKhach({ tongAm: daXacNhan ? canhBaoGiamGiaVuot(order) : null, khuyenMai: daXacNhan ? canhBaoKhuyenMai : null });
  for (const c of nhac) rows.push(h("p", { class: c.muc === "do" ? "dd-canh-xn is-do" : "dd-canh-xn", "data-canh-bao": c.khoa }, icon("alert", 16), c.cau));
  const vuotHoaHong = holdsPartner(staff!) ? cauCanhBaoGiamGiaDoiTac(canhBaoGiamGia, order.giamGiaHieuLuc) : cauCanhBaoGiamGia(canhBaoGiamGia, vnd); // ADR-0295 Đ-E1: tài khoản Đối tác không đọc chữ «hoa hồng»
  if (vuotHoaHong) rows.push(h("p", { class: "dd-canh-xn is-do", "data-canh-bao": "giam-gia-vuot-hoa-hong" }, icon("alert", 16), vuotHoaHong));
  const lanThu =
    t && t.lanThu.length && !chiCanThu
      ? h(
          "ul",
          { class: "pay-list", "data-khoi": "lan-thu" },
          ...t.lanThu.map((l) =>
            h(
              "li",
              null,
              h("span", { class: "muted" }, `${ngayNganHomNay(l.ngayPhatSinh)} · ${l.giaiDoan}`),
              // Dòng huỷ (bút toán ngược, ADR-0130): hiện dấu trừ cho dòng huỷ một khoản thu, để không đọc thành khách trả thêm lần nữa. Dòng huỷ một khoản
              // trả lại khách thì nói bằng chữ (số đã thu tăng lại, không phải trừ).
              ` — ${l.traLai ? (l.laDongDao ? "Huỷ khoản trả lại khách " : "Trả lại khách ") : l.laDongDao ? "−" : ""}${vnd(l.soTien)} · ${l.hinhThuc} · người thu tiền: ${l.nguoiThu}`,
              l.laDongDao ? h("span", { class: "muted" }, " (dòng huỷ)") : l.daDao ? h("span", { class: "muted" }, " (đã huỷ)") : null,
              l.maGiaoDich ? h("span", { class: "muted" }, ` · mã GD ${l.maGiaoDich} (thực chuyển ${vnd(l.soThucChuyen ?? 0)})`) : null,
              l.bienLai ? oBienLaiLanThu(order, l.id, l.bienLai) : null,
              t.keToan && !t.completedAt ? nhacDoiChieuLanThu(t, l) : null,
              t.keToan && !t.completedAt ? nutKeToanLanThu(order, t, l) : null,
            ),
          ),
        )
      : null;
  // NT-F11 (Hiến chương 5.7): lý do đơn đang bị giữ + ai phải xử lý — hiện NGAY, không đợi bấm nút mới báo lỗi. Đơn nháp / huỷ không cần dòng này.
  const lyDo = t ? (t.deliveredAt ? t.lyDoChuaHoanThanh : t.lyDoChuaGiao) : null;
  const giu =
    lyDo && lyDo.ma !== "not_confirmed" && lyDo.ma !== "cancelled" && !daXoaDon // ADR-0238: lý do giữ nói về bước chốt của ĐƠN — đơn ở Thùng rác không có bước đó
      && (!laTaiKhoanDoiTac(staff!) || doiTacPhaiXuLy(lyDo.aiXuLy, order.staffId === staff!.id)) // ADR-0295 C4: việc của văn phòng, hướng dẫn viên thì đối tác không làm gì được với câu này
      ? h("p", { class: "dg-lock dg-lock-note", "data-khoi": "ly-do-giu" }, `Đang giữ đơn: ${chiDuocGiao ? boSoNoTrongCau(lyDo) : lyDo.cau} Ai xử lý: ${lyDo.aiXuLy}.`, lyDoCanTaiLai(lyDo.ma) ? nutTaiLaiDon() : null)
      : null;
  const keToan = t?.keToan && !t.completedAt ? khoiKeToan(order, t) : null;
  const coc = t?.coc ? khoiCoc(order, t.coc) : null;
  const nut: HTMLElement[] = [];
  // Cùng luật: người thu chỉ là hồ sơ người lập — Đối tác chỉ «Tôi thu»; văn phòng chỉ «Khách trả cho đại lý ‹tên›» hoặc không lựa chọn nào (khi đó KHÔNG dựng form: ô chọn
  // rỗng sẽ gửi «Công ty» và nhận 409 — thay bằng câu đối tác tự ghi).
  const luaChon = t ? luaChonNguoiThu(t.benKia, t.kenhThu, holdsPartner(staff!), t.chiTienMat, moi) : [];
  const doiTacTuGhi = t?.coTheGhiThu && luaChon.length === 0 && !daXoaDon ? h("p", { class: "muted", "data-khoi": "doi-tac-tu-ghi" }, cauThayFormGhiThu(moi)) : null;
  const laDoiTac = laTaiKhoanDoiTac(staff!);
  if (t?.coTheGhiThu && luaChon.length > 0 && !daXoaDon) { // ADR-0238: khoản thu MỚI vào đơn ở Thùng rác bị CSDL chặn — sửa / đảo khoản đã có vẫn ở khối Kế toán
    const ghiThu = nutGhiThu(order, t, luaChon);
    if (laDoiTac && sauConLai >= 0) { ghiThu.classList.add("pay-inline-sau-con-lai"); rows.splice(sauConLai, 0, ghiThu); if (sauNoDoiTac >= sauConLai) sauNoDoiTac += 1; }
    else nut.push(ghiThu);
  }
  // CT-7 (kế hoạch 2026-12-05 lô 2, bản vẽ): «QR thanh toán» đứng SAU «Nhập khoản thu»; cả hai giữ cấp nút phụ (một màn một nút nền đặc — ADR-0234). `moGhiThu` chỉ được
  // đọc lúc bấm «Ghi khoản thu này» trong bảng QR, nên thứ tự dựng không đổi hành vi.
  // ADR-0108 đ3 (đặc tả §4.2): QR khi đọc được tiền của đơn (route payments đã hỏi order.view + money.view), đơn chưa Đã giao, còn lại > 0. ADR-0135 Đ8: chỉ đơn ĐÃ XÁC NHẬN. Máy chủ kiểm lại.
  // ADR-0178 Đ1 mục 2: đơn mang dấu «Khách của đối tác trả cho Công ty» = Tắt ⇒ không QR vào tài khoản công ty (máy chủ cũng trả «không có QR»).
  // ADR-0182 Đ2 mục 3: tài khoản Đối tác không có nút này (QR giá bán lẻ); máy chủ cũng trả «không có QR».
  if (t && !t.coc && !t.deliveredAt && t.conLai > 0 && order.status === "confirmed" && t.kenhThu?.congTyThu !== false && !t.chiTienMat && !laTaiKhoanDoiTac(staff!) && !daXoaDon) nut.push(nutQr(order, t)); // ADR-0225 Đ2: đơn đối tác chỉ thu hộ tiền mặt ⇒ không QR
  // ADR-0182 Đ2 mục 2: phiếu công nợ với Tour Đảo (giá đại lý, QR do máy chủ tính) — đơn đại lý, người xem là đại lý chủ đơn hoặc Kế toán / Quản trị / Toàn quyền; máy chủ kiểm lại.
  // ADR-0246 Đ2: thêm người làm thay bên đặt (Bán hàng lập / phụ trách đơn, Kế toán, Quản trị hệ thống) — cờ do máy chủ tính (`lamThayBenDat`), cùng nút, cùng chữ.
  // ADR-0271 Đ2: người quản lý tổ chức và thành viên trên đơn mình lập cũng có nút — cờ `xemPhieu` gộp cả ba nhóm.
  const coPhieu = coPhieuDon;
  // Tài khoản Đối tác (chủ dự án 26/12/2026, thay chỗ đặt của H3 20/11): nút phiếu công nợ đứng ngay dưới dòng công nợ của thẻ này; đơn không có dòng đó thì nút ở cuối thẻ —
  // không bao giờ mất nút (ADR-0271 Đ2). Khối «Hoa hồng của bạn» không còn dựng cho Đối tác nên nút không bị dời đi đâu (`nutCongNoDoiTac` luôn null).
  let choCongNo: HTMLElement | null = null;
  if (coPhieu && order.status === "confirmed") {
    const cn = nutCongNo(order, noDoiTac != null && !noDoiTac.coQr); // tên nút theo việc phiếu có mã QR (máy chủ nói), không tự suy từ số nợ
    if (laDoiTac) {
      choCongNo = thanhNut({ "data-khoi": "cho-cong-no" }, cn);
      if (sauNoDoiTac >= 0) { rows.splice(sauNoDoiTac, 0, choCongNo); choCongNo = null; }
    } else nut.push(cn);
  }
  // ADR-0289 bổ sung (chủ dự án 26/12/2026, «chọn theo khuyến nghị»): đơn CHƯA xác nhận của tài khoản Đối tác chưa có Phiếu công nợ, mà khối «Hoa hồng của bạn» không còn ⇒ thẻ này hiện
  // số dự kiến trả Công ty (cùng route, cùng số, cùng tên với khối cũ và màn tính thử: «Tổng giá đại lý», «Phí đưa đón», «Bạn trả Công ty»). Không hiện hoa hồng. `napDuKienTraCongTy` điền sau khi dựng.
  const duKienTra = laDoiTac && order.status === "draft" && !chiCanThu && coXemPhanDoiTac(staff!, order) ? h("div", { "data-khoi": "du-kien-tra-cong-ty", hidden: true }) : null;
  const phieuChua = coPhieu && order.status === "draft" ? h("p", { class: "muted", "data-khoi": "phieu-cong-no-chua" }, CAU_PHIEU_CHUA_XAC_NHAN) : null;
  if (t && t.quyenGiao && !t.deliveredAt && order.status === "confirmed" && !daXoaDon) nut.push(nutChot(order, "delivered", t)); // ADR-0238: chốt bước của ĐƠN, không phải lệnh sổ
  if (t && t.quyenHoanThanh && t.deliveredAt && !t.completedAt && !daXoaDon) nut.push(nutChot(order, "completed", t));
  return khoiKhung(
    { tieuDe: "Thanh toán", thuoc: { "data-khoi": "thanh-toan" } },
    ...rows,
    t && t.giamTru > 0 && !chiCanThu ? h("p", { class: "muted", "data-khoi": "giam-tru" }, `Phải thu đã trừ ${vnd(t.giamTru)} theo quyết định ai chịu.`) : null,
    coc,
    lanThu,
    keToan,
    t ? khoiPhanDinh(order, t) : null,
    giu,
    doiTacTuGhi,
    duKienTra,
    phieuChua,
    nut.length ? thanhNut(null, ...nut) : null,
    choCongNo,
  );
}

// ---- Thao tác Kế toán đặt TẠM trên trang đơn (điều phối 30/9: hai màn sổ riêng chờ chủ vẽ lại trên Claude Design). Chỉ hiện khi máy chủ gửi khối
// `keToan` (người có ô `ledger.write`); máy chủ vẫn là cổng. Chỉ gọi route billing đã có. Mỗi thao tác mở một hàng xác nhận NGAY trong thẻ (không dùng
// confirm() của trình duyệt): bấm lần hai mới ghi. ----

const loiCuaMa = (d: ReturnType<ReturnType<typeof oMaGiaoDich>["doc"]>): string | null => (d && "loi" in d ? d.loi : null);
const thanCuaMa = (d: ReturnType<ReturnType<typeof oMaGiaoDich>["doc"]>): Record<string, unknown> => (d && !("loi" in d) ? d : {});

/** Mở một hàng xác nhận tại chỗ: `noiDung` (các ô nhập, nếu có) + nút ghi + "Thôi"; `ghi` trả lời gọi máy chủ; xong → tải lại đơn và báo. */
function hangXacNhan(opts: { nhan: string; action: string; cau: string; nutGhi: string; /** Cấp của nút mở; vắng ⇒ lối chữ. */ cap?: "phu"; /** Giãn cách giữa ô và nút (đơn theo cách ghi sổ mới; đơn cũ giữ bố cục cũ). */ gian?: boolean; o?: HTMLElement[]; ghi: () => Promise<unknown>; bao: string; kiem?: () => string | null;
  /** Form tự báo lỗi NHẬP ngay dưới ô sai (hoặc ngay trên nút ghi), không đưa lên đầu trang; `null` = xoá câu cũ. Trả `false` ⇒ lỗi không phải của ô nào, báo ở đầu trang như thường. */ baoTaiO?: (loi: string | ApiError | null) => boolean }): HTMLElement {
  const wrap = h("span", { class: "pay-inline" });
  const mo = h("button", { type: "button", class: "nut", "data-cap": opts.cap ?? "loi", "data-action": opts.action }, opts.nhan);
  mo.addEventListener("click", () => {
    const ghi = h("button", { type: "submit", class: "nut", "data-cap": "chinh" }, opts.nutGhi);
    const thoi = h("button", { type: "button", class: "nut", "data-cap": "phu" }, "Thôi");
    const form = h(
      "form",
      { class: opts.gian ? "pay-form is-gian" : "pay-form", "data-khoi": `xac-nhan-${opts.action}` },
      h("p", null, opts.cau),
      opts.o && opts.o.length ? h("div", { class: "grid two" }, ...opts.o) : null,
      h("div", { class: "handler-actions" }, ghi, thoi),
    ) as HTMLFormElement;
    thoi.addEventListener("click", () => replaceChildren(wrap, mo));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      opts.baoTaiO?.(null);
      const loiNhap = opts.kiem?.() ?? null;
      if (loiNhap) return opts.baoTaiO?.(loiNhap) ? undefined : hienLoiTaiCho(banner("danger", loiNhap));
      ghi.disabled = true;
      show(null);
      try {
        await opts.ghi();
        await load();
        if (bannerEl.hidden) show(banner("info", opts.bao));
      } catch (err) {
        ghi.disabled = false;
        if (!(err instanceof ApiError && opts.baoTaiO?.(err))) hienLoiTaiCho(errorBanner(err));
      }
    });
    replaceChildren(wrap, form);
  });
  wrap.append(mo);
  return wrap;
}

/** Nhãn khoản khách đã trả của đơn KHÔNG huỷ (ADR-0089 đ3: chưa "Đã giao" là "Khách hàng đã trả trước", sau đó "Đã thu") — một luật ở src/shared. */
const nhanTienDaTra = (order: Order): { nhan: string } => nhanTienLuat({ status: order.status, deliveredAt: order.deliveredAt });

/** «Khách hàng đã trả trước 0 ₫» không nói gì thêm nên không hiện; từ bước Đối tác đã trả đủ dòng này là «Đã thu» và luôn hiện, kể cả 0 ₫ (chủ dự án 26/12/2026). */
const hienDaTra = (order: Order, t: Api.OrderPaymentsResponse): boolean => t.daThu !== 0 || order.deliveredAt !== null;

/** Ô số tiền dùng chung cho các hàng thao tác cọc. */
function oSoTien(macDinh: number | null): HTMLInputElement {
  const o = h("input", { type: "text", inputmode: "numeric", autocomplete: "off", value: macDinh ? String(macDinh) : "" }) as HTMLInputElement;
  regroupMoney(o);
  o.addEventListener("input", () => regroupMoney(o));
  return o;
}
const oLyDo = (goiY: string): HTMLInputElement => h("input", { type: "text", autocomplete: "off", maxlength: "500", placeholder: goiY }) as HTMLInputElement;

/** «Sửa tiền khách đã trả» (ADR-0284 Đ4 mục 2, 3): form hai ô tại chỗ, chỉ gửi ô đã đổi. Ai sửa được và ô nào sửa được do máy chủ gửi (`suaDuoc`); trần cũng máy chủ canh. */
function nutSuaTienKhach(order: Order, n: NonNullable<NonNullable<TienKhachDon>["nhomKhach"]>): HTMLElement | null {
  if (!n.suaDuoc.khachDaTraDoiTac && !n.suaDuoc.nhoThuHo) return null;
  /** Ô số tiền kèm chỗ báo lỗi ngay dưới ô. */
  const o = (khoa: "k" | "x", nhan: string, so: number) => {
    const vao = oSoTien(so);
    if (so === 0) vao.value = "0";
    const loi = h("span", { class: "field-error", id: `sua-tien-khach-loi-${khoa}`, role: "alert", hidden: true });
    vao.setAttribute("aria-describedby", loi.id);
    vao.addEventListener("input", () => datLoi(null));
    return { khoa, vao, loi, so, doi: () => parseMoney(vao.value) !== so, el: h("label", null, `${nhan} (₫)`, vao, loi) };
  };
  const cacO = [
    ...(n.suaDuoc.khachDaTraDoiTac ? [o("k", NHAN_KHACH_DA_TRA_DOI_TAC, n.khachDaTraDoiTac)] : []),
    ...(n.suaDuoc.nhoThuHo ? [o("x", NHAN_NHO_THU_HO, n.nhoThuHo)] : []),
  ];
  const datLoi = (sai: { khoa: "k" | "x"; cau: string } | null): boolean => {
    let co = false;
    for (const x of cacO) {
      const cau = sai?.khoa === x.khoa ? sai.cau : null;
      replaceChildren(x.loi, ...(cau ? [icon("alert", 16), cau] : []));
      x.loi.hidden = cau === null;
      x.vao.setAttribute("aria-invalid", cau ? "true" : "false");
      if (!cau) continue;
      co = true;
      x.vao.focus({ preventScroll: true });
      x.el.scrollIntoView({ block: "center" }); // giữa khung: thanh dính cuối trang ở điện thoại không che câu báo
    }
    return co;
  };
  const doi = (): Partial<Api.SuaTienKhachInput> => Object.fromEntries(cacO.filter((x) => x.doi()).map((x) => [x.khoa === "k" ? "declaredDeposit" : "nhoThuHo", parseMoney(x.vao.value)]));
  return hangXacNhan({
    nhan: NUT_SUA_TIEN_KHACH, action: "sua-tien-khach", nutGhi: "Lưu", cap: "phu", gian: true,
    cau: CHU_SO_MOI.huongDanSuaTienKhach,
    o: cacO.map((x) => x.el),
    kiem: () => (cacO.some((x) => x.doi()) ? null : CHU_SO_MOI.suaTienKhachChuaDoi),
    baoTaiO: (loi) => {
      if (loi === null) return datLoi(null);
      const khoa = typeof loi === "string" ? cacO[0]!.khoa : oSaiTienKhach(loi.code);
      return khoa !== null && datLoi({ khoa, cau: typeof loi === "string" ? loi : loi.message });
    },
    ghi: () => api(`/api/orders/${encodeURIComponent(order.id)}/tien-khach`, { method: "PUT", body: { expectedUpdatedAt: order.updatedAt, ...doi() } satisfies Api.SuaTienKhachInput }),
    bao: CHU_SO_MOI.baoDaSuaTienKhach,
  });
}

/**
 * Tiền cọc của ĐƠN HUỶ (ADR-0089 đ2, đ9b): nhãn "Cọc giữ lại – khách huỷ" / "Khách hàng đã trả trước", đã duyệt / đã hoàn / đã chuyển / còn giữ, khoản duyệt,
 * dòng "đã hoàn ngoài hệ thống". Nút theo CỜ máy chủ (`can()` của đúng ô); máy chủ vẫn kiểm lại. Không vẽ màn mới (GĐ kế hoạch §3.5 — hàng nút cùng kiểu).
 */
function khoiCoc(order: Order, c: Api.CocDonDto): HTMLElement {
  // ADR-0284 Đ8 mục 1: Tour Đảo chưa thu gì ⇒ chỉ lý do huỷ (và nút xếp nhóm lý do), không dòng tiền nào; số khách đã trả đối tác nằm ở nhóm tiền của khách.
  const coTien = !c.chuaCoTien;
  const rows: HTMLElement[] = [
    // Dòng chữ dài dùng cặp thường (giá trị tự xuống dòng); cặp «số» giữ giá trị một dòng nên chỉ dành cho số tiền trần — chữ kèm theo xuống dòng riêng bên dưới.
    kv("Lý do huỷ", `${c.lyDoNhan} · ${c.nhomNhan} · ngày ${ngayDayDu(c.ngayHuy)}`),
    ...(coTien ? [kvSo(c.nhan, vnd(c.daTra), "strong")] : []),
  ];
  if (c.nhanPhu) rows.push(h("p", { class: "muted" }, c.nhanPhu));
  // Chủ 28/10: SV-DH-13 «ghi đủ các dòng» (dư đã trả lại trước khi huỷ), SV-DH-04 chữ «Đã hoàn trả» — cùng chữ với thông báo gửi khách.
  if (c.hoanTruocHuy > 0) rows.push(kvSo("Đã trả lại khách trước khi huỷ", vnd(c.hoanTruocHuy)));
  if (c.dangDoiChieu > 0) rows.push(kvSo("Đang đối chiếu", vnd(c.dangDoiChieu)), h("p", { class: "muted" }, "Khách khai chuyển khoản, chưa xác nhận."));
  if (c.daDuyet > 0) rows.push(kvSo("Đã duyệt hoàn / chuyển", vnd(c.daDuyet)));
  if (c.daChi > 0) rows.push(kvSo("Đã hoàn trả", vnd(c.daChi)));
  if (c.daChuyen > 0) rows.push(kvSo("Đã chuyển sang đơn mới", vnd(c.daChuyen)));
  if (c.choChi > 0) rows.push(kvSo("Chờ chi", vnd(c.choChi)));
  if (coTien) rows.push(kvSo("Công ty còn giữ", vnd(c.conGiu), "strong"));
  if (c.nguoiGiu?.length) rows.push(kv("Người chưa nộp tiền", c.nguoiGiu.map((g) => `${g.ten}: ${vnd(g.soTien)}`).join("; ")));

  const khoan = c.khoanDuyet.map((k) => {
    const nut: HTMLElement[] = [];
    if (k.loai === "hoan" && c.coTheChi && k.conLai > 0) {
      const so = oSoTien(k.conLai);
      const hinhThuc = h("select", null, ...(["BANK_TRANSFER", "CASH", "OTHER"] as const).map((m) => h("option", { value: m }, METHOD_LABEL[m]))) as HTMLSelectElement;
      nut.push(hangXacNhan({
        nhan: "Ghi đã hoàn tiền đơn huỷ", action: "coc-chi", nutGhi: "Ghi đã hoàn tiền đơn huỷ",
        cau: `Ghi đã hoàn cho khách theo khoản duyệt ${vnd(k.soTien)} (còn ${vnd(k.conLai)}). Người duyệt không tự chi.`,
        o: [h("label", null, "Số tiền (₫)", so), h("label", null, "Hình thức", hinhThuc)],
        kiem: () => (parseMoney(so.value) > 0 ? null : "Nhập số tiền đã hoàn."),
        ghi: () => api(`/api/orders/${encodeURIComponent(order.id)}/coc/chi`, { method: "POST", body: { duyetId: k.id, soTien: parseMoney(so.value), hinhThuc: hinhThuc.value, nguoiTra: "cong_ty" } }),
        bao: "Đã ghi hoàn tiền đơn huỷ.",
      }));
    }
    if (k.loai === "chuyen" && c.coTheChuyen && k.conLai > 0) {
      // ADR-0171 Đ3: tiền do ai đang giữ thì ghi đúng người đó; không ai giữ thì mới là Công ty. Nhiều người giữ: chọn một người, số tiền không vượt phần người đó giữ.
      const giu = c.nguoiGiu ?? [];
      const macDinh = giu.length > 0 ? Math.min(k.conLai, giu[0]!.soTien) : k.conLai; // số mặc định ĐÃ kẹp theo phần người đầu tiên giữ
      const so = oSoTien(macDinh);
      const chonGiu = giu.length > 1 ? (h("select", null, ...giu.map((g) => h("option", { value: g.partyId }, `${g.ten} (${vnd(g.soTien)})`))) as HTMLSelectElement) : null;
      chonGiu?.addEventListener("change", () => { const g = giu.find((x) => x.partyId === chonGiu.value); if (g) { so.value = String(Math.min(k.conLai, g.soTien)); regroupMoney(so); } });
      const nguoiGiu = (): "cong_ty" | { partyId: string } => (giu.length === 0 ? "cong_ty" : { partyId: chonGiu ? chonGiu.value : giu[0]!.partyId });
      const cauGiu = giu.length === 0 ? "tiền do Công ty giữ" : giu.length === 1 ? `tiền do ${giu[0]!.ten} giữ` : "chọn người chưa nộp tiền về công ty";
      nut.push(hangXacNhan({
        nhan: "Chuyển tiền sang đơn mới", action: "coc-chuyen", nutGhi: "Ghi chuyển",
        cau: `Chuyển sang đơn ${k.donNhan ?? ""} (${cauGiu}). Số tiền nhập ở ô bên dưới, tối đa ${giu.length > 1 ? "phần người được chọn đang giữ" : vnd(macDinh)}. Người duyệt không tự chuyển.`,
        o: [...(chonGiu ? [h("label", null, "Người chưa nộp tiền", chonGiu)] : []), h("label", null, "Số tiền (₫)", so)],
        kiem: () => (parseMoney(so.value) > 0 ? null : "Nhập số tiền chuyển."),
        ghi: () => api(`/api/orders/${encodeURIComponent(order.id)}/coc/chuyen`, { method: "POST", body: { duyetId: k.id, soTien: parseMoney(so.value), nguoiGiu: nguoiGiu() } }),
        bao: "Đã chuyển tiền sang đơn mới.",
      }));
    }
    if ((k.loai === "chuyen" ? c.coTheDuyetChuyen : c.coTheDuyet) && k.conLai > 0 && k.daHuy === 0) {
      const so = oSoTien(k.conLai);
      const lyDo = oLyDo("Vì sao bỏ duyệt (bắt buộc)");
      nut.push(hangXacNhan({
        nhan: "Bỏ duyệt phần chưa trả", action: "coc-huy-duyet", nutGhi: "Bỏ duyệt phần chưa trả",
        cau: `Huỷ phần chưa chi của khoản duyệt (tối đa ${vnd(k.conLai)}).`,
        o: [h("label", null, "Số tiền (₫)", so), h("label", null, "Lý do", lyDo)],
        kiem: () => (parseMoney(so.value) <= 0 ? "Nhập số tiền bỏ duyệt." : lyDo.value.trim() ? null : "Nhập lý do."),
        ghi: () => api(`/api/orders/${encodeURIComponent(order.id)}/coc/duyet/${encodeURIComponent(k.id)}/huy`, { method: "POST", body: { soTien: parseMoney(so.value), lyDo: lyDo.value.trim() } }),
        bao: "Đã bỏ duyệt phần chưa trả.",
      }));
    }
    return h(
      "li",
      { "data-khoi": "khoan-duyet" },
      `${ngayNganHomNay(k.ngayDuyet)} · ${k.loai === "chuyen" ? `Duyệt chuyển sang ${k.donNhan ?? "đơn mới"}` : "Duyệt hoàn"} ${vnd(k.soTien)}`,
      k.daHuy > 0 ? ` (đã huỷ duyệt ${vnd(k.daHuy)})` : "",
      ` — còn ${vnd(k.conLai)}${k.lyDo ? ` · ${k.lyDo}` : ""}${k.nguoiDuyet ? ` · ${k.nguoiDuyet}` : ""}`, // Đối tác: máy chủ bỏ lý do + người duyệt (D-1)
      nut.length ? h("span", { class: "kt-actions" }, ...nut) : null,
    );
  });
  const ngoai = c.hoanNgoaiDong.map((g) => {
    const nhanTT = g.trangThai === "da_xac_nhan" ? "đã xác nhận" : g.trangThai === "tu_choi" ? "bị từ chối" : "chờ Quản trị xác nhận";
    const nut: HTMLElement[] = [];
    if (g.trangThai === "cho_xac_nhan" && c.coTheXacNhanHoanNgoai) {
      nut.push(hangXacNhan({
        nhan: "Xác nhận", action: "coc-xac-nhan-ngoai", nutGhi: "Xác nhận",
        cau: `Xác nhận công ty đã trả tay ${vnd(g.soTien)} cho khách? Người ghi không tự xác nhận.`,
        ghi: () => api(`/api/orders/${encodeURIComponent(order.id)}/coc/hoan-ngoai/${encodeURIComponent(g.id)}/xac-nhan`, { method: "POST", body: { dongY: true } }),
        bao: "Đã xác nhận dòng đã trả khách từ trước.",
      }));
      const lyDo = oLyDo("Vì sao từ chối (bắt buộc)");
      nut.push(hangXacNhan({
        nhan: "Từ chối", action: "coc-tu-choi-ngoai", nutGhi: "Từ chối",
        cau: "Từ chối dòng này (Quản trị hệ thống ghi lại được).", o: [h("label", null, "Lý do", lyDo)],
        kiem: () => (lyDo.value.trim() ? null : "Nhập lý do từ chối."),
        ghi: () => api(`/api/orders/${encodeURIComponent(order.id)}/coc/hoan-ngoai/${encodeURIComponent(g.id)}/xac-nhan`, { method: "POST", body: { dongY: false, lyDo: lyDo.value.trim() } }),
        bao: "Đã từ chối dòng đã trả khách từ trước.",
      }));
    }
    return h("li", { "data-khoi": "hoan-ngoai" }, `Đã trả khách từ trước ${vnd(g.soTien)} · ${nhanTT}${g.lyDo ? ` · ${g.lyDo}` : ""}`, nut.length ? h("span", { class: "kt-actions" }, ...nut) : null);
  });

  const nut: HTMLElement[] = [];
  if (c.coThePhanLoai) {
    const nhom = h("select", null, ...(["KHACH_HUY", "CONG_TY_HUY", "LAP_LAI"] as const).map((v) => h("option", { value: v }, NHOM_HUY_NHAN[v]))) as HTMLSelectElement;
    const lyDo = oLyDo("Vì sao xếp nhóm này (bắt buộc)");
    nut.push(hangXacNhan({
      nhan: "Xếp nhóm lý do huỷ", action: "phan-loai-huy", nutGhi: "Lưu nhóm",
      cau: "Lý do huỷ đang “chưa kết luận”. Chọn nhóm (quyết định giữ thu trước và hạn hoàn):",
      o: [h("label", null, "Nhóm", nhom), h("label", null, "Lý do", lyDo)],
      kiem: () => (lyDo.value.trim() ? null : "Nhập lý do xếp nhóm."),
      ghi: () => api(`/api/orders/${encodeURIComponent(order.id)}/cancel-reason`, { method: "POST", body: { nhom: nhom.value, lyDo: lyDo.value.trim() } }),
      bao: "Đã xếp nhóm lý do huỷ.",
    }));
  }
  if (c.coTheDuyet || c.coTheDuyetChuyen) {
    // ADR-0120 Điều 2: mỗi lựa chọn hiện theo ĐÚNG ô của nó (Kế toán chỉ thấy "Chuyển sang đơn mới"); máy chủ kiểm lại.
    const loai = h("select", null,
      ...(c.coTheDuyet ? [h("option", { value: "hoan" }, "Hoàn cho khách")] : []),
      ...(c.coTheDuyetChuyen ? [h("option", { value: "chuyen" }, "Chuyển sang đơn mới")] : []),
    ) as HTMLSelectElement;
    const so = oSoTien(null);
    const donNhan = h("input", { type: "text", autocomplete: "off", placeholder: "Mã đơn nhận (khi chuyển)" }) as HTMLInputElement;
    const lyDo = oLyDo("Vì sao hoàn / chuyển (bắt buộc)");
    nut.push(hangXacNhan({
      nhan: c.coTheDuyet ? "Duyệt hoàn tiền cho khách" : "Duyệt chuyển sang đơn mới", action: "coc-duyet", nutGhi: "Duyệt",
      cau: `Công ty còn giữ ${vnd(c.conGiu)}.${c.nhom === "KHACH_HUY" ? ` Hạn hoàn: ${ngayDayDu(c.han)}.` : ""} Người duyệt không tự chi.`,
      o: [h("label", null, "Loại", loai), h("label", null, "Số tiền (₫)", so), h("label", null, "Đơn nhận", donNhan), h("label", null, "Lý do", lyDo)],
      kiem: () => (parseMoney(so.value) <= 0 ? "Nhập số tiền." : !lyDo.value.trim() ? "Nhập lý do." : loai.value === "chuyen" && !donNhan.value.trim() ? "Nhập mã đơn nhận." : null),
      ghi: () => api(`/api/orders/${encodeURIComponent(order.id)}/coc/duyet`, {
        method: "POST",
        body: loai.value === "chuyen"
          ? { loai: "chuyen", soTien: parseMoney(so.value), lyDo: lyDo.value.trim(), donNhan: donNhan.value.trim() }
          : { loai: "hoan", soTien: parseMoney(so.value), lyDo: lyDo.value.trim() },
      }),
      bao: "Đã duyệt.",
    }));
  }
  if (c.coTheGhiHoanNgoai) {
    const so = oSoTien(c.conGiu);
    const lyDo = oLyDo("Đã trả tay khách thế nào (bắt buộc, không số tài khoản)");
    nut.push(hangXacNhan({
      nhan: "Ghi khoản đã trả khách từ trước", action: "coc-ghi-ngoai", nutGhi: "Ghi",
      cau: "Đơn huỷ trước khi có lệnh hoàn thu trước: ghi khoản công ty đã trả tay cho khách (cần Quản trị xác nhận mới tính).",
      o: [h("label", null, "Số tiền (₫)", so), h("label", null, "Lý do", lyDo)],
      kiem: () => (parseMoney(so.value) <= 0 ? "Nhập số tiền." : lyDo.value.trim() ? null : "Nhập lý do."),
      ghi: () => api(`/api/orders/${encodeURIComponent(order.id)}/coc/hoan-ngoai`, { method: "POST", body: { soTien: parseMoney(so.value), lyDo: lyDo.value.trim() } }),
      bao: "Đã ghi — chờ Quản trị xác nhận.",
    }));
  }
  return h(
    "div",
    { class: "kt-khoi", "data-khoi": "coc-don-huy" },
    coTien ? h("h3", null, "Tiền của đơn huỷ") : null,
    ...rows,
    khoan.length ? h("ul", { class: "pay-list" }, ...khoan) : null,
    ngoai.length ? h("ul", { class: "pay-list" }, ...ngoai) : null,
    nut.length ? h("div", { class: "handler-actions" }, ...nut) : null,
  );
}

/**
 * ADR-0196 Đ6, Đ10, Đ11: ảnh biên lai ở dòng khoản thu — khoá `bienLai` chỉ có khi người xem giữ ô xem ảnh (Kế toán, Toàn quyền, Đối tác lập đơn; máy chủ quyết).
 * Có ảnh ⇒ liên kết «Ảnh chuyển khoản» (tên cũ «Xem biên lai», ADR-0295 F2) mở ảnh qua Worker (nhật ký trước, máy chủ kiểm lại); còn lại ⇒ câu trạng thái («ảnh chưa tải xong», «Biên lai đã được gỡ», «Chưa có biên lai»).
 */
function oBienLaiLanThu(order: Order, receiptId: string, tt: NonNullable<Api.LanThuDto["bienLai"]>): HTMLElement {
  const cau = cauTrangThaiBienLai(tt);
  if (cau !== null) return h("span", { class: "muted", "data-bien-lai": tt }, ` · ${cau}`);
  return h("a", { class: "nut", "data-cap": "loi", href: duongBienLai(order.id, receiptId), target: "_blank", rel: "noopener", "data-action": "xem-bien-lai", "data-bien-lai": tt }, NHAN_XEM_BIEN_LAI);
}

/** ADR-0120 Điều 1 mục 3: dòng nhắc Kế toán dưới khoản "Công ty thu" đang đối chiếu — người khai, số tiền, số ngày chờ (quá 3 ngày thì nổi màu cảnh báo). Không số điện thoại / tài khoản / mã giao dịch. */
function nhacDoiChieuLanThu(t: Api.OrderPaymentsResponse, l: Api.LanThuDto): HTMLElement | null {
  // Chỉ khoản CHUYỂN KHOẢN mới là "đang đối chiếu" (ADR-0120 Điều 1): tiền mặt "Công ty thu" vẫn là nợ giữ hộ (H3 cũ), không nhắc kiểu này.
  if (!t.keToan!.choXacNhan.includes(l.id) || l.daDao || l.laDongDao || l.hinhThuc !== METHOD_LABEL.BANK_TRANSFER) return null;
  const soNgay = soNgayCho(l.ghiLuc, new Date());
  return h("p", { class: quaHanDoiChieu(soNgay) ? "dd-canh-xn is-do" : "muted", "data-khoi": "nhac-doi-chieu" }, cauNhacKhoan({ nguoiKhai: l.nguoiGhi ?? null, soTienDaDinhDang: vnd(l.soTien), soNgay }));
}

/** Nút trên từng khoản thu: "Xác nhận đã nhận" (Công ty thu – CK do người khác khai — H3), "Đảo" (ghi dòng đảo, bắt buộc lý do; gồm khoản thu "chưa rõ" từ cọc cũ). */
function nutKeToanLanThu(order: Order, t: Api.OrderPaymentsResponse, l: Api.LanThuDto): HTMLElement | null {
  const nut: HTMLElement[] = [];
  if (t.keToan!.choXacNhan.includes(l.id)) {
    const laCK = l.hinhThuc === METHOD_LABEL.BANK_TRANSFER;
    const ma = laCK ? oMaGiaoDich() : null;
    const hinhThuc = (Object.keys(METHOD_LABEL) as (keyof typeof METHOD_LABEL)[]).find((m) => METHOD_LABEL[m] === l.hinhThuc) ?? "OTHER";
    nut.push(
      hangXacNhan({
        nhan: "Công ty đã nhận tiền", action: "xac-nhan-ck", nutGhi: "Công ty đã nhận tiền",
        cau: cauXacNhanDaNhan({ hinhThuc, soTien: vnd(l.soTien) }),
        o: ma?.o,
        kiem: () => loiCuaMa(ma?.doc() ?? null),
        ghi: async () => {
          try {
            return await guiCoCanhBaoTrung((boQua) => api(`/api/ledger/company-receipts/${encodeURIComponent(l.id)}/confirm`, { method: "POST", body: { ...thanCuaMa(ma?.doc() ?? null), ...(boQua ? { boQuaTrung: boQua } : {}) } }));
          } catch (err) {
            ma?.tuLoi(err);
            throw err;
          }
        },
        bao: `Đã xác nhận công ty nhận ${vnd(l.soTien)}.`,
      }),
    );
  }
  // ADR-0132 điều 2: khoản khách trả cho đại lý / tại quầy nhà cung cấp do người không ghi sổ khai ⇒ «Bên kia đã nhận» (một lô: dấu xác nhận + nợ bên kia → Tour Đảo).
  // Bên kia báo không nhận ⇒ «Huỷ khoản thu» bên dưới (đơn chưa giao). Không mã giao dịch: tiền vào tài khoản của bên kia (ADR-0132 điều 4).
  // ADR-0246 Đ4: lời khai ghi kèm khoản nộp đang chờ được công nhận cùng lần «Xác nhận đã nhận» của khoản nộp ⇒ không có nút riêng (máy chủ gửi cờ `kemKhoanNopCho`).
  if (t.keToan!.choBenKia.includes(l.id) && l.kemKhoanNopCho !== true) {
    nut.push(
      hangXacNhan({
        nhan: "Đại lý, nhà cung cấp đã nhận tiền", action: "ben-kia-da-nhan", nutGhi: "Đại lý, nhà cung cấp đã nhận tiền",
        cau: cauBenKiaDaNhan(l.nguoiThu, vnd(l.soTien)),
        ghi: () => api(`/api/ledger/counterparty-receipts/${encodeURIComponent(l.id)}/confirm`, { method: "POST", body: {} }),
        bao: `Đã ghi bên kia nhận ${vnd(l.soTien)}.`,
      }),
    );
  }
  // ADR-0287 mục 5: tiền mặt nhân viên đã thu ở đơn theo luật sổ mới — Kế toán xác nhận thì nợ của đối tác mới giảm. Báo sai ⇒ «Huỷ khoản thu» bên dưới kèm lý do. Chữ tạm (màn làm ở lát L4).
  if (t.keToan!.choNhanVien?.includes(l.id)) {
    // Đối tác đã trả rồi mà khách cũng trả (lời chủ 25/12/2026): nói rõ số vượt trước khi bấm.
    const vuot = t.noDoiTac ? soVuotCongNo(l.soTien, t.noDoiTac.no) : 0;
    nut.push(
      hangXacNhan({
        nhan: NUT_XAC_NHAN_TIEN_MAT, action: "nhan-vien-da-thu", nutGhi: NUT_XAC_NHAN_TIEN_MAT,
        cau: vuot > 0 ? CHU_SO_MOI.hoiXacNhanTienMatVuot(l.nguoiThu, vnd(l.soTien), t.noDoiTac!.no > 0 ? vnd(t.noDoiTac!.no) : null, vnd(l.soTien - t.noDoiTac!.no)) : CHU_SO_MOI.hoiXacNhanTienMat(l.nguoiThu, vnd(l.soTien)),
        ghi: () => api(`/api/ledger/counterparty-receipts/${encodeURIComponent(l.id)}/confirm`, { method: "POST", body: vuot > 0 ? { vuotDaXem: vuot } : {} }),
        bao: CHU_SO_MOI.baoXacNhanTienMat(vnd(l.soTien)),
      }),
    );
  }
  // ADR-0088 đ2, đ3: "Sửa khoản thu đã ghi" — đường sửa sai của khoản thu (sau Đã giao là đường DUY NHẤT; "Đảo" đơn lẻ bị máy chủ chặn nên ẩn). Một khoản thu cũ → một
  // khoản thu đúng (API nhận N → M; màn này làm ca hay gặp). Đơn huỷ đi qua khối cọc.
  // Người kiểm I-1 (19/10): tài khoản giữ quyền Đối tác không thấy «Sửa khoản thu» — máy chủ chặn cùng luật (`ghiSoNoiBo`).
  // ADR-0178 Đ1 mục 2: đơn mang dấu Tắt — ô người thu chỉ có hồ sơ người lập (`luaChonNguoiThuSoKeToan`); người lập chưa gắn hồ sơ ⇒ không có lựa chọn ⇒ ẩn thao tác.
  const laCongTy = l.nguoiThu === "Công ty";
  const chonSua = luaChonNguoiThuSoKeToan(t.kenhThu, [
    { value: "cong_ty", nhan: "Công ty" },
    ...(!laCongTy && l.nguoiThuPartyId ? [{ value: l.nguoiThuPartyId, nhan: `${l.nguoiThu} (người thu tiền cũ)` }] : []),
    ...t.keToan!.dangGiu.filter((d) => d.partyId !== l.nguoiThuPartyId).map((d) => ({ value: d.partyId, nhan: d.ten })),
  ]);
  const donMoiDaChot = luatSoMoi(order) && Boolean(t.deliveredAt); // ADR-0283 Đ9: sau chốt chỉ còn yêu cầu điều chỉnh hai người (máy chủ từ chối cùng luật)
  if (!donMoiDaChot && chonSua.length > 0 && ghiSoNoiBo(staff!, "ledger.write") && hienNutSuaKhoanThu(l, { choXacNhan: t.keToan!.choXacNhan, choNhanVien: t.keToan!.choNhanVien, donDaHuy: order.status === "cancelled" })) {
    const so = h("input", { type: "text", inputmode: "numeric", autocomplete: "off", value: String(l.soTien) }) as HTMLInputElement;
    regroupMoney(so);
    so.addEventListener("input", () => regroupMoney(so));
    // Kiểm độc lập vòng 3: mặc định ĐÚNG hình thức và người thu của khoản thu cũ — chỉ sửa số tiền thì không vô tình đổi người thu (đổi sang "Công ty" xoá khoản
    // nhân viên đang giữ).
    // ADR-0225 Đ2: KHÔNG lọc hình thức ở đây (kiểm độc lập 21/11, I1): ô người thu chỉ mang id hồ sơ nên giao diện không biết là đại lý hay nhân viên; lọc sẽ đổi âm thầm hình thức
    // của khoản đại lý chuyển khoản. Máy chủ chặn đúng ca (409 don_doi_tac_chi_tien_mat, câu lời thường).
    const hinhThuc = h("select", null, ...(["CASH", "BANK_TRANSFER", "OTHER"] as const).map((m) => h("option", { value: m, selected: METHOD_LABEL[m] === l.hinhThuc }, METHOD_LABEL[m]))) as HTMLSelectElement;
    const macDinh = laCongTy ? "cong_ty" : (l.nguoiThuPartyId ?? "");
    const nguoiThu = h("select", { "data-khoi": "sua-nguoi-thu" }, ...chonSua.map((c) => h("option", { value: c.value, selected: c.value === macDinh }, c.nhan))) as HTMLSelectElement;
    const lyDoThay = h("input", { type: "text", autocomplete: "off", maxlength: "500", placeholder: "Vì sao sửa (ít nhất 10 ký tự)" }) as HTMLInputElement;
    // ADR-0092 Đ6: khoản thu mới CK – Công ty thu cần mã — điền sẵn mã + số thực chuyển của khoản thu cũ (thay một-đổi-một); máy chủ không tự chép.
    const maThay = oMaGiaoDich({ ma: l.maGiaoDich, soThucChuyen: l.soThucChuyen });
    const capNhatMaThay = () => maThay.hien(hinhThuc.value === "BANK_TRANSFER" && nguoiThu.value === "cong_ty");
    hinhThuc.addEventListener("change", capNhatMaThay);
    nguoiThu.addEventListener("change", capNhatMaThay);
    capNhatMaThay();
    nut.push(
      hangXacNhan({
        nhan: "Sửa khoản thu đã ghi", action: "thay-lan-thu", nutGhi: "Lưu khoản thu đúng",
        cau: `Sửa khoản ${vnd(l.soTien)} (người thu tiền: ${l.nguoiThu}): khoản cũ được ghi «đã huỷ» và khoản đúng được ghi thay, cùng một lần. Chỉ đổi người thu tiền khi tiền thật sự đang ở người khác (đổi sang Công ty thì người thu tiền cũ không còn phải nộp khoản này).${t.deliveredAt ? " Đơn đã tới bước Đối tác đã trả đủ: tổng đã thu phải giữ nguyên." : ""}`,
        o: [h("label", null, "Số tiền đúng (₫)", so), h("label", null, "Hình thức", hinhThuc), h("label", null, "Người thu tiền đúng", nguoiThu), ...maThay.o, h("label", null, "Lý do", lyDoThay)],
        kiem: () => (parseMoney(so.value) <= 0 ? "Nhập số tiền." : lyDoThay.value.trim().length < 10 ? "Lý do ít nhất 10 ký tự." : loiCuaMa(maThay.doc())),
        ghi: async () => {
          try {
            return await guiCoCanhBaoTrung((boQua) => api("/api/ledger/receipt-replacements", {
              method: "POST",
              body: { ...{
                orderId: order.id, cu: [l.id], lyDo: lyDoThay.value.trim(),
                moi: [{ soTien: parseMoney(so.value), hinhThuc: hinhThuc.value, nguoiThu: nguoiThu.value === "cong_ty" ? "cong_ty" : { partyId: nguoiThu.value }, ...thanCuaMa(maThay.doc()) }],
              }, ...(boQua ? { boQuaTrung: boQua } : {}) },
            }));
          } catch (err) {
            maThay.tuLoi(err);
            throw err;
          }
        },
        bao: "Đã sửa khoản thu.",
      }),
    );
  }
  // BL-SDL2-DAO-DONG-TM (b): tài khoản giữ quyền Đối tác (kể cả lai) không thấy nút — máy chủ chặn cùng luật.
  if (!l.daDao && !l.laDongDao && !t.deliveredAt && duocHuyKhoanSo(staff!)) {
    const lyDo = h("input", { type: "text", autocomplete: "off", maxlength: "500", placeholder: "Vì sao huỷ (bắt buộc)" }) as HTMLInputElement;
    nut.push(
      hangXacNhan({
        nhan: l.traLai ? "Huỷ khoản trả lại" : "Huỷ khoản thu", action: "dao-lan-thu", nutGhi: "Huỷ khoản này",
        cau: `Huỷ khoản ${l.traLai ? "trả lại khách" : "thu"} ${vnd(l.soTien)} (người thu tiền: ${l.nguoiThu})? Sổ vẫn giữ dòng cũ (ghi «đã huỷ») và thêm một dòng ngược lại. Chỉ dùng khi ghi nhầm hẳn; sai số tiền, hình thức hay người thu tiền thì dùng «Sửa khoản thu đã ghi».`,
        o: [h("label", null, "Lý do", lyDo)],
        kiem: () => (lyDo.value.trim() ? null : "Nhập lý do huỷ."),
        ghi: () => api("/api/ledger/adjustments", { method: "POST", body: { loai: "dao_lan_thu", receiptId: l.id, lyDo: lyDo.value.trim() } }),
        bao: `Đã huỷ khoản ${l.traLai ? "trả lại khách" : "thu"} ${vnd(l.soTien)}.`,
      }),
    );
  }
  return nut.length ? h("span", { class: "kt-actions" }, ...nut) : null;
}

/** ADR-0116: đơn đã giao — mở đề nghị phân định (ô attribution.request) và lối sang màn «Phân định trách nhiệm». Hoàn khách sau Đã giao chỉ đi đường này. */
function khoiPhanDinh(order: Order, t: Api.OrderPaymentsResponse): HTMLElement | null {
  if (!t.deliveredAt || luatSoMoi(order) || order.status === "cancelled" || !can(staff!, "attribution.request") || holdsPartner(staff!)) return null;
  const so = h("input", { type: "text", inputmode: "numeric", autocomplete: "off" }) as HTMLInputElement;
  so.addEventListener("input", () => regroupMoney(so));
  const lyDo = h("input", { type: "text", autocomplete: "off", maxlength: "300", placeholder: "Việc gì đã xảy ra (ít nhất 10 ký tự)" }) as HTMLInputElement;
  return h("div", { class: "pay-inline", "data-khoi": "phan-dinh" },
    hangXacNhan({
      nhan: "Đề nghị hoàn, bồi thường", action: "de-nghi-phan-dinh", nutGhi: "Gửi đề nghị",
      cau: "Khách cần được hoàn hoặc bồi thường, hoặc sổ đã ghi nhầm sau khi đơn đã tới bước Đối tác đã trả đủ: gửi đề nghị để Quản trị hoặc Quản trị hệ thống quyết định ai chịu.",
      o: [h("label", null, "Số tiền đề nghị (₫)", so), h("label", null, "Lý do", lyDo)],
      kiem: () => (parseMoney(so.value) <= 0 ? "Nhập số tiền." : lyDo.value.trim().length < 10 ? "Lý do ít nhất 10 ký tự." : null),
      ghi: () => api("/api/ledger/phan-dinh", { method: "POST", body: { orderId: order.id, soTien: parseMoney(so.value), lyDo: lyDo.value.trim() } }),
      bao: "Đã gửi đề nghị hoàn, bồi thường.",
    }),
    h("a", { class: "nut", "data-cap": "loi", href: "/phan-dinh" }, "Xem các đề nghị"),
  );
}

/** Khối Kế toán dưới danh sách khoản thu: ai đang giữ tiền của công ty vì đơn này → "Đã nộp về công ty"; khách trả dư → "Ghi hoàn cho khách". */
function khoiKeToan(order: Order, t: Api.OrderPaymentsResponse): HTMLElement | null {
  const kt = t.keToan!;
  // ADR-0092 Đ2b (V2.6): "Đã nộp" chỉ gồm tiền mặt người đó đang giữ — phần "Công ty thu – CK" chờ xác nhận đi đường "Xác nhận đã nhận" (một dòng giữ hộ
  // tất toán MỘT lần). Người khai nộp bù khoản chuyển khoản không về thì Kế toán ghi ở sổ (số máy chủ kẹp).
  const dong: HTMLElement[] = dongDangGiuHien(kt.dangGiu, { soLuongA: luatSoMoi(order), benDatId: order.bookerPartyId }).map((d) => {
    const tienMat = d.soTien - d.choXacNhan;
    return h(
      "li",
      { "data-khoi": "dang-giu" },
      // Chủ chọn 22/12/2026 «Ghi rõ tiền đang giữ»: đơn đi luật công nợ chưa chốt bước — dòng của bên đặt là tiền khách đang giữ, gồm cả hoa hồng (không phải số phải thu thứ hai).
      cauTienDangGiu(d.ten, vnd(d.soTien), Boolean(t.noDoiTac) && !t.deliveredAt && d.partyId === order.bookerPartyId),
      d.choXacNhan > 0 ? ` (gồm ${vnd(d.choXacNhan)} chuyển khoản chờ xác nhận) ` : " ",
      tienMat > 0 && ghiSoNoiBo(staff!, "ledger.write") // người kiểm I-1: tài khoản giữ quyền Đối tác không ghi «Đã nộp» (máy chủ chặn cùng luật)
        ? hangXacNhan({
          nhan: "Đã nộp về công ty", action: "da-nop", nutGhi: "Ghi đã nộp",
          cau: `Ghi ${d.ten} đã nộp ${vnd(tienMat)} của đơn này về công ty?`,
          ghi: () => api("/api/ledger/settlements", { method: "POST", body: { chieu: "nop", partyId: d.partyId, phanBo: [{ orderId: order.id, soTien: tienMat }] } }),
          bao: `Đã ghi ${d.ten} nộp ${vnd(tienMat)}.`,
        })
        : null,
    );
  });
  let hoan: HTMLElement | null = null;
  if (t.du > 0 && !(luatSoMoi(order) && t.deliveredAt) && ghiSoNoiBo(staff!, "payment.refund")) {
    const soTien = h("input", { type: "text", inputmode: "numeric", autocomplete: "off", value: String(t.du) }) as HTMLInputElement;
    regroupMoney(soTien);
    soTien.addEventListener("input", () => regroupMoney(soTien));
    const hinhThuc = h("select", null, ...(["BANK_TRANSFER", "CASH", "OTHER"] as const).map((m) => h("option", { value: m }, METHOD_LABEL[m]))) as HTMLSelectElement;
    const nguoiTra = h("select", null, h("option", { value: "cong_ty" }, "Công ty"), ...kt.dangGiu.map((d) => h("option", { value: d.partyId }, d.ten))) as HTMLSelectElement;
    // Lời chủ 25/12/2026 (đơn luật sổ mới có tiền khách trả tại quầy): khoản hoàn thuộc phần nào quyết định hướng dẫn viên có thu lại hay không — không chọn sẵn.
    const quay = kt.hoanPhanQuay ?? [];
    const thuocPhan = h("select", { "data-khoi": "hoan-thuoc-phan" }, h("option", { value: "" }, "Chọn"), h("option", { value: "tour_dao" }, CHU_SO_MOI.hoanPhanTourDao), ...quay.map((q) => h("option", { value: q.partyId }, CHU_SO_MOI.hoanPhanQuay(q.ten)))) as HTMLSelectElement;
    hoan = hangXacNhan({
      nhan: "Ghi đã trả lại tiền thừa", action: "ghi-hoan", nutGhi: "Ghi đã trả lại tiền thừa", gian: luatSoMoi(order),
      cau: `Khách đã trả dư ${vnd(t.du)}. Ghi số tiền đã hoàn cho khách:`,
      o: [h("label", null, "Số tiền (₫)", soTien), h("label", null, "Hình thức", hinhThuc), h("label", null, "Người trả cho khách", nguoiTra), ...(quay.length > 0 ? [h("label", null, CHU_SO_MOI.hoanThuocPhan, thuocPhan)] : [])],
      kiem: () => (parseMoney(soTien.value) <= 0 ? "Nhập số tiền hoàn." : quay.length > 0 && !thuocPhan.value ? CHU_SO_MOI.hoanChonPhan : null),
      ghi: () =>
        api("/api/ledger/refunds", {
          method: "POST",
          body: { orderId: order.id, soTien: parseMoney(soTien.value), hinhThuc: hinhThuc.value, nguoiTra: nguoiTra.value === "cong_ty" ? "cong_ty" : { partyId: nguoiTra.value }, ...(quay.length > 0 ? { thuocPhan: thuocPhan.value === "tour_dao" ? "tour_dao" : { nhaCungCapPartyId: thuocPhan.value } } : {}) },
        }),
      bao: "Đã ghi hoàn cho khách.",
    });
  }
  // ADR-0088 đ2 + kiểm độc lập vòng 3: đơn đã ở bước Đã giao mà đã thu < phải thu (dữ liệu lệch từ trước bản vá) — ghi bù bằng lệnh sửa khoản thu KHÔNG khoản thu cũ.
  let bu: HTMLElement | null = null;
  const chonBu = luaChonNguoiThuSoKeToan(t.kenhThu, [{ value: "cong_ty", nhan: "Công ty" }, ...kt.dangGiu.map((d) => ({ value: d.partyId, nhan: d.ten }))]); // ADR-0178 Đ1 mục 2
  if (t.deliveredAt && !luatSoMoi(order) && t.conLai > 0 && order.status !== "cancelled" && ghiSoNoiBo(staff!, "ledger.write") && chonBu.length > 0) {
    const so = h("input", { type: "text", inputmode: "numeric", autocomplete: "off", value: String(t.conLai) }) as HTMLInputElement;
    regroupMoney(so);
    so.addEventListener("input", () => regroupMoney(so));
    const hinhThuc = h("select", null, ...(["CASH", "BANK_TRANSFER", "OTHER"] as const).map((m) => h("option", { value: m }, METHOD_LABEL[m]))) as HTMLSelectElement; // ADR-0225 Đ2: không lọc, như «Sửa khoản thu đã ghi»
    const nguoiThu = h("select", { "data-khoi": "bu-nguoi-thu" }, ...chonBu.map((c) => h("option", { value: c.value }, c.nhan))) as HTMLSelectElement;
    const lyDo = h("input", { type: "text", autocomplete: "off", maxlength: "500", placeholder: "Vì sao thiếu (ít nhất 10 ký tự)" }) as HTMLInputElement;
    // ADR-0092 Đ6: khoản thu bù CK – Công ty thu cũng cần mã (cùng đường Thay, không có khoản thu cũ để điền sẵn).
    const maBu = oMaGiaoDich();
    const capNhatMaBu = () => maBu.hien(hinhThuc.value === "BANK_TRANSFER" && nguoiThu.value === "cong_ty");
    hinhThuc.addEventListener("change", capNhatMaBu);
    nguoiThu.addEventListener("change", capNhatMaBu);
    capNhatMaBu();
    bu = hangXacNhan({
      nhan: "Ghi bù khoản thu", action: "ghi-bu-lan-thu", nutGhi: "Ghi bù",
      cau: `Đơn đã ở bước Đối tác đã trả đủ nhưng sổ còn thiếu ${vnd(t.conLai)} (dữ liệu cũ). Nhập khoản thu bù để đã thu bằng phải thu:`,
      o: [h("label", null, "Số tiền (₫)", so), h("label", null, "Hình thức", hinhThuc), h("label", null, "Người thu tiền", nguoiThu), ...maBu.o, h("label", null, "Lý do", lyDo)],
      kiem: () => (parseMoney(so.value) <= 0 ? "Nhập số tiền." : lyDo.value.trim().length < 10 ? "Lý do ít nhất 10 ký tự." : loiCuaMa(maBu.doc())),
      ghi: async () => {
        try {
          return await guiCoCanhBaoTrung((boQua) => api("/api/ledger/receipt-replacements", {
            method: "POST",
            body: { ...{ orderId: order.id, cu: [], lyDo: lyDo.value.trim(), moi: [{ soTien: parseMoney(so.value), hinhThuc: hinhThuc.value, nguoiThu: nguoiThu.value === "cong_ty" ? "cong_ty" : { partyId: nguoiThu.value }, ...thanCuaMa(maBu.doc()) }] }, ...(boQua ? { boQuaTrung: boQua } : {}) },
          }));
        } catch (err) {
          maBu.tuLoi(err);
          throw err;
        }
      },
      bao: "Đã ghi bù khoản thu.",
    });
  }
  if (dong.length === 0 && !hoan && !bu) return null;
  return h(
    "div",
    { class: "kt-khoi", "data-khoi": "ke-toan" },
    h("h3", null, "Kế toán"),
    dong.length ? h("ul", { class: "pay-list" }, ...dong) : null,
    hoan,
    bu,
  );
}

/** Lý do giữ `stale` (đơn vừa đổi giữa hai lần đọc — Task 9 M-5): nút tải lại đơn ngay cạnh câu. */
function nutTaiLaiDon(): HTMLButtonElement {
  const b = h("button", { type: "button", class: "nut", "data-cap": "loi", "data-action": "tai-lai-don" }, "Tải lại");
  b.addEventListener("click", () => void load());
  return b;
}

/** "Đã giao – đã thu đủ" / "Hoàn thành": nút TẮT khi máy chủ báo chưa đủ điều kiện (lý do hiện ngay trên); bấm → hỏi xác nhận → route billing → tải lại. */
function nutChot(order: Order, loai: "delivered" | "completed", t: Api.OrderPaymentsResponse): HTMLButtonElement {
  const giao = loai === "delivered";
  const btn = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": giao ? "da-giao" : "hoan-thanh" }, giao ? "Xác nhận đối tác đã trả đủ" : "Hoàn thành đơn (đóng sổ)");
  btn.disabled = giao ? !t.coTheGiao : !t.coTheHoanThanh;
  btn.addEventListener("click", async () => {
    // ADR-0279 Đ1 mục 4, 7: đơn đại lý — số X máy sẽ ghi do máy chủ gửi (`mayGhiKhachDaTra`); hộp hỏi lại hiện nó, lệnh gửi lại đúng nó (lệch ⇒ 409 «tải lại»).
    const mayGhi = giao ? t.mayGhiKhachDaTra : 0;
    const cau = giao
      ? `Xác nhận đối tác đã trả đủ? Từ lúc này đơn bị khoá, không sửa, huỷ hay đổi người phụ trách được nữa.${mayGhi > 0 ? ` ${cauMayGhiKhachDaTra(vnd(mayGhi))}` : ""}${t.banDangGiu > 0 ? ` Bạn còn ${vnd(t.banDangGiu)} chưa nộp về công ty — nhớ nộp.` : ""}`
      : "Xác nhận Hoàn thành đơn này? Không mở lại được.";
    if (!(await hoiXacNhan({ tieuDe: giao ? "Xác nhận đối tác đã trả đủ" : "Hoàn thành đơn (đóng sổ)", hauQua: cau, nhanNguyHiem: giao ? "Xác nhận đối tác đã trả đủ" : "Hoàn thành đơn (đóng sổ)", opener: btn }))) return;
    btn.disabled = true;
    show(null);
    try {
      await api(`/api/orders/${encodeURIComponent(order.id)}/${loai}`, { method: "POST", body: giao ? { khachDaTraDoiTac: mayGhi } : {} });
      await load();
      if (bannerEl.hidden) show(banner("info", giao ? "Đối tác đã trả đủ. Đơn đã khoá." : "Đơn đã Hoàn thành."));
    } catch (err) {
      const b = errorBanner(err);
      await load(true);
      show(b);
    }
  });
  return btn;
}

/** "Nhập khoản thu" (ADR-0026 đ2): số tiền, hình thức (mặc định Chuyển khoản — chủ duyệt 30/9), người nhận (Công ty / tôi); Kế toán chọn được ngày phát sinh và nhập
 * mã giao dịch ngân hàng khi CK – Công ty thu (ADR-0092 Đ6). `moGhiThu(soTien)` mở form có điền sẵn (nút "Khách đã chuyển khoản" của bảng QR — đặc tả §4.2). */
function nutGhiThu(order: Order, t: Api.OrderPaymentsResponse, luaChon: readonly { value: string; nhan: string }[]): HTMLElement {
  const wrap = h("div", { class: "pay-inline gop" }); // gop: lớp bọc không tham gia bố cục — nút bên trong xếp như con trực tiếp của thanh nút
  // ADR-0284 Đ6 mục 3: hết phải thu thì «Nhập khoản thu» chỉ còn là lối phụ (khách đưa thêm thật thì vẫn ghi), không phải việc phải làm.
  const hetPhaiThu = luatSoMoi(order) && tienKhach?.canThu?.canThu === 0;
  const mo = h("button", { type: "button", class: "nut", "data-cap": hetPhaiThu ? "loi" : "phu", "data-action": "ghi-lan-thu" }, "Nhập khoản thu");
  const moForm = (soTienSan: number | null) => {
    // Chủ 2026-11-13: bước này chỉ xác nhận số đã thu — điền sẵn số «Còn lại» (hoặc số của mã QR), nhân viên chỉ sửa khi khách thực trả khác.
    const soTien = h("input", { type: "text", inputmode: "numeric", autocomplete: "off", placeholder: "0", id: "lan-thu-so-tien" }) as HTMLInputElement;
    // ADR-0284 Đ6 mục 3: đơn theo luật sổ mới điền sẵn SỐ CẦN THU, không phải «Còn lại» theo giá bán; thu khác số đó vẫn ghi được, câu báo số lệch hiện ngay dưới ô trước khi ghi.
    const canThu = luatSoMoi(order) ? (tienKhach?.canThu?.canThu ?? 0) : null;
    const nhacConLai = canThu === null ? cauConLaiGhiThu(t.conLai, vnd) : cauCanThuGhiThu(canThu, vnd) ?? (tienKhach?.canThu ? cauKhongThuThem(tienKhach.canThu, vnd) : null);
    const lechEl = h("p", { class: "muted", "data-khoi": "lech-con-lai", role: "status", hidden: true });
    const capNhatLech = () => {
      const cau = canThu === null ? cauLechConLai(parseMoney(soTien.value), t.conLai, vnd) : tienKhach?.canThu ? cauLechCanThu(parseMoney(soTien.value), canThu, vnd) : null;
      lechEl.textContent = cau ?? "";
      lechEl.hidden = cau === null;
    };
    soTien.addEventListener("input", () => {
      regroupMoney(soTien);
      capNhatLech();
    });
    const dienSan = soTienDienSan(canThu ?? t.conLai, soTienSan);
    if (dienSan !== null) setMoneyValue(soTien, dienSan);
    capNhatLech();
    const hinhThuc = h("select", null) as HTMLSelectElement;
    // ADR-0225 Đ2 (đề xuất): ô «Hình thức» dựng theo luật thuần — đơn đối tác chỉ thu hộ tiền mặt ⇒ người thu phía Tour Đảo chỉ có «Tiền mặt». Giữ lựa chọn đang có nếu còn hợp lệ.
    const datHinhThuc = (): void => {
      const ds = hinhThucChoPhep({ chiTienMat: t.chiTienMat, laDoiTac: holdsPartner(staff!), nguoiThu: nguoi.value });
      const cu = hinhThuc.value;
      hinhThuc.replaceChildren(...ds.map((m) => h("option", { value: m }, METHOD_LABEL[m])));
      if (ds.includes(cu as (typeof ds)[number])) hinhThuc.value = cu;
    };
    // Sổ đại lý đợt 2 (ADR-0132; đặc tả P4): hai lựa chọn mới chỉ khi máy chủ gửi `benKia` (đơn có đại lý được hưởng / quầy nhà cung cấp; không bao giờ với Đối tác).
    const nguoi = h("select", { id: "lan-thu-nguoi-thu" }, ...luaChon.map((c) => h("option", { value: c.value }, c.nhan))) as HTMLSelectElement;
    const thuCho = t.benKia ? (h("select", { id: "lan-thu-thu-cho" }, ...luaChonThuCho(t.benKia).map((c) => h("option", { value: c.value }, c.nhan))) as HTMLSelectElement) : null;
    const oThuChoEl = thuCho ? h("label", { "data-khoi": "thu-cho" }, NHAN_O_THU_CHO, thuCho) : null;
    const choKeToan = h("p", { class: "muted", "data-khoi": "cho-ke-toan", hidden: true });
    const ngay = t.laKeToan ? (h("input", { type: "date" }) as HTMLInputElement) : null;
    const ma = t.laKeToan ? oMaGiaoDich() : null;
    // ADR-0196 Đ1, Đ2: Đối tác (không Kế toán) chọn «Công ty» + «Chuyển khoản» ⇒ ô chọn MỘT ảnh biên lai, bắt buộc (luật thuần dùng chung; máy chủ kiểm lại).
    const anhBl = t.bienLaiKhiCongTyCk ? (h("input", { type: "file", accept: ACCEPT_ANH_PDF, id: "lan-thu-bien-lai" }) as HTMLInputElement) : null;
    const oBienLai = anhBl ? h("label", { "data-khoi": "bien-lai", hidden: true }, NHAN_O_BIEN_LAI, anhBl) : null;
    const canAnh = () => canBienLai({ laDoiTac: t.bienLaiKhiCongTyCk, laKeToan: false, collectorRole: nguoi.value === "cong_ty" ? "COMPANY" : "", method: hinhThuc.value, canDoiChieu: true });
    const capNhatMa = () => {
      datHinhThuc();
      ma?.hien(hinhThuc.value === "BANK_TRANSFER" && nguoi.value === "cong_ty");
      if (oBienLai) oBienLai.hidden = !canAnh();
      const o = oThuCho(t.benKia, nguoi.value);
      if (oThuChoEl && thuCho) {
        oThuChoEl.hidden = !o.hien;
        if (o.khoa !== null) thuCho.value = o.khoa;
        thuCho.disabled = o.khoa !== null; // quầy nhà cung cấp thu thì tiền thu cho chính nhà cung cấp đó (máy chủ 400 nếu khác)
      }
      const cau = cauChoKeToan(nguoi.value, t.laKeToan);
      choKeToan.textContent = cau ?? "";
      choKeToan.hidden = cau === null;
    };
    hinhThuc.addEventListener("change", capNhatMa);
    nguoi.addEventListener("change", capNhatMa);
    capNhatMa();
    const ghi = h("button", { type: "submit", class: "nut", "data-cap": "chinh" }, "Ghi");
    const thoi = h("button", { type: "button", class: "nut", "data-cap": "phu" }, "Thôi");
    const form = h(
      "form",
      { class: "pay-form", "data-khoi": "form-lan-thu" },
      nhacConLai ? h("p", { class: "muted", "data-khoi": "nhac-con-lai" }, nhacConLai) : null,
      h(
        "div",
        { class: "grid two" },
        h("label", null, "Số tiền (₫)", soTien),
        h("label", null, "Hình thức", hinhThuc),
        h("label", null, "Người thu tiền", nguoi),
        oThuChoEl,
        ngay ? h("label", null, "Ngày phát sinh", ngay) : null,
        ...(ma ? ma.o : []),
        oBienLai,
      ),
      lechEl,
      choKeToan,
      h("div", { class: "handler-actions" }, ghi, thoi),
    ) as HTMLFormElement;
    thoi.addEventListener("click", () => replaceChildren(wrap, mo));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const so = parseMoney(soTien.value);
      if (so <= 0) return hienLoiTaiCho(banner("danger", "Nhập số tiền đã thu."));
      const loiMa = loiCuaMa(ma?.doc() ?? null);
      if (loiMa) return hienLoiTaiCho(banner("danger", loiMa));
      const tepBl = anhBl && canAnh() ? anhBl.files?.[0] : undefined;
      if (anhBl && canAnh() && !tepBl) return hienLoiTaiCho(banner("danger", CAU_BIEN_LAI_BAT_BUOC));
      ghi.disabled = true;
      show(null);
      try {
        const bl = tepBl ? await chuanBiBienLai(tepBl) : null;
        if (bl && "loi" in bl) {
          ghi.disabled = false;
          return hienLoiTaiCho(banner("danger", bl.loi));
        }
        const than: Api.LanThuInput = {
          ...(bl ? { bienLai: bl } : {}),
          soTien: so,
          hinhThuc: hinhThuc.value as Api.LanThuInput["hinhThuc"],
          nguoiThu: nguoiThuTuGiaTri(nguoi.value),
          ...(thuCho && !oThuChoEl?.hidden && thuCho.value ? { thuChoNhaCungCapPartyId: thuCho.value } : {}),
          ...(ngay?.value ? { ngayPhatSinh: ngay.value } : {}),
          ...thanCuaMa(ma?.doc() ?? null),
        };
        const kq = await guiCoCanhBaoTrung((boQua) => api<{ bienLaiChuaTaiXong?: boolean }>(`/api/orders/${encodeURIComponent(order.id)}/payments`, { method: "POST", body: { ...than, ...(boQua ? { boQuaTrung: boQua } : {}) } }), ghi);
        await load();
        const chuaTai = !!(kq as { bienLaiChuaTaiXong?: boolean } | null | undefined)?.bienLaiChuaTaiXong;
        if (bannerEl.hidden) show(banner("info", (laBenKia(nguoi.value) || bl || luatSoMoi(order)) && !t.laKeToan ? `Đã ghi khoản ${vnd(so)} — chờ Kế toán xác nhận.${chuaTai ? " Ảnh biên lai chưa tải xong." : ""}` : `Đã ghi khoản thu ${vnd(so)}.`));
      } catch (err) {
        ma?.tuLoi(err);
        hienLoiTaiCho(errorBanner(err));
        ghi.disabled = false;
      }
    });
    replaceChildren(wrap, form);
    // Đã điền sẵn thì đưa con trỏ tới nút «Ghi» (chỉ cần xác nhận); ô trống thì vào ô số tiền.
    if (soTien.value) ghi.focus(); else soTien.focus();
  };
  mo.addEventListener("click", () => moForm(null));
  moGhiThu = (so) => {
    moForm(so);
    wrap.scrollIntoView({ block: "nearest" });
  };
  wrap.append(mo);
  return wrap;
}

/** "QR thanh toán" (ADR-0108 đ3; đặc tả §4.2): máy chủ dựng chuỗi VietQR + các dòng in dưới mã (danh sách trắng); trình duyệt chỉ vẽ ma trận lên canvas. */
function nutQr(order: Order, t: Api.OrderPaymentsResponse): HTMLButtonElement {
  // ADR-0295 D1: đơn của đối tác có hai mã QR cho hai số tiền — mã này theo GIÁ BÁN, khách quét; mã đối tác trả Tour Đảo nằm ở «Quét QR thanh toán».
  const btn = order.bookerLaDoiTac
    ? h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "qr-thanh-toan" }, "QR khách trả")
    : h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "qr-thanh-toan" }, "QR thanh toán");
  btn.addEventListener("click", () => moBangQr(order, t, btn));
  return btn;
}

function moBangQr(order: Order, t: Api.OrderPaymentsResponse, opener: HTMLElement): void {
  // Ô số tiền để TRỐNG lúc mở: số còn lại trong `t` là của lúc tải trang và có thể đã cũ. Lần gọi đầu không gửi `soTien` (máy chủ mặc định = số còn lại hiện hành);
  // ô được đặt lại theo số máy chủ đã dùng ngay khi phản hồi về (xem `nap`).
  const soTien = h("input", { type: "text", inputmode: "numeric", autocomplete: "off", id: "qr-so-tien" }) as HTMLInputElement;
  const tao = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "qr-tao-lai" }, "Tạo lại mã");
  const trangThai = h("p", { class: "muted", role: "status", "data-khoi": "qr-trang-thai", hidden: true });
  const canvas = h("canvas", { class: "qr-anh", role: "img", "aria-label": "Mã QR thanh toán", hidden: true }) as HTMLCanvasElement;
  const dong = h("div", { class: "qr-dong", "data-khoi": "qr-thong-tin" });
  const loiEl = h("p", { class: "alert danger", role: "alert", hidden: true });
  const luu = h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-action": "qr-luu-anh", disabled: true }, "Lưu ảnh");
  const daChuyen = t.coTheGhiThu ? h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "qr-da-chuyen", disabled: true }, "Ghi khoản thu này") : null;
  let anh: Blob | null = null;
  let hien: Api.QrThanhToanDto | null = null;
  let dangChiaSe = false;
  let lan = 0; // số thứ tự lần tạo mã: phản hồi của lần cũ (mạng chậm) không được vẽ đè mã của lần mới hơn
  /** Hai nút dùng SỐ của mã đang hiện (ảnh lưu, số điền sẵn vào form ghi thu): chỉ bật khi mã VÀ ảnh đã sẵn; mọi lúc khác tắt cả hai — không để trạng thái nửa vời. */
  const datNut = (bat: boolean): void => {
    luu.disabled = !bat;
    if (daChuyen) daChuyen.disabled = !bat;
  };
  const datTrangThai = (chu: string): void => {
    trangThai.textContent = chu;
    trangThai.hidden = chu === "";
  };
  soTien.addEventListener("input", () => {
    regroupMoney(soTien);
    // Số trong ô đã khác mã đang hiện: huỷ lần tạo còn bay, tắt hai nút theo mã cũ cho tới khi người dùng bấm "Tạo lại mã".
    lan++;
    anh = null;
    hien = null;
    datNut(false);
    datTrangThai("Số tiền đã đổi — bấm “Tạo lại mã” để dùng số mới.");
  });
  const bang = moBangTruot({
    title: order.bookerLaDoiTac ? "QR khách trả" : "QR thanh toán",
    body: [h("label", null, "Số tiền (₫)", soTien), h("div", { class: "handler-actions" }, tao), trangThai, loiEl, h("div", { class: "qr-khung" }, canvas), dong],
    foot: [luu, daChuyen],
    footClass: "qr-foot",
    opener,
  });
  if (!bang) return;
  const nap = async () => {
    const lanNay = ++lan;
    const so = parseMoney(soTien.value);
    loiEl.hidden = true;
    datTrangThai("Đang tạo mã…");
    datNut(false);
    anh = null;
    hien = null;
    canvas.hidden = true;
    replaceChildren(dong);
    try {
      const r = await api<Api.QrThanhToanResponse | Api.QrKhongCoResponse>(`/api/orders/${encodeURIComponent(order.id)}/qr-thanh-toan${so > 0 ? `?soTien=${so}` : ""}`);
      if (lanNay !== lan) return;
      // ADR-0178 Đ1 mục 2: đơn mang dấu Tắt (khách trả cho đối tác đã lập đơn) ⇒ máy chủ trả «không có QR»; trang vừa đổi thì nói ra, không vẽ gì.
      if (!("qr" in r)) {
        datTrangThai("");
        loiEl.textContent = "Đơn này khách trả cho đối tác đã lập đơn nên không có mã QR vào tài khoản công ty. Tải lại trang để xem đúng.";
        loiEl.hidden = false;
        return;
      }
      // Ô hiện ĐÚNG số máy chủ đã dùng (trống / 0 ⇒ số còn lại hiện hành). Không bắn `input` nên không đụng bộ đếm `lan` và hai nút; phản hồi cũ đã bị chặn ở dòng trên.
      setMoneyValue(soTien, r.qr.soTien);
      veMaQr(canvas, r.qr.payload);
      canvas.hidden = false;
      replaceChildren(dong, ...dongThongTinQr(r.qr).map((x) => h("p", null, x)));
      datTrangThai("");
      try {
        const png = await dungAnhQr(r.qr); // dựng SẴN: bảng chia sẻ của iOS phải mở ngay trong lần bấm "Lưu ảnh"
        if (lanNay !== lan) return;
        hien = r.qr;
        anh = png;
        datNut(true);
      } catch {
        if (lanNay !== lan) return;
        // Mã vẫn quét được trên màn hình, nhưng không có ảnh để lưu ⇒ KHÔNG bật "Khách đã chuyển khoản" (cùng số với ảnh): người dùng bấm "Tạo lại mã" để thử lại.
        loiEl.textContent = "Chưa dựng được ảnh để lưu — bấm “Tạo lại mã” để thử lại.";
        loiEl.hidden = false;
      }
    } catch (err) {
      if (lanNay !== lan) return;
      datTrangThai("");
      loiEl.textContent = err instanceof ApiError ? err.message : "Không tạo được mã — thử lại.";
      loiEl.hidden = false;
    }
  };
  tao.addEventListener("click", () => void nap());
  luu.addEventListener("click", () => {
    if (!anh || !hien || dangChiaSe) return;
    dangChiaSe = true;
    void luuHoacChiaSe(anh, `QR-${hien.noiDung}.png`, `Thanh toán đơn ${hien.maDon}`, bang.body).finally(() => {
      dangChiaSe = false;
    });
  });
  daChuyen?.addEventListener("click", () => {
    const so = hien?.soTien;
    bang.close(false);
    if (!so) return;
    // Trang đã vẽ lại thẻ Thanh toán (tin báo của đơn) và đơn không còn ghi khoản thu được nữa: `moGhiThu` là null. Nói ra thay vì đóng bảng im lặng.
    if (!moGhiThu) return hienLoiTaiCho(banner("warning", "Đơn vừa thay đổi — tải lại trang để ghi khoản thu.", { action: "reload_page" }));
    moGhiThu(so);
  });
  void nap();
}

/**
 * Điền khung «dự kiến trả Công ty» của thẻ Thanh toán (đơn chưa xác nhận của tài khoản Đối tác — xem `tienCard`). Số do máy chủ tính (`GET /api/orders/:id/thuong-mai`, dạng Đối tác); trình duyệt chỉ vẽ.
 * Các dòng THAY khung nên đứng thẳng hàng, cùng nhịp với dòng tiền khác của thẻ. Cả thẻ chỉ MỘT dòng nhấn mạnh, là số đối tác trả Công ty (ADR-0280 Đ1 mục 6, ADR-0234 Đ1): «Còn lại» của khách về chữ thường.
 * 404 (đơn không có phần đối tác) hoặc máy chủ trả dạng văn phòng ⇒ khung giữ ẩn, thẻ y như trước. Lỗi khác ⇒ một dòng «Chưa tải được» kèm «Thử lại», không chặn trang.
 */
async function napDuKienTraCongTy(order: Order, host: HTMLElement): Promise<void> {
  try {
    const r = await api<Api.ThuongMaiResponse>(`/api/orders/${encodeURIComponent(order.id)}/thuong-mai`);
    if (!("doiTac" in r) || !host.isConnected) return;
    const d = r.doiTac;
    const chinh = (nhan: string, so: string): HTMLElement => cap(nhan, so, { kieu: "so", manh: true, thuoc: { "data-khoi": "so-du-kien-tra" } });
    const tongGia = chuTongGiaDaiLy(d.tong, d.dong, vnd);
    host.closest('[data-khoi="thanh-toan"]')?.querySelectorAll("[data-nhan-manh]").forEach((x) => x.removeAttribute("data-nhan-manh"));
    host.replaceWith(
      ...(d.duKien ? [h("p", { class: "muted" }, "Dự kiến — tính theo bảng mức hôm nay, chưa lưu")] : []),
      ...(d.choCongTyCaiMuc ? [h("p", { class: "muted" }, CAU_CHO_CAI_MUC)] : []),
      ...(hienPhiBenDat(order) ? [kvSo("Tổng giá đại lý", tongGia), kvSo(TEN_PHI_DUA_DON, vnd(d.phiDon)), chinh(NHAN_TRA_CONG_TY, chuTraCongTy(d, vnd))] : [chinh("Tổng giá đại lý", tongGia)]),
    );
  } catch (err) {
    if ((err instanceof ApiError && err.status === 404) || !host.isConnected) return;
    const lai = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "tai-lai-du-kien" }, "Thử lại");
    lai.addEventListener("click", () => { lai.disabled = true; void napDuKienTraCongTy(order, host); });
    replaceChildren(host, kvSo("Tổng giá đại lý", "Chưa tải được"), lai);
    host.hidden = false;
  }
}

/** Nút phiếu công nợ (ADR-0182 Đ2 mục 2): mở «Phiếu công nợ với Tour Đảo». Mọi số và QR do máy chủ tính; trình duyệt chỉ vẽ ma trận QR, và khi văn phòng ghi thay thì gửi số ở ô để máy chủ dựng QR khớp số đó. */
function nutCongNo(order: Order, hetNo = false): HTMLButtonElement {
  // ADR-0295 D1 (chủ dự án 26/12/2026): một tên cho Đối tác, Bán hàng, Quản lý bán hàng, Quản trị — còn nợ thì phiếu có mã QR, nút tên «Quét QR thanh toán»; không còn nợ thì không có mã, nút tên «Xem phiếu công nợ» (luật của
  // ADR-0289 Đ7). Nút QR giá bán cho khách ở đơn đối tác vì vậy mang tên «QR khách trả» (`nutQr`) để không nhầm hai số tiền. Nút vẫn luôn có (ADR-0271 Đ2).
  // Chủ dự án 27/12/2026: màn của Kế toán không cần «Quét QR thanh toán». Kế toán xác nhận / từ chối khoản nộp ở TRONG phiếu nên lối mở phải còn ⇒ Kế toán thuần giữ tên «Phiếu công nợ» của bản 3.127 — theo cờ `phieuGiuTen` máy chủ gửi, màn không hỏi vai.
  const btn = phieuGiuTenDon
    ? h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "cong-no-dai-ly" }, "Phiếu công nợ")
    : hetNo
      ? h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "cong-no-dai-ly" }, "Xem phiếu công nợ")
      : h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "cong-no-dai-ly" }, "Quét QR thanh toán");
  btn.addEventListener("click", () => void moPhieuCongNo(order, btn));
  return btn;
}

/**
 * Phiếu của một đơn đối tác (ADR-0295 D2, chủ dự án 26/12/2026: «form QR thanh toán cũng chỉ hiển thị thông tin cần thiết và tối thiểu»).
 * Có mã QR ⇒ tên hộp «Quét QR thanh toán» và chỉ còn thứ cần để chuyển tiền: số cần chuyển (một lần, chữ lớn), mã, ba dòng tài khoản, hạn trả, khoản nộp. Bảng dịch vụ và các số cộng trừ nằm
 * trong «Xem chi tiết», đóng sẵn. Không có mã ⇒ hộp mang tên phiếu, chi tiết mở sẵn, vì khi đó người xem mở để xem số. LUÔN thấy ngay, không vào phần gập: khoản tiền mặt chờ Kế toán và câu
 * «chuyển đúng số này» (ADR-0287), ghi chú / lý do không có mã (`ghiChuQr`), khoản nộp cùng nút xác nhận, từ chối, ghi thay. Số ở dòng lớn luôn là số của mã đang hiện (`hienQr`).
 */
async function moPhieuCongNo(order: Order, opener: HTMLElement, soSan?: number): Promise<void> {
  const than = h("div", { "data-khoi": "phieu-cong-no" }, h("p", { class: "muted", role: "status" }, "Đang tải…"));
  const luu = h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-action": "phieu-luu-anh", hidden: true }, "Lưu ảnh");
  // Nhập PR 11 của kho nhóm (phần nút): tài khoản Đối tác có thêm nút «Đóng» cạnh «Lưu ảnh» (nút phụ), làm đúng như ✕ / Esc.
  const nutDong = laTaiKhoanDoiTac(staff!) ? h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "phieu-dong" }, "Đóng") : null;
  const bang = moBangTruot({ title: TEN_PHIEU_CONG_NO, body: [than], foot: [luu, nutDong], footClass: "qr-foot", opener });
  if (!bang) return;
  nutDong?.addEventListener("click", () => bang.close());
  try {
    const doc = (soTien?: number) => api<Api.PhieuCongNoResponse>(`/api/orders/${encodeURIComponent(order.id)}/cong-no-dai-ly${soTien === undefined ? "" : `?soTien=${soTien}`}`);
    // Trần vừa giảm dưới số đã chọn (400) ⇒ vẫn mở phiếu; form tự kẹp số về trần mới.
    const { phieu: p } = await doc(soSan).catch((e: unknown) => {
      if (soSan !== undefined && e instanceof ApiError && e.status === 400) return doc();
      throw e;
    });
    const can = soCanChuyen(p.nop);
    const dong = (nhan: string, so: string, khoa: string) => h("p", { "data-so": khoa }, `${nhan}: `, h("strong", null, so));
    const canvas = h("canvas", { class: "qr-anh", role: "img", "aria-label": "Mã QR công nợ với Tour Đảo", hidden: true }) as HTMLCanvasElement;
    const dongQr = h("div", { class: "qr-dong", hidden: true });
    const soLon = h("p", { class: "qr-so", "data-so": "can-chuyen", "aria-live": "polite", hidden: true });
    const datSo = (so: number | null): void => {
      soLon.hidden = so === null;
      if (so !== null) replaceChildren(soLon, h("span", null, `${CHU_SO_MOI.soCanChuyen}: `), h("strong", null, vnd(so)));
    };
    bang.body.closest(".sheet")!.querySelector(".sheet-title")!.textContent = p.qr && !phieuGiuTenDon ? "Quét QR thanh toán" : TEN_PHIEU_CONG_NO; // tên hộp đi cùng tên nút của người xem
    if (can) datSo(can.so > 0 ? can.so : null);
    const chiTiet = taoKhoiGap({
      ma: "phieu-chi-tiet",
      nhan: "Xem chi tiết công nợ",
      mo: p.qr === null,
      than: h(
        "div",
        { "data-khoi": "phieu-chi-tiet" },
        h("ul", { class: "pay-list" }, ...p.dong.map((d) => h("li", null, `${d.ten} — ${d.mienPhi ? CHU_MIEN_PHI : vnd(d.giaDaiLy)}${d.thieuMuc ? ` (${chuThieuMuc(laTaiKhoanDoiTac(staff!))})` : ""}`))),
        dong("Tổng công nợ", vnd(p.tong), "tong"),
        ...(luatSoMoi(order) ? dongDaThu(p.daThu).map((d) => dong(d.nhan, vnd(d.so), d.khoa)) : [dong("Đã thu", vnd(p.daThu), "da-thu")]),
        p.daTraLai ? dong(NHAN_DA_TRA_LAI, vnd(p.daTraLai), "da-tra-lai") : null, // ADR-0283 Đ7; đơn cách cũ: ADR-0290
        // Chiều ngược của đơn cũ gọi cùng tên với trang đơn, cột «Còn thu» và thẻ «Đối tác nợ» (đặc tả 2026-12-24-man-tong-no-doi-tac câu 2); đơn theo cách ghi sổ mới giữ tên của ADR-0283 Đ6.
        p.conLai < 0 ? dong(luatSoMoi(order) ? NHAN_NO_LAI_DOI_TAC : nhanNoDoiTac(p.conLai).nhan, vnd(-p.conLai), "con-lai") : dong("Công nợ còn lại", vnd(p.conLai), "con-lai"),
      ),
    });
    replaceChildren(
      than,
      // ADR-0287 mục 2, 4: nợ chưa giảm mà số cần chuyển đã nhỏ hơn ⇒ nói khoản đang chờ, rồi số cần chuyển kèm câu nó khác «Công nợ còn lại», ngay trên mã.
      ...(can ? [h("p", { class: "muted", "data-khoi": "nhan-vien-cho" }, `${NHAN_CHO_KE_TOAN}: ${vnd(p.nop!.nhanVienCho!)}`)] : []),
      soLon,
      can ? h("p", { class: "alert warn", "data-khoi": "chuyen-dung-so" }, can.so > 0 ? CHU_SO_MOI.chuyenDungSoNay : CHU_SO_MOI.khongCanChuyen) : null,
      p.ghiChuQr ? h("p", { class: "muted" }, p.ghiChuQr) : null,
      h("div", { class: "qr-khung" }, canvas),
      dongQr,
      p.hanTra ? h("p", { "data-so": "han-tra" }, `Hạn trả: ${dateTime(p.hanTra)}`) : null,
      // ADR-0182 phần B: khoản nộp (nút «Đã chuyển tiền», khoản chờ / đã quyết, Kế toán xác nhận / từ chối). Gửi / quyết xong: đóng phiếu, tải lại trang đơn, mở lại phiếu với số mới.
      khoiKhoanNop(order.id, p.nop, () => {
        bang.close();
        void load().then(() => moPhieuCongNo(order, opener));
      }, soSan),
      chiTiet.nut,
      chiTiet.than,
    );
    // Đi từ «trả ngay»: đưa form vào tầm nhìn, gọi lại mỗi khi QR hoặc nút «Lưu ảnh» hiện ra làm bố cục đổi.
    const oSo = () => than.querySelector<HTMLInputElement>("#nop-so-tien");
    const denForm = () => {
      if (soSan !== undefined && document.activeElement === oSo()) oSo()?.closest("form")?.scrollIntoView({ block: "center" });
    };
    let luot = 0;
    let anhHien: { anh: Blob; qr: Api.QrThanhToanDto } | null = null;
    const hienQr = async (qr: Api.QrThanhToanDto | null): Promise<void> => {
      const nay = ++luot;
      anhHien = null;
      luu.hidden = true;
      canvas.hidden = dongQr.hidden = qr === null;
      if (!qr) return datSo(null);
      datSo(qr.soTien);
      veMaQr(canvas, qr.payload);
      replaceChildren(dongQr, ...dongChuyenKhoan(qr).map((x) => h("p", null, x))); // ảnh lưu ra vẫn in đủ dòng (`dongThongTinQr`)
      denForm();
      const anh = await dungAnhQr(qr).catch(() => null); // không dựng được ảnh: mã vẫn quét được trên màn hình, chỉ không có nút lưu
      if (!anh || nay !== luot) return;
      anhHien = { anh, qr };
      luu.hidden = false;
      denForm();
    };
    luu.addEventListener("click", () => {
      if (anhHien) void luuHoacChiaSe(anhHien.anh, `QR-${anhHien.qr.noiDung}.png`, `Công nợ đơn ${anhHien.qr.maDon}`, bang.body);
    });
    // Chủ 25/12/2026: QR luôn khớp số tiền ở ô. Văn phòng sửa số ⇒ giấu QR cũ NGAY, gõ xong thì xin máy chủ QR của số mới (máy chủ kiểm trần; trình duyệt không tự dựng mã).
    if (p.qr && p.nop?.ghiThay) {
      let soQr = p.qr.soTien;
      let hen = 0;
      const khop = async (): Promise<void> => {
        const o = oSo();
        const so = o ? parseMoney(o.value) : p.nop!.tran;
        if (so === soQr) return;
        soQr = so;
        void hienQr(null);
        if (so <= 0 || so > p.nop!.tran) return;
        const nay = luot;
        try {
          const moi = (await doc(so)).phieu.qr;
          // Máy chủ trả số KHÁC số vừa xin (người khác vừa ghi khoản nộp ⇒ hết quyền ghi thay, QR về trần): không vẽ — QR phải khớp ô.
          if (nay === luot) void hienQr(moi?.soTien === so ? moi : null);
        } catch (e) {
          if (nay !== luot) return; // đã có số mới hơn
          soQr = -1; // lần bấm tiếp theo trong phiếu xin lại
          if (!(e instanceof ApiError) && than.isConnected) hen = window.setTimeout(() => void khop(), 3000); // mất mạng: tự xin lại
        }
      };
      than.addEventListener("input", (e) => {
        if (e.target !== oSo()) return;
        void hienQr(null);
        soQr = -1;
        clearTimeout(hen);
        hen = window.setTimeout(() => void khop(), 500);
      });
      than.addEventListener("click", () => void khop()); // «Thôi» rồi mở lại form: ô về số điền sẵn
    }
    if (soSan !== undefined) oSo()?.focus();
    denForm();
    if (p.qr) await hienQr(p.qr);
  } catch (err) {
    replaceChildren(than, h("p", { class: "alert danger", role: "alert" }, err instanceof ApiError ? err.message : "Không tải được phiếu — thử lại."));
  }
}

/** Khối "Số khách qua các lần sửa" (ADR-0114 D2): mỗi dòng = một TRẠNG THÁI (số khách theo dịch vụ + tạm tính), dựng bằng `h()`. `null` = không có gì để hiện. */
function khoiLichSuSoKhach(dong: DongLichSuHienThi[] | null): HTMLElement | null {
  if (!dong) return null;
  return h(
    "div",
    { "data-khoi": "lich-su-so-khach" },
    h("h3", null, "Số khách qua các lần sửa"),
    h(
      "ul",
      { class: "history" },
      ...dong.map((d) =>
        h(
          "li",
          { "data-buoc": d.buoc },
          h("strong", null, d.nhan),
          d.tamTinh === null ? null : ` — tạm tính ${d.tamTinh}`,
          ...d.dichVu.map((s) => h("div", { class: "history-detail muted" }, `${s.ten}: ${s.khach}`)),
        ),
      ),
    ),
  );
}

/**
 * Bố cục riêng của tài khoản Đối tác (nhập PR 10 của kho nhóm, chỉnh theo lời chủ dự án 26/12/2026): DỜI các khối đã dựng, không đổi mã dựng hay thứ tự gốc trong `haiCot` của `render`
 * (vai khác giữ nguyên CT-5, CT-6). Cột phụ: «Vé điện tử» trên cùng, rồi «Người phụ trách». Cột chính: «Dịch vụ», «Khách hàng», «Đưa đón», «Hành khách», rồi «Thanh toán» ở DƯỚI CÙNG,
 * ngay trên «Lịch sử» (không có Lịch sử ⇒ cuối cột) — đọc như một tờ kê: nội dung đơn trước, số phải trả và nút «Quét QR thanh toán» sau cùng; cùng một thứ tự ở điện thoại và máy tính.
 * Khối «Thanh toán» KHÔNG ẩn (PR 10 gốc ẩn): nó mang số «Bạn còn phải trả Tour Đảo», hình thức, hạn trả và nút nộp tiền (ADR-0271 Đ2, ADR-0280, ADR-0284).
 * Dời chứ không dựng lại nên nút giữ nguyên trình nghe; chạy trong cùng lượt vẽ với `render` nên không nháy hình.
 */
function boTriChoDoiTac(): void {
  const veDon = document.getElementById("ve-don");
  if (veDon) root.querySelector<HTMLElement>(".cot-phu")?.prepend(veDon);
  const cotChinh = root.querySelector<HTMLElement>(".cot-chinh");
  const lichSu = root.querySelector<HTMLElement>('[data-khoi="lich-su"]');
  const xuongCuoi = [root.querySelector<HTMLElement>('[data-khoi="hanh-khach"]'), root.querySelector<HTMLElement>('[data-khoi="thanh-toan"]')].filter((x): x is HTMLElement => x !== null);
  if (lichSu) lichSu.before(...xuongCuoi);
  else cotChinh?.append(...xuongCuoi);
}

function render(order: Order, history: AuditEntry[], canModify: boolean, handler: Handler): void {
  current = order;
  // L1 (lỗi báo 30/9): nút "Sửa thông tin chuyến" / "Đổi khách" theo ô order.trip.edit (Đối tác, Thực tập: không) — không chỉ theo canModify.
  const suaChuyen = suaChuyenDuoc(staff!, order.staffId, canModify, banHangSuaDuoc(order, laBanHang)); // ADR-0142: Bán hàng phụ trách (chưa Đã giao) sửa chuyến như người phụ trách
  // ADR-0136: cờ bước xác nhận do MÁY CHỦ gửi (`xacNhan`); riêng «người lập giữ quyền Đối tác» suy ở đây (chỉ đổi nút — máy chủ vẫn trả 409 `partner_submit_required`).
  const giuDoiTacLap = order.staffId === staff!.id && holdsPartner(staff!);
  const cho: ChoXacNhan | undefined = order.status === "draft" ? { canXacNhan: xacNhan?.canXacNhan ?? false, dangCho: xacNhan?.yeuCau != null, quyetDinhDuoc: xacNhan?.quyetDinhDuoc ?? false, giuDoiTacLap } : undefined;
  const a = orderActions(order.status, canModify, suaChuyen, cho);
  // ADR-0213 Đ8 (Task 17): nháp thành viên tổ chức. Thành viên không bao giờ «Gửi đơn» (Đ8.1) — thay bằng nút / câu của thanh-vien-don-ui; đang chờ người quản lý thì không sửa, không huỷ
  // (máy chủ trả 409 tới khi Rút lại). Người quản lý thay nháp: không «Xác nhận đơn» / «Gửi kiểm vé», chỉ «Gửi đơn» (Đ8.5) và «Trả lại» khi nháp đang chờ.
  const tv = order.status === "draft" ? thanhVien : null;
  if (tv && !tv.quanLyThay) Object.assign(a, { submit: false, ...(tv.dangCho || tv.choVanPhong ? { edit: false, cancel: false, withdraw: false } : {}) });
  if (tv?.quanLyThay) Object.assign(a, { confirm: false, send: false, submit: !tv.choVanPhong, ...(tv.choVanPhong ? { edit: false, cancel: false } : {}) });
  // Người xét duyệt (không phải người lập) mở đơn ĐANG CHỜ: khối "Người phụ trách" ẩn (HDV tự coi mình là người phụ trách — sai với đơn chưa giao cho họ) và không có «Biên lai khách lẻ» (Đ11: ảnh chỉ sau khi xác nhận).
  const nguoiXetDuyet = cho?.dangCho === true && order.staffId !== staff!.id;
  if (nguoiXetDuyet) handler = HANDLER_HIDDEN;
  const suaKhach = suaKhachDuoc(staff!, order.staffId, canModify, banHangSuaDuoc(order, laBanHang)) && order.deliveredAt === null && !((tv?.dangCho && !tv.quanLyThay) || tv?.choVanPhong); // ADR-0142; Task 17: đang chờ người quản lý / chờ văn phòng thì không sửa (máy chủ 409)
  // ADR-0063 D1: người lập đơn (Bán hàng), Kế toán, Quản trị, Toàn quyền sửa số khách đơn đã xác nhận, chưa Đã giao — cùng luật ẩn/hiện với máy chủ
  // (`duocSuaSoKhachVanPhong`, hỏi bảng quyền) VÀ máy chủ phải gửi loại khách sửa được (`suaSoKhach`); không dịch vụ nào sửa được thì không có nút.
  const nguonSoKhach = duocSuaSoKhachVanPhong(staff!, order) && !daXoaDon ? nguonBangSuaSoKhach(order.services, suaSoKhach) : null;
  // MỘT điều kiện cho nút «Sửa số khách dịch vụ» trong «⋯» và cho câu khoá chỉ đường tới nút đó: Đối tác có đơn đã mở vé
  // (ADR-0171 Đ1) thấy câu CAU_DON_DA_MO_VE_SUA_KHACH thay nút, nên câu khoá không được bảo họ «bấm ⋯ rồi chọn …».
  const coNutSuaSoKhach = nguonSoKhach !== null && !coVeDaMo;
  // Nút sửa của hai khối «Đưa đón», «Hành khách»: chỉ đơn đã xác nhận (bảng trượt M4, M5). Đơn nháp sửa cả ba thứ ở MỘT biểu mẫu nên chỉ còn nút «Sửa» của thanh việc
  // (chủ dự án 26/12/2026; trước đây ba nút cùng dẫn về /order-form?id=…).
  const viecDuaDon: HTMLElement[] = order.status === "confirmed" && a.editTrip ? [nutSuaDuaDon(order)] : [];
  const viecDs: HTMLElement[] = khachDon && suaKhach && order.status === "confirmed" ? [nutSuaDanhSach(order, khachDon)] : [];
  // Cảnh báo sớm lúc xác nhận (lời chủ 1/10 "2 — Có"): chỉ cảnh báo, vẫn xác nhận được.
  const canhBaoXN = a.confirm ? canhBaoXacNhan(order.services, khachDon ? khachDon.passengers.map((p) => p.personKey) : null, order.manifestExempt) : [];
  // ADR-0049 V12: chặng đơn nháp còn dưới mốc chưa đặt gấp (luật kiemMocDat, dữ liệu N-14) — chỉ để hiện; máy chủ vẫn quyết lúc xác nhận (409).
  const canDatGap = daXoaDon ? [] : changDuoiMoc(order, mocPhut, Date.now()); // ADR-0238: đơn ở Thùng rác không đặt gấp
  const duocDatGap = can(staff!, "order.leg.short_notice") && !daXoaDon;
  document.title = `${order.orderCode} — Island Booking System`;
  setBarTitle(order.orderCode);
  // CT-8 (bản vẽ 1280): hai cột «giờ | việc» bằng cặp nhãn và giá trị của khung. Giờ giữ đủ ngày tháng năm (`dateTime`) — bản vẽ bỏ năm thì lịch sử qua năm sẽ lẫn.
  // Thu gọn (chủ dự án 26/12/2026): khối dài 400–600px ở điện thoại mà ít khi đọc ⇒ đóng sẵn, bấm tên khối thì mở; mọi dòng vẫn nằm trong trang. Trang vẽ lại thì giữ trạng thái đang mở.
  const lichSuGap = taoKhoiGap({
    ma: "lich-su",
    nhan: "Lịch sử",
    mo: lichSuMo,
    khiDoi: (mo) => { lichSuMo = mo; },
    than: h(
      "div",
      null,
      h(
        "div",
        { role: "list" },
        ...history.map((e) =>
          cap(
            dateTime(e.at),
            [`${actionLabel(e.action)}${e.staffName ? ` · ${e.staffName}` : ""}`, e.detail ? h("span", { class: "o-phu history-detail" }, e.detail) : null],
            { thuoc: { role: "listitem" } },
          ),
        ),
      ),
      // ADR-0114 D2: số khách từ lúc xác nhận qua từng lần sửa. Cùng điều kiện khối Lịch sử (máy chủ chỉ gửi khi có order.history.view); ẩn khi đơn chưa sửa lần nào.
      khoiLichSuSoKhach(dongLichSuHienThi(lichSuSoKhach, vnd)),
    ),
  });
  // Khuôn Chi tiết của khung gốc (ADR-0222; chủ dự án duyệt hình 21/11/2026). THỨ TỰ TRONG MÃ LÀ THỨ TỰ CỦA ĐIỆN THOẠI: dòng đầu trang, các dải, ghi chú khoá,
  // thanh việc (có «⋯» ở cuối), hai cột (tệp kiểu đưa cột phụ lên trước khi vùng nội dung hẹp), nút chính dính đáy. Vùng nội dung từ 560: thanh việc lên đầu
  // trang, ngay dưới dòng đầu trang (CT-4, luật `order` ở khối Chi tiết đơn của public/app.css); từ 800: hai cột 7/5, từ 1040: 8/4. Cột chính mở đầu bằng «Dịch vụ»,
  // «Lịch sử» nằm cuối; hai khối «ai lo đơn này» ở cột phụ ngay dưới «Thanh toán» (CT-5, CT-6).
  // Khối «Người phụ trách» GIỮ cho Đối tác: ADR-0142 (e) «Đối tác mở đơn của mình ⇒ thấy tên Bán hàng phụ trách» (PR 5 của kho nhóm ẩn khối này và bỏ đầu thẻ «Dịch vụ» — cả hai KHÔNG nhập:
  // đầu thẻ là tiêu đề của mục và là nơi duy nhất hiện đơn vị, mã dịch vụ; chủ dự án 26/12/2026 «a- theo đề xuất»).
  const phuTrach = [banHangCard(order), handlerCard(order, handler)].filter((x): x is HTMLElement => x !== null);
  replaceChildren(
    root,
    // Mã đơn nằm ở thanh trên (khung gốc); h1 ở đây chỉ còn phục vụ trình đọc màn hình (axe page-has-heading-one), ẩn khỏi mắt (CSS `.detail-head h1`).
    // `gop`: phần tử bọc không tham gia bố cục (không chiếm một nhịp của trang).
    h("header", { class: "detail-head gop" }, h("h1", null, order.orderCode)),
    dauDon(order),
    daXoaDon ? daiThungRac(order) : null,
    cho?.dangCho && xacNhan?.yeuCau ? daiChoXacNhan(xacNhan.yeuCau, Date.now()) : null,
    order.deliveredAt
      ? h("p", { class: "lock-note" }, icon("lock", 18), order.completedAt ? "Đơn đã Hoàn thành — đơn đã khoá." : "Đơn đã ở bước Đối tác đã trả đủ — đơn đã khoá, không sửa, huỷ hay đổi người phụ trách được nữa.")
      : a.locked
        // Câu khoá chỉ nói cái đã khoá; lối tới nút số khách chỉ khi nút thật có trong «⋯» (`coNutSuaSoKhach`).
        ? h("p", { class: "lock-note" }, icon("lock", 18), cauKhoaXacNhan(coNutSuaSoKhach))
        : null,
    actions,

    haiCot(
      [
        // CT-5 (kế hoạch 2026-12-05 lô 2, bản vẽ 1280): Dịch vụ lên đầu cột chính; Khách hàng | Đưa đón một hàng hai ô (lưới chia đều, mỗi khối 6 cột — cột chính hẹp
        // hơn 560 thì tự xếp dọc); rồi Hành khách, Phần đối tác, Vé điện tử, Ảnh bàn giao, Lịch sử. Chỉ dời chỗ, không đổi nội dung khối.
        renderServices(order, a.locked, (sid) => {
          const xe = khoiXe(order, sid);
          const dg = khoiChang(order, sid, canDatGap, duocDatGap);
          return xe && dg ? h("div", null, xe, dg) : xe ?? dg;
        }, chiCanThuCua(order)),

        // CT-5: «Khách hàng» rồi «Đưa đón», mỗi khối kín hàng (chia đôi ở 1280 làm số điện thoại khách gãy dòng — người chấm giao diện 05/12).
        khoiKhung(
          { tieuDe: "Khách hàng", viec: a.editTrip ? [bookerButton(order)] : [], thuoc: { "data-khoi": "khach-hang" } },
          // Việc 8: tên khách trùng tên bên đặt (đơn đối tác lập lúc công tắc tên, SĐT bật — tên là của chính đối tác) ⇒ bỏ dòng «Tên», dòng «Bên đặt» bên dưới đã nói.
          // Người xét duyệt đơn đang chờ không được biết khách (máy chủ gửi chuỗi rỗng — ADR-0136 Đ6) ⇒ bỏ hai dòng thay vì ghi «—».
          (order.bookerName && order.customerName.trim() === order.bookerName.trim()) || (nguoiXetDuyet && !order.customerName) ? null : kv("Tên", order.customerName),
          nguoiXetDuyet && !order.customerPhone ? null : dongSdtKhach(order.customerPhone),
          anChiTiet("customerEmail") || !order.customerEmail ? null : kv("Email", order.customerEmail),
          anChiTiet("customerNote") || !order.customerNote ? null : kv("Ghi chú", order.customerNote),
          kv(nhanBenDat(order.bookerLaDoiTac), order.bookerName ?? (order.coBenDat ? CHU_DA_CO_DOI_TAC : NO_BOOKER_VALUE)), // ADR-0250 Đ6, B3-R12: người không xem được hồ sơ chỉ biết đơn đã có đối tác // "Bên đặt (đối tác)" khi bên đặt là hồ sơ được hưởng hoa hồng (cờ máy chủ), còn lại "Hồ sơ khách"
        ),
        khongDuaDonDon ? null : khoiDuaDonDon(order, suaChuyen, viecDuaDon, laTaiKhoanDoiTac(staff!)),
        khachDon ? khoiHanhKhachDon(khachDon, viecDs, !donDaDong(order) && !canhBaoXN.some(laCauThieuTen), order.manifestExempt) : null,

        // Sổ đại lý đợt 1 (Task 11): "Phần đối tác" — ẩn cho tới khi máy chủ trả dữ liệu (404 ⇒ ẩn luôn); nội dung do web/phan-doi-tac.ts dựng.
        // ADR-0238 (điều phối 1/12, C8-1): đơn ở Thùng rác vẫn hiện khối này CHỈ ĐỌC (phần tiền giữ nguyên) — `coGhiTay` tắt bên dưới (không «Ghi mức tay», «Chụp bù»).
        // Chủ dự án 26/12/2026: tài khoản Đối tác KHÔNG còn khối «Hoa hồng của bạn» ở trang đơn (hai luồng tiền đã tách: trang đơn của đối tác chỉ nói số đối tác trả Tour Đảo). Văn phòng giữ «Phần đối tác».
        // ADR-0295 C1: chỉ người xem được phần thương mại của MỌI đơn (văn phòng) có khối này; Hướng dẫn viên (chỉ đơn được giao) và Thực tập (chỉ đơn mình) thì không. Tài khoản kiêm vai theo vai rộng hơn.
        can(staff!, "order.terms.view") && !laTaiKhoanDoiTac(staff!) && coXemPhanDoiTac(staff!, order) ? h("section", { class: "khoi pdt", id: "phan-doi-tac", hidden: true }) : null,
        // Vé điện tử (ADR-0153, Task 9b): ẩn cho tới khi máy chủ trả dữ liệu (404 / 403 / không có vé nào cần giữ ⇒ ẩn luôn); nội dung do web/ve-don.ts dựng.
        order.status === "confirmed" && can(staff!, "order.view", { ownerId: order.staffId }) && !daXoaDon ? h("section", { class: "khoi", id: "ve-don", hidden: true }) : null,
        // Ảnh bàn giao (ADR-0232): ẩn cho tới khi máy chủ trả tóm tắt (403 / 404 / chưa có ảnh và không được gửi ⇒ ẩn luôn); nội dung do web/anh-ban-giao.ts dựng.
        (can(staff!, "order.photo.view", { ownerId: staff!.id }) || can(staff!, "order.photo.upload", { assigned: true })) && !daXoaDon ? h("section", { class: "khoi", id: "anh-ban-giao", hidden: true }) : null,

        // D6: SALES không thấy nhật ký đơn của người khác → history rỗng: ẩn cả khối. ADR-0131: chỉ Toàn quyền nhận tên người làm; mọi vai khác nhận `staffName` rỗng
        // (lớp rút gọn) → bỏ cả đoạn " · tên" thay vì in dấu chấm trơ.
        // Task 8 Đợt E: `detail` (vd lý do hướng dẫn viên ghi khi sửa số khách/tiền — order_money_adjusted_by_field) đã có sẵn trong `history` từ
        // trước (audit/repository.ts:listByOrder chọn cả cột `detail`) nhưng trang này chưa từng dựng ra — hiện thêm ở ĐÂY, bên trong khối "Lịch sử"
        // đã có, không thêm chỗ hiện nào khác trên trang (thẻ đơn, phần xổ, khối tiền): ô quyền order.history.view đã quyết ai thấy KHỐI này, hiện
        // thêm `detail` của MỘT dòng đã được phép xem không mở rộng thêm ai xem được gì — không đụng permissions.ts.
        history.length
          ? khoiKhung(
              { tieuDe: lichSuGap.nut, thuoc: { "data-khoi": "lich-su", class: "ls-gap" } },
              lichSuGap.than,
            )
          : null,
      ],
      // ADR-0295 C7: đơn chưa đánh dấu thì khối «Phần mềm kế toán» chỉ dành cho người đánh dấu được (Kế toán, Quản trị hệ thống); đã đánh dấu thì ai xem được vẫn thấy (ADR-0060).
      // CT-6 (bản vẽ 1280): «Người phụ trách», «Hướng dẫn viên» ngay dưới «Thanh toán»; «Phần mềm kế toán» cuối cột phụ. Điện thoại: cột phụ lên trước nên hai khối vẫn đứng
      // ngay sau Thanh toán như trước. Từ 800 cột phụ dính khi cuộn: cột phụ cao hơn màn thì phần dưới chỉ thấy khi cuộn tới cuối trang (kế hoạch: đo ở Task 12).
      [tienCard(order), ...phuTrach, nhapKt && (nhapKt.coTheGhi || nhapKt.hienTai?.daNhap) ? khoiNhapKeToan(order.id, nhapKt, hangXacNhan, order.status === "cancelled") : null],
    ),
    sendEl,
  );

  if (laTaiKhoanDoiTac(staff!)) boTriChoDoiTac(); // bố cục riêng của Đối tác: xem boTriChoDoiTac
  const veDon = document.getElementById("ve-don");
  if (veDon) void initVeDon(veDon, { orderId: order.id, coQuyenGui: true /* máy chủ chỉ trả mã xem ảnh cho người có ô ve.cap.send (kể cả phụ trách) — nút chỉ hiện khi có */ });
  const anhBg = document.getElementById("anh-ban-giao");
  if (anhBg) void initAnhBanGiao(anhBg, { orderId: order.id, dichVu: order.services.map((x) => ({ id: x.id, ten: x.name })) });
  const duKienTra = root.querySelector<HTMLElement>('[data-khoi="du-kien-tra-cong-ty"]');
  if (duKienTra) void napDuKienTraCongTy(order, duKienTra);
  const phanDoiTac = document.getElementById("phan-doi-tac");
  if (phanDoiTac) void initPhanDoiTac(phanDoiTac, { nutCuoi: nutCongNoDoiTac, orderId: order.id, coGhiTay: duocGhiTay(staff!, order) && !daXoaDon, xemNguoiBan: coXemNguoiBan(staff!), giamGiaHieuLuc: order.giamGiaHieuLuc, phiBenDat: hienPhiBenDat(order), daChupBu: () => void load().then(() => show(banner("info", "Đã lấy hoa hồng theo bảng mức của ngày xác nhận."))) });

  const btns: HTMLElement[] = [];
  // Quyền sửa/xác nhận/huỷ do MÁY CHỦ quyết (`canModify`, kể cả người phụ trách — ADR-0009); câu này chỉ giải thích cho người không có quyền.
  // Hướng dẫn viên LÀ người phụ trách mà không sửa được (order.modify FIELD = none) → câu riêng, không nói "người phụ trách đơn … mới được sửa" (`khongQuyenSuaText`).
  if (a.noPermission && !order.deliveredAt && !daXoaDon && order.status !== "cancelled") btns.push(h("p", { class: "muted" }, khongQuyenSuaText({ ownerName: order.staffName, status: order.status, viewer: staff! })));
  if (a.edit) btns.push(h("a", { class: "nut", "data-cap": "phu", href: `/order-form?id=${encodeURIComponent(order.id)}` }, "Sửa"));
  const xoa = daXoaDon ? null : nutXoa(order, canModify); // CT-2: vào «⋯» bên dưới (bản vẽ vẽ cho người không giữ Quyền xoá — đưa vào «⋯» là giả định bề mặt, đảo ngược được)
  // Bản vẽ 7a / 7b: còn chặng phải đặt gấp → nút Xác nhận khoá + dòng nói vì sao (`tomTatChanXacNhan` — người có ô đặt gấp: "Đặt gấp xong thì xác nhận được."; Đối tác, Thực tập: "Cần văn phòng đặt gấp").
  // ADR-0136: «Gửi đơn» của Đối tác (nhánh A mở yêu cầu, không bị từ chối vì mốc) — chỉ khoá khi chưa có ngày; «Gửi xác nhận» cũng không bị mốc chặn (mốc chỉ chặn ở Còn vé).
  const chanXacNhan = a.confirm ? tomTatChanXacNhan(canDatGap, duocDatGap) : null;
  // YC-0016: đơn nháp chưa có ngày khởi hành — khoá nút và nói vì sao (máy chủ vẫn chặn).
  const chuaCoNgay = a.confirm || a.submit ? cauChuaCoNgay(order.services) : null;
  if (a.confirm) {
    // Nút chốt (san hô) viết ngay tại đây để máy so chữ nút đọc được chữ và mức của nó; `change` chỉ gắn việc.
    const nut = h("button", { type: "button", class: "nut", "data-tong": "san-ho" }, "Xác nhận đơn");
    change(nut, "Xác nhận đơn", "confirmed", "Xác nhận đơn này? Sau khi xác nhận, dịch vụ và đơn giá sẽ bị khoá; đổi số khách phải ghi lý do.", canhBaoXN);
    nut.disabled = chanXacNhan !== null || chuaCoNgay !== null;
    btns.push(nut);
  }
  if (a.editTrip) btns.push(editTripButton(order));
  // ADR-0171 Đ1: coVeDaMo chỉ có với người giữ quyền Đối tác — câu thay nút vẫn hiện ở thanh việc; nút «Sửa số khách dịch vụ» vào «⋯» bên dưới (CT-2).
  if (nguonSoKhach && coVeDaMo) btns.push(h("p", { class: "muted", "data-chan": "sua-so-khach-da-mo-ve" }, CAU_DON_DA_MO_VE_SUA_KHACH));
  // ADR-0136 Task 3.5: bước xác nhận. `chanXacNhan` / `chuaCoNgay` khoá nút gửi như khoá «Xác nhận đơn» (cùng lý do; máy chủ vẫn chặn).
  const boiCanh: BoiCanhXacNhan = { orderId: order.id, staff: staff!, lamMoi: lamMoiSauBuoc, baoLoi: (err) => show(errorBanner(err)), xoaBao: () => show(null), mocPhut };
  if (a.send) btns.push(nutGuiXacNhan(boiCanh, null)); // chưa có ngày vẫn gửi được: người kiểm vé chọn ngày ở bảng Còn vé
  if (a.submit) btns.push(nutGuiDon(boiCanh, chuaCoNgay));
  if (tv && !tv.quanLyThay) btns.push(...nutThanhVien(boiCanh, tv, chuaCoNgay));
  if (tv?.quanLyThay && tv.dangCho) btns.push(nutTraLai(boiCanh));
  if (a.withdraw) btns.push(nutRutLai(boiCanh));
  // Task 18 (1c): người quản lý đã gửi lên (yêu cầu xác nhận mở với chính họ) — máy chủ gửi cờ `rutDuoc` tính bằng cổng của route «Rút lại»; người lập (thành viên) không có nút này.
  else if (tv?.quanLyThay && tv.rutDuoc) btns.push(nutRutLai(boiCanh));
  if (a.decide && xacNhan?.yeuCau) btns.push(bangXacNhanDon(boiCanh, order, xacNhan.yeuCau));
  if (a.cancel && coVeDaMo) btns.push(h("p", { class: "muted", "data-chan": "huy-da-mo-ve" }, CAU_DON_DA_MO_VE));
  const huyDuoc = a.cancel && !coVeDaMo;
  for (const cau of canhBaoXN) btns.push(h("p", { class: "dd-canh-xn", "data-canh-bao": "xac-nhan" }, icon("alert", 16), cau));
  if (chuaCoNgay) btns.push(h("p", { class: "dg-lock", "data-chan": "chua-co-ngay" }, icon("lock", 16), chuaCoNgay));
  if (chanXacNhan) btns.push(duocDatGap ? h("p", { class: "dg-lock dg-lock-note", "data-chan": "xac-nhan" }, chanXacNhan) : h("p", { class: "dg-lock", "data-chan": "xac-nhan" }, icon("lock", 16), chanXacNhan));
  // Nút riêng, ngoài bộ nút sửa/xác nhận/huỷ (bộ đó phụ thuộc trạng thái và quyền; nút này luôn có).
  // ADR-0295 F1 (chủ dự án 27/12/2026: «Đổi "Xem ảnh gửi khách" thành "Biên lai khách lẻ"»): MỘT tên cho mọi vai, thay cả «Tạo biên nhận cho khách» của tài khoản Đối tác (ADR-0182 Đ2 mục 1) vì là cùng nút, cùng hộp; mẫu ảnh theo vai giữ nguyên.
  // Hai bản của cùng một nút: `tren` = bản ở thanh việc (chỉ hiện khi vùng nội dung từ 560), bản kia ở thanh dính đáy của điện thoại.
  // ADR-0295 C8: đơn nháp thì việc chính là «Xác nhận đơn» / «Gửi đơn», nút ảnh chỉ là nút viền.
  const capAnh = order.status === "confirmed" ? "chinh" : "phu";
  const nutAnh = (tren: boolean): HTMLButtonElement => {
    const send = h("button", { type: "button", class: "nut", "data-cap": capAnh, "data-chi": tren ? "rong" : undefined, "data-action": "send-confirmation" }, "Biên lai khách lẻ");
    send.addEventListener("click", openConfirmation);
    return send;
  };
  // Đ11: đơn cần xác nhận (đang chờ, hoặc thuộc diện phải gửi) chỉ có ảnh XÁC NHẬN ĐƠN DỊCH VỤ sau khi đã xác nhận; người xét duyệt không mở được biên nhận của đơn chờ (máy chủ trả 404).
  // Task 17: người quản lý thay nháp thành viên không có biên nhận (route biên nhận chưa mở ngoại lệ nháp — máy chủ trả 404); biên nhận có sau khi đơn được xác nhận.
  const coAnh = anhXacNhanLuc() && !tv?.quanLyThay && !daXoaDon && !chiXemDonDuocGiao(); // ADR-0295 Đ-F3 (chủ 27/12/2026): ảnh in giá bán ⇒ người chỉ xem đơn được giao không có nút ở MỌI đơn (đơn cách mới máy chủ trả 403; đơn cách cũ chỉ ẩn nút) // ADR-0238: biên nhận của đơn ở Thùng rác đã hết hiệu lực với khách
  // CT-2 (kế hoạch 2026-12-05 lô 2, bản vẽ chủ duyệt): việc ít dùng vào «⋯» ở cuối thanh việc — «Sửa số khách dịch vụ», «Huỷ đơn», «Xoá». Mỗi nút giữ đúng điều kiện
  // ẩn / hiện cũ, chỉ đổi chỗ; vẫn dựng bằng h("button") ở tệp này để máy quét bảng tham chiếu đọc được chữ nút. Không còn việc nào thì không có «⋯».
  // «Biên lai khách lẻ» (tên cũ «Biên lai khách lẻ» / «Tạo biên nhận cho khách») là MỘT nút: giữ là nút chính, không vào «⋯».
  const viecKhac = nutViecDong(order.orderCode, [coNutSuaSoKhach && nguonSoKhach ? nutSuaSoKhach(order, nguonSoKhach) : null, huyDuoc ? nutHuyDon() : null, giaoDonHuy, xoa]);
  if (viecKhac) {
    viecKhac.classList.add("day-phai"); // mép phải thanh việc từ 560 (phần khung); điện thoại: luật canh ở khối Chi tiết đơn của public/app.css
    viecKhac.dataset.action = "viec-khac"; // chỗ bám của kịch bản kiểm và của tiêu điểm sau khi lưu số khách
  }
  // Thanh việc: nút chính đứng đầu (mép trái), các việc phụ ở giữa, «⋯» tách sang phải; câu giải thích và bảng «Xác nhận đơn» đứng sau, mỗi thứ một hàng.
  // Ở điện thoại nút chính của thanh này ẩn (bản thứ hai ở thanh dính đáy); thanh chỉ còn nút chính thì cả thanh chỉ hiện từ 560 — có «⋯» thì thanh hiện cả ở điện thoại.
  const laNut = (e: HTMLElement): boolean => e.tagName === "BUTTON" || e.tagName === "A";
  replaceChildren(actions, coAnh ? nutAnh(true) : null, ...btns.filter(laNut), viecKhac, ...btns.filter((e) => !laNut(e)));
  actions.hidden = actions.childElementCount === 0;
  if (btns.length === 0 && !viecKhac) actions.dataset.chi = "rong";
  else delete actions.dataset.chi;
  replaceChildren(sendEl, coAnh ? nutAnh(false) : null);
  sendEl.hidden = !coAnh;
}

const focusChangeBooker = (): void => document.querySelector<HTMLElement>('[data-action="change-booker"]')?.focus();

/** Đơn đã xác nhận: mở bảng "Đổi khách" (ADR-0011 điều 2 — cùng điều kiện hiện nút với "Sửa thông tin chuyến"). Đơn nháp đổi khách trong form. */
function bookerButton(order: Order): HTMLButtonElement {
  const btn = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "change-booker" }, "Sửa khách, đối tác");
  btn.addEventListener("click", () =>
    openBookerSheet(
      {
        order,
        coDatQuaDoiTac: coODatQuaDoiTac(staff!),
        theoSo: traDoiTacTheoSo(staff!),
        xemHoSo: can(staff!, "party.view"),
        onSaved: () =>
          void load().then(() => {
            if (bannerEl.hidden) show(banner("info", "Đã đổi khách."));
            focusChangeBooker();
          }),
        onReload: () => void load().then(focusChangeBooker),
      },
      btn,
    ),
  );
  return btn;
}

/** Nút «Sửa số khách dịch vụ» nằm trong «⋯» (CT-2): trang dựng lại xong thì nút mới chưa ở trên trang (chỉ vào trang khi mở «⋯») — trả tiêu điểm về «⋯» mới của thanh việc. */
const focusSoKhach = (): void => (document.querySelector<HTMLElement>('[data-action="sua-so-khach"]') ?? actions.querySelector<HTMLElement>('[data-action="viec-khac"]'))?.focus();

/** Đơn đã xác nhận, chưa Đã giao: mở bảng "Sửa số khách dịch vụ" (web/sheet-so-khach.ts). Lưu xong tải lại đơn; giảm giá vượt tạm tính thì dải vàng kèm câu cảnh báo. */
function nutSuaSoKhach(order: Order, nguon: MoneyEditSource[]): HTMLButtonElement {
  const btn = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "sua-so-khach" }, "Sửa số khách dịch vụ");
  btn.addEventListener("click", () =>
    openSheetSoKhach(
      {
        orderId: order.id,
        tenDichVu: order.services.map((s) => s.name),
        nguon,
        onSaved: (r) =>
          void load().then(() => {
            // tải lại lỗi thì giữ banner lỗi, không đè (baoSauLenh)
            // Chữ và mức dải do `daiSauSuaSoKhach` ghép (src/shared/so-khach-hien-thi.ts, có bài): câu giảm giá vượt (ADR-0109) vàng, câu khuyến mại (ADR-0114 D1) ĐỎ đi đầu, cùng một nơi
            // ghép chữ với khối Thanh toán.
            const dai = daiSauSuaSoKhach(r);
            baoSauLenh(dai.xong, dai.xanh, [r.dongBoChuyen], dai.them, dai.tone);
            focusSoKhach();
          }),
        onReload: () => void load().then(focusSoKhach),
        onTraNgay: (soTien) => void moPhieuCongNo(order, btn, soTien), // ADR-0285 Đ2
      },
      btn,
    ),
  );
  return btn;
}

const focusEditTrip = (): void => document.querySelector<HTMLElement>('[data-action="edit-trip"]')?.focus();

/** Đơn đã xác nhận: mở bảng sửa chuyến. Sau khi lưu/tải lại, nút bị dựng lại → trả focus về nút mới; lưu xong báo bằng banner thông tin (bảng vừa biến mất). */
function editTripButton(order: Order): HTMLButtonElement {
  const btn = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "edit-trip" }, "Sửa thông tin chuyến");
  btn.addEventListener("click", () =>
    openTripSheet(
      {
        order,
        coDatGap: can(staff!, "order.leg.short_notice"),
        onSaved: () =>
          void load().then(() => {
            if (bannerEl.hidden) show(banner("info", "Đã lưu thông tin chuyến.")); // tải lại lỗi thì giữ banner lỗi, không đè
            focusEditTrip();
          }),
        onReload: () => void load().then(focusEditTrip),
      },
      btn,
    ),
  );
  return btn;
}

// ---- Thùng rác (ADR-0238 Đ1, Đ3, Đ4, Đ6; tên chủ chọn 1/12 — «Xoá», «Khôi phục», «Thùng rác»; chữ hộp xác nhận chờ chủ chọn) ----

const loiCua = (err: unknown): string => (err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");

/**
 * Nút «Xoá» (đưa đơn vào Thùng rác): hiện khi CHÍNH hàm quyền của máy chủ (`quyenXoaDon`) cho phép nếu đơn chưa có tiền — đơn có tiền thì người có «Quyền xoá» vẫn thấy nút, bấm
 * thì hộp báo phải nhờ Toàn quyền (ADR-0238 Đ4). Phạm vi `assigned` suy từ `canModify` như `suaChuyenDuoc` (không phải người lập mà máy chủ vẫn cho sửa ⇒ đang phụ trách hoặc ô «mọi
 * đơn»). «Có tiền» ở đây chỉ là điều trang BIẾT (lời khai đặt cọc, khoản thu, cọc của đơn huỷ); không biết thì máy chủ quyết (403 «đơn có tiền» hiện ngay trong hộp).
 * Nháp chỉ người lập xoá được (ADR-0135 Đ2) — nháp của người khác không có nút. Xoá xong: về «Đơn hàng» (đơn đã rời mọi danh sách).
 */
function nutXoa(order: Order, canModify: boolean): HTMLButtonElement | null {
  if (order.status === "draft" && order.staffId !== staff!.id) return null;
  if (!quyenXoaDon(staff!, { ownerId: order.staffId, assigned: canModify && order.staffId !== staff!.id, coTien: false }).duoc) return null;
  const coTien = order.declaredDeposit > 0 || (tien !== null && (tien.lanThu.length > 0 || (tien.coc !== null && !tien.coc.chuaCoTien) || tien.daThu !== 0));
  // Viền đỏ (khung gốc: `data-cap="nguy-hiem"`) — một màn chỉ một nút nền đặc (ADR-0234); nền đỏ đặc chỉ ở nút chốt trong hộp. Từ lô 2 (CT-2) «Huỷ đơn» cùng «⋯» là
  // nút lối chữ (bảng động từ «Huỷ» → lối chữ, trần cap-nut 25) — lệch có chủ ý chờ chủ chọn ở docs/SYSTEM-DESIGN.md §16.
  const nut = h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem", "data-action": "xoa-don" }, "Xoá");
  nut.addEventListener("click", () => {
    if (coTien && luatDonCoTienApCho(staff!)) {
      const dong = h("button", { type: "button", class: "nut", "data-co": "lon" }, "Đóng");
      // Đặc tả 2026-12-08-nut-xoa-va-chi-dan-khi-vuong: cùng khối chỉ dẫn với hộp Xoá (câu + cảnh báo chạm tiền; không có màn tự xử lý ⇒ không nút).
      const bang = moBangTruot({ title: `Xoá đơn ${order.orderCode}`, body: [dungChiDan([dongChiDan("don_co_tien", CAU_TU_CHOI_XOA.don_co_tien, staff!, location.pathname)])], foot: [dong], opener: nut, khongNutDong: true });
      dong.addEventListener("click", () => bang?.close());
      return;
    }
    // Đặc tả 2026-12-08 §8 (chủ «Xóa lẻ tự bỏ lượt»): người có ô xoá nhiều chạy CÙNG chuỗi của xoá nhiều cho một đơn — xoá; còn vé / còn khách ⇒ huỷ (cờ nhiều đơn: máy chủ
    // từ chối đơn có tiền); vé đã dùng ⇒ bỏ lượt quét rồi huỷ lại; xoá lại. Người khác giữ như 3.77: câu báo chỉ tới «Từng vé của đơn».
    const tuHuy = can(staff!, "data.trash.bulk");
    hopCoLyDo({
      tieuDe: `Xoá đơn ${order.orderCode}?`,
      hauQua: tuHuy && order.status !== "draft" ? [CAU_HOI_XOA, ...CAU_HUY_TRUOC_KHI_XOA_LE] : [CAU_HOI_XOA],
      nhanLyDo: "Lý do xoá (không bắt buộc, không ghi số điện thoại)",
      batBuocLyDo: false,
      nhanNguyHiem: "Xoá",
      opener: nut,
      gui: async (lyDo) => {
        if (tuHuy) {
          const luot = `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`;
          const kq = await chayXoaNhieu([{ id: order.id, maDon: order.orderCode }],
            // Giữ trang khi hết phiên (người kiểm độc lập 3.78, Nhỏ 3): hộp kịp báo «Đã bỏ N lượt quét» thay vì bị đưa thẳng về đăng nhập.
            (id) => api(`/api/orders/${encodeURIComponent(id)}/xoa`, { method: "POST", body: { lyDo }, giuTrangKhiHetPhien: true }),
            undefined,
            (id) => api(`/api/orders/${encodeURIComponent(id)}/status`, { method: "POST", body: thanLenhHuyXoaLe(lyDo, luot), giuTrangKhiHetPhien: true }),
            (id) => boLuotCuaDon(id, LY_DO_BO_LUOT_KHI_XOA_LE));
          const cau = cauKetQuaXoaLe(kq);
          if (cau === null) { location.replace(TRANG.donHang.duong); return null; }
          if (kq.boLuot.length > 0 || kq.daHuyChuaXoa.length > 0) void load(true); // đơn đã đổi (bỏ lượt / đã huỷ) ⇒ vẽ lại trang dưới hộp
          return cau;
        }
        try {
          await api(`/api/orders/${encodeURIComponent(order.id)}/xoa`, { method: "POST", body: { lyDo } });
        } catch (err) {
          // Đặc tả 2026-12-08-nut-xoa-va-chi-dan-khi-vuong: lý do có trong bảng chỉ dẫn (còn khách trên chuyến, còn vé, đơn có tiền) ⇒ dòng chỉ dẫn + cảnh báo + nút «Mở …»;
          // còn vé ⇒ câu chỉ tới «Từng vé của đơn» (đặc tả 2026-12-08-xem-tung-ve-cua-don). Lỗi khác ⇒ câu như cũ.
          // «Mở Điều phối xe» mở ngày đi gần nhất chưa qua của đơn (máy chủ không trả ngày chuyến — người kiểm độc lập 3.80, Vừa 2).
          const ngayDi = order.services.map((s) => s.departDate).filter((d): d is string => !!d).sort();
          const ngay = ngayDi.find((d) => d >= vnToday(new Date())) ?? ngayDi[0];
          const kq = loiXoaCoChiDan(err, staff!, ngay ? `?ngay=${ngay}` : "");
          return typeof kq === "string" ? loiCua(err) : kq;
        }
        location.replace(TRANG.donHang.duong);
        return null;
      },
    });
  });
  return nut;
}

/**
 * Dải «Đơn này đang ở Thùng rác» + «Khôi phục» (ADR-0238 Đ6 — chỉ Toàn quyền, ô `data.restore`; máy chủ kiểm lại). Khôi phục xong: đơn của chính trang tải lại; nháp của người khác
 * (ngoại lệ C6) trở về vùng riêng của người lập — Toàn quyền không mở được nữa — nên về trang «Thùng rác».
 */
function daiThungRac(order: Order): HTMLElement {
  const nut = can(staff!, "data.restore") ? h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "khoi-phuc" }, "Khôi phục") : null;
  nut?.addEventListener("click", () =>
    hopCoLyDo({
      tieuDe: `Khôi phục đơn ${order.orderCode}?`,
      hauQua: ["Đơn trở lại y nguyên như trước khi xoá và hiện lại ở mọi màn hình của người được xem đơn. Đường dẫn biên nhận và mã QR đã gửi khách dùng lại được; vé không tự cấp lại — khách vẫn đi thì mở đơn, bấm «Cấp vé»."],
      nhanLyDo: "Lý do khôi phục (bắt buộc, không ghi số điện thoại)",
      nhanNguyHiem: "Khôi phục",
      nguyHiem: false,
      opener: nut,
      gui: async (lyDo) => {
        try {
          await api(`/api/orders/${encodeURIComponent(order.id)}/khoi-phuc`, { method: "POST", body: { lyDo } });
        } catch (err) {
          return loiCua(err);
        }
        if (order.status === "draft" && order.staffId !== staff!.id) location.replace(TRANG.thungRac.duong);
        else void load().then(() => show(banner("info", "Đã khôi phục đơn.")));
        return null;
      },
    }),
  );
  return h("div", { class: "dai", "data-tong": "cat", role: "status", "data-khoi": "thung-rac" }, icon("trash", 18), h("span", { class: "dai-cau" }, "Đơn này đã bị xoá."), nut);
}

/**
 * "Huỷ đơn" (ADR-0089 đ8) — nút nằm trong «⋯» của thanh việc (kế hoạch 2026-12-05 lô 2, CT-2, CT-3). Lối chữ (`data-cap="loi"`) theo bảng động từ → cấp nút
 * (ADR-0234 Đ4: «Huỷ» là lối chữ); nền đỏ đặc chỉ ở nút chốt trong bảng huỷ. Bấm: bảng «⋯» đã đóng nên hàng chọn lý do không còn «ngay dưới nút» — mở bảng trượt riêng.
 */
function nutHuyDon(): HTMLButtonElement {
  const mo = h("button", { type: "button", class: "nut", "data-cap": "loi", "data-action": "cancel-order" }, "Huỷ đơn");
  mo.addEventListener("click", () => moBangHuyDon(mo));
  return mo;
}

/**
 * Bảng trượt «Huỷ đơn» (CT-3): CÙNG nội dung với hàng chọn lý do cũ — lý do bắt buộc; nhóm "Công ty huỷ" chỉ hiện khi bảng quyền cho `order.cancel.classify` (cùng ô
 * máy chủ hỏi — máy chủ vẫn kiểm lại); "Khác" bắt ghi rõ, máy chủ chặn số điện thoại — và CÙNG lệnh, cùng thân gửi máy chủ. Bảng mang vai `dialog` (không `alertdialog`)
 * để `sheetOpen()` nhận ra: làm mới theo tin không vẽ lại trang dưới tay người đang chọn lý do. Đang gửi thì bảng không đóng được. Lỗi máy chủ hiện ngay trong bảng (như
 * web/hop-ly-do.ts); lỗi cần «Tải lại đơn» thì dải lỗi đầu trang cũng giữ nút đó cho lúc đóng bảng. Huỷ xong: đóng bảng, tải lại đơn, báo như cũ.
 */
function moBangHuyDon(opener: HTMLElement): void {
  let chon: string | null = null;
  const ghiChu = h("input", {
    type: "text", maxlength: GHI_CHU_HUY_TOI_DA, autocomplete: "off", placeholder: "Ghi rõ lý do (không nhập số điện thoại)", "aria-label": "Lý do khác", hidden: true,
  });
  const loi = h("p", { class: "alert hop-ly-do-loi", role: "alert", hidden: true });
  const nut = h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem", "data-tong": "nguy-hiem", disabled: true }, "Huỷ đơn");
  const giu = h("button", { type: "button", class: "nut", "data-cap": "phu" }, "Không huỷ");
  const capNhat = (): void => {
    nut.disabled = chon === null || (chon === "OTHER" && ghiChu.value.trim() === "");
  };
  const lua = luaChonLyDo({ coTheChonCongTy: can(staff!, "order.cancel.classify") }).map((l) => {
    const input = h("input", { type: "radio", name: "huy-ly-do", value: l.ma });
    input.addEventListener("change", () => {
      chon = l.ma;
      ghiChu.hidden = l.ma !== "OTHER";
      if (!ghiChu.hidden) ghiChu.focus();
      loi.hidden = true;
      capNhat();
    });
    return h("label", { class: "pick" }, input, h("span", { class: "pick-mark", "aria-hidden": "true" }), h("span", { class: "pick-name" }, l.nhan, h("span", { class: "muted" }, ` · ${nhanNhomHuy(l.nhom)}`)));
  });
  ghiChu.addEventListener("input", () => {
    loi.hidden = true;
    capNhat();
  });
  const form = h(
    "form",
    { "data-khoi": "huy-don" },
    h("fieldset", { class: "pick-list" }, h("legend", { class: "pick-legend" }, "Chọn lý do huỷ (bắt buộc)"), ...lua, ghiChu),
    loi,
  ) as HTMLFormElement;
  const bang = moBangTruot({ title: "Huỷ đơn này? Việc huỷ không hoàn tác được.", body: [form], foot: [giu, nut], footClass: "sheet-foot-xac-nhan", opener });
  if (!bang) return; // đang mở bảng khác (bấm đúp)
  const khoa = (b: boolean): void => {
    bang.setBusy(b);
    giu.disabled = b;
    if (b) nut.disabled = true;
    else capNhat();
  };
  // Nút chốt ở chân bảng, NGOÀI form: Enter trong ô «Lý do khác» vẫn gửi form khi nút đã khoá. Cờ này chặn lần gửi thứ hai (người kiểm độc lập 05/12);
  // chỉ thả khi máy chủ báo lỗi — huỷ xong thì bảng đóng.
  let dangGui = false;
  const gui = async (): Promise<void> => {
    if (dangGui || chon === null || (chon === "OTHER" && ghiChu.value.trim() === "")) return;
    dangGui = true;
    khoa(true);
    show(null);
    let r: Api.OrderResponse;
    try {
      r = await api<Api.OrderResponse>(`/api/orders/${encodeURIComponent(id!)}/status`, {
        method: "POST",
        body: chon === "OTHER" ? { status: "cancelled", lyDo: chon, ghiChu: ghiChu.value.trim() } : { status: "cancelled", lyDo: chon },
      });
    } catch (err) {
      dangGui = false;
      khoa(false);
      loi.textContent = loiCua(err);
      loi.hidden = false;
      if (errorBanner(err).action === "reload_order") show(errorBanner(err));
      return;
    }
    bang.close(false);
    await load();
    baoSauLenh("Đã huỷ đơn.", null, [r.dongBoChuyen]); // ADR-0104 Đ2: chỉ hiện khi có câu nhắc (huỷ đơn vốn không có dải xanh)
  };
  giu.addEventListener("click", () => bang.close());
  nut.addEventListener("click", () => void gui());
  form.addEventListener("submit", (e) => {
    e.preventDefault(); // Enter trong ô «Khác»
    void gui();
  });
}

/** `canhBao` (chỉ "Xác nhận đơn"): câu cảnh báo sớm — thêm vào câu hỏi trước khi xác nhận, và hiện lại sau khi xác nhận xong (không chặn). */
function change(btn: HTMLButtonElement, label: string, to: "confirmed" | "cancelled", prompt: string, canhBao: readonly string[] = []): HTMLButtonElement {
  btn.addEventListener("click", async () => {
    if (!(await hoiXacNhan({ tieuDe: label, hauQua: canhBao.length ? `${prompt}\n\n${canhBao.join("\n")}` : prompt, nhanNguyHiem: label, opener: btn }))) return;
    btn.disabled = true;
    show(null);
    try {
      await api(`/api/orders/${encodeURIComponent(id!)}/status`, { method: "POST", body: { status: to } });
      await load();
      if (canhBao.length && bannerEl.hidden) show(banner("warning", "Đã xác nhận đơn.", { lines: canhBao.map((text) => ({ text })) }));
    } catch (err) {
      show(errorBanner(err));
      btn.disabled = false;
    }
  });
  return btn;
}

let loadSeq = 0; // như web/orders.ts: bỏ phản hồi của lần tải cũ hơn lần đã áp (một lần làm mới im lặng chậm không được vẽ đè bản mới hơn)
/** `quiet` = làm mới theo tin của Bảng tin: lỗi mạng thì giữ nguyên màn hình đang hiện (không dựng banner đỏ đè lên đơn còn dùng được). */
async function load(quiet = false): Promise<void> {
  const seq = ++loadSeq;
  try {
    // Người phụ trách tải song song với đơn; lời gọi của nó không bao giờ ném lỗi (xem loadHandler) nên đơn luôn hiển thị được.
    const [{ order, history, canModify, mocToiThieuPhut, suaSoKhach: soKhach, canhBaoKhuyenMai: nhacKhuyenMai, canhBaoGiamGia: canhBaoHoaHong, lichSuSoKhach: lichSu, xacNhan: xn, laBanHangPhuTrach, banHangMoi, coVeDaMo: veDaMo, traSau: ts, thanhVien: tvDon, daXoa, xemPhieu, phieuGiuTen, khongDuaDon, duyetTraSau: duyetTs }, handlerDon, banHangDon, tienDon, xe, nhapKtDon, khach] = await Promise.all([layDon!(), layNguoiPhuTrach(id!), loadBanHang(id!), layTien(id!), layXe(id!), layNhapKt(id!), layKhach(id!)]);
    if (seq !== loadSeq) return;
    const tienKhachDon = luatSoMoi(order) ? await layTienKhach(id!) : null; // chỉ đơn theo luật sổ mới mới hỏi thêm
    if (seq !== loadSeq) return;
    daXoaDon = daXoa === true;
    // ADR-0238 (đơn ở Thùng rác, chỉ Toàn quyền tới đây): bỏ dữ kiện của các việc SỬA ĐƠN — khối người phụ trách, bước xác nhận, thành viên, sửa số khách, ân hạn. Sổ tiền giữ nguyên.
    const handler = daXoaDon ? HANDLER_HIDDEN : handlerDon;
    mocPhut = mocToiThieuPhut;
    suaSoKhach = daXoaDon ? null : soKhach;
    canhBaoKhuyenMai = nhacKhuyenMai ?? null; // `??`: bản máy chủ cũ (trang mới, máy chủ chưa lên) không gửi khoá ⇒ không nhắc, không hỏng trang
    canhBaoGiamGia = canhBaoHoaHong ?? null;
    lichSuSoKhach = lichSu ?? null;
    tienKhongDuocXem = tienDon === "khong-duoc-xem";
    tien = tienDon === "khong-duoc-xem" ? null : tienDon;
    tienKhach = tienKhachDon;
    xeDon = xe;
    nhapKt = nhapKtDon;
    khachDon = khach;
    xacNhan = daXoaDon ? null : (xn ?? null);
    thanhVien = daXoaDon ? null : (tvDon ?? null);
    banHang = daXoaDon ? undefined : banHangDon;
    coVeDaMo = veDaMo === true;
    traSauDon = ts && daXoaDon ? { ...ts, coQuyenAnHan: false } : (ts ?? null);
    duocDuyetTraSau = duyetTs === true && !daXoaDon;
    coPhieuDon = xemPhieu === true;
    phieuGiuTenDon = phieuGiuTen === true;
    khongDuaDonDon = khongDuaDon === true;
    laBanHang = laBanHangPhuTrach === true && !daXoaDon; // `=== true`: máy chủ cũ không gửi khoá
    banHangMoiNhap = daXoaDon ? null : (banHangMoi ?? null);
    show(null);
    render(order, history, canModify && !daXoaDon, handler);
    {
      // ADR-0250 Đ2 / ADR-0098 Đ3: câu báo về bên đặt do form lập / sửa đơn để lại (một lần). Đứng TRƯỚC câu báo gửi đơn / đặt gấp hỏng: `show` thay dải, câu cảnh báo phải thắng.
      let baoBen = "";
      try { baoBen = sessionStorage.getItem(`bao-ben-dat:${order.id}`) ?? ""; sessionStorage.removeItem(`bao-ben-dat:${order.id}`); } catch { /* không có sessionStorage */ }
      if (baoBen) show(banner("info", baoBen));
    }
    if (thamSoGui.nhanh || thamSoGui.loi) {
      // Gửi đơn từ form mới: chỉ hiện câu báo; hộp ảnh không còn tự mở (nhập PR 14 của kho nhóm). Gửi hỏng: đơn đã lưu nháp, nói rõ để không bấm lại tạo nháp trùng.
      // ADR-0182 Đ2 mục 11: tài khoản Đối tác chủ phiếu có thêm câu nhắc chuyển tiền + gửi biên lai theo nhánh (chỉ nhắc, không chặn).
      if (thamSoGui.nhanh) {
        const nhacNop = laTaiKhoanDoiTac(staff!) && coPhieuDon ? [{ text: CAU_NHAC_NOP_TIEN[thamSoGui.nhanh] }] : [];
        show(banner("info", CAU_BAO_GUI_DON[thamSoGui.nhanh], nhacNop.length ? { lines: nhacNop } : undefined));
      }
      else {
        let loiMayChu = "";
        try { loiMayChu = sessionStorage.getItem(`gui-don-loi:${order.id}`) ?? ""; sessionStorage.removeItem(`gui-don-loi:${order.id}`); } catch { /* không có sessionStorage: câu chung */ }
        show(banner("danger", cauLoiGuiDon(loiMayChu)));
      }
      thamSoGui.nhanh = null;
      thamSoGui.loi = false;
    }
    if (baoDatGapLoi) {
      baoDatGapLoi = false;
      show(banner("warning", "Đơn đã lưu nhưng chưa duyệt đặt gấp được.", { lines: [{ text: "Bấm “Đặt gấp” ở lượt đưa đón bên dưới để duyệt lại." }] }));
    }
    if (tuMoPhieu) {
      tuMoPhieu = false;
      document.querySelector<HTMLButtonElement>('[data-action="cong-no-dai-ly"]')?.click(); // không có nút (đơn vừa huỷ, hết quyền) thì chỉ mở trang đơn
    }
  } catch (err) {
    if (seq !== loadSeq) return; // lần tải mới hơn đã/đang lo màn hình (kể cả banner lỗi)
    // ADR-0238 Đ1: đơn vừa / đã vào Thùng rác — người không phải Toàn quyền chỉ thấy câu đã chốt, không nội dung (kể cả lần tải lại lặng lẽ do Bảng tin).
    if (err instanceof ApiError && err.status === 410) {
      trangThaiToanTrang("da-xoa", { trangCha: { nhan: "Đơn hàng", href: TRANG.donHang.duong } });
      return;
    }
    if (quiet && current) return;
    // Máy chủ từ chối vì vai (Thực tập mở đơn người khác, Tài xế mở đường dẫn đơn): «Tải lại đơn» vô ích ⇒ nói đúng chuyện và chỉ lối ra (chủ dự án 26/12/2026). Người mở được danh sách Đơn
    // hàng thì về đó; người không có màn đó (Tài xế) giữ câu của máy chủ và về trang đầu của mình.
    if (err instanceof ApiError && err.status === 403 && err.code === "forbidden") {
      if (canAccessOrders(staff!)) trangThaiToanTrang("403", { trangCha: { nhan: "Đơn hàng", href: TRANG.donHang.duong } });
      else trangThaiToanTrang("403", { cau: err.message, trangDau: homeRedirect(staff!) ?? "/" });
      return;
    }
    // Có nút "Tải lại đơn": PWA standalone không có tải lại của trình duyệt, và `load()` tự nuốt lỗi nên các nút vừa bấm (Xác nhận/Huỷ) có thể đang khoá.
    show(banner("danger", err instanceof ApiError ? err.message : "Không tải được đơn.", { action: "reload_order" }));
  }
}

/** Đang mở bảng sửa (chuyến/khách/người phụ trách) hoặc hộp xác nhận (cùng khuôn `.sheet[role=dialog]`)? Khi đó không dựng lại trang dưới tay người dùng. */
const sheetOpen = (): boolean => document.querySelector('.sheet[role="dialog"]') !== null;

/** Làm mới theo tin (ADR-0022, TD-3): MỘT lần tải mỗi lúc (bộ gộp). Có bảng đang mở thì chỉ báo bằng dải "Tải lại" — không tự dựng lại, khỏi mất chữ đang gõ. */
const lamMoi = taoBoLamMoi(async () => {
  if (sheetOpen()) return show(banner("info", "Đơn vừa được cập nhật — Tải lại", { action: "reload_order" }));
  await load(true);
});

/** Tiền của đơn (billing). KHÔNG ném lỗi, đơn vẫn hiển thị: "khong-duoc-xem" = máy chủ từ chối (403 / 404 — đơn thì đọc được); null = lỗi tải thật (mất mạng, 5xx), thẻ nói «Chưa tải được». */
const layTien = (orderId: string): Promise<Api.OrderPaymentsResponse | "khong-duoc-xem" | null> =>
  api<Api.OrderPaymentsResponse>(`/api/orders/${encodeURIComponent(orderId)}/payments`).catch((e: unknown) => (e instanceof ApiError && (e.status === 403 || e.status === 404) ? "khong-duoc-xem" : null));

/** Danh sách hành khách (ADR-0047 A2). KHÔNG ném lỗi: 403 / 404 / lỗi mạng → null — ẩn khối, không đoán "chưa có ai". */
const layKhach = (orderId: string): Promise<Api.PassengerListResponse | null> =>
  api<Api.PassengerListResponse>(`/api/orders/${encodeURIComponent(orderId)}/passengers`).catch(() => null);

/** Xe chở từng chặng (ADR-0059). Chỉ gọi khi đủ HAI ô (trip.view + order.view không ngữ cảnh); KHÔNG ném lỗi: 403 / lỗi mạng → null — không hiện khối. */
const layXe = (orderId: string): Promise<Api.XeCuaDonResponse | null> =>
  duocXemXeTrenDon(staff!) ? api<Api.XeCuaDonResponse>(`/api/van-chuyen/xe-cua-don/${encodeURIComponent(orderId)}`).catch(() => null) : Promise.resolve(null);

/** ADR-0060: chỉ hỏi khi ô xem dấu có ít nhất một phạm vi (tài khoản chỉ-Đối tác KHÔNG bao giờ gửi); máy chủ quyết theo đơn — 403/404 → ẩn khối. */
const layNhapKt = (orderId: string): Promise<Api.NhapKeToanResponse | null> =>
  can(staff!, "accounting.entry.view", { ownerId: staff!.id, assigned: true })
    ? api<Api.NhapKeToanResponse>(`/api/orders/${encodeURIComponent(orderId)}/nhap-ke-toan`).catch(() => null)
    : Promise.resolve(null);

// Gọi sớm (web/goi-som.ts): đơn gửi NGAY, song song với /api/auth/me của initShell(); chỉ dựng trang sau khi initShell() xong.
const layDiemDenTrang = layDiemDen();
/** ADR-0253 Đ1.6: có từ hai điểm đến (kể cả đang tắt) ⇒ đầu trang mang tên điểm đến của đơn. */
let hienDiemDen = false;
const layDon = id ? goiSom(() => api<Api.OrderDetailResponse>(`/api/orders/${encodeURIComponent(id)}`)) : null;
// Người phụ trách (vòng sửa 1 sau kiểm độc lập lượt 1 ADR-0030, phát hiện I-2): GET /api/dispatch/handlers chỉ mở cho người XEM ĐƯỢC MỌI ĐƠN (cổng `order.view`
// không ngữ cảnh — đúng cờ `seesAll` của bản nhớ khung ADR-0035) → chỉ gọi SỚM khi bản nhớ khung nói vậy (tiền lệ web/order-form.ts). Quyết định thật đợi
// `initShell()`: hướng dẫn viên (chỉ xem đơn mình phụ trách) → người phụ trách = chính họ, tên từ phiên, KHÔNG gọi route đó (403 với họ — ruling Task 1.6).
const layNguoiPhuTrachSom = id && layKhungNho()?.seesAll === true ? goiSom(() => loadHandler(id)) : null;
// Người KHÔNG xem được mọi đơn (Đối tác, Thực tập — lỗi báo 30/9, L2): route 403 chắc chắn → không gọi, ẩn khối. Kiểm TRƯỚC lời gọi sớm: trên máy dùng chung
// bản nhớ khung có thể là của người trước (văn phòng) nên lời gọi sớm đã chạy — kết quả của nó bị bỏ.
function layNguoiPhuTrach(orderId: string): Promise<Handler> {
  const tuPhien = nguoiPhuTrachTuPhien(staff!);
  if (tuPhien) return Promise.resolve(tuPhien);
  if (!hoiDuocNguoiPhuTrach(staff!)) return Promise.resolve(HANDLER_HIDDEN);
  return layNguoiPhuTrachSom ? layNguoiPhuTrachSom() : loadHandler(orderId);
}
staff = await initShell();
hienDiemDen = hienBoLocDiemDen(await layDiemDenTrang); // ADR-0253: nhãn điểm đến ở đầu trang đơn chỉ khi có từ hai điểm đến
chinhSach = await taiChinhSach(); // ADR-0195: trước lần dựng đầu; lỗi tải đã thành mặc định đầy đủ
if (!id) trangThaiToanTrang("thieu-ma", { doiTuong: "đơn", trangCha: { nhan: "Đơn hàng", href: TRANG.donHang.duong } });
else {
  await load();
  // Đăng ký MỘT lần, sau lần tải đầu (tin đến trong lúc tải đầu thì lần tải đầu đã đọc dữ liệu mới nhất). Tin về đơn KHÁC thì bỏ qua; tin về đơn
  // do CHÍNH tab này vừa ghi (≤ 5 giây, sổ của web/api.ts) cũng bỏ qua — trang đã tự tải lại sau thao tác đó và tải lại lần nữa sẽ xoá dải "Đã lưu…".
  window.addEventListener("don-thay-doi", (ev) => {
    if (suKienVeDon((ev as CustomEvent<SuKienDon[]>).detail, id) && !vuaLamBoiTabNay(id)) void lamMoi.yeuCau();
  });
  window.addEventListener("can-tai-lai", () => void lamMoi.yeuCau());
}
