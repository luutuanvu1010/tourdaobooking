import { ApiError, api, type Api, type OrderSummary, type Staff } from "./api";
import { hoiXacNhan, moBangTruot } from "./bang-truot";
import { hienBaoNgan } from "./toast";
import { byId, h, replaceChildren, type Child } from "./dom";
import { oMaDon } from "./o-ma-don";
import { chuMaDon } from "../src/shared/thung-rac";
import { initials, ngayNganHomNay, paxCountsShort, vnd, vndShort } from "./format";
import { helpHasNews } from "./help-seen";
import { icon, type IconName } from "./icons";
import { taoBoLamMoi } from "./lam-moi-logic";
import { goiSom } from "./goi-som";
import { layKhungNho } from "./khung-nho";
import { feedbackBadge, initShell } from "./shell";
import { demSapHetHan, layDanhSachSapHet } from "./vc-dem";
import { canSeeReviewAlerts, reviewAlerts, type ReviewAlerts } from "../src/shared/dashboard-review";
import { NGAY_NHAC_DOI_CHIEU_HIEN_THI, tieuDeDemDoiChieu } from "../src/shared/doi-chieu-hien-thi";
import { coKhoiThuTruoc, danhSachThuTruoc, dongThuTruoc } from "../src/shared/thu-truoc-hien-thi";
import { coKhoiChoDoiChieu, nhanKhoanDoiChieu, nutXacNhanDoiChieu } from "../src/shared/ben-kia-hien-thi";
import { PERMISSION_LABEL, can, holdsPartner } from "../src/shared/permissions";
import { homeRedirect } from "../src/shared/start-page";
import { conLai, dongThoiGian, loiChao, phutVN, type LoaiChuyen } from "../src/shared/trang-chu-may-tinh";
import { loiTatMayTinh, luoiDienThoai, mauO, nhomMayTinh, type KhoaO, type LuoiTrangChu, type OChucNang } from "../src/shared/trang-chu-o";
import { vnToday } from "../src/shared/vn-date";
import { cauTomTatViec, coOSoCuaToi, KHOA_PHAM_VI, nguonCanTai, soTuKetQua, soXemLai, trangChuQuanTri, viecCuaBan, type NguonSo, type TheViec } from "../src/shared/viec-cua-ban";
import { viecGap } from "../src/shared/viec-gap";
import { NHAN_PHAM_VI, PHAM_VI_O_TRANG_CHU, type PhamVi } from "../src/shared/pham-vi-so";

const SHORT_WEEKDAY = ["CN", "T2", "T3", "T4", "T5", "T6", "T7"]; // chỉ số = Date.getUTCDay() (0 = Chủ nhật)
const FULL_WEEKDAY = ["Chủ nhật", "Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy"];
/** "2026-09-24" → chỉ số thứ trong tuần (0 = Chủ nhật). Chuỗi ngày thuần (không giờ) nên đọc bằng UTC, không lệch múi giờ thiết bị — cùng cách `addDays`/`isISODate` đang dùng. */
const weekdayOf = (isoDate: string): number => new Date(`${isoDate}T00:00:00Z`).getUTCDay();

/**
 * Biểu đồ cột "Doanh thu của tôi" (Đợt D Task 2) — 7 cột T2…CN, dựng bằng `h()` (không thư viện ngoài). Từ bản vẽ máy tính v2 (2026-10-02) nằm trong ô
 * "Doanh thu của tôi" của thẻ số liệu máy tính (#dash-so-mt); nhãn ngày HÔM NAY tô màu chính (bản vẽ). Điện thoại không có biểu đồ (thẻ #dash-so riêng).
 * Chiều cao theo % so với ngày cao nhất; sàn 4% cho ngày 0 đ để cột vẫn thấy được (không biến mất).
 * Tô đậm `--c-primary`: NGÀY ĐÃ QUA + HÔM NAY (`d.date <= today`), ngày CHƯA TỚI để nhạt — quyết định chốt của chủ dự
 * án sau vòng kiểm Task 2 (`docs/superpowers/specs/2026-09-23-trang-chu-moi-quyet-dinh.md` mục 7, câu 7). LƯU Ý LỊCH
 * SỬ: bản trước tô đậm theo VỊ TRÍ (hai cột cuối T7/CN, đúng pixel ảnh mẫu — người kiểm độc lập đã đo xác nhận), vì
 * ảnh mẫu tình cờ vẽ vào đúng Chủ nhật nên hai cột cuối trong mẫu ĐỒNG THỜI là "hôm qua + hôm nay". Ảnh chụp thật hôm
 * Thứ Tư lộ sai: quy tắc vị trí tô đậm 2 ngày CHƯA TỚI (0 đ) trong khi ngày có tiền thật (hôm nay) lại nhạt. Đừng
 * quay lại `i >= 5`.
 * Máy đọc màn hình: các cột (`aria-hidden`) không mang nghĩa; thay bằng MỘT bảng `.visually-hidden` liệt kê đủ 7 ngày.
 * Mọi ngày đều 0 đ → không vẽ gì (`null`): bản vẽ 05/12 (TC-11) bỏ câu «Chưa có đơn nào tuần này» vì dòng phụ của thẻ đã nói «0 đơn».
 * Thẻ được dựng lại từ đầu mỗi lần vẽ (`replaceChildren`), nên không có biểu đồ cũ nào phải dọn.
 */
function revenueChart(daily: readonly { date: string; total: number }[]): HTMLElement | null {
  const max = Math.max(0, ...daily.map((d) => d.total));
  if (max === 0) return null;
  const today = vnToday(new Date()); // giờ Việt Nam — cùng hàm/quy ước server dùng, tránh lệch ngày 00:00–07:00 giờ VN
  const bars = daily.map((d) => {
    const pct = Math.max(Math.round((d.total / max) * 100), 4);
    const isDark = d.date <= today; // ngày ĐÃ QUA hoặc HÔM NAY — so sánh chuỗi "YYYY-MM-DD" đúng thứ tự thời gian
    // Mỗi cột bọc trong một ô (`.dash-chart-cot`) để cột đặt tuyệt đối theo chiều cao ô — biểu đồ giãn theo thẻ (Phương án A) mà chiều cao % vẫn đúng, không phụ thuộc chiều cao khai sẵn.
    return h("span", { class: "dash-chart-cot", "aria-hidden": "true" }, h("span", { class: isDark ? "dash-chart-bar dash-chart-bar-dark" : "dash-chart-bar", style: `height:${pct}%` }));
  });
  const labels = daily.map((d) => h("span", { class: d.date === today ? "dash-chart-nay" : null }, SHORT_WEEKDAY[weekdayOf(d.date)]));
  const rows = daily.map((d) => h("tr", null, h("th", { scope: "row" }, FULL_WEEKDAY[weekdayOf(d.date)]), h("td", null, vnd(d.total))));
  return h(
    "div",
    { class: "dash-revenue-chart" },
    h("div", { class: "dash-chart-bars" }, ...bars),
    h("div", { class: "dash-chart-labels" }, ...labels),
    h("table", { class: "visually-hidden" }, h("caption", null, "Doanh thu từng ngày trong tuần"), h("tbody", null, ...rows)),
  );
}

/**
 * Một ô của thẻ số liệu MÁY TÍNH — nhãn, số lớn, dòng phụ; bấm → Đơn hàng. Bản vẽ 05/12 (TC-11): phạm vi nằm NGAY TRONG chữ nhãn («Doanh thu của tôi · tuần này»),
 * không còn viên phạm vi riêng và biểu tượng; máy vẫn đọc phạm vi ở `data-pham-vi` của nhãn (bảng chung `PHAM_VI_O_TRANG_CHU`). `lopO`: chỗ của ô trong lưới.
 * `ben`: phần đứng dưới chữ (biểu đồ tuần của ô Doanh thu). Số đầy đủ ("12.500.000 ₫"), khác thẻ điện thoại (#dash-so).
 */
function oSoMayTinh(lopO: string, nhan: string, phamVi: PhamVi, giaTri: string, phu: string, tuyChon: { lop?: string; ben?: Child } = {}): HTMLElement {
  return h(
    "a",
    { class: `dash-smt-o ${lopO}`, href: "/orders" },
    h(
      "span",
      { class: "dash-smt-chu" },
      h("span", { class: "dash-smt-nhan", "data-pham-vi": phamVi }, nhan),
      h("span", { class: tuyChon.lop ? `dash-smt-gt ${tuyChon.lop}` : "dash-smt-gt" }, giaTri),
      h("span", { class: "dash-smt-phu" }, phu),
    ),
    tuyChon.ben,
  );
}

/**
 * Thẻ số liệu máy tính: từ bản "Menu máy tính theo việc" (15/10) chỉ còn MỘT ô "Doanh thu của tôi" (tuần; biểu đồ dưới số khi có tiền). Ba ô cũ (Còn thiếu tiền, Chờ xác nhận,
 * Chưa phụ trách) nay là thẻ trong khối "Việc của bạn" (renderViec) — cùng số, lấy từ cùng nguồn. Điện thoại: #dash-so bốn ô, hoặc hai ô với người không lập được đơn (renderSoDienThoai, `coOSoCuaToi`).
 * Số đầy đủ ("12.500.000 ₫"). Phạm vi "Của tôi" nằm trong chữ nhãn, khoá phạm vi lấy từ bảng chung `PHAM_VI_O_TRANG_CHU` (src/shared/pham-vi-so.ts).
 */
function renderSoMayTinh(staff: Staff, data: Api.DashboardResponse): void {
  const rev = data.revenueWeek;
  // Ô duy nhất của thẻ là «Doanh thu của tôi»: người không lập được đơn (Kế toán…) luôn 0 ⇒ ẩn cả thẻ (chủ 28/10). Cột hẹp khi đó chỉ còn «Đơn đi».
  const the = byId("dash-so-mt");
  // Trang chủ của Quản trị (đặc tả 2026-12-19-trang-chu-quan-tri-bo-thong-ke): không còn phần thống kê.
  the.hidden = !coOSoCuaToi(staff) || trangChuQuanTri(staff);
  if (the.hidden) {
    replaceChildren(the);
    return;
  }
  replaceChildren(
    the,
    oSoMayTinh("dash-smt-o-dt", "Doanh thu của tôi · tuần này", PHAM_VI_O_TRANG_CHU.doanhThu, vnd(rev.total), `${ngayNganHomNay(rev.from)}–${ngayNganHomNay(rev.to)} · ${rev.count} đơn`, {
      lop: "dash-smt-doanh-thu", ben: revenueChart(rev.daily),
    }),
  );
}

