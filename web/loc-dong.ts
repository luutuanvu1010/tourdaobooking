// Ô tìm lọc các DÒNG ĐÃ VẼ của một danh sách (rà bộ lọc 11/12/2026, bản 1b — đặc tả docs/superpowers/specs/2026-12-11-bo-loc-cac-man-danh-sach.md).
// Chỉ ẩn / hiện dòng trên dữ liệu màn đã tải (không gọi máy chủ, không mở thêm dữ liệu). So chữ bằng MỘT luật thuần `khopChuTim` (bỏ dấu, không phân biệt hoa thường).
// Chữ của dòng: thuộc tính `data-tim` nếu màn đặt (dòng có nút / ô nhập lẫn trong chữ), không thì chữ của phần `.dong-chu` (nút «Khôi phục»… nằm ngoài phần này nên không khớp nhầm).
import { h } from "./dom";
import { khopChuTim } from "../src/shared/loc-dich-vu-kho";

/** Ô tìm khuôn chung: `nhan` vừa là chữ gợi ý vừa là tên cho trình đọc màn hình. */
export const oTim = (nhan: string, id?: string): HTMLInputElement =>
  h("input", { id, type: "search", class: "o", maxLength: 100, autocomplete: "off", "aria-label": nhan, placeholder: nhan });

const chuCua = (el: HTMLElement): string => el.dataset.tim ?? el.querySelector(".dong-chu")?.textContent ?? el.textContent ?? "";

/** Ẩn dòng không khớp `tim` trong `goc` (dòng chọn bằng `chon`); trả số dòng còn hiện. Chữ tìm trống hiện lại mọi dòng. */
export function locDong(goc: ParentNode, chon: string, tim: string): number {
  let hien = 0;
  for (const el of goc.querySelectorAll<HTMLElement>(chon)) {
    const khop = khopChuTim([chuCua(el)], tim);
    el.hidden = !khop;
    if (khop) hien++;
  }
  return hien;
}
