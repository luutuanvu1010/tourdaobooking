// Khối «Khoản nộp» trong «Phiếu công nợ với Tour Đảo» (ADR-0182 phần B, Đ2 mục 4–11). Mọi số (trần, X của «Khách đã trả bạn», quyền bấm) do máy chủ gửi trong `phieu.nop`;
// giao diện chỉ ẩn / hiện và gửi lại đúng số máy chủ đã đưa. Máy chủ kiểm lại mọi thứ (trần, khoản chờ, người quyết ≠ người ghi).
import { ApiError, api, type Api } from "./api";
import { guiCoCanhBaoTrung } from "./canh-bao-trung";
import { h, replaceChildren } from "./dom";
import { vnd, parseMoney, dateTime } from "./format";
import { regroupMoney, setMoneyValue } from "./money-input";
import { oMaGiaoDich } from "./o-ma-giao-dich";
import { ACCEPT_ANH_PDF, chuanBiBienLai } from "./thu-nho-anh";
import { NHAN_O_BIEN_LAI, NHAN_XEM_BIEN_LAI, cauTrangThaiBienLai } from "../src/shared/bien-lai";
import { NHAN_TRANG_THAI_NOP, NUT_DA_CHUYEN_TIEN, NUT_GHI_THAY, TEN_KHOAN_NOP, dongKhachDaTra, dongKhachDaTraDoiTac, duongBienLaiNop, khaiKhachDaTra } from "../src/shared/cong-no-dai-ly";
import { CHU_SO_MOI } from "../src/shared/so-luong-a-chu";
import { ngayDayDu, vnToday } from "../src/shared/vn-date";

const loiCua = (err: unknown): string => (err instanceof ApiError ? err.message : "Không gửi được — kiểm tra mạng rồi thử lại.");

