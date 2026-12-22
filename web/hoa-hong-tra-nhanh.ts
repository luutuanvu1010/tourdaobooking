// «Tra nhanh» ở đầu trang, đứng trên ba thẻ: chọn một đối tác (hoặc một loại đối tác) + một dịch vụ + một ngày, máy chủ trả mức nào áp và lý do (GET /api/pricing/thu-tra).
// Trang không tính tiền, không chọn mức: số to là `nhanMucDto` của dòng máy chủ trả, câu nguồn là `cauThuTra` (12 bậc). Máy tính: khối nằm sẵn trong thẻ; điện thoại (< 641px): nút mở hộp trượt.
import {
  CAU_TRA_THEO_LOAI,
  cauThuTra,
  coTheTimDoiTac,
  nhanMucDto,
  theChoKetQua,
  thuTraThieuMuc,
} from "../src/shared/hoa-hong-hien-thi";
import { api, type Api } from "./api";
import { moBangTruot } from "./bang-truot";
import { h, replaceChildren } from "./dom";
import { khoi, thanhNut, truong } from "./khung";
import type { DuLieuHoaHong } from "./hoa-hong";
import { lyDoLoi, taoChonDichVu } from "./so-dai-ly-ui";

const chuanTim = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().trim();

type Chon = { kieu: "loai"; code: string; ten: string } | { kieu: "doi-tac"; partyId: string; ten: string };
let dem = 0;

function dungForm(d: DuLieuHoaHong, cuonToi: (k: Api.ThuTraResponse["ketQua"]) => void, truocKhiCuon: () => void): HTMLElement {
  const id = `hh-tn${++dem}`;
  const duocTimTen = coTheTimDoiTac(d.nguoiDung);
  let chon: Chon | null = null;
  let hen: number | undefined;
  let stt = 0;

  const o = h("input", { id: `${id}-ai`, class: "o", type: "search", autocomplete: "off", placeholder: duocTimTen ? "Gõ tên đối tác hoặc chọn vai trò" : "Chọn vai người dùng", "aria-label": "Đối tác hoặc vai người dùng" });
  const goiY = h("div", { class: "hh-tim-ket-qua", "aria-live": "polite" });
  const daChon = h("p", { class: "hh-da-chon", hidden: true });
  const loiAi = h("p", { class: "field-error", role: "alert", hidden: true });
  const dv = taoChonDichVu(d.dm, `${id}-dv`, { lopO: "o" });
  const loiDv = h("p", { class: "field-error", role: "alert", hidden: true });
  const ngay = h("input", { id: `${id}-ngay`, class: "o", type: "date", value: d.homNay });
  const loiNgay = h("p", { class: "field-error", role: "alert", hidden: true });
  const tra = h("button", { type: "submit", class: "nut", "data-cap": "phu" }, "Kiểm tra");
  const ketQua = h("div", { class: "hh-tn-ket-qua", "aria-live": "polite" });

  const loaiBat = d.loai.filter((l) => l.dangBat);
  function veGoiY(timDoiTac: Api.NguoiHuongTimResponse["ketQua"] | string | null): void {
    const q = chuanTim(o.value);
    const loai = loaiBat.filter((l) => q === "" || chuanTim(l.ten).includes(q));
    const nut = (nhan: string, c: Chon): HTMLElement => {
      const b = h("button", { type: "button", class: "nut", "data-cap": "phu", "data-goi-y": c.kieu }, nhan);
      b.addEventListener("click", () => datChon(c));
      return b;
    };
    replaceChildren(
      goiY,
      ...loai.map((l) => nut(`Vai trò: ${l.ten}`, { kieu: "loai", code: l.code, ten: l.ten })),
      ...(Array.isArray(timDoiTac) ? timDoiTac.map((k) => nut(`${k.ten} · ${k.loai === "PERSON" ? "Cá nhân" : "Tổ chức"}`, { kieu: "doi-tac", partyId: k.partyId, ten: k.ten })) : []),
      typeof timDoiTac === "string" && h("p", { class: "field-error" }, timDoiTac),
      Array.isArray(timDoiTac) && timDoiTac.length === 0 && loai.length === 0 && h("p", { class: "truong-goi-y" }, "Không thấy đối tác hay vai trò nào."),
    );
  }
  function veDaChon(): void {
    o.hidden = chon !== null;
    goiY.hidden = chon !== null;
    daChon.hidden = chon === null;
    if (chon === null) {
      replaceChildren(daChon);
      return;
    }
    const bo = h("button", { type: "button", class: "nut", "data-cap": "loi" }, "Bỏ chọn");
    bo.addEventListener("click", () => {
      chon = null;
      o.value = "";
      veDaChon();
      veGoiY(null);
      o.focus();
    });
    replaceChildren(daChon, chon.kieu === "loai" ? "Vai người dùng: " : "Đối tác: ", chon.ten, " ", bo);
  }
  function datChon(c: Chon): void {
    chon = c;
    loiAi.hidden = true;
    veDaChon();
  }
  async function timTen(): Promise<void> {
    const mine = ++stt;
    const q = o.value.trim();
    if (q === "") return veGoiY(null);
    try {
      const r = await api<Api.NguoiHuongTimResponse>(`/api/pricing/nguoi-huong?q=${encodeURIComponent(q)}`);
      if (mine === stt) veGoiY(r.ketQua);
    } catch (err) {
      if (mine === stt) veGoiY(lyDoLoi(err));
    }
  }
  o.addEventListener("input", () => {
    veGoiY(null);
    if (!duocTimTen) return;
    window.clearTimeout(hen);
    hen = window.setTimeout(() => void timTen(), 300);
  });
  o.addEventListener("keydown", (e) => {
    if (e.key === "Enter") e.preventDefault();
  });
  // Gợi ý loại chỉ hiện khi ô được chạm hoặc gõ (không dựng sẵn cả cột lúc trang mở).
  o.addEventListener("focus", () => veGoiY(null));
  veDaChon();

  // Khuôn Thiết lập (ADR-0222): ba trường trên lưới 12 cột, nút «Tra» một hàng riêng, kết quả dưới cùng.
  const form = h(
    "form",
    { class: "luoi hh-tn-form-khung", novalidate: true },
    h("div", { class: "truong", "data-cot": 4 }, h("label", { for: o.id }, "Đối tác hoặc vai người dùng"), o, goiY, daChon, loiAi),
    h("div", { class: "truong", "data-cot": 4 }, h("label", { for: `${id}-dv-tim` }, "Dịch vụ"), dv.root, loiDv),
    truong("Ngày", ngay, { cot: 4, loi: loiNgay }),
    thanhNut(null, tra),
    ketQua,
  );
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (tra.disabled) return;
    loiAi.textContent = "Chọn một đối tác hoặc một vai người dùng.";
    loiAi.hidden = chon !== null;
    loiDv.textContent = "Chọn một dịch vụ.";
    loiDv.hidden = dv.ma() !== "";
    loiNgay.textContent = "Chọn ngày.";
    loiNgay.hidden = ngay.value !== "";
    if (chon === null || dv.ma() === "" || ngay.value === "") return;
    const q = new URLSearchParams({ dichVu: dv.ma(), ngay: ngay.value });
    if (chon.kieu === "loai") q.set("loai", chon.code);
    else q.set("doiTac", chon.partyId);
    tra.disabled = true;
    replaceChildren(ketQua, h("p", { class: "khoi-mo-ta", role: "status" }, "Đang tra…"));
    try {
      const r = await api<Api.ThuTraResponse>(`/api/pricing/thu-tra?${q.toString()}`);
      const k = r.ketQua;
      // «Xem dòng ↓» chỉ khi có dòng thắng (SET); thẻ và cách tìm dòng do `nhayToiDong` (web/hoa-hong.ts) quyết theo `theChoKetQua`.
      const xem = theChoKetQua(k) !== null ? h("button", { type: "button", class: "nut", "data-cap": "loi", "data-xem-dong": k.trangThai === "SET" ? k.muc.id : "" }, "Xem mức này ↓") : null;
      xem?.addEventListener("click", () => {
        truocKhiCuon();
        cuonToi(k);
      });
      replaceChildren(
        ketQua,
        h(
          "div",
          { class: thuTraThieuMuc(r) ? "hh-tn-kq is-thieu" : "hh-tn-kq" },
          k.trangThai === "SET" && h("strong", { class: "hh-tn-muc" }, nhanMucDto(k.muc)), // con số nổi duy nhất của khối, màu mực (ADR-0234)
          h("div", null, h("p", { class: "hh-ket-qua" }, cauThuTra(r)), r.theoLoai && h("p", { class: "khoi-mo-ta" }, CAU_TRA_THEO_LOAI), xem),
        ),
      );
    } catch (err) {
      replaceChildren(ketQua, h("p", { class: "field-error" }, lyDoLoi(err)));
    } finally {
      tra.disabled = false;
    }
  });
  return form;
}

