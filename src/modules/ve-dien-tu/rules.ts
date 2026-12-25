// Luật thuần chọn vé (ADR-0153; kế hoạch Task 2). KHÔNG I/O. Ngày dân sự giờ Việt Nam `YYYY-MM-DD`, so chuỗi (cùng độ dài nên so chữ = so ngày).
import type { CongNoDoiTac } from "../../shared/cong-no-dai-ly.ts";
export type Nhom = "ADULT" | "CHILD" | "SENIOR";
export const NHOM_VE: readonly Nhom[] = ["ADULT", "CHILD", "SENIOR"];
/** Loại khách của LÔ: thêm `ALL` cho vé không phân biệt loại khách (ADR-0157). Suất phân bổ vẫn chỉ mang `Nhom`. */
export type NhomLo = Nhom | "ALL";
export interface VeTrong { id: string; valid_from: string; valid_to: string }

const nguyenDuong = (x: number): number => (Number.isFinite(x) && x > 0 ? Math.floor(x) : 0);

/** Số vé cần theo nhóm. Em bé miễn phí KHÔNG có vé (đặc tả §2, §4.5). */
export function canVe(pax: { adult: number; child: number; senior: number; infant: number }): Record<Nhom, number> {
  return { ADULT: nguyenDuong(pax.adult), CHILD: nguyenDuong(pax.child), SENIOR: nguyenDuong(pax.senior) };
}

/** Vé dùng được vào ngày đi: khoảng ngày của vé chứa ngày đi, hai đầu gồm (vé một ngày chỉ khớp đúng ngày). */
export const veDungDuoc = (v: { valid_from: string; valid_to: string }, ngayDi: string): boolean => v.valid_from <= ngayDi && ngayDi <= v.valid_to;