/** Một dòng khoản nộp: số, ngày chuyển, trạng thái, lý do từ chối, biên lai; Kế toán (không phải người ghi) có hai nút quyết khi khoản còn chờ. */
function dongKhoan(orderId: string, k: Api.KhoanNopDto, xacNhanDuoc: boolean, taiLai: () => void): HTMLElement {
  const bl = cauTrangThaiBienLai(k.bienLai);
  const xem = bl === null
    ? h("a", { class: "nut", "data-cap": "loi", href: duongBienLaiNop(orderId, k.id), target: "_blank", rel: "noopener", "data-action": "xem-bien-lai-nop" }, NHAN_XEM_BIEN_LAI)
    : h("span", { class: "muted" }, ` · ${bl}`);
  const li = h(
    "li",
    { "data-khoan-nop": k.id, "data-trang-thai": k.trangThai },
    `${TEN_KHOAN_NOP} ${vnd(k.soTien)} · chuyển ngày ${ngayDayDu(k.ngayChuyen)} · `,
    h("strong", null, NHAN_TRANG_THAI_NOP[k.trangThai]),
    " ",
    xem,
    k.lyDoTuChoi ? h("p", { class: "muted", "data-khoi": "ly-do-tu-choi" }, `Lý do: ${k.lyDoTuChoi}`) : null,
    // Kiểm toán 14/11: ảnh trùng ảnh của khoản khác — chỉ cảnh báo (một lần chuyển có thể trả hai đơn), máy chủ chỉ gửi cờ này cho người giữ ô xác nhận.
    k.bienLaiTrung ? h("p", { class: "alert warn", "data-khoi": "bien-lai-trung" }, "Ảnh biên lai này trùng với ảnh biên lai của một khoản khác. Đối chiếu sao kê kỹ trước khi xác nhận.") : null,
    k.quyetLuc ? h("p", { class: "muted" }, dateTime(k.quyetLuc)) : null,
  );
  if (!(xacNhanDuoc && k.trangThai === "PENDING" && !k.laNguoiGhi)) return li;
  const nhan = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "xac-nhan-nop" }, "Công ty đã nhận tiền");
  const tu = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "tu-choi-nop" }, "Từ chối");
  const loi = h("p", { class: "alert danger", role: "alert", hidden: true });
  const baoLoi = (cau: string) => {
    loi.textContent = cau;
    loi.hidden = false;
  };
  // Hỏi lại NGAY TRONG dòng (phiếu đã là một bảng trượt — Nền tảng chỉ mở một bảng mỗi lúc, nên không dùng hộp `hoiXacNhan` ở đây).
  nhan.addEventListener("click", () => {
    if (li.querySelector('[data-khoi="xac-nhan-nop"]')) return;
    const ma = oMaGiaoDich(); // mã giao dịch + số thực chuyển theo sao kê: BẮT BUỘC (máy chủ cũng kiểm); cùng ô với «Công ty đã nhận» của khoản thu
    const chac = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "xac-nhan-nop-chac" }, "Công ty đã nhận tiền");
    const thoi = h("button", { type: "button", class: "nut", "data-cap": "phu" }, "Thôi");
    const hang = h(
      "div",
      { class: "stack", "data-khoi": "xac-nhan-nop", role: "group", "aria-label": "Xác nhận khoản nộp" },
      h("p", null, `Đã đối chiếu sao kê: công ty đã nhận ${vnd(k.soTien)} của đại lý? Khoản này sẽ trừ vào công nợ của đơn.`),
      // Đơn theo cách ghi sổ mới: khách và đối tác cùng trả ⇒ nói rõ số vượt TRƯỚC khi bấm; số đó gửi lại để máy chủ đối chiếu.
      k.vuotCongNo ? h("p", { class: "alert warn", "data-khoi": "nop-vuot" }, CHU_SO_MOI.nopVuotCongNo(vnd(k.vuotCongNo))) : null,
      h("div", { class: "grid two" }, ...ma.o),
      h("div", { class: "handler-actions" }, chac, thoi),
    );
    thoi.addEventListener("click", () => hang.remove());
    chac.addEventListener("click", async () => {
      const d = ma.doc();
      if (!d) return baoLoi("Nhập mã giao dịch ngân hàng và số tiền thực chuyển theo sao kê.");
      if ("loi" in d) return baoLoi(d.loi);
      chac.disabled = true;
      try {
        const url = `/api/orders/${encodeURIComponent(orderId)}/khoan-nop/${encodeURIComponent(k.id)}/xac-nhan`;
        // Cùng mã ở đơn khác (một lần chuyển trả nhiều đơn): hộp «Có thể trùng», «Vẫn ghi» gửi lại kèm lý do.
        await guiCoCanhBaoTrung((boQua) => api(url, { method: "POST", body: { ...d, ...(k.vuotCongNo ? { vuotDaXem: k.vuotCongNo } : {}), ...(boQua ? { boQuaTrung: boQua } : {}) } }), chac);
        taiLai();
      } catch (err) {
        chac.disabled = false;
        ma.tuLoi(err);
        baoLoi(loiCua(err));
      }
    });
    li.append(hang);
    chac.focus();
  });
  tu.addEventListener("click", () => {
    const o = h("textarea", { rows: 2, maxlength: 500, "aria-label": "Lý do từ chối" }) as HTMLTextAreaElement;
    const gui = h("button", { type: "submit", class: "nut", "data-cap": "nguy-hiem", "data-tong": "nguy-hiem", "data-action": "tu-choi-nop-gui" }, "Từ chối");
    const thoi = h("button", { type: "button", class: "nut", "data-cap": "phu" }, "Thôi");
    const form = h("form", { class: "stack", "data-khoi": "tu-choi-nop" }, h("label", null, "Lý do từ chối (đại lý sẽ thấy)", o), h("div", { class: "handler-actions" }, gui, thoi)) as HTMLFormElement;
    thoi.addEventListener("click", () => form.remove());
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      if (o.value.trim().length < 5) return baoLoi("Ghi lý do từ chối (ít nhất 5 ký tự) để đại lý hiểu.");
      gui.disabled = true;
      try {
        await api(`/api/orders/${encodeURIComponent(orderId)}/khoan-nop/${encodeURIComponent(k.id)}/tu-choi`, { method: "POST", body: { lyDo: o.value.trim() } });
        taiLai();
      } catch (err) {
        gui.disabled = false;
        baoLoi(loiCua(err));
      }
    });
    li.append(form);
    o.focus();
  });
  // ADR-0246 Đ4: lời khai «Khách đã trả đối tác» ghi kèm khoản này được công nhận CÙNG lần bấm «Xác nhận đã nhận» — hiện ngay trên nút để Kế toán thấy trước khi bấm.
  const kem = k.khachDaTraKem != null ? h("p", { "data-khoi": "khach-da-tra-kem" }, h("strong", null, dongKhachDaTraDoiTac(vnd(k.khachDaTraKem)))) : null;
  li.append(...(kem ? [kem] : []), h("div", { class: "handler-actions" }, nhan, tu), loi);
  return li;
}

