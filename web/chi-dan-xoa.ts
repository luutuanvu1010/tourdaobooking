// Chỉ dẫn khi lệnh Xoá bị vướng (đặc tả 2026-12-08-nut-xoa-va-chi-dan-khi-vuong, phần 2): đổi lỗi máy chủ thành các dòng «câu + cảnh báo + nút Mở <tên màn>» theo
// bảng thuần src/shared/chi-dan-vuong-xoa.ts, và dựng khối đó cho hộp `hopCoLyDo`. Nút là đường dẫn thường (không ghi gì). KHÔNG import từ web/orders.ts (trần gói).
import { CAU_TIEP_VUONG_DON, chiDanTuVuong, dongChiDan, laMaCoChiDan, type DongChiDan } from "../src/shared/chi-dan-vuong-xoa";
import type { PermissionHolder } from "../src/shared/permissions";
import type { VuongXoa } from "../src/shared/thung-rac-ho-so";
import { ApiError } from "./api";
import { h } from "./dom";
import { icon } from "./icons";

/** Câu đầu khối chỉ dẫn (CHO-CHON, bảng tham chiếu). */
export const CAU_DAU_CHI_DAN = "Chưa xoá được. Làm xong các việc dưới đây rồi bấm «Xoá» lại.";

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
    return { cau: CAU_DAU_CHI_DAN, dong };
  }
  if (laMaCoChiDan(err.code)) {
    const tiep = (CAU_TIEP_VUONG_DON as Record<string, string | undefined>)[err.code];
    return { cau: CAU_DAU_CHI_DAN, dong: [dongChiDan(err.code, tiep ? `${err.message} ${tiep}` : err.message, nguoi, duong, thamSoDon)] };
  }
  return err.message;
}

/** Khối chỉ dẫn: mỗi dòng một mục; cùng một loại cảnh báo chỉ nói một lần (ở dòng đầu mang nó). */
export function dungChiDan(dong: readonly DongChiDan[]): HTMLElement {
  const daNoi = new Set<string>();
  return h(
    "ul",
    { class: "chi-dan-xoa" },
    ...dong.map((d) => {
      const canhBao = d.canhBao !== null && !daNoi.has(d.canhBao) ? (daNoi.add(d.canhBao), d.canhBao) : null;
      return h(
        "li",
        null,
        h("p", null, d.cau),
        canhBao ? h("p", { class: "chi-dan-canh-bao" }, icon("alertCircle", 16), h("span", null, canhBao)) : null,
        d.mo ? h("a", { class: "nut", "data-co": "lon", href: d.mo.href }, d.mo.nhan) : null,
      );
    }),
  );
}
