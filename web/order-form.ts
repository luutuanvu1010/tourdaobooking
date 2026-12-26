// Form lập/sửa đơn (A2, đặc tả §5.1–5.2): thẻ dịch vụ + thông tin chuyến, tóm tắt tiền, banner lỗi/xung đột.
// Trang chỉ NỐI: luật ở src/shared (service-form, trip-form, order-errors), DOM ở các khối web/ (service-card, catalog-picker, banner).
import { mayPickHandlerOnCreate } from "../src/shared/assignee-pick";
import type { SuKienDon } from "../src/shared/bang-tin";
import type { AssigneeDto, CatalogServiceDto, ServiceInput } from "../src/shared/contracts";
import { CAU_GIAM_GIA_VUOT_TIEN_DICH_VU } from "../src/shared/order-lines";
import { canhBaoChangForm } from "../src/shared/dat-gap-hien-thi";
import { chipDatGap, theMoKhiNap } from "../src/shared/dong-gap-the";
import { CHIEU_LABEL, type LyDoDatGap } from "../src/shared/chang-dua-don";
import { dichVuThieuChonDon, cauThieuChonDon } from "../src/shared/cong-chon-don";
import { boChangKhiTatDuaDon, cauBoChangNhomTat, chonDonTheoNhom, diemChonNhanh, uuTienDiemDen, type DiemNhanh } from "../src/shared/chon-nhanh";
import { cauDoiNgay, changTaoSan, coOSoHieu, doiNgayDi, giuDatGapNhap, legsGuiFormGon, type ChangNhap } from "../src/shared/chang-form";
import { canHienLaiKhoiKhach } from "../src/shared/an-thong-tin-khach";
import type { MauChang } from "../src/shared/chang-mac-dinh";
import { dongDu, dongTuDto, loiDanhSachKhach, passengersNhap, type DongKhach } from "../src/shared/hanh-khach-form";
import { soKhachDoan } from "../src/shared/hanh-khach";
import { banHangSuaDuoc, lyDoKhongSuaBieuMau, suaChuyenDuoc, suaKhachDuoc } from "../src/shared/order-view";
import { TRANG } from "../src/shared/muc-giao-dien";
import { can as canNv } from "../src/shared/permissions";
import { NHAN_NUT_XAC_NHAN } from "../src/shared/xac-nhan-hien-thi";
import { CAU_DAI_BAO_DOI_TAC_THIEU_VAI_TRO, doiTacThieuVaiTro, gopBenDat, khoiBenDatForm, nhanSdtKhach, nhanTenKhach, traDoiTacTheoSo, type KhoiBenDatForm } from "../src/shared/phan-doi-tac-hien-thi";
import { NETWORK_BANNER, banner, classifyOrderError, type Banner } from "../src/shared/order-errors";
import { can, chiGiaDanhMuc, holdsIntern, holdsPartner } from "../src/shared/permissions";
import { GOI_Y_GIAM_GIA_DOI_TAC, formGonDoiTac, nhanGapGiaiThichTien } from "../src/shared/form-dat-ve";
import { O_DOI_PHI_TRONG, chuSoMay, doiPhiTuO, oTuDong, type DoiPhiO } from "../src/shared/phi-don-doi-phi-o";
import { cauThieuPhiDon } from "../src/shared/phi-don-hien-thi";
import { cauTranGiamGiaForm, oGiamGiaChiGiaDanhMuc } from "../src/shared/ben-kia-hien-thi";
import { dongVuotThanhTien, tongTinhTran } from "../src/shared/hoa-hong-dong";
import { coXemPhanDoiTac } from "../src/shared/phan-doi-tac-hien-thi";
import { khoiCoDongPhi, khongGoiTinhThu, type KhoiTinhThu } from "../src/shared/tinh-thu-hien-thi";
import {
  apGiaTheoNgay, canAddService, chonDonGoiY, doiNgayThe, draftFromDto, draftIssues, soKhachNhap, newCatalogDraft, newManualDraft, orderIssues, orderSummary, refreshFromCatalog, toServiceInput, totalLines,
  type ServiceDraft,
} from "../src/shared/service-form";
import { dangNgungBanNgay, locDichVuConBan } from "../src/shared/ngung-ban-ngay-hien";
import { CAU_LUU_Y_MAC_DINH, KHUNG_MAC_DINH, type KhungGio } from "../src/shared/khung-gio-don";
import { MAX_LINES_PER_ORDER, MAX_SERVICES } from "../src/shared/trip-rules";
import { coGiaTriChuyen } from "../src/shared/trip-form";
import { buocXong } from "../src/shared/buoc-tao-don";
import { vnToday } from "../src/shared/vn-date";
import { loiNgayKhoiHanhDonMoi } from "../src/shared/ngay-khoi-hanh";
import { SESSION_ENDED_KEY } from "../src/shared/session-ended";
import type { BookerChoice } from "../src/shared/booker";
import { docBanChup, khoaNhapTam, quyetKhoiPhuc, type BanChup } from "../src/shared/nhap-tam-don";
import { ApiError, api, vuaLamBoiTabNay, type Api, type OrderInput } from "./api";
import { openAssigneePicker } from "./assignee-picker";
import { renderBanner } from "./banner";
import { createBookerPicker } from "./booker-picker";
import { createCatalogPicker } from "./catalog-picker";
import { CAU_DUNG_LAI_HO_SO } from "../src/shared/o-doi-tac";
import { dongBenDatChiDoc, oDoiTac, type ChonDoiTac, type ODoiTac } from "./o-doi-tac";
import { docTuCachCuoi, luuTuCachCuoi } from "./tu-cach-nho";
import { doiDiemDenForm, oDiemDenForm, thamSoDiemDen } from "../src/shared/diem-den";
import { docDiemDen, luuDiemDen } from "./diem-den-nho";
import { layDiemDen } from "./diem-den-tai";
import { chonDiemDen } from "./o-diem-den";
import { cheDoTuCach, laTuCachThanhVien, nhanMucTuCach, tuCachBanDau, type TuCachHienThi } from "../src/shared/tu-cach-hien-thi";
import { byId, h, replaceChildren } from "./dom";
import { grouped, parseMoney, vnd } from "./format";
import { CAU_COC_TRA_SAU, GOI_Y_TRA_TRUOC, NHAN_TRA_TRUOC, cauVuotTong, conPhaiTra, vuotTong } from "../src/shared/dat-coc-truoc";
import { taoKhoiThuHo } from "./thu-ho-form";
import { CHU_SO_MOI } from "../src/shared/so-luong-a-chu";
import { CAU_CHECKIN_VE_TRA_TRUOC, CAU_TRA_LUC_CHECKIN_FORM, NHAN_TRA_LUC_CHECKIN, checkinTheoDichVuDuoc, traLucCheckinDuocChon, type DauCheckin } from "../src/shared/tra-luc-checkin";
import { CAU_TRA_SAU_DOI_TAC, cauChonTraSau, duocChonSanTraSau, duongConDuocDung, hinhThucDuocNhan, quyetHinhThuc, trangThaiTuConDuocDung, type TrangThaiTraSau } from "../src/shared/han-muc-tra-sau-hien-thi";
import { NHAN_HINH_THUC, laDoiTacTraSau } from "../src/shared/tra-sau";
import { suKienVeDon } from "./lam-moi-logic";
import { regroupMoney } from "./money-input";
import { createServiceCard, type ServiceCard } from "./service-card";
import { khoiCanhBaoMoc, khoiNhanDatGap } from "./dat-gap-ui";
import { tieuDiemKhiCham, type DiemChon } from "./khoi-dua-don";
import { nhoChamKichHoat } from "./o-noi-goi-y";
import { taoKhoiHanhKhach, type KhoiHanhKhach } from "./khoi-hanh-khach";
import { moKhoiChua, moMoiKhoiGap, taoKhoiGap } from "./khoi-gap";
import { taoThanhBuoc } from "./thanh-buoc";
import { goiSom } from "./goi-som";
import { taoKhoiTinhThu } from "./tinh-thu-hoa-hong";
import { icon } from "./icons";
import { layKhungNho } from "./khung-nho";
import { benDatCuaToi, initShell, setBarTitle } from "./shell";
import { trangThaiToanTrang, type TuyChonTrangThai } from "./trang-thai-he-thong";
import { homeRedirect } from "../src/shared/start-page";
import { dieuKienCuaDichVu } from "../src/shared/ui-dieu-kien";
import { CHINH_SACH_DAY_DU, anPhanTu, taiChinhSach, type ChinhSachUi } from "./chinh-sach-giao-dien";

const params = new URLSearchParams(location.search);
const editId = params.get("id");
const focusId = params.get("focus");
const today = vnToday(new Date());
/**
 * ≥ 960px: form hai cột, khung lỗi lưu nằm ở cột phải dính, ngay trên nút Lưu. Dưới 960px (điện thoại VÀ iPad dọc 641–959px) form một cột; từ Việc 8 (thiết kế lại 18/10) khung lỗi
 * nằm TRONG thanh dính cuối trang, ngay trên nút Lưu — ở mọi khổ khung lỗi luôn thấy, nên lỗi cuộn tới Ô lỗi; chỉ khác ở chỗ điện thoại không tự đặt tiêu điểm vào ô thấy sẵn (bàn phím ảo
 * sẽ che thanh dính). Đọc LÚC CẦN: xoay iPad đổi khổ.
 */
const wide = (): boolean => window.matchMedia("(min-width: 960px)").matches;
/**
 * Cuộn ô / thẻ lỗi vào khung nhìn khi Lưu bị từ chối. ≥ 960px: giữa khung (như trước — nút Lưu ở cột dính, không bị đẩy). Dưới 960px: sát dưới phần dính đầu trang (`scroll-padding-top` /
 * `scroll-margin-top` của trang lo phần bị thanh bước che) — thanh dính cuối trang mang khung lỗi có thể cao gần nửa màn hình, cuộn "giữa khung" để ô lỗi nằm khuất dưới thanh đó.
 */
const cuonToiLoi = (el: HTMLElement): void => el.scrollIntoView({ block: wide() ? "center" : "start" });

/** Cuộn vừa đủ để `el` nằm trọn trong phần nhìn thấy, phía trên thanh dính cuối trang; đang thấy trọn thì đứng yên. */
const loRa = (el: HTMLElement): void => {
  const thua = (o: Element): number =>
    o.getBoundingClientRect().bottom - Math.min(innerHeight, ...[thanhNutEl, thanhDayEl].filter((t) => t.getClientRects().length > 0).map((t) => t.getBoundingClientRect().top));
  if (thua(el) <= 0) return;
  scrollBy({ top: Math.ceil(thua(el)) });
  // Máy tính, form của Đối tác: cột phụ dính theo khung nhìn và cao hơn chỗ trống, cuộn ít không đẩy được nó lên. Cuộn tới hết hai cột thì cột phụ nhả ra, đáy của nó nằm ngay trên thanh nút.
  const haiCot = el.closest(".cot-phu")?.closest(".hai-cot");
  if (haiCot && thua(el) > 1) scrollBy({ top: thua(haiCot) });
};

const errorEl = byId("error"); // lỗi tải trang / khoá form
const saveErrorEl = byId("save-error"); // lỗi khi lưu, ngay trên nút Lưu (trong thanh đang hiện: thanh nút của trang hay thanh dính đáy — `datChoNutLuu`)
const formEl = byId<HTMLFormElement>("order-form");
const servicesEl = byId("services");
const emptyEl = byId("services-empty");
const limitEl = byId("services-limit");
const addManualBtn = byId<HTMLButtonElement>("add-manual"); // ADR-0061 (sửa ADR-0021 điều 2): ẨN, trừ khi máy chủ trả `duocDung` (công tắc BẬT + được nhập tay)
const orderDateEl = byId<HTMLInputElement>("orderDate");
if (!editId) orderDateEl.min = vnToday(new Date()); // lịch xám các ngày quá khứ khi lập đơn mới
const saveBtn = byId<HTMLButtonElement>("save");
// Khung gốc, khuôn Biểu mẫu (ADR-0222; đợt A chủ duyệt 24/11/2026): vùng nội dung từ 560 thì «Quay lại» + «Lưu…» ở thanh nút cuối trang (#thanh-nut), hẹp hơn thì
// tổng tiền + «Lưu…» ở thanh dính đáy (#thanh-day) — tệp kiểu quyết thanh nào hiện. Câu cảnh báo, câu lỗi khi lưu và nút Lưu (MỘT #save) đi theo thanh đang hiện,
// để lỗi luôn nằm ngay trên nút như trước. Thanh dính đáy mang lớp `dang-an` lúc ẩn để khung chung đo lại (như `thanhDay` của web/khung.ts).
const thanhNutEl = byId("thanh-nut");
const thanhDayEl = byId("thanh-day");
const veEl = thanhNutEl.querySelector<HTMLElement>('a[href="/orders"]')!;
function datChoNutLuu(): void {
  const hep = thanhDayEl.getClientRects().length > 0;
  thanhDayEl.classList.toggle("dang-an", !hep);
  const dich = hep ? thanhDayEl : thanhNutEl;
  if (saveBtn.parentElement === dich) return;
  const coTieuDiem = saveBtn === document.activeElement;
  if (hep) thanhDayEl.append(byId("sum-warning"), saveErrorEl, saveBtn);
  else thanhNutEl.append(byId("sum-warning"), saveErrorEl, veEl, saveBtn);
  if (coTieuDiem) saveBtn.focus();
}
if (typeof ResizeObserver !== "undefined") new ResizeObserver(datChoNutLuu).observe(thanhDayEl);
datChoNutLuu();
const field = (id: string) => byId<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>(id);
const num = (id: string) => parseMoney(field(id).value);
// Hồ sơ khách (N2 lát 1): tra theo SĐT, dùng hồ sơ có sẵn hoặc tạo mới khi lưu (ADR-0011). Từ ADR-0250 lát B chỉ còn ở form của tài khoản giữ quyền Đối tác mà máy chủ không ép bên đặt
// (màn Đối tác không đổi); văn phòng dùng MỘT ô «Đối tác» (web/o-doi-tac.ts) và khối này bị gỡ.
const bookerPicker = createBookerPicker({
  name: field("customerName") as HTMLInputElement,
  phone: field("customerPhone") as HTMLInputElement,
  onDoiBenDat: () => void napTraSau(),
});
byId("booker-slot").append(bookerPicker.root);
// Bản "bốn bước" (14/10/2026; đặc tả docs/superpowers/specs/2026-10-14-tao-don-bon-buoc/README.md): Email + Ghi chú của khách gập sau "Thêm chi tiết" (tự mở khi có giá trị hoặc khi lỗi);
// thanh tiến độ dính trên đầu (bốn bước; vai không chọn được người phụ trách và lúc sửa đơn: ba bước).
const khachThem = byId("khach-them");
const gapKhach = taoKhoiGap({ ma: "khach", nhan: "Email, ghi chú", than: khachThem });
khachThem.before(gapKhach.nut);
// Đặc tả 2026-11-20: «Ghi chú thanh toán» ít dùng ⇒ gập sau nút như «Email, ghi chú»; có giá trị / bắt buộc / lỗi thì tự mở (luật an toàn của khối gập).
// Khối gập là một lớp BỌC ngoài nhãn: chính sách ẩn ô (ADR-0194) vẫn ẩn thẳng NHÃN như trước, nên «mở mọi khối gập» sau lỗi 400 không làm ô bị ẩn hiện ra (người kiểm độc lập 20/11).
const oGhiChuTT = field("paymentNote").closest("label") as HTMLElement;
const bocGhiChuTT = h("div", null);
oGhiChuTT.before(bocGhiChuTT);
bocGhiChuTT.append(oGhiChuTT);
const gapGhiChuTT = taoKhoiGap({ ma: "thanh-toan-ghi-chu", nhan: "Ghi chú thanh toán", than: bocGhiChuTT });
bocGhiChuTT.before(gapGhiChuTT.nut);
const thanhBuoc = taoThanhBuoc({ phanTu: (ma) => document.querySelector<HTMLElement>(`[data-buoc-khoi="${ma}"]`) });
thanhBuoc.an("phu-trach", true); // bật lại khi biết người lập chọn được người phụ trách (`canPickHandler`)
byId("buoc-slot").replaceWith(thanhBuoc.root); // KHÔNG bọc thêm thẻ: thanh dính chỉ dính trong khung cha của nó (.form-main: dưới 960px là `display: contents` nên khung dính là cả biểu mẫu)

/**
 * Thông báo nổi của Bảng tin (`.toast-vung` của web/toast.ts) nằm NGAY DƯỚI thanh bước, không che nó (vòng sửa 1 của việc 8, M-3; đề bài "không thông báo nổi che thanh bước").
 * Thanh bước đứng ở chỗ khác nhau tuỳ lúc (đang dính sát thanh đầu trang; chưa cuộn thì bị dải nhắc `#strips` đẩy xuống) nên đo lúc chạy: `--toast-tren` = đáy thanh bước
 * (số đo của trình duyệt, không phải giá trị CSS viết cứng); khối Bảng tin của app.css đọc biến này cho trang có thanh bước. Đo lại khi cuộn, đổi khổ và khi có thông báo mới
 * (dải nhắc có thể vừa chèn sau lúc tải). Gọi SAU `initShell()` — vùng thông báo được tạo ở đó.
 */
function ganViTriThongBao(): void {
  const goc = document.documentElement;
  let cu = ""; // chỉ ghi lên gốc trang khi số đo đổi — cuộn trong lúc thanh bước đang dính không ghi lại mỗi khung hình (nợ T8(c), Việc 9)
  const doNgay = (): void => {
    const moi = `${Math.round(thanhBuoc.root.getBoundingClientRect().bottom)}px`;
    if (moi === cu) return;
    cu = moi;
    goc.style.setProperty("--toast-tren", moi);
  };
  let hen = 0;
  const doSau = (): void => {
    cancelAnimationFrame(hen);
    hen = requestAnimationFrame(doNgay);
  };
  addEventListener("scroll", doSau, { passive: true });
  addEventListener("resize", doSau);
  const vung = document.querySelector(".toast-vung");
  if (vung) new MutationObserver(doNgay).observe(vung, { childList: true }); // đo NGAY (trước khi vẽ) để thông báo mới không loé ở chỗ cũ một khung hình
  doNgay();
}

interface Entry {
  draft: ServiceDraft;
  card: ServiceCard;
  /** ADR-0049 V12: chỗ của nhãn đặt gấp / dải cảnh báo dưới mốc của TỪNG chặng, cuối thẻ dịch vụ (dưới "Thông tin chuyến"). */
  mocEl: HTMLElement;
  /** Dải cảnh báo đang hiện theo khoá chặng (giữ lại giữa các lần gõ để khung "Đặt gấp" đang mở không mất chữ). */
  canhBao: Map<string, { datCau(cau: string): void; root: HTMLElement }>;
  /** Chữ ký nội dung `mocEl` lần vẽ trước — chỉ dựng lại khi đổi (không cướp focus của khung "Đặt gấp"). */
  mocKy: string;
}
const entries: Entry[] = [];
let seq = 0;
let live = new Map<string, CatalogServiceDto>(); // dịch vụ danh mục ĐANG HIỆN và được hỗ trợ, theo mã
/** Danh mục như máy chủ trả (giá gốc + `giaTheoNgay`); ô chọn dịch vụ vẽ lại theo ngày đi mỗi khi ngày đổi (ADR-0229 Đ7). */
let danhMucGoc: CatalogServiceDto[] = [];
/** ADR-0229 Đ7: dịch vụ của danh mục hiện tại với giá của NGÀY ĐI `ngay` (đã cộng mùa vụ nếu ngày trong mùa); null = danh mục không còn. */
const liveNgay = (code: string, ngay: string): CatalogServiceDto | null => {
  const it = live.get(code);
  return it ? apGiaTheoNgay(it, ngay || null) : null;
};
/** Ô chọn dịch vụ hiện giá theo ngày đi đang chọn (ADR-0229 Đ7). */
let daCoDanhMuc = false;
const veLaiOChon = (): void => {
  // ADR-0220: dịch vụ đang «Ngừng bán theo ngày» trúng ngày đi đã chọn không hiện ở ô chọn (chưa chọn ngày: hiện hết — cổng ghi của máy chủ vẫn chặn). `live` KHÔNG lọc: thẻ đã có trong đơn vẫn mở / sửa được.
  if (daCoDanhMuc) picker.setItems(locDichVuConBan(danhMucGoc, orderDate || null).map((c) => apGiaTheoNgay(c, orderDate || null)), danhMucGoc.filter((c) => dangNgungBanNgay(c, orderDate || null))); // chưa tải được danh mục: giữ câu báo của ô chọn
};
let orderUpdatedAt: string | null = null;
let formLocked = false;
/** ADR-0159 Đ1 mục 1: ô «Khách đặt cọc cho đối tác» (tên ADR-0197 Đ1) chỉ tài khoản giữ quyền Đối tác (hỏi DANH TÍNH, máy chủ kiểm lại). */
let coODatCoc = false;
/** ADR-0274: số khai của form này là «Khách đặt cọc cho đối tác» (tài khoản giữ quyền Đối tác) hay «Khách thanh toán trước» (văn phòng). Gán một lần lúc dựng trang. */
let soKhaiCuaDoiTac = true;
let saving = false;
/** ADR-0136 Đ13: người lập giữ quyền Đối tác (kể cả tài khoản lai) — đơn MỚI có nút chính «Gửi đơn» (lưu rồi gửi). Gán sau `initShell()`; chỉ đổi chữ nút, máy chủ vẫn là cổng (`order.submit`). */
let guiDonKhiLuu = false;
/**
 * ADR-0243 Đ3: khối «Bạn trả Công ty (dự kiến)» (web/tinh-thu-hoa-hong.ts) — gắn sau khi biết tư cách, chỉ tài khoản giữ quyền Đối tác LẬP đơn mới (R11); null = không có khối.
 * `khoiTinhThuGanNhat` = khối vẽ gần nhất, để `recompute()` ẩn hàng phí cũ mà không chờ lần vẽ sau (R6). Khai ở đây vì `recompute()` có thể chạy trước dòng gắn.
 */
