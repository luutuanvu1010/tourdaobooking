// Nhóm tiền của KHÁCH ở thẻ «Thanh toán» của trang đơn theo luật sổ mới (ADR-0284 Đ6, Đ7, Đ8 mục 2; ADR-0287; lát L4b). Số do máy chủ ghép (`GET /api/orders/:id/tien-khach`); tệp này chỉ
// VẼ, không tính tiền. Đơn luật cũ và nháp không gọi tới đây. Chữ: `src/shared/can-thu-khach.ts`, `tien-khach.ts`, `so-luong-a-chu.ts`.
import type * as Api from "../src/shared/contracts";
import { CAU_DOI_TAC_TU_THU_XEP, NHAN_CHO_KE_TOAN, cauVuotTong, dongCanThu, type CanThuKhachDto } from "../src/shared/can-thu-khach";
import { NHAN_CON_PHAI_TRA } from "../src/shared/dat-coc-truoc";
import { nhanDaTraTourDao } from "../src/shared/order-confirmation";
import { CHU_SO_MOI } from "../src/shared/so-luong-a-chu";
import { NHAN_KHACH_DA_TRA_DOI_TAC, NHAN_NHO_THU_HO } from "../src/shared/tien-khach";
import { api } from "./api";
import { h } from "./dom";
import { vnd } from "./format";
import { icon } from "./icons";
import { cap } from "./khung";

/** `undefined` = chưa tải được (nói rõ, không đoán, không quay về các dòng của luật cũ); null = đơn không theo luật sổ mới. */
export type TienKhachDon = Api.TienKhachResponse["tienKhach"] | undefined;
export const layTienKhach = (orderId: string): Promise<TienKhachDon> =>
  api<Api.TienKhachResponse>(`/api/orders/${encodeURIComponent(orderId)}/tien-khach`).then((r) => r.tienKhach, () => undefined);

const so = (nhan: string, n: number, manh = false, khoi?: string): HTMLElement => cap(nhan, vnd(n), { kieu: "so", manh, ...(khoi ? { thuoc: { "data-khoi": khoi } } : {}) });

/** Một dòng tiền của hướng dẫn viên; số cần thu là dòng nhấn mạnh duy nhất. Dùng ở trang đơn và «Việc của tôi». */
export const veCanThu = (c: CanThuKhachDto): HTMLElement[] =>
  dongCanThu(c, vnd).map((d) => h("p", { "data-khoi": "can-thu", "data-loai": d.loai }, d.loai === "can_thu" ? h("strong", null, d.chu) : d.chu));

/** Các dòng của thẻ cho người xem được tiền của đơn. `nutSua` = nút «Sửa tiền khách đã trả» (null khi không được sửa). */
export function nhomTienKhach(n: NonNullable<NonNullable<Api.TienKhachResponse["tienKhach"]>["nhomKhach"]>, i: { giamGia: number; tamTinh: number; daChot: boolean; nutSua: HTMLElement | null }): HTMLElement {
  const vuot = cauVuotTong({ vuot: n.vuot, hoan: n.hoanDu, daChot: i.daChot }, vnd);
  return h("div", { class: "muc-con", role: "group", "aria-labelledby": "tien-khach-ten", "data-khoi": "tien-khach" },
    h("h3", { id: "tien-khach-ten" }, CHU_SO_MOI.tenNhomTienKhach),
    ...(i.giamGia > 0 ? [so("Tạm tính", i.tamTinh), so("Giảm giá", i.giamGia)] : []),
    so("Tổng cộng", n.tongCong),
    so(NHAN_KHACH_DA_TRA_DOI_TAC, n.khachDaTraDoiTac),
    n.daHuy && n.khachDaTraDoiTac > 0 ? h("p", { class: "muted", "data-khoi": "doi-tac-tu-thu-xep" }, CAU_DOI_TAC_TU_THU_XEP) : null,
    n.khachDaTraTourDao !== 0 ? so(nhanDaTraTourDao(n.coQuay), n.khachDaTraTourDao) : null,
    n.choKeToan > 0 ? h("p", { class: "muted", "data-khoi": "cho-ke-toan-xac-nhan" }, `${NHAN_CHO_KE_TOAN}: ${vnd(n.choKeToan)}`) : null,
    n.daHuy ? null : so(NHAN_CON_PHAI_TRA, n.conPhaiTra, false, "khach-con-phai-tra"),
    n.nhoThuHo > 0 && !n.daHuy ? h("p", { class: "muted", "data-khoi": "nho-thu-ho" }, `${NHAN_NHO_THU_HO}: ${vnd(n.nhoThuHo)}`) : null,
    vuot ? h("p", { class: "dd-canh-xn is-do", "data-canh-bao": "vuot-tong" }, icon("alert", 16), vuot) : null,
    i.nutSua,
  );
}
