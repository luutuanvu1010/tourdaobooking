/**
 * Hai số của khách trên đơn theo luật sổ mới (ADR-0284 Đ3, Đ4; chủ duyệt 25/12/2026) — luật THUẦN, một nơi cho máy chủ và giao diện.
 *  - K «khách đã trả đối tác» (`orders.declared_deposit`): tổng khách đã trả phía đối tác, do phía đối tác tự ghi. Không vào sổ, không thành khoản thu.
 *  - X «nhờ thu hộ» (`orders.collect_on_behalf_amount`): số đối tác nhờ Tour Đảo thu của khách lúc check-in. Chỉ đơn «Trả lúc check-in»; đơn kênh thu Tắt (ADR-0178 Đ1) phải bằng 0.
 * Trần chỉ canh ở máy chủ (ADR-0284 Đ4 mục 5): phải thu hiện hành sau xác nhận là số tính, trigger không đọc đúng được. `billing` KHÔNG đọc hai số này (Đ6 mục 6).
 */
import { chiaPhanNguoiBan, nguoiBanCuaDong } from "./chia-phan-nguoi-ban.ts";
import type { BanChup } from "./hoa-hong-dong.ts";
import { TRAN_DAT_COC, type DocLoiKhai } from "./dat-coc-truoc.ts";
import { CHU_SO_MOI } from "./so-luong-a-chu.ts";

/** Chữ chủ chốt — ADR-0284 Đ11. */
export const NHAN_KHACH_DA_TRA_DOI_TAC = "Đối tác đã thu của khách";
export const NHAN_NHO_THU_HO = "Nhờ Tour Đảo thu hộ lúc check-in";
export const NUT_SUA_TIEN_KHACH = "Sửa tiền khách đã trả";

/** Đọc số «nhờ Tour Đảo thu hộ» (ADR-0284 Đ3 mục 3), cùng khuôn: vắng ⇒ `null` = giữ số đang lưu. */
export function docThuHo(raw: unknown): DocLoiKhai {
  if (raw === undefined || raw === null) return { ok: true, value: null };
  return typeof raw === "number" && Number.isInteger(raw) && raw >= 0 && raw <= TRAN_DAT_COC ? { ok: true, value: raw } : { ok: false, message: CHU_SO_MOI.thuHoSaiSo };
}

/** Hai số của một đơn: `k` = khách đã trả đối tác, `x` = nhờ thu hộ. */
export interface HaiSoCuaKhach { k: number; x: number }

/** Đổi đơn sang đối tác khác mà chưa xác nhận hai số (lời chủ 25/12/2026): mã 409 và phần kèm theo (`error.tienKhach`) để màn hỏi. `suaDuoc` false = chỉ giữ được. */
export const MA_HOI_TIEN_KHACH = "can_xac_nhan_tien_khach";
export interface HoiTienKhachDto { khachDaTraDoiTac: number; nhoThuHo: number; traLucCheckin: boolean; suaDuoc: boolean }

/** Phần Tour Đảo của số khách phải trả (cùng hàm chia phần với biên nhận): dịch vụ Tour Đảo bán, sau giảm giá, cộng phí đưa đón nếu khách trả phí. Đơn chỉ có quầy nhà cung cấp bán ⇒ 0. */
export const phanTourDao = (i: { dong: readonly { id: string; thanhTien: number }[]; chup: readonly BanChup[]; giamGiaHieuLuc: number; phiKhachTra: number }): number => {
  const chup = new Map(i.chup.map((c) => [c.serviceId, c]));
  return chiaPhanNguoiBan(i.dong, (d) => nguoiBanCuaDong(chup.get(d.id)), (d) => d.thanhTien, i.giamGiaHieuLuc, i.phiKhachTra).find((p) => p.nguoiBan === null)?.tong ?? 0;
};

