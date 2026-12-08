// «Từng vé của đơn» trong khối «Vé điện tử» ở trang chi tiết đơn (đặc tả 2026-12-08-xem-tung-ve-cua-don). Gọi GET /api/ve/don/:orderId/tung-ve (chỉ người thấy Kho vé;
// 403 / 404 ⇒ ẩn lặng lẽ). Mỗi vé đơn đang giữ: dòng vé dùng chung với Kho vé (`dongVe`), kèm giờ dùng, người quét và nút «Bỏ lượt quét» (chỉ Quản trị, Quản trị hệ thống —
// máy chủ kiểm lại). «Huỷ vé» từng dòng chỉ khi đơn KHÔNG còn xác nhận: đơn đang xác nhận mà huỷ một vé thì máy cấp vé thay, nên khối khuyên huỷ đơn. Không innerHTML.
import { ApiError, api } from "./api";
import { h, replaceChildren } from "./dom";
import { hopCoLyDo } from "./hop-ly-do";
import { dongVe, gioNgayVn, type VeTrongLo } from "./ve-kho-huy";

interface Luot { id: string; luc: string; nguoi: string }
interface TungVeRes {
  trangThaiDon: string | null;
  boLuotDuoc: boolean;
  huyDuoc: Record<string, boolean>;
  ve: (VeTrongLo & { nguon: string; tenDichVu: string; nhomKhach: string; luot?: Luot })[];
  luotLe: (Luot & { soSeri: string })[];
}

const loiCua = (err: unknown): string => (err instanceof ApiError ? err.message : "Không kết nối được máy chủ.");

/** Vẽ vào `khu`; `taiLai` vẽ lại cả khối Vé điện tử sau khi bỏ lượt / huỷ vé (số «Đã dùng» và số vé đang giữ đổi theo). */
export async function veTungVe(khu: HTMLElement, orderId: string, taiLai: () => Promise<void>): Promise<void> {
  let r: TungVeRes;
  try {
    r = await api<TungVeRes>(`/api/ve/don/${encodeURIComponent(orderId)}/tung-ve`);
  } catch (err) {
    if (err instanceof ApiError && (err.status === 403 || err.status === 404)) return;
    replaceChildren(khu, h("p", { class: "alert", role: "alert" }, loiCua(err)));
    return;
  }
  if (r.ve.length === 0 && r.luotLe.length === 0) return;
  const bao = h("p", { class: "muted", role: "status", hidden: true });
  const nutBo = (l: Luot, ten: string): HTMLElement | null => {
    if (!r.boLuotDuoc) return null;
    const nut = h("button", { type: "button", class: "nut", "data-cap": "loi", "data-action": "bo-luot-quet", "data-luot": l.id }, "Bỏ lượt quét");
    nut.addEventListener("click", () => hopCoLyDo({
      tieuDe: `Bỏ lượt quét vé ${ten}?`,
      hauQua: ["Lượt quét vẫn lưu lại, ghi thêm «đã bỏ», người bỏ, lúc bỏ và lý do. Vé trở lại «đã gửi khách, chưa dùng»."],
      nhanLyDo: "Lý do bỏ lượt quét (từ 5 ký tự, không ghi số điện thoại)",
      nhanNguyHiem: "Bỏ lượt quét",
      opener: nut,
      gui: async (lyDo) => {
        try { await api(`/api/ve/quet/${encodeURIComponent(l.id)}/bo`, { method: "POST", body: { lyDo } }); } catch (err) { return loiCua(err); }
        void taiLai();
        return null;
      },
    }));
    return nut;
  };
  const dungLuc = (l: Luot): HTMLElement => h("span", { class: "o-phu", "data-khoi": "da-dung-luc" }, `Đã dùng lúc ${gioNgayVn(l.luc)} · người quét: ${l.nguoi}`);
  const dangXacNhan = r.trangThaiDon === "confirmed";
  const dong = r.ve.map((v) => {
    const el = dongVe(v, {
      huyDuoc: !dangXacNhan && r.huyDuoc[v.nguon] === true,
      nguon: v.nguon,
      phu: `${v.tenDichVu} · ${v.nhomKhach}`,
      sauHuy: async (ok, guiLai) => { await taiLai(); bao.hidden = false; bao.textContent = guiLai ? `${ok} ${guiLai}` : ok; },
    });
    if (v.luot) {
      // Chấm giao diện 08/12 (S1, S7): dòng phụ chung ghi «Đã dùng · dùng từ … đến …» lặp và lẫn với dòng «Đã dùng lúc …» ⇒ vé đã dùng chỉ giữ dịch vụ, nhóm khách rồi dòng giờ dùng.
      const phu = el.querySelector(".dong-chu .o-phu");
      if (phu) phu.textContent = `${v.tenDichVu} · ${v.nhomKhach}`;
      el.querySelector(".dong-chu")?.append(dungLuc(v.luot));
      const n = nutBo(v.luot, v.soSeri);
      if (n) el.append(n);
    }
    return el;
  });
  const le = r.luotLe.map((l) => {
    const n = nutBo(l, l.soSeri);
    return h("div", { class: "dong", "data-so-seri": l.soSeri }, h("div", { class: "dong-chu" }, h("strong", null, l.soSeri), h("span", { class: "o-phu" }, r.ve.some((v) => v.soSeri === l.soSeri) ? "Lượt đã dùng khác của vé này" : "Vé không còn giữ cho đơn"), dungLuc(l)), n);
  });
  const coDung = r.ve.some((v) => v.luot) || r.luotLe.length > 0;
  const loiKhuyen = dangXacNhan
    ? `${coDung ? (r.boLuotDuoc ? "Vé đã dùng: bỏ lượt quét trước, rồi mới huỷ được đơn. " : "Vé đã dùng: nhờ Quản trị bỏ lượt quét trước, rồi mới huỷ được đơn. ") : ""}Muốn gỡ hết vé thì huỷ đơn: vé chưa gửi khách về kho, vé đã gửi khách bị huỷ.`
    : null;
  replaceChildren(khu,
    h("h3", null, "Từng vé của đơn"),
    loiKhuyen ? h("p", { class: "muted", "data-khoi": "loi-khuyen-go-ve" }, loiKhuyen) : null,
    h("div", { class: "ds-dong", "data-khoi": "tung-ve" }, ...dong, ...le),
    bao);
}
