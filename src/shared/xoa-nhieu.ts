// Luật thuần «Xoá nhiều đơn» (đặc tả 2026-12-05-xoa-nhieu-don; đợt 2 2026-12-06-xoa-nhieu-don-dot-2): không có đường xoá thứ hai — gọi LẦN LƯỢT lệnh xoá lẻ cho từng đơn, máy chủ quyết từng đơn;
// đơn còn vé / còn khách thì gọi lệnh Huỷ đơn có sẵn trước rồi xoá lại.
// Đơn bị từ chối thì bỏ qua kèm câu máy chủ. Không rõ máy chủ đã ghi chưa (mất mạng, 5xx, còn đang xử lý) thì DỪNG, không đoán.
import { MA_DA_XOA } from "./thung-rac.ts";
import { GHI_CHU_HUY_TOI_DA } from "./ly-do-huy.ts";
import { hasLongDigitRun } from "./text-guards.ts";

export const TOI_DA_XOA_NHIEU = 50;

export interface DonXoa { id: string; maDon: string }
export interface KetQuaXoaNhieu {
  daXoa: string[];
  /** Đợt 2: mã các đơn (cũng nằm trong `daXoa`) máy đã huỷ trước khi xoá. */
  huyTruoc: string[];
  /** Đợt 2: máy đã huỷ đơn nhưng xoá lại vẫn bị chặn (vd khách còn trên chuyến đang chạy). */
  daHuyChuaXoa: { maDon: string; lyDo: string }[];
  /** Đặc tả 2026-12-08: đơn máy đã bỏ lượt quét «đã dùng» (kèm số lượt) — LUÔN liệt kê, kể cả đơn sau đó vẫn chưa xoá được (bỏ lượt không hoàn tác khi khôi phục đơn). */
  boLuot: { maDon: string; soLuot: number }[];
  boQua: { maDon: string; lyDo: string }[];
  /** Mã đơn đã gửi lệnh mà không biết kết quả. */
  chuaRo: string | null;
  /** Mã các đơn chưa xoá vì đã dừng. */
  chuaThu: string[];
  /** Câu máy chủ khi dừng vì lý do áp cho mọi đơn (mất quyền, lý do sai). */
  viSaoDung: string | null;
}

/** Từ chối áp cho MỌI đơn của lượt: đi tiếp chỉ lặp lại cùng câu. Hết phiên đăng nhập (M3): dừng và giữ bảng kết quả, không để trang tự chuyển đi. */
const DUNG_CA_LUOT = new Set(["khong_co_quyen_xoa", "khong_co_quyen_xoa_nhieu", "ly_do", "forbidden", "unauthenticated"]);
/** Câu hướng đi tiếp nối sau câu máy chủ. `don_con_khach_tren_chuyen` (S10, chấm giao diện 06/12): chữ AI tự đặt, chờ chủ duyệt ảnh. */
const LOI_DI: Partial<Record<string, string>> = { don_con_ve_mo: " Huỷ đơn trước rồi mới xoá.", don_con_khach_tren_chuyen: " Chờ chuyến chạy xong rồi xoá lại." };
/** Đợt 2: xoá bị chặn vì còn vé / còn khách ⇒ máy thử huỷ đơn trước (lệnh Huỷ đơn có sẵn), rồi xoá lại MỘT lần. */
const HUY_TRUOC_KHI = new Set(["don_con_ve_mo", "don_con_khach_tren_chuyen"]);
/** Mã từ chối của lệnh Huỷ đơn khi đơn có vé đã dùng (`chanVeDaDungTrongLo`, src/shared/chan-doi-tac-huy.ts). */
const MA_VE_DA_DUNG = "don_co_ve_da_dung";
/** Lý do máy ghi khi tự bỏ lượt quét (5–300 ký tự, không chữ số — luật của `POST /api/ve/quet/:id/bo`). Người bỏ là người bấm (cột `voided_by`). */
export const LY_DO_BO_LUOT_KHI_XOA = "Xoá nhiều đơn: máy bỏ lượt quét để huỷ đơn trước khi xoá";
/** Đặc tả 2026-12-08 §8 (chủ «Xóa lẻ tự bỏ lượt»): lý do riêng của nút «Xoá» ở trang đơn — nhật ký phân biệt được với xoá nhiều. */
export const LY_DO_BO_LUOT_KHI_XOA_LE = "Xoá đơn: máy bỏ lượt quét để huỷ đơn trước khi xoá";
/** §8: hai câu báo trước trong hộp «Xoá đơn …?» (chỉ người có ô xoá nhiều — người khác không có chuỗi tự huỷ), mỗi câu một đoạn. Chấm giao diện 3.78 (S7, S9 Nặng): câu
 *  hậu quả với khách tách riêng và nói rõ khôi phục đơn KHÔNG làm vé dùng lại được (vé đã gửi khách bị huỷ hẳn — ADR-0168 Đ3). Chữ AI đặt, chờ chủ duyệt ảnh. */