let tinhThu: { capNhat(): void; huy(): void } | null = null;
let khoiTinhThuGanNhat: KhoiTinhThu = { kieu: "an" };
/** ADR-0284 Đ4 mục 1 (web/thu-ho-form.ts): ô «Nhờ Tour Đảo thu hộ lúc check-in». Khai ở đây vì `recompute()` có thể chạy trước dòng gắn. */
let thuHo: ReturnType<typeof taoKhoiThuHo> | null = null;

// ---- mốc 6 giờ + đặt gấp (ADR-0049 V12; bản vẽ docs/design/van-chuyen-dieu-phoi/project/07; ruling R-P15) ----
// Mốc đọc từ GET /api/orders/moc-toi-thieu (đơn CHƯA lưu cũng cảnh báo được); chỉ để HIỆN — máy chủ quyết lúc lưu (canhBaoMoc) và lúc xác nhận (409).
// Người có ô order.leg.short_notice (Bán hàng, Quản trị, Toàn quyền — ADR-0107) có nút "Đặt gấp": "Ghi đặt gấp" = LƯU NHÁP rồi gọi lệnh đặt gấp cho ĐÚNG chặng
// mang dải cảnh báo (dải chỉ hiện khi chặng đó dưới mốc — máy chủ từ chối chặng không dưới mốc: 409 `short_notice_not_needed`).
let mocPhut: number | null = null;
let duocDatGap = false;
// ---- khối Đưa đón + Hành khách (ADR-0047 Phần B; bản vẽ docs/design/2026-10-01-dua-don-hanh-khach M1, M2, M6) ----
/** Điểm danh mục đang dùng (GET /api/locations, cổng staff) cho ô Nơi đón / Nơi trả. Lỗi → rỗng (vẫn gõ tự do được). */
let diem: DiemChon[] = [];
/** ADR-0118 Đ4: điểm «Chọn nhanh» (đang dùng, đã xếp theo số) — cùng lời gọi `/api/locations` với `diem`. Lỗi → rỗng (không hiện hàng nút). */
let diemNhanh: DiemNhanh[] = [];
/** Địa điểm thô (`GET /api/locations`) — xếp lại `diem`, `diemNhanh` theo điểm đến của đơn mỗi khi điểm đến đổi (ADR-0253 Đ2.6). */
let diemTho: { diem: DiemChon[]; ds: Api.LocationDto[] } = { diem: [], ds: [] };

// ---- ô «Điểm đến» (ADR-0253 Đ1.6, Đ2.5; Task 5) ----
// Hiện hay ẩn và giá trị đầu CHỈ do `oDiemDenForm` (src/shared/diem-den.ts) quyết: đơn mới ⇒ lựa chọn nhớ trên máy khi có từ hai điểm đến đang bật; sửa nháp ⇒ điểm đến của đơn.
// Ô ẩn ⇒ thân lưu KHÔNG mang khoá (máy chủ: lập ⇒ mặc định, sửa ⇒ giữ) và danh mục gọi đúng như trước khi có điểm đến (`thamSoDiemDen` rỗng với mặc định).
let dd: ReturnType<typeof oDiemDenForm> = { hien: false, chon: [], giaTri: "", macDinh: "" };
const urlDanhMuc = (): string => `/api/catalog/for-order${thamSoDiemDen(dd.giaTri, dd.macDinh)}`;
/** Xếp địa điểm cùng điểm đến của đơn lên trước (gợi ý nơi đón, nơi trả và «Chọn nhanh»); không ẩn địa điểm khác. */
function xepDiemTheoDiemDen(): void {
  diem = uuTienDiemDen(diemTho.diem, dd.giaTri);
  diemNhanh = diemChonNhanh(diemTho.ds, dd.giaTri);
}
const baoDiemDen = h("p", { class: "field-error", id: "o-diem-den-bao", role: "status", hidden: true });
/** Dựng ô ở đầu form, ngay sau thanh bước (chỗ giữ `#buoc-slot` đã bị thanh bước thay lúc nạp trang). Một lần; ô ẩn ⇒ không dựng gì, DOM như trước. Đổi khi còn dịch vụ danh mục ⇒ câu báo, ô quay về giá trị cũ; trống ⇒ nạp lại danh mục. */
function veODiemDen(): void {
  document.getElementById("o-diem-den-khoi")?.remove();
  if (!dd.hien) return;
  const sel = chonDiemDen({ id: "o-diem-den", ds: dd.chon, giaTri: dd.giaTri, onDoi: (moi, o) => {
    const kq = doiDiemDenForm({ hienTai: dd.giaTri, moi, soDichVu: entries.filter((e) => e.draft.kind === "catalog").length });
    o.value = kq.giaTri;
    luuDiemDen(kq.giaTri);
    baoDiemDen.textContent = kq.bao ?? "";
    baoDiemDen.hidden = !kq.bao;
    if (kq.napLai) void doiDiemDen(kq.giaTri);
  } });
  sel.setAttribute("aria-describedby", baoDiemDen.id);
  thanhBuoc.root.after(h("div", { id: "o-diem-den-khoi", class: "khoi o-diem-den-form" }, h("label", { class: "o-diem-den" }, "Điểm đến", sel), baoDiemDen));
}
/** Đổi điểm đến của form (đơn chưa có dịch vụ danh mục, hoặc khôi phục bản chụp): nạp lại danh mục theo điểm đến mới, xếp lại địa điểm. */
async function doiDiemDen(ma: string): Promise<void> {
  dd = { ...dd, giaTri: ma };
  const o = document.getElementById("o-diem-den") as HTMLSelectElement | null;
  if (o) o.value = ma;
  xepDiemTheoDiemDen();
  try {
    setCatalog(await api<Api.CatalogPublicResponse>(urlDanhMuc()));
    picker.setNotice(null);
  } catch {
    picker.setNotice("Không tải được danh mục dịch vụ — tải lại trang để thử lại.");
  }
  await napKhungGio(); // ADR-0254 Đ1.4: khung giờ đón theo điểm đến mới của form
  await napPhiAp(); // ADR-0254 Đ2.6: phí đưa đón có đang áp cho điểm đến mới không
}
/** ADR-0254 Đ2.6: công tắc «phí đang áp» theo điểm đến của form (cùng điều kiện gọi với lần nạp đầu `layPhiAp`). Lỗi ⇒ coi như chưa áp (máy chủ vẫn quyết lúc lưu / xác nhận). */
async function napPhiAp(): Promise<void> {
  if (!can(staff, "order.create")) return;
  phiDangAp = await api<Api.PhiDonApResponse>(`/api/orders/phi-don-ap${thamSoDiemDen(dd.giaTri, dd.macDinh)}`).then((r) => r.dangAp, () => false);
}
/**
 * ADR-0254 Đ1.4: bộ khung giờ đón + câu lưu ý của điểm đến đang chọn trên form (`thamSoDiemDen`: điểm đến mặc định ⇒ không tham số, máy chủ hiểu là mặc định).
 * Cùng điều kiện gọi với lần nạp đầu (`layKhung`). Lỗi ⇒ giữ bộ đang có. Lượt đã dựng đọc bộ mới ở lần vẽ lại kế tiếp (lưu đơn không kiểm khung — máy chủ chỉ kiểm ở «Còn vé»).
 */
async function napKhungGio(): Promise<void> {
  if (!can(staff, "order.create") || formGon) return;
  try {
    const r = await api<Api.KhungGioDonResponse>(`/api/cai-dat/khung-gio-don${thamSoDiemDen(dd.giaTri, dd.macDinh)}`);
    khungGio = { khung: r.khung, luuY: r.luuY };
  } catch { /* giữ bộ đang có */ }
}
/**
 * ADR-0118 Đ5 / Ruling R-H: mã dịch vụ → «nhóm của nó có cho đưa đón không» (từ `GET /api/catalog/for-order` — CHỈ dịch vụ đang hiện). Chỉ để ẨN khối Đưa đón và bỏ chặng; cổng thật là máy chủ (409 `transfer_disabled`).
 * Mã vắng (dịch vụ nhập tay, đã rời danh mục, đã bị Quản trị ẩn) → coi là cho đưa đón: nháp cũ của dịch vụ đã ẩn mà thuộc nhóm tắt thì khối vẫn hiện,
 * máy chủ chặn và người dùng tự bỏ lượt theo câu báo.
 */
const choDuaDon = new Map<string, boolean>();
const coDuaDon = (d: ServiceDraft): boolean => (d.kind === "catalog" ? choDuaDon.get(d.code) !== false : true);
/**
 * Dịch vụ thuộc nhóm TẮT đưa đón (ADR-0118 Đ5): bỏ mọi chặng của bản nháp và ghi «Không đón» (Ruling R-M — khối Đưa đón bị ẩn nên không có nút để chọn). Nhóm bật →
 * trả nguyên bản nháp. `soBo` = số chặng vừa bỏ (để báo người lập).
 */
function theoNhomDuaDon(d: ServiceDraft): { draft: ServiceDraft; soBo: number } {
  const choPhep = coDuaDon(d);
  if (choPhep) return { draft: d, soBo: 0 };
  const bo = boChangKhiTatDuaDon(d.legs, false);
  return { draft: { ...d, legs: bo.legs, taoSan: bo.soBo > 0 ? null : d.taoSan, pickupChoice: chonDonTheoNhom(false, d.pickupChoice) }, soBo: bo.soBo };
}
/** Mẫu chặng hiện hành theo mã dịch vụ (GET /api/van-chuyen/mau-chang — chỉ người lập đơn). Lỗi → không tạo sẵn chặng. */
let mauChang = new Map<string, MauChang>();
/** Văn phòng (ô `order.trip.edit`) sửa / gửi "Số người chiều về"; Đối tác, Thực tập chỉ xem (gửi khoá này sẽ bị 403). Đặt trước khi dựng thẻ. */
let suaSoVe = false;
/** ADR-0134 Đ5: bộ khung giờ đón + câu lưu ý (GET /api/cai-dat/khung-gio-don — người lập đơn). Lỗi → bộ mặc định (cùng bộ gieo ở migration). */
let khungGio: { khung: readonly KhungGio[]; luuY: string } = { khung: KHUNG_MAC_DINH, luuY: CAU_LUU_Y_MAC_DINH };
const newKey = () => `k${++seq}`;
const mauCua = (d: ServiceDraft): MauChang | null => (d.kind === "catalog" ? (mauChang.get(d.code) ?? null) : null);
const hkCard = byId("hk-card");
const dateMovedEl = byId("orderDate-moved");
/** Khối hành khách; null = không dựng (không có ô order.passenger.write, hoặc sửa nháp mà không tải được danh sách — khi đó KHÔNG gửi khoá `passengers`). */
let hk: KhoiHanhKhach | null = null;
const wideQuery = window.matchMedia("(min-width: 960px)");
/** Khối Hành khách nay nằm trong CỘT CHÍNH (đặc tả 2026-11-20): bảng năm cột chỉ đủ chỗ khi cột chính rộng — dưới mốc này dùng dạng thẻ như điện thoại (người kiểm độc lập 20/11: ở 960–1040 cột Họ tên còn 40–120 px). */
const bangKhachQuery = window.matchMedia("(min-width: 1440px)");
bangKhachQuery.addEventListener("change", () => hk?.refresh(true));

const drafts = () => entries.map((e) => e.draft);
/** ADR-0230 Đ1 mục 5: mã các dòng dịch vụ đang soạn (null = dòng nhập tay) — gửi kèm khi hỏi Trả sau; đổi tập mã thì hỏi lại (máy chủ quyết, form không chép luật). */
const maDichVuForm = (): (string | null)[] => drafts().map((d) => (d.kind === "catalog" ? d.code : null));
let traSauSanSang = false; // bật sau lần hỏi Trả sau đầu tiên (khối Trả sau dựng ở cuối tệp)
let maDichVuDaHoi = "";
const nameOf = (d: ServiceDraft, i: number) => d.name.trim() || `Dịch vụ ${i + 1}`;

// ---- một ngày cho cả đơn (ADR-0021) ----
// Ô "Chọn ngày" là ô ngày khởi hành DUY NHẤT của form; thẻ dịch vụ không còn ô ngày riêng. Dữ liệu vẫn lưu theo từng dịch vụ
// (không đổi API/bảng) nhưng mọi dịch vụ luôn mang cùng ngày này.
let orderDate = "";
const withOrderDate = <D extends ServiceDraft>(d: D): D => ({ ...d, trip: { ...d.trip, departDate: orderDate } });
orderDateEl.addEventListener("input", () => {
  const cu = orderDate;
  orderDate = orderDateEl.value;
  let soDoi = 0;
  for (const en of entries) {
    const r = doiNgayDi(en.draft.legs, cu, orderDate); // dời ngày đón mọi chặng cùng số ngày (Ruling R4e)
    soDoi += r.soDoi;
    const d = { ...withOrderDate(en.draft), legs: r.legs };
    en.draft = d.kind === "catalog" ? doiNgayThe(d, orderDate, liveNgay(d.code, orderDate)) : d; // ADR-0229 Đ6, Đ7: giá theo ngày đi mới (giữ đơn giá đã thương lượng)
    en.card.update(en.draft);
  }
  dateMovedEl.textContent = soDoi > 0 ? cauDoiNgay(soDoi) : "";
  dateMovedEl.hidden = soDoi === 0;
  if (danhMucGoc.some((c) => c.giaTheoNgay || c.ngungBanNgay)) veLaiOChon(); // không dịch vụ nào có mùa vụ hay ngừng bán theo ngày: ô chọn không đổi, khỏi vẽ lại
  recompute();
});

// ---- ô chọn danh mục và danh sách thẻ ----
const picker = createCatalogPicker({
  onPick: (item) => {
    // M6: dịch vụ có mẫu Một / Hai chiều → tạo sẵn chặng (sửa / bỏ được). Nhóm TẮT đưa đón (ADR-0118 Đ5) → không tạo chặng, dù có mẫu.
    const tatDuaDon = choDuaDon.get(item.code) === false;
    const tao = tatDuaDon ? { legs: [] as ChangNhap[], taoSan: null } : changTaoSan(mauChang.get(item.code) ?? null, orderDate, newKey);
    // Thiết kế lại 18/10 (mục 3C): thẻ vừa thêm MỞ (người lập phải điền), thẻ đang mở khác tự gập — trừ thẻ có lỗi chặn Lưu (`mustStayOpen`). Thẻ nằm dưới khung danh sách nên gập không xê dịch khung.
    // ADR-0134 Đ7: mẫu một chiều / khứ hồi (đã tạo sẵn chặng) → gợi ý "Đón" (đổi được); không mẫu → CHƯA chọn (không mặc định "Không đón").
    chiMoMot(mount({ ...withOrderDate(newCatalogDraft(apGiaTheoNgay(item, orderDate || null), newKey())), legs: tao.legs, taoSan: tao.taoSan, pickupChoice: chonDonTheoNhom(!tatDuaDon, chonDonGoiY(tao.legs.length)) }, true)); // Ruling R-M: nhóm tắt → «Không đón»
    // Thiết kế lại 18/10 (đặc tả mục 3A): KHÔNG cuộn trang tới thẻ mới và KHÔNG thông báo nổi — khung danh sách đứng yên để thêm nhiều dịch vụ liền tay;
    // dòng vừa chạm hiện "✓ đã thêm" và vùng aria-live của ô chọn đọc "Đã thêm <tên>" (web/catalog-picker.ts). Thẻ mới nằm ngay dưới khung.
  },
});
byId("catalog-slot").append(picker.root);

// Tài khoản có quyền Đối tác (ADR-0027) hoặc Thực tập (ADR-0100) — `chiGiaDanhMuc`, MỘT định nghĩa với máy chủ: đơn giá = giá danh mục; giảm giá: Đối tác tạm chưa được (chủ dự án 26/9), Thực tập không được theo ADR-0100. Máy chủ là nơi chặn; form chỉ khoá ô cho khỏi gõ rồi bị từ chối.
let retailOnly = false;
// Đặt vé của đối tác, lượt 1 (đặc tả §4.1, §4.2): form GỌN cho tài khoản có quyền Đối tác (kể cả lai) — `formGonDoiTac`, luật thuần ở src/shared/form-dat-ve.ts. Gán sau `initShell()`, TRƯỚC khi dựng thẻ
// dịch vụ (khuôn `retailOnly`): thẻ ẩn "Thông tin chuyến" và dựng dòng Ghi chú; ô giảm giá bỏ nhãn nổi, chữ gợi ý «Giảm giá cho khách». Chỉ ẩn / hiện + đổi chữ — luật khoá ô và trần giảm giá không đổi.
let formGon = false;
/** H1 (đặc tả 2026-11-20-sua-giao-dien-bon-y-cua-chu.md): khối gập chứa ba câu giải thích về giảm giá và đặt cọc của form Đối tác; null = form văn phòng (câu hiện thẳng như trước). */
let gapGiaiThich: ReturnType<typeof taoKhoiGap> | null = null;
/**
 * ADR-0218 (Task 9): phí đưa đón có đang áp hôm nay (máy chủ trả — `GET /api/orders/phi-don-ap`). Chưa áp ⇒ không khối phí, không gửi khoá `doiPhi` (máy chủ giữ số đổi đang lưu).
 * `phiDoi`: giá trị ô «Đổi phí» của lượt người lập ĐÃ đụng tới (theo khoá lượt); `phiDaLuu`: dòng phí đã lưu của nháp theo id lượt (số máy tính + số đổi đã lưu); `phiThieu`: lượt máy chưa tính được.
 * Lượt chưa đụng tới ⇒ số đổi đã lưu (nếu có).
 */
let phiDangAp = false;
const phiDoi = new Map<string, DoiPhiO>();
let phiDaLuu = new Map<string, Api.PhiDuaDonDto>();
let phiThieu = new Map<string, Api.PhiDuaDonCuaDonDto["thieu"][number]>();
const oPhiCua = (l: ChangNhap): DoiPhiO => phiDoi.get(l.key) ?? (l.id ? oTuDong(phiDaLuu.get(l.id)) : O_DOI_PHI_TRONG);
/** Chữ số máy tính của lượt đã lưu: dòng phí đã lưu, hoặc lý do máy chưa tính được; lượt chưa lưu ⇒ null (khối nói «sẽ tính khi lưu»). */
function chuMayCua(l: ChangNhap): string | null {
  if (!l.id) return null;
  const d = phiDaLuu.get(l.id);
  if (d) return chuSoMay(d);
  const t = phiThieu.get(l.id);
  return t ? cauThieuPhiDon({ direction: t.direction, tenDichVu: t.serviceName, lyDo: t.lyDo }) : null;
}
/** Có khối đổi phí (và gửi `doiPhi`) không: phí đang áp và tài khoản không giữ quyền Đối tác (máy chủ trả 400 nếu Đối tác gửi — kể cả tài khoản lai). */
const coOChonPhi = (): boolean => phiDangAp && !formGon;
/**
 * ADR-0154 Đ2.2: công tắc «Ẩn thông tin khách khi đối tác đặt vé» đang ÁP cho tài khoản này (`apChoToi` của GET /api/cai-dat/an-thong-tin-khach — máy chủ quyết, giao diện không suy từ mã quyền).
 * Áp thì khối Khách hàng (trừ Ngày khởi hành) ẩn, và thân gửi lên không có các khoá khách (máy chủ điền lại). Chỉ ẩn / hiện: máy chủ viết lại thân theo công tắc HIỆN HÀNH.
 * ADR-0228 Đ1: từ nay công tắc này chỉ nói về tên, SĐT; khối Hành khách theo công tắc riêng `anDs`.
 */
let anKhach = false;
/** ADR-0228 Đ1: công tắc «Đối tác không nhập danh sách hành khách» đang áp cho tài khoản này (`apChoToi` của GET /api/cai-dat/hanh-khach-doi-tac). Áp thì không dựng khối Hành khách, không gửi `passengers`. */
let anDs = false;
/**
 * ADR-0221 Đ2: công tắc «Đối tác không nhập nơi đón» đang áp cho CHÍNH người lập (`apChoToi` của GET /api/cai-dat/noi-don-doi-tac — máy chủ chỉ trả true cho tài khoản giữ quyền Đối tác lúc công tắc bật).
 * Đọc một lần lúc mở form; máy chủ từ chối 400 thì đọc lại (`hienLaiNoiDonNeuCan`). false = form không đổi một ký tự.
 */
let khongNhapNoiDon = false;
/**
 * ADR-0258 Đ4: công tắc «Đối tác không nhập nơi đón» đang áp ⇒ KHÔNG lượt nào bắt nơi đón (chiều đi lẫn chiều về, mọi dịch vụ — máy chủ ghi chữ tạm). Không ghép luật an toàn: `duaDonAnHetLuot`
 * nay chỉ quyết khối Đưa đón ẩn hết hay hiện các lượt gọn (ghép ở `web/khoi-dua-don.ts`). Cùng phép với thẻ dịch vụ.
 */
const khongCanNoiDon = (): boolean => khongNhapNoiDon;
/**
 * ADR-0194 đợt 1: chính sách hiện / ẩn / bắt buộc của Toàn quyền cho màn Tạo đơn (Email, Ghi chú khách, Hành khách, Ghi chú thanh toán). Tải TRƯỚC khi dựng khối; lỗi tải = mặc định đầy đủ.
 * Chỉ ẩn / hiện / đánh dấu — MÁY CHỦ quyết lại (bỏ khoá trường ẩn, giữ giá trị đang lưu, 400 khi thiếu trường bắt buộc). Công tắc ADR-0154 đang áp thì nó quyết các trường khách (không chen vào).
 */