/**
 * Một dòng "Chuyến đón hôm nay". CẢNH BÁO (kiểm độc lập Task 1): `serviceNames[0]` là dịch vụ có sort_order NHỎ NHẤT của đơn, còn `trip`
 * (giờ + nơi đón) lấy theo dịch vụ QUYẾT ĐỊNH đơn thuộc "hôm nay" (ngày đón sớm nhất) — CÓ THỂ LÀ HAI DỊCH VỤ KHÁC NHAU.
 * Vì vậy giờ đón VÀ nơi đón (cùng đến từ dịch vụ quyết định) LUÔN đứng CHUNG một cụm bên trái (`.dash-today-when`); tên dịch vụ
 * (`serviceNames[0]`, có thể là dịch vụ khác) chỉ xuất hiện ở dòng phụ bên phải cùng SĐT, KHÔNG bao giờ đứng cạnh nơi đón — tránh gợi ý
 * sai rằng nơi đón đó thuộc về dịch vụ được nêu tên. Đừng gộp lại "cho gọn": hai cụm cố ý tách theo hai nguồn dữ liệu khác nhau.
 *
 * Đợt D Task 1 (đúng mockup điện thoại): ở khổ ≤639px KHÔNG đủ chỗ cho SĐT + cụm giờ/nơi đón riêng, nên dòng phụ đổi thành
 * "nơi đón · tên dịch vụ" và `.dash-today-place` trong `.dash-today-when` ẩn đi (CSS `display:none`, không phải kỹ thuật ẩn-cho-mắt —
 * tránh trình đọc màn hình đọc nơi đón hai lần). Đây CHỈ là chỗ HIỂN THỊ khác nhau theo khổ màn hình, dữ liệu nguồn vẫn luôn là
 * `o.trip.pickupPlace` (không suy ra từ `serviceNames`) — nguyên tắc "nơi đón không thuộc dịch vụ được nêu tên" vẫn giữ nguyên ở tầng dữ liệu;
 * chỉ khác là bản rút gọn buộc phải đặt hai cụm cạnh nhau trên cùng một dòng vì máy hẹp, không còn hai cụm tách biệt như bản đầy đủ.
 *
 * Fix round 2 (quyết định chủ dự án 2026-09-23, `docs/superpowers/specs/2026-09-23-trang-chu-moi-quyet-dinh.md` mục 5): dòng phụ rút gọn
 * ở trên bỏ SĐT nên khổ điện thoại MẤT thao tác gọi khách — chủ chốt GIỮ LẠI nút gọi dù lệch bản mẫu. Thêm `.dash-today-call`
 * (chỉ hiện ở ≤639px, cùng cơ chế `.lbl-short`) trong cụm tiền bên phải — tái dùng ĐÚNG kỹ thuật gọi đã có (span + onclick +
 * `tel:`, giống `.order-row-phone` ở `web/orders.ts`), không đổi bố cục ba cụm khi/tên/tiền hiện có.
 */
function todayRow(o: OrderSummary, tien: { conLai: number } | undefined, loai: LoaiChuyen | null = null, conLaiPhut: number | null = null, noDt?: { no: number; nhan: string }): HTMLElement {
  const nd = noDt ? { nhan: noDt.nhan, soTien: Math.abs(noDt.no) } : null; // ADR-0226: đơn đối tác của Kế toán thuần — số nợ (nhãn do máy chủ chọn) thay cho số bán lẻ
  const time = o.trip.pickupTime ?? "—";
  const pax = paxCountsShort(o.pax);
  const serviceLine = o.serviceNames.length === 0 ? "—" : o.serviceNames.length === 1 ? o.serviceNames[0] : `${o.serviceNames[0]} +${o.serviceNames.length - 1} dịch vụ`;
  const mobileSubText = o.trip.pickupPlace ? `${o.trip.pickupPlace} · ${serviceLine}` : serviceLine;
  const sub: Child[] = [
    h(
      "span",
      { class: "lbl-full" },
      h(
        "span",
        { class: "order-row-phone icon-label", onclick: (e: Event) => { e.preventDefault(); e.stopPropagation(); location.href = `tel:${o.customerPhone}`; } },
        icon("handset", 16),
        o.customerPhone,
      ),
      // Hai cụm riêng (bản vẽ máy tính v2: số gọi được + "· dịch vụ", xuống dòng giữa hai cụm khi hẹp).
      h("span", { class: "dash-today-dv" }, `· ${serviceLine}`),
    ),
    h("span", { class: "lbl-short" }, mobileSubText),
  ];
  // Phương án A: bảng thẳng cột — cột 1 chỉ có GIỜ; nơi đón đứng ở cột giữa, DƯỚI tên khách và TÁCH dòng với tên dịch vụ (vẫn không gợi ý nơi đón thuộc dịch vụ được nêu tên — xem chú thích đầu hàm).
  // Điện thoại: `.dash-today-place` ẩn bằng CSS (nơi đón đã nằm trong dòng phụ rút gọn), nên đổi chỗ phần tử này không đổi hình điện thoại.
  const when: Child[] = [h("span", { class: "dash-today-time" }, time)];
  const noiDon: Child = o.trip.pickupPlace ? h("span", { class: "dash-today-place icon-label" }, icon("pin", 14), o.trip.pickupPlace) : false;
  // Máy tính (bản vẽ v2): chuyến SẮP TỚI nền nhạt + viên "Sắp tới · còn N phút"; chuyến ĐÃ QUA giờ xám. Điện thoại không đổi (hai lớp chỉ có kiểu ở khổ ≥641px).
  const lop = loai === "toi" ? "dash-today-row is-toi" : loai === "qua" ? "dash-today-row is-qua" : "dash-today-row";
  return h(
    "a",
    { class: lop, href: `/order?id=${encodeURIComponent(o.id)}` },
    h("span", { class: "dash-today-when" }, ...when),
    h(
      "span",
      { class: "dash-today-main" },
      // Số khách trong span riêng: chữ nhạt hơn tên, dạng rút gọn "2NL 1TE" — cả hai bản vẽ (điện thoại 1a, máy tính v2).
      h("span", { class: "dash-today-name" }, o.customerName, pax ? h("span", { class: "dash-today-pax" }, ` · ${pax}`) : false),
      noiDon,
      h("span", { class: "muted dash-today-sub" }, ...sub),
      loai === "toi" && conLaiPhut !== null && h("span", { class: "dash-sap-toi" }, icon("clock", 14), `Sắp tới · ${conLai(conLaiPhut)}`),
    ),
    h(
      "span",
      { class: "dash-today-money" },
      // Sổ tiền lượt 1: "còn lại" là số của billing (`POST /api/ledger/balances`); chưa tải được → "—", không đoán.
      // Còn tiền → số + "còn lại" nhỏ bên dưới; đủ tiền → viên thuốc xanh "Đủ tiền" thay cho "0 ₫" (cả hai bản vẽ: điện thoại 1a, máy tính v2 — máy tính có dấu ✓).
      tien === undefined && !nd && h("b", null, "—"),
      nd && h("b", { class: noDt!.no > 0 ? "money-due" : "money-ok" }, h("span", { class: "lbl-full" }, vnd(nd.soTien)), h("span", { class: "lbl-short" }, `${vndShort(nd.soTien)} ₫`)),
      nd && h("span", { class: "muted dash-con-lai-mt" }, nd.nhan),
      tien && tien.conLai > 0 && h("b", { class: "money-due" }, h("span", { class: "lbl-full" }, vnd(tien.conLai)), h("span", { class: "lbl-short" }, `${vndShort(tien.conLai)} ₫`)),
      tien && tien.conLai > 0 && h("span", { class: "muted lbl-full dash-con-lai-mt" }, "còn lại"),
      tien && tien.conLai > 0 && h("span", { class: "muted lbl-short dash-con-lai" }, "còn lại"),
      tien && tien.conLai === 0 && h("span", { class: "lbl-full dash-du-tien-mt" }, icon("check", 14), "Đủ tiền"),
      tien && tien.conLai === 0 && h("span", { class: "huy-hieu lbl-short dash-du-tien", "data-tong": "la" }, icon("check", 14), "Đủ tiền"),
      h(
        "span",
        { class: "dash-today-call lbl-short", "aria-label": `Gọi ${o.customerPhone}`, onclick: (e: Event) => { e.preventDefault(); e.stopPropagation(); location.href = `tel:${o.customerPhone}`; } },
        icon("handset", 16),
        "Gọi",
      ),
    ),
  );
}

/** Ba ngày của khối "Chuyến đón" (góp ý YC-0007 — chủ chọn cách A 30/9: một khối, ba nút chuyển ngày; cùng người xem, cùng dòng như hôm nay). */
const NGAY_DON = [
  { khoa: "today", nhan: "Hôm nay", trong: "Không có đơn nào đi hôm nay." },
  { khoa: "tomorrow", nhan: "Ngày mai", trong: "Không có đơn nào đi ngày mai." },
  { khoa: "dayAfter", nhan: "Ngày kia", trong: "Không có đơn nào đi ngày kia." },
] as const;
/** Ngày đang chọn — giữ qua các lần làm mới lặng lẽ (không nhớ qua lần mở trang: mở lại luôn là Hôm nay). */
let ngayDonChon = 0;
/** Dữ liệu lần vẽ gần nhất — đồng hồ phút (dongHoPhut) vẽ lại khối Chuyến đón hôm nay với giờ mới, không gọi lại máy chủ. */
let veGanNhat: { data: Pick<Api.DashboardResponse, "today" | "tomorrow" | "dayAfter">; tien: Api.LedgerBalancesResponse["balances"]; noDt: NonNullable<Api.LedgerBalancesResponse["noDoiTac"]> } | null = null;

function renderToday(data: Pick<Api.DashboardResponse, "today" | "tomorrow" | "dayAfter">, tien: Api.LedgerBalancesResponse["balances"], noDt: NonNullable<Api.LedgerBalancesResponse["noDoiTac"]> = {}): void {
  veGanNhat = { data, tien, noDt };
  const ds: readonly OrderSummary[] = data[NGAY_DON[ngayDonChon]!.khoa];
  // Chỉ HÔM NAY mới có "bây giờ" (giờ Việt Nam): Ngày mai / Ngày kia không có chuyến đã qua hay sắp tới. Phương án A bỏ dòng thời gian trang trí; `dongThoiGian` còn dùng để biết chuyến nào đã qua / sắp tới.
  const tl = dongThoiGian(ds.map((o) => o.trip.pickupTime), ngayDonChon === 0 ? phutVN(new Date()) : null);
  const badge = byId("dash-today-count");
  badge.textContent = String(ds.length);
  badge.hidden = false; // chỉ hiện huy hiệu SAU khi đã có số thật — trước đó không để lộ viên thuốc xanh rỗng
  const nut = byId("dash-today-days");
  replaceChildren(
    nut,
    ...NGAY_DON.map((n, i) =>
      h("button", {
        type: "button", class: "dash-day", "aria-pressed": String(i === ngayDonChon), "data-ngay": n.khoa,
        onclick: () => { ngayDonChon = i; renderToday(data, tien, noDt); },
      }, h("span", { class: "dash-day-nhan" }, `${n.nhan} (${data[n.khoa].length})`)), // span: viên thuốc 36px trong vùng chạm 44px (bản vẽ điện thoại)
    ),
  );
  nut.hidden = false;
  replaceChildren(byId("dash-today-list"), ...ds.map((o, i) => todayRow(o, tien[o.id], tl?.loai[i] ?? null, tl?.conLaiPhut ?? null, noDt[o.id])));
  const trong = byId("dash-today-empty");
  trong.textContent = NGAY_DON[ngayDonChon]!.trong;
  trong.hidden = ds.length > 0;
  // Máy tính (CSS): khối rỗng thu gọn một dòng; cả ba ngày đều trống thì bỏ luôn ba nút chuyển ngày.
  const today = byId("dash-today");
  today.classList.toggle("is-rong", ds.length === 0);
  today.classList.toggle("is-het", data.today.length + data.tomorrow.length + data.dayAfter.length === 0);
}