/**
 * Form «Đã chuyển tiền» (Đ2 mục 4, 9): số tiền (điền sẵn số còn được nộp, sửa được), ngày chuyển, dòng «Khách đã trả bạn X ₫» (máy chủ tính), ảnh biên lai BẮT BUỘC.
 * `thay` (ADR-0246 Đ3): văn phòng ghi thay — nút «Ghi đối tác đã chuyển tiền», dòng «Khách đã trả đối tác X ₫», gửi tới `…/khoan-nop-thay`; mọi ô khác như của đối tác.
 */
function formNop(orderId: string, nop: Api.PhieuNopDto, wrap: HTMLElement, mo: HTMLElement, taiLai: () => void, thay = false, soSan = nop.tran): HTMLFormElement {
  const so = h("input", { type: "text", inputmode: "numeric", autocomplete: "off", id: "nop-so-tien" }) as HTMLInputElement;
  setMoneyValue(so, Math.min(soSan, nop.tran));
  so.addEventListener("input", () => {
    regroupMoney(so);
    veKhai();
  });
  const homNay = vnToday(new Date());
  const ngay = h("input", { type: "date", id: "nop-ngay", value: homNay, max: homNay }) as HTMLInputElement;
  const anh = h("input", { type: "file", accept: ACCEPT_ANH_PDF, id: "nop-bien-lai" }) as HTMLInputElement;
  // ADR-0286: nộp một phần thì không khai tiền khách — dòng khai và số gửi đi theo số ở ô, cùng hàm máy chủ dùng.
  const khai = () => khaiKhachDaTra({ soTien: parseMoney(so.value), tran: nop.tran, khachDaTra: nop.khachDaTra ?? 0, theoCongNo: nop.theoCongNo });
  const dongKhai = h("p", { "data-khoi": "khach-da-tra" });
  const giaiThich = thay ? null : h("p", { class: "muted" }, "Gửi khoản này cũng ghi nhận số tiền trên là khách đã trả cho bạn.");
  const veKhai = () => {
    const X = khai();
    dongKhai.hidden = X <= 0;
    if (giaiThich) giaiThich.hidden = X <= 0;
    replaceChildren(dongKhai, h("strong", null, thay ? dongKhachDaTraDoiTac(vnd(X)) : dongKhachDaTra(vnd(X))));
  };
  veKhai();
  const gui = thay
    ? h("button", { type: "submit", class: "nut", "data-cap": "chinh", "data-action": "ghi-thay-gui" }, NUT_GHI_THAY)
    : h("button", { type: "submit", class: "nut", "data-cap": "chinh", "data-action": "da-chuyen-tien-gui" }, NUT_DA_CHUYEN_TIEN);
  const thoi = h("button", { type: "button", class: "nut", "data-cap": "phu" }, "Thôi");
  const loi = h("p", { class: "alert danger", role: "alert", hidden: true });
  const baoLoi = (cau: string) => {
    loi.textContent = cau;
    loi.hidden = false;
  };
  const form = h(
    "form",
    { class: "stack", "data-khoi": "form-nop" },
    h("label", { for: "nop-so-tien" }, `Số tiền đã chuyển (còn phải nộp ${vnd(nop.tran)})`, so),
    h("label", { for: "nop-ngay" }, "Ngày chuyển", ngay),
    dongKhai,
    giaiThich,
    h("label", { for: "nop-bien-lai" }, NHAN_O_BIEN_LAI, anh),
    loi,
    h("div", { class: "handler-actions" }, gui, thoi),
  ) as HTMLFormElement;
  thoi.addEventListener("click", () => replaceChildren(wrap, mo));
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    loi.hidden = true;
    const soTien = parseMoney(so.value);
    if (soTien <= 0) return baoLoi("Nhập số tiền đã chuyển.");
    if (soTien > nop.tran) return baoLoi(`Số tiền vượt số còn phải nộp (${vnd(nop.tran)}).`);
    if (!ngay.value) return baoLoi("Chọn ngày chuyển tiền.");
    const tep = anh.files?.[0];
    if (!tep) return baoLoi("Chọn ảnh biên lai chuyển khoản trước khi gửi.");
    gui.disabled = true;
    try {
      const bl = await chuanBiBienLai(tep);
      if ("loi" in bl) {
        gui.disabled = false;
        return baoLoi(bl.loi);
      }
      const than: Api.KhoanNopRequest = { soTien, ngayChuyen: ngay.value, khachDaTra: khai(), bienLai: bl };
      await api(`/api/orders/${encodeURIComponent(orderId)}/${thay ? "khoan-nop-thay" : "khoan-nop"}`, { method: "POST", body: than });
      taiLai();
    } catch (err) {
      gui.disabled = false;
      baoLoi(loiCua(err));
    }
  });
  return form;
}

