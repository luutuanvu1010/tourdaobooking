// Bảng "Đổi khách" (N2 lát 1, ADR-0011 điều 2) — cho đơn ĐÃ XÁC NHẬN (đơn nháp đổi khách trong form). Tên + SĐT trên đơn + bên đặt; lưu bằng PUT /api/orders/:id/booker
// (khoá lạc quan theo `updatedAt`). Khuôn modal như web/trip-sheet.ts.
// ADR-0250 lát B (kế hoạch bản 3, Task 7): người có ô chọn đối tác (`coDatQuaDoiTac` — văn phòng) dùng CÙNG MỘT ô «Đối tác *» với màn Tạo đơn (web/o-doi-tac.ts): không còn «Khách lẻ», không còn
// lối bỏ gắn. Người không có ô (tài khoản lai) giữ ô tra hồ sơ khách theo SĐT như hôm nay.
import { ApiError, api, type Order } from "./api";
import { renderBanner } from "./banner";
import { createBookerPicker } from "./booker-picker";
import { h } from "./dom";
import { vnd } from "./format";
import { icon } from "./icons";
import { oDoiTac } from "./o-doi-tac";
import { oNhanNoi } from "./o-nhan-noi";
import { CHU_SO_MOI } from "../src/shared/so-luong-a-chu";
import { MA_HOI_TIEN_KHACH, NHAN_KHACH_DA_TRA_DOI_TAC, NHAN_NHO_THU_HO, type HoiTienKhachDto } from "../src/shared/tien-khach";
import { regroupMoney, setMoneyValue } from "./money-input";
import { parseMoney } from "./format";
import { NETWORK_BANNER, banner, classifyOrderError, type Banner } from "../src/shared/order-errors";
import { gopBenDat, nhanSdtKhach, nhanTenKhach } from "../src/shared/phan-doi-tac-hien-thi";

export interface BookerSheetOptions {
  order: Order;
  /** Có ô «Đối tác» không: `coODatQuaDoiTac(staff)` — người lập đơn không giữ quyền Đối tác; tài khoản lai KHÔNG có. Máy chủ vẫn kiểm lại. */
  coDatQuaDoiTac: boolean;
  /** Ô tìm đối tác nhận cả số điện thoại (`traDoiTacTheoSo(staff)` — văn phòng + party.view). */
  theoSo: boolean;
  /** Người xem được hồ sơ (`party.view`): tự điền cả số chính của đối tác; không thì chỉ tên. */
  xemHoSo: boolean;
  /** Lưu thành công: bảng đã đóng; nơi gọi tải lại đơn. */
  onSaved: () => void;
  /** Nút "Tải lại đơn" trong banner: bảng đã đóng; nơi gọi tải lại đơn. */
  onReload: () => void;
}

