// Thẻ dịch vụ của form lập/sửa đơn (đặc tả 5.1). Giữ một ServiceDraft; mọi thay đổi đi qua hàm thuần của src/shared/service-form.ts.
// KHÔNG dựng lại ô người dùng đang gõ: cấu trúc (bộ đếm, dòng tiền) chỉ dựng lại khi structKey đổi; còn lại refresh() cập nhật tại chỗ
// và không ghi đè ô đang có focus (gõ tiếng Việt kiểu Telex/VNI không bị ngắt).
// Thiết kế lại 18/10/2026 (đặc tả docs/superpowers/specs/2026-10-18-tao-don-thiet-ke-lai/DAC-TA.md mục 3C): thẻ GẬP được. Đầu thẻ là MỘT nút (`aria-expanded` + `aria-controls`, trong <h3>):
// gập → một khối "tên · số khách · giờ và nơi đón · thành tiền" kèm chip nền cát; mở → tên, mã, và nút thùng rác "Xoá dịch vụ <tên>" bên phải. Thân thẻ đăng ký làm khối gập
// (`taoKhoiGap`) nên chỉ bị ẨN bằng `hidden` — mọi ô vẫn trong cây DOM, thân gửi lên không đổi — và `moKhoiChua` / `moMoiKhoiGap` (Lưu bị từ chối, máy chủ 400) mở được nó.
// Thẻ có lỗi chặn Lưu đang hiện thì luôn mở (`mustStayOpen`); "chỉ một thẻ mở" do trang quyết (web/order-form.ts). Luật chữ dòng gập: src/shared/dong-gap-the.ts.
// Số khách + tiền (Task 6, cùng đặc tả): loại khách có giá xếp LƯỚI hai cột (mỗi ô: tên, "giá · điều kiện", bộ đếm); dịch vụ theo nhóm một ô "Số khách" kèm "7 khách = 2 lượt".
// Dòng tiền là CHỮ "2 người lớn × 1.350.000 = 2.700.000" ghép từ previewLines (một công thức — không tính lại ở đây); "Thành tiền dịch vụ" chỉ khi từ hai dòng. Ô đơn giá nằm
// trong khối gập "Sửa giá đơn này" (`taoKhoiGap` — chỉ ẩn bằng `hidden`; Lưu bị từ chối / 400 mở được như mọi khối gập); `retailOnly` không có "Sửa giá đơn này": khối chỉ mở khi có dòng lệch
// giá cũ (để đưa về đúng giá), về đúng giá rồi rời ô thì tự đóng, mọi lối mở khác bị trả lại (họ không có nút đóng).
import { PAX_LABEL, thanhTienDong, type PaxCode } from "../src/shared/order-lines";
import {
  addManualLine, cardCodes, chuDongTien, chuLuot, coDongThanhTien, draftIssues, soKhachNhap, draftSubtotal, groupInfo, guestDetail, isFrozenManual, isLocked, nhanSoLuongDong, previewLines,
  removeManualLine, setGuests, setManualLine, setPax, setUnitPrice, unitLabel, chonDonSauDoiChang, datChonDon, chuGiaMuaVu,
  type CatalogDraft, type ManualDraft, type ServiceDraft,
} from "../src/shared/service-form";
import { NHAN_LUA_CHON_DON, type KhungGio } from "../src/shared/khung-gio-don";
import { canhBaoChuyenThe, coLoiChanLuuDangHien, dongGapThe } from "../src/shared/dong-gap-the";
import { GOI_Y_GHI_CHU_DOI_TAC, MAX_GHI_CHU_DICH_VU, NHAN_GHI_CHU_DOI_TAC, ghiChuMotDong } from "../src/shared/form-dat-ve";
import { tripSummaryLine } from "../src/shared/trip-form";
import { MAX_LINES_PER_ORDER } from "../src/shared/trip-rules";
import { dieuKienCuaDichVu } from "../src/shared/ui-dieu-kien";
import { chonDonTheoNhom } from "../src/shared/chon-nhanh";
import type { ChinhSachUi } from "./chinh-sach-giao-dien";
import { counter, type Counter } from "./counter";
import { h, replaceChildren } from "./dom";
import { grouped, parseMoney, vnd } from "./format";
import { icon } from "./icons";
import { taoKhoiGap, type KhoiGap } from "./khoi-gap";
import { moneyInput, setMoneyValue } from "./money-input";
import { khungNhanNoi } from "./o-nhan-noi";
import { tripFields } from "./trip-fields";
import type { DiemNhanh } from "../src/shared/chon-nhanh";
import { taoKhoiDuaDon, type DiemChon, type KhoiDuaDonOptions } from "./khoi-dua-don";
import type { MauChang } from "../src/shared/chang-mac-dinh";