/** Khối khoản nộp của phiếu. `null` khi không có gì để hiện (không khoản nào, không bấm được). `taiLai` mở lại phiếu với số mới. */
export function khoiKhoanNop(orderId: string, nop: Api.PhieuNopDto | undefined, taiLai: () => void, soSan?: number): HTMLElement | null {
  if (!nop || (nop.khoan.length === 0 && !nop.ghiDuoc && !nop.ghiThay)) return null;
  const ds = nop.khoan.length ? h("ul", { class: "pay-list", "data-khoi": "khoan-nop" }, ...nop.khoan.map((k) => dongKhoan(orderId, k, nop.xacNhanDuoc, taiLai))) : null;
  let nut: HTMLElement | null = null;
  // ADR-0246 Đ1: một lần chuyển chỉ một nơi ghi — máy chủ không bao giờ bật cả hai cờ; `ghiDuoc` (đối tác tự ghi) xét trước.
  const thay = !nop.ghiDuoc && nop.ghiThay === true;
  if (nop.ghiDuoc || thay) {
    const wrap = h("div", { "data-khoi": "nop-wrap" });
    const mo = thay
      ? h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "ghi-thay" }, NUT_GHI_THAY)
      : h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "da-chuyen-tien" }, NUT_DA_CHUYEN_TIEN);
    mo.addEventListener("click", () => {
      replaceChildren(wrap, formNop(orderId, nop, wrap, mo, taiLai, thay, soSan));
      (wrap.querySelector("#nop-so-tien") as HTMLInputElement | null)?.focus();
    });
    // ADR-0285 Đ2 mục 2: tới từ đề xuất «trả ngay» của màn Sửa số khách ⇒ form mở sẵn, điền số đã chọn (vẫn sửa được).
    replaceChildren(wrap, soSan === undefined ? mo : formNop(orderId, nop, wrap, mo, taiLai, thay, soSan));
    nut = wrap;
  }
  return h("div", { "data-khoi": "phieu-khoan-nop" }, h("h3", null, TEN_KHOAN_NOP), ds, nut);
}