/** Chọn tối đa `can` vé dùng được, hết hạn sớm nhất trước, hoà thì theo id (kết quả xác định). Không đổi mảng đầu vào. */
export function chonVe(kho: readonly VeTrong[], can: number, ngayDi: string): VeTrong[] {
  const n = nguyenDuong(can);
  if (n === 0) return [];
  return kho
    .filter((v) => veDungDuoc(v, ngayDi))
    .sort((a, b) => (a.valid_to < b.valid_to ? -1 : a.valid_to > b.valid_to ? 1 : a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
    .slice(0, n);
}

/** Số vé còn thiếu theo nhóm (không âm). */
export function thieuVe(can: Record<Nhom, number>, daGiu: Record<Nhom, number>): Record<Nhom, number> {
  return { ADULT: Math.max(0, can.ADULT - daGiu.ADULT), CHILD: Math.max(0, can.CHILD - daGiu.CHILD), SENIOR: Math.max(0, can.SENIOR - daGiu.SENIOR) };
}

/** Số của một đơn cho cửa tiền của vé. `traSau` khác null = đơn Trả sau; `congNoDoiTac` khác null = đơn thuộc Đ1. */
export type TienCuaVe = { daThu: number; phaiThu: number; choNop?: number; choXacNhan?: number; traSau?: unknown; congNoDoiTac?: CongNoDoiTac | null } | null;

/**
 * Quyết định A Đ2 (đề xuất 2026-12-24, chủ duyệt 25/12/2026): cửa tiền của đơn này là «đối tác hết nợ với Tour Đảo» — đơn thuộc Đ1 (có `congNoDoiTac`), Thanh toán ngay
 * (kể cả «Trả lúc check-in»), Tổng công nợ > 0. MỘT vị từ cho `thuDu`, `choDoiTacNop`, cờ câu khoá và màn quét. Sai ⇒ cửa như trước: đơn Trả sau (Đ8), đơn ngoài Đ1 (không có
 * trường), và đơn thuộc Đ1 mà Tổng công nợ ≤ 0 (Đ2 câu cuối «giữ cửa hôm nay» — hoa hồng nuốt cả giá bán thì Phiếu sinh ra đã ≤ 0, không dùng làm cửa).
 */
export function cuaTheoCongNo(t: TienCuaVe): t is NonNullable<TienCuaVe> & { congNoDoiTac: CongNoDoiTac } {
  return t !== null && !t.traSau && t.congNoDoiTac != null && t.congNoDoiTac.tong > 0;
}

/**
 * «Thu đủ» để mở khoá xem / giao vé — MỘT hàm cho mọi nơi so; route không tự viết lại phép so.
 * Đơn có cửa theo công nợ (`cuaTheoCongNo`, quyết định A Đ2): CHỈ «Công nợ còn lại ≤ 0» của Phiếu — KHÔNG đọc cặp số bán lẻ `daThu` / `phaiThu` ở nhánh này.
 * ADR-0287 mục 3 (đơn theo luật sổ mới): cộng thêm tiền mặt nhân viên đã thu, chờ Kế toán xác nhận (`tienMatCho`) — khách ở bến lên tàu được ngay; Kế toán huỷ khoản báo sai thì khoá lại.
 * Đơn khác (ADR-0153 Đ3): đã thu ròng ≥ phải thu VÀ phải thu > 0. `null` (không đọc được tiền, hoặc khung thử không tiêm) hoặc phải thu 0 ⇒ KHÔNG mở.
 */
export function thuDu(t: TienCuaVe): boolean {
  if (cuaTheoCongNo(t)) return t.congNoDoiTac.conLai - (t.congNoDoiTac.tienMatCho ?? 0) <= 0;
  return t !== null && t.phaiThu > 0 && t.daThu >= t.phaiThu;
}

/**
 * Cờ chọn câu khoá «chờ đối tác nộp» — để nói đúng câu, không dùng để mở khoá.
 * Đơn có cửa theo công nợ (quyết định A Đ5, câu 2 phương án a): đang khoá thì lý do DUY NHẤT là đối tác chưa trả đủ cho Tour Đảo ⇒ luôn true khi khoá (câu «Đơn chưa thu đủ tiền…»
 * nói về số bán lẻ, không còn đúng cho các đơn này).
 * Đơn khác (ADR-0159 Đ2 mục 2, ADR-0170 Đ2): chưa mở vé CHỈ vì tiền còn ở tay đối tác hoặc đang chờ Kế toán xác nhận (khách đã trả đủ trên sổ). Khách còn thiếu tiền thật thì là ca «chưa thu đủ» thường.
 */
export function choDoiTacNop(t: TienCuaVe): boolean {
  if (cuaTheoCongNo(t)) return !thuDu(t);
  const cho = (t?.choNop ?? 0) + (t?.choXacNhan ?? 0);
  return t !== null && !thuDu(t) && cho > 0 && t.phaiThu > 0 && t.daThu + cho >= t.phaiThu;
}

/**
 * Quyết định A Đ9: cảnh báo vàng «chưa thu đủ» lúc quét vé của đơn này nghĩa là «đối tác còn nợ Tour Đảo» — đơn thuộc Đ1 (có `congNoDoiTac`) mà cửa tiền là số nợ:
 * đơn Thanh toán ngay có Tổng công nợ > 0 (`cuaTheoCongNo`), hoặc đơn Trả sau (vàng khi đã quá hạn còn nợ). Đơn thuộc Đ1 có Tổng công nợ ≤ 0 giữ cửa cũ theo sổ bán lẻ nên
 * giữ câu cũ; đơn ngoài Đ1 («Khách lẻ», đơn không có Phiếu) giữ câu cũ. Chỉ để CHỌN CÂU, không mở khoá.
 */
export function vangDoDoiTacNo(t: TienCuaVe): boolean {
  return cuaTheoCongNo(t) || (t !== null && t.congNoDoiTac != null && !!t.traSau);
}

// ---- ADR-0217 Đ3: huỷ vé lẻ và tình trạng vé. Thuần, không I/O. ----
export type TinhTrangVe = "TRONG_KHO" | "DA_GIU" | "DA_GUI" | "DA_DUNG" | "DA_HUY";
/** Nhãn người dùng thấy (ADR-0217 Phần B dùng lại). */
export const NHAN_TINH_TRANG_VE: Readonly<Record<TinhTrangVe, string>> = { TRONG_KHO: "Trong kho", DA_GIU: "Đã giữ cho đơn", DA_GUI: "Đã gửi khách", DA_DUNG: "Đã dùng", DA_HUY: "Đã huỷ" };
export interface DuLieuHuyVe {
  nguon: "HANG_NGOAI" | "TOUR_DAO";
  /** `vdt_ticket.status`. */
  trangThai: string;
  /** Vé đang có phân bổ mở (giữ cho một dòng dịch vụ của đơn). */
  coPhanBoMo: boolean;
  /** Phân bổ mở đã có dấu lộ (đã xem ảnh, đã giao, hoặc có đường dẫn khách). */
  daLo: boolean;
  /** Có lượt quét DA_TINH chưa bỏ. */
  daDung: boolean;
}
export function tinhTrangVe(v: DuLieuHuyVe): TinhTrangVe {
  if (v.trangThai === "VOID") return "DA_HUY";
  if (v.daDung) return "DA_DUNG";
  if (v.coPhanBoMo && v.daLo) return "DA_GUI";
  if (v.coPhanBoMo) return "DA_GIU";
  return "TRONG_KHO";
}
export type MaTuChoiHuyVe = "ve_da_huy" | "ve_da_dung" | "ve_hang_ngoai_da_mo";
export type QuyetHuyVe = { loai: "HUY"; traSuat: boolean; daLo: boolean } | { loai: "TU_CHOI"; ma: MaTuChoiHuyVe };
/** Bảng ADR-0217 Đ3 mục 2. `traSuat` = phải trả suất (phân bổ mở) rồi mới huỷ; `daLo` = khách có thể đang cầm vé ⇒ văn phòng phải gửi lại vé thay. */
export function quyetHuyVe(v: DuLieuHuyVe): QuyetHuyVe {
  if (v.trangThai === "VOID") return { loai: "TU_CHOI", ma: "ve_da_huy" };
  if (v.daDung) return { loai: "TU_CHOI", ma: "ve_da_dung" };
  const daLo = v.coPhanBoMo && v.daLo;
  if (daLo && v.nguon === "HANG_NGOAI") return { loai: "TU_CHOI", ma: "ve_hang_ngoai_da_mo" };
  return { loai: "HUY", traSuat: v.coPhanBoMo, daLo };
}
