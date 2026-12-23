// Chữ và luật hiển thị thuần của hai màn «Hoa hồng đối tác» (/hoa-hong) và «Người bán dịch vụ» (/nguoi-ban) — web/hoa-hong.ts, web/nguoi-ban.ts (sổ đại lý đợt 1, Task 10).
// Nhãn mức đi qua MỘT nguồn `nhanMuc` / `nhanTyLeBp` (so-dai-ly-nhan.ts); không mã thô (RATE, PER_PAX, MISSING, NONE…) ra người dùng. Giao diện không tính tiền, không chọn mức:
// «mức nào thắng» do máy chủ trả (`bac`), ở đây chỉ dịch bậc ra lời.
import type { CommissionRuleDto, DoiTuongMucDto, GanLoaiMucDto, GanRiengDto, LoaiDoiTacDto, MucTaDto, MucTaListResponse, SuaXemTruocResponse, SupplyTermDto, ThuTraResponse } from "./contracts.ts";
import { ngayVN } from "./giay-to-hien-thi.ts";
import type { GiaBanLe } from "./gioi-han-nhap-muc.ts";
import { dongVuotThanhTien, hoaHongDong } from "./hoa-hong-dong.ts";
import { demDai, xepTheoPhu, type DichVuPhu, type KetQuaCap, type KetQuaPhu } from "./hoa-hong-phu-muc.ts";
import { parseUnit } from "./order-lines.ts";
import { can, holdsPartner, type PermissionHolder } from "./permissions.ts";
import { CAU_THIEU_MUC, nhanDong, nhanMuc, nhanTyLeBp } from "./so-dai-ly-nhan.ts";
import { addDays, ngayDayDu } from "./vn-date.ts";

export const CAU_KHONG_CO_QUYEN_XEM = "Bạn không có quyền xem trang này.";
/** Thay ô tìm đối tác ở người không qua cổng của route tìm người hưởng (xem `coTheTimDoiTac`). */
export const CAU_CHUA_TIM_DUOC_DOI_TAC = "Tài khoản của bạn chưa tìm được đối tác theo tên. Cần đặt mức riêng cho một đối tác thì nhờ Quản trị hoặc Quản trị hệ thống.";
/**
 * Hộp xác nhận khi ngừng dòng «Mọi dịch vụ» của công ty chủ CŨ (việc 15: máy chủ cùng lô mở dòng thay cho công ty chủ hiện tại — `cachNgung = NGUNG_VA_THAY`).
 * Dòng «Mọi dịch vụ» của công ty chủ hiện tại không có nút ngừng (máy chủ 409), thay bằng `CAU_MOI_DICH_VU_LUON_GIU`.
 */
export const CAU_DONG_DONG_MAC_DINH = "Dòng «Mọi dịch vụ» này còn ghi công ty chủ cũ. Ngừng nó thì Nền tảng mở ngay dòng «Mọi dịch vụ» mới cho công ty chủ hiện tại, bắt đầu từ ngày hôm sau ngày kết thúc. Vẫn ngừng?";
export const CAU_MOI_DICH_VU_LUON_GIU = "Dòng «Mọi dịch vụ» luôn giữ. Muốn đổi nhà cung cấp cho một nhóm hay một dịch vụ, thêm điều khoản riêng cho nhóm hoặc dịch vụ đó.";
export const CAU_KHONG_CO_MUC = "Chưa có mức nào.";
export const CAU_KHONG_CO_DIEU_KHOAN = "Chưa có điều khoản nào.";
export const CAU_KHONG_KHOP_LOC = "Không có mục nào khớp bộ lọc.";
export const CAU_KHONG_CO_NGUOI_HUONG = "Không có người hưởng hoa hồng";
export const NHAN_CONG_TY = "Tour Đảo (công ty)";

/**
 * Tìm đối tác theo tên (ô «Một đối tác», khối Thử tra, và ô «Đặt qua đối tác» của form lập đơn) gọi `GET /api/pricing/nguoi-huong`; route đó gọi CHÍNH hàm này làm cổng
 * (ADR-0141): người lập đơn (`order.create`) hoặc người đặt mức (`partner.commission.write`, tức Kế toán), và chặn tài khoản có quyền Đối tác. Máy chủ và trang dùng một hàm
 * nên không lệch. Ô «Đặt qua đối tác» trên form lập đơn / trang đơn KHÔNG dùng hàm này mà dùng `coODatQuaDoiTac` (vẫn chỉ `order.create`).
 */
export const coTheTimDoiTac = (s: PermissionHolder): boolean => (can(s, "order.create") || can(s, "partner.commission.write")) && !holdsPartner(s);

// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// Bảng mức

export interface TenDanhMuc {
  /** Tên dịch vụ theo mã (danh mục đã nạp); không có → undefined. */
  dichVu(code: string): string | undefined;
  /** Tên nhóm theo mã; không có → undefined. */
  nhom(code: string): string | undefined;
}

/** «Dịch vụ HONTAM» / «Nhóm Du thuyền» / «Mọi dịch vụ». Có tên thì in tên, không thì in mã (nhóm đã tắt không còn trong danh mục cho form đơn). */
export function nhanPhamVi(d: { phamVi: "SERVICE" | "GROUP" | "ALL"; catalogCode: string | null; groupCode: string | null }, ten: TenDanhMuc): string {
  if (d.phamVi === "ALL") return "Mọi dịch vụ";
  if (d.phamVi === "GROUP") return `Nhóm ${d.groupCode === null ? "" : (ten.nhom(d.groupCode) ?? d.groupCode)}`.trim();
  return `Dịch vụ ${d.catalogCode === null ? "" : (ten.dichVu(d.catalogCode) ?? d.catalogCode)}`.trim();
}

/**
 * Chữ đứng SAU nhãn «Dịch vụ» trong hộp (Đổi mức, Sửa mức): nhãn đã nói «Dịch vụ» nên một dịch vụ chỉ in tên (hoặc mã nếu thiếu tên), không lặp «Dịch vụ Tour thử 060».
 * Nhóm vẫn «Nhóm …», «Mọi dịch vụ» giữ chữ của hàng ở bảng nhập. Chỗ nhãn không đứng trước (câu «Ngừng mức: …») vẫn dùng `nhanPhamVi`.
 */
export function tenSauNhanDichVu(d: { phamVi: "SERVICE" | "GROUP" | "ALL"; catalogCode: string | null; groupCode: string | null }, ten: TenDanhMuc): string {
  if (d.phamVi === "SERVICE") return d.catalogCode === null ? "" : (ten.dichVu(d.catalogCode) ?? d.catalogCode);
  return nhanPhamVi(d, ten);
}

/**
 * Mức của một dòng, từ DTO (`kieu/tyLeBp/moiKhach`) sang khuôn của `nhanMuc` (`kind/rateBp/perPax`): «12,5%» / «50.000đ/khách». Có `theoLoai` (ADR-0133) thì nêu đủ ba số,
 * ô khai 0 hiện «0đ»: «người lớn 50.000đ · trẻ em 30.000đ · người cao tuổi 0đ/khách».
 */
export const nhanMucDto = (m: { kieu: "RATE" | "PER_PAX"; tyLeBp: number | null; moiKhach: number | null; theoLoai?: { nguoiLon: number; treEm: number; nguoiCaoTuoi: number } | null }): string =>
  nhanMuc({ kind: m.kieu, rateBp: m.tyLeBp, perPax: m.moiKhach, theoLoai: m.theoLoai ? { adult: m.theoLoai.nguoiLon, child: m.theoLoai.treEm, senior: m.theoLoai.nguoiCaoTuoi } : null });

/**
 * Đơn vị của «số tiền» trong một dòng mức: dịch vụ tính theo người (`perPax`) là mỗi KHÁCH, dịch vụ tính theo lượt (`perNPax`, N ≥ 2) là mỗi LƯỢT — máy chủ tính bằng `hoaHongTheoLuot` (số × số lượt)
 * và so với giá bán theo lượt. Giao diện chỉ đổi CHỮ cho khớp; công thức và máy chủ không đổi.
 */
export type DonViTien = "KHACH" | "LUOT";
export const NHAN_TIEN_MOI_KHACH = "Số tiền mỗi khách (đồng)";
export const NHAN_TIEN_MOI_LUOT = "Số tiền mỗi lượt (đồng)";
/** Dưới ô số tiền của hộp cho phạm vi nhóm hoặc «Mọi dịch vụ» (không biết một đơn vị): trong nhóm có thể lẫn dịch vụ tính theo lượt. */
export const CAU_GOI_Y_THEO_LUOT = "Dịch vụ tính theo lượt: số này là mỗi lượt.";