/**
 * Khối "Cần xem lại" (Đợt D Task 3) — CHỈ ADMIN thấy (quyết định chủ dự án, `docs/superpowers/specs/2026-09-23-
 * trang-chu-moi-quyet-dinh.md` mục 3): giữ đúng quyền hiện có của dữ liệu cảnh báo giá (`/api/catalog/admin`,
 * chỉ admin), TUYỆT ĐỐI KHÔNG mở quyền đọc cho nhân viên bán hàng. `reviewAlerts()` (src/shared/dashboard-review.ts)
 * tự kiểm lại quyền — ở đây CHỈ gọi hai API admin-only khi `canSeeReviewAlerts()` đã xác nhận, để KHÔNG gọi (và
 * không nhận 403) cho phần lớn tài khoản (SALES/ACCOUNTING/FIELD) mở Trang chủ mỗi ngày.
 *
 * KHÔNG import module `catalog`/`feedback` ở máy chủ (luật ranh giới module, `src/CLAUDE.md`: `orders` không được
 * import chúng): dữ liệu lấy bằng cách gọi thẳng HAI ROUTE ĐÃ CÓ SẴN, không đổi, từ TRÌNH DUYỆT — `web/` không phải
 * `src/modules/*` nên không vướng luật đó. `/api/catalog/admin` chỉ đọc (`loadAll` + `getSyncState`, không đồng bộ
 * Sheet — khác `/api/catalog` của nhân viên bán hàng, có `bootstrapIfNeverSynced`); `/api/feedback` cũng chỉ đọc.
 * Không lỗi phụ nào cả hai lời gọi này có thể gây ra.
 *
 * Dùng `allSettled`: MỘT trong hai API lỗi (mạng chập chờn) không được kéo API còn lại xuống theo — coi phần lỗi là
 * "không có cảnh báo nào" (mảng rỗng) thay vì ẩn HẲN khối chỉ vì một nửa dữ liệu chưa tải được.
 */
/** `loi`: một nguồn của bảng (danh mục hoặc giấy tờ) không tải được — thẻ "Cần xem lại" phải hiện "—" + Thử lại, KHÔNG biến mất như thể không có việc. */
async function loadReview(staff: Staff, taiMoi: boolean): Promise<{ alerts: ReviewAlerts | null; loi: boolean }> {
  const laQuanTri = canSeeReviewAlerts(staff);
  const laKeToan = can(staff, "ledger.view"); // ADR-0120: dòng "khoản đang đối chiếu quá 3 ngày" của Kế toán (cùng ô route /api/ledger/coc/dem hỏi)
  if (!laQuanTri && !laKeToan) return { alerts: null, loi: false };
  // Giấy tờ sắp hết hạn (bản vẽ 1.73): CHUNG lời gọi với huy hiệu ô / thanh bên (web/vc-dem.ts giữ lời hỏi đang chạy); lỗi mạng → 0 → không dòng.
  const [catalogRes, feedbackRes, sapHetRes, doiChieuRes] = await Promise.allSettled([
    laQuanTri ? layCatalogAdmin() : Promise.resolve<Api.CatalogAdminResponse | null>(null),
    laQuanTri && can(staff, "feedback.triage") ? layFeedback() : Promise.resolve<Api.FeedbackQueueResponse | null>(null),
    laQuanTri && can(staff, "vehicle.manage")
      // Lời gọi biết lỗi (demSapHetHan nuốt lỗi thành 0 — dùng cho huy hiệu, nằm trong gói orders). `layDanhSachSapHet` nhớ cả lời hứa BỊ TỪ CHỐI nên "Thử lại" (`taiMoi`) gọi thẳng, bỏ bản nhớ.
      ? (taiMoi ? api<Api.ExpiringListResponse>("/api/van-chuyen/sap-het-han").then((r) => r.count) : layDanhSachSapHet().then((r) => r.count))
      : Promise.resolve(null),
    laKeToan ? api<Api.CocDemResponse>("/api/ledger/coc/dem") : Promise.resolve<Api.CocDemResponse | null>(null),
  ]);
  // Huy hiệu cát của ô "Dịch vụ & giá" (Trang chủ điện thoại) — CÙNG phép đếm với huy hiệu thanh bên (web/shell.ts catalogConflictBadge), dùng lại lời gọi vừa có.
  if (catalogRes.status === "fulfilled" && catalogRes.value) datHuyHieu("dich-vu", catalogRes.value.items.filter((i) => i.conflicts.length > 0).length);
  const alerts = reviewAlerts(staff, {
    catalogItems: catalogRes.status === "fulfilled" ? (catalogRes.value?.items ?? []) : [],
    tickets: feedbackRes.status === "fulfilled" ? (feedbackRes.value?.tickets ?? []) : [],
    expiringCount: sapHetRes.status === "fulfilled" ? sapHetRes.value : null,
    doiChieuQuaHan: doiChieuRes.status === "fulfilled" ? (doiChieuRes.value?.doiChieuQua3Ngay ?? null) : null,
    thuTruoc: doiChieuRes.status === "fulfilled" ? (doiChieuRes.value ?? null) : null, // ADR-0089 NT-V6: cùng lời gọi /api/ledger/coc/dem
  });
  return { alerts, loi: catalogRes.status === "rejected" || sapHetRes.status === "rejected" };
}

/** Mũi tên › cuối một dòng bấm được (dòng «Cần xem lại», dòng «Đang chờ bạn» — bản vẽ 05/12: danh sách dòng mảnh có mũi tên). */
function muiTen(): ReturnType<typeof icon> {
  const m = icon("next", 20);
  m.classList.add("dash-mui-ten");
  return m;
}

/**
 * Một dòng của khối "Cần xem lại": ô biểu tượng theo loại (cảnh báo cát / góp ý san hô) + tiêu đề + dòng phụ nhạt + mũi tên ›, cả dòng là liên kết —
 * cùng một kiểu ở hai khổ (bản vẽ điện thoại 1b, máy tính v2), chỉ cỡ ô biểu tượng khác (CSS).
 */
function reviewRow(iconClass: string, iconName: IconName, href: string, title: string, sub: string): HTMLElement {
  return h(
    "a",
    { class: "dash-review-row", href },
    h("span", { class: `dash-review-icon ${iconClass}` }, icon(iconName, 20)),
    h("span", { class: "dash-review-body" }, h("span", { class: "dash-review-title" }, title), h("span", { class: "muted dash-review-sub" }, sub)),
    muiTen(),
  );
}

// ---- «Chờ đối chiếu» (sổ đại lý đợt 2, Task 12; ADR-0120 Điều 1.3, ADR-0132 Hệ quả: «ô chờ đối chiếu gộp thêm khoản loại mới») ------------------------------------
// Nguồn: `GET /api/ledger/coc` → `doiChieu[]` (cùng định nghĩa với màn đơn và bộ đếm quá 3 ngày). Khoản bên kia có nút «Bên kia đã nhận» ngay đây; khoản Công ty thu –
// chuyển khoản cần mã giao dịch ngân hàng ⇒ chỉ có liên kết mở đơn. Cổng: ô ledger.write (cùng ô route xác nhận) và không giữ quyền Đối tác (R-91 — không tên bên kia).
let staffDangXem: Staff | null = null;
const coKhoiDoiChieu = (s: Staff | null): boolean => coKhoiChoDoiChieu(s); // luật một nơi: src/shared/ben-kia-hien-thi.ts
/** Vòng 2 (31/10): mỗi khối chi tiết chỉ hiện 3 dòng; «Xem tất cả (N)» mở hết TẠI CHỖ (danh sách cuộn trong khối), nút trên từng dòng giữ nguyên. Trạng thái mở nhớ qua lần làm mới. */
const CT_TOI_DA = 3;
const ctMo = { doiChieu: false, thuTruoc: false };

/** Vỏ chung hai khối chi tiết: số ở huy hiệu đầu khối, nút «Xem tất cả (N)» / «Thu gọn» (chỉ khi N > 3), danh sách một dòng mỗi mục. */
function veKhoiChiTiet(khoa: "doiChieu" | "thuTruoc", tienTo: string, dong: readonly HTMLElement[], tong: number): void {
  const mo = ctMo[khoa] && tong > CT_TOI_DA;
  const huyHieuSo = byId(`${tienTo}-dem`);
  huyHieuSo.textContent = String(tong);
  const nutCho = byId(`${tienTo}-nut`);
  if (tong > CT_TOI_DA) {
    const nut = h("button", { type: "button", class: "nut dash-ct-nut", "data-cap": "loi", "aria-expanded": String(mo), "data-action": "ct-mo-rong" }, mo ? "Thu gọn" : `Xem tất cả (${tong})`);
    nut.addEventListener("click", () => {
      ctMo[khoa] = !ctMo[khoa];
      veKhoiChiTiet(khoa, tienTo, dong, tong); // vẽ lại từ danh sách đã có, không gọi máy chủ
    });
    replaceChildren(nutCho, nut);
  } else replaceChildren(nutCho);
  const ds = h("ul", { class: mo ? "dash-ct-ds is-mo" : "dash-ct-ds" }, ...(mo ? dong : dong.slice(0, CT_TOI_DA)));
  replaceChildren(byId(`${tienTo}-list`), ds);
}

/**
 * Trả SỐ khoản chờ đối chiếu cho dòng «Chờ đối chiếu» của thẻ «Đang chờ bạn» (Phương án A): `undefined` = người này không có khối (cổng giữ nguyên); `null` = nguồn lỗi (dòng hiện «—» + Thử lại, KHÔNG phải 0).
 * Làm mới lặng lẽ (`lamMoi`) gặp lỗi mạng thì giữ số lần trước (như khối chi tiết giữ nguyên nội dung).
 */
