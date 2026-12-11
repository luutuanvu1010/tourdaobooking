// CHÍNH SÁCH GIÁ THEO NGÀY ĐI — luật thuần (ADR-0266 Đ2, chủ duyệt 2026-12-11). MỘT nơi chọn chính sách và ghép với giá mùa vụ cho máy chủ (`giaDaCongMuaVu`), form xem
// trước (`giaTheoNgay`, `apGiaTheoNgay`) và hai chỗ so «giá danh mục đã đổi». Không I/O, không import `src/modules/`. Ngày dân sự Việt Nam dạng YYYY-MM-DD (so chuỗi được).
// Sổ vàng: `chinh-sach-gia.so-vang.json` (chờ Kế toán xác nhận — Hiến chương 5.17), bài `chinh-sach-gia.test.ts`.
import { PAX_ORDER, type PaxCode, type Prices } from "./order-lines.ts";
import { apQuyTac, chonQuyTac, doanMuaVu, type QuyTacMuaVu } from "./gia-mua-vu.ts";

/** Một chính sách như đọc từ `ctl_price_policy` + các dòng `ctl_price_policy_line` (Đ1). `dong` theo mã dịch vụ; ô `null` = trống. */
export interface ChinhSachGia {
  id: string;
  tu: string;
  den: string;
  /** Lúc duyệt (ISO UTC); null = chờ duyệt. */
  duyetLuc: string | null;
  daKetThuc: boolean;
  dong: Readonly<Record<string, Prices>>;
}

const dangAp = (c: ChinhSachGia): boolean => c.duyetLuc !== null && !c.daKetThuc;
const coDong = (c: ChinhSachGia, ma: string): boolean => Object.prototype.hasOwnProperty.call(c.dong, ma);
const trongKhoang = (c: { tu: string; den: string }, ngay: string): boolean => c.tu <= ngay && ngay <= c.den;

/** Đ2 mục 1 — thứ tự thắng: `from_date` muộn hơn; cùng thì duyệt sau; vẫn hoà thì `id` lớn hơn. Trả số dương khi `a` thắng `b`. */
const soThang = (a: ChinhSachGia, b: ChinhSachGia): number =>
  a.tu !== b.tu ? (a.tu > b.tu ? 1 : -1) : a.duyetLuc !== b.duyetLuc ? ((a.duyetLuc ?? "") > (b.duyetLuc ?? "") ? 1 : -1) : a.id === b.id ? 0 : a.id > b.id ? 1 : -1;

/**
 * Đ2 mục 1 — chính sách cho dịch vụ `maDichVu` ở ngày đi `ngayDi`: trong các chính sách ĐÃ DUYỆT, CHƯA KẾT THÚC, có khoảng chứa ngày VÀ CÓ DÒNG cho dịch vụ, lấy chính sách thắng
 * theo `soThang`. Chọn theo DÒNG của dịch vụ (không theo nhóm hiện hành). Không ngày đi ⇒ null.
 */
export function chonChinhSach(v: { maDichVu: string; ngayDi: string | null; chinhSach: readonly ChinhSachGia[] }): ChinhSachGia | null {
  if (!v.ngayDi) return null;
  const ngay = v.ngayDi;
  let thang: ChinhSachGia | null = null;
  for (const c of v.chinhSach) if (dangAp(c) && trongKhoang(c, ngay) && coDong(c, v.maDichVu) && (thang === null || soThang(c, thang) > 0)) thang = c;
  return thang;
}

/** Bản chụp của MỘT ô giá trên dòng đơn (ADR-0229 Đ5 + ADR-0266 Đ1 mục 6). */
export interface ChupGia { basePrice: number | null; seasonalRuleId: string | null; seasonalIncrease: number | null; pricePolicyId: string | null }

/**
 * Đ2 mục 2–3 — giá của MỘT loại khách ở một ngày đi: (1) loại khách mà dịch vụ không bán (giá hiện tại `null`) ⇒ giữ `null`, chính sách không mở bán; (2) giá gốc = ô của chính
 * sách thắng, ô trống hoặc không chính sách ⇒ giá hiện tại; (3) giá mùa vụ cộng sau, công thức ADR-0229 (giá gốc 0 đ ⇒ không cộng). `pricePolicyId` = chính sách thắng của DỊCH VỤ
 * (cả khi ô của loại khách này trống — Đ2 mục 1 chọn theo dòng của dịch vụ), để cổng đổi ngày so cùng một mã.
 */
export function giaMotLoaiKhach(v: {
  giaHienTai: number | null;
  loai: PaxCode;
  maDichVu: string;
  maNhom: string | null;
  ngayDi: string | null;
  chinhSach: readonly ChinhSachGia[];
  quyTac: readonly QuyTacMuaVu[];
}): { gia: number | null } & ChupGia {
  const cs = chonChinhSach({ maDichVu: v.maDichVu, ngayDi: v.ngayDi, chinhSach: v.chinhSach });
  const pricePolicyId = cs?.id ?? null;
  if (v.giaHienTai === null) return { gia: null, basePrice: null, seasonalRuleId: null, seasonalIncrease: 0, pricePolicyId };
  const goc = cs?.dong[v.maDichVu]?.[v.loai] ?? v.giaHienTai;
  if (goc === 0) return { gia: 0, basePrice: 0, seasonalRuleId: null, seasonalIncrease: 0, pricePolicyId };
  const q = chonQuyTac({ maDichVu: v.maDichVu, maNhom: v.maNhom, ngayDi: v.ngayDi, quyTac: v.quyTac });
  if (!q) return { gia: goc, basePrice: goc, seasonalRuleId: null, seasonalIncrease: 0, pricePolicyId };
  const gia = apQuyTac(goc, q);
  return { gia, basePrice: goc, seasonalRuleId: q.id, seasonalIncrease: gia - goc, pricePolicyId };
}