let chinhSach: ChinhSachUi = CHINH_SACH_DAY_DU;
const anTruong = (t: string): boolean => !anKhach && chinhSach.an("tao-don", t);
const batBuocTruong = (t: string): boolean => !anKhach && !chinhSach.an("tao-don", t) && chinhSach.batBuoc("tao-don", t);
/** ADR-0195: chính sách cho ô cấp dịch vụ; công tắc ẩn thông tin khách (ADR-0154) đang áp ⇒ máy chủ bỏ chính sách ⇒ giao diện cũng hiện đủ (đọc `anKhach` MỖI lần hỏi). */
const chinhSachDichVu: ChinhSachUi = {
  an: (m, t, dk) => !anKhach && chinhSach.an(m, t, dk),
  batBuoc: (m, t, dk) => !anKhach && chinhSach.batBuoc(m, t, dk),
};
/** Tên hiện trong câu báo thiếu (chữ đang hiện ở màn thật). */
const NHAN_O_DICH_VU: Readonly<Record<string, string>> = { flightCode: "Số hiệu chuyến bay", note: "Ghi chú của dịch vụ" };
// ADR-0061: người dùng được nhập tay (công tắc BẬT, có ô order.service.manual, không mang quyền Đối tác) — MÁY CHỦ quyết (`duocDung` của
// GET /api/cai-dat/nhap-tay), giao diện không tự tính luật. Đọc TRƯỚC khi dựng thẻ đã lưu (loadOrder); lỗi / 403 → false (ẩn nút, thẻ chỉ xem).
let duocNhapTay = false;

/**
 * `moThe` (thiết kế lại 18/10, mục 3C): thẻ MỞ lúc dựng — thẻ vừa thêm; thẻ của nháp nạp lại khi `theMoKhiNap` (có lỗi, hoặc giá trị mà dòng gập không cho thấy); thẻ `?focus=`.
 * `open` = mở sẵn khối "Thông tin chuyến" (vắng → tự mở khi đã có giá trị).
 */
function mount(d: ServiceDraft, moThe: boolean, open?: boolean): Entry {
  const entry = { draft: d, mocEl: h("div", { class: "dg-form-slot" }), canhBao: new Map(), mocKy: "" } as unknown as Entry;
  entry.card = createServiceCard({
    draft: d,
    today,
    openTrip: open ?? coGiaTriChuyen(d.trip), // bản 1.39: thu gọn mặc định; bốn bước (14/10): TỰ MỞ khi đã có giá trị (nháp đã lưu, bản sửa) — không giấu giá trị đang có; `?focus=` của cảnh báo thiếu chuyến vẫn mở đúng thẻ
    canAddLine: () => totalLines(drafts()) < MAX_LINES_PER_ORDER,
    retailOnly,
    formGonDoiTac: formGon,
    khongNhapNoiDon: () => khongNhapNoiDon, // ADR-0221 Đ2: thẻ tự ghép với luật an toàn của chính dịch vụ
    chinhSachDichVu: chinhSachDichVu, // ADR-0195: ô cấp dịch vụ theo chính sách + điều kiện «không đón / có đón» của chính dịch vụ
    duocNhapTay,
    duaDon: { ngayDi: () => orderDate, mau: () => mauCua(entry.draft), diem: () => diem, diemNhanh: () => diemNhanh, suaSoVe, newKey, khungGio: () => khungGio, coDuaDon: () => coDuaDon(entry.draft),
      phiDon: () => (!phiDangAp ? null : formGon ? { kieu: "doi-tac" as const, may: chuMayCua } : { kieu: "doi-phi" as const, lay: oPhiCua, dat: (l: ChangNhap, v: DoiPhiO) => void phiDoi.set(l.key, v), may: chuMayCua }) },
    moThe,
    onMo: () => chiMoMot(entry, true),
    cuoiThe: entry.mocEl, // dải đặt gấp nằm TRONG phần gập của thẻ (gập thì thành chip "Cần đặt gấp" trên dòng gập)
    onChange: (next) => {
      entry.draft = next;
      recompute();
    },
    onRemove: () => {
      // Nợ T5 (Việc 9): bấm thùng rác bằng bàn phím / chuột (tiêu điểm đang ở trong thẻ) → tiêu điểm sang đầu thẻ kế (hoặc thẻ trước), hết thẻ thì sang câu "Chưa có dịch vụ";
      // không để rơi về <body>. Chạm cảm ứng không đặt tiêu điểm vào nút nên không đổi gì (không bật bàn phím ảo).
      const coTieuDiem = entry.card.root.contains(document.activeElement);
      const i = entries.indexOf(entry);
      const ke = entries[i + 1] ?? entries[i - 1];
      unmount(entry);
      if (!coTieuDiem) return;
      const dich = ke?.card.root.querySelector<HTMLElement>(".svc-mo") ?? emptyEl;
      if (dich === emptyEl) emptyEl.tabIndex = -1;
      dich.focus();
    },
    onRepick: () => {
      unmount(entry);
      picker.focus();
    },
  });
  entries.push(entry);
  servicesEl.append(entry.card.root);
  recompute();
  return entry;
}

/**
 * Nhãn đặt gấp (dấu còn giữ khi lưu lại) hoặc dải cảnh báo dưới mốc của TỪNG chặng của một thẻ (bản vẽ 07 ghép M1 hàng 1f); không có gì → trống.
 * Giờ đón nay ở chặng (ADR-0047 Phần B) — mỗi chặng có giờ xét mốc riêng; "Ghi đặt gấp" = lưu nháp rồi đặt gấp ĐÚNG chặng đó.
 */
function capNhatMoc(entry: Entry): void {
  const d = entry.draft;
  const khoi: { ky: string; el: () => HTMLElement }[] = [];
  const conKhoa = new Set<string>();
  let daDuyet = 0;
  const legsGui = formGon ? legsGuiFormGon(d.legs, orderDate) : d.legs; // form gọn: hạn chốt xét theo giờ SẼ GỬI (lượt đầu không giờ), không theo giờ cũ trong nháp mà ô không còn hiện
  d.legs.forEach((l, i) => {
    const dau = () => h("div", { class: "dg-chang-dau" }, h("span", { class: "chip chip-unit" }, CHIEU_LABEL[l.direction]), h("span", { class: "dd-chang-so" }, `Lượt ${i + 1}`));
    if (giuDatGapNhap(l) && l.goc?.datGap) {
      const dg = l.goc.datGap;
      daDuyet++;
      khoi.push({ ky: `${l.key}:giu:${i}`, el: () => h("div", { class: "dg-leg", "data-leg-key": l.key }, dau(), khoiNhanDatGap(dg)) });
      return;
    }
    const cau = canhBaoChangForm({ ngayDon: l.pickupDate || orderDate, gioDon: legsGui[i]!.pickupTime, datGap: false }, mocPhut, Date.now());
    if (!cau) return;
    conKhoa.add(l.key);
    let w = entry.canhBao.get(l.key);
    if (w) w.datCau(cau);
    else {
      w = khoiCanhBaoMoc({ cau, duocDatGap, onDuyet: (than) => luu({ entry, legKey: l.key, than }), nutDuyetPhu: true }); // thang nút ba cấp: nút chính duy nhất của form là Lưu
      entry.canhBao.set(l.key, w);
    }
    const widget = w;
    khoi.push({ ky: `${l.key}:moc:${i}`, el: () => h("div", { class: "dg-leg", "data-leg-key": l.key }, dau(), widget.root) });
  });
  for (const k of [...entry.canhBao.keys()]) if (!conKhoa.has(k)) entry.canhBao.delete(k);
  entry.card.datChipNgoai(chipDatGap({ conCho: conKhoa.size, daDuyet })); // thẻ gập: dải cảnh báo và nhãn đã duyệt bị ẩn cùng thân thẻ → chip «Cần đặt gấp» / «Đã duyệt đặt gấp» trên dòng gập
  const ky = khoi.map((x) => x.ky).join("|");
  if (ky === entry.mocKy) return;
  entry.mocKy = ky;
  replaceChildren(entry.mocEl, ...khoi.map((x) => x.el()));
}

function unmount(entry: Entry): void {
  entries.splice(entries.indexOf(entry), 1);
  entry.card.root.remove();
  recompute();
}

/**
 * Chỉ một thẻ mở (thiết kế lại 18/10, mục 3C): gập mọi thẻ khác `giu` — thẻ có lỗi chặn Lưu đang hiện tự từ chối gập (`setOpen(false)` bỏ qua khi `mustStayOpen`).
 * `giuViTri` (người dùng vừa chạm mở `giu`): thẻ phía trên gập lại làm `giu` trôi lên — cuộn bù để đầu thẻ vừa chạm đứng yên dưới ngón tay (Safari iPhone không tự neo cuộn).
 */
function chiMoMot(giu: Entry, giuViTri = false): void {
  const truoc = giuViTri ? giu.card.root.getBoundingClientRect().top : 0;
  for (const e of entries) if (e !== giu) e.card.setOpen(false);
  if (!giuViTri) return;
  const lech = giu.card.root.getBoundingClientRect().top - truoc;
  if (lech !== 0) window.scrollBy(0, lech);
}

addManualBtn.addEventListener("click", () => {
  const entry = mount(withOrderDate(newManualDraft(newKey())), true);
  chiMoMot(entry);
  entry.card.root.scrollIntoView({ block: "nearest" });
});

// ---- người phụ trách chọn ngay lúc lập đơn (Task 1.8 phần b ADR-0030; bản thiết kế "Nguoi phu trach - Form lap don", phương án 1b) ----
// Khối nằm CUỐI form, ngay trước vùng nút Lưu (cột phải ≥ 960px, sau "Tóm tắt" ở khổ một cột). Chỉ dựng khi LẬP đơn mới và người lập có `dispatch.assign`
// trên đơn của mình (`mayPickHandlerOnCreate` — đúng câu máy chủ hỏi); sửa đơn thì đổi người ở trang đơn (`web/handler-sheet.ts`). Chọn chỉ lưu vào biến
// dưới đây; máy chủ nhận khi bấm Lưu (`handlerStaffId` trong thân POST — `collect`). Mọi nút trong khối là `type="button"` (khối nằm trong <form>).
const ownerEl = byId("owner-card");
let canPickHandler = false;
let handlerPick: AssigneeDto | null = null;
/** Banner lưu đang hiện là lỗi `invalid_assignee`: đổi/bỏ lựa chọn thì gỡ banner đó (lời báo về người cũ không còn đúng). */
let assigneeErrorShown = false;

function setHandlerPick(picked: AssigneeDto | null): void {
  handlerPick = picked;
  capNhatBuoc();
  if (assigneeErrorShown) {
    assigneeErrorShown = false;
    renderBanner(saveErrorEl, null);
  }
  renderOwner(true); // nút mở bảng bị dựng lại → đặt focus vào nút mới ("Đổi" / "Chọn người phụ trách"), không để focus rơi ra `body`
}

/** Đầu khối «Hướng dẫn viên» / «Người phụ trách» (khung gốc): tên khối + huy hiệu «Chờ … nhận» khi chưa chọn ai (huy hiệu luôn có hình). */
/** Tiêu đề viết thẳng ở chỗ gọi (`h("h2", …, "Tên")`) để máy sinh sơ đồ trang của trợ lý đọc được tên khối (scripts/sinh-so-do-trang.mjs). */
const dauKhoiPhuTrach = (tieuDe: HTMLElement, cho: string | null): HTMLElement =>
  h("header", { class: "khoi-dau" }, tieuDe, cho === null ? null : h("span", { class: "huy-hieu", "data-tong": "cat" }, icon("clock", 14), cho));

function renderOwner(focus = false): void {
  const p = handlerPick;
  const head = dauKhoiPhuTrach(h("h2", { id: "owner-title" }, "Hướng dẫn viên"), p === null ? "Chờ nhận" : null);
  let opener: HTMLButtonElement;
  if (p === null) {
    opener = h("button", { type: "button", class: "owner-pick", "data-action": "pick-handler" }, h("span", null, "Chọn Hướng dẫn viên"), icon("next", 18));
    replaceChildren(ownerEl, head, h("div", { class: "owner-body" }, h("p", { class: "khoi-mo-ta" }, "Chưa chọn ai — Hướng dẫn viên nào cũng bấm Nhận làm HDV được."), opener));
  } else {
    opener = h(
      "button",
      { type: "button", class: "owner-current", "data-action": "pick-handler", "aria-label": `Đổi Hướng dẫn viên, đang chọn ${p.name}` },
      h("span", { class: "owner-current-text" }, h("span", { class: "owner-name" }, `HDV: ${p.name}`), h("span", { class: "owner-role" }, p.roleLabel)),
      h("span", { class: "owner-change" }, "Đổi"),
    );
    const clear = h("button", { type: "button", class: "owner-clear", "data-action": "clear-handler" }, "Bỏ chọn — để Chờ nhận");
    clear.addEventListener("click", () => setHandlerPick(null));
    replaceChildren(ownerEl, head, h("div", { class: "owner-body" }, opener, clear));
  }
  opener.addEventListener("click", () => openAssigneePicker({ current: handlerPick, onPick: setHandlerPick }, opener));
  if (focus) opener.focus();
}

// ---- người phụ trách (Bán hàng) mời ngay lúc lập / sửa nháp (ADR-0142 L1; chủ 5/11) ----
// Khác khối «Hướng dẫn viên» ở trên: ai giữ ô `dispatch.sales.invitees` (kể cả Đối tác, Thực tập) đều mời được; danh sách chỉ có TÊN (`GET /api/dispatch/ban-hang-moi`);
// không có nút Lưu riêng — lựa chọn nằm trong state của form, máy chủ nhận khi bấm Lưu cả đơn (`banHangMoiStaffId`). Lúc SỬA nháp, vắng khoá = giữ lời mời đang lưu, `null` = bỏ.
const banHangEl = byId("ban-hang-card");
let banHangPick: AssigneeDto | null = null;
let banHangDaDoi = false;
function setBanHangPick(picked: AssigneeDto | null): void {
  banHangPick = picked;
  banHangDaDoi = true;
  renderBanHang(true);
}
function renderBanHang(focus = false): void {
  const p = banHangPick;
  const head = dauKhoiPhuTrach(h("h2", { id: "ban-hang-title" }, "Người phụ trách"), p === null ? "Chờ Bán hàng nhận" : null);
  let opener: HTMLButtonElement;
  if (p === null) {
    opener = h("button", { type: "button", class: "owner-pick", "data-action": "pick-ban-hang" }, h("span", null, "Chọn người phụ trách"), icon("next", 18));
    replaceChildren(banHangEl, head, h("div", { class: "owner-body" }, h("p", { class: "khoi-mo-ta" }, "Chưa mời ai — Bán hàng nào cũng bấm Nhận phụ trách được."), opener));
  } else {
    opener = h(
      "button",
      { type: "button", class: "owner-current", "data-action": "pick-ban-hang", "aria-label": `Đổi người phụ trách, đang chọn ${p.name}` },
      h("span", { class: "owner-current-text" }, h("span", { class: "owner-name" }, p.name), h("span", { class: "owner-role" }, "Bán hàng")),
      h("span", { class: "owner-change" }, "Đổi"),
    );
    const clear = h("button", { type: "button", class: "owner-clear", "data-action": "clear-ban-hang" }, "Bỏ chọn — để Chờ Bán hàng nhận");
    clear.addEventListener("click", () => setBanHangPick(null));
    replaceChildren(banHangEl, head, h("div", { class: "owner-body" }, opener, clear));
  }
  opener.addEventListener("click", () => openAssigneePicker({ kieu: "ban-hang", current: banHangPick, onPick: setBanHangPick }, opener));
  if (focus) opener.focus();
}

// ---- thanh tiến độ: bước nào đã đủ thông tin (luật ở src/shared/buoc-tao-don.ts) ----
function capNhatBuoc(): void {
  const ds = drafts();
  thanhBuoc.datXong(
    buocXong({
      coNgayDi: orderDate !== "", ten: field("customerName").value, sdt: field("customerPhone").value,
      // Nút chính là «Gửi đơn» (Đối tác lập mới) thì thiếu Đón / Không đón cũng chặn — dấu «đủ» của bước Dịch vụ phải nói đúng điều nút sẽ làm (đặc tả 2026-11-20).
      soDichVu: ds.length,
      coLoiDichVu: ds.some((d) => draftIssues(d, { khongCanNoiDon: khongCanNoiDon() }).length > 0)
        || (!editId && guiDonKhiLuu && dichVuThieuChonDon(entries.map((e) => ({ choPhep: coDuaDon(e.draft), pickupChoice: e.draft.pickupChoice, soChang: e.draft.legs.length }))).length > 0),
      coLoiTien: loiTienForm().cau.length > 0, daChonNguoi: handlerPick !== null, anKhach,
      duTenKhach: hk !== null && soKhachForm() > 0 && hk.rows().filter((r) => dongDu(r, today)).length >= soKhachForm(),
    }),
  );
  thanhBuoc.an("hanh-khach", hk === null || hkCard.hidden === true); // khối bị ẩn giữa phiên (công tắc «Ẩn thông tin khách») thì bước cũng ẩn
}
for (const id of ["customerName", "customerPhone"]) {
  field(id).addEventListener("input", () => {
    datLoiO(id, null); // đang sửa ô thì gỡ câu lỗi dưới ô
    capNhatBuoc();
  });
}
// Rời ô tên khách: khối Hành khách vẽ lại để nút «Thêm <tên khách đi tour>» theo đúng tên vừa gõ (không vẽ lại lúc đang gõ).
field("customerName").addEventListener("change", () => hk?.refresh(true));

// ---- thanh dính cuối trang: dòng tổng mở / đóng bảng chi tiết tiền (Việc 8, thiết kế lại 18/10; dưới 960px thay khối Tóm tắt) ----
const nutChiTiet = byId<HTMLButtonElement>("sum-mo"); // type="button": nằm trong <form>, không được gửi đơn
const bangChiTiet = byId("sum-chi-tiet");
function datMoChiTiet(mo: boolean): void {
  bangChiTiet.hidden = !mo;
  nutChiTiet.setAttribute("aria-expanded", String(mo));
  byId("sum-mo-chu").textContent = mo ? "Thu gọn" : "Chi tiết";
  byId("sum-mo-dau").textContent = mo ? "▾" : "▴";
}
nutChiTiet.addEventListener("click", () => datMoChiTiet(nutChiTiet.getAttribute("aria-expanded") !== "true"));
for (const el of [nutChiTiet, bangChiTiet]) {
  el.addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || bangChiTiet.hidden) return;
    datMoChiTiet(false);
    nutChiTiet.focus();
  });
}
/** Lưu bị từ chối dưới 960px: gập bảng chi tiết tiền TRƯỚC khi cuộn tới ô lỗi — bảng mở cộng khung lỗi làm thanh dính cao gần 500px, che ô lỗi ở màn nhỏ 375×667 (vòng sửa 1, I-2). */
function gapChiTietKhiLoi(): void {
  if (!wide() && !bangChiTiet.hidden) datMoChiTiet(false);
}

/**
 * Hàng «Phí đưa đón: Tính khi lưu» (`[data-phi-don]` của Tóm tắt và bảng chi tiết tiền) hiện khi đơn có lượt đưa đón. R6 (điều phối 8/12): khối «Bạn trả Công ty (dự kiến)» vẽ
 * gần nhất đang có dòng «Phí đưa đón» thì ẩn hàng này — một khoản, một dòng. R17 (điều phối 8/12): cùng lúc đó ẩn luôn câu «Phí đưa đón: …» ở khung đưa đón của từng lượt
 * (`p.dd-phi-nhac` của web/khoi-dua-don.ts, trừ câu gợi ý `.hint` «… chỉ văn phòng đổi được.»); khối không có dòng phí thì để câu đó như cũ. Gọi từ `recompute()` (và một
 * microtask sau đó — khung đưa đón báo đổi TRƯỚC khi tự dựng lại, câu mới dựng phải theo trạng thái khối gần nhất) và sau mỗi lần khối vẽ.
 */
function datHangPhiCu(): void {
  const coDongPhi = khoiCoDongPhi(khoiTinhThuGanNhat);
  const an = !drafts().some((d) => d.legs.length > 0) || coDongPhi;
  for (const dong of document.querySelectorAll<HTMLElement>("[data-phi-don]")) dong.hidden = an;
  for (const cau of formEl.querySelectorAll<HTMLElement>("p.dd-phi-nhac:not(.hint)")) cau.hidden = coDongPhi;
}