let soDoiChieuGanNhat: number | null | undefined;
async function taiDoiChieu(staff: Staff, lamMoi = false): Promise<number | null | undefined> {
  const khoi = byId("dash-doi-chieu");
  if (!coKhoiDoiChieu(staff)) {
    khoi.hidden = true;
    return undefined;
  }
  let ds: Api.CocListResponse["doiChieu"];
  try {
    ds = (await layCoc()).doiChieu;
  } catch {
    return lamMoi && typeof soDoiChieuGanNhat === "number" ? soDoiChieuGanNhat : null; // lỗi mạng: giữ nguyên khối đang hiện (lần làm mới sau thử lại); dòng «Cần xem lại» vẫn đếm khoản quá hạn
  }
  soDoiChieuGanNhat = ds.length;
  if (ds.length === 0) {
    khoi.hidden = true;
    return 0;
  }
  // Khoản quá hạn lên ĐẦU (sắp ổn định): ba dòng đầu luôn có khoản quá hạn nếu có.
  const dsXep = [...ds].sort((a, b) => Number(b.qua3Ngay) - Number(a.qua3Ngay));
  const dong = dsXep.map((k) => {
    const nutNhan = nutXacNhanDoiChieu(k.loai);
    const nut = nutNhan ? h("button", { type: "button", class: "nut", "data-cap": "loi", "data-action": "ben-kia-da-nhan", "data-receipt-id": k.receiptId }, nutNhan) : null;
    nut?.addEventListener("click", async () => {
      if (!(await hoiXacNhan({ tieuDe: "Xác nhận bên nhận đã nhận tiền", hauQua: `${nhanKhoanDoiChieu(k)}: đã đối chiếu, bên nhận tiền xác nhận đã nhận ${vnd(k.soTien)} (đơn ${chuMaDon(k)})?`, nhanNguyHiem: "Đại lý, nhà cung cấp đã nhận tiền", opener: nut }))) return;
      nut.disabled = true;
      try {
        await api(`/api/ledger/counterparty-receipts/${encodeURIComponent(k.receiptId)}/confirm`, { method: "POST", body: {} });
      } catch (err) {
        hienBaoNgan(err instanceof ApiError ? err.message : "Không ghi được — kiểm tra mạng rồi thử lại.", { tong: "do" });
      }
      await taiDashboard(staff, true); // làm mới lặng lẽ: khối chi tiết VÀ số ở dòng «Chờ đối chiếu» cùng đổi
    });
    // Một dòng một đơn, thẳng cột: mã đơn · bên · số tiền · ngày ghi · nhãn «quá 3 ngày» (viên nhỏ cùng dòng) · nút. Ô trống vẫn giữ chỗ để cột thẳng.
    return h(
      "li",
      { class: "dash-ct-dong dash-ct-dong-dc", "data-receipt-id": k.receiptId, "data-loai": k.loai },
      oMaDon(k, { class: "dash-ct-ma" }), // ADR-0238: đơn ở Thùng rác ⇒ «mã · Đơn đã xoá», không liên kết
      h("span", { class: "dash-ct-ben" }, nhanKhoanDoiChieu(k)),
      h("span", { class: "dash-ct-tien" }, vnd(k.soTien)),
      h("span", { class: "dash-ct-meta" }, h("span", { class: "dash-ct-ngay" }, `ghi ${ngayNganHomNay(k.ngayKhai)}`), h("span", { class: "dash-ct-the" }, k.qua3Ngay ? h("span", { class: "dash-ct-pill" }, `quá ${NGAY_NHAC_DOI_CHIEU_HIEN_THI} ngày`) : null)),
      h("span", { class: "dash-ct-hanh" }, nut),
    );
  });
  veKhoiChiTiet("doiChieu", "dash-doi-chieu", dong, ds.length);
  khoi.hidden = false;
  return ds.length;
}

/** Hai khối cùng đọc `GET /api/ledger/coc` trong một lượt tải: giữ lời hỏi ĐANG CHẠY (không nhớ kết quả — bấm «Bên kia đã nhận» xong tải lại phải hỏi mới). */
let cocDangHoi: Promise<Api.CocListResponse> | null = null;
function layCoc(): Promise<Api.CocListResponse> {
  cocDangHoi ??= api<Api.CocListResponse>("/api/ledger/coc").finally(() => {
    cocDangHoi = null;
  });
  return cocDangHoi;
}

// ---- «Thu trước của đơn huỷ» (ADR-0089 đ5, đ9c, đ11; NT-V6 — đóng TNV-G1) ------------------------------------------------------------------------------------
// Màn sổ Kế toán còn chờ bản vẽ (đ9c): trong lúc chờ, Kế toán đi từ ô đếm («Cần xem lại») xuống khối này rồi mở từng đơn — nút Ghi chi hoàn / Chuyển ở trang đơn.
// Nguồn: `GET /api/ledger/coc` (canChi, donHuyGiuCoc sắp hết hạn, conNguoiGiu); chữ ở src/shared/thu-truoc-hien-thi.ts. Cổng: ledger.view any, không quyền Đối tác.
let soThuTruocGanNhat: number | null | undefined;
async function taiThuTruoc(staff: Staff, lamMoi = false): Promise<number | null | undefined> {
  const khoi = byId("dash-thu-truoc");
  if (!coKhoiThuTruoc(staff)) {
    khoi.hidden = true;
    return undefined;
  }
  let muc: ReturnType<typeof danhSachThuTruoc>;
  try {
    muc = danhSachThuTruoc(await layCoc(), { tien: vnd, ngay: ngayNganHomNay });
  } catch {
    return lamMoi && typeof soThuTruocGanNhat === "number" ? soThuTruocGanNhat : null; // lỗi mạng: giữ nguyên khối đang hiện; dòng «Cần xem lại» vẫn có số (lời gọi riêng)
  }
  soThuTruocGanNhat = muc.length;
  if (muc.length === 0) {
    khoi.hidden = true;
    return 0;
  }
  const mucXep = [...muc].sort((a, b) => Number(b.canhBao !== null) - Number(a.canhBao !== null)); // dòng có cảnh báo lên đầu
  const dong = mucXep.map((m) =>
    h(
      "li",
      { class: "dash-ct-dong dash-ct-dong-tt", "data-order-id": m.orderId },
      oMaDon(m, { class: "dash-ct-ma" }),
      h("span", { class: "dash-ct-ben" }, m.chu),
      h("span", { class: "dash-ct-the" }, m.canhBao ? h("span", { class: "dash-ct-pill" }, m.canhBao) : null),
    ),
  );
  veKhoiChiTiet("thuTruoc", "dash-thu-truoc", dong, muc.length);
  khoi.hidden = false;
  return muc.length;
}

/** Số dòng "Cần xem lại" đang hiện — dòng tóm tắt dưới lời chào máy tính ("N việc cần xem lại", bản vẽ 1.73). */
let soViecXemLai = 0;

/** `alerts === null` (không phải admin, HOẶC không có gì cần xem lại) → ẨN CẢ KHỐI, không hiện thẻ trống (bài học Đợt C). */
function renderReview(alerts: ReviewAlerts | null): void {
  const section = byId("dash-review");
  soViecXemLai = 0;
  if (!alerts) {
    section.hidden = true;
    return;
  }
  const rows: HTMLElement[] = [];
  if (alerts.catalogConflict) {
    const c = alerts.catalogConflict;
    const range = `${c.base === null ? "—" : vnd(c.base)} → ${c.current === null ? "—" : vnd(c.current)} · ${c.hidden ? "đã ẩn, không bán" : "giá ghi đè vẫn đang bán"}`;
    rows.push(reviewRow("dash-review-icon-sand", "alert", "/catalog", `Sheet đã đổi giá: ${c.name}`, c.moreCount > 0 ? `${range} · +${c.moreCount} dịch vụ khác` : range));
  }
  if (alerts.expiringDocs) {
    rows.push(reviewRow("dash-review-icon-sand", "truck", "/giay-to-sap-het-han", `${alerts.expiringDocs.count} giấy tờ sắp hết hạn`, "Vận chuyển · Giấy tờ sắp hết hạn"));
  }
  if (alerts.doiChieu) {
    // Task 12: dòng trỏ xuống khối «Chờ đối chiếu» của chính Trang chủ khi người xem có khối đó (ledger.write, không Đối tác); còn lại mở danh sách đơn như cũ.
    const r = reviewRow("dash-review-icon-sand", "money", coKhoiDoiChieu(staffDangXem) ? "#dash-doi-chieu" : "/orders", tieuDeDemDoiChieu(alerts.doiChieu.count), "Đối chiếu rồi bấm “Công ty đã nhận tiền”, “Đại lý, nhà cung cấp đã nhận tiền” hoặc huỷ khoản thu");
    if (coKhoiDoiChieu(staffDangXem)) r.classList.add("dash-trung"); // đã có dòng «Chờ đối chiếu» ở «Đang chờ bạn» + khối chi tiết: máy tính ẩn dòng lặp (CSS), điện thoại giữ
    rows.push(r);
  }
  // ADR-0089 NT-V6: thu trước của đơn huỷ — dòng trỏ xuống khối «Thu trước của đơn huỷ» khi người xem có khối đó; còn lại mở danh sách đơn.
  if (alerts.thuTruoc) {
    for (const d of dongThuTruoc(alerts.thuTruoc)) {
      const r = reviewRow("dash-review-icon-sand", "money", coKhoiThuTruoc(staffDangXem) ? "#dash-thu-truoc" : "/orders", d.tieuDe, d.phu);
      if (coKhoiThuTruoc(staffDangXem)) r.classList.add("dash-trung"); // như trên: «Thu trước đơn huỷ» đã có ở «Đang chờ bạn»
      rows.push(r);
    }
  }
  if (alerts.feedbackQueue) {
    const f = alerts.feedbackQueue;
    const sub = f.items.map((i) => `${i.code} ${i.kindName.toLocaleLowerCase("vi-VN")}`).join(" · ");
    // Chỉ MỘT phiếu Mới → mở thẳng phiếu đó (trang Góp ý nhận `?id=`); nhiều phiếu → danh sách chung, vì danh sách xếp theo hoạt động gần nhất, phiếu đầu có thể không phải phiếu Mới.
    const href = f.count === 1 && f.items[0] ? `/feedback?id=${encodeURIComponent(f.items[0].id)}` : "/feedback";
    rows.push(reviewRow("dash-review-icon-accent", "chat", href, `${f.count} góp ý mới chưa trả lời`, sub));
  }
  replaceChildren(byId("dash-review-list"), ...rows);
  soViecXemLai = rows.length;
  section.hidden = false;
}

// ---- «Đang chờ bạn» (Trang chủ MÁY TÍNH, Phương án A 31/10 — thay bốn thẻ «Việc của bạn»; đặc tả 2026-10-31-trang-chu-phuong-an-a mục 2, 4) -------------------------------------------------
// Luật chọn dòng + nguồn cần tải ở src/shared/viec-cua-ban.ts (hàm thuần, có bài): GIỮ NGUYÊN cổng quyền theo vai của từng thẻ cũ. Ở đây chỉ tải số và vẽ. Điện thoại ẩn thẻ này bằng CSS và vẫn dùng #dash-so.
/** Số "Cần xem lại" lần tải đầy đủ gần nhất — lần làm mới lặng lẽ (Bảng tin) không chạy lại loadReview nên dùng số này. */
let soXemLaiGanNhat: number | null = 0;
/** Tín hiệu quá hạn của hai khối chi tiết (lần tải đầy đủ gần nhất) — đưa vào phụ đề «Đang chờ bạn» (vòng 2). */
let quaHanGanNhat: { doiChieu: number | null; thuTruoc: { canChi: number; qua7Ngay: number; sapHetHan: number; conNguoiGiu: number } | null } = { doiChieu: null, thuTruoc: null };
/** Hai nguồn ngoài (điều chỉnh công nợ, góp ý) lần tải gần nhất; chỉ tải khi khối "Việc của bạn" thật sự hiện (điện thoại ẩn nó) và chưa có số, làm mới lặng lẽ dùng lại. */
let soNgoaiGanNhat: { dieuChinh?: number | null; gopY?: number | null; tuGhi?: number | null } = {};
let ngoaiDaTai = false;
/** Khối máy tính có đang hiện không — hỏi chính trình duyệt (`offsetParent` null khi CSS ẩn), cùng cách web/shell.ts nạp huy hiệu thanh bên; không chép mốc 641px sang JS. */
const khoiHien = (): boolean => byId("dash-dai").offsetParent !== null;
/** Thẻ «Đang chờ bạn» có hiện không: máy tính luôn; điện thoại chỉ Trang chủ của Quản trị (lớp `trang-chu-quan-tri` của body, đặc tả 2026-12-19). */
const dangChoHien = (staff: Staff): boolean => khoiHien() || trangChuQuanTri(staff);

