// «XOÁ HẲN» TỪNG LOẠI (ADR-0291): luật thuần dùng chung máy chủ ↔ giao diện — loại, thân lệnh, câu báo. Không I/O. Đơn hàng có đường riêng (xoa-han.ts, ADR-0288). Import kèm đuôi .ts.
import { kiemLyDoXoa } from "./thung-rac.ts";
import { CAU_XOA_HAN, TOI_DA_XOA_HAN } from "./xoa-han.ts";

/**
 * Xoá hẳn hồ sơ của người ĐÃ CÓ TÀI KHOẢN (từng thao tác trên Nền tảng). MỞ theo lời chủ dự án 26/12/2026 «duyệt và bỏ mốc chờ, cần lên ngay» (duyệt câu chữ sửa Hiến chương 4.5, 5.5:
 * docs/superpowers/specs/2026-12-26-de-xuat-sua-luat-xoa-han-nguoi.md). Không phát hành bản có `true` trước khi luật gốc v5.0.0 có hiệu lực (ADR-0291, dòng Trạng thái). `false` = từ chối như cũ.
 */
export const XOA_HAN_NGUOI_CO_TAI_KHOAN: boolean = true;
export const CAU_MAT_CA_HO_SO = "Mất cả tài khoản đăng nhập lẫn hồ sơ Danh bạ của người này.";
export const CAU_NHAT_KY_MAT_TEN = "Nhật ký cũ của người này sẽ hiện «Người dùng đã xoá».";

export const LOAI_XOA_HAN = [
  "dich_vu", "nhom_dich_vu", "dac_diem", "muc", "cap", "loai_doi_tac", "ho_so", "giay_to_nguoi", "giay_to_to_chuc", "phieu_dang_ky", "xe", "giay_to_xe", "dia_diem", "khu_vuc", "diem_den", "chuyen_xe",
] as const;
export type LoaiXoaHan = (typeof LOAI_XOA_HAN)[number];
/** Tên loại trong câu (chữ thường): khớp tên khối của trang «Dữ liệu đã xoá». */
export const TEN_LOAI_XOA_HAN: Readonly<Record<LoaiXoaHan, string>> = {
  dich_vu: "dịch vụ", nhom_dich_vu: "nhóm dịch vụ", dac_diem: "đặc điểm dịch vụ", muc: "mức hoa hồng", cap: "cấp độ đại lý", loai_doi_tac: "vai người dùng", ho_so: "hồ sơ",
  giay_to_nguoi: "giấy tờ", giay_to_to_chuc: "giấy tờ", phieu_dang_ky: "phiếu đăng ký", xe: "xe", giay_to_xe: "giấy tờ xe", dia_diem: "địa điểm", khu_vuc: "khu vực", diem_den: "điểm đến", chuyen_xe: "chuyến xe",
};
/** Loại đối tượng của dòng nhật ký: cùng giá trị mà lệnh «Xoá» của loại đó đã ghi. */
export const NHOM_NHAT_KY_XOA_HAN = {
  dich_vu: "catalog", nhom_dich_vu: "catalog", dac_diem: "catalog", muc: "ledger", cap: "ledger", loai_doi_tac: "ledger", ho_so: "party", giay_to_nguoi: "party", giay_to_to_chuc: "party", phieu_dang_ky: "party",
  xe: "vehicle", giay_to_xe: "vehicle", dia_diem: "location", khu_vuc: "location", diem_den: "location", chuyen_xe: "trip",
} as const satisfies Readonly<Record<LoaiXoaHan, string>>;
export const laLoaiXoaHan = (x: unknown): x is LoaiXoaHan => (LOAI_XOA_HAN as readonly unknown[]).includes(x);