// ---- tóm tắt tiền và trạng thái nút ----
function recompute(): void {
  const ds = drafts();
  const s = orderSummary(ds, num("discount"), 0);
  // MỘT lần tính (`orderSummary`), cùng chuỗi `vnd()` cho Tóm tắt (≥ 960px) và thanh dính cuối trang + bảng chi tiết (dưới 960px) — không tính tiền ở chỗ thứ hai; máy chủ tính lại khi lưu.
  const tamTinh = vnd(s.subtotal);
  const giamGia = vnd(s.discount);
  const tong = vnd(s.total);
  byId("sum-subtotal").textContent = tamTinh;
  byId("sum-discount").textContent = giamGia;
  byId("sum-total").textContent = tong;
  byId("mobile-total").textContent = tong;
  byId("ct-tam-tinh").textContent = tamTinh;
  byId("ct-giam-gia").textContent = giamGia;
  byId("ct-tong").textContent = tong;
  // Đặc tả 2026-11-20 (không trùng lặp): không giảm giá thì «Tạm tính» = «Tổng cộng» và «Giảm giá» = 0 ⇒ ẩn hai dòng đó ở cả Tóm tắt lẫn bảng chi tiết.
  for (const id of ["sum-subtotal", "sum-discount", "ct-tam-tinh", "ct-giam-gia"]) byId(id).parentElement!.hidden = s.discount === 0;
  // Phí đưa đón Đợt C: trình duyệt KHÔNG tính phí (Hiến chương 5.4) — có lượt đưa đón thì chỉ nói «Phí đưa đón: Tính khi lưu»; lưu xong trang đơn hiện số máy chủ tính (đơn nháp ghi «dự kiến»).
  datHangPhiCu();
  queueMicrotask(datHangPhiCu); // R17: khung đưa đón gọi onChange rồi mới dựng lại lượt (khoi-dua-don `commit`) — áp lại sau khi câu phí của lượt mới đã có
  if (coODatCoc) {
    // Hai dòng xem trước: không trừ gì vào sổ — máy chủ kiểm lại khi lưu, khoản thu chỉ sinh khi đơn được xác nhận.
    const coc = num("declaredDeposit");
    const conTra = vnd(conPhaiTra(s.total, coc));
    byId("sum-dat-coc").textContent = vnd(coc);
    byId("ct-dat-coc").textContent = vnd(coc);
    byId("sum-con-tra").textContent = conTra;
    byId("ct-con-tra").textContent = conTra;
    // Chưa khai đặt cọc thì «Khách còn phải trả» = «Tổng cộng» ⇒ ẩn hai dòng đặt cọc; có đặt cọc thì số nổi bật DUY NHẤT là «Khách còn phải trả».
    for (const dong of document.querySelectorAll<HTMLElement>("[data-dat-coc]")) dong.hidden = coc === 0;
    for (const id of ["sum-total", "ct-tong"]) byId(id).parentElement!.classList.toggle("strong", coc === 0);
  }
  // Bản 1.39: đếm dịch vụ ở tiêu đề khối, Tóm tắt và thanh dính đáy (một dòng "N dịch vụ · Tổng …"; ADR-0135: form không còn nhận tiền trả trước —
  // không tự trừ "còn lại" ở trình duyệt, ADR-0026 đ9).
  const n = entries.length;
  byId("services-title").textContent = n > 0 ? `Dịch vụ (${n})` : "Dịch vụ";
  byId("sum-count").textContent = `${n} dịch vụ`;
  byId("mobile-count").textContent = `${n} dịch vụ`;
  picker.setSelected(ds.flatMap((d) => (d.kind === "catalog" ? [d.code] : [])));
  if (traSauSanSang) {
    const khoa = JSON.stringify(maDichVuForm().map((m) => m ?? "").sort());
    if (khoa !== maDichVuDaHoi) void napTraSau(); // thêm / bớt / đổi dịch vụ ⇒ xét lại «Trả sau theo dịch vụ»
  }
  const warn = byId("sum-warning");
  warn.textContent = s.warning ?? "";
  warn.hidden = !s.warning;
  emptyEl.hidden = entries.length > 0;
  const full = !canAddService(ds);
  addManualBtn.disabled = full || formLocked;
  picker.setDisabled(formLocked ? "Đơn này đang khoá." : full ? `Đơn đã đủ ${MAX_SERVICES} dịch vụ.` : null);
  limitEl.hidden = !full;
  limitEl.textContent = full ? `Đơn đã đủ ${MAX_SERVICES} dịch vụ — không thêm được nữa.` : "";
  for (const e of entries) e.card.refreshLimits(); // trần 50 dòng tính trên CẢ ĐƠN: nút "+ Thêm dòng" của mọi thẻ nhập tay bật/khoá đúng ngay
  for (const e of entries) capNhatMoc(e);
  hk?.refresh(); // mẫu số "N/M khách đã có tên" theo số khách dịch vụ
  capNhatBuoc();
  const tooMany = ds.some((d) => draftIssues(d, { khongCanNoiDon: khongCanNoiDon() }).some((i) => i.code === "too_many_guests")); // vượt 50 khách khoá nút Lưu (đặc tả 5.1)
  saveBtn.disabled = formLocked || saving || tooMany;
  saveBtn.textContent = saving ? (guiDonKhiLuu && !editId ? "Đang gửi…" : "Đang lưu…") : editId ? "Lưu thay đổi" : guiDonKhiLuu ? NHAN_NUT_XAC_NHAN.submit : "Lưu đơn (chưa xác nhận)";
  // ADR-0243: tính thử lại sau trễ ngắn. Đang lưu thì không đặt hẹn mới (trang sắp chuyển đi, lần gọi bị cắt ngang để lại vé chống ghi trùng — nợ N1 của sổ điều phối);
  // hẹn đã đặt TRƯỚC lúc bấm lưu thì `setSaving(true)` huỷ (m1 của lượt soát Task 3).
  if (!saving) tinhThu?.capNhat();
  if (!saving) thuHo?.capNhat();
}

for (const id of ["discount", "declaredDeposit"]) {
  const el = field(id) as HTMLInputElement;
  el.addEventListener("input", () => {
    regroupMoney(el); // gõ tự nhóm hàng nghìn, giữ con trỏ
    recompute();
  });
}

// ---- kiểm phía trình duyệt (máy chủ vẫn là nơi quyết định) ----
/** Câu lỗi ngay dưới ô tên / SĐT khách (kèm `aria-invalid`); `null` = gỡ. */
function datLoiO(id: string, cau: string | null): void {
  const el = document.getElementById(`${id}-loi`);
  if (!el) return;
  replaceChildren(el, ...(cau ? [icon("alert", 16), cau] : []));
  el.hidden = !cau;
  field(id).setAttribute("aria-invalid", cau ? "true" : "false");
}

/** Câu lỗi tiền của biểu mẫu (giảm giá quá tạm tính): MỘT nơi, dùng cho cả khung "Chưa lưu được" (`validate`) lẫn dấu ✓ của bước Thanh toán (`capNhatBuoc`) — không so sánh tiền ở chỗ thứ hai. Máy chủ vẫn chặn lại ở rules.ts. */
function loiTienForm(): { cau: string[] } {
  const lines: string[] = [];
  const s = orderSummary(drafts(), num("discount"), 0);
  if (s.discount > s.subtotal) lines.push(CAU_GIAM_GIA_VUOT_TIEN_DICH_VU); // tạm tính xem trước của biểu mẫu chỉ là tiền dịch vụ
  if (coODatCoc && vuotTong(num("declaredDeposit"), s.total)) lines.push(cauVuotTong(soKhaiCuaDoiTac));
  return { cau: lines };
}

/** `cacO` = mọi ô / khối có lỗi: nơi gọi mở khối gập chứa chúng (`moKhoiChua`) — lỗi không bao giờ nằm trong khối đóng. */
function validate(guiDon: boolean): { banner: Banner; focus: HTMLElement; cacO: HTMLElement[] } | null {
  const lines: string[] = [];
  const focusables: HTMLElement[] = [];
  const need = (id: string, message: string) => {
    const thieu = !field(id).value.trim();
    datLoiO(id, thieu ? message : null);
    if (thieu) {
      lines.push(message);
      focusables.push(field(id));
    }
  };
  // Cùng thứ tự với form: khách hàng, dịch vụ, thanh toán (chủ duyệt 30/9 — YC-0001/0002; bản bốn bước 14/10 đưa khách lên đầu form nên câu lỗi khách cũng lên đầu).
  if (!anKhach) {
    need("customerName", "Nhập tên khách."); // khối khách ẩn (ADR-0154 Đ2.2): không còn ô để nhập, máy chủ điền từ tài khoản
    need("customerPhone", "Nhập số điện thoại khách.");
  }
  // ADR-0194: trường Toàn quyền đòi bắt buộc (máy chủ kiểm lại, trả 400 nếu thiếu). Chữ câu báo: tên tạm theo khuôn «Nhập tên khách.» — chờ chủ chọn (nhật ký thi công ADR-0194).
  if (batBuocTruong("customerEmail")) need("customerEmail", "Nhập email khách.");
  if (batBuocTruong("customerNote")) need("customerNote", "Nhập ghi chú khách.");
  if (batBuocTruong("paymentNote")) need("paymentNote", "Nhập ghi chú thanh toán.");
  if (entries.length === 0) lines.push("Thêm ít nhất một dịch vụ.");
  entries.forEach((e, i) => {
    for (const issue of draftIssues(e.draft, { khongCanNoiDon: khongCanNoiDon() })) {
      lines.push(`${nameOf(e.draft, i)}: ${issue.message}`);
      focusables.push(e.card.root);
    }
  });
  // ADR-0195: ô cấp dịch vụ Toàn quyền đòi bắt buộc (theo điều kiện của CHÍNH dịch vụ; máy chủ kiểm lại, 400 nếu thiếu). Số hiệu chuyến bay chỉ đòi ở chặng có ô nhập (đón / trả ở sân bay).
  entries.forEach((e, i) => {
    const dk = dieuKienCuaDichVu({ pickupChoice: chonDonTheoNhom(coDuaDon(e.draft), e.draft.pickupChoice) });
    const can = (t: string) => !chinhSachDichVu.an("dich-vu-trong-don", t, dk) && chinhSachDichVu.batBuoc("dich-vu-trong-don", t, dk);
    if (can("note") && e.draft.trip.note.trim() === "") { lines.push(`${nameOf(e.draft, i)}: cần nhập «${NHAN_O_DICH_VU.note}».`); focusables.push(e.card.root); }
    if (can("flightCode") && e.draft.legs.some((l) => coOSoHieu(l, (id) => diem.some((d) => d.id === id && d.sanBay)) && l.flightCode.trim() === "")) { lines.push(`${nameOf(e.draft, i)}: cần nhập «${NHAN_O_DICH_VU.flightCode}».`); focusables.push(e.card.root); }
  });
  // ADR-0218: ô «Đổi phí» gõ sai / vượt trần / thiếu lý do ⇒ báo ngay, cùng câu với máy chủ (`doiPhiTuO` → `kiemDoiPhi`). Lượt máy chưa tính được vẫn lưu được (chặn lúc xác nhận).
  if (coOChonPhi()) entries.forEach((e, i) => {
    for (const l of e.draft.legs) {
      const kq = doiPhiTuO(oPhiCua(l));
      if (kq.ok) continue;
      lines.push(`${nameOf(e.draft, i)}: ${kq.cau}`);
      focusables.push(e.card.root);
      break;
    }
  });
  lines.push(...orderIssues(drafts()));
  if (hk && batBuocTruong("passengers") && passengersNhap(hk.rows()).length === 0) {
    lines.push("Thêm ít nhất một khách vào danh sách khách.");
    focusables.push(hkCard);
  }
  // G-02: «Gửi đơn» của Đối tác bị máy chủ chặn khi chưa chọn Đón / Không đón → báo ngay ở trình duyệt, chỉ ra dịch vụ nào và nhóm nút nào. «Lưu đơn (chưa xác nhận)» của nhân viên không bị chặn.
  const thieuDon = guiDon ? dichVuThieuChonDon(entries.map((e) => ({ choPhep: coDuaDon(e.draft), pickupChoice: e.draft.pickupChoice, soChang: e.draft.legs.length }))) : [];
  entries.forEach((e, i) => {
    const o = e.card.danhDauThieuChonDon(thieuDon.includes(i) ? cauThieuChonDon(i) : null);
    if (!thieuDon.includes(i)) return;
    lines.push(cauThieuChonDon(i));
    focusables.push(o ?? e.card.root);
  });
  if (hk) {
    const loiKhach = loiDanhSachKhach(hk.rows(), today);
    lines.push(...loiKhach);
    if (loiKhach.length) focusables.push(hkCard);
  }
  // ADR-0293 Đ2: đơn MỚI đã chọn ngày thì ngày không ở quá khứ; chưa chọn ngày vẫn lưu nháp được. Sửa đơn có sẵn giữ luật cũ (đơn cũ có thể mang ngày đã qua).
  const loiNgay = editId ? null : loiNgayKhoiHanhDonMoi(orderDate, vnToday(new Date()));
  if (loiNgay) {
    lines.push(loiNgay);
    focusables.push(orderDateEl);
  }
  if (new Set(entries.map((e) => e.draft.trip.departDate)).size > 1) {
    lines.push("Các dịch vụ đang khác ngày — chọn một ngày cho cả đơn.");
    focusables.push(orderDateEl);
  }
  const tien = loiTienForm();
  lines.push(...tien.cau);
  if (lines.length === 0) return null;
  return { banner: banner("danger", "Chưa lưu được — kiểm tra lại:", { lines: lines.map((text) => ({ text })) }), focus: focusables[0] ?? saveErrorEl, cacO: focusables };
}

/** Thân gửi lên khi khối khách đang ẩn: KHÔNG có tên, SĐT, email, ghi chú khách, hồ sơ khách (`bookerPartyId`, `newBooker`) — máy chủ điền lại / giữ bản đang lưu (ADR-0154 Đ2.3). Danh sách hành khách theo công tắc riêng (ADR-0228 Đ1). */
type OrderInputAn = Omit<OrderInput, "customerName" | "customerPhone" | "customerEmail" | "customerNote" | "passengers" | "bookerPartyId" | "newBooker"> & Pick<OrderInput, "passengers">;

/**
 * ADR-0218 (Task 9): có khối đổi phí ⇒ MỌI lượt gửi khoá `doiPhi` — số đổi, hoặc `null` khi người lập không đổi / bỏ đổi (máy chủ hiểu khoá vắng là «giữ số đổi đã lưu», nên không được để vắng khi
 * người lập đã bỏ đổi). Không có khối ⇒ để vắng (máy chủ giữ). Tuyệt đối KHÔNG gửi khoá tên `phiDon` (khoá cũ của ADR-0214 ⇒ 400 `client_outdated`). `toServiceInput` giữ thứ tự lượt nên ghép
 * theo vị trí. Số sai đã bị `validate` chặn trước khi gửi.
 */
function kemPhiDon(legs: readonly ChangNhap[], s: ServiceInput): ServiceInput {
  if (!coOChonPhi() || !s.legs) return s;
  return { ...s, legs: s.legs.map((x, j) => {
    const kq = doiPhiTuO(oPhiCua(legs[j]!));
    return { ...x, doiPhi: kq.ok ? kq.doiPhi : null };
  }) };
}

function collect(): OrderInput | OrderInputAn {
  const chung: OrderInputAn = {
    // Form gọn của Đối tác (ADR-0154 Đ1.1): lượt đầu của dịch vụ luôn gửi trống giờ (`legsGuiFormGon`); form khác giữ nguyên.
    services: entries.map((e) => kemPhiDon(e.draft.legs, toServiceInput({ ...e.draft, legs: formGon ? legsGuiFormGon(e.draft.legs, orderDate) : e.draft.legs, pickupChoice: chonDonTheoNhom(coDuaDon(e.draft), e.draft.pickupChoice) }, suaSoVe))), // Ruling R-M
    discount: num("discount"),
    paymentNote: field("paymentNote").value, // trường ẩn vẫn gửi giá trị đang nạp: máy chủ quyết (ẩn ⇒ giữ giá trị lưu), chính sách đổi giữa chừng không xoá mất giá trị
    // Trả sau (ADR-0168): khối chỉ hiện khi bên đặt có hạn mức; Trả sau không kèm tiền đặt cọc (gửi 0 để máy chủ không giữ số cũ).
    paymentTerm: hinhThucChon(), // luôn gửi: khối ẩn thì là Trả trước, để PUT không giữ Trả sau cũ mà không còn chỗ chọn lại
    // ADR-0230 Đ2: gửi khi lựa chọn đã rõ; chưa hỏi được máy chủ mà nháp đang chọn ⇒ không gửi khoá (máy chủ giữ lựa chọn đang lưu, không tắt nhầm). Đi với paymentTerm PREPAID.
    ...(checkinDuoc || !checkinMuon ? { traLucCheckin: checkinChon() } : {}),
    ...(coODatCoc ? { declaredDeposit: anODatCoc() ? 0 : num("declaredDeposit") } : {}), // ADR-0197 Đ2: đơn Trả sau cũng gửi lời khai, không ép 0; «Trả lúc check-in» ẩn ô cọc ⇒ 0 (đơn luật sổ mới không ẩn)
    ...(thuHo?.than() ?? {}), // ADR-0284 Đ4 mục 1: số nhờ thu hộ; ô không hiện ⇒ 0
    ...(orderUpdatedAt ? { expectedUpdatedAt: orderUpdatedAt } : {}),
    // Tư cách (ADR-0213 Đ3.1): chỉ khi LẬP đơn mà có tư cách để chọn; sửa đơn không gửi (đơn đã lập theo một tư cách thì không đổi bên đặt — máy chủ 409).
    ...(tuCachChon && !editId ? { tuCach: tuCachChon.partyId } : {}),
    ...(dd.hien ? { diemDen: dd.giaTri } : {}), // ADR-0253: ô ẩn ⇒ không gửi (lập ⇒ mặc định, sửa ⇒ giữ)
    // Chỉ khi LẬP đơn và đã chọn người: chưa chọn → KHÔNG gửi trường này (đơn "Chờ nhận"), sửa đơn → không bao giờ gửi (PUT không đổi người phụ trách).
    ...(canPickHandler && !editId && handlerPick ? { handlerStaffId: handlerPick.staffId } : {}),
    // ADR-0142 L1: lập mới chỉ gửi khi đã mời; sửa nháp chỉ gửi khi người dùng đã đổi (vắng khoá = giữ lời mời đang lưu; null = bỏ lời mời).
    ...(banHangDaDoi && !banHangEl.hidden ? { banHangMoiStaffId: banHangPick ? banHangPick.staffId : null } : {}),
  };
  // ADR-0047 R1: khoá `passengers` CHỈ khi khối hành khách đang dựng (có ô + đã tải được danh sách, công tắc danh sách không áp — ADR-0228 Đ1) — vắng = máy chủ giữ danh sách đang lưu.
  const ds = hk ? { passengers: passengersNhap(hk.rows()) } : {};
  if (anKhach) return { ...chung, ...ds }; // ADR-0154 Đ2.2, Đ2.3: khối khách đang ẩn
  return {
    ...chung,
    customerName: field("customerName").value,
    customerPhone: field("customerPhone").value,
    customerEmail: field("customerEmail").value,
    customerNote: field("customerNote").value,
    ...ds,
    // Bên đặt: văn phòng — ô «Đối tác» (ADR-0250 lát B; chưa chọn ⇒ không khoá, «đã có đối tác» của người không xem được hồ sơ ⇒ không khoá, máy chủ giữ bên đặt đang lưu — B3-R12);
    // Đối tác — dòng chỉ đọc thắng ô tra SĐT như hôm nay.
    ...(oDt ? oDt.guiDi() : gopBenDat({ chiDoc: khoiBenDat.kieu === "chi-doc" ? khoiBenDat.benDat : null, daChon: null, tra: bookerPicker.payload() })),
  };
}

// ---- khoá form, banner lỗi ----
function lockForm(b: Banner): void {
  formLocked = true;
  formEl.toggleAttribute("inert", true);
  renderBanner(errorEl, b);
  recompute();
}

function setSaving(value: boolean): void {
  saving = value;
  if (value) tinhThu?.huy(); // m1: hẹn giờ tính thử 500 ms đã đặt trước lúc bấm lưu không được chạy giữa lúc lưu
  formEl.toggleAttribute("inert", value); // đang lưu: các ô nhập khoá (đặc tả 10)
  recompute();
}

async function refreshCatalogAfterConflict(): Promise<void> {
  try {
    const res = await api<Api.CatalogPublicResponse>(urlDanhMuc()); // ADR-0033: route cho người lập đơn (cả Đối tác, Thực tập)
    setCatalog(res);
    for (const en of entries) {
      const d = en.draft;
      if (d.kind !== "catalog") continue;
      const item = liveNgay(d.code, d.trip.departDate);
      if (!item) continue;
      const next = refreshFromCatalog(d, item); // giá mới cho thẻ đang theo danh mục hiện tại; GIỮ đơn giá đã thương lượng
      if (next !== d) {
        en.draft = next;
        en.card.update(next);
      }
    }
    recompute();
  } catch {
    /* banner "giá danh mục vừa đổi" vẫn hiện; lần Lưu tiếp theo sẽ báo lỗi rõ hơn */
  }
}

/**
 * Máy chủ vừa từ chối vì nhóm của dịch vụ đã TẮT đưa đón (409 `transfer_disabled`; Quản trị tắt giữa lúc đang soạn): tải lại cờ nhóm, ẩn khối Đưa đón và bỏ chặng của các dịch vụ đó (ADR-0118 Đ5).
 * Trả câu báo; rỗng nếu không dịch vụ nào đổi (vd tải danh mục hỏng — banner của máy chủ vẫn nói cách sửa).
 */
async function boChangNhomVuaTat(): Promise<string> {
  await refreshCatalogAfterConflict();
  const bao: string[] = [];
  for (const en of entries) {
    const nap = theoNhomDuaDon(en.draft);
    en.draft = nap.draft;
    en.card.update(en.draft); // kể cả khi không bỏ chặng nào: thẻ phải ẩn khối Đưa đón (cờ nhóm đã đổi)
    if (nap.soBo > 0) bao.push(cauBoChangNhomTat(en.draft.name.trim() || "Dịch vụ", nap.soBo));
  }
  recompute();
  return bao.join(" ");
}