/** Nút cuộn tới khối cùng trang (thẻ "Chuyến hôm nay", "Cần xem lại"): không đổi địa chỉ trang; tôn trọng `prefers-reduced-motion`; chuyển tiêu điểm tới khối cho bàn phím. */
function cuonToi(id: string): void {
  const dich = document.getElementById(id);
  if (!dich || dich.hidden) return;
  dich.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  dich.tabIndex = -1;
  dich.focus({ preventScroll: true });
}

/**
 * Dải «Đơn chờ xác nhận» của ĐIỆN THOẠI (CSS ẩn từ 641px — máy tính dùng dòng trong «Đang chờ bạn»). Bản vẽ 05/12 (TC-4): thẻ trắng ngay dưới ô tìm, số đậm, mũi tên ›;
 * đơn quá hạn (hạn 15 phút của MÁY CHỦ — khác ngưỡng 2 giờ của dải gấp máy tính) tô đỏ chữ «· N quá hạn» và biểu tượng (màu nghĩa, bản vẽ không vẽ nhưng phải giữ).
 * Không có đơn / người không giữ ô / nguồn lỗi → ẩn (thẻ máy tính tự hiện "—" + Thử lại).
 */
function datDaiDonChoDienThoai(donCho: { count: number; quaHan: number } | null | undefined): void {
  const el = byId("dash-cho-dt");
  if (!donCho || donCho.count === 0) {
    el.hidden = true;
    return;
  }
  el.hidden = false;
  el.classList.toggle("dash-cho-dt-qua-han", donCho.quaHan > 0);
  replaceChildren(
    el,
    icon("clock", 18),
    h("span", { class: "dash-cho-dt-chu" }, h("b", null, `${donCho.count} đơn chờ xác nhận`), donCho.quaHan > 0 ? h("span", { class: "dash-cho-dt-qua" }, ` · ${donCho.quaHan} quá hạn`) : false),
    icon("next", 18),
  );
}

/** Các dòng của «Đang chờ bạn»: KHÔNG giới hạn bốn như bốn thẻ cũ (đây là danh sách, số 0 đã bị `viecCuaBan` bỏ). */
function dongCuaBan(staff: Staff, nguon: NguonSo): TheViec[] {
  const r = viecCuaBan(staff, nguon, { tien: vnd }); // bản vẽ 05/12 (TC-9): «còn phải thu 46.025.000 ₫» — tiền viết đủ như ô số điện thoại (G-06(d))
  return [...r.the, ...r.conLaiThe];
}

/** «Đơn đã gửi, chờ kiểm vé» → «đơn đã gửi, chờ kiểm vé»: mô tả đứng sau phạm vi trong cùng một câu («Toàn công ty · đơn đã gửi, chờ kiểm vé»). */
const chuDauThuong = (s: string): string => s.charAt(0).toLocaleLowerCase("vi-VN") + s.slice(1);

/**
 * Một dòng (bản vẽ 05/12, TC-8): nhãn, dòng phụ «<phạm vi> · <mô tả>», SỐ, mũi tên ›; cả dòng là liên kết (hoặc nút cuộn tới khối cùng trang).
 * Nguồn lỗi (`so === null`) → "—" và cả dòng là nút «Thử lại» (tải lại số), không đích, không mũi tên.
 */
function dongDangCho(staff: Staff, t: TheViec): HTMLElement {
  // Nhãn phạm vi (CHANGE-GUIDE bẫy 59(3)): số "Toàn công ty" và "Của tôi" đứng cạnh nhau thì dòng nào cũng mang nhãn — cùng viên `.dash-pham-vi` của ô số, bảng chung `PHAM_VI_O_TRANG_CHU`.
  const phamVi = h("span", { class: `dash-pham-vi is-${PHAM_VI_O_TRANG_CHU[KHOA_PHAM_VI[t.khoa]] === "CUA_TOI" ? "cua-toi" : "cong-ty"}`, "data-pham-vi": PHAM_VI_O_TRANG_CHU[KHOA_PHAM_VI[t.khoa]] }, NHAN_PHAM_VI[PHAM_VI_O_TRANG_CHU[KHOA_PHAM_VI[t.khoa]]]);
  const thuoc = { class: t.so === null ? "dash-dc-dong is-loi" : "dash-dc-dong", "data-khoa": t.khoa, "data-tone": t.tone };
  if (t.so === null) {
    // Dòng lỗi giữ nguyên cấu trúc chữ cũ (viên phạm vi cạnh nhãn): chữ nút này được khoá ở danh sách bỏ qua của bảng tham chiếu (src/shared/bang-tham-chieu-viec.ts) theo đúng thứ tự con.
    const nhan = h("span", { class: "dash-dc-nhan" }, t.nhan, phamVi);
    const nut = h(
      "button",
      { ...thuoc, type: "button" },
      h("span", { class: "dash-dc-chu" }, nhan, h("span", { class: "dash-dc-phu", role: "status" }, "Chưa tải được số này — bấm để thử lại")),
      h("span", { class: "dash-dc-so" }, h("span", { "aria-hidden": "true" }, "—"), h("span", { class: "visually-hidden" }, "chưa tải được")),
    );
    nut.addEventListener("click", () => {
      const b = nut as HTMLButtonElement;
      b.disabled = true;
      void taiDashboard(staff, false, true).finally(() => { b.disabled = false; });
    });
    return nut;
  }
  const noi = [
    h("span", { class: "dash-dc-chu" }, h("span", { class: "dash-dc-nhan" }, t.nhan), h("span", { class: "dash-dc-phu" }, phamVi, ` · ${chuDauThuong(t.phu)}`)),
    h("span", { class: "dash-dc-so" }, String(t.so)),
    muiTen(),
  ];
  if (t.href.startsWith("#")) return h("button", { ...thuoc, type: "button", onclick: () => cuonToi(t.href.slice(1)) }, ...noi);
  return h("a", { ...thuoc, href: t.href }, ...noi);
}

/** Vẽ thẻ «Đang chờ bạn»; trả câu tóm tắt cho dải chào (`null` khi không dòng → giữ câu cũ). Không dòng nào → ẨN cả thẻ (luật khung 9: vùng chỉ hiện khi có nội dung). */
function renderDangCho(staff: Staff, nguon: NguonSo): string | null {
  const sec = byId("dash-dang-cho");
  const dong = dongCuaBan(staff, nguon);
  if (dong.length === 0) {
    sec.hidden = true;
    replaceChildren(byId("dash-dang-cho-ds"));
    return null;
  }
  replaceChildren(byId("dash-dang-cho-ds"), ...dong.map((t) => h("li", null, dongDangCho(staff, t))));
  sec.hidden = false;
  return cauTomTatViec(dong, 0);
}

/** Dải việc gấp đầu trang (chỉ máy tính, CSS ẩn ở điện thoại): luật ở src/shared/viec-gap.ts. Dựng CÙNG LÚC với #dash-grid (cùng một lần chạy) nên không nhảy bố cục sau khi trang đã vẽ. */
let dsDonChoGanNhat: readonly Api.DonChoXacNhanDto[] | null | undefined;
function datDaiGap(staff: Staff, ds: readonly Api.DonChoXacNhanDto[] | null | undefined): void {
  dsDonChoGanNhat = ds;
  const el = byId("dash-gap");
  const g = viecGap(staff, ds, Date.now());
  if (!g.hien) {
    el.hidden = true;
    replaceChildren(el);
    return;
  }
  // Bản vẽ 05/12 (TC-3): thẻ trắng, đồng hồ (tông cát của nhắc nhở), «N đơn chờ xác nhận» đậm + «· M đơn quá 2 giờ» nhạt cùng dòng; nút ở cấp chính (chỉ là liên kết mở trang).
  replaceChildren(
    el,
    icon("clock", 20),
    h(
      "div",
      { class: "dash-gap-chu" },
      h("p", { class: "dash-gap-cau" }, h("b", null, g.cauDam), g.cauNhat ? h("span", { class: "dash-gap-qua" }, ` · ${g.cauNhat}`) : false),
      g.phu ? h("p", { class: "dash-gap-phu" }, g.phu) : false,
    ),
    h("a", { class: "nut", "data-cap": "chinh", href: "/cho-xac-nhan" }, "Xem đơn chờ xác nhận"),
  );
  el.hidden = false;
}

/** Biểu tượng trang trí trước tiêu đề khối tĩnh có sẵn trong `public/index.html` (không phụ thuộc dữ liệu/quyền — chạy một lần, giữ nguyên chữ gốc). Đợt E Phần B.
 *  Bản vẽ 05/12 (TC-15): tiêu đề «Cần xem lại» theo dáng «Đang chờ bạn», không còn biểu tượng. */
function initSectionIcons(): void {
  const prepend = (selector: string, name: IconName) => document.querySelector(selector)?.prepend(icon(name, 16));
  prepend(".dash-today-title", "clock");
  // Trang chủ điện thoại: kính lúp của ô tìm đơn (hiện ngay, trước khi biết người dùng) và mũi tên › sau "Tất cả" của khối Chuyến đón (bản vẽ 1a).
  byId("dash-tim").querySelector(".dash-tim-ico")?.append(icon("search", 22));
  document.querySelector(".dash-today-all .lbl-short")?.append(icon("next", 16));
  document.querySelector(".dash-today-all .lbl-full")?.append(icon("next", 16)); // máy tính v2: "Xem tất cả ›"
}

// ---- Trang chủ điện thoại (bản vẽ "Trang chu dien thoai.dc.html" 1a–1g, Claude Design 2026-09-30) -------------------------------------------------------------
// Chỉ hiện ở khổ ≤640px (khổ có thanh tab); máy tính có dải chào riêng (#dash-dai, bản vẽ v2) dùng CHUNG kiểu ô dưới đây. Không thêm số liệu mới cần máy chủ: mọi
// con số lấy từ route sẵn có.

/** Biểu tượng từng ô (hình chép từ bản vẽ; cùng hình với mục cùng tên ở thanh bên máy tính khi mục đó có biểu tượng). */
const ICON_O: Record<KhoaO, IconName> = {
  "tao-don": "plus", "don-hang": "orders", "danh-ba": "contact-card",
  "dich-vu": "services", "tai-khoan": "staff", phien: "lock", "dia-diem": "pin", "giay-to-nguoi": "guests", "nhat-ky": "history", "gui-thong-bao": "megaphone", "tro-ly": "chat",
  "giao-dien": "palette",
  "dieu-phoi": "swap", "bang-gia-xe": "money", "bang-ke-xe": "doc-check", cuoc: "clock", xe: "truck", "sap-het-han": "clock", "giay-to-xe": "doc-check", "chinh-sach": "checkCircle", "ly-do": "filePlus",
  toi: "me", "gop-y": "chat", "tro-giup": "megaphone",
};
/** Màu huy hiệu số theo bản vẽ: Đơn hàng xanh biển, giấy tờ sắp hết hạn + dịch vụ lệch Sheet màu cát, Góp ý san hô. Ô không có ở đây không bao giờ có số. */
const MAU_HUY_HIEU: Partial<Record<KhoaO, "xanh" | "cat" | "san-ho">> = { "don-hang": "xanh", "sap-het-han": "cat", "dich-vu": "cat", "gop-y": "san-ho" };
const huyHieu = new Map<KhoaO, number>();
/** Ô vuông (chỗ gắn huy hiệu) của từng ô ĐANG hiện — lưới điện thoại VÀ dải chào máy tính (một khoá có thể có hai ô) — để cập nhật số tại chỗ, không dựng lại. */
const hopTrenLuoi = new Map<KhoaO, HTMLElement[]>();
let luoiTrangChu: LuoiTrangChu | null = null;
let nguoiXem: Staff | null = null;

