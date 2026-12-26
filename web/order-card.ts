// Thẻ đơn rút gọn 2 dòng (+ dòng "Đón tại" khi có nơi đón — góp ý T5) + nút xổ xuống (Đợt E Phần A, đặc tả docs/superpowers/specs/2026-09-23-dot-e-the-don-gon-va-bieu-tuong.md §A;
// LUẬT KHUNG 30/10/2026 (chủ duyệt; docs/superpowers/plans/2026-10-30-sua-hien-thi-va-luat-khung.md): DOM dưới đây giữ nguyên, khối «Luật khung 30/10» cuối
// public/app.css xếp lại — thẻ ba hàng, KHÔNG cắt tên khách / số khách / còn thu (thay quyết định «đúng 2 dòng» bên dưới); ở trang Đơn hàng, khi vùng chứa danh sách
// đủ rộng thì thành bảng thẳng cột (đo theo vùng nội dung, không theo cửa sổ — bảng lưới của phần «Khung gốc giao diện» trong app.css, ADR-0222).
// Các câu «đúng 2 dòng», «cắt bằng …» trong chú thích tệp này là lịch sử Đợt E.
// bố cục ĐÃ SỬA theo hai quyết định của chủ dự án 2026-09-24 — xem mục "Vòng sửa 2026-09-24" ở cuối đặc tả đó:
// (1) GIỮ tên khách + mã đơn (Phần A trước đó làm mất, đã sửa); (2) đúng 2 dòng THẬT ở mọi khổ, kể cả 390px —
// "đã trả"/"tổng" chuyển hẳn vào phần xổ để nhường chỗ, dòng 2 KHÔNG được xuống hàng.
// Dùng ở /orders (web/orders.ts). THIẾT KẾ để dùng lại cho màn "Việc của tôi" (web/account.ts) khi ADR-0017
// (docs/adr/ADR-0017-huong-dan-vien-xem-tien-can-thu.md — proposed, CHƯA duyệt) được chủ dự án duyệt: hướng dẫn
// viên chỉ được xem "còn thu" + "đã trả", KHÔNG tổng tiền, KHÔNG giá từng gói. CHƯA nối (web/account.ts không đổi).
// Tham số `money` ("no-total" / "none") chưa từng có nơi gọi nên đã gỡ 15/12/2026 lấy chỗ cho nút của ADR-0271 (trần gói trang Đơn hàng).
//
// Cấu trúc DOM cố ý KHÔNG lồng nút xổ vào trong thẻ <a>: `button.order-card-toggle` là ANH EM của `a.order-row`
// (cả hai nằm trong `div.order-card-head` chỉ để xếp cạnh nhau bằng flexbox — KHÔNG phải quan hệ cha/con giữa
// <a> và <button>), `div.order-card-details` là con của `div.order-card`, cũng không lồng trong <a>. Bấm nút xổ vì
// vậy KHÔNG BAO GIỜ điều hướng, CHẮC CHẮN đúng ở mọi engine, không cần preventDefault/stopPropagation như số điện
// thoại, và không phải tin vào việc trình duyệt tự chặn điều hướng khi click một nút lồng trong <a> — đã THỬ đột
// biến: lồng button vào bên trong <a> rồi bấm bằng `.click()` trong Chrome headless KHÔNG điều hướng và axe-core
// (bản dùng ở kịch bản kiểm) cũng KHÔNG báo lỗi — nghĩa là việc lồng "trông có vẻ an toàn" ở MỘT engine, nhưng đây
// là app PWA chạy trên Safari/WebKit thật của iPhone, khác engine — không có bằng chứng hành vi đó bền vững ở đó.
// Giữ anh em là cách CHẮC CHẮN không phụ thuộc hành vi ngầm của trình duyệt, đổi lại được — bề mặt, đã tự quyết
// theo P8).
// KHUNG GỐC (ADR-0222, 21/11/2026): thẻ đơn mang thêm lớp và vùng ô của bảng lưới (`the-dong`, `bang-hang`, `bang-gop`, `data-o`) — ở trang Đơn hàng
// (khuôn Danh sách) vùng nội dung từ 800 thì thẻ thành một dòng bảng thẳng cột theo khuôn cột của src/shared/bang-don.ts; ở chỗ khác các lớp này không có tác dụng.
// LÔ 2 THÍ ĐIỂM (05/12/2026, bản khảo sát màn Đơn hàng DH-1, DH-2, DH-5, DH-9): thẻ năm hàng — (số thứ tự) tên khách + huy hiệu / ngày đi · giờ đón · dịch vụ
// (chữ phụ) / số điện thoại · số khách · «Còn thu» dạt phải / «Đón tại» / nhãn kế toán. Tên dịch vụ lên dòng (trước chỉ ở phần xổ); tiền viết đủ ở mọi khổ (bỏ
// cách viết gọn «450k ₫» của Đợt E); phần xổ bỏ hai dòng «Khách: …», «Số khách: …» vì tên và số khách trên dòng không còn bị cắt (luật khung 30/10).
import { type OrderStatus } from "./api";
import { h, replaceChildren, type Child } from "./dom";
import { dateTime, ngayNganHomNay, paxCountsShort, trangThaiHienThi, vnd } from "./format";
import { icon } from "./icons";
import { o as vungO } from "./khung";
import { huyHieuTrangThai } from "./huy-hieu-don";
import { type PaxCounts } from "../src/shared/order-lines";
import { NHAN_DA_NHAP } from "../src/shared/nhap-ke-toan";
import { VUNG_O_DON } from "../src/shared/bang-don";

