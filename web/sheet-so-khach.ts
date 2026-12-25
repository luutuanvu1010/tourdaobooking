// Bảng trượt "Sửa số khách dịch vụ" của đơn ĐÃ XÁC NHẬN, chưa Đã giao — văn phòng (ADR-0063 D1, chủ duyệt 2026-10-08): người lập đơn (Bán hàng), Kế toán,
// Quản trị, Toàn quyền. Mỗi dịch vụ danh mục một khối bộ đếm cho loại khách sửa được (máy chủ gửi qua `suaSoKhach`); dịch vụ nhập tay chỉ xem. Lý do chọn
// từ BỐN mã đóng (ADR-0023 điều 4) — không ô chữ. Lưu = MỘT lệnh `POST /api/orders/:id/money-edit`; máy chủ tự tính tiền (không gửi số tiền nào).
import { ApiError, api, type Api } from "./api";
import { moBangTruot } from "./bang-truot";
import { renderBanner } from "./banner";
import { counter } from "./counter";
import { h } from "./dom";
import { vnd } from "./format";
import { icon } from "./icons";
import { paxSummary, type MoneyEditSource } from "../src/shared/viec-cua-toi";
import { PAX_LABEL, type PaxCode } from "../src/shared/order-lines";
import { LY_DO_SUA_SO_KHACH, MA_LY_DO_SUA_SO_KHACH, thanSuaSoKhach, type MaLyDoSuaSoKhach } from "../src/shared/so-khach-van-phong";
import { CAU_THIEU_NGUOI_LON, bangSuaSoKhachVeKhong } from "../src/shared/nguoi-di-kem";
import { LOI_409_KHONG_CU, NETWORK_BANNER, banner, classifyOrderError } from "../src/shared/order-errors";
import { deXuatTraNgay, docVuotHanMuc } from "../src/shared/vuot-han-muc";

export interface SheetSoKhachOptions {
  orderId: string;
  /** Dịch vụ của đơn theo thứ tự trên đơn (tên để hiện) — cùng chỉ số với `nguon`. */
  tenDichVu: readonly string[];
  nguon: readonly MoneyEditSource[];
  /** Lưu xong (máy chủ đã ghi hoặc số y nguyên): trang tải lại và báo bằng dải trên cùng. */
  onSaved: (r: Api.MoneyEditResponse) => void;
  onReload: () => void;
  /** ADR-0285 Đ2: người dùng chọn cho đối tác trả ngay `soTien` — trang mở form «Ghi đối tác đã chuyển tiền» điền sẵn số này. */
  onTraNgay: (soTien: number) => void;
}