function veHuyHieu(hop: HTMLElement, k: KhoaO): void {
  hop.querySelector(".dash-o-so")?.remove();
  const n = huyHieu.get(k) ?? 0;
  const mau = MAU_HUY_HIEU[k];
  if (n > 0 && mau) hop.append(h("span", { class: `dash-o-so dash-o-so-${mau}` }, n > 99 ? "99+" : String(n)));
}

function datHuyHieu(k: KhoaO, n: number): void {
  huyHieu.set(k, n);
  for (const hop of hopTrenLuoi.get(k) ?? []) veHuyHieu(hop, k);
}

/** Một ô: ô vuông bo góc (biểu tượng + huy hiệu / chấm "có bản mới") và nhãn tối đa hai dòng. Màu ô theo nhóm (`mauO`, thị giác 1.70): "Tạo đơn" san hô
 * (hành động chốt), Vận chuyển ngọc, Của tôi cát, còn lại màu biển. */
function oChucNang(o: OChucNang, ghiNho: boolean): HTMLElement {
  const mau = mauO(o.khoa);
  const hop = h(
    "span",
    { class: mau ? `dash-o-hop dash-o-hop-${mau}` : "dash-o-hop" },
    icon(ICON_O[o.khoa], 26),
    o.khoa === "tro-giup" && helpHasNews() && h("span", { class: "dash-o-cham", role: "img", "aria-label": "Có bản mới" }),
  );
  veHuyHieu(hop, o.khoa);
  if (ghiNho) hopTrenLuoi.set(o.khoa, [...(hopTrenLuoi.get(o.khoa) ?? []), hop]);
  return h("a", { class: "dash-o-muc", href: o.href }, hop, h("span", { class: "dash-o-nhan" }, o.nhan));
}

/** Một dòng của hộp "Tất cả chức năng" máy tính (bản vẽ 1.73: mỗi nhóm một cột, dòng = biểu tượng + nhãn + huy hiệu); huy hiệu lấy số đang có lúc mở hộp. */
function dongChucNang(o: OChucNang): HTMLElement {
  const so = h("span", { class: "dash-tc-so" });
  veHuyHieu(so, o.khoa);
  return h("a", { class: "dash-tc-dong", href: o.href }, h("span", { class: "dash-tc-ico" }, icon(ICON_O[o.khoa], 18)), h("span", { class: "dash-tc-nhan" }, o.nhan), so);
}

/**
 * Hộp "Tất cả chức năng": điện thoại = bảng trượt bốn nhóm ô 4 cột (bản vẽ 1c); máy tính = hộp giữa màn, bốn nhóm thành bốn cột danh sách, có ô "Tôi" (bản vẽ
 * 1.73, `nhomMayTinh`). Dùng chung bảng trượt của Nền tảng (✕ / chạm nền / Esc đóng, trả tiêu điểm về nút "Tất cả").
 */
function moTatCa(nut: HTMLElement, mayTinh: boolean): void {
  if (!luoiTrangChu || !nguoiXem) return;
  const nhom = mayTinh ? nhomMayTinh(nguoiXem) : luoiTrangChu.nhom;
  const soChucNang = nhom.reduce((n, g) => n + g.o.length, 0);
  const bang = moBangTruot({
    title: "Tất cả chức năng",
    body: mayTinh
      ? [
          h("p", { class: "dash-tc-phu" }, `${soChucNang} chức năng theo quyền ${vaiCua(nguoiXem)}`),
          h("div", { class: "dash-tc-cot" }, ...nhom.map((g) => h("section", { class: "dash-tc-nhom" }, h("h3", { class: "dash-tc-ten" }, g.ten), ...g.o.map(dongChucNang)))),
        ]
      : nhom.map((g) => h("section", { class: "dash-tc-nhom" }, h("h3", { class: "dash-tc-ten" }, g.ten), h("div", { class: "dash-o-luoi" }, ...g.o.map((o) => oChucNang(o, false))))),
    foot: [],
    footClass: "dash-tc-foot",
    opener: nut,
  });
  bang?.dialog.classList.add("dash-tc");
  if (mayTinh) bang?.dialog.classList.add("dash-tc-mt");
}

/** Ô "Tất cả" (lưới điện thoại và thẻ Lối tắt máy tính). */
function nutTatCa(mayTinh: boolean): HTMLElement {
  const nut = h("button", { type: "button", class: "dash-o-muc", "aria-haspopup": "dialog" }, h("span", { class: "dash-o-hop dash-o-hop-tat-ca" }, icon("grid", 26)), h("span", { class: "dash-o-nhan" }, "Tất cả"));
  nut.addEventListener("click", () => moTatCa(nut, mayTinh));
  return nut;
}

/** Lưới điện thoại (bản vẽ 1.73): một hàng 4 chỗ, không lặp ô đã có tab (`luoiDienThoai`). */
function veLuoi(staff: Staff): void {
  const luoi = luoiDienThoai(staff);
  luoiTrangChu = luoi; // vẫn giữ: napHuyHieu đọc nhóm ô để biết có gọi số giấy tờ sắp hết hạn cho thẻ Lối tắt máy tính không
  const nav = byId("dash-o");
  if (trangChuQuanTri(staff)) {
    // Trang chủ của Quản trị (đặc tả 2026-12-19): ẩn lưới lối tắt điện thoại — mọi ô trong lưới đều có ở tab «Thiết lập» hoặc trang «Tôi».
    replaceChildren(nav);
    nav.hidden = true;
    return;
  }
  const cacO: HTMLElement[] = luoi.luoi.map((x) => oChucNang(x, true));
  if (luoi.coTatCa) cacO.push(nutTatCa(false));
  replaceChildren(nav, ...cacO);
  nav.hidden = false;
}

/** Thẻ "Lối tắt" máy tính (bản vẽ 1.73, cột phải): 7 ô + "Tất cả" (`loiTatMayTinh` — không có Tạo đơn vì thanh trên có nút). Không cần số liệu: dựng ngay. */
function veLoiTat(staff: Staff): void {
  const lt = loiTatMayTinh(staff);
  const cacO: HTMLElement[] = lt.luoi.map((x) => oChucNang(x, true));
  if (lt.coTatCa) cacO.push(nutTatCa(true));
  replaceChildren(byId("dash-loi-tat-luoi"), ...cacO);
  byId("dash-loi-tat").hidden = cacO.length === 0;
}

/**
 * Huy hiệu cần lời gọi riêng (giấy tờ sắp hết hạn, Góp ý) — MỘT lần cho cả lưới điện thoại lẫn dải chào máy tính. Hai hàm đếm giữ lời hỏi đang chạy
 * (web/vc-dem.ts, web/shell.ts feedbackBadge) nên thanh bên máy tính và dải chào dùng chung MỘT lời gọi. "Đơn hàng", "Dịch vụ & giá" dùng lại số trang đã tải.
 */
function napHuyHieu(): void {
  if (luoiTrangChu?.nhom.some((g) => g.o.some((x) => x.khoa === "sap-het-han"))) void demSapHetHan().then((n) => datHuyHieu("sap-het-han", n));
  void feedbackBadge().then((n) => datHuyHieu("gop-y", n));
}

// ---- Lời chào máy tính (bản vẽ "Trang chu Quan tri.dc.html", Claude Design 2026-10-02, bản 1.73) ------------------------------------------------------------
/** Nhãn vai người xem — CÙNG cách chân thanh bên ghi (web/shell.ts: tên quyền nối bằng " · "), không suy từng mã. */
function vaiCua(staff: Staff): string {
  return staff.permissions.map((p) => PERMISSION_LABEL[p]).join(" · ") || "Chưa có quyền";
}

/**
 * Lời chào máy tính: "Chào buổi …, <tên>", dưới là MỘT dòng «ngày · câu tóm tắt» (bản vẽ 05/12, TC-2: «Thứ Ba, 01/12/2026 · Có 4 việc chờ bạn» — câu tóm tắt nối vào
 * khi số liệu về), bên phải nhãn vai (bản vẽ không vẽ nhưng khổ 641–899px không có thanh bên nên bỏ là mất thông tin vai). Không còn lưới ô chức năng (đã có ở thanh bên)
 * — lối tắt nằm ở thẻ "Lối tắt". Điện thoại ẩn cả khối (CSS).
 */
function veDai(staff: Staff): void {
  const dai = byId("dash-dai");
  const now = new Date();
  replaceChildren(
    dai,
    h(
      "div",
      { class: "dash-dai-chu" },
      h("span", { class: "dash-dai-loi" }, h("span", { id: "dash-dai-buoi" }, `${loiChao(phutVN(now))}, `), h("span", { class: "dash-dai-ten" }, staff.fullName)),
      h("span", { class: "dash-dai-tom" }, h("span", { class: "dash-dai-ngay" }, ngayChao(now, true)), h("span", { id: "dash-dai-tom", hidden: true })),
    ),
    h(
      "div",
      { class: "dash-dai-nhan" },
      h("span", { class: "dash-dai-vai" }, vaiCua(staff)),
    ),
  );
  dai.hidden = false;
}

/**
 * Câu tóm tắt nối sau ngày (« · …»): có dòng «Đang chờ bạn» → câu của `cauTomTatViec` ("Có N việc chờ bạn"); không thì câu dự phòng "N đơn đi hôm nay"
 * (+ " · M việc cần xem lại" khi khối Cần xem lại có dòng) — chỉ khi số liệu đã về.
 */
function datTomTatDai(soChuyen: number, cauViec: string | null): void {
  const el = document.getElementById("dash-dai-tom");
  if (!el) return;
  el.textContent = ` · ${cauViec ?? (soViecXemLai > 0 ? `${soChuyen} đơn đi hôm nay · ${soViecXemLai} việc cần xem lại` : `${soChuyen} đơn đi hôm nay`)}`;
  el.hidden = false;
}

/**
 * Đồng hồ phút (máy tính): "Bây giờ", chuyến đã qua / sắp tới và "còn N phút" đi theo giờ thật mà không gọi lại máy chủ. MỘT bộ hẹn giờ cho cả trang; chỉ vẽ lại khi
 * đang xem Hôm nay, trang đang hiện, và tiêu điểm KHÔNG nằm trong nút chọn ngày hay danh sách chuyến (chỉ hai chỗ đó bị vẽ lại thay; tiêu điểm ở tiêu đề khối sau khi bấm thẻ "Chuyến hôm nay" không chặn — vẽ lại thay các dòng — không giật tiêu điểm của người đang dùng bàn phím).
 */