export interface OrderCardData {
  id: string;
  /** Đích khi bấm vào hai dòng hiện ngay (thường `/order?id=…`). */
  href: string;
  orderCode: string;
  status: OrderStatus;
  departDate: string | null;
  pickupTime: string | null;
  customerName: string;
  customerPhone: string;
  pax: PaxCounts;
  /** Mốc sổ tiền (ADR-0025) — nhãn "Đã giao – đã thu đủ" / "Hoàn thành" suy ra bằng `trangThaiHienThi`. */
  deliveredAt?: string | null;
  completedAt?: string | null;
  /** Vắng = máy chủ không gửi Tổng bán lẻ (Kế toán thuần xem đơn đối tác — ADR-0226). */
  total?: number;
  serviceNames: string[];
  staffName: string;
  createdAt: string;
  customerNote: string | null;
  pickupPlace: string | null;
  /** Số thứ tự trong danh sách (1, 2, 3…); bỏ qua = không hiện. */
  index?: number;
  /** ADR-0060 A-12: máy chủ chỉ gửi `true` khi đơn đã nhập phần mềm kế toán VÀ người xem qua ô xem dấu — vắng = không hiện gì. */
  nhapKeToan?: true;
  /** ADR-0166 câu 5: máy chủ chỉ gửi `true` khi đơn nháp đã gửi đi kiểm vé và chưa ai quyết → nhãn «Chờ xác nhận»; vắng = đơn nháp ghi «Chưa xác nhận». */
  dangCho?: true | undefined;
  /** ADR-0284 Đ6 mục 2: người xem chỉ được thấy số cần thu ⇒ thẻ không có «Tổng», «Đã trả», «Đối tác nợ Tour Đảo»; web/don-can-thu.ts điền số cần thu. */
  chiCanThu?: true;
  /** ADR-0295 Đ-E5: người xem là tài khoản Đối tác ⇒ thẻ không có dòng «Tổng» (giá bán) ở mọi đơn; số trên thẻ là số còn phải trả Tour Đảo. */
  anTong?: boolean;
}

export interface OrderCardResult {
  /** Thẻ hoàn chỉnh (`div.order-card`) — nối thẳng vào danh sách. */
  el: HTMLElement;
  /** Chỗ giữ dòng người phụ trách bên trong phần xổ xuống — `web/orders.ts` điền tên sau khi `GET /api/dispatch/handlers` về (mẫu `is-pending`, giống trước Đợt E). */
  handlerSlot: HTMLElement;
  /** Chỗ giữ "Còn thu" / "Đã trả" — điền bằng `dienTien` khi số của billing về (sổ tiền lượt 1). */
  tien: { tienSlot: HTMLElement; daTraSlot: HTMLElement; an0?: boolean };
}

/** "Xe 7 chỗ" · "Xe 7 chỗ +2 dịch vụ" · "" (đơn chưa có dịch vụ nào — ô bị bỏ qua, không hiện "—"). */
function serviceLine(names: readonly string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0]!;
  return `${names[0]} +${names.length - 1} dịch vụ`;
}

