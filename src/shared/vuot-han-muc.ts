// ADR-0285 Đ2 — sửa số khách làm nợ vượt hạn mức trả sau: đề xuất đối tác trả ngay phần vượt, hoặc trả hết số đơn đang còn phải thu. Luật THUẦN của màn «Sửa số khách dịch vụ»:
// máy chủ đã từ chối và gửi hai số (`vuotHanMuc`); ở đây chỉ chọn câu và số điền sẵn cho form «Ghi đối tác đã chuyển tiền». Không ghi gì, không mở cổng nào — lần sửa vẫn phải bấm lại
// sau khi Kế toán xác nhận khoản nộp. Chữ theo cột «Khuyến nghị» của ADR-0285, chủ dự án duyệt 25/12/2026.
import { dongTien } from "./tra-sau.ts";

/** Hai số máy chủ kèm lỗi 409 `vuot_han_muc` của lần sửa tăng: phần tăng của Phải thu, và phần vượt hạn mức còn dùng được. */
export interface VuotHanMuc { phanTang: number; vuot: number }
/** Phần của `PhieuNopDto` mà luật cần. */
type SoNop = { nopCho: number; tran: number; ghiDuoc: boolean; ghiThay: boolean };

export const cauDeXuatTraNgay = (v: VuotHanMuc): string => `Phải thu tăng ${dongTien(v.phanTang)}, vượt hạn mức ${dongTien(v.vuot)}. Đối tác trả ngay thì sửa được.`;
export const CAU_CHO_XAC_NHAN_ROI_SUA = "Đơn có khoản nộp đang chờ Kế toán xác nhận. Xác nhận xong rồi sửa số khách.";
export const NUT_TRA_PHAN_VUOT = "Trả phần vượt";
export const NUT_TRA_HET = "Trả hết";

/** Đọc `vuotHanMuc` từ thân lỗi; dạng lạ ⇒ `null` (màn giữ câu của máy chủ). */
export function docVuotHanMuc(details: unknown): VuotHanMuc | null {
  const v = (details as { vuotHanMuc?: Partial<VuotHanMuc> } | null | undefined)?.vuotHanMuc;
  const so = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n > 0;
  return v && so(v.phanTang) && so(v.vuot) ? { phanTang: v.phanTang, vuot: v.vuot } : null;
}

/**
 * Câu và các lựa chọn. `null` = không có gì để đề xuất (không được ghi thay, hoặc đơn không còn đủ số phải thu để nộp phần vượt — nợ nằm ở đơn khác): màn giữ câu từ chối của máy chủ.
 * «Trả hết» = trần khoản nộp của đơn (`tran`), tức số đơn đang còn phải thu TRƯỚC lần sửa (Đ2 mục 4); bằng đúng phần vượt thì chỉ còn một nút.
 */
export function deXuatTraNgay(v: VuotHanMuc, nop: SoNop | null | undefined): { cau: string; nut: readonly { chu: string; soTien: number }[] } | null {
  if (!nop) return null;
  if (nop.nopCho > 0) return { cau: CAU_CHO_XAC_NHAN_ROI_SUA, nut: [] };
  if (!(nop.ghiThay || nop.ghiDuoc) || nop.tran < v.vuot) return null;
  const phanVuot = { chu: `${NUT_TRA_PHAN_VUOT} ${dongTien(v.vuot)}`, soTien: v.vuot };
  return { cau: cauDeXuatTraNgay(v), nut: nop.tran > v.vuot ? [phanVuot, { chu: `${NUT_TRA_HET} ${dongTien(nop.tran)}`, soTien: nop.tran }] : [phanVuot] };
}