async function onSaveError(err: unknown): Promise<void> {
  const failure =
    err instanceof ApiError
      ? classifyOrderError({ status: err.status, code: err.code, message: err.message, details: err.details }, { serviceNames: entries.map((e, i) => nameOf(e.draft, i)), formatMoney: vnd })
      : NETWORK_BANNER;
  if (failure.refreshCatalog) await refreshCatalogAfterConflict();
  await hienLaiKhoiKhachNeuCan(err); // ADR-0154 Đ2.3: công tắc vừa tắt khi khối khách đang ẩn → hiện lại khối (câu lỗi của máy chủ giữ nguyên bên dưới)
  await hienLaiNoiDonNeuCan(err); // ADR-0221: công tắc «Đối tác không nhập nơi đón» vừa tắt giữa lúc soạn → ô «Nơi đón» hiện lại
  const daBoChang = err instanceof ApiError && err.code === "transfer_disabled" ? await boChangNhomVuaTat() : "";
  // ADR-0224 Đ3: đối tác vượt mức ⇒ hiện lại «Thanh toán ngay» (câu máy chủ bảo chọn nó).
  if (err instanceof ApiError && err.code === "vuot_han_muc" && laDoiTacTraSau(staff)) { vuotTuMayChu = benDatId(); void napTraSau(); }
  // ADR-0250 Đ2: số trùng nhiều hồ sơ ⇒ ô «Đối tác» hiện danh sách (chỉ mã và tên) để chọn một.
  if (err instanceof ApiError && err.code === "ben_dat_trung_so") oDt?.hienTrung((err.details as { trung?: { partyId: string; ten: string }[] } | undefined)?.trung ?? []);
  if (failure.action === "lock_form") lockForm(failure);
  renderBanner(saveErrorEl, daBoChang ? banner("warning", `${daBoChang} Bấm Lưu lại.`) : failure, { reloadOrder: () => void loadOrder(), reloadPage: () => location.reload() });
  gapChiTietKhiLoi();
  // 400 `invalid_assignee`: người được chọn vừa nghỉ/mất quyền giữa lúc điền form — máy chủ KHÔNG tạo đơn; form giữ nguyên (kể cả lựa chọn, để người dùng
  // thấy mình đã chọn ai) và banner nói cách sửa. Đổi/bỏ lựa chọn thì banner này tự gỡ (`setHandlerPick`).
  assigneeErrorShown = err instanceof ApiError && err.code === "invalid_assignee";
  // Máy chủ từ chối (400) mà không chỉ ra ô nào: mở mọi khối gập của dịch vụ bị nêu (hoặc của cả form + khách) — khối còn đóng thì bên trong chỉ toàn giá trị mặc định, nên mở thêm không giấu gì,
  // và một ô lỗi không bao giờ nằm trong khối đóng. Cuộn vẫn tới banner (nêu rõ dịch vụ / lý do) như trước.
  if (err instanceof ApiError && err.status === 400) {
    const the = failure.focusService === null ? undefined : entries[failure.focusService]?.card.root;
    if (the) moMoiKhoiGap(the);
    else {
      moMoiKhoiGap(formEl);
    }
  }
  if (failure.focusService !== null) entries[failure.focusService]?.card.setOpen(true); // thẻ gập (18/10) được câu lỗi nêu tên: mở ra cho thấy (không gập thẻ khác)
  const target = failure.focusService === null ? undefined : entries[failure.focusService]?.card.root;
  // Khung lỗi (nêu rõ dịch vụ / giá / mất mạng) ngay trên nút Lưu, luôn thấy ở mọi khổ (Việc 8: dưới 960px nằm trong thanh dính) → cuộn tới thẻ được nêu tên; không có thẻ thì
  // ≥ 960px vẫn cuộn tới khung như trước, dưới 960px đứng yên (trang không nhảy xuống cuối).
  if (target) cuonToiLoi(target);
  else if (wide()) saveErrorEl.scrollIntoView({ block: "center" });
}

// Ô tìm danh mục nằm TRONG form: Enter (hoặc phím "Tìm" của bàn phím iPhone) sẽ gửi ngầm cả đơn qua nút "Lưu" mặc định. Chỉ chặn ở ô tìm; các ô văn bản khác giữ hành vi form thường.
formEl.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && e.target instanceof HTMLInputElement && e.target.type === "search") e.preventDefault();
});

// Dấu ✓ của thanh tiến độ theo kịp mọi cách đổi ô (chọn hồ sơ khách, đổi nhóm…): tính lại sau mỗi lần đổi / bấm — chỉ cộng vài phép so sánh.
for (const ten of ["change", "click"]) formEl.addEventListener(ten, () => queueMicrotask(capNhatBuoc));

formEl.addEventListener("submit", (e) => {
  e.preventDefault();
  void luu();
});
// Lưu bằng CẢM ỨNG (vòng sửa 1 của việc 7, M-1): nhớ kiểu ấn từ `pointerdown` của chính nút Lưu (Safari: `click` / `submit` không mang `pointerType`); `luu()` đọc rồi xoá. Cú chạm bị
// huỷ / kéo ra ngoài / bấm phím sau đó thì không còn là "lưu bằng chạm" (vòng sửa 2, Minor c).
const laLuuBangCham = nhoChamKichHoat(saveBtn);

/**
 * ADR-0192 mục 6: Đối tác bấm «Gửi đơn» = lưu rồi gửi. Mã đơn vừa lưu nằm ở đây suốt lời gọi gửi; lời gọi gửi gặp 401 thì `goLogin` không bao giờ trả về (khối `catch` không chạy),
 * nên `pagehide` đọc biến này để ghi bản chụp «đơn đã tạo» — đăng nhập lại thì về trang đơn đó, không mở lại form (tránh đơn trùng). Gửi xong / gửi hỏng vì lý do khác ⇒ null.
 */
let donVuaTao: string | null = null;
/** ADR-0192 mục 4, 5: xoá bản chụp của người đang đăng nhập (đã khôi phục / bỏ, hoặc lưu thành công). sessionStorage bị chặn → bỏ qua. */
function xoaNhapTam(): void {
  try {
    sessionStorage.removeItem(khoaNhapTam(staff.id));
  } catch {
    // bỏ qua
  }
}
/**
 * Lưu đơn nháp. `datGap` (ADR-0049 R-P15 — nút "Ghi đặt gấp" trên thẻ): lưu xong gọi lệnh đặt gấp cho đúng chặng `legKey` của dịch vụ đó (thứ tự
 * dịch vụ trong phản hồi = thứ tự thẻ). Lệnh đặt gấp hỏng thì đơn VẪN đã lưu → vẫn chuyển sang trang đơn, kèm `datgap=loi` để trang đơn báo và cho duyệt lại.
 */
async function luu(datGap?: { entry: Entry; legKey: string; than: { lyDo: LyDoDatGap; ghiChu: string | null } }): Promise<void> {
  const cham = laLuuBangCham() && !datGap;
  if (formLocked || saving) return;
  renderBanner(saveErrorEl, null);
  assigneeErrorShown = false;
  const loiChangCuaThe = entries.map((en) => en.card.showIssues(true)); // mở chặng gọn / khối chi tiết chứa ô lỗi; nhớ ô lỗi đầu tiên của từng thẻ + ô đó có đang nằm trong khối đóng không
  hk?.showIssues(true);
  const invalid = validate(!editId && guiDonKhiLuu && !datGap);
  if (invalid) {
    renderBanner(saveErrorEl, invalid.banner);
    gapChiTietKhiLoi();
    // Ô lỗi đầu tiên: ô khách thì chính nó; lỗi chặng của một thẻ dịch vụ thì ô lỗi trong chặng (đã đo "đang nằm trong khối đóng" TRƯỚC khi mở); lỗi khác của thẻ thì cả thẻ.
    const loiChang = loiChangCuaThe[entries.findIndex((en) => en.card.root === invalid.focus)] ?? null;
    const dich = loiChang?.o ?? invalid.focus;
    const dangAn = loiChang?.daAn ?? (dich !== saveErrorEl && dich.getClientRects().length === 0);
    for (const o of invalid.cacO) moKhoiChua(o);
    moKhoiChua(dich);
    // Khung lỗi (liệt kê đủ lỗi) nằm ngay trên nút Lưu và luôn thấy: ≥ 960px ở cột phải dính, dưới 960px trong thanh dính cuối trang (Việc 8) → cuộn tới ô / thẻ lỗi đầu tiên.
    // Dưới 960px không cuộn khi không có ô nào để chỉ (vd "Thêm ít nhất một dịch vụ."): `scrollIntoView` của phần tử trong thanh dính kéo trang xuống cuối.
    if (wide() || dich !== saveErrorEl) cuonToiLoi(dich);
    // Tiêu điểm: ≥ 960px luôn; điện thoại CHỈ khi ô nằm trong khối gập vừa được mở (người lập phải thấy ô đỏ vừa hiện ra) — ô thấy sẵn thì không, kẻo bàn phím ảo bật lên che thanh dính.
    // Lưu bằng cảm ứng mà ô lỗi là ô nơi đón / nơi trả (ô gõ chữ — bàn phím ảo iPhone sẽ bật): tiêu điểm vào đầu chặng; ô lỗi vẫn đã được cuộn vào khung nhìn (vòng sửa 1, M-1).
    if (wide() || dangAn) (cham ? tieuDiemKhiCham(dich) : dich).focus({ preventScroll: true });
    return;
  }
  await thuHo?.chot(); // chờ lần hỏi đang hẹn hoặc đang bay, để số nhờ thu hộ không theo dịch vụ cũ
  if (formLocked || saving) return;
  if (thuHo?.phaiXemTruoc()) return void renderBanner(saveErrorEl, banner("warning", CHU_SO_MOI.xemSoThuHo)); // chưa ai thấy số nhờ thu hộ thì chưa lưu, chưa gửi dấu «đã xem»
  setSaving(true);
  try {
    const phanHoi = editId
      ? await api<Api.OrderResponse>(`/api/orders/${encodeURIComponent(editId)}`, { method: "PUT", body: collect() })
      : await api<Api.OrderResponse>("/api/orders", { method: "POST", body: collect() });
    const { order } = phanHoi;
    // ADR-0250 Đ2 / ADR-0098 Đ3: câu báo về bên đặt (dùng lại hồ sơ có sẵn; nháp lưu chưa gắn được đối tác) — trang đơn hiện một lần (sessionStorage, không lên địa chỉ).
    const baoBen = phanHoi.bookerReused ? CAU_DUNG_LAI_HO_SO : (phanHoi.benDatChuaGan ?? null);
    if (baoBen) try { sessionStorage.setItem(`bao-ben-dat:${order.id}`, baoBen); } catch { /* không có sessionStorage: bỏ câu báo */ }
    xoaNhapTam(); // ADR-0192 mục 5: lưu thành công — bản chụp (nếu còn) không còn cần
    let datGapLoi = "";
    if (datGap) {
      const chang = changDaLuu(order.services[entries.indexOf(datGap.entry)]?.legs ?? [], datGap.entry.draft.legs, datGap.legKey);
      try {
        if (!chang) throw new Error("không thấy lượt đưa đón");
        await api(`/api/orders/${encodeURIComponent(order.id)}/legs/${encodeURIComponent(chang.id)}/short-notice`, { method: "POST", body: datGap.than });
      } catch {
        datGapLoi = "&datgap=loi";
      }
    }
    // THAY mục lịch sử của form (không thêm): Back/bfcache không đưa người dùng về form đã lưu, nơi bấm Lưu lần hai sẽ POST /api/orders lần hai (đơn trùng).
    // Đơn MỚI kèm `moi=1`: trang đơn bỏ tham số (hộp «Ảnh gửi khách» không còn tự mở — nhập PR 14 của kho nhóm); đơn SỬA thì không.
    // ADR-0136 Đ13: «Gửi đơn» = lưu rồi gửi. Đơn ĐÃ LƯU (có id) dù gửi hỏng: vào trang nháp vừa tạo kèm câu lỗi (`guiloi=1`; câu máy chủ để ở sessionStorage, không đưa lên địa chỉ),
    // không ở lại form — bấm lần hai trên form sẽ POST /api/orders lần hai (nháp trùng). Thành công: chỉ MỘT CHỮ CÁI nhánh (`gui=A|B`) lên địa chỉ — trang đơn dựng câu báo từ `CAU_BAO_GUI_DON`.
    if (!editId && guiDonKhiLuu && !datGap) {
      let thamSo = "";
      donVuaTao = order.id; // ADR-0192 mục 6: gửi hết phiên (401) ⇒ pagehide ghi bản chụp «đơn đã tạo»
      try {
        const r = await api<Api.GuiDonResponse>(`/api/orders/${encodeURIComponent(order.id)}/gui-don`, { method: "POST", body: {} });
        donVuaTao = null;
        thamSo = `&gui=${r.nhanh}${r.nhanh === "B" ? "&moi=1" : ""}`;
      } catch (e) {
        donVuaTao = null; // gửi hỏng vì lý do khác 401: rẽ sang trang nháp kèm câu lỗi như cũ
        try { sessionStorage.setItem(`gui-don-loi:${order.id}`, e instanceof ApiError ? e.message : ""); } catch { /* không có sessionStorage: trang đơn nói câu chung */ }
        thamSo = "&guiloi=1";
      }
      location.replace(`/order?id=${encodeURIComponent(order.id)}${thamSo}`);
      return;
    }
    location.replace(`/order?id=${encodeURIComponent(order.id)}${editId ? "" : "&moi=1"}${datGapLoi}`);
  } catch (err) {
    setSaving(false);
    await onSaveError(err);
  }
}

/**
 * Chặng ĐÃ LƯU ứng với chặng `legKey` của thẻ (sau lưu nháp, chặng mới mới có id): cùng id nếu chặng đã có id; chặng mới → chặng đã lưu chưa có trong thẻ, cùng
 * chiều, ngày (trống = ngày đi), giờ — lấy cái đầu.
 */
function changDaLuu(saved: readonly Api.LegDto[], draftLegs: readonly ChangNhap[], legKey: string): Api.LegDto | undefined {
  const l = draftLegs.find((x) => x.key === legKey);
  if (!l) return undefined;
  if (l.id) return saved.find((x) => x.id === l.id);
  const cu = new Set(draftLegs.flatMap((x) => (x.id ? [x.id] : [])));
  return saved.find((x) => !cu.has(x.id) && x.direction === l.direction && (x.pickupDate ?? "") === (l.pickupDate || orderDate) && (x.pickupTime ?? "") === l.pickupTime);
}

// Sau khi lưu thành công `saving` không bao giờ về false (trang sắp bị thay). iOS đưa trang này vào bộ nhớ đệm (bfcache) và KHÔI PHỤC nguyên trạng khi người dùng vuốt Back từ /order
// → form `inert` + "Đang lưu…" vĩnh viễn, mà PWA không có nút tải lại. `pageshow` với `persisted` báo đúng trường hợp đó: mở khoá lại form (dữ liệu đã gõ vẫn còn).
// (Lưu xong nay dùng `location.replace` nên form không còn trong lịch sử và Back không tới được nó; listener này giữ lại làm đai an toàn.)
// Chỉ khi đang kẹt `saving`: `setSaving(false)` gỡ `inert` của form, không được gỡ nhầm form đã bị `lockForm` (đơn không sửa được / không có quyền lập đơn).
window.addEventListener("pageshow", (e) => {
  if (e.persisted && saving) setSaving(false);
});

// ---- danh mục và đơn ----
function setCatalog(res: Api.CatalogPublicResponse): void {
  choDuaDon.clear();
  for (const c of res.items) choDuaDon.set(c.code, c.transferEnabled);
  live = new Map(res.items.filter((c) => c.supported).map((c) => [c.code, c]));
  danhMucGoc = res.items;
  daCoDanhMuc = true;
  veLaiOChon();
  picker.setGroups(res.groups); // ADR-0058 Đ8 (thiết kế lại 18/10): hàng nút nhóm cuộn ngang, chọn MỘT nhóm
}

async function loadCatalog(): Promise<void> {
  try {
    // ADR-0253: biết điểm đến trước khi chọn danh mục — sửa nháp lấy điểm đến của đơn (lời gọi sớm `donDau`), đơn mới lấy lựa chọn nhớ trên máy.
    const cuaDon = donDau ? await donDau.then((r) => r.order.diemDen.ma, () => null) : null;
    dd = oDiemDenForm(await layDiemDen(), { nho: docDiemDen(), cuaDon });
    veODiemDen();
    xepDiemTheoDiemDen();
    const res = thamSoDiemDen(dd.giaTri, dd.macDinh) ? await api<Api.CatalogPublicResponse>(urlDanhMuc()) : await layDanhMuc(); // ADR-0033: route cho người lập đơn (cả Đối tác, Thực tập)
    setCatalog(res);
    if (res.items.length === 0) picker.setNotice("Danh mục dịch vụ đang trống — báo quản trị viên.");
    else if (res.sync.error) picker.setNotice(`Chưa cập nhật được giá mới từ Google Sheet (${res.sync.error.replace(/[.\s]+$/, "")}). Đang dùng bản đã lưu — hãy kiểm tra lại giá trước khi gửi khách.`);
  } catch {
    // Mất danh mục khi sửa nháp: thẻ đã lưu hiện ở dạng khoá (vẫn sửa được đơn giá/chuyến và lưu được; máy chủ giữ bản chụp).
    picker.setNotice("Không tải được danh mục dịch vụ — tải lại trang để thử lại.");
  }
}

/**
 * Nạp bên đặt đang lưu của đơn nháp. Đối tác mà máy chủ ép bên đặt: không nạp gì (dòng chỉ đọc). Bên đặt là đối tác (cờ `bookerLaDoiTac` do MÁY CHỦ tính) và người sửa có ô "Đặt qua đối tác" ⇒ nạp vào ô đó,
 * không vào ô tra SĐT; còn lại giữ cách cũ (ô tra SĐT nạp hồ sơ đang lưu — kể cả Đối tác / tài khoản lai mở nháp có đại lý do văn phòng gắn). Nạp lại sau 409 phải dọn lựa chọn cũ của ô kia.
 */
let datTuCachTheoDon: ((o: Api.OrderDetailDto) => void) | null = null;
function napBenDat(o: Api.OrderDetailDto): void {
  if (khoiBenDat.kieu === "chi-doc") { datTuCachTheoDon?.(o); return; }
  if (oDt) oDt.napTuDon(o); // ADR-0250 lát B: nháp cũ chưa có đối tác ⇒ ô trống kèm câu nhắc
  else bookerPicker.set(o.bookerPartyId, o.bookerName);
  void napTraSau();
}

/** Các ô thường của form mà đường nạp đơn điền (từ đơn đã lưu, hoặc từ bản chụp lúc hết phiên — ADR-0192). */
type GiaTriO = Pick<Api.OrderDetailDto, "customerName" | "customerPhone" | "customerEmail" | "customerNote" | "discount" | "paymentNote" | "declaredDeposit" | "paymentTerm"> & { traLucCheckin?: boolean; nhoThuHo?: number | null; daXemThuHo?: true; soLuongA?: boolean | null };
/** Điền các ô thường; `giua` chạy đúng chỗ cũ của việc nạp bên đặt (sau tên + SĐT, trước email — ô tra hồ sơ khách tra theo SĐT vừa điền). */
function napO(o: GiaTriO, giua: () => void): void {
  field("customerName").value = o.customerName;
  field("customerPhone").value = o.customerPhone;
  giua();
  field("customerEmail").value = o.customerEmail ?? "";
  field("customerNote").value = o.customerNote ?? "";
  if (field("paymentNote").value.trim() !== "") gapGhiChuTT.mo();
  if (field("customerEmail").value !== "" || field("customerNote").value.trim() !== "") gapKhach.mo(); // nháp đã có email / ghi chú: khối gập tự mở — không giấu giá trị đang có (ô bị chính sách ẩn tự ẩn; khối trống vô hại) // nháp đã có email / ghi chú: khối gập tự mở — không giấu giá trị đang có
  (field("discount") as HTMLInputElement).value = o.discount ? grouped(o.discount) : "";
  field("paymentNote").value = o.paymentNote ?? "";
  (field("declaredDeposit") as HTMLInputElement).value = o.declaredDeposit ? grouped(o.declaredDeposit) : "";
  thuHo?.nap(o.nhoThuHo ?? 0, o.soLuongA ?? null, o.daXemThuHo === true); // đã có người xem lúc lưu: số 0 cũng là lời của người lập; chưa ai xem (nháp soạn trước ngày bắt đầu) thì điền sẵn
  datHinhThuc(o.paymentTerm, o.traLucCheckin === true);
}

/** Dựng lại các thẻ dịch vụ (bỏ thẻ cũ) theo ngày của cả đơn `ngay`. Trả các câu báo (dịch vụ thuộc nhóm tắt đưa đón mà còn chặng → form bỏ chặng đó; ADR-0118 Đ5). */
function napThe(taoThe: readonly (() => ServiceDraft)[], ngay: string): string[] {
  const bao: string[] = [];
  for (const en of [...entries]) unmount(en);
  // Ngày của cả đơn đặt TRƯỚC khi dựng thẻ: khối Đưa đón quyết chặng gọn / mở lúc dựng bằng cách so ngày đón với ngày đi (`changNenGon`) — ngày đi còn trống thì chặng nào cũng "đón khác ngày".
  orderDate = ngay;
  orderDateEl.value = orderDate;
  // Thiết kế lại 18/10 (mục 3C): thẻ của nháp nạp lại GẬP, trừ khi có lỗi hoặc có giá trị mà dòng gập không cho thấy (`theMoKhiNap` — luật tự mở của các khối bên trong) hoặc là thẻ `?focus=`.
  // Lúc nạp có thể nhiều thẻ cùng mở; "chỉ một thẻ mở" áp từ thao tác đầu tiên của người dùng (thêm dịch vụ / chạm mở thẻ khác).
  const laSanBay = (id: string): boolean => diem.some((x) => x.id === id && x.sanBay);
  for (const tao of taoThe) {
    const nap = theoNhomDuaDon(tao());
    if (nap.soBo > 0) bao.push(cauBoChangNhomTat(nap.draft.name, nap.soBo));
    const d = nap.draft;
    const laFocus = d.id !== null && d.id === focusId;
    const entry = mount(d, laFocus || theMoKhiNap(d, orderDate, laSanBay, khongCanNoiDon()), laFocus ? true : undefined);
    if (laFocus) entry.card.reveal(); // liên kết "Sửa" của banner incomplete_trip: mở thẻ + khối chuyến và cuộn tới thẻ
  }
  // Đơn cũ (trước ADR-0021) có thể mỗi dịch vụ một ngày: khi đó ô để trống và Lưu báo "chọn một ngày cho cả đơn" (không đoán hộ).
  const dates = new Set(entries.map((e) => e.draft.trip.departDate));
  orderDate = dates.size === 1 ? [...dates][0]! : "";
  orderDateEl.value = orderDate;
  veLaiOChon();
  return bao;
}

/** Nạp đơn đã lưu vào form. Trả các câu báo của `napThe`. */
function fill(o: Api.OrderDetailDto): string[] {
  napO(o, () => napBenDat(o));
  orderUpdatedAt = o.updatedAt;
  phiDaLuu = new Map((o.phiDuaDon?.dong ?? []).map((d) => [d.legId, d] as const)); // ADR-0218: trước khi dựng thẻ — khối phí của lượt đã lưu hiện đúng số máy tính và số đã đổi
  phiThieu = new Map((o.phiDuaDon?.thieu ?? []).map((t) => [t.legId, t] as const));
  phiDoi.clear();
  const ngayDv = new Set(o.services.map((s) => s.departDate ?? ""));
  return napThe(o.services.map((s) => () => draftFromDto(s, live, newKey())), ngayDv.size === 1 ? [...ngayDv][0]! : "");
}