/** Còn dữ liệu đang dùng trỏ tới (ADR-0291 Đ3): khoá = tên cột của câu đếm. */
export const CAU_CON_DUNG: Readonly<Record<string, (n: number) => string>> = {
  don: (n) => `còn ${n} đơn đang dùng`,
  lo_ve: (n) => `còn ${n} lô vé`,
  chuong_trinh_phi: (n) => `còn ${n} chương trình phí đưa đón áp cho mục này`,
  phi_dua_don: (n) => `còn ${n} mức phí đưa đón đang hiệu lực`,
  dich_vu_thuoc_nhom: (n) => `còn ${n} dịch vụ đang hoặc từng thuộc nhóm`,
  ho_so_mang_vai: (n) => `còn ${n} hồ sơ đang hoặc từng mang`,
  phan_cong: (n) => `còn ${n} lần phân công`,
  phieu_dang_ky: (n) => `còn ${n} phiếu đăng ký`,
  chinh_sach_dang_ky: () => "đang mở cho đăng ký đối tác",
  tai_khoan: () => "đã có tài khoản, nhật ký còn cần để biết ai đã làm gì",
  tai_khoan_chua_ngung: () => "tài khoản chưa ngưng hoặc chưa «Xoá»",
  vai_mo: (n) => `còn ${n} vai trò đang mở, phải đóng hết vai trò trước khi «Xoá» người này`,
  quyen_mo: (n) => `còn ${n} quyền đang mở, phải đóng hết quyền trước khi «Xoá» người này`,
  gan_cap: (n) => `còn ${n} lần gán cấp cho vai trò hoặc đối tác (kể cả lần đã kết thúc)`,
  mang_dac_diem: (n) => `còn ${n} lần dịch vụ hoặc nhóm mang đặc điểm này (kể cả lần đã kết thúc)`,
  tai_khoan_goc: () => "đây là tài khoản gốc của Nền tảng",
  toan_quyen_cuoi: () => "đây là Quản trị hệ thống cuối cùng",
  phien_mo: () => "còn máy đang đăng nhập",
  chinh_minh: () => "đây là hồ sơ của chính bạn",
  cong_ty_chu: () => "đây là hồ sơ công ty chủ",
  ho_so_gop: (n) => `còn ${n} hồ sơ đã gộp vào`,
  quan_he_mo: (n) => `còn ${n} quan hệ hoặc thành viên`,
  phieu_xoa_du_lieu: () => "có yêu cầu xoá dữ liệu đang chờ",
  xe: (n) => `còn đứng tên ${n} xe`,
  chuyen: (n) => `còn ${n} chuyến xe`,
  so_tien: (n) => `còn ${n} dòng trong sổ tiền`,
  giay_to_gia_han: () => "có giấy tờ gia hạn sau nó",
  loi_moi: () => "còn lời mời gắn với phiếu",
  mau_dua_don: (n) => `còn ${n} mẫu đưa đón`,
  dia_diem: (n) => `còn ${n} địa điểm`,
  nhom_dich_vu: (n) => `còn ${n} nhóm dịch vụ`,
  khach_cua_don: (n) => `còn ${n} lượt đưa đón của đơn`,
  chuyen_lien_quan: (n) => `còn ${n} chuyến khác liên quan`,
};
export type ConDung = Readonly<Record<string, number>>;
/** Gộp số đếm của nhiều module: cùng khoá thì lấy số lớn nhất (nhiều bảng cùng nói về một đơn, một chuyến). */
export function gopConDung(ds: readonly ConDung[]): ConDung {
  const ra: Record<string, number> = {};
  for (const d of ds) for (const [k, n] of Object.entries(d)) if (n > 0) ra[k] = Math.max(ra[k] ?? 0, n);
  return ra;
}
/** Chỗ vướng mà «xoá hẳn mục kia trước» không gỡ được. */
const KHONG_GO_DUOC = new Set(["tai_khoan", "tai_khoan_chua_ngung", "vai_mo", "quyen_mo", "tai_khoan_goc", "toan_quyen_cuoi", "phien_mo", "chinh_minh", "cong_ty_chu"]);
/** Vướng vào đơn, tiền, vé: là việc thật, không bao giờ gợi ý «xoá hẳn mục kia trước» (người chấm giao diện 26/12/2026). */
const LA_VIEC_THAT = new Set(["don", "khach_cua_don", "so_tien", "phan_cong", "lo_ve"]);
/** null = xoá được. Câu nêu mọi chỗ vướng; mục trong «Dữ liệu đã xoá» vẫn tính là còn dùng. */
export function cauConDung(loai: LoaiXoaHan, d: ConDung): string | null {
  const vuong = Object.entries(d).filter(([, n]) => n > 0);
  if (vuong.length === 0) return null;
  const chu = (ds: typeof vuong) => ds.map(([k, n]) => (CAU_CON_DUNG[k] ?? (() => "còn dữ liệu khác trỏ tới"))(n)).join("; ");
  const don = d["don"] ?? 0, ten = TEN_LOAI_XOA_HAN[loai];
  if (don > 0) {
    const khac = vuong.filter(([k]) => k !== "don");
    return `Còn ${don} đơn đang ${loai === "ho_so" ? "đứng tên" : "dùng"} ${ten} này nên chưa xoá hẳn được.${khac.length > 0 ? ` Ngoài ra ${chu(khac)}.` : ""}`;
  }
  return `Chưa xoá hẳn được ${ten} này: ${chu(vuong)}.${vuong.some(([k]) => KHONG_GO_DUOC.has(k) || LA_VIEC_THAT.has(k)) ? "" : " Hãy xoá hẳn những mục đó trước."}`;
}