/** Chữ và lựa chọn của ô số tiền trong hộp nhập, theo phạm vi của dòng và đơn vị của dịch vụ (nếu là MỘT dịch vụ). */
export interface CachGhiTien {
  donVi: DonViTien;
  /** Nhãn ô «Số tiền …» (khi «Áp cho» = Mọi khách như nhau). */
  nhan: string;
  /** Một câu dưới ô số tiền; null = không có. */
  goiY: string | null;
  /** Có cho chọn «Riêng từng loại khách» không: dịch vụ tính theo lượt bỏ qua số trẻ em, người cao tuổi nên không mời gõ. */
  coRiengTungLoai: boolean;
}
export function cachGhiTien(v: { phamVi: "SERVICE" | "GROUP" | "ALL"; unit: string | null }): CachGhiTien {
  if (v.phamVi !== "SERVICE") return { donVi: "KHACH", nhan: NHAN_TIEN_MOI_KHACH, goiY: CAU_GOI_Y_THEO_LUOT, coRiengTungLoai: true };
  // Đơn vị lạ hoặc thiếu đơn vị: giữ như cũ, không đoán.
  if (v.unit !== null && parseUnit(v.unit).kind === "group") return { donVi: "LUOT", nhan: NHAN_TIEN_MOI_LUOT, goiY: null, coRiengTungLoai: false };
  return { donVi: "KHACH", nhan: NHAN_TIEN_MOI_KHACH, goiY: null, coRiengTungLoai: true };
}
/** `cachGhiTien` của một dòng mức đã có: dòng MỘT dịch vụ tra đơn vị trong danh mục (không có trong danh mục thì như đơn vị lạ). */
export const cachGhiTienCuaDong = (dong: { phamVi: "SERVICE" | "GROUP" | "ALL"; catalogCode: string | null }, dichVu: readonly { code: string; unit: string }[]): CachGhiTien =>
  cachGhiTien({ phamVi: dong.phamVi, unit: dong.phamVi === "SERVICE" ? (dichVu.find((s) => s.code === dong.catalogCode)?.unit ?? null) : null });
/** `nhanMucDto` có đơn vị: dịch vụ tính theo lượt đổi đuôi «/khách» thành «/lượt» (số tiền); phần trăm không có đơn vị nên giữ nguyên. Dòng cũ còn ba số theo loại: giữ đủ ba số, chỉ đổi đuôi. */
export const nhanMucTheoDonVi = (m: Parameters<typeof nhanMucDto>[0], donVi: DonViTien): string => {
  const chu = nhanMucDto(m);
  return donVi === "LUOT" && m.kieu === "PER_PAX" ? chu.replace(/\/khách$/, "/lượt") : chu;
};

/** Cột «Áp cho»: tên (vai, đối tác hoặc mức TA) và một chữ nhỏ nói đó là loại đối tác, một đối tác hay một mức TA — các thứ có thể trùng tên. */
export function nhanDoiTuong(d: DoiTuongMucDto): { ten: string; loai: string } {
  return d.loai === "VAI" ? { ten: d.ten, loai: "Vai người dùng" } : d.loai === "MUC" ? { ten: d.ten, loai: "Cấp độ đại lý" } : { ten: d.ten, loai: "Một đối tác" };
}

export type TrangThaiDong = "DANG_AP" | "SAP_AP" | "DA_DONG" | "DA_HUY";
export const NHAN_TRANG_THAI: Record<TrangThaiDong, string> = { DANG_AP: "Đang áp dụng", SAP_AP: "Sắp áp dụng", DA_DONG: "Đã ngừng", DA_HUY: "Đã thay bằng mức mới" };
/**
 * Đang áp dụng = `conHieuLuc` của máy chủ; chưa tới ngày bắt đầu = «Sắp áp dụng»; còn lại (đã qua ngày kết thúc) = «Đã ngừng». ADR-0148: dòng đã huỷ (nhập sai, đã có dòng
 * thay) = «Đã huỷ» — trước mọi ca khác (dòng huỷ mang ngày kết thúc tương lai hoặc trống, nếu không sẽ rơi vào «Sắp áp dụng»).
 */
export function trangThaiDong(d: { conHieuLuc: boolean; denNgay: string | null; daHuy?: boolean }, homNay: string): TrangThaiDong {
  if (d.daHuy) return "DA_HUY";
  if (d.conHieuLuc) return "DANG_AP";
  return d.denNgay !== null && d.denNgay < homNay ? "DA_DONG" : "SAP_AP";
}
/** Bộ lọc «Đang và sắp áp dụng» giữ dòng này? Bỏ dòng đã ngừng VÀ dòng đã huỷ (hai thứ chỉ hiện ở «Tất cả»). Mọi bộ lọc trạng thái của trang đi qua hàm này. */
export const conApHoacSap = (d: { conHieuLuc: boolean; denNgay: string | null; daHuy?: boolean }, homNay: string): boolean => {
  const tt = trangThaiDong(d, homNay);
  return tt !== "DA_DONG" && tt !== "DA_HUY";
};
/** Dòng chưa có ngày kết thúc (điều khoản người bán: máy chủ chỉ đóng dòng `valid_to` trống). Dòng mức hoa hồng từ ADR-0148 rút ngắn được ngày kết thúc chưa qua (`kiemNgung`). */
export const dongDongDuoc = (d: { denNgay: string | null }): boolean => d.denNgay === null;

const chuanTim = (s: string): string => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/gi, "d").toLowerCase().trim();

export interface BoLoc {
  /** true = chỉ dòng đang áp và sắp áp (bỏ dòng đã đóng); false = tất cả. */
  readonly chiConHieuLuc: boolean;
  /** Ô tìm theo tên đối tượng (loại đối tác hoặc đối tác) HOẶC theo nhãn phạm vi đang hiện («Dịch vụ Hòn Tằm», «Nhóm Du thuyền», «Mọi dịch vụ»); không phân biệt dấu, hoa thường; rỗng = không lọc. */
  readonly tim: string;
}
/**
 * Lọc danh sách mức trên máy: theo trạng thái và theo ô tìm (đặc tả sổ đại lý đợt 1 §11: «lọc theo vai / đối tác / dịch vụ»). Ô tìm khớp tên đối tượng và nhãn phạm vi — đúng chữ người dùng
 * đang thấy ở bảng (`nhanPhamVi`, có tên thì in tên, thiếu tên thì in mã), không khớp mã thô của dịch vụ đã có tên. Giữ thứ tự máy chủ trả.
 */