/**
 * ADR-0192: giá trị form lúc hết phiên. Ô thường lấy bằng chính hàm dựng thân lưu nháp (`collect`), thẻ dịch vụ là chính các bản nháp thẻ, hành khách là chính các dòng
 * của khối — không liệt kê lại ô. Cộng thêm (theo phán quyết điều phối 10/11: «chữ đã gõ còn nguyên») những thứ thân lưu nháp không mang đủ: tên hồ sơ khách / «Tạo hồ sơ mới»,
 * đối tác đã chọn ở ô «Đặt qua đối tác», người phụ trách và lời mời Bán hàng đã chọn, ngày của cả đơn.
 */
interface GiaTriForm {
  than: ReturnType<typeof collect>;
  dv: ServiceDraft[];
  ngay: string;
  hk: DongKhach[] | null;
  doiTac: ChonDoiTac | null;
  chonKhach: BookerChoice;
  nguoi: AssigneeDto | null;
  banHang: AssigneeDto | null;
  banHangDaDoi: boolean;
}
function chupForm(): GiaTriForm {
  return { than: collect(), dv: drafts(), ngay: orderDate, hk: hk?.rows() ?? null, doiTac: oDt?.chup() ?? null, chonKhach: bookerPicker.chon(), nguoi: handlerPick, banHang: banHangPick, banHangDaDoi };
}
/** Thẻ từ bản chụp: khoá cục bộ mới (khoá của trang trước có thể trùng khoá trang này sinh), danh mục theo bản hiện tại (như `draftFromDto` làm với đơn đã lưu). */
function theTuBanChup(d: ServiceDraft): ServiceDraft {
  const key = newKey();
  const legs = d.legs.map((l, i) => ({ ...l, key: `${key}-l${i}` }));
  if (d.kind !== "catalog") return { ...d, key, legs };
  const moi = liveNgay(d.code, d.trip.departDate);
  const the = { ...d, key, legs, live: moi };
  return moi && the.source === "live" ? refreshFromCatalog(the, moi) : the;
}
/** Điền lại form từ bản chụp qua chính đường nạp đơn (`napO`, `napThe` mà `fill` dùng; hành khách qua `dungKhoiKhach`). Ô khách đang ẩn (thân không mang) giữ giá trị đang có. */
async function apBanChup(g: GiaTriForm): Promise<void> {
  const t = g.than as Partial<OrderInput>;
  // ADR-0253: bản chụp mang điểm đến (khoá `diemDen` của thân lưu khi ô hiện) ⇒ đặt điểm đến và nạp danh mục của nó TRƯỚC khi dựng lại thẻ dịch vụ.
  if (dd.hien && t.diemDen && t.diemDen !== dd.giaTri && dd.chon.some((d) => d.ma === t.diemDen)) await doiDiemDen(t.diemDen);
  const o: GiaTriO = {
    customerName: t.customerName ?? field("customerName").value,
    customerPhone: t.customerPhone ?? field("customerPhone").value,
    customerEmail: t.customerEmail ?? field("customerEmail").value,
    customerNote: t.customerNote ?? field("customerNote").value,
    discount: t.discount ?? 0,
    paymentNote: t.paymentNote ?? "",
    declaredDeposit: t.declaredDeposit ?? 0,
    paymentTerm: t.paymentTerm ?? "PREPAID",
    traLucCheckin: t.traLucCheckin === true,
    ...(t.nhoThuHo === undefined ? {} : { nhoThuHo: t.nhoThuHo }),
    ...(t.daXemThuHo ? { daXemThuHo: true as const } : {}),
  };
  napO(o, () => {
    if (khoiBenDat.kieu === "chi-doc") return;
    if (oDt) oDt.datChup(g.doiTac ?? null);
    else bookerPicker.datLuaChon(g.chonKhach);
    void napTraSau();
  });
  napThe(g.dv.map((d) => () => theTuBanChup(d)), g.ngay);
  if (hk && g.hk) dungKhoiKhach(g.hk.map((r) => ({ ...r, key: newKey() }))); // chỉ khi khối đang được dựng (đúng quyền, không bị ẩn)
  if (canPickHandler) {
    handlerPick = g.nguoi;
    renderOwner();
  }
  if (!banHangEl.hidden && g.banHangDaDoi) {
    banHangPick = g.banHang;
    banHangDaDoi = true;
    renderBanHang();
  }
}

/** Đơn không sửa được (không phải người sửa được, hoặc đã xác nhận): khuôn trạng thái chung thay cho biểu mẫu trống bị khoá (ADR-0234 nguyên tắc 7; đợt A). */
function khongSuaDuoc(id: string, cau: string): void {
  khoaToanTrang({ cau, trangCha: { nhan: "đơn", href: `/order?id=${encodeURIComponent(id)}` } });
}
/** Khuôn «không có quyền» chung thay cho biểu mẫu. Mã khởi động còn chạy tiếp sau chỗ gọi và tra ô của biểu mẫu bằng id, nên biểu mẫu được giữ lại trong trang,
 *  ẩn và khoá (không ai thấy, không bấm được, không gửi được). */
function khoaToanTrang(o: TuyChonTrangThai, loai: "403" | "da-xoa" = "403"): void {
  formLocked = true;
  trangThaiToanTrang(loai, o);
  formEl.hidden = true;
  formEl.inert = true;
  document.querySelector("main")?.append(formEl);
}

async function loadOrder(): Promise<void> {
  if (!editId) return;
  renderBanner(errorEl, null);
  renderBanner(saveErrorEl, null);
  try {
    const { order, canModify, laBanHangPhuTrach, banHangMoi, daXoa } = await (donDau && !donDauDaDung ? ((donDauDaDung = true), donDau) : layDon!());
    // `canModify` do MÁY CHỦ quyết (người lập, người phụ trách đơn — ADR-0009 — hoặc quản trị); câu chỉ giải thích khi bị từ chối. ADR-0238: đơn ở Thùng rác (chỉ Toàn quyền
    // tới đây, `daXoa`) không sửa được dù `canModify` — CSDL từ chối mọi lệnh ghi; câu chỉ về trang đơn để «Khôi phục».
    const khongSua = lyDoKhongSuaBieuMau({ canModify, status: order.status, daXoa });
    if (khongSua) return khongSuaDuoc(order.id, khongSua);
    byId("form-title").textContent = `Sửa đơn ${order.orderCode}`;
    setBarTitle(`Sửa đơn ${order.orderCode}`);
    suaSoVe = suaChuyenDuoc(staff, order.staffId, canModify, banHangSuaDuoc(order, laBanHangPhuTrach === true)); // ADR-0142: Bán hàng phụ trách (chưa Đã giao) sửa được như người phụ trách; trước fill: thẻ dựng ô "Số người chiều về" theo cờ này
    const baoBoChang = fill(order);
    if (baoBoChang.length > 0) renderBanner(saveErrorEl, banner("warning", `${baoBoChang.join(" ")} Bấm Lưu thay đổi để ghi lại.`));
    // Hành khách của nháp: chỉ người có ô order.passenger.write; tải hỏng → KHÔNG dựng khối và KHÔNG gửi khoá `passengers` (máy chủ giữ danh sách đang lưu —
    // không bao giờ gửi [] khi chưa biết danh sách thật).
    // Tải lại đơn (sau 409 stale): bỏ khối cũ TRƯỚC — tải danh sách hỏng thì không được gửi lại danh sách cũ đè lên bản người khác vừa sửa (R6).
    hk = null;
    hkCard.hidden = true;
    suaKhachCuaNhap = suaKhachDuoc(staff, order.staffId, canModify, banHangSuaDuoc(order, laBanHangPhuTrach === true));
    // Lời mời chỉ của người lập (máy chủ trả `banHangMoi` cho người lập nháp); người khác sửa hộ nháp thì khối ẩn và không gửi khoá.
    banHangEl.hidden = banHangAn || order.staffId !== staff.id;
    if (!banHangEl.hidden) { banHangPick = banHangMoi ? { staffId: banHangMoi.staffId, partyId: "", name: banHangMoi.name, roleLabel: "Bán hàng" } : null; renderBanHang(); }
    if (suaKhachCuaNhap && !anDs) {
      try {
        const ds = await api<Api.PassengerListResponse>(`/api/orders/${encodeURIComponent(order.id)}/passengers`);
        dungKhoiKhach(ds.passengers.map((x) => dongTuDto(x, newKey(), false)));
      } catch {
        /* để trống khối: lưu nháp không đụng danh sách hành khách */
      }
    }
  } catch (err) {
    // ADR-0238 Đ1: đơn ở Thùng rác — người không phải Toàn quyền chỉ thấy câu đã chốt «Dữ liệu này đã bị xoá», không biểu mẫu (khoá + ẩn như khuôn «không có quyền»).
    if (err instanceof ApiError && err.status === 410) return khoaToanTrang({ trangCha: { nhan: "Đơn hàng", href: TRANG.donHang.duong } }, "da-xoa");
    lockForm(banner("danger", err instanceof ApiError ? err.message : "Không tải được đơn."));
  }
}

/** Số khách của cả đoàn (mẫu số "N/M khách đã có tên") = số khách dịch vụ đông nhất (R9, cùng luật máy chủ `soKhachDoan`). */
const soKhachForm = (): number => soKhachDoan(drafts().map((d) => (d.kind === "catalog" ? d.pax : { adult: soKhachNhap(d), child: 0, senior: 0, infant: 0 })));

/** Dựng khối "Hành khách" (M2) ở `#hk-card`: từ 20/11/2026 nằm trong cột chính ngay sau Dịch vụ ở mọi khổ; dạng bảng chỉ từ 1440px (`bangKhachQuery`), dưới đó dạng thẻ. */
function dungKhoiKhach(rows: DongKhach[]): void {
  if (anTruong("passengers")) return; // ADR-0194: chính sách ẩn khối hành khách (không dựng; không gửi khoá `passengers` ⇒ máy chủ giữ danh sách đang lưu)
  if (anDs) return; // ADR-0228 Đ1: công tắc danh sách hành khách đang áp
  hk = taoKhoiHanhKhach({ rows, che: "form", soKhach: soKhachForm, today, bang: () => bangKhachQuery.matches, newKey, ma: "hk", onChange: () => recompute(), tenGoiY: () => (anKhach ? "" : field("customerName").value) });
  replaceChildren(hkCard, h("header", { class: "khoi-dau" }, h("h2", null, "Hành khách")), hk.root);
  hkCard.hidden = false;
  datViTriKhoiKhach();
}
// Đổi khổ màn hình: dời khối + đổi bảng ↔ thẻ (một listener cho cả trang, không gắn lại mỗi lần dựng khối).
wideQuery.addEventListener("change", () => {
  if (!hk) return;
  datViTriKhoiKhach();
  hk.refresh(true);
});

/** ≥ 960px: khối trải ngang SAU lưới 2 cột (cột Tóm tắt dính không đè lên); dưới 960px: ngay sau thẻ "Dịch vụ" (bản vẽ điện thoại M2). Chỉ DỜI nút, không dựng lại. */
function datViTriKhoiKhach(): void {
  // Đặc tả 2026-11-20: MỘT thứ tự khối ở mọi khổ — Hành khách ngay sau Dịch vụ, trước Thanh toán (trước đây ở máy tính khối nằm dưới cả hai cột, sau Thanh toán).
  servicesEl.closest("section")?.after(hkCard);
}

// ---- ẩn thông tin khách khi đối tác đặt vé (ADR-0154 Đ2.2, Đ2.3) ----
const khoiKhach = document.querySelector<HTMLElement>('[data-buoc-khoi="khach"]')!;
/** Đơn nháp đang sửa: người xem có ô sửa danh sách hành khách của nó không (lúc `loadOrder`) — để dựng lại khối «Hành khách» khi hiện lại khối khách. */
let suaKhachCuaNhap = false;
/** ADR-0228 Đ1: đọc công tắc danh sách hành khách — `apChoToi`; lỗi mạng → null (không ẩn; máy chủ vẫn quyết lại ở lần lưu). */
const docCongTacDs = (): Promise<boolean | null> => api<Api.HanhKhachDoiTacResponse>("/api/cai-dat/hanh-khach-doi-tac").then((r) => r.apChoToi, () => null);
/** ADR-0228 Đ1: ẩn khối Hành khách (không dựng, không gửi `passengers`). Gọi TRƯỚC khi dựng khối / nạp đơn. */
function datAnDs(an: boolean): void {
  anDs = an;
  if (an) {
    hk = null;
    hkCard.hidden = true;
  }
}
/** Đọc công tắc từ máy chủ: `apChoToi` (đang áp cho CHÍNH người gọi); lỗi mạng → null (không đoán). */
const docCongTacAnKhach = (): Promise<boolean | null> => api<Api.AnThongTinKhachResponse>("/api/cai-dat/an-thong-tin-khach").then((r) => r.apChoToi, () => null);
/**
 * Ẩn / hiện khối Khách hàng (trừ dòng «Ngày khởi hành», vẫn nằm ở đầu khối) và khối Hành khách. Ẩn bằng một thuộc tính trên khối (CSS `[data-an-khach]` — mọi phần tử con khác `.khach-ngay`: tiêu đề + «Điền
 * thông tin của tôi», ô «Đơn của», tên, SĐT, cảnh báo đơn trùng, «Email, ghi chú», bên đặt) nên ô nào thêm sau này vào khối cũng ẩn theo; ô vẫn nằm trong cây DOM, chỉ không gửi (`collect`).
 */
function datAnKhach(an: boolean): void {
  anKhach = an;
  khoiKhach.toggleAttribute("data-an-khach", an);
  apChinhSach();
  capNhatBuoc();
}
/** Ẩn / hiện ô theo chính sách (ADR-0194) và đánh dấu «*» ô bắt buộc. Gọi lại được (công tắc ADR-0154 đổi ⇒ chính sách không còn / lại chen vào). */
function apChinhSach(): void {
  for (const e of entries) e.card.update(e.draft); // ADR-0195: thẻ tính lại ô cấp dịch vụ (công tắc đổi)
  const o = (id: string) => field(id).closest("label");
  anPhanTu(anTruong("customerEmail"), o("customerEmail"));
  anPhanTu(anTruong("customerNote"), o("customerNote"));
  anPhanTu(anTruong("customerEmail") && anTruong("customerNote"), gapKhach.nut);
  anPhanTu(anTruong("paymentNote"), o("paymentNote"), gapGhiChuTT.nut);
  if (anTruong("paymentNote")) gapGhiChuTT.dong(); // ô bị chính sách ẩn: gập lại (giá trị vẫn gửi như cũ)
  else if (batBuocTruong("paymentNote")) gapGhiChuTT.mo();
  if (anTruong("passengers")) {
    hk = null;
    hkCard.hidden = true;
  }
  for (const t of ["customerEmail", "customerNote", "paymentNote"]) {
    const chu = o(t)?.querySelector(".o-noi-chu");
    if (chu && batBuocTruong(t) && !(chu.textContent ?? "").endsWith("*")) chu.textContent = `${chu.textContent} *`;
  }
}
/** Hiện lại khối «Hành khách» sau khi công tắc tắt: lập mới → khối trống (nếu có ô); sửa nháp → tải danh sách đang lưu (tải hỏng thì KHÔNG dựng, KHÔNG gửi `passengers`). */
async function dungLaiKhoiKhach(): Promise<void> {
  if (hk) return;
  if (!editId) {
    if (can(staff, "order.passenger.write", { ownerId: staff.id, assigned: false })) dungKhoiKhach([]);
    return;
  }
  if (!suaKhachCuaNhap) return;
  try {
    const ds = await api<Api.PassengerListResponse>(`/api/orders/${encodeURIComponent(editId)}/passengers`);
    dungKhoiKhach(ds.passengers.map((x) => dongTuDto(x, newKey(), false)));
  } catch {
    /* để trống khối: lưu nháp không đụng danh sách hành khách */
  }
}
/**
 * Máy chủ vừa từ chối (`err`) khi form đang ẨN khối khách: nếu là 400 thì đọc lại công tắc; công tắc nay KHÔNG còn áp (Toàn quyền vừa tắt giữa lúc đang soạn) ⇒ hiện lại hai khối, tiêu điểm vào «Tên khách», giữ
 * câu lỗi của máy chủ (`canHienLaiKhoiKhach`, luật thuần). Lỗi khác không đọc lại.
 */
async function hienLaiKhoiKhachNeuCan(err: unknown): Promise<void> {
  if (!anKhach || !(err instanceof ApiError) || err.status !== 400) return;
  const apChoToi = await docCongTacAnKhach();
  if (apChoToi === null || !canHienLaiKhoiKhach({ dangAn: anKhach, loi: err, apChoToi })) return;
  datAnKhach(false);
  await dungLaiKhoiKhach();
  field("customerName").focus();
}

/** ADR-0221: đọc công tắc «Đối tác không nhập nơi đón» — `apChoToi` (đang áp cho CHÍNH người gọi); lỗi mạng → null (không đoán). */
const docCongTacNoiDon = (): Promise<boolean | null> => api<Api.NoiDonDoiTacResponse>("/api/cai-dat/noi-don-doi-tac").then((r) => r.apChoToi, () => null);
/**
 * Máy chủ vừa từ chối 400 khi form đang ở chế độ «không nhập nơi đón»: đọc lại công tắc; nay KHÔNG còn áp (Toàn quyền vừa tắt giữa lúc đang soạn) ⇒ bỏ chế độ, dựng lại khối Đưa đón của mọi thẻ để ô «Nơi đón»
 * hiện lại và lỗi «chưa có nơi đón» được báo như trước. Câu lỗi của máy chủ giữ nguyên. Lỗi khác không đọc lại.
 */
async function hienLaiNoiDonNeuCan(err: unknown): Promise<void> {
  if (!khongNhapNoiDon || !(err instanceof ApiError) || err.status !== 400) return;
  if ((await docCongTacNoiDon()) !== false) return;
  khongNhapNoiDon = false;
  for (const e of entries) {
    e.draft = { ...e.draft, legs: [...e.draft.legs] }; // mảng lượt MỚI để thẻ dựng lại khối Đưa đón (thẻ chỉ dựng lại khi `legs` đổi)
    e.card.update(e.draft);
    e.card.showIssues(true);
  }
  recompute();
}

