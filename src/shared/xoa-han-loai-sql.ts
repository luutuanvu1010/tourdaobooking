// KHUNG «XOÁ HẲN» TỪNG LOẠI (ADR-0291) phía máy chủ: hình dạng phần của MỘT module cho MỘT loại (tệp `xoa-han-loai-repo.ts` do scripts/xoa-han/sinh.mjs dựng) và cách ghép thành câu của lô.
// Mọi câu ghi chỉ chạm dòng của bản ghi đang có vé (`v_aud_purge_ticket`); chạy ngoài lô có vé thì không đổi gì, và trigger còn chặn.
import type { LoaiXoaHan } from "./xoa-han-loai.ts";

export interface PhanMotLoai {
  /** Số dòng thuộc riêng, theo bảng (?1 = mã). */
  dem?: string;
  /** Số dòng đổi giữa lúc đếm và lúc ghi ⇒ ném `xoa_han_so_dong_doi` (?1 = mã, ?2 = tổng đã đếm). */
  gac?: string;
  xoa?: readonly string[];
  /** Tệp ảnh của các dòng sắp mất: đưa vào hàng chờ gỡ khỏi kho. */
  tep?: readonly { kho: KhoTepXoaHan; sql: string }[];
  /** Còn dữ liệu đang dùng trỏ tới: mỗi cột một câu báo (khoá của `CAU_CON_DUNG`). */
  chan?: string;
  /** Cùng điều kiện với `chan`, chạy TRONG lô: có người vừa trỏ tới ⇒ ném `xoa_han_con_dung`. */
  gacChan?: string;
  /** Như `chan`, `gacChan` nhưng chỉ dùng khi phần hồ sơ người có tài khoản còn ĐÓNG (`XOA_HAN_NGUOI_CO_TAI_KHOAN`). */
  chanDong?: string;
  gacChanDong?: string;
  boTro?: readonly string[];
  /** Chỉ module chủ: đọc bản ghi còn ở «Dữ liệu đã xoá», ghi rỗng dòng gốc (?1 = giờ, ?2 = người bấm), câu gác «đã ghi rỗng», câu đếm tiền riêng. */
  doc?: string;
  rong?: readonly string[];
  gacXong?: string;
  tien?: string;
}
export type PhanLoaiXoaHan = Partial<Record<LoaiXoaHan, PhanMotLoai>>;
export type KhoTepXoaHan = "HO_SO" | "ANH_DICH_VU";
export const DAU_CON_DUNG = "xoa_han_con_dung";
export const DAU_CHUA_GHI_RONG = "xoa_han_chua_ghi_rong";