let dongHoPhut: number | undefined;
function batDongHoPhut(): void {
  if (dongHoPhut !== undefined) return;
  dongHoPhut = window.setInterval(() => {
    if (document.visibilityState !== "visible") return;
    const buoi = loiChao(phutVN(new Date()));
    const dai = document.getElementById("dash-dai-buoi");
    if (dai) dai.textContent = `${buoi}, `;
    const dt = document.querySelector(".dash-hero-xin");
    if (dt) dt.textContent = `${buoi},`;
    if (nguoiXem && dsDonChoGanNhat !== undefined && !byId("dash-gap").contains(document.activeElement)) datDaiGap(nguoiXem, dsDonChoGanNhat); // đơn chạm mốc 2 giờ thì dải hiện / đổi số mà không gọi máy chủ
    if (ngayDonChon !== 0 || !veGanNhat || byId("dash-today-days").contains(document.activeElement) || byId("dash-today-list").contains(document.activeElement)) return;
    renderToday(veGanNhat.data, veGanNhat.tien, veGanNhat.noDt);
  }, 60_000);
}

/** "Thứ Tư, 30/09" (điện thoại) / "Thứ Tư, 30/09/2026" (`coNam` — lời chào máy tính) — hôm nay theo giờ Việt Nam. */
function ngayChao(now: Date, coNam = false): string {
  const thu = new Intl.DateTimeFormat("vi-VN", { timeZone: "Asia/Ho_Chi_Minh", weekday: "long" }).format(now);
  // "en-GB" chỉ để lấy dạng số "dd/mm(/yyyy)": "vi-VN" không kèm năm cho ra "02-10" (gạch nối), lệch bản vẽ.
  const ngay = new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Ho_Chi_Minh", day: "2-digit", month: "2-digit", ...(coNam ? { year: "numeric" as const } : {}) }).format(now);
  return `${thu}, ${ngay}`;
}

/**
 * Dải đầu trang điện thoại (bản vẽ 1a): CHÍNH #topbar đổi kiểu ở khổ ≤640px trên trang này (CSS `body.trang-chu`), nên chuông thông báo giữ nguyên nút, ngăn tin
 * và cách đếm của web/thong-bao-ui.ts. Ở đây chỉ chèn thêm lời chào + ngày, nút Hướng dẫn, viên thuốc bảo trì — máy tính ẩn cả ba bằng CSS.
 * Chèn SAU initShell(): initShell() dựng lại #topbar từ đầu.
 */
function dungDauTrang(staff: Staff): void {
  const topbar = byId("topbar");
  const chao = h(
    "div",
    { class: "dash-hero-chao" },
    // Bản vẽ 1.73 (1c, 1d): lời chào theo buổi (như máy tính) và vai người xem sau ngày.
    h("span", { class: "dash-hero-xin" }, `${loiChao(phutVN(new Date()))},`),
    h("span", { class: "dash-hero-ten" }, staff.fullName),
    h("span", { class: "dash-hero-ngay" }, `${ngayChao(new Date())} · ${vaiCua(staff)}`),
  );
  const avatar = topbar.querySelector(".bar-avatar");
  if (avatar) avatar.after(chao);
  else topbar.append(chao);
  topbar.append(h("a", { class: "dash-hero-nut", href: "/huong-dan?the=1", "aria-label": "Hướng dẫn" }, icon("help")));
}

function ganOTim(): void {
  byId("dash-tim").addEventListener("submit", (e) => {
    e.preventDefault();
    // Cùng đích với ô tìm trên thanh công việc máy tính (web/shell.ts): danh sách Đơn hàng lọc theo `q`.
    location.assign(`/orders?q=${encodeURIComponent((byId("dash-tim-o") as HTMLInputElement).value.trim())}`);
  });
}

/** Một ô của khối số liệu điện thoại (bản vẽ 1a: một thẻ chia 2×2) — nhãn có biểu tượng, số lớn, dòng phụ; bấm → Đơn hàng. */
function oSo(iconName: IconName, nhan: string, phamVi: PhamVi, giaTri: string, phu: string, lop?: string): HTMLElement {
  return h(
    "a",
    { class: "dash-so-o", href: "/orders" },
    h("span", { class: "dash-so-nhan" }, icon(iconName, 16), h("span", null, nhan)),
    h("span", { class: `dash-pham-vi is-${phamVi === "CUA_TOI" ? "cua-toi" : "cong-ty"}`, "data-pham-vi": phamVi }, NHAN_PHAM_VI[phamVi]),
    h("span", { class: lop ? `dash-so-gt ${lop}` : "dash-so-gt" }, giaTri),
    h("span", { class: "dash-so-phu" }, phu),
  );
}

/** Thứ tự bản vẽ: Còn thiếu · Doanh thu của tôi · Chờ xác nhận · Chưa phụ trách — cùng số với thẻ số liệu máy tính (renderSoMayTinh), tiền viết đủ kiểu «2.800.000 ₫» (G-06d). */
function renderSoDienThoai(staff: Staff, data: Api.DashboardResponse, unpaid: Api.UnpaidSummaryResponse | null): void {
  if (trangChuQuanTri(staff)) {
    // Trang chủ của Quản trị (đặc tả 2026-12-19): không ô số; điện thoại dùng thẻ «Đang chờ bạn» (cùng số «Còn thiếu», «Chưa phụ trách»).
    replaceChildren(byId("dash-so"));
    byId("dash-so").hidden = true;
    return;
  }
  const rev = data.revenueWeek;
  // Hai ô «Của tôi» chỉ cho người lập được đơn (coOSoCuaToi, chủ 28/10); Kế toán còn hai ô «Còn thiếu», «Chưa phụ trách» trên một hàng.
  const cuaToi = coOSoCuaToi(staff);
  replaceChildren(
    byId("dash-so"),
    unpaid
      ? oSo("money", "Còn thiếu", PHAM_VI_O_TRANG_CHU.conThieu, vnd(unpaid.total), unpaid.count === 0 ? "Không có đơn nào" : `${unpaid.count} đơn`, "dash-so-thieu")
      : oSo("money", "Còn thiếu", PHAM_VI_O_TRANG_CHU.conThieu, "—", "Chưa tải được số"),
    ...(cuaToi
      ? [
          oSo("chart", "Doanh thu của tôi", PHAM_VI_O_TRANG_CHU.doanhThu, vnd(rev.total), `Tuần này · ${rev.count} đơn`, "dash-so-doanh-thu"),
          oSo("doc-check", "Đơn nháp", PHAM_VI_O_TRANG_CHU.donNhap, String(data.draftCount), "Nháp của bạn, chưa xác nhận"),
        ]
      : []),
    oSo("assign", "Chưa phụ trách", PHAM_VI_O_TRANG_CHU.chuaPhuTrach, String(data.unassignedCount), "Chờ người nhận"),
  );
  byId("dash-so").hidden = false;
}

const LOI_SO_LIEU = "Không tải được số liệu. Kiểm tra mạng rồi thử lại.";
/**
 * Dải báo lỗi của Trang chủ (`#error`): biểu tượng + câu + nút "Thử lại" (tải lại số liệu, không tải lại trang) — bản vẽ điện thoại 1f và máy tính v2 (máy tính:
 * nút viền đỏ, trên nội dung). Cả khi chỉ số "Còn thiếu" không tải được (ô đó hiện "—"). `null` = gỡ. (Câu "Không có kết nối mạng…" của initShell() vẫn ghi
 * thẳng `textContent` vào cùng phần tử.)
 */
function baoLoi(cau: Child): void {
  const el = byId("error");
  if (cau === null || cau === false || cau === undefined || cau === "") {
    el.hidden = true;
    replaceChildren(el);
    return;
  }
  const nut = h("button", { type: "button", class: "dash-loi-nut" }, "Thử lại");
  nut.addEventListener("click", () => {
    if (!nguoiXem) return;
    baoLoi(null);
    byId("loading").hidden = false;
    void taiDashboard(nguoiXem, false, true);
  });
  replaceChildren(el, h("span", { class: "dash-loi-ico", "aria-hidden": "true" }, icon("alert", 20)), h("span", { class: "dash-loi-chu" }, cau), nut);
  el.hidden = false;
}

// Gọi sớm (web/goi-som.ts) theo bản nhớ khung (ADR-0035): CHỈ khi máy này lần trước thuộc người xem được mọi đơn (`seesAll` — cùng điều kiện
// homeRedirect) thì gửi số liệu Trang chủ NGAY, song song với /api/auth/me. Không có bản nhớ → gọi sau initShell() như cũ. Tài khoản chỉ Đối
// tác không bao giờ gọi route này (trang-chu-smoke.mjs I-1); bản nhớ cũ sai thì máy chủ trả 403 và kết quả bị bỏ.
const nho = layKhungNho();
const layDashboard = nho?.seesAll === true ? goiSom(() => api<Api.DashboardResponse>("/api/orders/dashboard")) : () => api<Api.DashboardResponse>("/api/orders/dashboard");
// Khối "Cần xem lại" (hai API của quản trị): bản nhớ nói lần trước là quản trị → gửi sớm luôn. Vẫn chỉ DÙNG khi canSeeReviewAlerts(staff) thật đồng ý.
const nhoAdmin = nho?.admin === true;
const layCatalogAdmin = nhoAdmin ? goiSom(() => api<Api.CatalogAdminResponse>("/api/catalog/admin")) : () => api<Api.CatalogAdminResponse>("/api/catalog/admin");
// ADR-0038: hàng đợi Góp ý chỉ Toàn quyền (`feedback.triage`) — bản nhớ không biết điều đó nên KHÔNG gọi sớm; chỉ gọi khi can() đồng ý.
const layFeedback = () => api<Api.FeedbackQueueResponse>("/api/feedback");

async function main(): Promise<void> {
  initSectionIcons();
  ganOTim();
  // Cùng luật với web/shell.ts (chấm `.new-dot`): bấm Quay lại từ /help, trang được phục hồi nguyên trạng từ bộ đệm lùi/tiến — đã xem bản mới thì gỡ chấm ô Hướng dẫn.
  window.addEventListener("pageshow", (e) => {
    if (e.persisted && !helpHasNews()) for (const cham of document.querySelectorAll(".dash-o-cham")) cham.remove();
  });
  const staff = await initShell();
  // Tài khoản chỉ Đối tác: Trang chủ (dashboard văn phòng) không dành cho họ → sang thẳng Đơn hàng, TRƯỚC khi gọi
  // dashboard (không để lộ 403). `replace` để nút Quay lại không dội về "/" (src/shared/start-page.ts).
  const redirect = homeRedirect(staff);
  if (redirect) {
    location.replace(redirect);
    return;
  }
  // Lời chào, ô tìm và ô chức năng hiện NGAY khi biết người dùng (cả hai khổ); số liệu + chuyến đón hiện khung xương tới khi về (bản vẽ điện thoại 1e, máy tính v2).
  // Viên bảo trì (cả hai khổ) suy từ dải "Đang ở chế độ bảo trì" chung của khung (web/shell.ts) — đã dựng xong khi initShell() trả về.
  nguoiXem = staff;
  document.body.classList.toggle("trang-chu-quan-tri", trangChuQuanTri(staff)); // CSS: điện thoại hiện «Đang chờ bạn», bỏ dòng lặp ở «Cần xem lại»
  dungDauTrang(staff);
  veLuoi(staff);
  veDai(staff);
  veLoiTat(staff);
  napHuyHieu();
  await taiDashboard(staff);
  if (!dangChoHien(staff)) {
    // Điện thoại / iPad dựng đứng: hai nguồn ngoài chưa tải. Cửa sổ rộng ra tới khổ máy tính thì tải và vẽ lại MỘT lần rồi tự gỡ người nghe (khuôn web/shell.ts).
    const khiDoiKho = (): void => {
      if (!khoiHien()) return;
      window.removeEventListener("resize", khiDoiKho);
      void taiDashboard(staff);
    };
    window.addEventListener("resize", khiDoiKho);
  }
  batDongHoPhut();
  // Bảng tin (ADR-0022, TD-3): đơn đổi / vừa nối lại → tải lại số liệu và danh sách hôm nay. Đăng ký MỘT lần, sau lần tải đầu; bộ gộp bảo đảm
  // một đợt tin + `can-tai-lai` đến cùng lúc không chạy hai lần tải song song.
  const lamMoi = taoBoLamMoi(() => taiDashboard(staff, true));
  window.addEventListener("don-thay-doi", () => void lamMoi.yeuCau());
  window.addEventListener("can-tai-lai", () => void lamMoi.yeuCau());
}

