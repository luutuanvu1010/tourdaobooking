// Chỉ dẫn khi lệnh Xoá bị vướng (đặc tả 2026-12-08-nut-xoa-va-chi-dan-khi-vuong, phần 2): đổi lỗi máy chủ thành các dòng «câu + cảnh báo + nút Mở <tên màn>» theo
// bảng thuần src/shared/chi-dan-vuong-xoa.ts, và dựng khối đó cho hộp `hopCoLyDo`. Nút là đường dẫn thường (không ghi gì). KHÔNG import từ web/orders.ts (trần gói).
import { CAU_TIEP_VUONG_DON, chiDanTuVuong, dongChiDan, laMaCoChiDan, type DongChiDan } from "../src/shared/chi-dan-vuong-xoa";
import type { PermissionHolder } from "../src/shared/permissions";
import type { VuongXoa } from "../src/shared/thung-rac-ho-so";
import { ApiError } from "./api";
import { h } from "./dom";
import { icon } from "./icons";
import { dsDong, thanhNut } from "./khung";

/** Câu đầu khối chỉ dẫn (CHO-CHON, bảng tham chiếu). */
export const CAU_DAU_CHI_DAN = "Chưa xoá được. Làm xong các việc dưới đây rồi bấm «Xoá» lại.";
/** Câu đầu khi KHÔNG điều nào có màn tự xử lý (vd đơn có tiền: chỉ Quản trị hệ thống xoá được) — người kiểm độc lập 3.80, Nhỏ 1. CHO-CHON. */
export const CAU_DAU_KHONG_TU_GO = "Chưa xoá được.";
const cauDau = (dong: readonly DongChiDan[]): string => (dong.some((d) => d.mo !== null) ? CAU_DAU_CHI_DAN : CAU_DAU_KHONG_TU_GO);

export interface LoiCoChiDan { cau: string; dong: DongChiDan[] }
export type KetQuaGui = string | LoiCoChiDan | null;

/**
 * Lỗi của lệnh Xoá ⇒ câu thường, hoặc khối chỉ dẫn. 409 `con_vuong` (hồ sơ, tài khoản, cấu hình) ⇒ mỗi điều một dòng; mã lẻ của lệnh Xoá đơn có trong bảng ⇒ một dòng
 * (câu máy chủ + câu làm gì tiếp). `thamSoDon` nối vào đích của lý do đơn (vd `?ngay=` cho Điều phối xe). Lỗi khác / không kết nối ⇒ câu thường như cũ.
 */
export function loiXoaCoChiDan(err: unknown, nguoi: PermissionHolder, thamSoDon = ""): string | LoiCoChiDan {
  if (!(err instanceof ApiError)) return "Không kết nối được máy chủ.";
  const duong = location.pathname;
  const vuong = (err.details as { vuong?: unknown } | undefined)?.vuong;
  if (err.code === "con_vuong" && Array.isArray(vuong) && vuong.length > 0) {
    const ds = vuong as VuongXoa[];
    const dong = ds.map((v) => (laMaCoChiDan(v.ma) ? chiDanTuVuong([v], nguoi, duong)[0]! : { cau: v.cau, canhBao: null, mo: null }));
    return { cau: cauDau(dong), dong };
  }
  if (laMaCoChiDan(err.code)) {
    const tiep = (CAU_TIEP_VUONG_DON as Record<string, string | undefined>)[err.code];
    const dong = [dongChiDan(err.code, tiep ? `${err.message} ${tiep}` : err.message, nguoi, duong, thamSoDon)];
    return { cau: cauDau(dong), dong };
  }
  return err.message;
}

/**
 * Khối chỉ dẫn: dựng bằng lớp của khung (danh sách dòng, phần chữ, thanh nút — web/khung.ts), không thêm luật bố cục riêng (trần ADR-0222 Đ7a). Mỗi điều một dòng; cùng một
 * loại cảnh báo chỉ nói một lần (ở dòng đầu mang nó).
 */
export function dungChiDan(dong: readonly DongChiDan[]): HTMLElement {
  const daNoi = new Set<string>();
  return dsDong(
    { class: "chi-dan-xoa", role: "list" },
    ...dong.map((d) => {
      const canhBao = d.canhBao !== null && !daNoi.has(d.canhBao) ? (daNoi.add(d.canhBao), d.canhBao) : null;
      return h(
        "div",
        { class: "dong", role: "listitem", "data-nut-xuong": "" },
        h("div", { class: "dong-chu" }, h("div", null, d.cau), canhBao ? h("div", { class: "chi-dan-canh-bao" }, icon("alertCircle", 16), " ", canhBao) : null),
        d.mo ? thanhNut(null, h("a", { class: "nut", "data-co": "lon", href: d.mo.href }, d.mo.nhan)) : null,
      );
    }),
  );
}