// ---- khởi động ----
// Gọi sớm (web/goi-som.ts): danh mục (và đơn đang sửa) gửi NGAY, song song với /api/auth/me của initShell(); vẫn chỉ DÙNG theo đúng điều kiện
// quyền bên dưới. Danh mục chỉ gọi sớm khi bản nhớ khung (ADR-0035) nói máy này thuộc người được lập đơn — Kế toán không gọi route này như cũ.
const layDanhMuc = layKhungNho()?.canCreate === true ? goiSom(() => api<Api.CatalogPublicResponse>("/api/catalog/for-order")) : () => api<Api.CatalogPublicResponse>("/api/catalog/for-order");
const layDon = editId ? goiSom(() => api<Api.OrderDetailResponse>(`/api/orders/${encodeURIComponent(editId)}`)) : null;
/** Lời gọi sớm của đơn đang sửa — `loadCatalog` đọc điểm đến của đơn từ đây, `loadOrder` dùng nó cho lần nạp đầu (không gọi hai lần). */
const donDau = layDon ? layDon() : null;
let donDauDaDung = false;
const staff = await initShell();
// ADR-0236 Đ1: công tắc «Ô khách đặt cọc cho đối tác» — chỉ tài khoản giữ quyền Đối tác hỏi (người khác không bao giờ có ô). Hỏi NGAY, chờ ở chỗ gán `coODatCoc`. Lỗi mạng ⇒ ẩn ô
// (không khai được thì vô hại; máy chủ vẫn quyết lại lời khai ở lần lưu).
const layODatCoc = holdsPartner(staff) ? api<Api.ODatCocDoiTacResponse>("/api/cai-dat/o-dat-coc-doi-tac").then((r) => r.apChoToi, () => false) : Promise.resolve(false);
// ---- ADR-0192: bản chụp tạm form đơn lúc hết phiên (sessionStorage, gắn mã nhân viên, 30 phút, một lần) ----
// Chụp: chỉ khi trang bị rời VÌ `goLogin` (401) — `goLogin` ghi `SESSION_ENDED_KEY` trước khi chuyển về /login, và /login đọc rồi xoá khoá đó mỗi lần mở, nên lúc
// rời form theo cách thường khoá không có. Lời gọi session-ended hỏng (mất mạng) thì không có dấu ⇒ không chụp (chỉ là không khôi phục được). Form chưa nạp xong hoặc đã
// khoá (không sửa được) thì không chụp giá trị ô.
/** Đã mở xong nháp (hoặc form trắng): từ đây «chưa có bên đặt» mới là thật, không còn là bên đặt chưa kịp nạp; `pagehide` cũng chỉ chụp giá trị ô từ lúc này. Khai TRƯỚC `pagehide` (tránh vùng chết của `let`). */
let donDaNap = false;
window.addEventListener("pagehide", () => {
  try {
    if (sessionStorage.getItem(SESSION_ENDED_KEY) !== null && (donVuaTao !== null || (donDaNap && !formLocked))) {
      const b: BanChup = donVuaTao !== null
        ? { loai: "da-tao", staffId: staff.id, at: Date.now(), orderId: donVuaTao } // mục 6: chỉ mã đơn đã tạo, không giá trị ô
        : { loai: "form", staffId: staff.id, at: Date.now(), orderId: editId, updatedAt: orderUpdatedAt, o: chupForm() as unknown as Record<string, unknown> };
      sessionStorage.setItem(khoaNhapTam(staff.id), JSON.stringify(b));
    }
  } catch {
    // sessionStorage bị chặn / đầy: bỏ qua, không bao giờ cản việc về trang đăng nhập
  }
});
// Khôi phục MỘT lần (ADR-0192 mục 4): đọc NGAY để «đơn đã tạo» chuyển trang trước khi nạp gì; bản chụp giá trị ô thì quyết SAU khi form nạp xong (đơn đang sửa cần
// `updatedAt` máy chủ trả) — xoá khoá ngay sau lúc quyết, dù điền hay bỏ.
let banChup: BanChup | null = null;
try {
  banChup = docBanChup(sessionStorage.getItem(khoaNhapTam(staff.id)));
} catch {
  // bỏ qua
}
if (banChup?.loai !== "form") {
  xoaNhapTam();
  const kq = quyetKhoiPhuc(banChup, staff.id, Date.now(), editId, null);
  if (kq.lam === "chuyen") {
    // Đơn đã lưu nhưng lời gọi gửi hết phiên: về trang nháp đó như nhánh «gửi hỏng» (câu chung «chưa gửi được… bấm Gửi đơn lại»), không mở lại form — tránh đơn trùng.
    location.replace(`/order?id=${encodeURIComponent(kq.orderId)}&guiloi=1`);
    await new Promise<never>(() => undefined); // trang sắp bị thay: không nạp danh mục / đơn
  }
  banChup = null; // đã quyết và xoá: bước quyết muộn không xét lại
}
guiDonKhiLuu = holdsPartner(staff);
soKhaiCuaDoiTac = holdsPartner(staff);
// ADR-0236 Đ1: ô cọc của Đối tác theo công tắc CSDL. ADR-0274 Đ1: tài khoản văn phòng LUÔN có ô, cùng chỗ, cùng mã ô, tên «Khách thanh toán trước» — máy chủ quyết lại khi lưu.
coODatCoc = soKhaiCuaDoiTac ? await layODatCoc : true;
if (!soKhaiCuaDoiTac) {
  for (const el of document.querySelectorAll<HTMLElement>("[data-nhan-so-khai]")) el.textContent = el.dataset.nhanSoKhai === "o" ? `${NHAN_TRA_TRUOC} (₫)` : NHAN_TRA_TRUOC;
  byId("dat-coc-goi-y").textContent = GOI_Y_TRA_TRUOC;
}
byId("dat-coc-o").hidden = !coODatCoc;
byId("dat-coc-goi-y").hidden = !coODatCoc;
/** Câu gốc dưới ô khách đã trả đối tác (đơn luật cũ); đơn theo cách ghi sổ mới dùng câu khác vì số này không còn thành khoản thu. */
const cauDatCocGoc = byId("dat-coc-goi-y").textContent ?? "";
// Hai dòng đặt cọc của Tóm tắt do `recompute()` hiện khi có số khai (đặc tả 2026-11-20); ở đây giữ ẩn.
ganViTriThongBao();
picker.setTaiKhoan(staff.id); // ADR-0058 Đ8: nhóm đã chọn nhớ THEO TÀI KHOẢN trên máy — bộ chọn dựng trước khi biết tài khoản, trước dòng này không đọc / ghi bộ nhớ
retailOnly = chiGiaDanhMuc(staff); // trước loadCatalog/loadOrder: thẻ dịch vụ dựng sau dòng này
formGon = formGonDoiTac(staff); // cùng chỗ: thẻ dịch vụ đọc cờ này lúc dựng
if (formGon) {
  // Ô giảm giá của form gọn: bỏ nhãn nổi «Giảm giá (₫)», chữ gợi ý + tên cho trình đọc màn hình là «Giảm giá cho khách» (đặc tả §4.1). Khối Tóm tắt giữ dòng «Giảm giá».
  const oGiam = field("discount") as HTMLInputElement;
  oGiam.parentElement?.querySelector(".o-noi-chu")?.remove();
  oGiam.parentElement?.classList.add("o-khong-nhan");
  oGiam.placeholder = GOI_Y_GIAM_GIA_DOI_TAC;
  oGiam.setAttribute("aria-label", GOI_Y_GIAM_GIA_DOI_TAC);
  // H1 (chủ duyệt 20/11/2026) — chỉ form của tài khoản Đối tác:
  // (1) chữ tiêu đề «Thanh toán» ẩn với mắt, vẫn là tên khối cho trình đọc màn hình (`aria-labelledby`);
  byId("pay-title").classList.add("visually-hidden");
  // Việc 5 (b1), ADR-0225 Đ1: bỏ chữ gợi ý «vd: nội dung chuyển khoản» của ô Ghi chú thanh toán (form văn phòng giữ). ADR-0236 Đ1 GIỮ việc bỏ này dù ô cọc hiện lại: ADR-0225 Đ2 — đơn đối tác chỉ thu hộ tiền mặt.
  (field("paymentNote") as HTMLTextAreaElement).placeholder = "";
  // (2) «Hình thức thanh toán» sang cột phải ngay trên nút gửi (điện thoại: cuối trang, ngay trước thanh nút); chỗ chứa hiện / ẩn cùng khối trong `napTraSau`;
  byId("hinh-thuc-cho").append(byId("tra-sau-khoi"), byId("tra-sau-bao"));
  byId("hinh-thuc-cho").append(byId("thu-ho-o"), byId("thu-ho-bao")); // ADR-0284: ô nhờ thu hộ và câu báo luôn đi ngay dưới lựa chọn hình thức
  // (3) ba câu giải thích về tiền GẬP sau một nút, không bỏ (chủ: «ok nên gập lại»). Câu vẫn nằm trong cây DOM, ô vẫn trỏ `aria-describedby` tới nó; lưu bị từ chối (400) thì `moMoiKhoiGap` mở ra.
  const bocGiaiThich = h("div", { class: "pay-giai-thich" });
  document.querySelector<HTMLElement>("#pay-card .luoi")!.after(bocGiaiThich);
  bocGiaiThich.append(byId("dat-coc-goi-y"), byId("dat-coc-tra-sau"));
  gapGiaiThich = taoKhoiGap({ ma: "thanh-toan-giai-thich", nhan: nhanGapGiaiThichTien(coODatCoc), than: bocGiaiThich });
  bocGiaiThich.before(gapGiaiThich.nut);
}
duocDatGap = can(staff, "order.leg.short_notice");
// ---- bên đặt (sổ đại lý đợt 1, Task 11; đặc tả §7) ----
// Quyết định hiện gì do `khoiBenDatForm` (src/shared/phan-doi-tac-hien-thi.ts): Đối tác mà máy chủ ÉP bên đặt (trường `benDatCuaToi` của /api/auth/me — giao diện không suy) → dòng chỉ đọc "Bên đặt: <tên>"
// thay ô tra hồ sơ khách; văn phòng (người lập đơn, KHÔNG giữ quyền Đối tác) → thêm ô "Đặt qua đối tác"; còn lại → ô tra SĐT như hôm nay. Dựng TRƯỚC loadOrder (nạp nháp cần biết có ô nào).
// Tư cách (ADR-0213 Đ3.1, mốc B1 Task 14): danh sách do MÁY CHỦ trả (`GET /api/to-chuc/cua-toi`). Chỉ cá nhân ⇒ form như hôm nay; chỉ làm cho một tổ chức ⇒ chỉ thấy tên tổ chức;
// từ hai tư cách ⇒ ô «Tư cách», nhớ lựa chọn cuối ở máy này. Không đọc được danh sách ⇒ như hôm nay (máy chủ vẫn đòi tư cách khi cần).
let tuCachDs: TuCachHienThi[] = [];
if (holdsPartner(staff)) {
  try { tuCachDs = (await api<Api.TuCachCuaToiResponse>("/api/to-chuc/cua-toi")).tuCach; } catch { tuCachDs = []; }
}
const cheDoTC = cheDoTuCach(tuCachDs);
let tuCachChon: TuCachHienThi | null = cheDoTC === "khong" ? null : tuCachBanDau(tuCachDs, docTuCachCuoi());
guiDonKhiLuu = holdsPartner(staff) && !laTuCachThanhVien(tuCachChon); // ADR-0213 Đ8.1 (Task 17): thành viên chỉ lưu nháp
let khoiBenDat: KhoiBenDatForm = tuCachChon ? { kieu: "chi-doc", benDat: { partyId: tuCachChon.partyId, ten: tuCachChon.ten } } : khoiBenDatForm(staff, benDatCuaToi());
// ADR-0185 Đ1 (kế hoạch K10): giữ quyền Đối tác mà máy chủ không ép bên đặt ⇒ Gửi đơn sẽ bị chặn — báo trước bằng dải vàng ở ĐẦU thẻ Khách hàng. Đặt trong dòng «Ngày khởi hành»
// vì công tắc «Ẩn thông tin khách» (ADR-0154 Đ2.2, áp cho đối tác) chỉ để lại dòng đó của khối; đặt chỗ khác thì đối tác bị ẩn khách không thấy dải.
if (tuCachChon === null && doiTacThieuVaiTro(staff, benDatCuaToi())) khoiKhach.querySelector(".khach-ngay")?.prepend(h("p", { class: "alert warn", role: "status" }, CAU_DAI_BAO_DOI_TAC_THIEU_VAI_TRO));
/** ADR-0250 lát B: ô «Đối tác» của văn phòng (null ở form của tài khoản giữ quyền Đối tác). Dựng ở cuối khối bên đặt bên dưới. */
let oDt: ODoiTac | null = null;
/** Nhãn nổi của hai ô khách theo việc đã chọn đối tác (luật chữ ở `src/shared/phan-doi-tac-hien-thi.ts`): đã chọn thì SĐT ghi rõ là của khách, không phải của đối tác. */
function datNhanKhach(daChonDoiTac: boolean): void {
  for (const [id, nhan] of [["customerName", nhanTenKhach(daChonDoiTac)], ["customerPhone", nhanSdtKhach(daChonDoiTac)]] as const) {
    const chu = field(id).parentElement?.querySelector(".o-noi-chu");
    if (chu) chu.textContent = nhan;
  }
}
// ---- Trả sau (ADR-0168): hỏi đường hẹp `con-duoc-dung` theo bên đặt; có hạn mức mới hiện hai lựa chọn. Máy chủ vẫn kiểm lại lúc lưu và lúc xác nhận. ----
const khoiTraSau = byId("tra-sau-khoi");
let traSauHien = false;
const oHinhThuc = (v: string): HTMLInputElement => khoiTraSau.querySelector<HTMLInputElement>(`input[name="paymentTerm"][value="${v}"]`)!;
// Chữ hai nút chọn hình thức đến từ MỘT hằng (NHAN_HINH_THUC), không gõ cứng ở HTML (đổi «Trả trước» → «Thanh toán ngay», 9/11/2026).
for (const v of ["PREPAID", "CREDIT"] as const) khoiTraSau.querySelector(`[data-nhan-hinh-thuc="${v}"]`)!.textContent = NHAN_HINH_THUC[v];
khoiTraSau.querySelector(`[data-nhan-hinh-thuc="TRA_LUC_CHECKIN"]`)!.textContent = NHAN_TRA_LUC_CHECKIN;
// «Trả lúc check-in» (ADR-0230 Đ2) là đơn Thanh toán ngay kèm một lựa chọn: ô thứ ba gửi paymentTerm PREPAID + traLucCheckin true.
const hinhThucChon = (): "PREPAID" | "CREDIT" => (oHinhThuc("CREDIT").checked ? "CREDIT" : "PREPAID");
/** Lựa chọn «Trả lúc check-in» có hiện không — cùng luật thuần máy chủ dùng (`traLucCheckinDuocChon`), tính lại ở mỗi lần `napTraSau`. Văn phòng: luôn. */
let checkinDuoc = false; // ADR-0237: chưa tải dấu theo dịch vụ ⇒ chưa hiện (máy chủ cũng từ chối khi dịch vụ chưa được bật)
/** ADR-0237: dấu «Trả lúc check-in» theo nhóm / dịch vụ — tải MỘT lần (`…/cho-form`, không cần bên đặt); lỗi ⇒ rỗng (không hiện lựa chọn — phía an toàn). */
let dauCheckin: Promise<DauCheckin[]> | null = null;
const taiDauCheckin = (): Promise<DauCheckin[]> =>
  (dauCheckin ??= api<Api.DauCheckinDichVuResponse>("/api/tra-luc-checkin/dich-vu/cho-form").then((r) => r.dau, () => { dauCheckin = null; return []; }));
/** Đơn (nháp đã nạp, hoặc người dùng) muốn «Trả lúc check-in» — tách khỏi ô đang hiện như `hinhThucMuon`. */
let checkinMuon = false;
const checkinChon = (): boolean => checkinDuoc && oHinhThuc("TRA_LUC_CHECKIN").checked;
/** ADR-0284 Đ4 mục 1: đơn theo luật sổ mới giữ ô «khách đã trả đối tác» cả khi chọn «Trả lúc check-in»; đơn luật cũ ẩn như ADR-0230. */
const anODatCoc = (): boolean => checkinChon() && !(thuHo?.laLuatMoi() ?? false);
/** Chọn «Trả lúc check-in»: một câu ngắn thay ô cọc (ẩn ô cọc của Đối tác nếu có). */
function anHienCheckin(): void {
  // ADR-0285 Đ1: đối tác nay đổi được sang «Thanh toán ngay» — câu «Nhận vé trước…» chỉ đúng khi đang chọn «Trả sau». Câu khoá, câu của văn phòng: luôn hiện như cũ.
  const cauTraSau = byId("tra-sau-cau");
  cauTraSau.hidden = cauTraSau.textContent === CAU_TRA_SAU_DOI_TAC && !oHinhThuc("CREDIT").checked;
  const chon = checkinChon();
  const cau = byId("tra-luc-checkin-cau");
  cau.textContent = CAU_TRA_LUC_CHECKIN_FORM;
  cau.hidden = !chon;
  byId("dat-coc-o").hidden = !coODatCoc || anODatCoc();
  byId("dat-coc-goi-y").hidden = !coODatCoc || anODatCoc();
  thuHo?.capNhat();
}
/** ADR-0197 Đ2, Đ3: ô cọc luôn có với tài khoản Đối tác, kể cả khi chọn Trả sau; chọn Trả sau thì thêm câu nhắc cọc không làm giảm nợ với Công ty. */
function anHienDatCoc(): void {
  const traSau = traSauHien && hinhThucChon() === "CREDIT";
  const cau = byId("dat-coc-tra-sau");
  cau.textContent = CAU_COC_TRA_SAU;
  cau.hidden = !coODatCoc || !traSau || !soKhaiCuaDoiTac; // câu «cọc không làm giảm nợ với Công ty» chỉ nói với Đối tác
}
thuHo = taoKhoiThuHo({
  checkin: checkinChon,
  layThan: () => {
    if (entries.length === 0 || benDatId() === null) return null;
    const t = collect() as OrderInput;
    return {
      services: t.services, discount: t.discount, paymentTerm: t.paymentTerm, traLucCheckin: checkinChon(), declaredDeposit: num("declaredDeposit"), // ô ẩn vì công tắc Tắt vẫn mang số của nháp, đúng số máy chủ giữ
      ...(t.diemDen ? { diemDen: t.diemDen } : {}), ...(tuCachChon ? { tuCach: tuCachChon.partyId } : {}), ...(t.bookerPartyId ? { bookerPartyId: t.bookerPartyId } : {}),
    };
  },
  lo: loRa,
  den: (el) => { moKhoiChua(el); el.scrollIntoView({ block: "center" }); loRa(el); },
  sauKhiBiet: () => {
    byId("dat-coc-goi-y").textContent = thuHo!.laLuatMoi() ? (soKhaiCuaDoiTac ? CHU_SO_MOI.goiYKhachDatCoc : CHU_SO_MOI.goiYKhachTraTruoc) : cauDatCocGoc;
    anHienCheckin();
    recompute();
  },
});
/**
 * Hình thức của nháp hoặc người dùng đã chọn, tách khỏi ô đang hiện: `napTraSau` có thể đưa ô về Trả trước vì hết hạn mức, và các lần hỏi sau phải vẫn biết đơn muốn Trả sau.
 * Đọc từ ô thì lần hỏi thứ hai thấy Trả trước, xoá câu báo, và bấm lưu sẽ đổi đơn mà người dùng không được báo.
 */
let hinhThucMuon: "PREPAID" | "CREDIT" = "PREPAID";
/**
 * ADR-0198 Đ2: người dùng đã có lựa chọn (chạm nút, hoặc nạp nháp / bản đang gõ dở qua `datHinhThuc`) — từ đó không chọn sẵn đè lên nữa.
 * Khi còn đang «chọn sẵn», `hinhThucMuon` giữ «Thanh toán ngay»: bên đặt mất Trả sau thì ô về «Thanh toán ngay» âm thầm, không câu báo (người dùng chưa chọn gì).
 */