export function locMuc(dong: readonly CommissionRuleDto[], bo: BoLoc, homNay: string, ten: TenDanhMuc): CommissionRuleDto[] {
  const tim = chuanTim(bo.tim);
  return dong.filter(
    (d) => (!bo.chiConHieuLuc || conApHoacSap(d, homNay)) && (tim === "" || chuanTim(d.doiTuong.ten).includes(tim) || chuanTim(nhanPhamVi(d, ten)).includes(tim)),
  );
}
/** Lọc danh sách điều khoản: theo trạng thái. */
export function locDieuKhoan(dong: readonly SupplyTermDto[], chiConHieuLuc: boolean, homNay: string): SupplyTermDto[] {
  return dong.filter((d) => !chiConHieuLuc || conApHoacSap(d, homNay));
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// Thử tra

/** Lời của bậc thắng (máy chủ đánh số 1…9: riêng đối tác trước, riêng loại đối tác sau, mức TA của loại cuối cùng; trong mỗi bên: dịch vụ, nhóm, mọi dịch vụ). */
// ADR-0138: 10–12 = mức TA gắn riêng cho đối tác (ưu tiên sau 1–3, trước 4–6; số giữ nghĩa các bậc cũ). `bac >= 7` = mọi bậc mức TA (cả riêng lẫn theo loại).
export const LOI_BAC: Record<1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12, string> = {
  1: "mức riêng của đối tác cho dịch vụ này",
  2: "mức riêng của đối tác cho nhóm",
  3: "mức riêng của đối tác cho mọi dịch vụ",
  4: "mức của vai trò cho dịch vụ này",
  5: "mức của vai trò cho nhóm",
  6: "mức của vai trò cho mọi dịch vụ",
  7: "cấp độ đại lý của vai trò cho dịch vụ này",
  8: "cấp độ đại lý của vai trò cho nhóm",
  9: "cấp độ đại lý của vai trò cho mọi dịch vụ",
  10: "cấp riêng của đối tác, dịch vụ này",
  11: "cấp riêng của đối tác, nhóm",
  12: "cấp riêng của đối tác, mọi dịch vụ",
};

/** Dòng kết quả của Thử tra: «Áp mức 12,5% — mức riêng của đối tác cho nhóm»; thiếu mức → câu lý do của máy chủ (đã là tiếng Việt); không người hưởng → câu riêng. */
/** Kết quả «Thử tra» thiếu mức → giao diện tô đỏ. */
export const thuTraThieuMuc = (r: ThuTraResponse): boolean => r.ketQua.trangThai === "MISSING";

export function cauThuTra(r: ThuTraResponse): string {
  const k = r.ketQua;
  if (k.trangThai === "NONE") return CAU_KHONG_CO_NGUOI_HUONG;
  if (k.trangThai === "MISSING") return `${k.lyDo} — ${CAU_THIEU_MUC}.`;
  // Bậc 7–9: kèm TÊN mức TA (N-12) — tên Kế toán đặt, không bao giờ mã máy.
  const tenMuc = k.bac >= 7 && k.muc.doiTuong.loai === "MUC" ? `: «${k.muc.doiTuong.ten}»` : "";
  return `Áp mức ${nhanMucDto(k.muc)} — ${LOI_BAC[k.bac]}${tenMuc}`;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// Điều khoản người bán

/** Người bán: công ty chủ ghi «Tour Đảo (công ty)», nhà cung cấp ghi tên hồ sơ. */
export const nhanNguoiBan = (n: { ten: string; laCongTy: boolean }): string => (n.laCongTy ? NHAN_CONG_TY : n.ten);
/** Tỷ lệ Tour Đảo mua lại: chỉ có khi nhà cung cấp bán; Tour Đảo bán thì «—». */
export const nhanTyLeMua = (bp: number | null): string => (bp === null ? "—" : nhanTyLeBp(bp));
/** Ngừng dòng này cần hộp xác nhận riêng: dòng «Mọi dịch vụ» của công ty chủ cũ — ngừng kèm mở dòng thay (việc 15; máy chủ quyết qua `cachNgung`). */
export const canXacNhanDongDieuKhoan = (d: SupplyTermDto): boolean => d.cachNgung === "NGUNG_VA_THAY";
/** Có nút «Ngừng điều khoản» không (máy chủ quyết: dòng đã có ngày kết thúc, hoặc dòng «Mọi dịch vụ» của công ty chủ hiện tại ⇒ không). */
export const ngungDieuKhoanDuoc = (d: SupplyTermDto): boolean => d.cachNgung !== "KHONG_NGUNG";
/** Dòng «Mọi dịch vụ» còn hiệu lực mà không ngừng được ⇒ trang hiện câu `CAU_MOI_DICH_VU_LUON_GIU` thay cho nút. */
export const laDongMoiDichVuLuonGiu = (d: SupplyTermDto): boolean => d.phamVi === "ALL" && d.denNgay === null && d.cachNgung === "KHONG_NGUNG";

// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// Loại đối tác (ADR-0117 lần 1): mục «Loại đối tác» ở /hoa-hong

export const CAU_KHONG_CO_LOAI = "Chưa có vai trò nào.";
/** Nhãn năm loại có từ đầu (chủ chọn «Có sẵn» 28/10); tên hằng giữ như cũ (mã nội bộ không đổi theo bảng từ). */
export const NHAN_LOAI_GOC = "Có sẵn";
/** Câu dưới danh sách loại khi có loại có sẵn: nói lý do chúng không có nút Tắt / Bật. */
export const CAU_LOAI_CO_SAN = "Vai trò có sẵn đi kèm tài khoản đăng nhập của đối tác nên không tắt được.";
export const NHAN_LOAI_DANG_DUNG = "Đang dùng";
export const NHAN_LOAI_DA_TAT = "Đã tắt";
/**
 * Chữ và nút của một dòng loại đối tác. Nút «Tắt» / «Bật» CHỈ có ở loại do Kế toán thêm (`coSan` = false, cờ do máy chủ trả — năm vai bên ngoài có sẵn là vai đăng nhập, máy chủ
 * từ chối đổi chúng); giao diện không tự suy loại nào "do Kế toán thêm". Quyền ghi (`partner.commission.write`) do trang kiểm riêng bằng `can`.
 */
export function nhanLoaiDoiTac(l: Pick<LoaiDoiTacDto, "ten" | "coSan" | "dangBat">): { nguon: typeof NHAN_LOAI_GOC | ""; trangThai: "Đã tắt" | ""; nut: { hanhDong: "tat" | "bat"; nhan: string; ariaLabel: string } | null } {
  return {
    nguon: l.coSan ? NHAN_LOAI_GOC : "",
    trangThai: l.dangBat ? "" : NHAN_LOAI_DA_TAT,
    nut: l.coSan ? null : l.dangBat ? { hanhDong: "tat", nhan: "Ngừng hưởng hoa hồng", ariaLabel: `Ngừng hưởng hoa hồng: ${l.ten}` } : { hanhDong: "bat", nhan: "Cho hưởng hoa hồng lại", ariaLabel: `Cho hưởng hoa hồng lại: ${l.ten}` },
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// Mức TA dùng chung (ADR-0117 lần 2): mục «Mức TA» ở /hoa-hong

export const CAU_KHONG_CO_MUC_TA = "Chưa có cấp độ đại lý nào.";
/** Luật «không đổi mức trong cùng ngày» nói thẳng trên màn (máy chủ chặn hai gắn chồng ngày của một loại, và ngày kết thúc không được trước ngày bắt đầu). */
export const CAU_DOI_MUC_TRONG_NGAY =
  "Mỗi vai trò chỉ theo một cấp tại một thời điểm. Muốn chuyển sang cấp khác, bấm «Đổi cấp» và chọn ngày bắt đầu. Cấp vừa chọn hôm nay thì chỉ đổi được từ ngày mai.";
/**
 * Cảnh báo vàng (KHÔNG chặn) sau khi áp dụng cấp đại lý cho loại mà máy chủ trả `dongRieng` khác rỗng (N-17): các mức riêng theo loại đó — hoặc theo loại khác mà cùng hồ sơ đang mang — thắng cấp đại lý.
 * Danh sách do MÁY CHỦ tính, nên cảnh báo chỉ có ngay sau lần áp dụng; tải lại trang thì mất.
 */
export const cauCanhBaoDongRieng = (tenLoai: string, tenMuc: string, soDong: number): string =>
  `Đã lưu. Lưu ý: vai trò «${tenLoai}» (hoặc vai trò khác mà cùng đối tác đang mang) còn ${soDong} mức riêng, và mức riêng được dùng trước cấp «${tenMuc}». Muốn dùng hẳn cấp «${tenMuc}», hãy ngừng các mức riêng đó.`;
/** Trạng thái và nút Tắt / Bật của một mức — theo cờ `dangBat` của máy chủ. Quyền ghi do trang kiểm riêng bằng `can`. */
export function nhanMucTa(m: Pick<MucTaDto, "ten" | "dangBat">): { trangThai: string; nut: { hanhDong: "tat" | "bat"; nhan: string; ariaLabel: string } } {
  return m.dangBat
    ? { trangThai: NHAN_LOAI_DANG_DUNG, nut: { hanhDong: "tat", nhan: "Khoá cấp", ariaLabel: `Khoá cấp: ${m.ten}` } }
    : { trangThai: NHAN_LOAI_DA_TAT, nut: { hanhDong: "bat", nhan: "Mở lại cấp", ariaLabel: `Mở lại cấp: ${m.ten}` } };
}
/** Bảng «Các mức hiện có» bỏ dòng của mức TA: các dòng đó hiện (và đóng) ở mục «Mức TA», dưới tên mức của chúng. Giữ thứ tự máy chủ trả. */
export const boDongMucTa = (dong: readonly CommissionRuleDto[]): CommissionRuleDto[] => dong.filter((d) => d.doiTuong.loai !== "MUC");

// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// Trang «Hoa hồng đối tác» thiết kế lại (PR 2): nút Đổi/Ngừng, dòng tóm tắt, câu nhắc, xếp loại, ghép đối tác có mức riêng

/**
 * Nút «Đổi» / «Ngừng» chỉ cho dòng đang áp dụng (kể cả dòng bắt đầu hôm nay — chủ dự án 28/10) và chưa có ngày ngừng; ngược lại trả ghi chú (có thể rỗng).
 * Dòng bắt đầu hôm nay: Đổi sớm nhất từ ngày mai (`ngayDoiSomNhat`, khớp `kiemDoi` của máy chủ), Ngừng sớm nhất đến hết hôm nay (`kiemNgayDong`).
 */
export function nutDoiNgung(d: { tuNgay: string; denNgay: string | null; conHieuLuc: boolean; daHuy?: boolean }, homNay: string): { hien: true } | { hien: false; ghiChu: string } {
  if (d.daHuy) return { hien: false, ghiChu: "" }; // ADR-0148: dòng đã huỷ chỉ còn ở lịch sử, không nút, không ghi chú «chưa tới ngày»
  if (d.conHieuLuc && d.tuNgay <= homNay && d.denNgay === null) return { hien: true };
  if (!d.conHieuLuc && d.tuNgay > homNay) return { hien: false, ghiChu: "chưa tới ngày" };
  if (d.conHieuLuc && d.denNgay !== null && d.denNgay >= homNay) return { hien: false, ghiChu: `ngừng sau ${ngayVN(d.denNgay)}` };
  return { hien: false, ghiChu: "" };
}

/**
 * ADR-0148 Đ1: nút «Sửa» cho dòng chưa huỷ có ngày kết thúc trống hoặc CHƯA QUA — kể cả dòng chưa tới ngày (ví dụ 2027 → 2028 của chủ) và dòng đã hẹn ngày ngừng. Dòng đã hết
 * hạn thì không (máy chủ: «Mức này đã hết hạn nên không sửa được»). Đường huỷ–thay hay «từ ngày» do máy chủ trả ở bước xem trước, giao diện không đoán.
 */
export const nutSua = (d: { denNgay: string | null; daHuy?: boolean }, homNay: string): boolean => !d.daHuy && (d.denNgay === null || d.denNgay >= homNay);
/**
 * N5 (ADR-0148 Đ1): chia các lần áp dụng cấp đại lý — gắn loại của MỘT cấp đại lý (màn «Mức TA»), hoặc gắn riêng của MỘT hồ sơ (Danh bạ) — thành ba cụm theo `trangThaiDong`:
 * đang áp (giữ thứ tự máy chủ), sắp áp (ngày bắt đầu sớm trước), lịch sử = đã ngừng + đã huỷ (mới → cũ theo ngày bắt đầu; trùng ngày giữ thứ tự máy chủ). Lịch sử đúng là phần
 * bộ lọc «Đang và sắp áp dụng» (`conApHoacSap`) loại bỏ — một khuôn với bảng dòng mức.
 */
export function chiaLanGan<T extends { tuNgay: string; denNgay: string | null; conHieuLuc: boolean; daHuy?: boolean }>(ds: readonly T[], homNay: string): { dangAp: T[]; sapAp: T[]; lichSu: T[] } {
  const k: { dangAp: T[]; sapAp: T[]; lichSu: T[] } = { dangAp: [], sapAp: [], lichSu: [] };
  for (const g of ds) {
    const tt = trangThaiDong(g, homNay);
    (tt === "DANG_AP" ? k.dangAp : tt === "SAP_AP" ? k.sapAp : k.lichSu).push(g);
  }
  k.sapAp.sort((a, b) => a.tuNgay.localeCompare(b.tuNgay));
  k.lichSu.sort((a, b) => b.tuNgay.localeCompare(a.tuNgay));
  return k;
}
/** Nhãn một lần áp dụng sắp tới (R1, R3). */
export const nhanSapAp = (g: { tuNgay: string; denNgay: string | null }): string => `Sắp áp dụng từ ${ngayVN(g.tuNgay)}${g.denNgay === null ? "" : ` đến ${ngayVN(g.denNgay)}`}`;
/** Chữ nút bật lịch sử (R2, R3) — nút XEM, không bắt đầu bằng chữ của nút ghi. */
export const nhanNutLichSu = (soLan: number, dangMo: boolean): string => (dangMo ? "Ẩn lịch sử" : `Xem lịch sử (${soLan})`);
/** Ai thấy nút «Sửa» (tiêu chí 4): người ghi bảng mức (`partner.commission.write`) KHÔNG mang quyền Đối tác — cùng cổng với route Sửa của máy chủ. */
export const coQuyenSua = (s: PermissionHolder): boolean => can(s, "partner.commission.write") && !holdsPartner(s);
/** Câu đầu hộp Sửa, theo đường máy chủ trả ở `GET …/sua`. `cai` = «mức này» (dòng mức) hoặc «cấp đại lý này» (lần áp dụng cấp đại lý). */
export const cauXemTruocSua = (x: SuaXemTruocResponse, cai = "mức này"): string =>
  x.duong === "HUY_THAY" ? `Chưa có đơn nào dùng ${cai} — sửa sẽ thay hẳn.` : `Đã có đơn dùng ${cai} — phần sửa áp từ ngày ${ngayVN(x.tuNgaySomNhat)}; đơn cũ giữ mức cũ.`;

/** Ô «Từ» của hộp «Đổi»: không trước hôm nay và phải sau ngày bắt đầu của mức cũ (máy chủ: `kiemDoi`). Mức cũ bắt đầu hôm nay ⇒ ngày mai. */
export const ngayDoiSomNhat = (tuNgayCu: string, homNay: string): string => (tuNgayCu >= homNay ? addDays(tuNgayCu, 1) : homNay);
/** Câu dưới hộp «Đổi» khi mức cũ bắt đầu hôm nay (rỗng nếu không): vì sao ô «Từ» không chọn được hôm nay, và đơn xác nhận hôm nay vẫn chốt theo mức cũ. */
export const cauDoiTuNgayMai = (tuNgayCu: string, homNay: string): string =>
  tuNgayCu >= homNay ? "Mức cũ bắt đầu hôm nay nên mức mới áp dụng sớm nhất từ ngày mai; đơn xác nhận trong hôm nay vẫn tính theo mức cũ." : "";

/** Tóm tắt các dòng đang áp dụng: số đứng trước (tên dịch vụ dài bị cắt ở giao diện, không mất số), nối bằng « · ». */
export function tomTatMuc(dong: readonly CommissionRuleDto[], ten: TenDanhMuc): string {
  return dong.filter((d) => d.conHieuLuc).map((d) => `${nhanMucDto(d)} ${nhanPhamVi(d, ten)}`).join(" · ");
}

export const CAU_CHUA_CO_MUC_LOAI = "Vai trò này chưa có hoa hồng cho dịch vụ nào: đơn sẽ chờ ở bước «Đối tác đã trả đủ» tới khi có mức hoặc Kế toán nhập tay.";
export const NHAN_CHUA_CO_MUC = "Chưa có mức";
export const CAU_NHAC_UU_TIEN = "Mức riêng được ưu tiên hơn cấp độ đại lý. Mức nào áp cho một đối tác cụ thể: dùng «Kiểm tra hoa hồng».";
/** Đặc tả hoa-hong-cap-dai-ly §5.3 (Q-2, tiêu chí 2): thứ tự áp mức, ghim nguyên văn. */
export const CAU_THU_TU_AP_MUC = "Khi tính hoa hồng cho một đơn, Nền tảng thử lần lượt: 1) mức riêng của đối tác, 2) cấp riêng của đối tác, 3) mức riêng của vai trò, 4) cấp của vai trò. Gặp mức nào trước thì dùng mức đó. Trong mỗi bước, xét dịch vụ đó trước, rồi cả nhóm, rồi mọi dịch vụ. Đối tác có cấp riêng thì không xét cấp của vai trò. Muốn biết chắc một đối tác: dùng «Kiểm tra hoa hồng».";
export const CAU_TRA_THEO_LOAI = "Đang tra theo vai trò. Một đối tác cụ thể của vai trò này có thể có mức riêng hoặc cấp riêng — gõ tên đối tác để chắc.";
export const cauMucCuSeNgung = (mucCu: string, tuNgay: string): string => `Mức cũ ${mucCu} sẽ ngừng, đến hết ${ngayVN(addDays(tuNgay, -1))}.`;
export const cauSeTao = (v: { ai: string; dichVu: string; muc: string; tu: string; den: string | null }): string =>
  `Sẽ tạo: ${v.ai} · ${v.dichVu} · ${v.muc} · từ ${ngayVN(v.tu)}${v.den ? ` đến ${ngayVN(v.den)}` : ", không thời hạn"}.`;

/** Hộp «Sửa cấp độ đại lý» (ADR-0161 Đ2): điều kiện áp dụng của cấp (doanh thu, quy mô, cam kết) chỉ là ghi chú để người đọc; Nền tảng không đọc nó. */
export const CAU_GHI_DIEU_KIEN_CAP = "Ghi điều kiện áp dụng ở đây để mọi người đọc (doanh thu, quy mô, cam kết). Nền tảng không tự kiểm điều kiện này.";

/** Loại chưa có mức lên đầu, rồi theo tên (tiếng Việt). */
export function xepLoai<T extends { ten: string; coMuc: boolean }>(ds: readonly T[]): T[] {
  return [...ds].sort((a, b) => Number(a.coMuc) - Number(b.coMuc) || a.ten.localeCompare(b.ten, "vi"));
}

/**
 * Mỗi đối tác một dòng: có mức riêng đang HOẶC sắp áp dụng (dòng `DOI_TAC`, bỏ dòng đã ngừng — khớp bộ lọc «Đang và sắp áp dụng») và/hoặc cấp đại lý gắn riêng; xếp theo tên.
 * `caDaNgung` (bộ lọc «Tất cả» — ADR-0238 Phần 3): thêm đối tác chỉ còn mức đã ngừng / đã thay, để «Xoá» được các mức đó; `mucRieng` (huy hiệu «Mức riêng») vẫn chỉ khi còn mức đang / sắp áp.
 */
export function ghepDoiTacRieng(dong: readonly CommissionRuleDto[], ganRieng: MucTaListResponse["ganRieng"], homNay: string, caDaNgung = false): { partyId: string; ten: string; mucRieng: boolean; chinhSach: string | null }[] {
  const m = new Map<string, { partyId: string; ten: string; mucRieng: boolean; chinhSach: string | null }>();
  for (const d of dong) {
    if (d.doiTuong.loai !== "DOI_TAC") continue;
    const ap = conApHoacSap(d, homNay);
    if (!ap && !caDaNgung) continue;
    const cu = m.get(d.doiTuong.partyId);
    m.set(d.doiTuong.partyId, { partyId: d.doiTuong.partyId, ten: d.doiTuong.ten, mucRieng: (cu?.mucRieng ?? false) || ap, chinhSach: null });
  }
  for (const g of ganRieng) {
    const cu = m.get(g.partyId);
    if (cu) cu.chinhSach = g.tenMuc;
    else m.set(g.partyId, { partyId: g.partyId, ten: g.ten, mucRieng: false, chinhSach: g.tenMuc });
  }
  return [...m.values()].sort((a, b) => a.ten.localeCompare(b.ten, "vi"));
}

/** Các dòng mức riêng (`DOI_TAC`) của MỘT đối tác, đã qua bộ lọc: ô tìm khớp tên đối tác → giữ mọi dòng (đã lọc trạng thái); không thì chỉ dòng có dịch vụ khớp. Giữ thứ tự máy chủ trả. */
export function dongRiengDoiTac(dong: readonly CommissionRuleDto[], partyId: string, bo: BoLoc, homNay: string, ten: TenDanhMuc): CommissionRuleDto[] {
  const cua = dong.filter((d) => d.doiTuong.loai === "DOI_TAC" && d.doiTuong.partyId === partyId);
  const tim = chuanTim(bo.tim);
  const tenDt = cua[0]?.doiTuong.ten ?? "";
  if (tim === "" || chuanTim(tenDt).includes(tim)) return cua.filter((d) => !bo.chiConHieuLuc || conApHoacSap(d, homNay));
  return locMuc(cua, bo, homNay, ten);
}

/** «Từ 01/01/2026 · đến 31/12/2026» hoặc «Từ 01/01/2026 · không thời hạn». */
export const nhanHieuLuc = (d: { tuNgay: string; denNgay: string | null }): string => `Từ ${ngayVN(d.tuNgay)} · ${d.denNgay === null ? "không thời hạn" : `đến ${ngayVN(d.denNgay)}`}`;

/** Câu dưới ba ô «Tách theo loại khách» của hộp Thêm mức / Đổi (bàn giao mục 4, ADR-0133). */
export const CAU_THEO_LOAI_KHACH =
  "Nhóm khách nào không trả hoa hồng thì ghi 0; ba ô đều phải điền. Em bé không tính hoa hồng. Dịch vụ tính theo lượt (phao chuối, dù bay): dùng số của người lớn cho mỗi lượt.";

/** Cấp đại lý đang áp dụng cho một loại (gắn còn hiệu lực hôm nay); không có → null. Máy chủ chặn hai gắn chồng ngày nên tối đa một. */
export function chinhSachCuaLoai(mt: MucTaListResponse, loaiCode: string): { gan: GanLoaiMucDto; muc: MucTaDto } | null {
  for (const m of mt.muc) {
    const g = m.gan.find((x) => x.conHieuLuc && x.loai.code === loaiCode);
    if (g) return { gan: g, muc: m };
  }
  return null;
}

/**
 * Bảng «Theo loại đối tác»: mỗi loại kèm các dòng mức RIÊNG của nó đã qua bộ lọc. Ô tìm khớp tên loại → giữ mọi dòng (đã lọc trạng thái) của loại; khớp dòng (dịch vụ) → chỉ dòng khớp.
 * Ô tìm rỗng → mọi loại hiện, kể cả loại chưa có dòng nào. Có chữ tìm mà không khớp gì → loại ẩn.
 */
export function locBangLoai<L extends { code: string; ten: string }>(loai: readonly L[], dong: readonly CommissionRuleDto[], bo: BoLoc, homNay: string, ten: TenDanhMuc): { loai: L; dong: CommissionRuleDto[] }[] {
  const tim = chuanTim(bo.tim);
  const ra: { loai: L; dong: CommissionRuleDto[] }[] = [];
  for (const l of loai) {
    const cua = dong.filter((d) => d.doiTuong.loai === "VAI" && d.doiTuong.code === l.code);
    const theoTrangThai = cua.filter((d) => !bo.chiConHieuLuc || conApHoacSap(d, homNay));
    if (tim === "") ra.push({ loai: l, dong: theoTrangThai });
    else if (chuanTim(l.ten).includes(tim)) ra.push({ loai: l, dong: theoTrangThai });
    else {
      const khop = locMuc(cua, bo, homNay, ten);
      if (khop.length > 0) ra.push({ loai: l, dong: khop });
    }
  }
  return ra;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// Câu cố định của trang «Hoa hồng đối tác» xếp theo cấp đại lý và luật việc của dòng — nguyên văn đặc tả hoa-hong-cap-dai-ly §3, §4.3, §5.
// Giao diện chỉ hiện chữ ở đây; không hàm nào chọn mức hay suy con số.

/** Tối đa 3 tên dịch vụ, còn lại ghi « và <k> dịch vụ khác» (§4.2, §4.3). */
const tenThieu = (thieu: readonly DichVuPhu[]): string => {
  const ten = thieu.slice(0, 3).map((s) => s.ten).join(", ");
  return thieu.length > 3 ? `${ten} và ${thieu.length - 3} dịch vụ khác` : ten;
};

// §5.1 dải cảnh báo đầu trang
export const cauTieuDeDai = (n: number): string => `Có ${n} vai trò còn thiếu mức hôm nay`;
export const CAU_THAN_DAI =
  "Đối tác chỉ thuộc vai trò này và chưa có mức riêng hay cấp riêng sẽ bị chờ ở bước «Đối tác đã trả đủ» nếu đơn xác nhận từ hôm nay có dịch vụ chưa có mức. Đối tác thuộc thêm vai trò khác có mức thì vẫn tính theo vai trò đó. Đơn đã xác nhận trước đó không tự tính lại khi thêm mức: Kế toán dùng «Sửa hoa hồng, nhà cung cấp» cho từng đơn.";
/** Một dòng cho mỗi loại thiếu mức; phụ chú §4.2 «Có thay đổi sắp áp dụng từ <ngày>» nối sau dấu «—». Loại không thiếu (TAT, DU, CHUA_KIEM) không có dòng: trả rỗng. */
export function cauDongLoaiDai(ten: string, kq: KetQuaPhu, sapApTu: string | null): string {
  let dong: string;
  if (kq.kieu === "KHONG_CO") dong = `${ten}: chưa có mức cho dịch vụ nào`;
  else if (kq.kieu === "THIEU") dong = `${ten}: thiếu mức cho ${kq.thieu.length} dịch vụ (${tenThieu(kq.thieu)})`;
  else return "";
  return sapApTu === null ? dong : `${dong} — Có thay đổi sắp áp dụng từ ${ngayVN(sapApTu)}`;
}
export const cauLoaiTatDai = (m: number): string => `${m} vai trò đã tắt: đối tác chỉ mang vai trò đã tắt không được hưởng hoa hồng, đơn của họ bị giữ ở bước Đối tác đã trả đủ.`;
export const CAU_DAI_CHUA_KIEM = "Chưa kiểm được vai trò nào thiếu mức vì không tải được danh mục dịch vụ. Tải lại trang.";

export interface NoiDungDai { tieuDe: string | null; than: string | null; dong: string[]; tat: string | null; chuaKiem: string | null }
/** Chọn câu cho dải §5.1. null = ẩn hẳn. Có loại chưa kiểm được (danh mục lỗi) ⇒ chỉ câu «chưa kiểm được», không số nào. */
export function cauDai(ds: readonly { ten: string; ketQua: KetQuaPhu; sapApTu: string | null }[]): NoiDungDai | null {
  const dem = demDai(ds.map((x) => x.ketQua));
  if (dem.chuaKiem) return { tieuDe: null, than: null, dong: [], tat: null, chuaKiem: CAU_DAI_CHUA_KIEM };
  const dong = xepTheoPhu(ds).map((x) => cauDongLoaiDai(x.ten, x.ketQua, x.sapApTu)).filter((c) => c !== "");
  const tat = dem.tat > 0 ? cauLoaiTatDai(dem.tat) : null;
  if (dem.thieu === 0 && tat === null) return null;
  return { tieuDe: dem.thieu > 0 ? cauTieuDeDai(dem.thieu) : null, than: dem.thieu > 0 ? CAU_THAN_DAI : null, dong, tat, chuaKiem: null };
}

// §4.3 / §4.4 câu nhắc của một cấp (chỉ ở chi tiết cấp)
export function cauNhacCap(kq: KetQuaCap): string | null {
  switch (kq.kieu) {
    case "RONG":
      return "Cấp này chưa có mức nào.";
    case "CHUA_AP":
      return kq.sapApTu === null ? "Hôm nay cấp này chưa áp mức nào." : `Hôm nay cấp này chưa áp mức nào; mức đầu tiên áp dụng từ ${ngayVN(kq.sapApTu)}.`;
    case "THIEU":
      return `${kq.thieu.length} dịch vụ chưa có mức trong cấp này: ${tenThieu(kq.thieu)}.`;
    default:
      return null;
  }
}

// §5.4 ô trống của ma trận
export const CAU_O_TRONG = "Ô «—» nghĩa là cấp chưa đặt mức riêng cho dịch vụ hoặc nhóm này; đơn sẽ theo mức rộng hơn của cấp (cả nhóm hoặc mọi dịch vụ) nếu có. Muốn biết mức chắc chắn: dùng «Kiểm tra hoa hồng».";

// §5.2 hộp hỏi lại
export const hopKhoaCap = (ten: string): { tieuDe: string; hauQua: string; nhanNguyHiem: string } => ({
  tieuDe: `Khoá cấp «${ten}»?`,
  hauQua:
    "Sau khi khoá: không thêm được vai trò, đối tác hay mức mới vào cấp; các mức đang có chỉ Ngừng được, không Đổi hay Sửa; vai trò và đối tác đang theo cấp vẫn được tính hoa hồng như cũ. Muốn một vai trò thôi theo cấp: «Thôi theo cấp này». Muốn chuyển sang cấp khác: «Đổi cấp». Mở lại bất cứ lúc nào bằng «Mở lại cấp».",
  nhanNguyHiem: "Khoá cấp",
});
export const hopTatLoai = (ten: string): { tieuDe: string; hauQua: string; nhanNguyHiem: string } => ({
  tieuDe: `Tắt vai trò «${ten}»?`,
  hauQua:
    "Đối tác chỉ thuộc vai trò này sẽ không được hưởng hoa hồng. Đơn của họ xác nhận từ lúc tắt sẽ chờ ở bước «Đối tác đã trả đủ» tới khi Kế toán bấm «Sửa hoa hồng, nhà cung cấp». Đơn đã xác nhận trước lúc tắt giữ nguyên hoa hồng.",
  nhanNguyHiem: "Tắt vai trò",
});
/** Huy hiệu tông `cat` của cấp đã khoá. */
export const NHAN_CAP_DA_KHOA = "Đã khoá — vẫn áp cho vai trò và đối tác đang theo";

// §3 thẻ «Riêng từng đối tác»
export const NHAN_XUNG_DOT = "Hai mức khác nhau";
export const CAU_XUNG_DOT =
  "Đối tác này mang hai vai trò ra hai mức khác nhau cho cùng một dịch vụ. Đơn của dịch vụ đó bị giữ ở bước Đối tác đã trả đủ cho tới khi đặt mức riêng hoặc cấp riêng cho đối tác này.";
export const CAU_DUOI_DS_DOI_TAC = "Đối tác không có mức riêng hay cấp riêng không nằm ở đây. Muốn biết một đối tác đang ra mức nào: dùng «Kiểm tra hoa hồng».";
export const CAU_KHONG_CO_DOI_TAC_RIENG = "Chưa có đối tác nào có mức riêng hoặc cấp riêng.";
export const CAU_DT_CHUA_CO_MUC_RIENG = "Đối tác này chưa có mức riêng.";
export const CAU_DT_CHUA_CO_CAP_RIENG = "Đối tác này chưa có cấp riêng.";
/** Khi hồ sơ đang có cấp riêng (§5.3: «Đối tác có cấp riêng thì không xét cấp của loại»). */
export const CAU_CAP_RIENG_BO_CAP_LOAI = "Đối tác có cấp riêng nên không xét cấp của vai trò.";
/** Câu dưới các ô của hộp «Đặt cấp riêng cho đối tác». */
export const CAU_DAT_CAP_RIENG = "Từ ngày áp dụng, đơn của đối tác này tính theo cấp riêng, không xét cấp của vai trò nữa. Đơn đã xác nhận không đổi.";
export const nhanCapRieng = (tenCap: string): string => `Cấp riêng: ${tenCap}`;
/** Một loại hồ sơ đang mang (`HoaHongHoSoResponse.vai[]`): cấp của loại đó hôm nay, hoặc chưa theo cấp nào. */
export const cauVaiHoSo = (v: { muc: { ten: string } | null; tuNgay: string | null }): string =>
  v.muc === null ? CAU_LOAI_CHUA_THEO_CAP : v.tuNgay === null ? `Đang theo cấp ${v.muc.ten}` : cauLoaiTheoCap(v.muc.ten, v.tuNgay);
export const cauDaDatCapRieng = (tenCap: string, tenDoiTac: string, tuNgay: string): string => `«${tenDoiTac}» đã theo cấp riêng «${tenCap}» từ ngày ${ngayVN(tuNgay)}.`;
export const CAU_DA_SUA_CAP_RIENG = "Đã sửa cấp riêng.";
export const cauNgungCapRieng = (tenCap: string, tenDoiTac: string): string => `Ngừng cấp riêng ${tenCap} của ${tenDoiTac}`;
export const cauDaNgungCapRieng = (tenCap: string, tenDoiTac: string): string => `«${tenDoiTac}» đã thôi theo cấp riêng «${tenCap}».`;
export const cauDaDoiCapRieng = (tenCapMoi: string, tenDoiTac: string, tuNgay: string): string => `«${tenDoiTac}» đã chuyển sang cấp riêng «${tenCapMoi}» từ ngày ${ngayVN(tuNgay)}.`;
/** ADR-0151 Đ8: hộp «Đổi cấp riêng» nói trước giới hạn khi cấp cũ đang khoá (đổi ra thì được, đổi ngược về cấp khoá thì không). */
export const cauCapCuDangKhoa = (tenCapCu: string): string => `Cấp cũ «${tenCapCu}» đang khoá. Đổi xong thì không đổi ngược về cấp này được, trừ khi mở lại cấp.`;
/** §3.3 toast tông `bien` khi «Xem dòng ↓» không còn thấy dòng. */
export const CAU_KHONG_THAY_DONG = "Không thấy mục này trên trang — tải lại trang.";
/** §3.3: dòng thắng ở bậc 10–12 là cấp riêng của đối tác đang tra, nên đứng ở chi tiết cấp (thẻ «Các cấp đại lý») kèm câu này sau tên cấp. */
export const CAU_CAP_RIENG_DANG_TRA = "— cấp riêng của đối tác đang tra";

// §3.1 đối tượng → việc làm được; §3.2 thứ tự trong menu «⋯»
/** «XOA» (ADR-0238 Phần 3, Task 5a): đưa dòng mức đã ngừng / đã huỷ vào dữ liệu đã xoá — chỉ khi nơi gọi truyền cờ `xoa` (bảng nhập không truyền). */
export type Viec = "DOI" | "SUA" | "NGUNG" | "XOA";
function viecChung(d: { tuNgay: string; denNgay: string | null; conHieuLuc: boolean; daHuy?: boolean }, homNay: string, coDoi: boolean, sua: boolean): Viec[] {
  const dn = nutDoiNgung(d, homNay).hien;
  const ra: Viec[] = [];
  if (dn && coDoi) ra.push("DOI");
  if (sua && nutSua(d, homNay)) ra.push("SUA");
  if (dn) ra.push("NGUNG");
  return ra;
}
/**
 * Việc của một dòng mức. Cấp đang khoá (`capDangBat === false`): «Đổi» và «Sửa» đều chèn dòng mới nên ẩn, chỉ còn «Ngừng» (§3.1 «Cấp đang khoá»).
 * `xoa` (ADR-0238 Phần 3): người xem xoá được mức (`quyenXoaCauHinhHoaHong`) ⇒ dòng ĐÃ NGỪNG hoặc ĐÃ HUỶ có thêm «Xoá» — cùng điều kiện máy chủ (`mucDaNgungHoacHuy`: ngày cuối
 * trước hôm nay, hoặc đã huỷ; dòng kết thúc hôm nay còn áp nên không), kể cả dòng của cấp đang khoá (xoá không chèn dòng mới).
 */
export function viecDongMuc(d: CommissionRuleDto, v: { homNay: string; capDangBat: boolean | null; ghi: boolean; sua: boolean; xoa?: boolean }): Viec[] {
  if (!v.ghi) return [];
  const ra = viecChung(d, v.homNay, true, v.sua);
  const theoCap = v.capDangBat === false ? ra.filter((x) => x === "NGUNG") : ra;
  const tt = trangThaiDong(d, v.homNay);
  return v.xoa === true && (tt === "DA_DONG" || tt === "DA_HUY") ? [...theoCap, "XOA"] : theoCap;
}
/** Việc của một lần xếp loại hoặc cấp riêng (`coDoi: true` từ ADR-0151). Không lọc theo cấp khoá: chuyển sang cấp khác vẫn được. */
export function viecLanGan(g: { tuNgay: string; denNgay: string | null; conHieuLuc: boolean; daHuy?: boolean }, v: { homNay: string; ghi: boolean; sua: boolean; coDoi: boolean }): Viec[] {
  return v.ghi ? viecChung(g, v.homNay, v.coDoi, v.sua) : [];
}
/** Khổ điện thoại: «Đổi» đứng đầu; các việc còn lại giữ thứ tự. */
export const thuTuMenu = (viec: readonly Viec[], dienThoai: boolean): Viec[] => (dienThoai && viec.includes("DOI") ? ["DOI", ...viec.filter((x) => x !== "DOI")] : [...viec]);

// Thẻ đang mở của trang; giá trị cũ hay lạ trong sessionStorage («ap-dung», «thiet-lap», rác, null) mở thẻ «Các cấp đại lý».
// Trang chỉ còn hai thẻ: «doi-tac» (thẻ «Riêng từng đối tác» cũ, nay là khối con của thẻ vai) mở thẻ «loai».
export type TheHoaHong = "cap" | "loai";
export const docThe = (gia: string | null): TheHoaHong => (gia === "loai" || gia === "doi-tac" ? "loai" : "cap");

/** §3.3 «Xem dòng ↓»: dòng thắng nằm ở thẻ nào và tìm bằng gì. Bậc 1–6 ⇒ «loai» (bậc 1–3 là mức riêng của đối tác, ở khối «Người có cấp riêng» của thẻ vai; 4–6 là mức của vai), 7–12 ⇒ «cap» (10–12 là cấp riêng của đối tác). Null khi kết quả không phải SET (không có dòng để xem). */
export function theChoKetQua(k: ThuTraResponse["ketQua"]): { the: TheHoaHong; dongId: string; doiTuong: CommissionRuleDto["doiTuong"]; capRieng: boolean } | null {
  if (k.trangThai !== "SET") return null;
  const the: TheHoaHong = k.bac <= 6 ? "loai" : "cap";
  return { the, dongId: k.muc.id, doiTuong: k.muc.doiTuong, capRieng: k.bac >= 10 };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------------
// Thẻ «Các cấp đại lý» (đặc tả hoa-hong-cap-dai-ly §3, Q-4, Q-6, §5.4): ma trận, bảng «Mức của cấp», đếm, nhãn việc. Không suy con số: ô chỉ là dòng có thật của đúng phạm vi đó.

/**
 * Một ô ma trận: nhãn các dòng đang áp và sắp áp của cấp ở đúng phạm vi đó; null ⇒ «—» (không kế thừa từ phạm vi rộng hơn — quyết định 2). `dong` là CHÍNH các dòng đó (cùng bộ lọc
 * `conApHoacSap`, nên dòng đã ngừng, đã huỷ không bao giờ có nút) để bảng nhập (ADR-0161 Đ1) mở Đổi, Sửa, Ngừng cho từng dòng; ô trống thì rỗng.
 */
export interface OMaTran { nhan: string[] | null; dong: CommissionRuleDto[] }
/** Hàng của bảng: `unit`, `gia` chỉ có ở hàng dịch vụ còn trong danh mục; `groupCode` là nhóm của hàng (hàng nhóm: chính nó; hàng dịch vụ: nhóm của dịch vụ; hàng «Mọi dịch vụ» và mã lạ: null). */
export type HangMaTran = { phamVi: "ALL" | "GROUP" | "SERVICE"; code: string | null; ten: string; unit: string | null; gia: GiaBanLe | null; groupCode: string | null; o: OMaTran[] };

/**
 * Ma trận cấp × dịch vụ. Cột: các cấp, xếp theo tên (so số tự nhiên: «Cấp 2» trước «Cấp 10»). Hàng: «Mọi dịch vụ» luôn có; rồi MỌI hàng nhóm (thứ tự danh mục), rồi MỌI hàng dịch vụ (thứ tự danh mục)
 * — kể cả hàng chưa cấp nào có dòng, vì đó là chỗ Kế toán nhập (ADR-0161 Đ1; trước đây chỉ giữ hàng đã có mức). Dòng trỏ nhóm/dịch vụ không còn trong danh mục vẫn có hàng (tên = mã, như `nhanPhamVi`),
 * đứng cuối khối của nó. Ô khớp ĐÚNG phạm vi (mã nhóm cho GROUP, mã dịch vụ cho SERVICE), không dùng luật khớp rộng; dòng sắp áp kèm «từ <ngày>»; dòng đã ngừng, đã huỷ bỏ.
 */
export function maTranCap(v: {
  muc: readonly MucTaDto[];
  dichVu: readonly { code: string; name: string; groupCode: string | null; unit: string; gia: GiaBanLe }[];
  nhom: readonly { code: string; name: string }[];
  homNay: string;
}): {
  cot: { code: string; ten: string; dangBat: boolean }[];
  hang: HangMaTran[];
} {
  const cap = [...v.muc].sort((a, b) => a.ten.localeCompare(b.ten, "vi", { numeric: true }));
  const dongCon = cap.map((m) => m.dong.filter((r) => conApHoacSap(r, v.homNay)));
  // Ô của hàng MỘT dịch vụ tính theo lượt ghi «/lượt»; hàng nhóm, «Mọi dịch vụ» (unit null) giữ «/khách».
  const nhanDongO = (r: CommissionRuleDto, unit: string | null): string => {
    const muc = nhanMucTheoDonVi(r, cachGhiTien({ phamVi: r.phamVi, unit }).donVi);
    return trangThaiDong(r, v.homNay) === "SAP_AP" ? `${muc} từ ${ngayVN(r.tuNgay)}` : muc;
  };
  const khop = (pv: HangMaTran["phamVi"], code: string | null) => (r: CommissionRuleDto): boolean =>
    r.phamVi === pv && (pv === "ALL" || (pv === "GROUP" ? r.groupCode === code : r.catalogCode === code));
  const dungHang = (pv: HangMaTran["phamVi"], code: string | null, ten: string, them: { unit: string | null; gia: GiaBanLe | null; groupCode: string | null }): HangMaTran => ({
    phamVi: pv,
    code,
    ten,
    ...them,
    o: dongCon.map((ds) => {
      const dong = ds.filter(khop(pv, code));
      return { nhan: dong.length > 0 ? dong.map((r) => nhanDongO(r, them.unit)) : null, dong };
    }),
  });
  const maTrongDong = (pv: "GROUP" | "SERVICE"): string[] => [...new Set(dongCon.flat().filter((r) => r.phamVi === pv).map((r) => (pv === "GROUP" ? r.groupCode : r.catalogCode)).filter((c): c is string => c !== null))];
  const tenNhom = new Map(v.nhom.map((g) => [g.code, g.name]));
  const dvTheoMa = new Map(v.dichVu.map((s) => [s.code, s]));
  const maNhom = [...v.nhom.map((g) => g.code), ...maTrongDong("GROUP").filter((c) => !tenNhom.has(c))];
  const maDv = [...v.dichVu.map((s) => s.code), ...maTrongDong("SERVICE").filter((c) => !dvTheoMa.has(c))];
  return {
    cot: cap.map((m) => ({ code: m.code, ten: m.ten, dangBat: m.dangBat })),
    hang: [
      dungHang("ALL", null, "Mọi dịch vụ", { unit: null, gia: null, groupCode: null }),
      ...maNhom.map((c) => dungHang("GROUP", c, `Nhóm ${tenNhom.get(c) ?? c}`, { unit: null, gia: null, groupCode: c })),
      ...maDv.map((c) => {
        const s = dvTheoMa.get(c);
        return dungHang("SERVICE", c, s?.name ?? c, { unit: s?.unit ?? null, gia: s?.gia ?? null, groupCode: s?.groupCode ?? null });
      }),
    ],
  };
}

/**
 * Lọc hàng của bảng nhập, chỉ trên máy (không gọi máy chủ): ô tìm (tên và mã, không phân biệt dấu nhờ `chuan` của nơi gọi), nhóm (giữ hàng nhóm đó và dịch vụ của nó, bỏ «Mọi dịch vụ»),
 * «Còn thiếu mức» (chỉ hàng DỊCH VỤ nằm trong `thieu` — hợp của `dichVuThieuCuaCap` trên mọi cấp đang bật; ẩn «Mọi dịch vụ», hàng nhóm và dịch vụ đã đủ). Ba bộ lọc là «và». Giữ thứ tự hàng.
 */
export function locHangMaTran(hang: readonly HangMaTran[], bo: { tim: string; nhom: string | null; chiThieu: boolean }, v: { thieu: ReadonlySet<string>; chuan: (s: string) => string }): HangMaTran[] {
  const q = v.chuan(bo.tim);
  return hang.filter((x) => {
    if (bo.chiThieu && !(x.phamVi === "SERVICE" && x.code !== null && v.thieu.has(x.code))) return false;
    if (bo.nhom !== null && x.groupCode !== bo.nhom) return false;
    return q === "" || v.chuan(`${x.ten} ${x.code ?? ""}`).includes(q);
  });
}

/** Cột «Giá bán lẻ» của bảng nhập: theo người một dòng mỗi loại có giá («Người lớn 1.050.000đ»; 0đ là có giá), theo lượt «1.000.000đ/lượt»; chưa có giá, hàng nhóm, đơn vị chưa hỗ trợ ⇒ rỗng. */
export function nhanGiaBanLe(gia: GiaBanLe | null, unit: string | null): string[] {
  if (gia === null || unit === null) return [];
  const dv = parseUnit(unit);
  if (dv.kind === "unknown") return [];
  if (dv.kind === "group") return gia.adult === null ? [] : [`${nhanDong(gia.adult)}đ/lượt`];
  return ([["Người lớn", gia.adult], ["Trẻ em", gia.child], ["Người cao tuổi", gia.senior]] as const).flatMap(([ten, g]) => (g === null ? [] : [`${ten} ${nhanDong(g)}đ`]));
}

/**
 * Giá đại lý XEM TRƯỚC trong hộp nhập (ADR-0161 Đ2): với mức đang gõ, từng loại khách có giá bán lẻ ra bao nhiêu. Hoa hồng của từng loại đi qua `hoaHongDong` (một công thức, làm tròn nửa lên); giá đại lý là thành tiền
 * trừ hoa hồng, như `tinhDongDoiTac`. Loại có hoa hồng LỚN HƠN giá (`dongVuotThanhTien`) ghi «vượt giá bán», không bao giờ có số âm. Theo người: «Mọi khách như nhau» (`theoLoai` null) trừ cùng một số cho mọi loại có giá,
 * «Riêng từng loại» trừ số của đúng loại; loại chưa có giá bị bỏ. Dịch vụ tính theo lượt: chỉ số người lớn và giá mỗi lượt, nhãn «mỗi lượt» (đúng `hoaHongTheoLuot`), số theo loại bị bỏ qua. Chưa gõ số, đơn vị chưa hỗ trợ,
 * chưa có giá nào ⇒ null. Chỉ để XEM; máy chủ mới là nơi quyết (không chặn gì ở đây).
 */
export function cauXemTruocGiaDaiLy(v: {
  unit: string;
  gia: GiaBanLe;
  kieu: "RATE" | "PER_PAX";
  tyLeBp: number | null;
  moiKhach: number | null;
  theoLoai: { treEm: number; nguoiCaoTuoi: number } | null;
}): string | null {
  const dv = parseUnit(v.unit);
  if (dv.kind === "unknown") return null;
  if (v.kieu === "RATE" ? v.tyLeBp === null : v.moiKhach === null) return null;
  const mot = (gia: number, tien: number | null): string => {
    const hoaHong = hoaHongDong({ kind: v.kieu, rateBp: v.tyLeBp, perPaxAmount: tien, thanhTien: gia, soKhachTinh: 1 });
    return dongVuotThanhTien({ hoaHong, thanhTien: gia }) ? "vượt giá bán" : `${nhanDong(gia - hoaHong)}đ`;
  };
  const dong: [string, number | null, number | null][] =
    dv.kind === "group"
      ? [["mỗi lượt", v.gia.adult, v.moiKhach]]
      : [["người lớn", v.gia.adult, v.moiKhach], ["trẻ em", v.gia.child, v.theoLoai ? v.theoLoai.treEm : v.moiKhach], ["người cao tuổi", v.gia.senior, v.theoLoai ? v.theoLoai.nguoiCaoTuoi : v.moiKhach]];
  const phan = dong.flatMap(([loai, gia, tien]) => (gia === null ? [] : [`${loai} ${mot(gia, tien)}`]));
  return phan.length === 0 ? null : `Giá đại lý xem trước: ${phan.join(" · ")}`;
}

// ADR-0161 Đ2: bốn trục độc lập; «Tính bằng» và «Áp cho» là tập đóng (mỗi giá trị là một công thức). Chữ đúng từng chữ theo kế hoạch.
export const NHAN_TINH_BANG = "Tính bằng";
export const NHAN_AP_CHO = "Áp cho";
export const TINH_BANG_PHAN_TRAM = "Phần trăm";
export const TINH_BANG_SO_TIEN = "Số tiền";
export const AP_CHO_CHUNG = "Mọi khách như nhau";
export const AP_CHO_THEO_LOAI = "Riêng từng loại khách";
/** Câu nhắc giới hạn nhập đang áp (hộp Thêm / Đổi / Sửa): hộp báo sớm, máy chủ vẫn kiểm lại và có thể đã đổi số (Toàn quyền vừa sửa). */
export const cauGioiHanDangAp = (gh: { tranTyLeBp: number; buocTien: number }): string =>
  `Giới hạn đang áp: phần trăm không quá ${nhanTyLeBp(gh.tranTyLeBp)}; số tiền chia hết cho ${nhanDong(gh.buocTien)}đ (không trả thì gõ 0).`;
// Chữ của bảng nhập cấp × dịch vụ (ADR-0161 Đ1): thanh lọc, cột giá bán lẻ.
export const NHAN_GIA_BAN_LE = "Giá bán lẻ";
export const NHAN_TIM_HANG = "Tìm dịch vụ hoặc nhóm";
export const NHAN_LOC_NHOM = "Lọc theo nhóm";
export const NHAN_TAT_CA_NHOM = "Tất cả nhóm";
export const NHAN_CON_THIEU = "Còn thiếu mức";
/** Chú thích của ô «Còn thiếu mức» khi không tải được danh mục dịch vụ (không biết dịch vụ nào thiếu thì không lọc, như dải cảnh báo). */
export const CAU_CON_THIEU_CHUA_KIEM = "Chưa kiểm được vì không tải được danh mục dịch vụ.";
export const CAU_CHUA_CO_GIA = "Chưa có giá";
/** Dòng đếm dưới bộ lọc của bảng nhập, để người dùng đọc màn hình biết lọc ra bao nhiêu hàng. */
export const cauDemHangMaTran = (hien: number, tong: number): string => `Hiện ${hien} trong ${tong} hàng.`;
/**
 * Tiêu điểm sau khi ghi một ô của bảng nhập (ADR-0161 Đ1; Review Focus: nhập liên tiếp nhiều ô). Ô vừa bấm biến khỏi bảng (bộ lọc «Còn thiếu mức» đang bật, hàng vừa đủ mức) thì
 * tiêu điểm sang ô TRỐNG kế tiếp: ô trống đầu tiên còn trong bảng mới, xét theo thứ tự ô của bảng CŨ kể từ sau ô vừa bấm (hàng rồi tới cột). Không có thì `null` (giao diện đưa về ô Tìm).
 * `thuTuCu` = khoá `data-o` các ô của bảng cũ theo thứ tự trên màn; `conTrong` = khoá các ô trống bấm được của bảng mới.
 */
export function oTrongKeTiep(thuTuCu: readonly string[], vuaBam: string, conTrong: ReadonlySet<string>): string | null {
  const i = thuTuCu.indexOf(vuaBam);
  if (i === -1) return null;
  for (let k = i + 1; k < thuTuCu.length; k++) if (conTrong.has(thuTuCu[k]!)) return thuTuCu[k]!;
  return null;
}

/**
 * Cột của bảng «Mức của cấp»: «Tính bằng» (Phần trăm | Số tiền), «Áp cho» (Mọi khách như nhau | Riêng từng loại khách; phần trăm luôn «Mọi khách như nhau»), rồi mức người lớn (hoặc phần trăm) · trẻ em · người cao tuổi.
 * Không khai theo loại khách ⇒ hai cột sau «—» (không chép số người lớn sang). ADR-0161 Đ2: hai chữ thay cho «Cách tính».
 */
export function cotMucCap(r: Pick<CommissionRuleDto, "kieu" | "tyLeBp" | "moiKhach" | "theoLoai">): { tinhBang: string; apCho: string; nguoiLon: string; treEm: string; nguoiCaoTuoi: string } {
  if (r.kieu === "RATE") return { tinhBang: TINH_BANG_PHAN_TRAM, apCho: AP_CHO_CHUNG, nguoiLon: nhanTyLeBp(r.tyLeBp ?? 0), treEm: "—", nguoiCaoTuoi: "—" };
  const tien = (n: number): string => `${nhanDong(n)}đ`;
  return {
    tinhBang: TINH_BANG_SO_TIEN,
    apCho: r.theoLoai ? AP_CHO_THEO_LOAI : AP_CHO_CHUNG,
    nguoiLon: tien(r.moiKhach ?? 0),
    treEm: r.theoLoai ? tien(r.theoLoai.treEm) : "—",
    nguoiCaoTuoi: r.theoLoai ? tien(r.theoLoai.nguoiCaoTuoi) : "—",
  };
}

/** Đếm theo một cấp: số loại đang theo cấp hôm nay (lần xếp còn hiệu lực) và số đối tác có cấp riêng này hôm nay (`ganRieng` gồm cả lần sắp áp; chỉ đếm lần đã bắt đầu). */
export function demTheoCap(m: Pick<MucTaDto, "code" | "gan">, ganRieng: readonly GanRiengDto[], homNay: string): { loai: number; doiTac: number } {
  return {
    loai: m.gan.filter((g) => trangThaiDong(g, homNay) === "DANG_AP").length,
    doiTac: ganRieng.filter((g) => g.muc === m.code && g.tuNgay <= homNay && (g.denNgay === null || g.denNgay >= homNay)).length,
  };
}
export const cauDemCap = (n: { loai: number; doiTac: number }): string => `Đang áp dụng cho ${n.loai} vai trò và ${n.doiTac} đối tác có cấp riêng.`;

/** Nhãn một việc (§3.1): dòng mức «Đổi» · «Sửa» · «Ngừng»; lần xếp loại vào cấp «Đổi cấp» · «Sửa» · «Thôi theo cấp này» (Q-12). */
export const nhanViec = (v: Viec, doiTuong: "dong" | "gan"): string =>
  v === "XOA" ? "Xoá" : v === "SUA" ? "Sửa chỗ nhập sai" : doiTuong === "dong" ? (v === "DOI" ? "Đặt mức mới từ ngày…" : "Ngừng áp dụng mức này") : v === "DOI" ? "Đổi cấp" : "Thôi theo cấp này";
/** `aria-label` của nút «⋯» (§3.2). */
export const nhanViecKhac = (tenDong: string): string => `Thao tác khác: ${tenDong}`;
export const CAU_DA_KHOA_CAP = "Đã khoá cấp.";
export const CAU_DA_MO_LAI_CAP = "Đã mở lại cấp.";
/** Chữ nhỏ cạnh tên cấp đã khoá ở đầu cột ma trận (huy hiệu đầy đủ `NHAN_CAP_DA_KHOA` ở chi tiết cấp). */
export const NHAN_CAP_KHOA_NGAN = "Đã khoá";
export const CAU_CAP_CHUA_AP_LOAI = "Cấp này chưa áp dụng cho vai trò nào.";

// §4.2 huy hiệu phủ mức của một loại ở thẻ «Loại đối tác»; CHUA_KIEM không có huy hiệu. Hình đi kèm do giao diện chọn theo tông.
export function huyHieuPhu(kq: KetQuaPhu): { tong: "xam" | "la" | "do" | "cat"; chu: string } | null {
  switch (kq.kieu) {
    case "TAT":
      return { tong: "xam", chu: NHAN_LOAI_DA_TAT };
    case "DU":
      return { tong: "la", chu: NHAN_TRANG_THAI.DANG_AP };
    case "KHONG_CO":
      return { tong: "do", chu: NHAN_CHUA_CO_MUC };
    case "THIEU":
      return { tong: "cat", chu: `Thiếu mức ${kq.thieu.length} dịch vụ` };
    case "CHUA_KIEM":
      return null;
  }
}
/** Phụ chú §4.2 dưới tên loại khi có dòng hay lần xếp của loại sắp áp; không đổi kết quả. */
export const cauSapApLoai = (tuNgay: string): string => `Có thay đổi sắp áp dụng từ ${ngayVN(tuNgay)}`;

// Thẻ «Loại đối tác» (Task 9)
export const CAU_XEP_LOAI = "Xếp một đối tác vào vai trò: làm ở hồ sơ của đối tác trong Danh bạ (Quản trị, Quản trị hệ thống).";
export const CAU_LOAI_CHUA_THEO_CAP = "Chưa theo cấp độ đại lý nào";
export const CAU_LOAI_CHUA_CO_MUC_RIENG = "Vai trò này chưa có mức riêng.";
export const cauLoaiTheoCap = (tenCap: string, tuNgay: string): string => `Đang theo cấp ${tenCap} · áp dụng từ ${ngayVN(tuNgay)}`;

// Hộp «Đổi cấp» (loại) và «Đổi cấp riêng» (đối tác) dùng chung: chữ ở đây, web/ chỉ dựng ô.
export const TIEU_DE_DOI_CAP_RIENG = "Đổi cấp riêng";
export const NHAN_CAP_MOI = "Cấp mới";
export const NHAN_TU_NGAY = "Từ ngày";
export const CAU_CHON_NGAY_BAT_DAU = "Chọn ngày bắt đầu.";
/** Câu dưới ô «Từ»: cấp cũ ngừng đến hết ngày trước ngày bắt đầu; ngày chưa hợp lệ thì để trống. */
export const cauCapCuSeNgung = (tenCapCu: string, tuNgay: string): string =>
  /^\d{4}-\d{2}-\d{2}$/.test(tuNgay) ? `Cấp cũ ${tenCapCu} sẽ ngừng, đến hết ${ngayDayDu(addDays(tuNgay, -1))}.` : "";

/**
 * ADR-0250 «Chữ trên màn» câu 3: câu nhắc ở màn Cấp độ đại lý khi máy chủ báo `nhacNguoiMuaMoi` (loại người mua mới chưa gán cấp, hoặc cấp chưa có mức «mọi dịch vụ»). `ten` = tên HIỆN
 * TẠI của loại (đổi tên được — ADR-0250 Đ1); câu đã duyệt dùng tên gieo «Khách lẻ». Chữ «Loại» đầu câu đã duyệt thay bằng «Vai trò» theo bảng từ (trang Hoa hồng: «loại» = «vai trò»,
 * chủ 2026-11-01) — cùng cách phán quyết B3-R17.
 */
export const cauNhacNguoiMuaMoi = (ten: string): string =>
  `Vai trò «${ten}» chưa được gán cấp, hoặc cấp của nó chưa có mức cho mọi dịch vụ. Đơn của người mua mới sẽ bị giữ ở bước «Đối tác đã trả đủ».`;
