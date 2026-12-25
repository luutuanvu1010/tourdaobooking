// Nút «Công ty trả» theo từng đơn ở nhóm «Công ty nợ bên này» của Sổ công nợ (ADR-0283 Đ10; lát L6).
//   POST /api/ledger/settlements { chieu: "tra", partyId, phanBo: [{ orderId, soTien }], ghiChu? } → lệnh có sẵn; máy chủ kiểm lại quyền và trần.
// Trần (`traDuoc`) do máy chủ tính, chỉ có ở đơn của đối tác theo luật sổ mới; vắng thì không có nút. Số chứng từ của Kế toán vào ô ghi chú của lệnh. Không innerHTML.
import { ApiError, api, type Api } from "./api";
import { can } from "../src/shared/permissions";
import { ghiSoNoiBo } from "../src/shared/nut-khoan-thu";
import { chungTuHopLe, ghiChuChungTu } from "../src/shared/so-cong-no-hien-thi";
import { CHU_SO_MOI } from "../src/shared/so-luong-a-chu";
import { moBangTruot } from "./bang-truot";
import { h } from "./dom";
import { parseMoney, vnd } from "./format";
import { luoi, truong } from "./khung";
import { moneyInput } from "./money-input";
import { hienBaoNgan } from "./toast";

export function nutCongTyTra(i: { staff: Parameters<typeof can>[0]; ben: { partyId: string; ten: string }; don: Api.SoCongNoDonDto; xong: () => void }): HTMLButtonElement | null {
  const { don, ben } = i;
  const tran = don.traDuoc ?? 0;
  if (tran <= 0 || !don.orderId || !ghiSoNoiBo(i.staff, "ledger.write")) return null;
  const nut = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-action": "cong-ty-tra", "aria-label": `Công ty trả ${ben.ten}, đơn ${don.maDon ?? ""}` }, "Công ty trả") as HTMLButtonElement;
  nut.addEventListener("click", () => mo(don.orderId!));
  return nut;

  function mo(orderId: string): void {
    const loi = h("div", { id: "ctt-loi", class: "truong-loi", role: "alert", hidden: true });
    const bao = (chu: string | null): void => { loi.hidden = chu === null; loi.textContent = chu ?? ""; };
    const tien = moneyInput({ id: "ctt-so-tien", value: tran, label: "Số tiền (₫)", onChange: () => bao(null) });
    const chungTu = h("input", { id: "ctt-chung-tu", type: "text", autocomplete: "off", maxlength: 40, placeholder: "VD: PC-12/26" }) as HTMLInputElement;
    const ghi = h("button", { type: "submit", class: "nut", "data-cap": "chinh", "data-action": "cong-ty-tra-ghi" }, "Ghi Công ty trả") as HTMLButtonElement;
    ghi.setAttribute("form", "ctt-form"); // nút đứng ở chân bảng, ngoài <form>; thuộc tính `form` chỉ đọc nên không gán qua h()
    const thoi = h("button", { type: "button", class: "nut", "data-cap": "phu" }, "Thôi") as HTMLButtonElement;
    const form = h("form", { id: "ctt-form", class: "form", novalidate: true },
      h("p", null, CHU_SO_MOI.hoiCongTyTra(ben.ten, don.maDon ?? "—", vnd(tran))),
      luoi(null, truong("Số tiền (₫)", tien), truong(CHU_SO_MOI.oSoChungTu, chungTu)), loi) as HTMLFormElement;
    const bang = moBangTruot({ title: `Công ty trả: ${ben.ten}`, opener: nut, body: [form], foot: [thoi, ghi], footClass: "vc-foot-2" });
    if (!bang) return;
    thoi.addEventListener("click", () => bang.close());
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const soTien = parseMoney(tien.value);
      if (soTien < 1 || soTien > tran) { bao(CHU_SO_MOI.congTyTraQuaTran(vnd(tran))); tien.focus(); return; }
      if (!chungTuHopLe(chungTu.value)) { bao(CHU_SO_MOI.chungTuQuaDai); chungTu.focus(); return; }
      const ghiChu = ghiChuChungTu(chungTu.value);
      bao(null);
      ghi.disabled = thoi.disabled = true;
      bang.setBusy(true);
      try {
        await api("/api/ledger/settlements", { method: "POST", body: { chieu: "tra", partyId: ben.partyId, phanBo: [{ orderId, soTien }], ...(ghiChu ? { ghiChu } : {}) } });
        bang.setBusy(false);
        bang.close(false);
        hienBaoNgan(CHU_SO_MOI.daGhiCongTyTra(vnd(soTien), ben.ten), { tong: "la" });
        i.xong();
      } catch (err) {
        bang.setBusy(false);
        ghi.disabled = thoi.disabled = false;
        bao(err instanceof ApiError ? err.message : "Không kết nối được máy chủ. Hãy thử lại.");
      }
    });
  }
}
