// Trang "Cài đặt vé điện tử" (ADR-0156 Đ3): Toàn quyền đặt số vé tối đa mỗi lô. Ô settings.ops; máy chủ vẫn kiểm lại. Không innerHTML.
//   GET /api/ve/cai-dat → { tranLo, version }
//   PUT /api/ve/cai-dat { tranLo, version } → { tranLo, version } (khoá lạc quan: lệch phiên bản ⇒ 409)
import { ApiError, api } from "./api";
import { can } from "../src/shared/permissions";
import { TRAN_LO_LON_NHAT, TRAN_LO_NHO_NHAT, tranLoHopLe } from "../src/shared/ve-nhap-lo";
import { moBangTruot } from "./bang-truot";
import { byId, h, replaceChildren } from "./dom";
import { cap, khoi, truong } from "./khung";
import { initShell, showError } from "./shell";

interface CaiDatVe { tranLo: number; version: number }

const errorEl = byId("error");
const okEl = byId("ok");
const noiDungEl = byId("vcd-noi-dung");

const staff = await initShell();
const lyDoLoi = (err: unknown): string => (err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");

if (!can(staff, "settings.ops")) {
  showError(errorEl, "Trang này chỉ Quản trị hệ thống dùng được.");
} else {
  try {
    let hienTai = await api<CaiDatVe>("/api/ve/cai-dat");
    // Khuôn Thiết lập (ADR-0222, đợt D2): khối chỉ đọc + «Sửa» (phụ) mở bảng trượt; nút «Lưu» (chính) ở chân bảng — trang không còn nút nền đặc nào khi vừa mở.
    const ve = (): void => {
      const sua = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "sua-tran-lo", "aria-label": "Sửa số vé tối đa mỗi lô" }, "Sửa");
      sua.addEventListener("click", () => moSua(sua));
      replaceChildren(noiDungEl, khoi(
        { tieuDe: "Số vé tối đa mỗi lô", idTieuDe: "vcd-ten", viec: [sua], viecODau: true },
        cap("Mỗi lô tối đa", `${hienTai.tranLo} vé`),
        h("p", { class: "khoi-mo-ta" }, `Từ ${TRAN_LO_NHO_NHAT} đến ${TRAN_LO_LON_NHAT} vé. Số mới áp cho các lô nhập từ lúc này; vé đã nhập giữ nguyên.`),
      ));
    };
    const moSua = (opener: HTMLElement): void => {
      const o = h("input", { type: "number", class: "o", id: "vcd-tran-lo", inputMode: "numeric", min: String(TRAN_LO_NHO_NHAT), max: String(TRAN_LO_LON_NHAT), step: "1", required: true, value: String(hienTai.tranLo) });
      const loi = h("p", { class: "alert", role: "alert", hidden: true });
      const nut = h("button", { type: "submit", class: "nut", "data-cap": "chinh", "data-co": "lon", "data-action": "luu-tran-lo" }, "Lưu");
      nut.setAttribute("form", "vcd-form"); // thuộc tính form của nút chỉ đọc: gán qua h() ném lỗi (kiểm độc lập D2), phải setAttribute như các trang khác
      const dong = h("button", { type: "button", class: "nut", "data-co": "lon" }, "Đóng");
      const form = h("form", { id: "vcd-form", class: "luoi", novalidate: true },
        truong("Số vé tối đa mỗi lô", o, { goiY: `Từ ${TRAN_LO_NHO_NHAT} đến ${TRAN_LO_LON_NHAT} vé. Số mới áp cho các lô nhập từ lúc này; vé đã nhập giữ nguyên.` }),
        loi);
      const bang = moBangTruot({ title: "Số vé tối đa mỗi lô", body: [form], foot: [dong, nut], footClass: "vc-foot-2", opener });
      if (!bang) return;
      dong.addEventListener("click", () => bang.close());
      form.addEventListener("submit", async (ev) => {
        ev.preventDefault();
        loi.hidden = true;
        okEl.hidden = true;
        const so = Number(o.value);
        if (!tranLoHopLe(so)) { loi.textContent = `Nhập số nguyên từ ${TRAN_LO_NHO_NHAT} đến ${TRAN_LO_LON_NHAT}.`; loi.hidden = false; return; }
        nut.disabled = true;
        bang.setBusy(true);
        try {
          hienTai = await api<CaiDatVe>("/api/ve/cai-dat", { method: "PUT", body: { tranLo: so, version: hienTai.version } });
          bang.setBusy(false);
          bang.close(false);
          ve();
          okEl.textContent = `Đã lưu: mỗi lô tối đa ${hienTai.tranLo} vé.`;
          okEl.hidden = false;
        } catch (err) {
          bang.setBusy(false);
          loi.textContent = lyDoLoi(err);
          loi.hidden = false;
        } finally {
          nut.disabled = false;
        }
      });
    };
    ve();
    noiDungEl.hidden = false;
  } catch (err) {
    showError(errorEl, lyDoLoi(err));
  }
}