export function openSheetSoKhach(o: SheetSoKhachOptions, opener: HTMLElement): void {
  const nhap = new Map<string, Partial<Record<PaxCode, number>>>();
  const counters: ReturnType<typeof counter>[] = [];
  const khoi = o.nguon.map((s, i) => {
    const ten = h("div", { class: "hdv-edit-name" }, o.tenDichVu[i] ?? "");
    if (s.editablePaxCodes.length === 0) {
      const p = paxSummary(s.pax);
      return h("div", { class: "hdv-edit-svc" }, ten, h("p", { class: "hdv-edit-fixed" }, `${p.total} khách${p.detail ? ` · ${p.detail}` : ""} — không sửa được ở đây`));
    }
    const d: Partial<Record<PaxCode, number>> = {};
    nhap.set(s.id, d);
    const hang = s.editablePaxCodes.map((code) => {
      const c = counter({
        label: `${PAX_LABEL[code]} — ${o.tenDichVu[i] ?? ""}`,
        value: s.pax[code],
        onChange: (n) => {
          d[code] = n;
          anTraNgay();
          capNhat();
        },
      });
      counters.push(c);
      return h("div", { class: "hdv-pax-row" }, h("span", { class: "hdv-pax-label" }, PAX_LABEL[code]), c.root);
    });
    return h("div", { class: "hdv-edit-svc", "data-khoi": "so-khach-dich-vu" }, ten, ...hang);
  });

  let chon: MaLyDoSuaSoKhach | null = null;
  let dangBan = false;
  const luu = h("button", { type: "button", class: "nut", "data-cap": "chinh", "data-action": "luu-so-khach", disabled: true }, "Lưu số khách");
  const huy = h("button", { type: "button", class: "nut", "data-cap": "loi" }, "Huỷ");
  const bannerEl = h("div", { class: "banner", role: "alert", hidden: true });
  const traNgayEl = h("div", { class: "actions handler-actions", "data-khoi": "tra-ngay", role: "group", "aria-label": "Đối tác trả ngay", hidden: true });
  // ADR-0114 D3 — BÁO SỚM: số ô đang gõ đưa đơn từ ≥ 1 người đi kèm xuống 0 thì hiện đúng câu của luật dùng chung và khoá nút Lưu. Máy chủ mới là nơi quyết (409 thieu_nguoi_lon, hiện ở dải bên dưới).
  const thieuNguoiLon = h("p", { class: "field-error", role: "alert", "data-canh-bao": "thieu-nguoi-lon", hidden: true }, icon("alert", 16), CAU_THIEU_NGUOI_LON);
  // Một nơi duy nhất quyết nút Lưu: đang lưu, chưa chọn lý do, hay số khách sẽ về 0 người đi kèm.
  function capNhat(): void {
    const thieu = bangSuaSoKhachVeKhong(o.nguon, nhap);
    thieuNguoiLon.hidden = !thieu;
    luu.disabled = dangBan || chon === null || thieu;
  }
  /** Câu và hai nút trả ngay tính cho ĐÚNG lần sửa vừa bị từ chối: đổi số khách hay lý do thì bỏ cả hai, bấm Lưu lại mới có số mới. */
  function anTraNgay(): void {
    if (traNgayEl.hidden) return;
    traNgayEl.hidden = true;
    renderBanner(bannerEl, null);
  }
  const radios = MA_LY_DO_SUA_SO_KHACH.map((ma) => {
    const input = h("input", { type: "radio", name: "so-khach-ly-do", value: ma });
    input.addEventListener("change", () => {
      chon = ma;
      anTraNgay();
      capNhat();
      renderBanner(bannerEl, null);
    });
    return h("label", { class: "pick" }, input, h("span", { class: "pick-mark", "aria-hidden": "true" }), h("span", { class: "pick-name" }, LY_DO_SUA_SO_KHACH[ma]));
  });
  const lyDo = h("fieldset", { class: "pick-list", "data-khoi": "ly-do-so-khach" }, h("legend", { class: "pick-legend" }, "Lý do sửa (bắt buộc)"), ...radios);
  const ghiChu = h("p", { class: "muted" }, "Nền tảng tự tính lại tiền theo đơn giá đã chốt của đơn; giảm giá giữ nguyên.");

  const bt = moBangTruot({ title: "Sửa số khách dịch vụ", opener, footClass: "dd-sheet-foot", body: [bannerEl, traNgayEl, ...khoi, thieuNguoiLon, lyDo, ghiChu], foot: [huy, luu] });
  if (!bt) return;
  const setBusy = (busy: boolean): void => {
    dangBan = busy;
    bt.setBusy(busy);
    huy.disabled = busy;
    lyDo.disabled = busy;
    for (const c of counters) c.setDisabled(busy);
    luu.textContent = busy ? "Đang lưu…" : "Lưu số khách";
    capNhat();
  };
  huy.addEventListener("click", () => bt.close());
  luu.addEventListener("click", async () => {
    if (chon === null) return;
    setBusy(true);
    renderBanner(bannerEl, null);
    traNgayEl.hidden = true;
    try {
      const r = await api<Api.MoneyEditResponse>(`/api/orders/${encodeURIComponent(o.orderId)}/money-edit`, { method: "POST", body: thanSuaSoKhach(chon, o.nguon, nhap) });
      bt.close(false);
      o.onSaved(r);
    } catch (err) {
      const vuot = err instanceof ApiError && err.code === "vuot_han_muc" ? docVuotHanMuc(err.details) : null;
      if (vuot) {
        // ADR-0285 Đ2: chưa ghi gì, màn không cũ — giữ số đang gõ, đọc phiếu để biết đơn còn nộp được bao nhiêu. Không đọc được phiếu (không có quyền) ⇒ giữ câu của máy chủ.
        const dx = deXuatTraNgay(vuot, await api<Api.PhieuCongNoResponse>(`/api/orders/${encodeURIComponent(o.orderId)}/cong-no-dai-ly`).then((r) => r.phieu.nop, () => null));
        setBusy(false);
        renderBanner(bannerEl, banner("warning", dx?.cau ?? (err as ApiError).message));
        traNgayEl.replaceChildren(...(dx?.nut ?? []).map((n) => {
          const b = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-tra-ngay": String(n.soTien) }, n.chu);
          b.addEventListener("click", () => {
            bt.close(false);
            o.onTraNgay(n.soTien);
          });
          return b;
        }));
        traNgayEl.hidden = !dx || dx.nut.length === 0;
        bannerEl.scrollIntoView({ block: "nearest" });
        return;
      }
      setBusy(false);
      const b = err instanceof ApiError ? classifyOrderError({ status: err.status, code: err.code, message: err.message, details: err.details }, { serviceNames: [], formatMoney: vnd }) : NETWORK_BANNER;
      // Đơn vừa đổi / đã ở bước Đã giao / không còn quyền: màn hình đã cũ → nút "Tải lại đơn" (đóng bảng, tải lại trang đơn).
      // Trừ 409 thieu_nguoi_lon (ADR-0114 D3, `LOI_409_KHONG_CU`): màn hình không cũ — hiện đúng câu máy chủ gửi, giữ bảng và số đang gõ để người dùng sửa tại chỗ.
      const cu = err instanceof ApiError && (err.status === 403 || err.status === 404 || (err.status === 409 && !LOI_409_KHONG_CU.has(err.code)));
      renderBanner(bannerEl, cu || b.action === "lock_form" ? { ...b, action: "reload_order" } : b, {
        reloadOrder: () => {
          bt.close(false);
          o.onReload();
        },
        reloadPage: () => location.reload(),
      });
      bannerEl.scrollIntoView({ block: "nearest" });
    }
  });
}