/** Vẽ «Tra nhanh» vào `goc`: khối nằm sẵn (máy tính) hoặc nút mở hộp trượt (điện thoại). `cuonToi(ketQua)` chuyển đúng thẻ, mở và cuộn tới dòng thắng (SET). */
export function veTraNhanh(goc: HTMLElement, d: DuLieuHoaHong, cuonToi: (k: Api.ThuTraResponse["ketQua"]) => void): void {
  if (window.matchMedia("(max-width: 640px)").matches) {
    const nut = h("button", { type: "button", class: "nut hh-tn-nut", "data-cap": "phu", id: "hh-tra-nhanh-nut" }, "Kiểm tra hoa hồng");
    nut.addEventListener("click", () => {
      let dong: (() => void) | null = null;
      const form = dungForm(d, cuonToi, () => dong?.());
      const dongNut = h("button", { type: "button", class: "nut", "data-co": "lon" }, "Đóng");
      const sheet = moBangTruot({ title: "Kiểm tra hoa hồng", body: [form], foot: [dongNut], opener: nut });
      if (!sheet) return;
      dong = () => sheet.close(false);
      dongNut.addEventListener("click", () => sheet.close());
    });
    replaceChildren(goc, nut);
    return;
  }
  replaceChildren(goc, khoi({ tieuDe: "Kiểm tra hoa hồng", idTieuDe: "hh-tra-nhanh-ten", thuoc: { class: "hh-tra-nhanh" } }, dungForm(d, cuonToi, () => undefined)));
}