export interface CardOptions {
  draft: ServiceDraft;
  /** Hôm nay theo giờ Việt Nam (vnToday(new Date())) — cho cảnh báo ngày. */
  today: string;
  /** Mở sẵn khối Thông tin chuyến (máy tính; hoặc khi cuộn tới từ liên kết "Sửa"). ≤ 640px thẻ mới thu gọn. */
  openTrip: boolean;
  /** Còn thêm được dòng tiền cho dịch vụ nhập tay (trần 50 dòng/đơn) — do trang quyết định. */
  canAddLine: () => boolean;
  onChange: (d: ServiceDraft) => void;
  onRemove: () => void;
  /** Thẻ khoá: "Chọn lại từ danh mục" (trang xoá thẻ rồi mở ô tìm). */
  onRepick: () => void;
  /** Tài khoản có quyền Đối tác (ADR-0027 R2) hoặc Thực tập (ADR-0100) — `chiGiaDanhMuc`: đơn giá luôn là giá danh mục — ô đơn giá CHỈ XEM khi đang bằng giá danh mục; nếu đơn cũ đang lệch thì vẫn
   *  sửa được để đưa về đúng giá (máy chủ từ chối mọi giá khác). */
  retailOnly?: boolean;
  /** Đặt vé của đối tác, lượt 1 (đặc tả §4.2) — `formGonDoiTac` của src/shared/form-dat-ve.ts: tài khoản có quyền Đối tác (kể cả lai). Khối "Thông tin chuyến" ẨN hẳn, thay bằng MỘT dòng "Ghi chú" ghi vào
   *  `trip.note`; các ô còn lại của chuyến vẫn dựng (ẩn) nên `draft.trip` — giờ khởi hành, giờ và nơi có mặt của nháp cũ — gửi lên đúng như đã nạp. Vắng/false = như cũ, không đổi một ký tự. */
  formGonDoiTac?: boolean;
  /** ADR-0221 Đ2, ADR-0258 Đ4: công tắc «Đối tác không nhập nơi đón» đang áp cho người lập (`apChoToi` của máy chủ — trang đọc một lần). Đúng thì không lượt nào (chiều đi, chiều về) bắt nơi
   *  đón; khối Đưa đón tự ghép với luật an toàn `duaDonAnHetLuot` để quyết ẩn hết lượt hay hiện các lượt gọn. Vắng / false = như cũ, không đổi một ký tự. */
  khongNhapNoiDon?: () => boolean;
  /** ADR-0061: người dùng ĐƯỢC nhập tay (`duocDung` của máy chủ) — thẻ nhập tay đã lưu sửa được tên/giá; vắng/false = chỉ xem (máy chủ vẫn kiểm lại). */
  duocNhapTay?: boolean;
  /** Khối "Đưa đón" (ADR-0047 Phần B, bản vẽ M1/M6): ngày đi của cả đơn, mẫu chặng của dịch vụ, điểm danh mục, ô số người chiều về (văn phòng). */
  duaDon: {
    ngayDi: () => string; mau: () => MauChang | null; diem: () => readonly DiemChon[]; diemNhanh: () => readonly DiemNhanh[]; suaSoVe: boolean; newKey: () => string;
    /** ADR-0118 Đ5: false (dịch vụ thuộc nhóm TẮT đưa đón) → khối Đưa đón không hiện. Chỉ ẩn / hiện — cổng thật là máy chủ (409). Vắng = hiện. */
    coDuaDon?: () => boolean;
    /** ADR-0134 Đ5: bộ khung giờ đón + câu lưu ý của trang; vắng = chỉ ô giờ. */
    khungGio?: () => { khung: readonly KhungGio[]; luuY: string } | null;
    /** ADR-0214 (Task 6): ô «Phí đưa đón» mỗi lượt — chuyển thẳng vào khối Đưa đón (`KhoiDuaDonOptions.phiDon`); vắng = không ô. */
    phiDon?: KhoiDuaDonOptions["phiDon"];
  };
  /** Thẻ MỞ lúc dựng: thẻ vừa thêm (phải điền), thẻ của nháp nạp lại khi `theMoKhiNap` (có lỗi / giá trị bị giấu), thẻ được trỏ tới bằng `?focus=`. Thẻ có lỗi chặn Lưu đang hiện luôn mở. */
  moThe: boolean;
  /** Người dùng vừa MỞ thẻ (chạm dòng gập, Enter / Space): trang gập các thẻ khác — chỉ một thẻ mở. Không gọi khi thẻ tự mở vì lỗi hay do trang mở. */
  onMo?: () => void;
  /** Phần tử trang gắn vào CUỐI thân thẻ (dải đặt gấp của từng chặng) — nằm trong phần gập, cùng ẩn / hiện với thân. */
  cuoiThe?: HTMLElement;
  /**
   * ADR-0195 (CHỈ form Tạo/sửa đơn): chính sách hiện / ẩn / bắt buộc của màn «dich-vu-trong-don» cho người đang lập; thẻ tự tính điều kiện «không đón / có đón» của CHÍNH dịch vụ này (kể cả khi nhóm tắt đưa đón
   * ⇒ «Không đón», như lúc gửi) và tính lại ngay khi lựa chọn đón đổi. Vắng = hiện đủ. Ô ẩn vẫn nằm trong bản nháp, chỉ máy chủ bỏ khi lưu.
   */
  chinhSachDichVu?: ChinhSachUi;
}

export interface ServiceCard {
  root: HTMLElement;
  /** Cập nhật hiển thị theo bản nháp mới từ BÊN NGOÀI (vd tải lại danh mục sau 409); không bắn onChange. */
  update(d: ServiceDraft): void;
  /** Trần dòng tiền tính trên CẢ ĐƠN: khi số dòng của bất kỳ thẻ nào đổi, trang gọi hàm này cho MỌI thẻ để nút "+ Thêm dòng" bật/khoá đúng ngay. */
  refreshLimits(): void;
  /**
   * Hiện mọi lỗi chặn Lưu trên thẻ (sau lần bấm Lưu đầu). Lỗi "Tối đa 50 khách." luôn hiện. Trả ô lỗi chặng đầu tiên (mở khối gập chứa nó) — xem `KhoiDuaDon.showIssues`; thẻ đang GẬP
   * mà chỉ có lỗi cấp thẻ thì trả ô lỗi đầu tiên của thẻ với `daAn: true` (thẻ vừa mở — trang cuộn tới ô đó và đặt tiêu điểm).
   */
  showIssues(show: boolean): { o: HTMLElement; daAn: boolean } | null;
  /** G-02: đánh dấu thiếu Đón / Không đón (xem `KhoiDuaDon.danhDauThieuChon`); `cau` null = gỡ. Trả nhóm nút khi có dấu. */
  danhDauThieuChonDon(cau: string | null): HTMLElement | null;
  /** Mở thẻ, mở khối chuyến và cuộn tới thẻ. */
  reveal(): void;
  hasIssues(): boolean;
  /** Mở / gập thẻ. Gập bị bỏ qua khi thẻ đang có lỗi chặn Lưu (`mustStayOpen`). */
  setOpen(open: boolean): void;
  isOpen(): boolean;
  /** Thẻ có lỗi chặn Lưu ĐANG HIỆN (vd "Tối đa 50 khách."; sau lần bấm Lưu đầu: mọi lỗi chặn Lưu) → luôn mở, kể cả khi đang có thẻ khác mở. */
  mustStayOpen(): boolean;
  /** Chip do trang tính cho dòng gập (vd "Cần đặt gấp" — mốc tối thiểu đọc ở trang). */
  datChipNgoai(chips: readonly string[]): void;
}

/** Một loại khách có dòng tiền: dòng CHỮ (`xem`, đang xem) và dòng SỬA (`row` = `.line` có ô đơn giá, trong khối gập "Sửa giá đơn này"); cả hai ẩn khi loại đó không có khách. */
interface LineRefs {
  row: HTMLElement;
  qty: HTMLElement;
  price: HTMLInputElement;
  total: HTMLElement;
  tag: HTMLElement;
  old: HTMLElement;
  lech: HTMLElement;
  xem: HTMLElement;
  chu: HTMLElement;
  xemTag: HTMLElement;
  xemOld: HTMLElement;
  xemLech: HTMLElement;
}
interface ManualRefs {
  desc: HTMLInputElement;
  detail: HTMLInputElement;
  qty: Counter;
  price: HTMLInputElement;
  total: HTMLElement;
}