export const CAU_HUY_TRUOC_KHI_XOA_LE = [
  "Đơn còn vé hoặc còn khách trên chuyến, chưa có khoản thu nào: máy tự huỷ đơn rồi mới xoá. Vé khách đã dùng thì máy bỏ lượt quét trước.",
  "Vé đã gửi khách sẽ không dùng được nữa, kể cả khi khôi phục đơn.",
] as const;

type Loi = { status?: unknown; code?: string; message?: string };
/** Máy chủ đã trả lời rõ (từ chối TRƯỚC khi ghi). 503 `unavailable` là câu máy chủ trả trước khi ghi (chưa kiểm được) ⇒ rõ. Mất mạng, 5xx khác, «đang xử lý» ⇒ không rõ. */
const ro = ({ status, code }: Loi): boolean => typeof status === "number" && code !== "dang_xu_ly" && (status < 500 || code === "unavailable");
/** Câu một đơn bị chặn. Lượt có lệnh huỷ (`coHuy`): không nối «Huỷ đơn trước rồi mới xoá» — câu `don_con_ve_mo` khi đó chỉ còn hiện với đơn ĐÃ huỷ, lời khuyên đó sai. */
const cau = (l: Loi, coHuy = false): string => `${l.message ?? ""}${coHuy && l.code === "don_con_ve_mo" ? "" : LOI_DI[l.code ?? ""] ?? ""}`;

/**
 * Chạy một lượt. `huy` (đợt 2, tuỳ chọn): gọi lệnh «Huỷ đơn» kiểu nhiều đơn cho một đơn. Thứ tự mỗi đơn: thử xoá ⇒ bị chặn vì còn vé / còn khách ⇒ huỷ ⇒ xoá lại một lần.
 * Huỷ bị từ chối vì đơn không đổi được trạng thái (đã huỷ sẵn) ⇒ bỏ qua bằng câu của lệnh XOÁ; từ chối khác ⇒ bỏ qua bằng câu của lệnh huỷ. Không rõ / dừng cả lượt như lệnh xoá.
 */