/**
 * Tải dữ liệu Trang chủ và dựng ba ô số + "Chưa phụ trách" + danh sách hôm nay + doanh thu tuần (một lời gọi `GET /api/orders/dashboard`).
 * `lamMoi` (theo tin của Bảng tin): không hiện lại khung "đang tải", không chạy lại "Cần xem lại" (không phụ thuộc đơn, gọi thêm hai API của Admin),
 * và lỗi mạng thì giữ nguyên số cũ đang hiện (không xoá khối, không dựng banner lỗi).
 */
async function taiDashboard(staff: Staff, lamMoi = false, taiMoi = false): Promise<void> {
  const loadingEl = byId("loading");
  try {
    // loadReview() không bao giờ ném lỗi (allSettled + canSeeReviewAlerts() chặn trước) — gọi song song với
    // dashboard chính, không làm chậm phần còn lại của trang.
    // Nguồn số của "Việc của bạn": CHỈ gọi route mà nguonCanTai(staff) đòi (không gọi route chỉ-quản-trị cho người không phải quản trị); lỗi mạng một nguồn → null cho khoá đó.
    const canTai = nguonCanTai(staff);
    const lay = !ngoaiDaTai && dangChoHien(staff);
    staffDangXem = staff;
    // ADR-0136 Đ9: đơn chờ xác nhận — gọi mọi khổ (điện thoại cũng cần số cho dải riêng); chỉ người giữ ô xét duyệt (`nguonCanTai`). Lỗi → null ("—"), không phải 0.
    // Giữ CẢ danh sách (không chỉ hai số): dải việc gấp cần `ngayDi`, `guiLuc` của từng đơn (Phương án A).
    const layDonCho = canTai.includes("donCho")
      ? api<Api.DonChoXacNhanResponse>("/api/orders/cho-xac-nhan").then((r) => r.don, () => null)
      : Promise.resolve(undefined);
    // ADR-0142 Đ6: thẻ «Đơn chưa có người phụ trách». Số = đơn hiện được + đơn chờ xác nhận chỉ là con số (Kế toán). Lỗi → null ("—" + Thử lại), không phải 0.
    const layChuaBanHang = canTai.includes("chuaBanHang")
      ? api<Api.ChuaCoBanHangResponse>("/api/orders/chua-co-ban-hang").then((r) => r.don.length + r.soDonChoXacNhanAn, () => null)
      : Promise.resolve(undefined);
    // ADR-0184: thẻ «Xe thiếu giấy tờ — đã cho chạy» (chỉ người có ô trip.override). Lỗi → null ("—" + Thử lại), không phải 0.
    const layChoChayThieu = canTai.includes("choChayThieu")
      ? api<Api.ChoChayThieuDemResponse>("/api/van-chuyen/cho-chay-thieu/dem").then((r) => r.count, () => null)
      : Promise.resolve(undefined);
    const [data, review, unpaid, ngoai, dsDonCho, soDoiChieu, soThuTruoc, soChuaBanHang, soChoChayThieu] = await Promise.all([
      layDashboard(),
      lamMoi ? undefined : loadReview(staff, taiMoi || soXemLaiGanNhat === null),
      api<Api.UnpaidSummaryResponse>("/api/ledger/unpaid-summary").catch(() => null), // sổ tiền lượt 1: ô "Còn thiếu tiền" rời dashboard của orders
      lay
        ? Promise.allSettled([
            canTai.includes("dieuChinh") ? api<Api.YeuCauDieuChinhListResponse>("/api/ledger/adjustment-requests").then((r) => r.choDuyetChoToi) : undefined,
            // Trùng một lời gọi với feedbackBadge() của shell.ts (nó trả mine+queue, không export queue; đổi sẽ động byte gói orders) — chấp nhận, chỉ Toàn quyền.
            canTai.includes("gopY") ? api<Api.FeedbackBadgeResponse>("/api/feedback/badge").then((r) => r.queue) : undefined,
            // ADR-0187 Đ3 mức (a): số dòng tiền tự ghi đơn mình lập chưa soát — chỉ người soát được (`nguonCanTai`).
            canTai.includes("tuGhi") ? api<Api.TuGhiDemResponse>("/api/ledger/tu-ghi/dem").then((r) => r.chuaSoat) : undefined,
          ])
        : null,
      layDonCho,
      taiDoiChieu(staff, lamMoi), // số cho dòng «Chờ đối chiếu» (khối chi tiết cũ vẫn dựng ở đây); cổng giữ nguyên
      taiThuTruoc(staff, lamMoi),
      layChuaBanHang,
      layChoChayThieu,
    ]);
    const donCho = dsDonCho === undefined ? undefined : dsDonCho === null ? null : { count: dsDonCho.length, quaHan: dsDonCho.filter((d) => d.quaHan).length };
    datDaiDonChoDienThoai(donCho);
    // Số "còn lại" cho cả ba ngày của khối "Chuyến đón" (Hôm nay / Ngày mai / Ngày kia — góp ý YC-0007); billing nhận tối đa 100 mã một lần.
    const maDon = [...new Set([...data.today, ...data.tomorrow, ...data.dayAfter].map((o) => o.id))].slice(0, 100);
    const so: Pick<Api.LedgerBalancesResponse, "balances" | "noDoiTac"> = maDon.length
      ? await api<Api.LedgerBalancesResponse>("/api/ledger/balances", { method: "POST", body: { orderIds: maDon } }).catch(() => ({ balances: {} }))
      : { balances: {} };
    const tien = so.balances;
    loadingEl.hidden = true;
    // Lần trước lỗi mà lần này được → gỡ dải. Chỉ thiếu số "Còn thiếu" → dải "Thử lại" (bản vẽ điện thoại 1f, máy tính v2), ô đó hiện "—".
    if (review !== undefined) {
      renderReview(review.alerts);
      soXemLaiGanNhat = soXemLai(review.alerts, review.loi);
      quaHanGanNhat = { doiChieu: review.alerts?.doiChieu?.count ?? null, thuTruoc: review.alerts?.thuTruoc ?? null };
    }
    if (ngoai) {
      soNgoaiGanNhat = { dieuChinh: soTuKetQua(ngoai[0]), gopY: soTuKetQua(ngoai[1]), tuGhi: soTuKetQua(ngoai[2]) };
      ngoaiDaTai = soNgoaiGanNhat.dieuChinh !== null && soNgoaiGanNhat.gopY !== null && soNgoaiGanNhat.tuGhi !== null; // có nguồn lỗi thì lần làm mới sau thử lại
    }
    // Dựng khối "Việc của bạn" SAU renderReview (thẻ "Cần xem lại" cuộn tới khối đó nên khối phải hiện cùng nguồn) và TRƯỚC dòng tóm tắt (nó lấy câu từ thẻ).
    const nguon: NguonSo = {
      nhap: data.draftCount, chuaPhuTrach: data.unassignedCount, chuaBanHang: soChuaBanHang, choChayThieu: soChoChayThieu, conThieu: unpaid, xemLai: soXemLaiGanNhat,
      dieuChinh: soNgoaiGanNhat.dieuChinh, gopY: soNgoaiGanNhat.gopY, tuGhi: soNgoaiGanNhat.tuGhi, donCho, doiChieu: soDoiChieu, thuTruoc: soThuTruoc, doiChieuQuaHan: quaHanGanNhat.doiChieu, thuTruocChiTiet: quaHanGanNhat.thuTruoc,
    }; // `chuyenHomNay` không còn nguồn: «Đơn đi hôm nay» là chính thẻ Chuyến đón (Phương án A)
    // Dải lỗi chung (thiếu số "Còn thiếu"): máy tính (và điện thoại của Quản trị) mà thẻ "Đơn còn thiếu tiền" đang hiện "—" + Thử lại thì thẻ là chỗ thử lại DUY NHẤT (không cộng nút ở dải); điện thoại (thẻ ẩn) vẫn dùng dải.
    baoLoi(unpaid || (dangChoHien(staff) && dongCuaBan(staff, nguon).some((t) => t.khoa === "conThieu")) ? null : LOI_SO_LIEU);
    datTomTatDai(data.today.length, renderDangCho(staff, nguon));
    datDaiGap(staff, dsDonCho);
    datHuyHieu("don-hang", data.draftCount); // huy hiệu ô "Đơn hàng" = số đơn chưa xác nhận (quyết định 8 của chủ dự án — cùng số huy hiệu thanh bên)
    renderSoMayTinh(staff, data);
    // Bản vẽ 05/12 (TC-6): cột RỘNG (Đang chờ bạn, hai khối chi tiết, Cần xem lại) ẩn hẳn khi mọi khối trong đó ẩn — cột hẹp (Doanh thu, Đơn đi) chiếm cả hàng.
    // Cột hẹp luôn có «Đơn đi» nên không bao giờ ẩn cả cột. Điện thoại: hai cột là vỏ display: contents, cột rộng chỉ ẩn khi mọi khối con đã ẩn nên không mất gì.
    byId("dash-cot-chinh").hidden = byId("dash-dang-cho").hidden && byId("dash-doi-chieu").hidden && byId("dash-thu-truoc").hidden && byId("dash-review").hidden;
    renderSoDienThoai(staff, data, unpaid);
    renderToday(data, tien, so.noDoiTac);
    // Chỉ hiện khối nội dung SAU KHI dựng xong dữ liệu thật — lúc đang tải/lỗi giữ ẩn (tránh khối rỗng đọng lại cạnh skeleton/banner lỗi).
    byId("dash-grid").hidden = false;
  } catch (err) {
    if (lamMoi) return; // làm mới lặng lẽ: giữ số cũ
    loadingEl.hidden = true;
    baoLoi(err instanceof ApiError ? err.message : LOI_SO_LIEU); // câu của bản vẽ (điện thoại 1f, máy tính v2), nút "Thử lại" ngay cạnh
  }
}
void main();