export const CAU_XOA_HAN_LOAI = {
  khong_co_quyen: "Chỉ Quản trị hệ thống hoặc Quản trị xoá hẳn được dữ liệu.",
  chon: `Chọn từ 1 đến ${TOI_DA_XOA_HAN} mục cùng loại mỗi lệnh.`,
  pin: CAU_XOA_HAN.pin,
  pin_sai: "Mã PIN không đúng. Chưa xoá mục nào.",
  chung_tu: "Có mục đã có tiền: hãy xác nhận về chứng từ trước khi xoá hẳn.",
  khong_o_da_xoa: "Mục không còn trong dữ liệu đã xoá (vừa được khôi phục hoặc đã xoá hẳn).",
  chua_kiem: "Chưa kiểm được dữ liệu. Mục chưa bị xoá, thử lại sau ít phút.",
  vua_doi: "Dữ liệu của mục vừa thay đổi. Mục chưa bị xoá, tải lại rồi thử lại.",
} as const;

export interface LenhXoaHanLoai { loai: LoaiXoaHan; ma: string[]; lyDo: string; pin: string; xacNhanChungTu: boolean }
/** Loại và danh sách mã (không trùng, trong trần) hoặc null. Mã là khoá của bảng: UUID, mã dịch vụ, mã khu vực… nên chỉ giới hạn độ dài. */
export function docMaXoaHan(raw: unknown): { loai: LoaiXoaHan; ma: string[] } | null {
  const b = raw as { loai?: unknown; ma?: unknown } | null;
  if (!b || !laLoaiXoaHan(b.loai) || !Array.isArray(b.ma) || b.ma.length < 1 || b.ma.length > TOI_DA_XOA_HAN) return null;
  if (!b.ma.every((x): x is string => typeof x === "string" && x.length >= 1 && x.length <= 100) || new Set(b.ma).size !== b.ma.length) return null;
  return { loai: b.loai, ma: b.ma };
}
export function docLenhXoaHanLoai(raw: unknown): { ok: true; lenh: LenhXoaHanLoai } | { ok: false; ma: "invalid_input" | "ly_do"; cau: string } {
  const m = docMaXoaHan(raw);
  if (!m) return { ok: false, ma: "invalid_input", cau: CAU_XOA_HAN_LOAI.chon };
  const b = raw as { lyDo?: unknown; pin?: unknown; xacNhanChungTu?: unknown };
  const loi = kiemLyDoXoa(b.lyDo);
  if (loi) return { ok: false, ma: "ly_do", cau: loi };
  if (typeof b.pin !== "string" || !/^\d{6}$/.test(b.pin)) return { ok: false, ma: "invalid_input", cau: CAU_XOA_HAN_LOAI.pin };
  return { ok: true, lenh: { ...m, lyDo: String(b.lyDo).trim(), pin: b.pin, xacNhanChungTu: b.xacNhanChungTu === true } };
}