export async function chayXoaNhieu(
  dons: readonly DonXoa[], gui: (id: string) => Promise<unknown>, tien?: (thu: number, tong: number) => void, huy?: (id: string) => Promise<unknown>,
  /** Đặc tả 2026-12-08: bỏ mọi lượt «đã dùng» chưa bỏ của một đơn, trả số lượt đã bỏ. */
  boLuot?: (id: string) => Promise<number>,
): Promise<KetQuaXoaNhieu> {
  const kq: KetQuaXoaNhieu = { daXoa: [], huyTruoc: [], daHuyChuaXoa: [], boLuot: [], boQua: [], chuaRo: null, chuaThu: [], viSaoDung: null };
  /** Lỗi của một lệnh: «dung» ⇒ đã ghi vào kq và phải dừng lượt; null ⇒ lỗi rõ, nơi gọi tự xếp. */
  const xet = (l: Loi, i: number, dangGui: boolean): "dung" | null => {
    if (!ro(l)) {
      kq.chuaRo = dons[i]!.maDon;
      kq.chuaThu = dons.slice(i + 1).map((x) => x.maDon);
      return "dung";
    }
    if (DUNG_CA_LUOT.has(l.code ?? "")) {
      kq.viSaoDung = l.message ?? null;
      kq.chuaThu = dons.slice(dangGui ? i : i + 1).map((x) => x.maDon);
      return "dung";
    }
    return null;
  };
  for (const [i, d] of dons.entries()) {
    tien?.(i + 1, dons.length);
    let l1: Loi;
    try {
      await gui(d.id);
      kq.daXoa.push(d.maDon);
      continue;
    } catch (e) {
      l1 = (e ?? {}) as Loi;
    }
    if (xet(l1, i, true)) break;
    // M2: lượt trước (kết quả «chưa rõ») đã xoá đơn này ⇒ đơn đã nằm ở Dữ liệu đã xoá, đúng điều người bấm muốn.
    if (l1.code === MA_DA_XOA) {
      kq.daXoa.push(d.maDon);
      continue;
    }
    if (!huy || !HUY_TRUOC_KHI.has(l1.code ?? "")) {
      kq.boQua.push({ maDon: d.maDon, lyDo: cau(l1) });
      continue;
    }
    let l2: Loi | null = null;
    try {
      await huy(d.id);
    } catch (e) {
      l2 = (e ?? {}) as Loi;
    }
    // Đặc tả 2026-12-08 (chủ «Cho tự bỏ lượt quét»): huỷ bị từ chối ĐÚNG vì vé đã dùng ⇒ bỏ mọi lượt «đã dùng» của đơn rồi huỷ lại MỘT lần. Lỗi khác không bỏ lượt nào.
    if (l2 && boLuot && l2.code === MA_VE_DA_DUNG) {
      let n: number;
      try {
        n = await boLuot(d.id);
      } catch (e) {
        const l4 = (e ?? {}) as Loi;
        if (xet(l4, i, false)) break;
        kq.boQua.push({ maDon: d.maDon, lyDo: cau(l4, true) });
        continue;
      }
      kq.boLuot.push({ maDon: d.maDon, soLuot: n });
      l2 = null;
      try {
        await huy(d.id);
      } catch (e) {
        l2 = (e ?? {}) as Loi;
      }
    }
    if (l2) {
      if (xet(l2, i, true)) break;
      kq.boQua.push({ maDon: d.maDon, lyDo: cau(l2.code === "invalid_transition" ? l1 : l2, true) });
      continue;
    }
    try {
      await gui(d.id);
      kq.daXoa.push(d.maDon);
      kq.huyTruoc.push(d.maDon);
    } catch (e) {
      const l3 = (e ?? {}) as Loi;
      // Đơn đã huỷ thật: dừng ở đây thì đơn này «chưa rõ đã xoá chưa», phần sau «chưa thử» — cùng khuôn lệnh xoá. Mất quyền giữa chừng: đơn này đã huỷ nên KHÔNG vào «chưa thử».
      if (xet(l3, i, false)) {
        if (kq.chuaRo === null) kq.daHuyChuaXoa.push({ maDon: d.maDon, lyDo: l3.message ?? "" });
        break;
      }
      if (l3.code === MA_DA_XOA) {
        kq.daXoa.push(d.maDon);
        kq.huyTruoc.push(d.maDon);
      } else kq.daHuyChuaXoa.push({ maDon: d.maDon, lyDo: cau(l3, true) });
    }
  }
  return kq;
}

/** Đợt 2: câu nối sau câu hỏi chung của hộp «Xoá <số> đơn?». */
export const CAU_HUY_TRUOC_KHI_XOA = "Riêng đơn còn vé hoặc còn khách trên chuyến (chưa có tiền): máy huỷ đơn trước rồi mới xoá, vé đã gửi khách sẽ không dùng được nữa. Vé khách đã dùng thì máy bỏ lượt quét trước (lượt vẫn lưu, ghi «đã bỏ»).";

/** «Chọn tất cả» / «Bỏ chọn tất cả» (đợt 2): đã chọn đủ (mọi đơn đang hiện, hoặc đủ trần 50) ⇒ bỏ hết; chưa ⇒ chọn các đơn ĐẦU danh sách tới trần (giữ đơn đã chọn, không vượt 50). */
export function chonTatCa(ids: readonly string[], daChon: ReadonlySet<string>): Set<string> {
  const tran = Math.min(ids.length, TOI_DA_XOA_NHIEU);
  if (daChon.size > 0 && daChon.size >= tran) return new Set();
  const moi = new Set(daChon);
  for (const id of ids) {
    if (moi.size >= TOI_DA_XOA_NHIEU) break;
    moi.add(id);
  }
  return moi;
}

/** Thân lệnh xoá của MỘT lượt (M2, báo cáo 2026-12-06): vé chống ghi trùng (ADR-0094) khoá theo thân lệnh, nên mã lượt riêng làm lượt mới không dùng lại vé của lượt trước —
 *  vé giữ lại sau «chưa rõ» sẽ khiến máy chủ phát lại «lần trước đã ghi» rồi trang tự tải lại, mất bảng kết quả. Trong một lượt, gửi lại vẫn cùng thân, cùng vé. Máy chủ bỏ qua `luot`. */