export function openBookerSheet(o: BookerSheetOptions, opener: HTMLElement): void {
  let saving = false;
  const nameInput = h("input", { type: "text", maxLength: 200, autocomplete: "off", value: o.order.customerName });
  const phoneInput = h("input", { type: "tel", inputMode: "tel", maxLength: 30, autocomplete: "off", value: o.order.customerPhone });
  const oTen = oNhanNoi(nhanTenKhach(o.coDatQuaDoiTac), nameInput);
  const oSdt = oNhanNoi(nhanSdtKhach(o.coDatQuaDoiTac), phoneInput);
  const oDt = o.coDatQuaDoiTac ? oDoiTac({ ten: nameInput, so: phoneInput, xemHoSo: o.xemHoSo, theoSo: o.theoSo }) : null;
  oDt?.napTuDon(o.order);
  const picker = oDt ? null : createBookerPicker({ name: nameInput, phone: phoneInput });
  picker?.set(o.order.bookerPartyId, o.order.bookerName);
  const benDat = () => (oDt ? oDt.guiDi() : gopBenDat({ chiDoc: null, daChon: null, tra: picker!.payload() }));

  /**
   * Lời chủ 25/12/2026 (đơn theo luật sổ mới): đổi THẬT sang đối tác khác mà đơn đang ghi số khách đã trả hoặc số nhờ thu hộ thì hỏi giữ hay sửa. Máy chủ là nơi biết có đổi thật không, nên
   * bảng chỉ hỏi khi máy chủ báo (409, kèm hai số); đổi lại đối tác khác nữa thì lần lưu sau vẫn gửi đúng hai số đang hiện.
   */
  let hoi: { k: HTMLInputElement; x: HTMLInputElement | null; dto: HoiTienKhachDto } | null = null;
  const hoiEl = h("div", { class: "muc-con", role: "group", "aria-labelledby": "hoi-tien-khach", "data-khoi": "hoi-tien-khach", hidden: true });
  function hienHoiTien(d: HoiTienKhachDto): void {
    const o = (nhan: string, n: number): { el: HTMLElement; vao: HTMLInputElement } => {
      const vao = h("input", { type: "text", inputmode: "numeric", autocomplete: "off", placeholder: "0", disabled: !d.suaDuoc });
      setMoneyValue(vao, n);
      vao.addEventListener("input", () => regroupMoney(vao));
      return { el: oNhanNoi(`${nhan} (₫)`, vao), vao };
    };
    const k = o(NHAN_KHACH_DA_TRA_DOI_TAC, d.khachDaTraDoiTac);
    const x = d.traLucCheckin || d.nhoThuHo > 0 ? o(NHAN_NHO_THU_HO, d.nhoThuHo) : null;
    hoi = { k: k.vao, x: x?.vao ?? null, dto: d };
    hoiEl.replaceChildren(
      h("p", { id: "hoi-tien-khach", tabindex: -1 }, CHU_SO_MOI.doiBenDatHoiTienKhach),
      h("p", { class: "muted" }, `${NHAN_KHACH_DA_TRA_DOI_TAC}: ${vnd(d.khachDaTraDoiTac)}. ${NHAN_NHO_THU_HO}: ${vnd(d.nhoThuHo)}.`),
      k.el,
      ...(x ? [x.el] : []),
      ...(d.suaDuoc ? [] : [h("p", { class: "muted" }, CHU_SO_MOI.doiBenDatChiGiu)]),
    );
    hoiEl.hidden = false;
    hoiEl.scrollIntoView({ block: "nearest" });
    (d.suaDuoc ? k.vao : hoiEl.querySelector<HTMLElement>("#hoi-tien-khach"))?.focus();
  }
  const haiSoDaXacNhan = () => (hoi ? { tienKhach: { declaredDeposit: parseMoney(hoi.k.value), nhoThuHo: hoi.x ? parseMoney(hoi.x.value) : hoi.dto.nhoThuHo } } : {});

  const bannerEl = h("div", { class: "banner", role: "alert", hidden: true });
  const saveBtn = h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-rong": "day" }, "Lưu khách");
  const closeBtn = h("button", { type: "button", class: "nut sheet-close", "data-cap": "loi", "aria-label": "Đóng" }, icon("close", 20));
  const scrim = h("div", { class: "sheet-scrim" });

  const dialog = h(
    "div",
    { class: "sheet", role: "dialog", "aria-modal": "true", "aria-labelledby": "booker-sheet-title", tabindex: -1 },
    h("div", { class: "sheet-head" }, h("h2", { id: "booker-sheet-title", class: "sheet-title" }, "Sửa khách, đối tác"), closeBtn),
    h(
      "div",
      { class: "sheet-body" },
      h("p", { class: "sheet-warn" }, icon("alert", 18), "Bản xác nhận đã gửi khách trước đó có thể lỗi thời — cần gửi lại."),
      bannerEl,
      oDt?.root ?? null,
      oTen,
      oSdt,
      picker?.root ?? null,
      hoiEl,
    ),
    h("div", { class: "sheet-foot" }, saveBtn),
  );
  const root = h("div", { class: "sheet-root" }, scrim, dialog);

  const background = [...document.body.children];
  const requestClose = (): void => {
    if (!saving) close();
  };
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === "Escape") requestClose();
  };
  function close(restoreFocus = true): void {
    document.removeEventListener("keydown", onKey);
    for (const el of background) el.removeAttribute("inert");
    document.body.classList.remove("sheet-open");
    root.remove();
    if (restoreFocus && opener.isConnected) opener.focus();
  }

  const errorBanner = (err: unknown): Banner => {
    if (!(err instanceof ApiError)) return NETWORK_BANNER;
    const b = classifyOrderError({ status: err.status, code: err.code, message: err.message, details: err.details }, { serviceNames: o.order.services.map((s) => s.name), formatMoney: vnd });
    return b.action === "lock_form" ? { ...b, action: "reload_order" } : b;
  };

  async function save(): Promise<void> {
    if (saving) return;
    if (!nameInput.value.trim() || !phoneInput.value.trim()) {
      renderBanner(bannerEl, banner("danger", "Nhập tên và số điện thoại khách."));
      return;
    }
    saving = true;
    saveBtn.disabled = true;
    saveBtn.textContent = "Đang lưu…";
    renderBanner(bannerEl, null);
    try {
      await api(`/api/orders/${encodeURIComponent(o.order.id)}/booker`, {
        method: "PUT",
        body: { customerName: nameInput.value, customerPhone: phoneInput.value, ...benDat(), ...haiSoDaXacNhan(), expectedUpdatedAt: o.order.updatedAt },
      });
      close(false);
      o.onSaved();
    } catch (err) {
      saving = false;
      if (err instanceof ApiError && err.code === "ben_dat_trung_so") oDt?.hienTrung((err.details as { trung?: { partyId: string; ten: string }[] } | undefined)?.trung ?? []);
      saveBtn.disabled = false;
      saveBtn.textContent = "Lưu khách";
      const hoiTien = err instanceof ApiError && err.code === MA_HOI_TIEN_KHACH ? (err.details as { tienKhach?: HoiTienKhachDto } | undefined)?.tienKhach : undefined;
      if (hoiTien) return hienHoiTien(hoiTien);
      renderBanner(bannerEl, errorBanner(err), {
        reloadOrder: () => {
          close(false);
          o.onReload();
        },
        reloadPage: () => location.reload(),
      });
      bannerEl.scrollIntoView({ block: "nearest" });
    }
  }

  saveBtn.addEventListener("click", () => void save());
  closeBtn.addEventListener("click", requestClose);
  scrim.addEventListener("click", requestClose);
  document.addEventListener("keydown", onKey);

  document.body.append(root);
  for (const el of background) el.setAttribute("inert", "");
  document.body.classList.add("sheet-open");
  dialog.focus();
  requestAnimationFrame(() => requestAnimationFrame(() => root.classList.add("open")));
}