let daChonHinhThuc = false;
function datHinhThuc(v: "PREPAID" | "CREDIT", checkin = false): void {
  daChonHinhThuc = true;
  hinhThucMuon = v;
  checkinMuon = checkin && v === "PREPAID";
  oHinhThuc(checkinMuon && checkinDuoc ? "TRA_LUC_CHECKIN" : v).checked = true;
  anHienDatCoc();
  anHienCheckin();
}
function benDatId(): string | null {
  if (khoiBenDat.kieu === "chi-doc") return khoiBenDat.benDat.partyId;
  if (oDt) return oDt.benDatId();
  return (bookerPicker.payload() as { bookerPartyId?: string | null }).bookerPartyId ?? null;
}
let traSauLuot = 0;
/** ADR-0224 Đ3: bên đặt mà máy chủ vừa báo vượt mức cho đơn của đối tác (lỗi lưu `vuot_han_muc`) — chỉ máy chủ tính đúng tổng nên không so số ở đây. */
let vuotTuMayChu: string | null = null;
async function napTraSau(): Promise<void> {
  const luot = ++traSauLuot;
  const id = benDatId();
  const laDoiTac = laDoiTacTraSau(staff); // ADR-0198 Đ1: đối tác không thấy số hạn mức
  let c = cauChonTraSau({ coHanMuc: false, conDuocDung: 0, coDonQuaHan: false, laDoiTac });
  let trangThai: TrangThaiTraSau = "khong_co";
  let congTyThu: boolean | null = null; // ADR-0230 Đ2: công tắc hiện hành (máy chủ chỉ trả cho Đối tác)
  let choHk = false; // ADR-0257 Đ5.2, Đ5.3: bên đặt chờ hậu kiểm ⇒ không Trả sau, không «Trả lúc check-in»; khối hiện câu Đ5.7
  const ma = maDichVuForm();
  maDichVuDaHoi = JSON.stringify(ma.map((m) => m ?? "").sort());
  traSauSanSang = true;
  if (id) {
    try {
      // ADR-0230 Đ1 mục 5: gửi kèm mã dịch vụ đang soạn — máy chủ trả thêm «Trả sau theo dịch vụ» (chỉ số giờ) bằng cùng luật cổng lưu dùng.
      const r = await api<Api.ConDuocDungTraSauResponse>(duongConDuocDung(id, ma));
      c = cauChonTraSau({ ...r, laDoiTac });
      trangThai = trangThaiTuConDuocDung(r, vuotTuMayChu === id);
      congTyThu = r.congTyThu ?? null;
      choHk = r.choHauKiem === true;
    } catch {
      // Không đọc được: giữ nguyên lựa chọn đang có, máy chủ vẫn kiểm lại lúc lưu. ADR-0224 Đ2.2: máy chủ nhận «Thanh toán ngay» khi không đọc được hạn mức ⇒ hiện lại nút đó.
      if (luot === traSauLuot) oHinhThuc("PREPAID").closest("label")!.hidden = false;
      return;
    }
  }
  if (luot !== traSauLuot) return; // có lần hỏi mới hơn (đổi bên đặt liên tục): bỏ kết quả cũ
  // ADR-0224 Đ2.4, ADR-0285 Đ1: luật chọn hình thức của đối tác; văn phòng không truyền `chonDuoc` (giữ y như trước).
  const luat = laDoiTac ? hinhThucDuocNhan({ laDoiTac, traSau: trangThai }) : null;
  const q = quyetHinhThuc({ dangChon: hinhThucMuon, c, benDatChuaNap: id === null && !donDaNap, chonSan: duocChonSanTraSau({ laDoiTac, donMoi: !editId, daChon: daChonHinhThuc }), ...(luat ? { chonDuoc: luat.chonDuoc } : {}) });
  traSauHien = c.hien;
  // ADR-0230 Đ2 mục 3: «Trả lúc check-in» theo cùng luật máy chủ — văn phòng luôn; Đối tác khi công tắc Bật và `hinhThucDuocNhan` còn nhận «Thanh toán ngay».
  checkinDuoc = traLucCheckinDuocChon({ laDoiTac, congTyThu, chonDuoc: luat?.chonDuoc ?? ["PREPAID", "CREDIT"], choHauKiem: choHk });
  // ADR-0237 Đ3: thêm luật theo dịch vụ — CÙNG hàm thuần máy chủ dùng; nhóm lấy từ danh mục của form (nhóm tắt ⇒ null ⇒ không theo nhóm: form chặt hơn máy chủ, không lỏng hơn).
  if (checkinDuoc) {
    const dau = await taiDauCheckin();
    if (luot !== traSauLuot) return;
    checkinDuoc = checkinTheoDichVuDuoc(ma.map((m) => ({ ma: m, nhom: m === null ? null : (danhMucGoc.find((c) => c.code === m)?.groupCode ?? null) })), dau);
  }
  const coKhoi = c.hien || checkinDuoc || choHk;
  khoiTraSau.hidden = !coKhoi;
  byId("hinh-thuc-cho").hidden = !formGon || !coKhoi; // H1: thẻ chứa ở cột phải chỉ hiện khi form Đối tác có lựa chọn hình thức
  byId("tra-sau-cau").textContent = luat?.lyDo ?? c.khoa ?? c.cau;
  oHinhThuc("PREPAID").closest("label")!.hidden = luat !== null && !luat.chonDuoc.includes("PREPAID"); // ADR-0285 Đ1: đối tác còn hạn mức thấy cả hai, tự chọn
  oHinhThuc("CREDIT").closest("label")!.hidden = !c.hien; // khối hiện chỉ vì «Trả lúc check-in» ⇒ không có ô Trả sau
  oHinhThuc("CREDIT").disabled = c.khoa !== null || (luat !== null && !luat.chonDuoc.includes("CREDIT"));
  byId("tra-luc-checkin-nhan").hidden = !checkinDuoc;
  const veTraTruoc = checkinMuon && !checkinDuoc && q.chon === "PREPAID";
  if (veTraTruoc) checkinMuon = false;
  oHinhThuc(checkinMuon && q.chon === "PREPAID" ? "TRA_LUC_CHECKIN" : q.chon).checked = true;
  const baoChu = q.bao ?? (veTraTruoc ? CAU_CHECKIN_VE_TRA_TRUOC : null);
  const bao = byId("tra-sau-bao");
  bao.textContent = baoChu ?? "";
  bao.hidden = baoChu === null;
  if (formGon && baoChu !== null && thuHo?.laLuatMoi()) byId("hinh-thuc-cho").hidden = false; // số nhờ thu hộ vừa về 0 vì hết chọn được check-in: câu báo không được nằm trong khối ẩn
  anHienDatCoc();
  anHienCheckin();
}
for (const v of ["PREPAID", "CREDIT", "TRA_LUC_CHECKIN"]) {
  oHinhThuc(v).addEventListener("change", () => { daChonHinhThuc = true; hinhThucMuon = hinhThucChon(); checkinMuon = oHinhThuc("TRA_LUC_CHECKIN").checked; byId("tra-sau-bao").hidden = true; thuHo?.vuaBam(); anHienDatCoc(); anHienCheckin(); });
}
void napTraSau();
if (khoiBenDat.kieu === "chi-doc") {
  bookerPicker.tat();
  const dongBen = { el: dongBenDatChiDoc(khoiBenDat.benDat) };
  const khoiTuCach = h("div", { id: "tu-cach-khoi" });
  if (cheDoTC === "chon") {
    const oTuCach = h("select", { class: "o", id: "tu-cach", "aria-label": "Tư cách" },
      ...tuCachDs.map((t) => h("option", { value: t.partyId, selected: t.partyId === tuCachChon?.partyId }, nhanMucTuCach(t)))) as HTMLSelectElement;
    oTuCach.addEventListener("change", () => {
      const moi = tuCachDs.find((t) => t.partyId === oTuCach.value);
      if (!moi) return;
      tuCachChon = moi;
      guiDonKhiLuu = holdsPartner(staff) && !laTuCachThanhVien(moi);
      recompute();
      luuTuCachCuoi(moi.partyId);
      khoiBenDat = { kieu: "chi-doc", benDat: { partyId: moi.partyId, ten: moi.ten } };
      const moiEl = dongBenDatChiDoc(khoiBenDat.benDat);
      dongBen.el.replaceWith(moiEl);
      dongBen.el = moiEl;
      void napTraSau(); // Trả sau theo bên đặt mới
    });
    khoiTuCach.append(h("label", { class: "dk-o" }, h("span", { class: "nhan" }, "Tư cách"), oTuCach));
  }
  khoiTuCach.append(dongBen.el);
  bookerPicker.root.replaceWith(khoiTuCach);
  datTuCachTheoDon = (o) => {
    // Sửa đơn đã lập: tư cách là của đơn, không đổi được — ô chọn đứng đúng tư cách của đơn và khoá.
    const t = tuCachDs.find((x) => x.partyId === o.bookerPartyId);
    if (!t) return;
    tuCachChon = t;
    khoiBenDat = { kieu: "chi-doc", benDat: { partyId: t.partyId, ten: t.ten } };
    const moiEl = dongBenDatChiDoc(khoiBenDat.benDat);
    dongBen.el.replaceWith(moiEl);
    dongBen.el = moiEl;
    const o2 = document.getElementById("tu-cach") as HTMLSelectElement | null;
    if (o2) { o2.value = t.partyId; o2.disabled = true; }
  };
  datNhanKhach(true); // bên đặt là đối tác (máy chủ ép): hai ô khách là của người đi tour
} else if (khoiBenDat.kieu === "tra-sdt-va-dat-qua") {
  // ADR-0250 lát B: MỘT ô «Đối tác *» ở hàng đầu khối Khách hàng thay công tắc «Đơn của», khung «Đúng, qua …», nút «Điền thông tin đối tác» và ô tra hồ sơ khách theo SĐT.
  bookerPicker.tat();
  bookerPicker.root.remove();
  oDt = oDoiTac({ ten: field("customerName") as HTMLInputElement, so: field("customerPhone") as HTMLInputElement, xemHoSo: canNv(staff, "party.view"), theoSo: traDoiTacTheoSo(staff), onDoi: () => void napTraSau() });
  byId("don-cua-slot").append(oDt.root);
  datNhanKhach(true); // hai ô khách là của người đi tour
}
// ADR-0243 Đ3: khối «Bạn trả Công ty (dự kiến)» — tài khoản giữ quyền Đối tác (hỏi danh tính; máy chủ quyết ai thấy số, 404 ⇒ khối ẩn) khi LẬP đơn mới. R11 của điều phối: sửa nháp
// không gửi `tuCach` nên máy chủ sẽ tính theo tư cách mặc định, có thể lệch trang đơn. Thân = `services`, `tuCach` của chính `collect()` (không tác dụng phụ — `chupForm` cũng gọi);
// không gọi (khối ẩn lặng lẽ) theo MỘT hàm `khongGoiTinhThu` (vòng sửa 1, R13): chưa có dịch vụ; còn phải chọn tư cách; đang lập với tư cách thành viên (cùng hàm ẩn nút «Gửi
// đơn»); tài khoản thiếu vai trò (cùng điều kiện dải báo ở khối Khách hàng). Máy chủ kiểm thân trước khi trả 404, nên không chặn ở đây thì form điền dở hiện câu «chưa tính được».
if (holdsPartner(staff) && !editId) {
  tinhThu = taoKhoiTinhThu({
    layThan: () => {
      if (khongGoiTinhThu({ soDichVu: entries.length, cheDoTC, tuCachChon, staff, benDatCuaToi: benDatCuaToi() })) return null;
      const { services, tuCach, diemDen } = collect() as OrderInput; // ADR-0253: tính thử kiểm cùng luật «một đơn một điểm đến» ⇒ mang điểm đến của form
      return { services, tuCach, ...(diemDen ? { diemDen } : {}) };
    },
    noiVe: [byId("tinh-thu-tom-tat"), byId("tinh-thu-chi-tiet")],
    sauKhiVe: (k) => {
      khoiTinhThuGanNhat = k;
      datHangPhiCu(); // KHÔNG gọi recompute(): recompute() gọi capNhat() ⇒ lại gọi máy chủ, thành vòng không dứt
    },
  });
}
// R-P15: mốc cho biểu mẫu chưa lưu — chỉ người được lập đơn (máy chủ hỏi order.create). Lỗi / chưa có chính sách (503) → không cảnh báo; máy chủ vẫn chặn lúc xác nhận.
const layMoc = can(staff, "order.create")
  ? api<Api.MocToiThieuResponse>("/api/orders/moc-toi-thieu").then((r) => r.mocToiThieuPhut, () => null)
  : Promise.resolve(null);
// Khối "Người phụ trách": chỉ lập đơn mới, chỉ ai máy chủ cho chọn (Thực tập, Đối tác thuần: khối KHÔNG hiện — không phải hiện rồi báo lỗi).
canPickHandler = !editId && mayPickHandlerOnCreate(staff);
// Khối «Người phụ trách» (mời Bán hàng): mọi người giữ ô mời (kể cả Đối tác, Thực tập); sửa nháp thì khối hiện lại khi tải được đơn (`loadOrder`).
// H1 (chủ đổi một phần ADR-0142 mục (b) ngày 20/11/2026, mức giao diện): form của tài khoản Đối tác không còn khối này — đơn vào thẳng «Chờ Bán hàng nhận». Quyền ở máy chủ giữ nguyên;
// sửa nháp cũ đã có lời mời thì lời mời được giữ (không gửi khoá `banHangMoiStaffId`).
const banHangAn = !canNv(staff, "dispatch.sales.invitees") || formGon;
if (!banHangAn && !editId) {
  banHangEl.hidden = false;
  renderBanHang();
}
thanhBuoc.an("phu-trach", !canPickHandler); // bước "Phụ trách" chỉ có khi khối người phụ trách có (lập đơn mới, người lập chọn được)
if (canPickHandler) {
  ownerEl.hidden = false;
  renderOwner();
}
// "Sử dụng thông tin của tôi": điền tên + SĐT của tài khoản đang đăng nhập (hồ sơ tài khoản chưa có email nên ô Email không đổi).
// Bắn "input" để ô hồ sơ khách (booker-picker) tra lại theo SĐT mới như khi gõ tay.
byId("use-mine").addEventListener("click", () => {
  for (const [id, value] of [["customerName", staff.fullName], ["customerPhone", staff.phone]] as const) {
    const el = field(id);
    el.value = value;
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }
});
// ADR-0047 Phần B: điểm danh mục cho ô Nơi đón / Nơi trả (cổng staff — mọi tài khoản) và mẫu chặng theo dịch vụ (chỉ người lập đơn). Lỗi → rỗng.
const layDiem = api<Api.LocationListResponse>("/api/locations").then(
  (r) => ({
    diem: r.locations.filter((l) => l.active).map((l): DiemChon => ({ id: l.id, nhan: `${l.name} · ${l.locationTypeName.toLowerCase()}`, sanBay: l.locationTypeCode === "AIRPORT", diemDen: l.diemDen })),
    nhanh: diemChonNhanh(r.locations),
    ds: r.locations,
  }),
  () => ({ diem: [] as DiemChon[], nhanh: [] as DiemNhanh[], ds: [] as Api.LocationDto[] }),
);
const layMau = can(staff, "order.create")
  ? api<Api.MauChangFormResponse>("/api/van-chuyen/mau-chang").then((r) => new Map(Object.entries(r.mauChang)), () => new Map<string, MauChang>())
  : Promise.resolve(new Map<string, MauChang>());
// ADR-0061: công tắc nhập tay — chỉ người lập đơn hỏi (máy chủ hỏi order.create; Kế toán, chỉ-HDV không gọi). Trước loadOrder: thẻ nhập tay đã lưu dựng theo cờ này.
// Gọi song song với danh mục; chờ kết quả ngay sau danh mục (vẫn trước loadOrder).
const layNhapTay = can(staff, "order.create")
  ? api<Api.NhapTayResponse>("/api/cai-dat/nhap-tay").then((r) => r.duocDung, () => false)
  : Promise.resolve(false);
// ADR-0033: danh mục cho form chỉ dành cho người được lập đơn — máy chủ trả 403 cho tài khoản không có `order.create` (Kế toán), nên không gọi
// (gọi thì hiện thêm "Không tải được danh mục dịch vụ — tải lại trang…", lời khuyên sai vì tải lại không giúp gì). Hôm nay mọi mã có `order.modify`
// đều có `order.create`; ai sửa đơn mà không được lập đơn thì thẻ đã lưu hiện ở dạng khoá như khi mất danh mục (xem `loadCatalog`).
// Điểm + mẫu chặng TRƯỚC khi danh mục hiện ra ô chọn: chọn dịch vụ sớm mà mẫu chưa về thì mất chặng tạo sẵn (M6) — kịch bản 9b bắt được.
// ADR-0134 Đ5: bộ khung giờ đón (chỉ người lập đơn — máy chủ hỏi order.create). Lỗi → giữ bộ mặc định.
const layKhung = can(staff, "order.create") && !formGon // form gọn của Đối tác (ADR-0154 Đ1.1) không còn hàng khung giờ: không cần bộ khung
  ? api<Api.KhungGioDonResponse>("/api/cai-dat/khung-gio-don").then((r) => ({ khung: r.khung, luuY: r.luuY }), () => khungGio)
  : Promise.resolve(khungGio);
// ADR-0154 Đ2.2: chỉ tài khoản giữ quyền Đối tác mới có thể bị áp công tắc (`apCongTacAnKhach` ⊂ `holdsPartner`) nên người khác không hỏi. Lỗi mạng → không ẩn (máy chủ vẫn quyết lại ở lần lưu).
const layAnKhach = formGon ? docCongTacAnKhach() : Promise.resolve(null);
// ADR-0221 Đ2: cùng lý do — `apChoToi` chỉ đúng cho tài khoản giữ quyền Đối tác nên người khác không hỏi. Lỗi mạng → không ẩn (form như cũ; máy chủ vẫn quyết lại ở lần lưu).
const layNoiDon = formGon ? docCongTacNoiDon() : Promise.resolve(null);
const layDs = formGon ? docCongTacDs() : Promise.resolve(null); // ADR-0228 Đ1: cùng lý do (chỉ Đối tác thuần bị áp)
const layChinhSach = taiChinhSach(); // ADR-0194: gửi song song
// ADR-0214 (Task 6): công tắc phí đưa đón — chỉ người lập đơn (máy chủ hỏi order.create). Lỗi → coi như chưa áp (không ô chọn, không gửi khoá; máy chủ vẫn chặn lúc xác nhận).
const layPhiAp = can(staff, "order.create") ? api<Api.PhiDonApResponse>("/api/orders/phi-don-ap").then((r) => r.dangAp, () => false) : Promise.resolve(false);
const [viTri, mauVe, khungVe, anKhachMay, phiApMay, noiDonMay, anDsMay] = await Promise.all([layDiem, layMau, layKhung, layAnKhach, layPhiAp, layNoiDon, layDs]);
khongNhapNoiDon = noiDonMay === true; // TRƯỚC khi dựng thẻ: khối Đưa đón hỏi cờ này lúc dựng
phiDangAp = phiApMay;
chinhSach = await layChinhSach; // ADR-0194: trước khi dựng khối / nạp đơn; lỗi tải đã thành mặc định đầy đủ
datAnKhach(anKhachMay === true);
datAnDs(anDsMay === true);
diem = viTri.diem;
diemNhanh = viTri.nhanh;
diemTho = { diem: viTri.diem, ds: viTri.ds };
mauChang = mauVe;
khungGio = khungVe; // điểm đến mặc định; form của điểm đến khác nạp lại ngay dưới (ADR-0254 Đ1.4)
if (can(staff, "order.create")) await loadCatalog(); // trước loadOrder: thẻ đã lưu cần danh mục hiện tại để biết còn đổi số khách được không
if (thamSoDiemDen(dd.giaTri, dd.macDinh) !== "") await napKhungGio(); // ADR-0254 Đ1.4: form (nháp, lựa chọn nhớ) mang điểm đến khác mặc định ⇒ khung của điểm đến đó
if (thamSoDiemDen(dd.giaTri, dd.macDinh) !== "") await napPhiAp(); // ADR-0254 Đ2.6: cùng lý do — phí đang áp theo ngày của điểm đến đó
duocNhapTay = await layNhapTay;
addManualBtn.hidden = !duocNhapTay;
picker.setNhapTay(duocNhapTay);
if (editId) {
  byId("form-title").textContent = "Sửa đơn";
  setBarTitle("Sửa đơn");
  await loadOrder();
} else if (!can(staff, "order.create")) {
  // ADR-0007: kế toán xem được đơn nhưng không lập đơn; nút "Đơn mới" đã ẩn, đây là lớp chặn khi mở thẳng đường dẫn. Khuôn «không có quyền» chung (đợt A).
  khoaToanTrang({ trangDau: homeRedirect(staff) ?? "/" });
} else {
  // Lập đơn mới: người lập là chủ đơn (phạm vi "own").
  suaSoVe = can(staff, "order.trip.edit", { ownerId: staff.id, assigned: false });
  if (!anDs && can(staff, "order.passenger.write", { ownerId: staff.id, assigned: false })) dungKhoiKhach([]); // công tắc danh sách hành khách đang áp (ADR-0228 Đ1): không dựng khối Hành khách
}
if (banChup) {
  const kq = quyetKhoiPhuc(banChup, staff.id, Date.now(), editId, orderUpdatedAt); // sửa đơn: `orderUpdatedAt` = updatedAt máy chủ vừa trả (fill trong loadOrder)
  xoaNhapTam();
  if (kq.lam === "dien" && !formLocked) {
    try {
      await apBanChup(kq.o as unknown as GiaTriForm);
    } catch {
      // bản chụp sai dạng: bỏ, form giữ như vừa nạp
    }
  }
}
donDaNap = true; // nháp (nếu có) đã nạp xong, kể cả bên đặt
void napTraSau();
mocPhut = await layMoc;
{
  // Dòng báo nằm DƯỚI cả hàng ba ô Thanh toán (không trong cột hẹp của ô giảm giá — ở máy tính từng xuống 3 hàng), ô trỏ tới nó cho trình đọc màn hình.
  const discountEl = field("discount") as HTMLInputElement;
  const datHint = (cau: string): HTMLElement => {
    const hint = h("p", { class: "muted", id: "discount-hint" }, cau);
    discountEl.setAttribute("aria-describedby", hint.id);
    // H1: form Đối tác — câu giải thích nằm đầu khối gập «Giải thích giảm giá, đặt cọc». NGOẠI LỆ: ô đang bị KHOÁ thì câu là LÝ DO khoá («Chỉ giảm được trên đơn bạn hưởng hoa hồng.»),
    // phải hiện ngay dưới ô — không giấu lý do của một ô không gõ được.
    if (gapGiaiThich && !discountEl.readOnly) gapGiaiThich.than.prepend(hint);
    else (discountEl.closest("label") ?? discountEl).after(hint); // đặc tả 2026-11-20: câu giải thích nằm NGAY DƯỚI ô của nó (hàng nay hai cột, đủ rộng — trước là ba cột nên phải đặt dưới cả hàng)
    return hint;
  };
  let hint: HTMLElement | null = null;
  if (retailOnly) {
    // Sổ đại lý đợt 2 (Task 7 → Task 12): Đối tác ĐƯỢC HƯỞNG giảm được tới hoa hồng của đơn ⇒ ô mở; Đối tác không hưởng trần 0 ⇒ khoá; Thực tập trần 0 ⇒ BỎ ô khỏi màn (ADR-0295 Đ-B: ô luôn khoá là thông tin thừa; máy chủ vẫn chặn) (đơn cũ đã lưu giảm giá > 0
    // thì vẫn để sửa được — đưa về 0). Luật chọn ở src/shared/ben-kia-hien-thi.ts; máy chủ kiểm lại khi lưu.
    const o = oGiamGiaChiGiaDanhMuc({ laDoiTac: holdsPartner(staff), laThucTap: holdsIntern(staff), duocHuong: benDatCuaToi() != null });
    discountEl.readOnly = o.khoa && num("discount") === 0;
    if (o.an && discountEl.readOnly) discountEl.closest<HTMLElement>(".o-kem-goi-y")!.hidden = true;
    else hint = datHint(o.cau);
  }
  // Việc 5 (b1): form Đối tác không còn ô đặt cọc ⇒ khối gập chỉ còn câu giảm giá; câu đó nằm dưới ô (ô khoá) thì khối gập trống — ẩn luôn nút, không để nút mở ra khoảng trống.
  if (gapGiaiThich) gapGiaiThich.nut.hidden = !coODatCoc && !gapGiaiThich.than.querySelector("#discount-hint");
  // Sửa đơn đã lưu có người hưởng: câu trần «Giảm tối đa X ₫ (bằng hoa hồng của đơn).» theo tổng hoa hồng máy chủ tính (GET …/thuong-mai — cùng ô order.terms.view của khối
  // Phần đối tác). Tổng null (còn dịch vụ thiếu mức) ⇒ không đoán số; đơn mới chưa lưu ⇒ không câu — máy chủ báo đúng câu đó khi lưu vượt trần (400).
  if (editId && !(retailOnly && discountEl.readOnly) && coXemPhanDoiTac(staff, { staffId: staff.id })) {
    void api<Api.ThuongMaiResponse>(`/api/orders/${encodeURIComponent(editId)}/thuong-mai`).then((r) => {
      const coHuong = "vanPhong" in r ? r.vanPhong.nguoiHuong !== null : benDatCuaToi() != null;
      // ADR-0161 Đ5: trần = tổng hoa hồng TÍNH VÀO TRẦN (dịch vụ có hoa hồng vượt thành tiền tính 0), tính từ từng dòng máy chủ trả — cùng luật với kiểm của máy chủ lúc lưu.
      const dong = "vanPhong" in r ? r.vanPhong.dong : r.doiTac.dong;
      const cau = coHuong ? cauTranGiamGiaForm(tongTinhTran(dong), dong.some(dongVuotThanhTien), holdsPartner(staff)) : null;
      if (!cau) return;
      if (hint) hint.textContent = cau;
      else datHint(cau);
    }).catch(() => undefined);
  }
}
recompute();

// Bảng tin (ADR-0022, TD-3): trang này KHÔNG BAO GIỜ tự tải lại (sẽ xoá những gì người dùng đang nhập). Chỉ khi đang SỬA đơn `editId` mà có tin về đúng đơn đó
// thì hiện dải báo; khoá lạc quan `stale` ở máy chủ vẫn là lưới thật khi bấm Lưu. Lập đơn mới (không có `editId`) thì không làm gì. Không đè lên một dải báo
// đang hiện (lỗi lưu/khoá form) và không hiện lúc chính tab này đang lưu hoặc vừa ghi đơn này.
if (editId) {
  window.addEventListener("don-thay-doi", (ev) => {
    if (!suKienVeDon((ev as CustomEvent<SuKienDon[]>).detail, editId)) return;
    if (formLocked || saving || vuaLamBoiTabNay(editId) || !saveErrorEl.hidden) return;
    renderBanner(saveErrorEl, banner("warning", "Đơn vừa được người khác cập nhật — lưu sẽ báo lỗi, hãy mở lại đơn"));
  });
}