export const thanLenhXoaNhieu = (lyDo: string, luot: string) => ({ lyDo, nhieuDon: true, luot });

/** Đợt 2: thân lệnh «Huỷ đơn» kiểu nhiều đơn — lý do «Khác» kèm lý do người xoá gõ (trống ⇒ «Xoá nhiều đơn»); cùng mã lượt với lệnh xoá (vé chống ghi trùng theo lượt). */
// Lý do xoá đã qua bộ chặn của lệnh Xoá (`kiemLyDoTuyChon`: từ 9 chữ số), nhưng ghi chú huỷ chặn từ 8 chữ số (`hasLongDigitRun`, `docLyDoHuy`) và tối đa 300 ký tự ⇒ lý do không
// qua được bộ chặn của lệnh Huỷ thì dùng chữ mặc định, để lệnh huỷ không trả 400 cho mọi đơn của lượt (phiên điều phối báo 07/12).
export const thanLenhHuyNhieu = (lyDo: string, luot: string) => {
  const g = lyDo.trim();
  const ghiChu = g !== "" && g.length <= GHI_CHU_HUY_TOI_DA && !hasLongDigitRun(g) ? g : "Xoá nhiều đơn";
  return { status: "cancelled", lyDo: "OTHER", ghiChu, nhieuDon: true, luot };
};
/** §8 (08/12): nút «Xoá» ở trang đơn dùng lại thân này — cờ `nhieuDon` là chỗ DUY NHẤT máy chủ từ chối huỷ đơn có tiền để xoá — với chữ mặc định «Xoá đơn». Hàm riêng, không
 *  đụng `thanLenhHuyNhieu`, để gói trang Đơn hàng (đang ở trần dung lượng) không mang thêm byte. */
export const thanLenhHuyXoaLe = (lyDo: string, luot: string) => {
  const t = thanLenhHuyNhieu(lyDo, luot);
  return t.ghiChu === lyDo.trim() ? t : { ...t, ghiChu: "Xoá đơn" };
};

/** §8: kết quả chuỗi xoá của MỘT đơn (nút «Xoá» ở trang đơn) thành một câu cho hộp; null ⇒ đã xoá. */
export function cauKetQuaXoaLe(kq: KetQuaXoaNhieu): string | null {
  if (kq.daXoa.length > 0) return null;
  const bo = kq.boLuot.reduce((n, x) => n + x.soLuot, 0);
  const truoc = bo > 0 ? `Đã bỏ ${bo} lượt quét. ` : "";
  if (kq.viSaoDung) return `${truoc}${kq.viSaoDung}`;
  if (kq.chuaRo !== null) return `${truoc}Chưa rõ đơn đã xoá chưa. Tải lại trang để xem.`;
  if (kq.daHuyChuaXoa[0]) return `${truoc}Máy đã huỷ đơn nhưng chưa xoá được: ${kq.daHuyChuaXoa[0].lyDo}`;
  return `${truoc}${kq.boQua[0]?.lyDo ?? ""}`;
}

/** Xoá nhiều dịch vụ (đặc tả 2026-12-07-xoa-nhieu-dich-vu): cùng khuôn `thanLenhXoaNhieu`, cờ `nhieuDichVu` (máy chủ đòi ô `data.trash.bulk`). */
export const thanLenhXoaNhieuDichVu = (lyDo: string, luot: string) => ({ lyDo, nhieuDichVu: true, luot });

/** `loai`: «đơn» (mặc định) hay «dịch vụ» (xoá nhiều dịch vụ, không có lệnh huỷ nên hai vế «huỷ» luôn rỗng). */
export const cauTongKet = (kq: KetQuaXoaNhieu, loai = "đơn"): string =>
  `Đã xoá ${kq.daXoa.length} ${loai}${kq.huyTruoc.length > 0 ? ` (${kq.huyTruoc.length} đơn máy huỷ trước)` : ""}.` +
  `${kq.daHuyChuaXoa.length > 0 ? ` Đã huỷ, chưa xoá ${kq.daHuyChuaXoa.length} đơn.` : ""}` +
  `${kq.boLuot.length > 0 ? ` Đã bỏ ${kq.boLuot.reduce((n, x) => n + x.soLuot, 0)} lượt quét của ${kq.boLuot.length} đơn.` : ""} Bỏ qua ${kq.boQua.length} ${loai}.` +
  `${kq.chuaRo !== null || kq.chuaThu.length > 0 ? " Đã dừng giữa chừng." : ""}`;