/** Trần của K: phải thu hiện hành trừ T (số khách đã trả phía Tour Đảo, mọi khoản thu còn hiệu lực). */
export const tranKhachDaTra = (i: { phaiThu: number; daThu: number }): number => Math.max(0, i.phaiThu - i.daThu);
/** Trần của X: phần Tour Đảo trừ K; vế phải âm thì coi là 0. */
export const tranNhoThuHo = (i: { phanTourDao: number; k: number }): number => Math.max(0, i.phanTourDao - i.k);
/** Số điền sẵn cho ô X khi chọn «Trả lúc check-in»: cả phần Tour Đảo khách chưa trả (đúng bằng trần). Không phải check-in, hoặc kênh thu Tắt ⇒ 0. */
export const thuHoDienSan = (i: { phanTourDao: number; k: number; checkin: boolean; kenhTat: boolean }): number => (i.checkin && !i.kenhTat ? tranNhoThuHo(i) : 0);

export type MaTuChoiTienKhach = "khach_da_tra_vuot" | "thu_ho_ngoai_check_in" | "thu_ho_kenh_tat" | "thu_ho_vuot";
export type KetQuaTienKhach = { ok: true } | { ok: false; ma: MaTuChoiTienKhach; tran: number };

/** X hợp lệ không — dùng lúc lưu và lúc xác nhận (xét số SẼ lưu). X = 0 luôn hợp lệ. */
export function xetNhoThuHo(i: { x: number; k: number; phanTourDao: number; checkin: boolean; kenhTat: boolean }): KetQuaTienKhach {
  if (i.x <= 0) return { ok: true };
  if (i.kenhTat) return { ok: false, ma: "thu_ho_kenh_tat", tran: 0 };
  if (!i.checkin) return { ok: false, ma: "thu_ho_ngoai_check_in", tran: 0 };
  const tran = tranNhoThuHo(i);
  return i.x > tran ? { ok: false, ma: "thu_ho_vuot", tran } : { ok: true };
}

/**
 * Lệnh sửa ở đơn đã xác nhận (Đ4 mục 5): CHỈ kiểm ô được đổi trong lần đó và CHỈ cấm NÂNG vượt trần; hạ thì luôn được. Ô không đổi giữ nguyên dù đang vượt (vd sau khi bớt khách) —
 * không ai bị buộc hạ số khách đã trả thật. Đổi cả hai ô trong một lần thì trần của X tính theo K MỚI.
 */
export function xetSuaTienKhach(i: { cu: HaiSoCuaKhach; moi: HaiSoCuaKhach; phaiThu: number; daThu: number; phanTourDao: number; checkin: boolean; kenhTat: boolean }): KetQuaTienKhach {
  if (i.moi.k > i.cu.k) {
    const tran = tranKhachDaTra(i);
    if (i.moi.k > tran) return { ok: false, ma: "khach_da_tra_vuot", tran };
  }
  return i.moi.x > i.cu.x ? xetNhoThuHo({ x: i.moi.x, k: i.moi.k, phanTourDao: i.phanTourDao, checkin: i.checkin, kenhTat: i.kenhTat }) : { ok: true };
}

/** Form «Sửa tiền khách đã trả»: máy chủ từ chối thì ô nào sai, để câu báo đứng ngay dưới ô đó. `null` = không phải lỗi của ô nào (đơn vừa đổi, hết quyền, mất mạng): báo như mọi lệnh. */
export const oSaiTienKhach = (ma: string): "k" | "x" | null =>
  ma === "khach_da_tra_vuot" || ma === "o_dat_coc_dang_tat" ? "k" : ma === "thu_ho_vuot" || ma === "thu_ho_ngoai_check_in" || ma === "thu_ho_kenh_tat" ? "x" : null;

/** Chữ nhật ký trước → sau của lệnh sửa, chỉ nêu ô đã đổi; `null` = không ô nào đổi. */
export function moTaSuaTienKhach(cu: HaiSoCuaKhach, moi: HaiSoCuaKhach): string | null {
  const dong = (n: number): string => `${n.toLocaleString("vi-VN")} ₫`;
  const mot = (nhan: string, a: number, b: number): string[] => (a === b ? [] : [`${nhan}: ${dong(a)} → ${dong(b)}`]);
  return [...mot(NHAN_KHACH_DA_TRA_DOI_TAC, cu.k, moi.k), ...mot(NHAN_NHO_THU_HO, cu.x, moi.x)].join("; ") || null;
}