export function orderCard(o: OrderCardData): OrderCardResult {
  const when = o.departDate ? `${ngayNganHomNay(o.departDate)}${o.pickupTime ? ` · ${o.pickupTime}` : ""}` : "Chưa có ngày đón";
  const detailsId = `order-details-${o.id}`;
  const svc = serviceLine(o.serviceNames);

  // ---- Hàng 1: (số thứ tự) · tên khách (xuống dòng khi dài, không cắt) · huy hiệu trạng thái bên phải ----
  const line1 = h(
    "div",
    { class: "order-row-top bang-gop" },
    o.index !== undefined && h("span", { class: "order-row-index", "data-an-bang": "" }, `${o.index}.`),
    h("span", { class: "order-row-name", ...vungO(VUNG_O_DON.ten) }, o.customerName),
    (() => {
      const tt = trangThaiHienThi(o);
      return huyHieuTrangThai(tt, vungO(VUNG_O_DON.trangThai));
    })(),
  );

  // ---- Hàng 2 (DH-1, DH-2): ngày đi · giờ đón · dịch vụ, chữ phụ. Trong bảng thẳng cột: ngày về cột «Ngày đi», dịch vụ về vùng «dv» (cột riêng ở khuôn rộng,
  // dòng phụ dưới số điện thoại ở khuôn vừa), dấu « · » ẩn (data-an-bang). Đơn chưa có dịch vụ thì không có dấu lẫn ô. ----
  const line2a = h(
    "div",
    { class: "order-row-sub bang-gop" },
    h("span", { class: "order-row-when", ...vungO(VUNG_O_DON.ngay) }, when),
    ...(svc ? [h("span", { "data-an-bang": "" }, " · "), h("span", vungO(VUNG_O_DON.dichVu), svc)] : []),
  );

  // ---- Hàng 3: SĐT (bấm gọi) · số khách (bản rút gọn) · "Còn thu" dạt phải (được xuống hàng, không cắt — luật khung 30/10) ----
  const line2: Child[] = [
    h(
      "span",
      { class: "order-row-phone icon-label", ...vungO(VUNG_O_DON.sdt), onclick: (e: Event) => { e.preventDefault(); e.stopPropagation(); location.href = `tel:${o.customerPhone}`; } },
      icon("handset", 16),
      o.customerPhone,
    ),
  ];
  const pax = paxCountsShort(o.pax);
  if (pax) line2.push(h("span", { class: "order-row-pax icon-label", ...vungO(VUNG_O_DON.khach) }, icon("guests", 16), pax));
  // Sổ tiền lượt 1 (ADR-0026 đ9): "Còn thu" / "Đã trả" là số của billing — chỗ trống điền SAU (`dienTien`, một lời gọi `POST /api/ledger/balances` cho cả
  // trang); chưa có số thì ẩn, không đoán.
  const tienSlot = h("span", { class: "order-row-remaining", ...vungO(VUNG_O_DON.tien), "data-so": "", "data-can-thu": o.chiCanThu ? o.id : null, hidden: true });
  line2.push(tienSlot);

  // ---- Hàng 4 (góp ý T5, 2026-09-30; trước lô 2 gọi là «dòng 3»): "Đón tại" luôn thấy — chỉ khi đơn có nơi đón; một hàng, dài thì cắt "…" (tên đầy đủ vẫn ở
  // phần xổ). Nới quyết định "đúng 2 dòng" của Đợt E — ghi làm câu hỏi cho chủ ở docs/design/gop-y-2026-09-30/README.md.
  const line3 = o.pickupPlace
    ? h("div", { class: "order-card-line3", ...vungO(VUNG_O_DON.noiDon) }, icon("pin", 16), h("span", { class: "order-row-place" }, "Đón tại ", o.pickupPlace))
    : null;

  // ADR-0060 A-12: nhãn "Đã nhập phần mềm kế toán" — hàng 5, riêng một hàng, dùng lại khuôn hàng «Đón tại». YC-0018 (24/10): thêm
  // nền xanh nhạt + viền bo tròn (`nhap-kt-noi`) để Kế toán liếc là thấy — chỉ CSS, token màu có sẵn.
  const lineKt = o.nhapKeToan
    ? h("div", { class: "order-card-line3 money-ok nhap-kt-noi", ...vungO(VUNG_O_DON.nhapKeToan), "data-nhap-ke-toan": "" }, icon("doc-check", 16), h("span", { class: "order-row-place" }, NHAN_DA_NHAP))
    : null;

  const link = h(
    "a",
    { class: "order-row bang-hang", href: o.href },
    line1,
    line2a,
    h("div", { class: "order-card-line2 bang-gop" }, ...line2),
    line3,
    lineKt,
  );

  const toggle = h("button", {
    type: "button",
    class: "order-card-toggle",
    "aria-expanded": "false",
    "aria-controls": detailsId,
    "aria-label": "Xem thêm chi tiết đơn",
    onclick: () => {
      const willOpen = details.hidden;
      details.hidden = !willOpen;
      toggle.setAttribute("aria-expanded", String(willOpen));
    },
  });

  const head = h("div", { class: "order-card-head the-dong-dau" }, link, toggle);

  // ---- Phần xổ xuống: Mã đơn · Đã trả · Tổng · Nơi đón (đủ chữ) · Người lập · Ngày giờ lập · Ghi chú · Người phụ trách ----
  // Thứ tự và bộ trường gốc theo yêu cầu chủ dự án 2026-09-24. Lô 2 thí điểm (05/12/2026) bỏ ba dòng nay đã hiện trên dòng đơn: «Khách: <tên>» và
  // «Số khách: …» (thêm hồi Đợt E vì dòng 1 cắt tên, dòng 2 co số khách bằng «…» — luật khung 30/10 đã bỏ việc cắt, DH-9) và tên dịch vụ (DH-1).
  // «Đón tại» vẫn ở đây vì dòng «Đón tại» trên thẻ cắt «…» khi dài.
  const handlerSlot = h("div", { class: "order-row-handler is-pending" });
  const detailLines: Child[] = [h("div", null, "Mã đơn: ", o.orderCode)];
  const daTraSlot = h("div", { hidden: true });
  detailLines.push(daTraSlot);
  // ADR-0295 Đ-E5: tài khoản Đối tác (`anTong`, trang Đơn hàng truyền) không có dòng «Tổng» (giá bán) ở mọi đơn, kể cả nháp, chờ, huỷ: số trên thẻ là số còn phải trả Tour Đảo.
  // Đơn mang `chiCanThu` thì máy chủ đã không gửi `total` (ADR-0295 C2) nên không cần hỏi cờ đó ở đây — gói trang Đơn hàng đang đúng trần dung lượng.
  if (o.total !== undefined && !o.anTong) detailLines.push(h("div", null, "Tổng ", vnd(o.total)));
  if (o.pickupPlace) detailLines.push(h("div", null, "Đón tại ", o.pickupPlace));
  if (o.staffName) detailLines.push(h("div", null, "Người lập: ", o.staffName));
  detailLines.push(h("div", null, "Lập lúc: ", dateTime(o.createdAt)));
  if (o.customerNote) detailLines.push(h("div", { class: "order-row-note" }, o.customerNote));
  detailLines.push(handlerSlot);
  const details = h("div", { id: detailsId, class: "order-card-details the-dong-xo", hidden: true }, ...detailLines);

  const el = h("div", { class: "order-card the-dong" }, head, details);
  return { el, handlerSlot, tien: { tienSlot, daTraSlot, an0: o.anTong } };
}

