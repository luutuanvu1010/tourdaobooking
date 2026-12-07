// Luật THUẦN của form «Thêm / Sửa dịch vụ» (ADR-0242 Đ2): MỘT nguồn cho máy chủ (catalog, route `POST /api/catalog`, `PUT /api/catalog/:code`) và màn «Dịch vụ và Giá».
// Không I/O. Máy chủ luôn kiểm lại. Trần giá gốc phí đưa đón khớp CHECK của bảng `ctl_service_transfer_price` (0178).
import { TEN_TOI_DA, MO_TA_TOI_DA } from "./chi-tiet-dich-vu.ts";
import { MAX_AMOUNT_VND, PAX_LABEL, parseUnit, type PaxCode, type Prices } from "./order-lines.ts";

/** Độ dài tối đa một ô ghi chú (cùng trần ghi chú đọc từ Sheet trước đây). */
export const GHI_CHU_TOI_DA = 500;
/** Trần giá gốc phí đưa đón (ADR-0218 Đ1.3; CHECK của ctl_service_transfer_price): đi chung mỗi khách, xe riêng cả chuyến. */
export const TRAN_PHI_DON_MOI_KHACH = 500_000;
export const TRAN_PHI_DON_XE_RIENG = 5_000_000;

export type GhiChuDichVu = Record<Exclude<PaxCode, "adult">, string | null>;
export interface PhiDonGoc { moiKhach: number | null; xeRieng: number | null }
export interface DichVuNhap {
  ten: string;
  donVi: string;
  gia: Prices;
  ghiChu: GhiChuDichVu;
  phiDon: PhiDonGoc;
  moTa: string | null;
}
export type KetQuaKiemDichVu = { ok: true; giaTri: DichVuNhap } | { ok: false; cau: string };

const laSoTien = (v: unknown, tran: number): v is number => typeof v === "number" && Number.isSafeInteger(v) && v >= 0 && v <= tran;
const laDoiTuong = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const chuOuRong = (v: unknown): string | null | undefined => {
  if (v === null || v === undefined) return null;
  if (typeof v !== "string") return undefined;
  const s = v.trim();
  return s === "" ? null : s;
};

/**
 * Thân lệnh: `{ ten, donVi, gia: { adult, child, senior, infant }, ghiChu: { child, senior, infant }, phiDon: { moiKhach, xeRieng }, moTa }`.
 * Tên bắt buộc (1..TEN_TOI_DA sau khi cắt khoảng trắng); đơn vị phải là đơn vị Nền tảng tính được; giá người lớn bắt buộc; ba giá còn lại `null` = không bán cho loại khách đó;
 * ghi chú và mô tả rỗng ⇒ `null`; phí đưa đón `null` = chưa có giá.
 */
export function kiemDichVu(raw: unknown): KetQuaKiemDichVu {
  if (!laDoiTuong(raw)) return { ok: false, cau: "Dữ liệu không hợp lệ." };
  if (typeof raw.ten !== "string") return { ok: false, cau: "Hãy nhập tên dịch vụ." };
  const ten = raw.ten.trim();
  if (ten === "") return { ok: false, cau: "Hãy nhập tên dịch vụ." };
  if (ten.length > TEN_TOI_DA) return { ok: false, cau: `Tên dịch vụ không quá ${TEN_TOI_DA} ký tự.` };
  if (typeof raw.donVi !== "string" || parseUnit(raw.donVi).kind === "unknown") return { ok: false, cau: "Chọn đơn vị tính trong danh sách." };
  const donVi = raw.donVi.trim();

  if (!laDoiTuong(raw.gia)) return { ok: false, cau: "Thiếu giá dịch vụ." };
  const g = raw.gia;
  if (!laSoTien(g.adult, MAX_AMOUNT_VND)) return { ok: false, cau: "Giá người lớn phải là số nguyên đồng, không âm." };
  const gia: Prices = { adult: g.adult, child: null, senior: null, infant: null };
  for (const c of ["child", "senior", "infant"] as const) {
    const v = g[c];
    if (v === null || v === undefined) continue;
    if (!laSoTien(v, MAX_AMOUNT_VND)) return { ok: false, cau: `Giá ${PAX_LABEL[c].toLowerCase()} phải là số nguyên đồng, không âm, hoặc để trống.` };
    gia[c] = v;
  }

  const gc = raw.ghiChu === undefined || raw.ghiChu === null ? {} : raw.ghiChu;
  if (!laDoiTuong(gc)) return { ok: false, cau: "Ghi chú không hợp lệ." };
  const ghiChu: GhiChuDichVu = { child: null, senior: null, infant: null };
  for (const c of ["child", "senior", "infant"] as const) {
    const v = chuOuRong(gc[c]);
    if (v === undefined) return { ok: false, cau: `Ghi chú ${PAX_LABEL[c].toLowerCase()} phải là chữ.` };
    if (v !== null && v.length > GHI_CHU_TOI_DA) return { ok: false, cau: `Ghi chú ${PAX_LABEL[c].toLowerCase()} không quá ${GHI_CHU_TOI_DA} ký tự.` };
    ghiChu[c] = v;
  }

  const pd = raw.phiDon === undefined || raw.phiDon === null ? {} : raw.phiDon;
  if (!laDoiTuong(pd)) return { ok: false, cau: "Giá gốc phí đưa đón không hợp lệ." };
  const moiKhach = pd.moiKhach ?? null;
  const xeRieng = pd.xeRieng ?? null;
  if (moiKhach !== null && !laSoTien(moiKhach, TRAN_PHI_DON_MOI_KHACH)) {
    return { ok: false, cau: `Giá gốc đưa đón mỗi khách phải là số nguyên đồng từ 0 đến ${TRAN_PHI_DON_MOI_KHACH.toLocaleString("vi-VN")}, hoặc để trống.` };
  }
  if (xeRieng !== null && !laSoTien(xeRieng, TRAN_PHI_DON_XE_RIENG)) {
    return { ok: false, cau: `Giá gốc xe riêng phải là số nguyên đồng từ 0 đến ${TRAN_PHI_DON_XE_RIENG.toLocaleString("vi-VN")}, hoặc để trống.` };
  }

  const moTa = chuOuRong(raw.moTa);
  if (moTa === undefined) return { ok: false, cau: "Mô tả phải là chữ." };
  if (moTa !== null && moTa.length > MO_TA_TOI_DA) return { ok: false, cau: `Mô tả không quá ${MO_TA_TOI_DA.toLocaleString("vi-VN")} ký tự.` };

  return { ok: true, giaTri: { ten, donVi, gia, ghiChu, phiDon: { moiKhach: moiKhach as number | null, xeRieng: xeRieng as number | null }, moTa } };
}
