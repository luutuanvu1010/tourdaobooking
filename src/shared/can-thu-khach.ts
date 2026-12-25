/**
 * Ba con số của KHÁCH ở đơn theo luật sổ mới (ADR-0284 Đ5 mục 2, Đ6 mục 1, Đ7; ADR-0287; chủ duyệt 25/12/2026) — luật THUẦN, MỘT nơi cho biên nhận, trang đơn, «Việc của tôi» và (lát L5)
 * chốt chặn của bước «Đối tác đã trả đủ». Số vào do nơi gọi ghép: `orders` cấp K, X; `billing` cấp số đã thu và KHÔNG đọc K, X (Đ6 mục 4, 6).
 * K = khách đã trả phía đối tác; X = số nhờ Tour Đảo thu hộ; T = khách đã trả phía Tour Đảo, gồm tiền tại quầy và khoản đang chờ Kế toán; M = tiền mặt phía Tour Đảo đã thu ở phần Tour
 * Đảo, gồm khoản đang chờ (đã có người cầm thì không thu lần nữa), không gồm tiền tại quầy.
 */
import { CHU_TAM } from "./so-luong-a-chu-tam.ts";

/** «Phải thu» trên biên nhận và số khách còn phải trả ở trang đơn. `conLai` = «còn lại» của `billing` (đã trừ T). */
export const phaiThuKhach = (i: { conLai: number; k: number }): number => Math.max(0, i.conLai - i.k);
/** Số hướng dẫn viên cần thu. `phanConLai` = phần Tour Đảo khách còn phải trả, lấy từ hàm chia phần của biên nhận sau khi đã tính K. Không nơi nào trả X thô thay số này. */
export const soCanThu = (i: { phanConLai: number; x: number; m: number }): number => Math.min(Math.max(0, i.phanConLai), Math.max(0, i.x - i.m));
/** Số vượt khi K + T lớn hơn phải thu hiện hành (0 = không vượt). */
export const soVuotTong = (i: { phaiThu: number; k: number; t: number }): number => Math.max(0, i.k + i.t - i.phaiThu);

export type TrangThaiCanThu = "can_thu" | "cho_xac_nhan" | "da_thu_du" | "khong_nho" | "khong_can_thu";
/** Điều hướng dẫn viên được biết về tiền của khách: KHÔNG có X thô; `daThuHo` chỉ có khi đã thu hộ đủ (số nằm trong câu ADR cho). */
export interface CanThuKhachDto { trangThai: TrangThaiCanThu; /** Số cần thu bằng tiền mặt; cũng là số điền sẵn của hộp «Nhập khoản thu». */ canThu: number; /** Tiền mặt đã báo thu, chờ Kế toán xác nhận. */ choXacNhan: number; daThuHo: number | null }

/** `mCho` = phần của M đang chờ Kế toán. «Đã thu hộ đủ» chỉ khi không còn khoản nào chờ (ADR-0287 mục 2, lời chủ «chưa xác nhận thì không tính là đã thu»). */
export function canThuKhach(i: { phanConLai: number; x: number; m: number; mCho: number }): CanThuKhachDto {
  const canThu = soCanThu(i);
  const du = i.mCho === 0 && i.x > 0 && i.m >= i.x;
  const trangThai: TrangThaiCanThu = canThu > 0 ? "can_thu" : i.mCho > 0 ? "cho_xac_nhan" : du ? "da_thu_du" : i.x === 0 ? "khong_nho" : "khong_can_thu";
  return { trangThai, canThu, choXacNhan: i.mCho, daThuHo: du ? i.x : null };
}

/** Chữ chủ chốt: ADR-0284 Đ6 mục 2, Đ7, Đ8 mục 2; ADR-0287 mục 2. */
export const NHAN_CAN_THU_KHACH = "Cần thu của khách";
export const CAU_KHONG_NHO_THU_HO = "Đối tác không nhờ thu hộ ở đơn này";
export const NHAN_CHO_KE_TOAN = "Đã báo thu, chờ Kế toán xác nhận";
export const CAU_DOI_TAC_TU_THU_XEP = "Khoản này do đối tác và khách tự thu xếp.";
export const cauVuotTong = (vuot: number, vnd: (n: number) => string): string | null => (vuot > 0 ? `Hai số đã trả cộng lại vượt tổng ${vnd(vuot)}` : null);

/** Dòng tiền của hướng dẫn viên ở «Việc của tôi» và trang đơn: một dòng; thu mới được một phần thì thêm dòng khoản chờ (ADR-0287 ví dụ 3). */
export function dongCanThu(c: CanThuKhachDto, vnd: (n: number) => string): { loai: TrangThaiCanThu; chu: string }[] {
  const cho = c.choXacNhan > 0 ? [{ loai: "cho_xac_nhan" as const, chu: `${NHAN_CHO_KE_TOAN}: ${vnd(c.choXacNhan)}` }] : [];
  switch (c.trangThai) {
    case "can_thu": return [{ loai: "can_thu", chu: `${NHAN_CAN_THU_KHACH}: ${vnd(c.canThu)} tiền mặt` }, ...cho];
    case "cho_xac_nhan": return cho;
    case "da_thu_du": return [{ loai: "da_thu_du", chu: `Đã thu hộ đủ ${vnd(c.daThuHo ?? 0)}` }];
    case "khong_nho": return [{ loai: "khong_nho", chu: CAU_KHONG_NHO_THU_HO }];
    case "khong_can_thu": return [{ loai: "khong_can_thu", chu: CHU_TAM.khongCanThuNua }];
  }
}
