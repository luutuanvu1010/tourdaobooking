// Ô chọn và bộ lọc «Điểm đến» dùng chung (ADR-0253 Đ1.6). Hiện hay ẩn CHỈ qua hai hàm thuần của src/shared/diem-den.ts (`hienBoLocDiemDen` cho bộ lọc và màn quản,
// `diemDenChonDuoc` / `oDiemDenForm` cho form đặt đơn) — tệp này chỉ dựng DOM. Một điểm đến ⇒ không dựng gì (DOM các màn y như trước).
// Import kèm đuôi .ts (như web/loc-dich-vu-kho-ui.ts) để bài DOM giả nạp được; lời gọi máy chủ ở web/diem-den-tai.ts.
import type { DiemDenDto } from "../src/shared/contracts.ts";
import { hienBoLocDiemDen } from "../src/shared/diem-den.ts";
import { luuDiemDen } from "./diem-den-nho.ts";
import { h } from "./dom.ts";

/**
 * Ô chọn «Điểm đến»: `tatCa` ⇒ lựa chọn đầu «Mọi điểm đến» (giá trị ""). Đổi ⇒ (chỉ khi `nho`) nhớ trên máy, rồi báo `onDoi`. Ô của form nhóm, form địa điểm KHÔNG nhớ:
 * gán một địa điểm cho Phú Quốc không được đổi điểm đến mà danh sách đơn, điều phối, form đặt đơn mở ra lần sau.
 */
export function chonDiemDen(o: { id: string; ds: readonly DiemDenDto[]; giaTri: string; tatCa?: boolean; nho?: boolean; onDoi: (ma: string, sel: HTMLSelectElement) => void }): HTMLSelectElement {
  const sel = h("select", { id: o.id, class: "o", "data-mui-ve": "" }, // mũi tên vẽ chung của hệ thống (public/app.css)
    o.tatCa ? h("option", { value: "", selected: o.giaTri === "" }, "Mọi điểm đến") : null,
    ...o.ds.map((d) => h("option", { value: d.ma, selected: d.ma === o.giaTri }, d.ten)));
  sel.value = o.giaTri;
  sel.addEventListener("change", () => {
    if (o.nho) luuDiemDen(sel.value);
    o.onDoi(sel.value, sel);
  });
  return sel;
}

/** Bộ lọc «Điểm đến» (nhãn + ô, lựa chọn đầu «Mọi điểm đến»): `null` khi chỉ một điểm đến (`hienBoLocDiemDen`). */
export function boLocDiemDen(o: { id: string; ds: readonly DiemDenDto[]; giaTri: string; lop?: string; onDoi: (ma: string) => void }): HTMLElement | null {
  return hienBoLocDiemDen(o.ds) ? h("label", { class: o.lop ?? "o-diem-den" }, "Điểm đến", chonDiemDen({ ...o, tatCa: true, nho: true })) : null;
}

/** Tên điểm đến theo mã (nhãn của chuyến, chặng); không có ⇒ "". */
export const tenDiemDen = (ds: readonly DiemDenDto[], ma: string): string => ds.find((d) => d.ma === ma)?.ten ?? "";