/** Khoá cấu trúc: đổi khoá này thì dựng lại phần thân (bộ đếm, dòng tiền); còn lại chỉ refresh tại chỗ. */
function structKey(d: ServiceDraft, duocNhapTay: boolean): string {
  return d.kind === "catalog"
    ? `c|${d.item.code}|${isLocked(d)}|${d.repick}|${cardCodes(d).join(",")}|${groupInfo(d) !== null}` // KHÔNG có d.source: bản chụp → hiện tại không dựng lại (giữ bàn phím); chữ phụ của bộ đếm cập nhật tại chỗ
    : `m|${isFrozenManual(d, duocNhapTay)}|${d.lines.length}`;
}

export function createServiceCard(o: CardOptions): ServiceCard {
  let draft: ServiceDraft = o.draft;
  let issuesVisible = false;
  const cat = () => draft as CatalogDraft;
  const man = () => draft as ManualDraft;

  // ---- khung cố định của thẻ (dựng một lần) ----
  // Đầu thẻ: MỘT nút bật / tắt (chỉ chứa chữ — trong nút chỉ được có phần tử dòng). `.svc-name` chỉ chứa TÊN (kịch bản so đúng chữ). Phần "gập" (số khách + nơi đón, chip, thành tiền)
  // và phần "mở" (chip đơn vị / mã / trạng thái) cùng nằm trong nút, ẩn / hiện theo trạng thái (`veMo`).
  const nameEl = h("span", { class: "svc-name" });
  const chipsEl = h("span", { class: "svc-chips" });
  const tomTatEl = h("span", { class: "svc-gon-tom-tat" });
  const chipGonEl = h("span", { class: "svc-gon-chips" });
  const tienGonEl = h("span", { class: "svc-gon-tien" });
  const nutMo = h(
    "button",
    { type: "button", class: "svc-mo", "data-action": "mo-the" },
    h("span", { class: "svc-mo-chu" }, nameEl, chipsEl, tomTatEl, chipGonEl),
    h("span", { class: "svc-mo-phai" }, tienGonEl, icon("chevron-down", 16)),
  );
  const body = h("div", null);
  const totalEl = h("output", { class: "svc-total-amount" });
  // "Thành tiền dịch vụ": dựng MỘT lần; mỗi lần dựng lại thân thì gắn vào cuối khối tiền (danh mục) / cuối thân (nhập tay). Chỉ HIỆN khi từ hai dòng tiền — số vẫn luôn cập nhật.
  const sumRow = h("div", { class: "svc-sum" }, h("span", null, "Thành tiền dịch vụ"), totalEl);
  // `<output>` của dòng "Thành tiền dịch vụ" là vùng thông báo (role status) — nhưng dòng đó ẩn khi thẻ chỉ có một dòng tiền, nên trình đọc màn hình mất tin tổng thẻ đổi.
  // Vùng ẩn này đọc thay ĐÚNG lúc đó (một dòng tiền); từ hai dòng thì để trống, `<output>` tự đọc — không đọc hai lần (Việc 9, nợ a11y của Task 6).
  const tongDoc = h("span", { class: "visually-hidden", "aria-live": "polite" });
  const issuesEl = h("div", { class: "field-errors", role: "alert" });
  const warningsEl = h("div", { class: "svc-warnings" });
  // Thùng rác thay chữ "Xoá" (bản vẽ khung 4): màu nguy hiểm, vùng chạm 44px; tên cho trình đọc màn hình nêu tên dịch vụ (cập nhật khi tên đổi — `veDongGap`). Hành vi xoá giữ nguyên.
  const remove = h("button", { type: "button", class: "svc-remove", "aria-label": "Xoá dịch vụ" }, icon("trash", 20));
  remove.addEventListener("click", () => o.onRemove());
  /** Chip do trang tính (đặt gấp) — `datChipNgoai`. */
  let chipNgoai: readonly string[] = [];
  /** Nhãn ngắn của điểm danh mục theo id ("Khách sạn Biển Xanh · khách sạn" → "Khách sạn Biển Xanh"), như dòng tóm tắt chặng gọn của khối Đưa đón. */
  const nhanTheoId = (id: string): string | null => {
    const nhan = o.duaDon.diem().find((x) => x.id === id)?.nhan;
    if (nhan === undefined) return null;
    const cat = nhan.lastIndexOf(" · ");
    return cat > 0 ? nhan.slice(0, cat) : nhan;
  };

  /** Chính sách của một ô cấp dịch vụ cho CHÍNH dịch vụ này (ADR-0195); lỗi tải / vắng chính sách = hiện đủ. */
  const csDichVu = (truong: "flightCode" | "paxOverride" | "note"): { an: boolean; batBuoc: boolean } => {
    const c = o.chinhSachDichVu;
    if (!c) return { an: false, batBuoc: false };
    const dk = dieuKienCuaDichVu({ pickupChoice: chonDonTheoNhom(o.duaDon.coDuaDon?.() !== false, draft.pickupChoice) });
    const an = c.an("dich-vu-trong-don", truong, dk);
    return { an, batBuoc: !an && c.batBuoc("dich-vu-trong-don", truong, dk) };
  };
  /** Khoá «ô nào đang ẩn / bắt buộc» của dịch vụ này: đổi khoá ⇒ dựng lại khối đưa đón (ô số hiệu chuyến bay / số người chiều về) và tính lại ô ghi chú. */
  const dkKhoa = (): string => (["flightCode", "paxOverride", "note"] as const).map((t) => { const c = csDichVu(t); return `${c.an ? 1 : 0}${c.batBuoc ? 1 : 0}`; }).join(",");

  /** ADR-0221, ADR-0258 Đ4: dịch vụ này ở chế độ «không cần nơi đón» khi công tắc đang áp — mọi lượt (chiều đi, chiều về); luật an toàn chỉ quyết khối Đưa đón ẩn hết hay hiện lượt gọn. */
  const khongCanNoiDon = (): boolean => o.khongNhapNoiDon?.() === true;
  const duaDon = taoKhoiDuaDon({
    anHetLuot: () => o.khongNhapNoiDon?.() === true,
    chinhSachO: o.chinhSachDichVu ? (t) => csDichVu(t) : undefined,
    legs: draft.legs, taoSan: draft.taoSan, che: "form", ma: draft.key, ...o.duaDon, soKhach: () => soKhachNhap(draft), anGio: o.formGonDoiTac === true, chiNoiDon: o.formGonDoiTac === true, // ADR-0154 Đ1.1: form đối tác không nhập giờ đón; H2 (20/11): chỉ còn một ô «Nơi đón»
    // ADR-0134: còn lượt → "Đón"; bỏ lượt cuối khi đang "Đón" → về chưa chọn (`chonDonSauDoiChang`).
    onChange: (legs, taoSan) => commit({ ...draft, legs, taoSan, pickupChoice: chonDonSauDoiChang(draft.pickupChoice, legs.length) }),
    chonDon: {
      lay: () => draft.pickupChoice,
      dat: (v) => {
        const next = datChonDon(draft, v, o.duaDon.mau(), o.duaDon.newKey);
        commit(next);
        duaDon.update(next.legs, next.taoSan);
      },
    },
  });

  duaDon.root.hidden = o.duaDon.coDuaDon?.() === false;

  const summaryEl = h("span", { class: "trip-summary" });
  const fields = tripFields({ trip: draft.trip, onChange: (trip) => commit({ ...draft, trip }), noDepartDate: true, nhanNoi: true }); // ngày khởi hành chọn một lần cho cả đơn (ADR-0021); nhãn nổi trong ô (đợt 1 #4)
  const tripDetails = h("details", { class: "trip" }, h("summary", null, h("span", { class: "trip-title" }, "Thông tin chuyến"), summaryEl), fields.root);
  tripDetails.open = o.openTrip;
  // Form gọn của Đối tác: khối chuyến ẩn (`hidden` — luật `[hidden]` toàn cục; ô vẫn trong cây DOM) và thay bằng một dòng Ghi chú: gõ thì chỉ đổi `trip.note`, mọi giá trị chuyến khác giữ nguyên.
  tripDetails.hidden = o.formGonDoiTac === true;
  const oGhiChuGon = o.formGonDoiTac === true
    ? h("input", { type: "text", value: ghiChuMotDong(draft.trip.note), autocomplete: "off", maxLength: MAX_GHI_CHU_DICH_VU, placeholder: GOI_Y_GHI_CHU_DOI_TAC, "data-trip-gon": "note" })
    : null;
  if (oGhiChuGon) oGhiChuGon.addEventListener("input", () => commit({ ...draft, trip: { ...draft.trip, note: oGhiChuGon.value } }));
  const dongGhiChuGon = oGhiChuGon ? h("label", { class: "o-noi" }, khungNhanNoi(NHAN_GHI_CHU_DOI_TAC, oGhiChuGon, { khungClass: "o-hien-goi-y" })) : null;
  // N7a: dịch vụ không có đưa đón thì dòng «Ghi chú — Thời gian đón» không còn nghĩa → ẩn (chữ đã gõ vẫn giữ trong bản nháp và vẫn gửi lên nguyên).
  if (dongGhiChuGon) dongGhiChuGon.hidden = o.duaDon.coDuaDon?.() === false;
  /** ADR-0195: ô «Ghi chú dịch vụ» (khối chuyến) và dòng ghi chú gọn của Đối tác theo chính sách; gọi lại khi lựa chọn đón / nhóm đổi. */
  const apGhiChu = (): void => {
    if (!o.chinhSachDichVu) return;
    const cs = csDichVu("note");
    fields.datGhiChu(cs);
    if (dongGhiChuGon) {
      const khongDua = o.duaDon.coDuaDon?.() === false; // cùng điều kiện với khối Đưa đón (N7a)
      dongGhiChuGon.hidden = khongDua || cs.an;
      const chu = dongGhiChuGon.querySelector(".o-noi-chu");
      if (chu) chu.textContent = cs.batBuoc ? `${NHAN_GHI_CHU_DOI_TAC} *` : NHAN_GHI_CHU_DOI_TAC;
    }
  };
  apGhiChu();

  const than = h(
    "div",
    { class: "svc-than" },
    body,
    tongDoc,
    issuesEl,
    duaDon.root,
    dongGhiChuGon,
    tripDetails,
    warningsEl,
    o.cuoiThe ?? null,
  );
  const root = h("article", { class: "svc svc-the" }, h("header", { class: "svc-head" }, h("h3", { class: "svc-tieu-de" }, nutMo), remove), than);
  /** Lỗi chặn Lưu đang hiện trên thẻ → thẻ luôn mở (`refresh` chốt mở; bấm gập bị trả lại). Trước lần bấm Lưu đầu chỉ tính lỗi hiện ngay (luật ở dong-gap-the.ts). */
  const mustStayOpen = (): boolean => coLoiChanLuuDangHien(draft, issuesVisible, khongCanNoiDon());
  const veMo = (mo: boolean): void => {
    root.classList.toggle("svc-dang-gap", !mo);
    chipsEl.hidden = !mo;
    tomTatEl.hidden = mo || tomTatEl.textContent === "";
    chipGonEl.hidden = mo || chipGonEl.childElementCount === 0;
    tienGonEl.hidden = mo;
    remove.hidden = !mo;
  };
  const gap = taoKhoiGap({ ma: `the-${draft.key}`, nhan: "", than, nut: nutMo, mo: o.moThe, khiDoi: veMo });
  nutMo.addEventListener("click", () => {
    // Chạy SAU bộ bật / tắt của `taoKhoiGap` (đăng ký trước): vừa mở → trang gập thẻ khác; vừa gập mà thẻ đang có lỗi chặn Lưu → mở lại (thẻ lỗi không gập được).
    if (gap.laMo()) o.onMo?.();
    else if (mustStayOpen()) gap.mo();
  });

  // ---- phần thân theo loại (dựng lại khi structKey đổi) ----
  let counters = new Map<PaxCode, Counter>();
  let guestDetails = new Map<PaxCode, HTMLElement>(); // dòng phụ dưới nhãn bộ đếm — cập nhật tại chỗ (giá/ghi chú đổi khi thẻ bản chụp chuyển sang giá hiện tại)
  let lineRefs = new Map<PaxCode, LineRefs>();
  let groupHint: HTMLElement | null = null;
  /** ADR-0229 Đ9: dòng nhỏ «Giá mùa vụ: +10 % +20.000 đ» — chỉ khi máy chủ gửi mức tăng (người dùng văn phòng, ngày đi trong mùa). */
  let muaVuEl: HTMLElement | null = null;
  let emptyHint: HTMLElement | null = null;
  let guestCounter: Counter | null = null;
  let nameInput: HTMLInputElement | null = null;
  let manualRefs: ManualRefs[] = [];
  let addLineBtn: HTMLButtonElement | null = null;
  /** Khối gập "Sửa giá đơn này" (ô đơn giá từng dòng) và nút của nó; trạng thái mở giữ qua các lần dựng lại thân (`suaGiaMo`). */
  let gapGia: KhoiGap | null = null;
  let nutSuaGia: HTMLButtonElement | null = null;
  let suaGiaMo = false;
  /** Có dòng đang lệch giá danh mục (lần `refresh` gần nhất). `retailOnly` chỉ được mở khối "Sửa giá đơn này" khi có dòng lệch (đưa về đúng giá) — mọi lối mở khác (Lưu bị từ chối, 400) bị trả lại. */
  let coLechGia = false;
  const khongDuocMoGia = (): boolean => Boolean(o.retailOnly) && !coLechGia;

  function buildCatalogBody(d: CatalogDraft): HTMLElement {
    const group = groupInfo(d);
    const codes = cardCodes(d);
    const locked = isLocked(d);
    counters = new Map();
    guestDetails = new Map();
    lineRefs = new Map();
    guestCounter = null;
    nameInput = null;
    manualRefs = [];
    addLineBtn = null;
    groupHint = null;
    // Lưới số khách: mỗi loại có giá một ô — tên, dòng phụ "giá · điều kiện" (ô số trỏ tới nó bằng aria-describedby), bộ đếm; theo nhóm: một ô "Số khách" + "7 khách = 2 lượt".
    const cells = codes.map((code) => {
      const label = group ? "Số khách" : PAX_LABEL[code];
      const phuId = `${d.key}-phu-${code}`;
      const detail = h("span", { class: "o-khach-phu", id: phuId }, guestDetail(d, code, grouped));
      guestDetails.set(code, detail);
      const c = counter({ label, value: d.pax[code], onChange: (n) => commit(setPax(cat(), code, n)) });
      c.input.setAttribute("aria-describedby", phuId);
      c.setDisabled(locked);
      counters.set(code, c);
      const cell = h("div", { class: "o-khach" }, h("span", { class: "guest-label" }, label), detail, c.root);
      if (group && !groupHint) {
        groupHint = h("p", { class: "svc-group" });
        cell.append(groupHint);
      }
      return cell;
    });
    let lockedNote: HTMLElement | null = null;
    if (locked) {
      const repick = h("button", { type: "button", class: "nut", "data-cap": "phu" }, "Chọn lại từ danh mục");
      repick.addEventListener("click", () => o.onRepick());
      lockedNote = h("div", { class: "svc-locked" }, h("p", { class: "muted" }, d.repick ? "Dịch vụ này không còn trong danh mục và dòng đã lưu thiếu giá danh mục nên chưa lưu được. Chọn lại từ danh mục, hoặc xoá thẻ này." : "Dịch vụ này không còn trong danh mục nên không đổi được số khách. Vẫn sửa được đơn giá và thông tin chuyến."), repick);
    }
    emptyHint = h("p", { class: "svc-empty" }, "Nhập số khách để xem dòng tiền.");
    muaVuEl = h("p", { class: "hint", "data-gia-mua-vu": "", hidden: true });
    // Dòng tiền: dòng CHỮ (canh phải) trong `xem`; dòng SỬA `.line` (ô đơn giá — aria-label như cũ, kịch bản và bài kiểm dùng) trong `sua` = khối gập "Sửa giá đơn này".
    const xem = h("div", { class: "svc-tien-xem" });
    const sua = h("div", { class: "svc-tien-sua" });
    for (const code of codes) {
      const chu = h("span", { class: "dong-tien-chu" });
      const xemTag = h("span", { class: "tag-price" }, "Khác giá danh mục");
      const xemOld = h("s", { class: "price-old" });
      // Trình đọc màn hình bỏ qua gạch ngang của <s>: chữ ẩn "Giá danh mục" nói số gạch là số nào (Việc 9, nợ a11y của Task 6). Ẩn / hiện cùng khối lệch giá.
      const xemLech = h("span", { class: "dong-tien-lech" }, h("span", { class: "visually-hidden" }, "Giá danh mục "), xemOld, xemTag);
      const xemRow = h("div", { class: "dong-tien" }, chu, xemLech);
      const qty = h("span", { class: "line-qty" });
      const price = moneyInput({ value: d.unitPrices[code] ?? 0, label: group ? "Đơn giá mỗi lượt" : `Đơn giá ${PAX_LABEL[code].toLowerCase()}`, onChange: (n) => commit(setUnitPrice(cat(), code, n)) });
      price.classList.add("price-field");
      const total = h("output", { class: "line-total" });
      const tag = h("span", { class: "tag-price" }, "Khác giá danh mục");
      const old = h("s", { class: "price-old" });
      const lech = h("span", { class: "line-lech" }, h("span", { class: "visually-hidden" }, "Giá danh mục "), old, tag);
      // "= thành tiền" là một khối không ngắt (điện thoại hẹp: xuống dòng cả khối, không để dấu "=" lơ lửng cuối dòng trên)
      const row = h("div", { class: "line" }, h("div", { class: "line-edit" }, qty, price, h("span", { class: "line-bang" }, h("span", { class: "line-unit" }, "="), total)), lech);
      lineRefs.set(code, { row, qty, price, total, tag, old, lech, xem: xemRow, chu, xemTag, xemOld, xemLech });
      xem.append(xemRow);
      sua.append(row);
    }
    const nut = h("button", { type: "button", class: "nut svc-sua-gia", "data-cap": "loi", "data-action": "sua-gia" }, "Sửa giá đơn này");
    nutSuaGia = nut;
    // `retailOnly` (Đối tác, Thực tập — nút "Sửa giá đơn này" ẩn): khối chỉ mở khi có dòng lệch giá cũ. Lưu bị từ chối / máy chủ 400 mở MỌI khối gập (`moMoiKhoiGap`) — khối này
    // trả lại ngay, vì họ không có nút để đóng (trước đây kẹt mở tới khi tải lại trang). Về đúng giá: đóng khi rời ô (không đóng lúc đang gõ — ô biến mất dưới ngón tay).
    let khoi: KhoiGap | null = null;
    khoi = taoKhoiGap({
      ma: `gia-${d.key}`, nhan: "Sửa giá đơn này", than: sua, nut, mo: suaGiaMo && !khongDuocMoGia(),
      khiDoi: (mo) => {
        if (mo && khongDuocMoGia() && khoi) {
          khoi.dong();
          return;
        }
        suaGiaMo = mo;
        xem.hidden = mo; // đang sửa: dòng chữ nhường chỗ cho dòng có ô đơn giá
        nut.textContent = mo ? "Xong sửa giá đơn này" : "Sửa giá đơn này";
      },
    });
    gapGia = khoi;
    sua.addEventListener("focusout", (e) => {
      if (khongDuocMoGia() && khoi?.laMo() && !sua.contains(e.relatedTarget as Node | null)) khoi.dong();
    });
    return h(
      "div",
      null,
      group ? null : h("div", { class: "svc-sub" }, "Số khách"),
      h("div", { class: cells.length > 1 ? "svc-luoi-khach" : "svc-luoi-khach mot-o" }, ...cells),
      lockedNote,
      h("div", { class: "svc-tien" }, muaVuEl, emptyHint, xem, sua, sumRow, h("div", { class: "svc-sua-gia-hang" }, nut)),
    );
  }

  /**
   * Dịch vụ nhập tay ĐÃ LƯU (DK-T3-01, chủ dự án 2026-09-26: "loại bỏ hoàn toàn dịch vụ nhập tay"): CHỈ XEM tên và dòng tiền — máy chủ chỉ nhận lại
   * nguyên văn. Số khách (vận hành) vẫn sửa được; thông tin chuyến và nút thùng rác "Xoá dịch vụ …" nằm ở khung cố định của thẻ nên vẫn dùng được.
   */
  function buildFrozenManualBody(d: ManualDraft): HTMLElement {
    nameInput = null;
    manualRefs = [];
    addLineBtn = null;
    gapGia = null;
    nutSuaGia = null;
    const guests = counter({ label: "Số khách (chỉ để vận hành)", value: d.guests, onChange: (n) => commit(setGuests(man(), n)) });
    guestCounter = guests;
    const lines = d.lines.map((l) =>
      h(
        "div",
        { class: "mline" },
        h("div", null, l.description),
        l.detail ? h("div", { class: "muted" }, l.detail) : null,
        h("div", { class: "mline-nums" }, h("span", null, `${l.quantity} × ${vnd(l.unitPrice)} =`), h("output", { class: "line-total" }, vnd(thanhTienDong(l)))),
      ),
    );
    return h(
      "div",
      null,
      h("div", { class: "svc-locked" }, h("p", { class: "muted" }, "Dịch vụ nhập tay chỉ xem (đang tắt hoặc tài khoản này không được nhập tay); muốn đổi thì xoá và chọn từ danh mục.")),
      h("div", { class: "guest-row" }, h("div", { class: "guest-info" }, h("div", { class: "guest-label" }, "Số khách"), h("div", { class: "muted" }, "Chỉ để vận hành, không nhân với tiền")), guests.root),
      h("div", { class: "svc-sub" }, "Dòng tiền"),
      ...lines,
      sumRow,
    );
  }

  function buildManualBody(d: ManualDraft): HTMLElement {
    counters = new Map();
    guestDetails = new Map();
    lineRefs = new Map();
    groupHint = null;
    emptyHint = null;
    gapGia = null;
    nutSuaGia = null;
    if (isFrozenManual(d, o.duocNhapTay)) return buildFrozenManualBody(d);
    const name = h("input", { type: "text", maxLength: 300, autocomplete: "off", value: d.name, placeholder: "Vd: Xe đưa đón riêng" });
    name.addEventListener("input", () => commit({ ...man(), name: name.value }));
    nameInput = name;
    const guests = counter({ label: "Số khách (chỉ để vận hành)", value: d.guests, onChange: (n) => commit(setGuests(man(), n)) });
    guestCounter = guests;
    manualRefs = [];
    const lines = d.lines.map((l, i) => {
      const desc = h("input", { type: "text", maxLength: 300, autocomplete: "off", value: l.description, placeholder: "Vd: Xe 7 chỗ 2 chiều" });
      desc.addEventListener("input", () => commit(setManualLine(man(), i, { description: desc.value })));
      const detail = h("input", { type: "text", maxLength: 1000, autocomplete: "off", value: l.detail });
      detail.addEventListener("input", () => commit(setManualLine(man(), i, { detail: detail.value })));
      const qty = counter({ label: `Số lượng dòng ${i + 1}`, value: l.quantity, onChange: (n) => commit(setManualLine(man(), i, { quantity: n })) });
      const price = moneyInput({ value: l.unitPrice, label: `Đơn giá dòng ${i + 1}`, onChange: (n) => commit(setManualLine(man(), i, { unitPrice: n })) });
      price.classList.add("price-field");
      const total = h("output", { class: "line-total" });
      const rm = h("button", { type: "button", class: "nut", "data-cap": "nguy-hiem" }, "Xoá dòng");
      rm.addEventListener("click", () => commit(removeManualLine(man(), i)));
      manualRefs.push({ desc, detail, qty, price, total });
      return h(
        "div",
        { class: "mline" },
        h("label", null, "Mô tả", desc),
        h("label", null, "Chi tiết", detail),
        h("div", { class: "mline-nums" }, qty.root, h("span", { class: "line-unit" }, "×"), price, h("span", { class: "line-unit" }, "₫ ="), total, rm),
      );
    });
    const add = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-rong": "day" }, "+ Thêm dòng");
    add.addEventListener("click", () => commit(addManualLine(man())));
    addLineBtn = add;
    return h(
      "div",
      null,
      h("label", null, "Tên dịch vụ", name, h("span", { class: "hint" }, "Tên dịch vụ, không ghi tên khách.")),
      h("div", { class: "guest-row" }, h("div", { class: "guest-info" }, h("div", { class: "guest-label" }, "Số khách"), h("div", { class: "muted" }, "Chỉ để vận hành, không nhân với tiền")), guests.root),
      h("div", { class: "svc-sub" }, "Dòng tiền"),
      ...lines,
      add,
      sumRow,
    );
  }

  function rebuildBody(): void {
    const d = draft;
    replaceChildren(body, d.kind === "catalog" ? buildCatalogBody(d) : buildManualBody(d));
  }

  // ---- cập nhật tại chỗ ----
  function chips(d: ServiceDraft): HTMLElement[] {
    const out = [h("span", { class: "chip chip-unit" }, unitLabel(d.kind === "catalog" ? d.unit : "manual"))];
    if (d.kind !== "catalog") return out;
    out.push(h("span", { class: "chip chip-code" }, d.code));
    if (isLocked(d) || d.catalogStatus === "unavailable") out.push(h("span", { class: "chip chip-muted" }, "Dịch vụ đã ẩn khỏi danh mục"));
    else if (d.catalogStatus === "price_changed") out.push(h("span", { class: "chip chip-warn" }, "Giá danh mục đã đổi"));
    return out;
  }

  const sync = (el: HTMLInputElement | HTMLTextAreaElement, value: string) => {
    if (document.activeElement !== el && el.value !== value) el.value = value;
  };

  /** Dòng gập (số khách + nơi đón, chip nền cát, thành tiền) và tên nút thùng rác — cập nhật tại chỗ; `datChipNgoai` gọi riêng khi chip của trang đổi. */
  function veDongGap(): void {
    const d = draft;
    const ten = d.kind === "catalog" ? d.name : d.name.trim() || "Dịch vụ nhập tay";
    nameEl.textContent = ten;
    remove.setAttribute("aria-label", `Xoá dịch vụ ${ten}`);
    const khongCan = khongCanNoiDon();
    const dg = dongGapThe(d, { today: o.today, nhanTheoId, chipNgoai, anGio: o.formGonDoiTac === true, khongCanNoiDon: khongCan });
    // ADR-0221: ở chế độ ẩn hết lượt dòng gập không còn giờ, nơi đón hay chip nào về đưa đón ⇒ ghi «Đón» (nhãn nút đã chọn) để đối tác vẫn thấy mình đã chọn đón.
    tomTatEl.textContent = [dg.khach, dg.don ?? (khongCan ? NHAN_LUA_CHON_DON.DON : null)].filter((x) => x).join(" · ");
    replaceChildren(chipGonEl, ...dg.chips.map((c) => h("span", { class: "svc-chip-gon" }, c))); // lớp riêng (không `.chip`): chip của dòng gập không lẫn với chip của đầu thẻ mở khi kịch bản đếm `.chip`
    tienGonEl.textContent = vnd(draftSubtotal(d));
    root.classList.toggle("svc-co-loi", mustStayOpen());
    veMo(gap.laMo());
  }

  function refresh(): void {
    const d = draft;
    replaceChildren(chipsEl, ...chips(d));
    const p = previewLines(d);
    if (d.kind === "catalog") {
      const g = groupInfo(d);
      let visible = 0;
      let coLech = false;
      for (const [code, r] of lineRefs) {
        const line = p.ok ? p.lines.find((l) => l.pax === code) : undefined;
        r.row.hidden = !line;
        r.xem.hidden = !line;
        const deviated = line !== undefined && line.deviation !== null; // nhãn chỉ có ở dịch vụ danh mục (catalogPrice !== null)
        // hàng ẩn thì nhãn / giá gạch ngang cũng ẩn (bộ chọn `.tag-price:not([hidden])` không khớp nhầm hàng không có khách)
        for (const e of [r.tag, r.old, r.lech, r.xemTag, r.xemOld, r.xemLech]) e.hidden = !deviated;
        if (!line) continue;
        visible++;
        coLech ||= deviated;
        r.chu.textContent = chuDongTien(line, g !== null, grouped);
        r.qty.textContent = `${nhanSoLuongDong(line, g !== null)} ×`;
        if (document.activeElement !== r.price && parseMoney(r.price.value) !== line.unitPrice) setMoneyValue(r.price, line.unitPrice);
        r.total.textContent = grouped(line.lineTotal);
        r.price.readOnly = Boolean(o.retailOnly) && !deviated;
        if (deviated && line.catalogPrice !== null) r.old.textContent = r.xemOld.textContent = grouped(line.catalogPrice);
      }
      if (emptyHint) emptyHint.hidden = visible > 0;
      if (groupHint) groupHint.textContent = chuLuot(g);
      if (muaVuEl) {
        const chu = chuGiaMuaVu(d.item, grouped);
        muaVuEl.textContent = chu ?? "";
        muaVuEl.hidden = chu === null;
      }
      // "Sửa giá đơn này": không có cho Đối tác / Thực tập (giá luôn là giá danh mục) và khi chưa có dòng tiền. Dòng lệch giá CŨ của họ (đơn lập trước đây) thì khối tự mở:
      // ô đơn giá sửa được để đưa về đúng giá — như trước khi ô nằm sau "Sửa giá đơn này" (máy chủ từ chối mọi giá khác).
      if (nutSuaGia) nutSuaGia.hidden = Boolean(o.retailOnly) || visible === 0;
      coLechGia = coLech;
      if (o.retailOnly && gapGia) {
        if (coLech && !gapGia.laMo()) gapGia.mo();
        else if (!coLech && gapGia.laMo() && !gapGia.than.contains(document.activeElement)) gapGia.dong(); // đang gõ trong ô thì để `focusout` đóng
      }
      for (const [code, c] of counters) if (document.activeElement !== c.input) c.set(d.pax[code]);
      for (const [code, el] of guestDetails) el.textContent = guestDetail(d, code, grouped);
    } else {
      if (p.ok) {
        p.lines.forEach((line, i) => {
          const r = manualRefs[i];
          if (r) r.total.textContent = vnd(line.lineTotal);
        });
      }
      if (guestCounter && document.activeElement !== guestCounter.input) guestCounter.set(d.guests);
      if (nameInput) sync(nameInput, d.name);
      manualRefs.forEach((r, i) => {
        const l = d.lines[i];
        if (!l) return;
        sync(r.desc, l.description);
        sync(r.detail, l.detail);
        if (document.activeElement !== r.qty.input) r.qty.set(l.quantity);
        if (document.activeElement !== r.price && parseMoney(r.price.value) !== l.unitPrice) setMoneyValue(r.price, l.unitPrice);
      });
    }
    totalEl.textContent = vnd(draftSubtotal(d));
    sumRow.hidden = !coDongThanhTien(p.ok ? p.lines.length : 0);
    const chuTongDoc = sumRow.hidden && p.ok && p.lines.length === 1 ? `Thành tiền dịch vụ ${vnd(draftSubtotal(d))}` : "";
    if (tongDoc.textContent !== chuTongDoc) tongDoc.textContent = chuTongDoc;

    const issues = draftIssues(d, { khongCanNoiDon: khongCanNoiDon() });
    const tooMany = issues.some((i) => i.code === "too_many_guests");
    counters.forEach((c) => c.setInvalid(tooMany));
    guestCounter?.setInvalid(tooMany);
    // Lỗi chặng hiện ngay dưới ô của chặng (khối Đưa đón) — không lặp ở dải lỗi của thẻ.
    const shown = (issuesVisible ? issues : issues.filter((i) => i.code === "too_many_guests")).filter((i) => i.code !== "leg");
    replaceChildren(issuesEl, ...shown.map((i) => h("p", { class: "field-error" }, icon("alert", 16), i.message)));

    const s = tripSummaryLine(d.trip);
    summaryEl.textContent = s.text;
    summaryEl.classList.toggle("warn", s.warn);
    // "Giờ đón sau giờ khởi hành": giờ đón nay ở chặng — so giờ của chiều đi sớm nhất có giờ (cùng hàm với chip của dòng gập).
    replaceChildren(warningsEl, ...canhBaoChuyenThe(d, o.today).map((w) => h("p", { class: "svc-warn" }, icon("alert", 16), w.message)));
    fields.sync(d.trip);
    if (oGhiChuGon) sync(oGhiChuGon, ghiChuMotDong(d.trip.note)); // không ghi đè ô đang gõ (Telex / VNI); ghi chú cũ nhiều dòng hiện một dòng, dữ liệu chỉ đổi khi người dùng gõ
    if (mustStayOpen() && !gap.laMo()) gap.mo(); // lỗi chặn Lưu vừa hiện (vd "Tối đa 50 khách.", Lưu bị từ chối): thẻ mở ra và giữ mở tới khi người dùng / trang gập lại sau khi hết lỗi
    veDongGap();
  }

  function commit(next: ServiceDraft): void {
    const before = structKey(draft, o.duocNhapTay === true);
    const dkTruoc = o.chinhSachDichVu ? dkKhoa() : "";
    draft = next;
    if (o.chinhSachDichVu && dkKhoa() !== dkTruoc) {
      apGhiChu(); // ADR-0195: đổi lựa chọn đón ⇒ tính lại ngay ô ẩn / bắt buộc của CHÍNH dịch vụ này (khối đưa đón dựng lại để ô số hiệu chuyến bay / số người chiều về đổi theo)
      duaDon.update(next.legs, next.taoSan);
    }
    if (structKey(next, o.duocNhapTay === true) !== before) rebuildBody();
    refresh();
    o.onChange(next); // trang cập nhật bản nháp của mình rồi gọi refreshLimits() của MỌI thẻ (trần dòng tính trên cả đơn)
  }

  /** Nút "+ Thêm dòng" theo trần 50 dòng của CẢ ĐƠN (`o.canAddLine`); khoá thì kèm chữ giải thích (đặc tả 5.1). Trang gọi cho MỌI thẻ sau khi tạo/xoá thẻ và sau mỗi thay đổi. */
  function refreshLimits(): void {
    if (!addLineBtn) return;
    const can = o.canAddLine();
    addLineBtn.disabled = !can;
    addLineBtn.textContent = can ? "+ Thêm dòng" : `Đã đủ ${MAX_LINES_PER_ORDER} dòng tiền — không thêm được nữa`;
  }

  /**
   * Ô ứng với lỗi CẤP THẺ đầu tiên (lỗi chặng do khối Đưa đón tự trả ô của nó): để trang cuộn tới và đặt tiêu điểm khi thẻ GẬP vừa mở vì Lưu bị từ chối (luật gập an toàn 14/10 §2.4b —
   * người lập phải thấy ô đỏ vừa hiện, không phải banner cuối form). Không có ô nhận tiêu điểm hợp lệ → null (trang dùng cả thẻ).
   */
  function oLoiThe(): HTMLElement | null {
    const loi = draftIssues(draft, { khongCanNoiDon: khongCanNoiDon() }).find((i) => i.code !== "leg");
    if (!loi) return null;
    let o: HTMLElement | null | undefined;
    if (loi.code === "no_guests" || loi.code === "no_paying_guests" || loi.code === "too_many_guests") o = draft.kind === "catalog" ? [...counters.values()][0]?.input : guestCounter?.input;
    else if (loi.code === "name") o = nameInput;
    else if ((loi.code === "line_description" || loi.code === "line_quantity") && draft.kind === "manual") {
      const i = draft.lines.findIndex((l) => (loi.code === "line_description" ? l.description.trim() === "" : l.quantity < 1));
      o = loi.code === "line_description" ? manualRefs[i]?.desc : manualRefs[i]?.qty.input;
    } else if ((loi.code === "preview" || loi.code === "amount") && !khongDuocMoGia()) o = body.querySelector<HTMLElement>(".line:not([hidden]) .price-field") ?? body.querySelector<HTMLElement>(".price-field"); // trong khối gập "Sửa giá đơn này": trang mở khối (`moKhoiChua`) trước khi đặt tiêu điểm; `retailOnly` không mở được khối đó → ô đầu tiên của thẻ
    const dungDuoc = (e: HTMLElement | null | undefined): e is HTMLElement => !!e && !(e as HTMLInputElement).disabled;
    return dungDuoc(o) ? o : body.querySelector<HTMLElement>("input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled])");
  }

  rebuildBody();
  refresh();

  return {
    root,
    update(d) {
      const before = structKey(draft, o.duocNhapTay === true);
      const dkTruoc = o.chinhSachDichVu ? dkKhoa() : "";
      const legsDoi = d.legs !== draft.legs || d.taoSan !== draft.taoSan || d.pickupChoice !== draft.pickupChoice;
      draft = d;
      const dkDoi = o.chinhSachDichVu !== undefined && dkKhoa() !== dkTruoc;
      if (structKey(d, o.duocNhapTay === true) !== before) rebuildBody();
      if (legsDoi || dkDoi) duaDon.update(d.legs, d.taoSan);
      duaDon.root.hidden = o.duaDon.coDuaDon?.() === false; // cờ nhóm có thể vừa đổi (form tải lại danh mục sau 409 `transfer_disabled`)
      if (dongGhiChuGon) dongGhiChuGon.hidden = o.duaDon.coDuaDon?.() === false;
      apGhiChu();
      refresh();
      refreshLimits(); // thân có thể vừa được dựng lại: nút "+ Thêm dòng" mới mặc định bật
    },
    refreshLimits,
    showIssues(show) {
      const daGap = !gap.laMo(); // đo TRƯỚC: refresh() bên dưới mở thẻ khi lỗi chặn Lưu vừa hiện
      issuesVisible = show;
      const dau = duaDon.showIssues(show);
      refresh();
      if (dau || !show || !daGap) return dau;
      // Thẻ đang GẬP có lỗi cấp thẻ (vd "Nhập số khách."): chính thẻ không bao giờ "ẩn" (chỉ thân ẩn) nên trang không tự biết — trả ô lỗi đầu tiên, đánh dấu vừa nằm trong khối đóng.
      return gap.laMo() ? { o: oLoiThe() ?? root, daAn: true } : null;
    },
    danhDauThieuChonDon: (cau) => duaDon.danhDauThieuChon(cau),
    reveal() {
      gap.mo();
      if (o.formGonDoiTac !== true) tripDetails.open = true; // form gọn: khối chuyến đang ẩn, không có gì để mở
      root.scrollIntoView({ block: "center" });
    },
    hasIssues: () => draftIssues(draft, { khongCanNoiDon: khongCanNoiDon() }).length > 0,
    setOpen(open) {
      if (open) gap.mo();
      else if (!mustStayOpen()) gap.dong();
    },
    isOpen: () => gap.laMo(),
    mustStayOpen,
    datChipNgoai(chips) {
      if (chips.length === chipNgoai.length && chips.every((c, i) => c === chipNgoai[i])) return;
      chipNgoai = [...chips];
      veDongGap();
    },
  };
}