/**
 * Điền "Còn thu" (dòng 2) + "Đã trả" (phần xổ) từ số của billing. `t` vắng = chưa biết → giữ ẩn.
 * ADR-0226: `n` có (đơn đối tác của Kế toán thuần, máy chủ không gửi số bán lẻ) ⇒ dòng 2 là số nợ với nhãn máy chủ chọn theo dấu, phần xổ là «Tour Đảo đã thu hộ tiền mặt».
 */
export function dienTien(slots: { tienSlot: HTMLElement; daTraSlot: HTMLElement; /** Tài khoản Đối tác: dòng phụ 0 ₫ («Đã trả 0 ₫», «Tour Đảo đã thu hộ tiền mặt 0 ₫») không hiện. */ an0?: boolean }, t: { daThu: number; conLai: number } | undefined, n?: { no: number; thuHoTienMat: number; nhan: string; nhanThuHo: string }): void {
  const x = n ? ([n.nhan, n.no > 0, Math.abs(n.no), n.nhanThuHo, n.thuHoTienMat] as const) : t && (["Còn thu", t.conLai !== 0, t.conLai, "Đã trả", t.daThu] as const);
  if (!x || !slots.tienSlot.isConnected || slots.tienSlot.dataset.canThu) return;
  // Chữ «Còn thu» ẩn khi thẻ nằm trong bảng thẳng cột (đầu cột đã ghi) — data-an-bang của khung gốc.
  // Số viết đủ ở mọi khổ (DH-5, 05/12/2026): cách viết gọn «450k ₫» chỉ có vì luật cũ cấm dòng 2 xuống hàng.
  // 11/12/2026 (chủ dự án): nhãn «Đối tác nợ Tour Đảo» cũng ẩn trong bảng (data-an-bang="n") — đầu cột có chỉ dấu «i» ghi chú, phần khung hiện chỉ dấu khi có dòng mang dấu này.
  // Riêng chiều ngược (Tour Đảo cần trả lại đối tác, số nợ âm) GIỮ nhãn: số hiện là số dương, thiếu nhãn thì đọc sai chiều tiền.
  replaceChildren(slots.tienSlot, h("span", n && n.no < 0 ? null : { "data-an-bang": n ? "n" : "" }, `${x[0]} `), h("b", { class: x[1] ? "money-due" : "money-ok" }, vnd(x[2])));
  slots.tienSlot.hidden = false;
  replaceChildren(slots.daTraSlot, `${x[3]} `, vnd(x[4]));
  slots.daTraSlot.hidden = !!slots.an0 && !x[4];
}