/** Cả bộ bốn giá của một dịch vụ ở một ngày đi (dùng `giaMotLoaiKhach` cho từng loại khách). */
export function giaTheoNgayDi(v: { giaHienTai: Prices; maDichVu: string; maNhom: string | null; ngayDi: string | null; chinhSach: readonly ChinhSachGia[]; quyTac: readonly QuyTacMuaVu[] }): {
  prices: Prices;
  chup: Map<PaxCode, ChupGia>;
} {
  const prices: Prices = { ...v.giaHienTai };
  const chup = new Map<PaxCode, ChupGia>();
  for (const c of PAX_ORDER) {
    if (v.giaHienTai[c] === null) continue;
    const { gia, ...ch } = giaMotLoaiKhach({ ...v, giaHienTai: v.giaHienTai[c], loai: c });
    prices[c] = gia;
    chup.set(c, ch);
  }
  return { prices, chup };
}

/**
 * Đ2 mục 6 — đổi ngày đơn đã chụp: ngày mới phải cho ĐÚNG chính sách đã chụp (hoặc vẫn không chính sách nếu đã chụp trống). Dùng cùng `chonChinhSach` với lúc tính giá, nên
 * `chinhSach` phải gồm chính sách đang áp (mọi chính sách thắng được ở ngày mới); chính sách đã chụp mà nay đã kết thúc thì không thắng được nữa ⇒ không cùng chính sách.
 */
export function cungChinhSach(v: { chinhSachDaChup: string | null; maDichVu: string; ngayMoi: string | null; chinhSach: readonly ChinhSachGia[] }): boolean {
  const moi = chonChinhSach({ maDichVu: v.maDichVu, ngayDi: v.ngayMoi, chinhSach: v.chinhSach });
  return (moi?.id ?? null) === v.chinhSachDaChup;
}

const ngayKe = (ngay: string, buoc: number): string => {
  const d = new Date(`${ngay}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + buoc);
  return d.toISOString().slice(0, 10);
};

/** Một đoạn ngày đi liền nhau cho cùng một bộ giá (form chọn giá theo ngày đi mà không hỏi lại máy chủ). */
export interface DoanGia { tu: string; den: string; prices: Prices; chinhSachId: string | null; quyTac: QuyTacMuaVu | null }

/**
 * ADR-0266 Đ2 mục 4 + ADR-0229 Đ7 — chia trục ngày đi (từ `tuNgay`) thành các đoạn mà cả chính sách thắng lẫn quy tắc mùa vụ không đổi; mốc = hai đầu của mọi chính sách đang áp có
 * dòng cho dịch vụ và mọi đoạn mùa vụ. Giá của đoạn tính bằng CHÍNH `giaTheoNgayDi` ở ngày đầu đoạn ⇒ khớp từng ngày với máy chủ. Chỉ trả đoạn có giá khác giá hiện tại
 * (có chính sách hoặc có quy tắc); ngoài đoạn = giá hiện tại.
 */
export function doanGia(v: { giaHienTai: Prices; maDichVu: string; maNhom: string | null; chinhSach: readonly ChinhSachGia[]; quyTac: readonly QuyTacMuaVu[]; tuNgay: string }): DoanGia[] {
  const cs = v.chinhSach.filter((c) => dangAp(c) && coDong(c, v.maDichVu) && c.den >= v.tuNgay);
  const mv = doanMuaVu({ maDichVu: v.maDichVu, maNhom: v.maNhom, quyTac: v.quyTac, tuNgay: v.tuNgay });
  if (cs.length === 0 && mv.length === 0) return [];
  const moc = [...new Set([...cs, ...mv].flatMap((x) => [x.tu < v.tuNgay ? v.tuNgay : x.tu, ngayKe(x.den, 1)]))].sort();
  const out: DoanGia[] = [];
  for (let i = 0; i < moc.length - 1; i++) {
    const tu = moc[i]!, den = ngayKe(moc[i + 1]!, -1);
    const c = chonChinhSach({ maDichVu: v.maDichVu, ngayDi: tu, chinhSach: cs });
    const q = chonQuyTac({ maDichVu: v.maDichVu, maNhom: v.maNhom, ngayDi: tu, quyTac: v.quyTac });
    if (!c && !q) continue;
    const { prices } = giaTheoNgayDi({ ...v, ngayDi: tu });
    const truoc = out[out.length - 1];
    if (truoc && truoc.chinhSachId === (c?.id ?? null) && truoc.quyTac?.id === q?.id && ngayKe(truoc.den, 1) === tu) truoc.den = den;
    else out.push({ tu, den, prices, chinhSachId: c?.id ?? null, quyTac: q });
  }
  return out;
}
