// Router tối giản cho Worker (không thư viện). Module khai route: phương thức + đường dẫn + mức truy cập; router lo phần chung:
// khớp đường dẫn, 401/403/404/405 thống nhất, chặn ghi cross-site (CSRF), bắt lỗi toàn cục → 500 JSON có requestId.
// Router KHÔNG import module nào: cách xác định "ai đang đăng nhập" do gốc lắp ráp (src/index.ts) truyền vào.
import type { DanhMucTraSauDichVu, StaffProfile } from "./contracts";
import type { ThayDoiDon, TrangThaiPhuTrach } from "./bang-tin.ts";
import { NGUONG_MAC_DINH } from "./giay-to-hien-thi.ts";
import { error, json } from "./http.ts";
import { cauLoiHeThong } from "./trang-thai-he-thong-chu.ts";
import { bocDb } from "./lan-gui-boc.ts";
import { HEADER_PHAT_LAI, HEADER_VE, ketQuaDeLuu, kiemKhoa, phanLoai, thanPhatLai, type DongVe } from "./lan-gui-luat.ts";
import { laMienLanGui } from "./lan-gui-mien.ts";
import type { SoDong } from "./xoa-han-sql.ts";
import type { MocToiThieu } from "./moc-toi-thieu.ts";
import type { LoDuyetDangKyRa, LoDuyetDangKyVao } from "./dang-ky-duyet.ts";
/**
 * Lô Xoá / Khôi phục TÀI KHOẢN đã dựng sẵn (chưa chạy) cho lô ghép «phiếu đăng ký đã có tài khoản» (ADR-0264 Đ2 mục 4, 6). Gốc lắp ráp dựng từ ĐÚNG hàm của accounts (`dungLoXoaTaiKhoan`,
 * `dungLoKhoiPhucTaiKhoan`) rồi tiêm qua ctx — dang-ky không import accounts. `loi` = câu trả lời từ chối (403 / 404 / 409 / 503) trước khi ghi dòng nào.
 */
export type LoTaiKhoanChoPhieu = { loi: Response } | { statements: D1PreparedStatement[]; dichLoi: (e: unknown) => Promise<Response | null> };
import type { CauCocXacNhan, ChanKhaiLai, VaoCauCoc } from "./dat-coc-kieu.ts";
import type { KetQuaPhiSo, VaoPhiSo } from "./phi-don-so-kieu.ts";
import type { HoiTraSau, KetQuaKiemTraSau } from "./tra-sau.ts";
import type { CongNoDoiTac } from "./cong-no-dai-ly.ts";
import type { DonDuVe, KetQuaKiemDuyet } from "./duyet-tra-sau.ts";
import type { NguonVe } from "./nguon-ve.ts";
import { dongBoDiThang, type DongBoTheoDon, type VaoDongBoTheoDon } from "./dong-bo-chuyen.ts";
import type { ChuyenChoTin, HoiChuyenChoTin } from "./tin-chuyen.ts";
import type { DongPhieuDangKy } from "./thong-bao.ts";
import type { KetQuaLoiMoi, KhungGioHanhChinh } from "./ban-hang-phu-trach.ts";
import { canAccessOrders, isOffice, passesAccountsGate, passesAdminGate, type PermissionCode } from "./permissions.ts";
import { quyenThat } from "./xem-nhu-vai.ts";
import { CAU_DA_XOA, HTTP_DA_XOA, MA_DA_XOA } from "./thung-rac.ts";
import { CAU_CHUA_KIEM_HO_SO, CAU_CHUA_KIEM_TAI_KHOAN, type VuongXoa } from "./thung-rac-ho-so.ts";
import type { LoaiXoaHan } from "./xoa-han-loai.ts";
import type { PhanMotLoai } from "./xoa-han-loai-sql.ts";
import { CAU_CHUA_KIEM_CAU_HINH, type LoaiCauHinhXoa } from "./thung-rac-cau-hinh.ts";
import type { TruongDaGiai } from "./ui-truong.ts";
import { chonTuCach, type KetQuaChonTuCach, type TuCachDong } from "./booker.ts";

/** ADR-0288: phần «Xoá hẳn» đơn của mọi module khác orders, do gốc lắp ráp ghép (`lapRapXoaHan` ở src/index.ts). Hàm đọc lỗi thì NÉM: route không xoá khi chưa đọc được. */
export interface XoaHanCtx {
  tomTatTien: (orderId: string) => Promise<{ coDongTien: boolean; daThu: number; soHoaDon: string[]; thangDaKhoa: string[] }>;
  /** Mã nội bộ các đơn KHÁC có tiền chuyển qua lại với đơn này. */
  donDinhTien: (orderId: string) => Promise<string[]>;
  /** Số dòng theo bảng của đơn, một phần tử cho mỗi module (đúng thứ tự mà `gac` nhận lại). */
  dem: (orderId: string) => Promise<SoDong[]>;
  gac: (orderId: string, soDong: readonly SoDong[]) => D1PreparedStatement[];
  xoa: (v: { ids: readonly string[]; at: string; by: string }) => D1PreparedStatement[];
  /** `null` = đúng PIN; ngược lại là phản hồi từ chối (401 sai, 429 quá số lần). */
  kiemPin: (pin: string) => Promise<Response | null>;
  donTep: () => Promise<void>;
}
/** ADR-0291: «Xoá hẳn» từng loại (mọi loại trừ đơn) — phần của mọi module, ghép ở `lapRapXoaHanLoai` ở src/index.ts. */
export interface XoaHanLoaiCtx {
  /** Phần của các module có dữ liệu của loại này, đúng thứ tự chạy trong lô (module chủ cuối cùng). */
  phan: (loai: LoaiXoaHan) => readonly PhanMotLoai[];
  /** Hồ sơ của người có tài khoản: `XOA_HAN_NGUOI_CO_TAI_KHOAN` (khung thử tiêm `true` để thử trạng thái mở). */
  moNguoi: boolean;
  kiemPin: (pin: string) => Promise<Response | null>;
  donTep: () => Promise<void>;
}
/**
 * public: không cần đăng nhập; staff: mọi tài khoản đăng nhập; office: nhân sự văn phòng (mọi quyền trừ chỉ-FIELD — ADR-0007); orders: văn phòng HOẶC Đối tác (ADR-0014);
 * admin: quyền ADMIN/SUPER_ADMIN; accounts: Quản lý tài khoản — ADMIN/SUPER_ADMIN/HR (ADR-0071, ACCOUNTS_GATE).
 */
export type Access = "public" | "staff" | "office" | "orders" | "admin" | "accounts";

/** Tóm tắt một tài khoản cho xác minh phiếu tự khai (ADR-0125): chỉ khoá + quyền + trạng thái + hồ sơ gắn. */
export interface TaiKhoanXacMinh { id: string; permissions: readonly PermissionCode[]; active: boolean; partyId: string | null }

/** ADR-0013 điều 4: hồ sơ có gắn tài khoản không, và người đang đăng nhập có quản được tài khoản đó không (luật cấp bậc ADR-0014 điều 8, module `staff` tính). */
/** `vaiAn` (ADR-0044): tài khoản gắn hồ sơ đang giữ Toàn quyền — vai ẩn; người xem không giữ Toàn quyền chỉ thấy vai đang mở của hồ sơ đó. */
/**
 * `coQuyenNoiBo` (ADR-0117 điều 4, vế 3 của luật «nội bộ»): tài khoản gắn hồ sơ mang ít nhất một quyền không thuộc nhóm bên ngoài. Quy ước đọc:
 * `acc.linked && acc.coQuyenNoiBo !== false` = «có quyền nội bộ» (thiếu cờ ⇒ coi là nội bộ — siết). KHÔNG dùng `acc.linked` một mình (đếm cả tài khoản Đối tác).
 */
export type PartyAccountVerdict = { linked: false } | { linked: true; manageable: boolean; vaiAn?: boolean; coQuyenNoiBo?: boolean };

/**
 * Kết luận của `dispatch` về người mà người lập CHỌN làm người phụ trách ngay lúc lập đơn (ADR-0030 S20-4, ADR-0020 điều 1, Q-C). Đạt → `statements`
 * dựng các câu lệnh D1 (CHƯA chạy) cho MỘT lần thử của lô tạo đơn: nhận id đơn và mốc `at` của CHÍNH lần thử đó từ `createOrder` (id đơn đổi mỗi lần
 * thử lại khi trùng mã) — không tự đọc đồng hồ: dòng `HANDLE` mở và dòng nhật ký mang ĐÚNG mốc của dòng nhật ký `created` cùng lô. Không đạt → `message`
 * (lời báo cho người dùng, route trả 400 `invalid_assignee` và KHÔNG tạo đơn).
 */
/**
 * Việc đóng Bảng tin (+ tắt máy nhận thông báo) gửi cho hàm tiêm `dongBangTin`: theo tài khoản (khi tài khoản đổi — `tatThongBao` bắt buộc, ADR-0046), theo
 * PHIÊN (đăng nhập máy khác / mất miễn — ADR-0075 điều 6: tắt mọi máy trừ `giuPhien`), CHỈ các phiên đó (IT/Toàn quyền gỡ phiên — ADR-0075 điều 6b:
 * `chiPhien: true`, tắt đúng máy của các phiên đó), hoặc mọi kết nối (`"tat-ca"`, bật bảo trì).
 */
export type MucDongBangTin =
  | { staffId: string; tatThongBao: boolean }
  | { staffId: string; sessionIds: string[]; giuPhien: string | null }
  | { staffId: string; sessionIds: string[]; chiPhien: true }
  // ADR-0085 Q3: Toàn quyền LƯU CHÍNH SÁCH làm nhiều tài khoản mất nhiều máy — MỘT lời gọi cho cả danh sách phiên vừa kết thúc (không một staffId nào):
  // đóng Bảng tin của đúng các phiên đó + tắt CHỈ đăng ký mang đúng các phiên đó (lý do mat-mien). Khoá `phienKetThuc` riêng để nhánh cũ không bắt nhầm.
  | { phienKetThuc: string[] }
  | "tat-ca";
export type NewOrderHandler = { ok: true; statements: (orderId: string, at: string) => D1PreparedStatement[] } | { ok: false; message: string };

/**
 * GỘP HỒ SƠ (ADR-0068 Đ2, Đ6, Đ8) — phần của module KHÁC mà route gộp / nghi trùng của `parties` cần. `parties` không import orders / dispatch / van-chuyen /
 * billing / staff và không đọc bảng của chúng: gốc lắp ráp nối (khuôn `isAssigned`, `mocToiThieu`). Mỗi phương thức là MỘT truy vấn D1 (trừ `cauDoiDon`:
 * câu CHƯA chạy, route gộp đặt nó TRƯỚC câu lật hồ sơ phụ trong cùng `db.batch()`).
 */
export interface ViecCuaHoSo { phuTrachDon: number; laiChuyen: number; toLaiChuyen: number; chuXeChuyen: number; soXe: number }
/**
 * `maDoi` = mã các đơn sẽ đổi người đặt (nháp + đã xác nhận chưa giao) — route gộp nêu tên khi lô bị trigger tiền của đơn huỷ (ADR-0068 Đ1 bước 5).
 * `doi`, `giuDaGiao`, `giuDaHuy` đếm MỌI đơn, kể cả đơn ở Thùng rác: luật (giữ tên / chặn của phiếu xoá dữ liệu cá nhân) và nhật ký gộp dùng chúng, việc gộp cũng chạm cả đơn đã xoá.
 * `doiConSong`, `giuConSong` chỉ để HIỆN ở bảng xem trước gộp — bỏ đơn đã xoá (ADR-0238 Đ1; ADR-0165 Đ2 «số tính từ đơn thì lọc»). Không dùng hai số này cho luật.
 * `tienDoi` (ADR-0257 Đ5.6): số đơn sẽ đổi người đặt mà ĐÃ XÁC NHẬN (chưa giao) và là trả sau hoặc «Trả lúc check-in» — đúng tập trigger `orders_cho_hau_kiem_upd` xét khi hồ sơ
 * chính còn dấu chờ hậu kiểm (kể cả đơn đã xoá: câu đổi người đặt của lô chạm cả chúng).
 */
export interface DonCuaNguoiDatTom {
  doi: number; giuDaGiao: number; giuDaHuy: number; doiConSong: number; giuConSong: number; lechTien: string[]; maDoi: string[]; tienDoi: number;
  /** ADR-0283 Đ1 (lát L6): mã các đơn theo luật sổ mới sẽ đổi người đặt — hồ sơ chính phải là «đối tác trả phí» (`GopHoSoNoi.laDoiTacTraPhi`). */
  maSoMoi: string[];
}
/**
 * ADR-0155 C3 — việc dở khi gỡ vai được hưởng cuối cùng của hồ sơ chưa có tài khoản. `parties` không import orders / pricing: gốc lắp ráp nối (khuôn `GopHoSoNoi`).
 * `conVaiHuong` = trong `vaiConLai` (mã các vai còn mở sau khi gỡ) còn vai được hưởng hoa hồng. Đơn nháp riêng tư (ADR-0135 Đ1): CHỈ đếm (`donNhap`), mã đơn chỉ ra cho
 * đơn đang chờ xác nhận (`maDonChoXacNhan`, đã nằm trong tay người xét duyệt).
 */
/**
 * BÁN HÀNG PHỤ TRÁCH ĐƠN (ADR-0142) — hàm đọc và câu lệnh CHƯA CHẠY do `dispatch` công bố, gốc lắp ráp tiêm (`orders` không import `dispatch`, khuôn `isAssigned`,
 * `GopHoSoNoi`). Mỗi hàm đọc là MỘT truy vấn D1. Câu nối vào lô của `orders` mang `auditId` = id dòng nhật ký của lệnh đơn (gác «lệnh chính đã thắng»);
 * câu đi sau câu chính của `dispatch` gác bằng id dòng ô vừa mở. Ý nghĩa từng câu: xem `src/modules/dispatch/ban-hang.ts`.
 */
/**
 * Một lệnh báo Bảng tin / báo đẩy về đơn (`ctx.baoThayDoi`). Ngoài `orderId` + `thayDoi`: `handlerTruoc` (chỉ `PUT …/handler` truyền thật — xem `nhanSuKien`);
 * ADR-0142: `banHangTruoc` = Bán hàng phụ trách TRƯỚC khi Đổi (mã tài khoản, null = chưa ai) và `nguoiMoi` = người được mời mà người khác vừa nhận thay (route biết vì đọc lời mời TRƯỚC lô).
 * Gốc lắp ráp tự đọc Bán hàng phụ trách / lời mời HIỆN TẠI và tự thêm tin phụ («Chờ Bán hàng nhận», lời mời) — route chỉ gọi MỘT lần (hàng rào `bang-tin-guard.test.ts`).
 */
export interface BaoThayDoiDon { orderId: string; thayDoi: ThayDoiDon; handlerTruoc?: TrangThaiPhuTrach; banHangTruoc?: string | null; nguoiMoi?: string | null }

export interface BanHangNoi {
  laBanHangPhuTrach: (staffId: string, orderId: string) => Promise<boolean>;
  /** `ngung: true` = tài khoản lẽ ra mời được nhưng không còn hoạt động (ngưng / đã xoá) — chỉ khi đó route hỏi cổng tài khoản đã xoá (ADR-0238 Phần 2, đợt sửa cuối Task 7b mục 12). */
  kiemBanHangMoi: (staffId: string) => Promise<{ ok: true; partyId: string; name: string } | { ok: false; message: string; ngung?: true }>;
  /** Như `kiemBanHangMoi` nhưng đi từ HỒ SƠ (ý định mời ghi trên đơn là hồ sơ). */
  kiemBanHangMoiTheoHoSo: (partyId: string) => Promise<{ ok: true; partyId: string; name: string; staffId: string } | { ok: false; message: string }>;
  danhSachBanHangMoi: () => Promise<{ staffId: string; name: string }[]>;
  gioHanhChinh: () => Promise<KhungGioHanhChinh | null>;
  loiMoiMoCua: (orderId: string) => Promise<{ staffId: string | null; name: string; hanIso: string; xConHopLe: boolean } | null>;
  banHangCuaDon: (orderIds: readonly string[]) => Promise<Map<string, { staffId: string | null; name: string }>>;
  cauMoLoiMoi: (x: { orderId: string; inviteePartyId: string; invitedBy: string | null; at: string; hanIso: string; auditId: string }) => D1PreparedStatement;
  cauMoBanHangBatBuoc: (x: { id: string; orderId: string; partyId: string; actorId: string; at: string; auditId: string }) => D1PreparedStatement;
  cauKhepLoiMoiSauLenhDon: (x: { orderId: string; outcome: KetQuaLoiMoi; at: string; actorId: string; auditId: string }) => D1PreparedStatement;
  cauMoBanHangNeuTrong: (x: { id: string; orderId: string; partyId: string; actorId: string; at: string }) => D1PreparedStatement;
  cauKhepLoiMoiSauNhan: (x: { orderId: string; outcome: "NHAN" | "NGUOI_KHAC"; at: string; actorId: string; ownerRowId: string }) => D1PreparedStatement;
  cauTuChoiLoiMoi: (x: { orderId: string; inviteePartyId: string; at: string; actorId: string }) => D1PreparedStatement;
  cauDoiBanHang: (x: { orderId: string; partyIdCu: string | null; idMoi: string; partyIdMoi: string | null; actorId: string; at: string }) => D1PreparedStatement[];
}

/** Số đơn nháp của một người lập (chủ 2026-11-04: «Nêu tên người lập»); `ten` null = không rõ tên. */
export interface NguoiLapNhapTom { ten: string | null; ngung: boolean; so: number }
export interface ViecDoKhiThoiVai { conVaiHuong: boolean; donNhap: number; maDonChoXacNhan: string[]; nguoiLap: NguoiLapNhapTom[]; capRiengMo: boolean; mucRiengMo: boolean }
export interface GopHoSoNoi {
  viecCua: (partyId: string) => Promise<ViecCuaHoSo>;
  donNguoiDat: (partyId: string) => Promise<DonCuaNguoiDatTom>;
  /** ADR-0168 Đ2 mục 6: mã các đơn Trả sau còn nợ của hồ sơ — `orders` không biết nợ (billing tính), gốc lắp ráp điền. Tách khỏi `donNguoiDat` để hàng chờ phiếu xoá không tốn thêm truy vấn mỗi dòng. */
  /** BẮT BUỘC (ADR-0173 Đ3 mục 5, trang ghép (3)): không đọc được nợ thì hàm NÉM — mọi đường ngừng hồ sơ chặn theo (không đoán «hết nợ»). */
  conNoTraSau: (partyId: string) => Promise<string[]>;
  /** ADR-0188 mục 4(a): mã các đơn Trả sau ĐÃ XÁC NHẬN chưa huỷ (kể cả hết nợ) của hồ sơ đứng tên bên đặt — billing đọc, gốc lắp ráp điền. BẮT BUỘC: không đọc được thì NÉM. */
  donTraSauDaXacNhan: (partyId: string) => Promise<string[]>;
  /** ADR-0181 Đ2 (b): hồ sơ có dòng hạn mức Trả sau đang mở. BẮT BUỘC — không đọc được thì NÉM (route gỡ vai chặn, không bỏ qua bước đóng hạn mức). */
  coHanMucTraSauMo: (partyId: string) => Promise<boolean>;
  /** ADR-0181 Đ2 (b): câu chưa chạy của billing đóng hạn mức khi hồ sơ hết vai được hưởng — nối SAU câu đóng vai trong cùng `db.batch()`. Câu tự kiểm điều kiện. */
  cauDongHanMucKhiHetVai: (partyId: string, at: string, by: string) => D1PreparedStatement[];
  /** ADR-0283 Đ1: hồ sơ có là «đối tác trả phí» không — cùng vị từ với dấu luật sổ (`benDatHuong` của orders). */
  laDoiTacTraPhi: (partyId: string) => Promise<boolean>;
  cauDoiDon: (tuPartyId: string, sangPartyId: string, at: string) => D1PreparedStatement;
  soDongNo: (partyId: string) => Promise<number>;
  soDangNhap: () => Promise<{ partyId: string; phone: string }[]>;
}

/**
 * ADR-0148 Đ1 — câu hỏi «đã có bản chụp chưa» của route Sửa / Đổi / Ngừng ở trang Hoa hồng (kế hoạch 2026-10-29 Task 3, Q1). `MUC` = một dòng mức (bản chụp trỏ đúng mã dòng).
 * `GAN` = một gắn loại / gắn đối tác ↔ chính sách: bản chụp không ghi gắn nào đã dùng, nên hỏi «có bản chụp trỏ dòng mức của chính sách `tierCode`, ngày chụp trong [tu, den]»
 * (gắn đối tác: thêm người hưởng = hồ sơ) — thừa chứ không thiếu.
 */
export type HoiDaChup = { loai: "MUC"; ruleId: string } | { loai: "GAN"; tierCode: string; tu: string; den: string | null; partyId: string | null };

/** ADR-0213 Đ2.8: người quản lý có hiệu lực của một tổ chức (hồ sơ + tài khoản). */
export interface NguoiQuanLyHieuLuc { personPartyId: string; staffId: string }
/** ADR-0213 Đ2.6: kết luận «gắn được vào tổ chức» của một hồ sơ cá nhân. */
export type KetLuanGanToChuc = "DUOC" | "KHONG_TAI_KHOAN" | "KHONG_DOI_TAC" | "QUYEN_KHAC" | "NGUNG";

export interface Ctx<A extends Access = Access> {
  request: Request;
  env: Env;
  exec: ExecutionContext;
  url: URL;
  /** Tham số `:tên` trong đường dẫn, đã giải mã. */
  params: Record<string, string>;
  /** Nhân viên đang đăng nhập — luôn có với route "staff"/"admin". */
  staff: A extends "public" ? StaffProfile | null : StaffProfile;
  /** Mã phiên đăng nhập của request (dòng `aut_session`, ADR-0075) — có với mọi route cần đăng nhập; route công khai luôn `null` (router không đọc cookie ở đó). */
  sessionId: string | null;
  /**
   * Trạng thái chế độ bảo trì mà `currentStaff` đã đọc SONG SONG với phiên (nghiên cứu tốc độ 2026-10-02: bớt một chặng D1 ở mọi lời gọi). Router không biết
   * nghĩa của nó (module `maintenance` định kiểu) — chỉ chuyển từ `currentStaff` sang cổng bảo trì và sang handler (`/api/auth/me` dùng lại, khỏi hỏi lần hai).
   * `undefined` = chưa đọc (route công khai, hoặc `currentStaff` giả của bài kiểm) ⇒ nơi dùng tự đọc.
   */
  baoTri?: unknown;
  /**
   * Người đang đăng nhập có phải người phụ trách ĐANG MỞ của đơn `orderId` không — kết quả điền vào `can(staff, op, { ownerId, assigned })` cho các ô
   * `ownOrAssigned`/`assigned` (ADR-0007 điều 4(b), ADR-0009 điều 3). Do gốc lắp ráp tiêm (module `orders` không import `dispatch`). Là một HÀM (không phải giá trị
   * tính sẵn): MỖI LẦN GỌI là một truy vấn D1. Route phải truyền kết quả vào MỌI lời gọi `can()` có ô như vậy (quên là lặng lẽ tụt về `own`).
   * Bốn route của `orders` (GET/PUT đơn, PUT trip, POST status) gọi nó VÔ ĐIỀU KIỆN, song song với việc đọc đơn (`Promise.all`) — kể cả khi đơn không tồn tại hoặc
   * người dùng đằng nào cũng là người lập — chứ KHÔNG gọi lười sau khi biết cần. Chưa đăng nhập → false.
   */
  isAssigned: (orderId: string) => Promise<boolean>;
  /**
   * BÁN HÀNG PHỤ TRÁCH (ADR-0142): người đang đăng nhập có phải Bán hàng phụ trách ĐANG MỞ của đơn không — điền `assigned` cho năm ô danh sách trắng
   * (`QUYEN_DUOC_GIAO_BAN_HANG`). Một truy vấn mỗi lần gọi; chưa đăng nhập hoặc môi trường không tiêm (khung thử cũ) ⇒ false (từ chối, không đoán).
   */
  isSalesOwner: (orderId: string) => Promise<boolean>;
  /** Các hàm đọc / dựng câu còn lại của Bán hàng phụ trách (xem `BanHangNoi`), đã bọc `env` của lệnh. Môi trường không tiêm ⇒ ném lỗi khi gọi (không lặng lẽ bỏ lời mời). */
  banHang: BanHangNoi;
  /**
   * Người phụ trách do người lập CHỌN ngay lúc lập đơn (ADR-0030 S20-4, ADR-0020 điều 1, Q-C) — đơn mới KHÔNG BAO GIỜ tự gắn người lập; không chọn thì
   * route không gọi hàm này và đơn "chờ nhận". `dispatch` đọc tài khoản `staffId` và xét bằng CHÍNH luật người được giao (`checkAssignee`: đang hoạt
   * động, có hồ sơ, không phải tài khoản có quyền Đối tác, đủ cấp); đạt thì trả hàm dựng câu lệnh để gộp vào CÙNG `db.batch()` tạo đơn (xem
   * `NewOrderHandler` — mảng câu gồm dòng phụ trách, nhật ký và dòng sự kiện ASSIGN của ADR-0032; `orders` chỉ trải mảng, không đọc chỉ số). Quyền CHỌN
   * của người gọi (`dispatch.assign`) route tự hỏi TRƯỚC khi gọi. Do gốc lắp ráp tiêm; mỗi lần gọi là một truy vấn D1.
   * Chưa đăng nhập → không đạt, không truy vấn.
   */
  newOrderHandler: (staffId: string) => Promise<NewOrderHandler>;
  /**
   * Trong các đơn `orderIds`, đơn nào ĐANG có người phụ trách (ADR-0030 S20-13) — do gốc lắp ráp tiêm; `dispatch` trả lời. Module `orders` không import
   * `dispatch` và không đọc view `v_dsp_*` của nó (`src/architecture.test.ts` canh): cần biết đơn nào có người thì hỏi hàm này. KHÔNG phụ thuộc người
   * đang gọi (chỉ tra theo mã đơn nơi gọi đã có) — cả route công khai cũng nhận câu trả lời THẬT: trả tập rỗng ở đó sẽ là câu trả lời SAI ("không đơn nào
   * có người"), không phải từ chối. Mỗi lần gọi là MỘT truy vấn D1 với cả mảng id trong một tham số JSON (mảng rỗng: không truy vấn).
   */
  ordersWithHandler: (orderIds: readonly string[]) => Promise<Set<string>>;
  /**
   * Mọi đơn mà NGƯỜI ĐANG ĐĂNG NHẬP đang phụ trách (ADR-0030) — do gốc lắp ráp tiêm; id người lấy từ phiên, KHÔNG nhận tham số (route không hỏi được
   * thay người khác). Chưa đăng nhập → `[]` (không phụ trách gì), không truy vấn. Mỗi lần gọi là một truy vấn D1.
   */
  myHandledOrderIds: () => Promise<string[]>;
  /**
   * ADR-0013 điều 4 — do gốc lắp ráp tiêm (module `parties` không import `staff`). Mỗi lần gọi là 1–2 truy vấn D1.
   * Chưa đăng nhập → `{ linked: true, manageable: false }` (TỪ CHỐI; không được tụt về ô `party.write`).
   */
  partyAccount: (partyId: string) => Promise<PartyAccountVerdict>;
  /**
   * BẢNG TIN (ADR-0022) — báo một thay đổi đơn vừa xảy ra, để trạm (Durable Object) phát cho mọi kết nối đang mở liên quan. Kiểu `void`: route
   * KHÔNG `await` được (bắn-và-quên, DP-3) — router tự bọc `exec.waitUntil` + bắt lỗi, lỗi phát tin không bao giờ làm hỏng hay làm chậm thao tác
   * ghi. Route công khai (`staff` null, chưa đăng nhập) → no-op, không có ai "báo" thay mặt.
   */
  baoThayDoi: (e: BaoThayDoiDon) => void;
  /**
   * TIN CHUYẾN (ADR-0052 D6.3) — route van-chuyen báo "lệnh chuyến vừa ghi xong" SAU lô thành công; KHÔNG gọi khi 4xx hay lệnh lặp. Kiểu `void`: bắn-và-quên
   * (router bọc waitUntil + bắt lỗi → một dòng `bang_tin_loi` viec "bao_chuyen"). Gốc lắp ráp tự đọc hành động từ nhật ký theo `requestId` (không tin chữ route).
   */
  baoThayDoiChuyen: (e: { tripId: string; requestId: string }) => void;
  /**
   * BẢNG TIN — đóng các kết nối đang mở của một tài khoản (`{ staffId }`, khi tài khoản đó bị ngưng/đổi quyền/đổi SĐT/đổi PIN…) hoặc MỌI kết
   * nối (`"tat-ca"`, khi bật chế độ bảo trì). Không phụ thuộc người đang gọi (không cần ai đăng nhập) — bắn-và-quên như `baoThayDoi`.
   * `tatThongBao` (BẮT BUỘC, ADR-0046): có tắt luôn mọi máy nhận thông báo điện thoại của tài khoản không — `true` CHỈ cho thao tác bảo mật
   * (đổi/đặt lại PIN, gỡ Face ID, ngưng tài khoản, đổi SĐT đăng nhập); `false` cho đổi vai/quyền (người nhận tính lúc gửi theo quyền hiện tại).
   * Nhánh theo PHIÊN (ADR-0075 điều 6, chỉ route đăng nhập gọi): `{ staffId, sessionIds, giuPhien }` — đóng kết nối của đúng các phiên vừa bị thay và tắt
   * mọi máy nhận thông báo của `staffId` trừ máy mang phiên `giuPhien` (máy mới).
   * Nhánh CHỈ PHIÊN (ADR-0075 điều 6b, route gỡ phiên): `{ staffId, sessionIds, chiPhien: true }` — đóng kết nối và tắt máy nhận thông báo của ĐÚNG các
   * phiên đó; máy khác của tài khoản không đụng.
   */
  dongBangTin: (muc: MucDongBangTin) => void;
  /**
   * WEB PUSH (ADR-0036) — giao một danh sách địa chỉ nhận cho trạm `BangTin` chia lô ≤ 40 bằng báo thức (khi > 40 máy). Hàm tiêm để `thongbao` không
   * import `bangtin` (không nới ALLOWED_EDGES). Trả địa chỉ đã nhận 410 ở các lượt trước của trạm (người gọi đánh dấu hết hiệu lực). Không có trạm → `[]`.
   * Khác `baoThayDoi`: trả lời hứa — người gọi tự bọc `waitUntil` + bắt lỗi.
   */
  giaoLoDay: (ds: string[]) => Promise<string[]>;
  /**
   * MỐC TỐI THIỂU đang hiệu lực (ADR-0049 D2, kế hoạch I25) — do gốc lắp ráp tiêm (`van-chuyen.mocToiThieuHienHanh`; `orders` KHÔNG đọc bảng `vc_`, không
   * import `van-chuyen`). Mỗi lần gọi là MỘT truy vấn D1 — route gọi ĐÚNG MỘT lần mỗi request (TC-26). `null` = bảng chính sách rỗng HOẶC môi trường không
   * tiêm hàm (khung thử cố ý) → route CHẶN lệnh cần mốc (503 `moc_toi_thieu_chua_co`), KHÔNG đoán con số. Không phụ thuộc người đang gọi.
   */
  mocToiThieu: () => Promise<MocToiThieu | null>;
  /**
   * TÀI KHOẢN CHƯA KÍCH HOẠT (ADR-0207 Đ7; đợt 1 Task 7) — do gốc lắp ráp tiêm (`dang-ky.chuaKichHoat`; `accounts` KHÔNG import `dang-ky`, khuôn `isAssigned`). Đúng khi tài khoản sinh từ phiếu
   * đã duyệt mà người đăng ký chưa đặt PIN: các lệnh hỗ trợ đăng nhập (đặt lại PIN, mở khoá, kích hoạt lại, tắt lớp hai) từ chối. Một truy vấn D1 mỗi lần gọi. Tiêm là BẮT BUỘC ở
   * `createApp` (thiếu thì typecheck đỏ): không có đường mặc định cho qua.
   */
  chuaKichHoat: (staffId: string) => Promise<boolean>;
  /**
   * HẬU KIỂM ĐÃ CÓ KẾT LUẬN CUỐI (ADR-0257 Đ5.6; phán quyết điều phối D3) — do gốc lắp ráp tiêm (`dang-ky.hauKiemDaKetLuan`; `parties` KHÔNG import `dang-ky`, khuôn `chuaKichHoat`).
   * Đúng khi phiếu đã sinh hồ sơ `partyId` có kết luận hậu kiểm «Đạt» hoặc «Ngưng tài khoản». Cổng gộp hồ sơ dùng: hồ sơ còn dấu chờ hậu kiểm mà chưa có kết luận cuối ⇒ chặn. Một truy vấn
   * D1. BẮT BUỘC ở `createApp` (thiếu thì typecheck đỏ); app dựng thiếu (khung thử cũ) ⇒ `false` = chưa kết luận ⇒ chặn (phía an toàn).
   */
  hauKiemDaKetLuan: (partyId: string) => Promise<boolean>;
  /** Cùng luật, MỘT truy vấn cho cả danh sách tài khoản (Task 12 vòng sửa 1, I-1): mọi mã tài khoản chưa kích hoạt. BẮT BUỘC như `chuaKichHoat`. */
  taiKhoanChuaKichHoat: () => Promise<Set<string>>;
  /**
   * LÔ DUYỆT PHIẾU ĐĂNG KÝ (ADR-0207 Đ5; đợt 1 Task 8) — do gốc lắp ráp tiêm: ghép câu CHƯA CHẠY của dang-ky (câu chốt, phiếu, ẩn danh), parties, staff (và pricing ở Task 11)
   * theo đúng thứ tự Đ5 (ADR-0206 Đ2, ADR-0209 Đ6). Không chạy gì; route `dang-ky` chạy MỘT `db.batch`. BẮT BUỘC (như `chuaKichHoat`): thiếu thì typecheck đỏ.
   */
  loDuyetDangKy: (v: LoDuyetDangKyVao) => Promise<LoDuyetDangKyRa>;
  /**
   * LÔ XOÁ / KHÔI PHỤC TÀI KHOẢN CHO PHIẾU ĐĂNG KÝ (ADR-0264 Đ2 mục 4, 6) — do gốc lắp ráp tiêm: dựng ĐÚNG lô Xoá / Khôi phục tài khoản của accounts (dang-ky không import accounts); route
   * dang-ky đặt câu của mình vào cùng MỘT `db.batch`. BẮT BUỘC: thiếu thì typecheck đỏ.
   */
  loXoaTaiKhoanChoPhieu: (actor: StaffProfile, staffId: string, v: { at: string; lyDo: string | null; lyDoNhatKy: string }) => Promise<LoTaiKhoanChoPhieu>;
  loKhoiPhucTaiKhoanChoPhieu: (actorId: string, staffId: string, v: { at: string; lyDo: string }) => Promise<LoTaiKhoanChoPhieu>;
  /** Tài khoản do một phiếu ĐANG ở Thùng rác sinh ra (ADR-0264; bất biến R-DK-XOA-2): lệnh Khôi phục tài khoản riêng từ chối. Gốc lắp ráp tiêm (`dang-ky`). BẮT BUỘC. */
  taiKhoanCuaPhieuDaXoa: (staffId: string) => Promise<boolean>;
  /**
   * CHÍNH SÁCH GIAO DIỆN ÁP CHO NGƯỜI GỌI (ADR-0194 đợt 1) — do gốc lắp ráp tiêm (`giao-dien.chinhSachChoNguoi`; `orders` KHÔNG import `giao-dien`, khuôn `mocToiThieu`). Hợp của mọi quyền
   * của người gọi, chỉ trường KHÁC mặc định. Không tiêm (khung thử cũ) HOẶC không đăng nhập HOẶC đọc lỗi ⇒ `[]` = hành vi hôm nay (mặc định đầy đủ — không ẩn, không bắt buộc thêm).
   * MỘT truy vấn D1 mỗi lần gọi; route gọi đúng một lần mỗi request.
   */
  chinhSachGiaoDien: () => Promise<readonly TruongDaGiai[]>;
  /**
   * KHU VỰC ĐÓN ĐANG BẬT (ADR-0147 Đ1; kế hoạch Phí đưa đón, Task 4) — do gốc lắp ráp tiêm (`locations.vungDangBat`; `pricing` KHÔNG import `locations`, không đọc `v_loc_*`,
   * không nới ALLOWED_EDGES — khuôn `mocToiThieu`). Mỗi lần gọi là MỘT truy vấn D1. Không tiêm (khung thử cũ) ⇒ `[]`: bảng phí chỉ dùng để kiểm mã khu vực, nên danh sách rỗng làm
   * mọi mã khu vực bị từ chối (đóng kín), không bao giờ thành "mức 0 đồng".
   */
  vungDon: () => Promise<{ code: string; name: string }[]>;
  /**
   * MỌI ĐIỂM ĐẾN (ADR-0254 Đ2.3) — do gốc lắp ráp tiêm (`locations.diemDenChoPhiDon`; khuôn `vungDon`): `pricing` kiểm mã điểm đến của ngày bắt đầu thu phí đưa đón và ghi tên vào
   * nhật ký. Không tiêm (khung thử cũ) ⇒ `[]`: mọi mã điểm đến bị từ chối (đóng kín); phạm vi «chung» vẫn dùng được.
   */
  diemDenPhiDon: () => Promise<{ ma: string; ten: string; macDinh: boolean }[]>;
  /**
   * ĐỒNG BỘ CHUYẾN THEO ĐƠN (ADR-0104 Đ2.1) — do gốc lắp ráp tiêm (`van-chuyen.dongBoChuyenChoDon`; orders / dispatch KHÔNG import van-chuyen). Nhận câu đơn ĐÃ
   * SOẠN chưa chạy, trả danh sách đầy đủ `[câu đơn…, khúc chuyến…]` để điểm gọi chạy MỘT `db.batch`. `sauKhiGhi(kq)` (gọi khi lệnh đơn thắng) trả phần "chuyến"
   * của phản hồi và — bản router bọc — tự báo Bảng tin / tin chuyến (`baoThayDoiChuyen`) cho từng khúc thắng. Câu đi vào CHÍNH lô của handler ⇒ dùng `envH`.
   * Môi trường không tiêm (khung thử cố ý tắt) → `dongBoDiThang`: lô = câu đơn, phản hồi `capNhatTay` (không lặng lẽ "đã đồng bộ").
   */
  dongBoChuyen: (x: VaoDongBoTheoDon) => Promise<DongBoTheoDon>;
  /**
   * MỐC "SẮP HẾT HẠN" đang hiệu lực (ADR-0040 D1 — MỘT mốc cho giấy tờ xe lẫn giấy tờ người; GB2/R23) — do gốc lắp ráp tiêm (`van-chuyen.nguongHetHanHienHanh`;
   * `parties` không đọc bảng `vc_`, không import `van-chuyen` — khuôn `mocToiThieu`). Một truy vấn mỗi lần gọi; route gọi đúng một lần mỗi request. Môi
   * trường không tiêm (khung thử cố ý) → `NGUONG_MAC_DINH` (30 — bằng dòng gieo 0033; chỉ dùng để hiển thị nhãn hạn).
   */
  nguongHetHan: () => Promise<number>;
  /**
   * NGƯỜI ĐI KÈM gắn được (lời chủ 2026-10-01): tài khoản quyền `FIELD` đang hoạt động, có hồ sơ — hồ sơ + tên hiển thị, KHÔNG SĐT. Do gốc lắp ráp tiêm
   * (`staff`; `van-chuyen` không có cạnh tới `staff`). Không tiêm (khung thử cố ý) → `[]` ⇒ mọi người đi kèm bị từ chối (mặc định từ chối).
   */
  huongDanVien: () => Promise<{ partyId: string; ten: string }[]>;
  /**
   * NHÃN NGƯỜI BẤM (ruling R-P20 của điều phối, ADR-0049 kế hoạch mục 1.8 / R-P11) — do gốc lắp ráp tiêm (`staff`, view `v_stf_staff_label`; `van-chuyen`
   * KHÔNG import `staff`, không nới ALLOWED_EDGES — khuôn `mocToiThieu`, `giaoLoDay`). Trả TÊN HIỂN THỊ theo id tài khoản (không SĐT, không email, không
   * quyền). Route gọi MỘT lần mỗi request cho CẢ danh sách id (mảng rỗng: không truy vấn). `null` = môi trường không tiêm (khung thử cố ý) ⇒ route để trống
   * nhãn — KHÔNG đoán tên (nhãn chỉ để hiển thị, không quyết quyền).
   */
  nhanNhanVien: (ids: readonly string[]) => Promise<Map<string, string> | null>;
  /**
   * ADR-0125 đ3, đ5 — MỌI tài khoản (id, quyền ĐANG HIỆU LỰC, đang hoạt động, hồ sơ) cho route xác minh phiếu tự khai: xét cấp bậc, "còn ai xác minh được" (chuyển Toàn quyền)
   * và phiếu của tài khoản nào. Do gốc lắp ráp tiêm (`staff`; `parties` không import `staff` — khuôn `huongDanVien`). MỘT truy vấn D1, gọi tối đa MỘT lần mỗi request.
   * Chưa đăng nhập → `[]`, không truy vấn. Không tiêm (khung thử cũ) → `[]` ⇒ chỉ Toàn quyền xác minh được (mặc định từ chối). Không SĐT, không email, không tên.
   */
  taiKhoanXacMinh: () => Promise<TaiKhoanXacMinh[]>;
  /**
   * NGƯỜI QUẢN LÝ CÓ HIỆU LỰC của một tổ chức (ADR-0213 Đ2.8; mốc B1 Task 10) — do gốc lắp ráp tiêm (`parties` không import `staff`; khuôn `partyAccount`). Khác null khi và chỉ khi:
   * liên kết «Người quản lý của» đang mở VÀ tài khoản của người đó đang bật (`active = 1`) VÀ còn quyền Đối tác VÀ hồ sơ của họ chưa gộp VÀ tổ chức còn vai nhóm bên ngoài hoặc loại
   * đối tác — đúng điều kiện bất biến R-TC-4. Trả id hồ sơ + id tài khoản (route so `staffId` với người gọi). Chưa đăng nhập hoặc môi trường không tiêm ⇒ null (từ chối, không đoán).
   */
  nguoiQuanLyCoHieuLuc: (orgPartyId: string) => Promise<NguoiQuanLyHieuLuc | null>;
  /**
   * TÀI KHOẢN GẮN ĐƯỢC VÀO TỔ CHỨC (ADR-0213 Đ2.6) — do gốc lắp ráp tiêm (`staff` + `dang-ky.chuaKichHoat`). Kết luận, không trả quyền hay số điện thoại: hồ sơ có tài khoản giữ quyền
   * Đối tác, KHÔNG giữ quyền nào khác (nội bộ, Tài xế đối tác), và đang bật HOẶC đã duyệt từ phiếu mà chưa kích hoạt (ADR-0207 Đ7). Môi trường không tiêm ⇒ `KHONG_TAI_KHOAN` (từ chối).
   */
  taiKhoanGanDuoc: (personPartyId: string) => Promise<KetLuanGanToChuc>;
  /**
   * NGƯỜI MỜI CÒN QUYỀN MỜI (ADR-0213 Đ7.4, Đ7.5; mốc B2 Task 15) — do gốc lắp ráp tiêm (`parties`, `dang-ky` không đọc bảng `staff`). Đúng khi tài khoản `staffId` (người tạo lời mời)
   * vẫn là người quản lý có hiệu lực của `orgPartyId` (Đ2.8), HOẶC vẫn đang bật, giữ ô `partner.org.manager.write` và không giữ quyền Đối tác (văn phòng — Đ6). `staffId` rỗng, chưa đăng
   * nhập hoặc môi trường không tiêm ⇒ false (từ chối, không đoán).
   */
  conQuyenMoi: (staffId: string | null, orgPartyId: string) => Promise<boolean>;
  /**
   * BỘ ĐẾM LƯỢT GÕ SAI MÃ VÀO TỔ CHỨC (ADR-0213 Đ7.3; mốc B2 Task 15) — `reserveAttempts` / `clearAttempts` của auth, do gốc lắp ráp tiêm (parties không import auth: auth → parties đã có).
   * `giu` đặt chỗ MỘT lượt cho khoá `key` trong cửa sổ `windowMs` (đủ `max` ⇒ không cho); `bo` trả lại lượt đã đặt (gõ đúng không tính). Môi trường không tiêm ⇒ `giu` luôn từ chối.
   */
  luotThu: {
    giu: (key: string, max: number, windowMs: number) => Promise<{ allowed: true; ids: Record<string, string> } | { allowed: false; retryAfterSeconds: number }>;
    bo: (ids: Record<string, string>) => Promise<void>;
  };
  /**
   * ADR-0126 đ8 — câu ẩn danh IP / User-Agent mọi phiên của MỘT tài khoản, do `auth` cấp, gốc lắp ráp tiêm (parties không import auth — khuôn `gopHoSo.cauDoiDon`).
   * Không tiêm (khung thử cũ) → null ⇒ route Thực hiện trả 503, KHÔNG thực hiện thiếu phần sổ phiên.
   */
  cauAnDanhPhien: (staffId: string, at: string, by: string) => D1PreparedStatement | null;
  /**
   * ADR-0259 Đ6 (câu 1 = a) — câu (CHƯA chạy) của `staff` gỡ email đăng nhập của MỘT tài khoản về rỗng, cho lô Thực hiện phiếu xoá (parties không import staff — khuôn `cauAnDanhPhien`).
   * Không tiêm (khung thử cũ) → null ⇒ route Thực hiện trả 503, KHÔNG thực hiện thiếu phần email đăng nhập.
   */
  cauGoEmailDangNhap: (staffId: string) => D1PreparedStatement[] | null;
  /** ADR-0126 đ8 — số ngày giữ IP / User-Agent của phiên đã kết thúc, đọc từ chính sách riêng tư hiện hành (parties). null = chưa có số. Gốc lắp ráp tiêm (accounts không import parties). */
  hanGiuPhienNgay: () => Promise<number | null>;
  /**
   * ẢNH BÀN GIAO (ADR-0232 Đ4) — người đang đăng nhập (theo `partyId`) có đang có dòng lái MỞ trên một chuyến (chưa huỷ) chở lượt đón `legId` không. Tính trong
   * `van-chuyen` (khuôn ô `trip.*` của tài xế — không dùng `ctx.isAssigned`); gốc lắp ráp tiêm (không module nào import van-chuyen). Chưa đăng nhập / không hồ sơ /
   * không tiêm (khung thử cũ) ⇒ false (từ chối, không đoán).
   */
  taiXeLaiChang: (legId: string) => Promise<boolean>;
  /** ADR-0232 Đ2, Đ10 — số năm giữ Ảnh bàn giao của chính sách riêng tư đang hiệu lực (parties). null = bản hiện hành chưa có mục ảnh ⇒ không nhận ảnh mới. Không tiêm ⇒ null. */
  soNamGiuAnh: () => Promise<number | null>;
  /**
   * ADR-0232 Đ7 (biến thể 7B) — câu CHƯA CHẠY của anh-ban-giao: quyết gỡ mọi ảnh đã đánh dấu vào phiếu xoá `phieuId` (mã XOA_THEO_YEU_CAU), để route Thực hiện phiếu
   * của `parties` gộp vào CÙNG lô ẩn danh hoá. Không tiêm (khung thử cũ) ⇒ [] (phiếu vẫn chạy như trước; ảnh đã đánh dấu ở lại chờ). `xoaKhoAnhTheoPhieu` chạy SAU lô
   * (xoá đối tượng R2 — không bao giờ ném).
   */
  cauXoaAnhTheoPhieu: (phieuId: string, at: string, by: string) => D1PreparedStatement[];
  xoaKhoAnhTheoPhieu: (phieuId: string) => Promise<void>;
  /**
   * BÊN ĐẶT MÁY CHỦ ÉP CHO NGƯỜI GỌI (sổ đại lý đợt 1, Task 11; Ruling 21) — do gốc lắp ráp tiêm (`pricing.nguoiHuongCuaHoSo`; `auth` KHÔNG import `pricing`, không nới ALLOWED_EDGES — khuôn
   * `mocToiThieu`, `nhanNhanVien`). Khác null khi và chỉ khi người gọi giữ quyền Đối tác, có hồ sơ, và hồ sơ đó đang mang vai được hưởng hoa hồng — ĐÚNG điều kiện `benDatChoTaiKhoan` ép bên đặt. Chỉ id + tên hồ sơ.
   * Người gọi không giữ quyền Đối tác thì KHÔNG truy vấn (mọi lời gọi `/api/auth/me` đi qua đây). Môi trường không tiêm (khung thử cũ) ⇒ null.
   */
  benDatCuaToi: () => Promise<{ partyId: string; ten: string } | null>;
  /**
   * TƯ CÁCH CỦA NGƯỜI GỌI (ADR-0213 Đ3.1–Đ3.3; mốc B1 Task 11) — do gốc lắp ráp tiêm (`pricing` + `parties` + `staff`; `orders`, `parties` không import nhau, khuôn `mocToiThieu`).
   * Tư cách cá nhân khi hồ sơ của mình mang vai được hưởng (ĐÚNG điều kiện ép bên đặt hôm nay); tổ chức nơi mình là người quản lý CÓ HIỆU LỰC (Đ2.8) và tổ chức còn vai được hưởng.
   * Ruling R4: thành viên mở ở B2. Người không giữ quyền Đối tác, chưa đăng nhập, môi trường không tiêm ⇒ `[]` (đường hôm nay — không ai thay mặt tổ chức nào).
   */
  tuCachCuaToi: () => Promise<TuCachDong[]>;
  /**
   * KIỂM TƯ CÁCH Ở MỘT CHỖ (Đ3.2): `chonTuCach(tuCachCuaToi(), tuCach)` — route lập / lưu đơn gọi hàm này, không tự tính. `chon: null` = đường «không tư cách» (hành vi hôm nay).
   */
  benDangThayMat: (tuCach: unknown) => Promise<KetQuaChonTuCach>;
  /**
   * NGƯỜI QUẢN LÝ CỦA BÊN ĐẶT (ADR-0213 Đ5, Đ2.8; mốc B1 Task 12) — do gốc lắp ráp tiêm (`parties` + `staff` qua `nguoiQuanLyCoHieuLuc`; `orders`, `billing`, `receipt` không đọc bảng của
   * `parties`, khuôn `isAssigned`). Đúng khi người gọi giữ quyền Đối tác VÀ đang là người quản lý CÓ HIỆU LỰC của hồ sơ `partyId` (thường là bên đặt của đơn). Tính MỖI LẦN GỌI, không nhớ giữa
   * các request. Người gọi không giữ quyền Đối tác / `partyId` null / chưa đăng nhập / môi trường không tiêm ⇒ `false` KHÔNG truy vấn (đóng kín). Kết quả đi vào `can()` ở cờ `quanLyBenDat`.
   */
  laQuanLyCuaBen: (partyId: string | null) => Promise<boolean>;
  /**
   * CÁC TỔ CHỨC NGƯỜI GỌI ĐANG LÀ NGƯỜI QUẢN LÝ CÓ HIỆU LỰC (ADR-0213 Đ5; Task 12) — cùng định nghĩa với `laQuanLyCuaBen` (gốc lắp ráp dùng chung một hàm). Cho các câu danh sách / đếm lọc bằng SQL
   * («Đơn của tôi») và sổ Trả sau của tổ chức. Không giữ quyền Đối tác / không tiêm ⇒ `[]` không truy vấn.
   */
  toChucToiQuanLy: () => Promise<string[]>;
  /**
   * CHẾ ĐỘ THÀNH VIÊN HIỆN HÀNH CỦA TỔ CHỨC (ADR-0213 Đ8.2; mốc B2 Task 16) — do gốc lắp ráp tiêm (`parties`; orders không đọc bảng của parties). Cho ngoại lệ nháp có tên (`xem-don-nhap.ts`).
   * Không dòng cài đặt, chưa đăng nhập, môi trường không tiêm ⇒ «Soạn và gửi» (SOAN_VA_GUI — mặc định Đ8.2, cũng là chế độ ÍT lộ nháp nhất: đóng kín).
   */
  cheDoThanhVien: (orgPartyId: string) => Promise<"CHI_SOAN" | "SOAN_VA_GUI">;
  /**
   * NGƯỜI LẬP CÒN THAY MẶT TỔ CHỨC (ADR-0213 Đ5 «Nháp của người đã rời tổ chức»; Task 16 vòng sửa 1, I-2) — do gốc lắp ráp tiêm (staff + parties + pricing, cùng định nghĩa tư cách của Đ3.2).
   * Đúng khi tài khoản `staffId` đang bật và `orgPartyId` có trong tư cách hiện có của tài khoản đó. Thiếu hàm (khung thử cũ) ⇒ false (đóng kín: không trả lại).
   */
  nguoiLapConThayMat: (staffId: string, orgPartyId: string) => Promise<boolean>;
  /**
   * DỊCH VỤ BỊ LUẬT BÁN CHẶN CHO NGƯỜI GỌI (ADR-0146 Đ4; kế hoạch 2026-10-30 T9, R-3) — do gốc lắp ráp tiêm (`pricing.kiemLuatBan`; `catalog` KHÔNG import `pricing`). Trong `codes`,
   * các mã mà luật bán đang chặn cho BÊN ĐẶT MÁY CHỦ ÉP của người gọi (cùng điều kiện `benDatCuaToi`); người gọi không bị ép bên đặt ⇒ tập rỗng. Chỉ để LỌC danh mục form lập đơn —
   * cổng thật là 409 `sales_blocked` ở các cửa ghi đơn. Môi trường không tiêm (khung thử cũ), mảng rỗng, chưa đăng nhập ⇒ tập rỗng (không lọc).
   */
  dichVuBiChanChoToi: (codes: readonly string[]) => Promise<ReadonlySet<string>>;
  /**
   * DANH MỤC CHO DẤU «TRẢ SAU THEO DỊCH VỤ» (ADR-0178 Đ2, ADR-0230 Đ1) — do gốc lắp ráp tiêm (`catalog`; `billing` KHÔNG import `catalog`): tên, nhóm hiện tại, «Có vé» và
   * «Vé do ai phát» đã gộp của mọi dịch vụ, tên + cờ bật của mọi nhóm. KHÔNG tự kiểm quyền. Môi trường không tiêm, chưa đăng nhập ⇒ `null` (route đặt dấu 503, không đoán «hợp lệ»).
   */
  danhMucTraSauDichVu: () => Promise<DanhMucTraSauDichVu | null>;
  /** GỘP HỒ SƠ (ADR-0068) — do gốc lắp ráp tiêm; xem `GopHoSoNoi`. Lười: chỉ gọi hàm tiêm khi route dùng (khung thử cũ không có hàm này vẫn chạy route khác). */
  gopHoSo: GopHoSoNoi;
  /** ADR-0155 C3 — xem `ViecDoKhiThoiVai`. `null` = môi trường không tiêm (khung thử cố ý) ⇒ route từ chối gỡ (503), không đoán «không có việc dở». */
  viecDoKhiThoiVai: (partyId: string, vaiConLai: readonly string[]) => Promise<ViecDoKhiThoiVai | null>;
  /**
   * DẤU "ĐÃ NHẬP PHẦN MỀM KẾ TOÁN" (ADR-0060 điều 5) — do gốc lắp ráp tiêm (`billing.nhapKeToanCuaDon`; `orders` KHÔNG đọc bảng `bil_`, không import `billing` —
   * khuôn `ordersWithHandler`): trong các đơn `orderIds`, đơn nào có trạng thái hiện tại = đã nhập. KHÔNG phụ thuộc người gọi và KHÔNG tự kiểm quyền — route
   * hỏi `accounting.entry.view` trước khi dùng kết quả. MỘT truy vấn D1, mảng id trong MỘT tham số JSON (mảng rỗng: không truy vấn). `null` = môi trường
   * không tiêm (khung thử cố ý) ⇒ route không gắn nhãn, bộ lọc trả 503 — KHÔNG đoán "chưa nhập".
   */
  nhapKeToanCuaDon: (orderIds: readonly string[]) => Promise<Set<string> | null>;
  /**
   * SỐ ĐÃ THU RÒNG của MỘT đơn (ADR-0136 Đ3 — «đơn đã có khoản thu» chặn mở yêu cầu xác nhận) — do gốc lắp ráp tiêm (`billing.daThuCuaDon`; `orders` KHÔNG đọc bảng `bil_`, không
   * import `billing`, ADR-0024 đ4). Số ròng đã trừ dòng đảo và tiền trả lại khách (`hieuLuc` + `conLai`). MỘT truy vấn mỗi lần gọi. `null` = môi trường không tiêm (khung thử cố ý)
   * HOẶC không đọc được ⇒ route TỪ CHỐI KÍN (503 `khoan_thu_chua_kiem`), KHÔNG đoán «chưa có khoản thu».
   */
  daThuCuaDon: (orderId: string) => Promise<number | null>;
  /**
   * ADR-0159 Đ1 mục 3: dựng câu khoản thu của lời khai đặt cọc — gốc lắp ráp tiêm từ billing (`orders` không đọc, không ghi `bil_*`). `null` = không tiêm: route trả 503, không xác nhận.
   */
  cauCocKhiXacNhan: (i: VaoCauCoc) => Promise<CauCocXacNhan | null>;
  /**
   * ADR-0251 Q2.2: dựng câu dòng «Phí đưa đón» trên sổ cho lô của bốn lệnh làm phí đổi — gốc lắp ráp tiêm từ billing (`orders` không đọc, không ghi `bil_*`). `null` = không tiêm:
   * lệnh của đơn mang dấu 1 trả 503, không đoán «không có phí».
   */
  cauPhiDonTrenSo: (i: VaoPhiSo) => Promise<KetQuaPhiSo | null>;
  /**
   * ADR-0168 Đ2 mục 3, 4: cổng hạn mức Trả sau do billing dựng (`orders` không import billing). `null` = không tiêm: đơn Trả sau bị chặn 503, KHÔNG đoán «đủ hạn mức».
   * `cauGacPhienBanTraSau` dựng câu gác phiên bản của lô xác nhận (không tiêm ⇒ rỗng; chỉ dùng sau khi `kiemTraSau` đã trả `ok`). `traSauCuaDon`: hạn trả và nợ của MỘT đơn (`null` = không phải Trả sau / không đọc được).
   */
  kiemTraSau: (i: HoiTraSau) => Promise<KetQuaKiemTraSau | null>;
  cauGacPhienBanTraSau: (partyId: string, version: number, at: string) => D1PreparedStatement[];
  traSauCuaDon: (orderId: string) => Promise<{ hanTra: string | null; hetAnHan?: string | null; no: number; cocConGiu?: number; benDat?: string | null; version?: number } | null>;
  /**
   * «DUYỆT TRẢ SAU» CHO TỪNG ĐƠN (ADR-0273 Đ1 mục 11) — ba hàm do gốc lắp ráp tiêm (`orders` không import billing, không import kho vé).
   * `kiemDuyetTraSau`: cổng duyệt của billing (chính sách, loại bên đặt, chờ hậu kiểm, đơn quá hạn, công nợ của đơn, hai mức trần); `null` = không tiêm / không tính được tiền của
   * đơn ⇒ route trả 503, KHÔNG đoán. `duyetTraSauBat`: công tắc duyệt đang bật (chỉ để trang đơn hiện nút — lệnh vẫn hỏi lại cổng); không tiêm / đọc lỗi ⇒ false.
   * `donDuVe`: mọi dịch vụ «Có vé» của đơn đã giữ đủ vé chưa — BA trạng thái; không tiêm / đọc lỗi ⇒ "khong_doc_duoc" (route trả 503: danh sách dịch vụ rỗng do lỗi không phải «đủ vé»).
   * KHÔNG hàm nào tự kiểm quyền: route hỏi `can(` trước.
   */
  kiemDuyetTraSau: (i: { orderId: string; benDat: string; nguoiDuyetPartyId: string | null }) => Promise<KetQuaKiemDuyet | null>;
  duyetTraSauBat: () => Promise<boolean>;
  donDuVe: (orderId: string) => Promise<DonDuVe>;
  /**
   * ADR-0246 Đ1: NGƯỜI LẬP đơn là tài khoản Đối tác đang hoạt động có hồ sơ là bên đặt (đối tác tự ghi khoản nộp được, văn phòng không làm thay) — billing trả lời, `orders` không
   * import billing. Không tiêm (khung thử cũ) ⇒ true: đóng an toàn, không mở lối ghi thay.
   */
  doiTacTuGhiDuoc: (nguoiLapId: string, bookerPartyId: string | null) => Promise<boolean>;
  /** ADR-0168 Đ3 mục 3: đơn đã có vé bị mở (lộ) cho khách chưa — `ve-dien-tu` trả lời, `orders` không import nó. `null` = không tiêm / không đọc được ⇒ cổng huỷ đơn Trả sau còn nợ chặn 503. */
  veDaMoCuaDon: (orderId: string) => Promise<boolean | null>;
  /** ADR-0175 Đ2.6: như `veDaMoCuaDon` nhưng CHỈ vé hãng ngoài — cổng huỷ đơn Trả sau còn nợ của văn phòng (`congHuyTraSau`). `null` = không tiêm / không đọc được ⇒ cổng chặn 503. */
  veHangNgoaiDaMoCuaDon: (orderId: string) => Promise<boolean | null>;
  /**
   * THÙNG RÁC (ADR-0238 Đ3, Đ4; ADR-0164 Đ2) — ba câu hỏi do gốc lắp ráp tiêm: `orders` không đọc bảng `bil_` / `vc_` / `vdt_`, không import billing / van-chuyen / ve-dien-tu
   * (khuôn `isAssigned`, `veDaMoCuaDon`). `donDaCoTien`: đơn đã từng có dòng ở bất kỳ bảng tiền `bil_*` nào (kể cả dòng đã huỷ, đã đảo — billing `donDaCoDongTien`); `null` = không tiêm
   * hoặc đọc lỗi ⇒ route coi như CÓ tiền (từ chối kín, chỉ Toàn quyền xoá). `donConKhachTrenChuyenMo`: số suất khách đang mở trên chuyến chưa kết thúc (van-chuyen);
   * `donConVeMo`: số vé đã cấp chưa đóng (ve-dien-tu). `null` = không tiêm / đọc lỗi ⇒ route chặn 503 (không đoán «0»).
   */
  donDaCoTien: (orderId: string) => Promise<boolean | null>;
  /** «XOÁ HẲN» ĐƠN (ADR-0288): phần của mọi module khác, ghép ở `lapRapXoaHan` ở src/index.ts. `null` = không tiêm ⇒ route chặn 503. */
  xoaHan: XoaHanCtx | null;
  /** «XOÁ HẲN» TỪNG LOẠI (ADR-0291). `null` = không tiêm ⇒ route chặn 503. */
  xoaHanLoai: XoaHanLoaiCtx | null;
  donConKhachTrenChuyenMo: (orderId: string) => Promise<number | null>;
  donConVeMo: (orderId: string) => Promise<number | null>;
  /**
   * CÂU GÁC CỦA LÔ XOÁ (vòng sửa 1 của người soát Task 3, I-1 — khuôn `cauChanDuoiSoDaDung`): câu CHƯA CHẠY do module chủ dựng (van-chuyen, ve-dien-tu, billing), CÙNG điều kiện với ba câu
   * hỏi trên; route đặt chúng TRƯỚC câu chèn dòng Thùng rác trong CÙNG lô ⇒ lệnh khác chen giữa lúc đọc và lúc ghi vẫn bị chặn (lời báo mang dấu `DAU_CHAN_XOA`). `null` = không tiêm /
   * dựng câu lỗi ⇒ route chặn 503 (không chạy lô thiếu câu gác).
   */
  cauChanKhachTrenChuyen: (orderId: string) => D1PreparedStatement | null;
  cauChanVeMo: (orderId: string) => D1PreparedStatement | null;
  cauChanDonCoTien: (orderId: string) => D1PreparedStatement | null;
  /**
   * CỔNG GHI ĐƠN ĐÃ XOÁ (ADR-0238 Đ1; ADR-0164 Đ4 «từ chối … mọi lệnh sửa nó»; Hiến chương 5.1 — lớp máy chủ đi đôi trigger 0196; đợt sửa cuối 02/12, I-1 của người kiểm độc lập).
   * MỘT hàm cho MỌI route ghi gắn đơn (theo mã đơn, hoặc theo mã dòng con: chặng, suất khách, lời mời…). Route gọi SAU mọi cổng «ai được chạm đơn này» của chính nó (ghế không thấy
   * đơn giữ 403 / 404 như đường GET — ADR-0135 Đ2, phán quyết Task 4) và TRƯỚC kiểm trạng thái, lô ghi, dựng thân trả về. Một trong `orderIds` đang ở Thùng rác ⇒ 410 «Dữ liệu này đã
   * bị xoá» cho MỌI người, kể cả Toàn quyền (ghi vào đơn đã xoá phải khôi phục trước); không ⇒ `null`. Mã rỗng bỏ qua. Không tiêm / đọc lỗi ⇒ 503 (từ chối kín, không đoán «còn sống»).
   * Lệnh được miễn (sổ tiền ADR-0165 Đ3, Xoá, Khôi phục, Sổ công nợ, gộp hồ sơ…) KHÔNG gọi hàm này — danh sách có tên ở luật CONG_DON_DA_XOA của src/route-write-guard.test.ts.
   */
  chanGhiDonDaXoa: (...orderIds: string[]) => Promise<Response | null>;
  /**
   * CỔNG GHI HỒ SƠ / TÀI KHOẢN ĐÃ XOÁ (ADR-0238 Phần 2, Task 5 Bước 4; ruling 3 của sổ điều phối; ADR-0164 Đ4 «từ chối … mọi lệnh sửa nó»; Hiến chương 5.1 — lớp máy chủ đi đôi trigger 0198).
   * Khuôn `chanGhiDonDaXoa`: route gọi SAU mọi cổng «ai được chạm bản ghi này» của chính nó (ghế không thấy giữ 403 / 404 cũ — kế hoạch «410 hay 404») và TRƯỚC kiểm trạng thái, lô ghi,
   * dựng thân trả về. Một mã đang ở Thùng rác ⇒ 410 «Dữ liệu này đã bị xoá» cho MỌI người, kể cả Toàn quyền (ghi vào bản ghi đã xoá phải khôi phục trước); không ⇒ `null`. Mã rỗng / null bỏ
   * qua (route truyền thẳng cột có thể trống). Không tiêm / đọc lỗi ⇒ 503 (từ chối kín, không đoán «còn sống»).
   * Hồ sơ: CẢ TẬP — hồ sơ phụ đã gộp vào hồ sơ đã xoá cũng là đã xoá (view v_pty_party_trash; kế hoạch «Tập hồ sơ»). Tài khoản: dòng mở của stf_staff_trash.
   * Lệnh được miễn (đăng nhập, kích hoạt, phiếu xoá dữ liệu cá nhân, sổ tiền, Xoá / Khôi phục…) KHÔNG gọi hai hàm này — danh sách có tên ở tests/audit/thung-rac-ho-so-ghi-ds.mjs.
   */
  chanGhiHoSoDaXoa: (...partyIds: (string | null | undefined)[]) => Promise<Response | null>;
  chanGhiTaiKhoanDaXoa: (...staffIds: (string | null | undefined)[]) => Promise<Response | null>;
  /**
   * CỔNG GHI CẤU HÌNH ĐÃ XOÁ (ADR-0238 Phần 3, ruling 1; ADR-0164 Đ4; Hiến chương 5.1 — lớp máy chủ đi đôi trigger 0199). Khuôn `chanGhiHoSoDaXoa`, thêm tham số LOẠI để Task 3 mở rộng
   * (loại đối tác, cấp, mức): route gọi SAU cổng quyền của chính nó và lúc biết mã (thân hoặc dòng cũ), TRƯỚC kiểm trạng thái và lô ghi. Một mã đang ở Thùng rác ⇒ 410 «Dữ liệu này đã bị
   * xoá» cho MỌI người, kể cả Toàn quyền (ghi vào cấu hình đã xoá phải khôi phục trước); không ⇒ `null`. Mã rỗng / null bỏ qua. Không tiêm / đọc lỗi / loại chưa dựng ⇒ 503 (từ chối kín).
   * Lệnh ĐÓNG / kết thúc / gỡ dòng con (rút ngắn, không thêm gì áp theo cấu hình đã xoá) không gọi — cùng lẽ miễn của trigger 0199; bài quét ghi Task 4 canh phủ.
   */
  chanGhiCauHinhDaXoa: (loai: LoaiCauHinhXoa, ...ma: (string | null | undefined)[]) => Promise<Response | null>;
  /**
   * XOÁ CẤU HÌNH (ADR-0238 Phần 3; khuôn `vuongXoaHoSo` / `cauGacXoaHoSo`): gốc lắp ráp ghép điều kiện «không còn gì đang áp theo» của từng module chủ dữ liệu. `vuong…` đọc (rỗng = được
   * xoá); `cauGac…` câu gác CHƯA CHẠY cùng định nghĩa, lệnh Xoá đặt ĐẦU lô, trước câu chèn dòng Thùng rác (ruling 12). KHÔNG tự kiểm quyền. `null` = không tiêm / đọc lỗi / loại chưa dựng ⇒
   * route chặn 503.
   */
  vuongXoaCauHinh: (loai: LoaiCauHinhXoa, ma: string) => Promise<VuongXoa[] | null>;
  cauGacXoaCauHinh: (loai: LoaiCauHinhXoa, ma: string) => Promise<D1PreparedStatement[] | null>;
  /**
   * ADR-0238 Phần 3 (Task 4; ruling 19): tập mã cấu hình loại `loai` đang ở Thùng rác — cho màn ĐỌC của module không có cạnh tới module chủ (billing: số gợi ý Trả sau theo cấp). Không tự
   * kiểm quyền; `null` = không tiêm / lỗi / loại chưa dựng ⇒ route chặn 503 (không trả danh sách chưa lọc).
   */
  maCauHinhDaXoa: (loai: LoaiCauHinhXoa) => Promise<ReadonlySet<string> | null>;
  /**
   * XOÁ HỒ SƠ / TÀI KHOẢN (ADR-0238 Phần 2, Task 2; kế hoạch 2026-12-03 «Quyết định»; ruling 6) — bốn hàm do gốc lắp ráp ghép từ module chủ dữ liệu (orders, dispatch, van-chuyen, billing,
   * pricing, parties, dang-ky, feedback, staff). `vuong…`: danh sách còn vướng (rỗng = được xoá) để trả 409 nói rõ từng điều. `cauGac…`: câu gác CHƯA CHẠY cùng định nghĩa — lệnh Xoá đặt
   * chúng ĐẦU lô, trước câu chèn dòng Thùng rác (lời báo mang dấu `DAU_VUONG_XOA`, `loaiVuongXoa` dịch). KHÔNG tự kiểm quyền (route hỏi `quyenXoaHoSo` / `quyenXoaTaiKhoan` trước).
   * `null` = không tiêm / đọc lỗi ⇒ route chặn 503 (không đoán «không vướng», không chạy lô thiếu câu gác).
   */
  vuongXoaHoSo: (partyId: string) => Promise<VuongXoa[] | null>;
  cauGacXoaHoSo: (partyId: string) => Promise<D1PreparedStatement[] | null>;
  vuongXoaTaiKhoan: (staffId: string) => Promise<VuongXoa[] | null>;
  /** `partyId` = mã hồ sơ route ĐÃ đọc và dùng cho dòng Thùng rác hồ sơ của cùng lô — câu gác so đúng mã này (đợt sửa cuối Task 7b mục 10). */
  cauGacXoaTaiKhoan: (staffId: string, partyId: string | null) => Promise<D1PreparedStatement[] | null>;
  /**
   * LÔ XOÁ / KHÔI PHỤC TÀI KHOẢN (ADR-0238 Phần 2, Task 3; kế hoạch «Một lệnh cho tài khoản và hồ sơ của nó») — câu CHƯA CHẠY của module khác cho MỘT lô của `accounts` (accounts không
   * import parties / thongbao, không có cạnh tới chúng — khuôn `cauChanDonCoTien`): dòng Thùng rác `nguon = 'TAI_KHOAN'` của hồ sơ gắn tài khoản (parties: chèn khi Xoá, đóng khi Khôi phục) và
   * câu tắt mọi máy nhận tin đẩy của tài khoản (thongbao — tắt CÙNG lô Xoá, không chạy sau lô). `null` = không tiêm / dựng lỗi ⇒ route chặn 503, không chạy lô thiếu câu.
   */
  cauHoSoTaiKhoanVaoThungRac: (partyId: string, v: { at: string; by: string; lyDo: string | null }) => D1PreparedStatement | null;
  cauHoSoTaiKhoanRaThungRac: (partyId: string, v: { at: string; by: string; lyDo: string }) => D1PreparedStatement | null;
  cauTatThongBaoTaiKhoan: (staffId: string, at: string, by: string) => D1PreparedStatement | null;
  /**
   * Lô Xoá HỒ SƠ (ADR-0238 Phần 2, Task 3): câu gác CHƯA CHẠY của staff «hồ sơ vẫn chưa có tài khoản» (parties không đọc bảng staff) — tài khoản tạo chen giữa lúc đọc và lúc ghi ⇒
   * cả lô lui (dấu `DAU_HO_SO_VUA_GAN_TAI_KHOAN`). `null` = không tiêm / dựng lỗi ⇒ route chặn 503.
   */
  cauGacHoSoChuaCoTaiKhoan: (partyId: string) => D1PreparedStatement | null;
  /** ADR-0175 Đ3 mục 3: số khách đã dùng vé (lượt quét DA_TINH chưa bỏ) theo id dòng dịch vụ của đơn — chặn sửa số khách xuống dưới số này. Không tiêm ⇒ bảng rỗng (khung thử không có kho vé); `null` = đã tiêm mà không đọc được ⇒ route chặn 503. */
  soVeDaDungTheoDichVu: (orderId: string) => Promise<Map<string, number> | null>;
  /** Câu gác CHƯA CHẠY nối vào lô sửa số khách: có lượt quét DA_TINH chen vào làm số đã dùng của dòng dịch vụ vượt số khách mới ⇒ cả lô lui (409 `duoi_so_ve_da_dung`). Không tiêm ⇒ `null` (không câu gác). */
  cauChanDuoiSoDaDung: (orderId: string, serviceId: string, soKhachMoi: number) => D1PreparedStatement | null;
  /** ADR-0178 Đ1: công tắc «Khách của đối tác trả cho Công ty» hiện hành (1 = Bật, 0 = Tắt). Gốc lắp ráp KHÔNG tiêm ⇒ 1 (như trước khi có công tắc); đã tiêm mà đọc lỗi ⇒ `null` ⇒ route lập đơn của tài khoản Đối tác trả 503 (không đoán). */
  kenhThuHienTai: () => Promise<0 | 1 | null>;
  /** ADR-0283 Đ1: mốc bắt đầu luật sổ mới (`moc` = YYYY-MM-DD giờ Việt Nam, null = chưa đặt hoặc đã dừng). Gốc lắp ráp KHÔNG tiêm ⇒ `{ moc: null }` (như trước khi có luật); đã tiêm mà đọc lỗi ⇒ `null` ⇒ lệnh xác nhận trả 503 (không đoán luật của đơn). Đọc MỘT lần mỗi lệnh. */
  mocSoLuongA: () => Promise<{ moc: string | null } | null>;
  /** ADR-0089 đ7 + ADR-0159: người lập còn giữ tiền của đơn huỷ để lập lại ⇒ không khai lại. Không tiêm ⇒ câu chặn 503 (không đoán «không có»). */
  chanKhaiCocLai: (nguoiLapId: string) => Promise<ChanKhaiLai>;
  /**
   * KHO VÉ ĐIỆN TỬ (ADR-0153 Đ1 mục 4) — ba hàm do gốc lắp ráp tiêm (`ve-dien-tu` ghép với `orders.dichVuChoVe`; `orders` KHÔNG import `ve-dien-tu`, khuôn `daThuCuaDon`).
   * `capVeSauXacNhan`: gọi SAU lô xác nhận ở cả ba đường (`/status`, `quyet-dinh` CON_VE, `gui-don` nhánh B), KHÔNG nằm trong lô xác nhận và KHÔNG qua `baoThayDoi`; lỗi bị nuốt
   * (xác nhận đã thắng — thiếu vé là suy ra lúc đọc). `traVeKhiHuy`: trả CÂU chưa chạy để nối vào lô huỷ / rút xác nhận (cùng nguyên tử); lỗi → mảng rỗng, trừ khi lô huỷ phải mang câu bảo vệ «vé vừa mở» thì → null (nơi gọi trả 503). `canBangVeSauSuaKhach`:
   * gọi SAU lô sửa số khách (`money-edit`, `handler-money-edit`) — trả bớt vé chưa lộ, cấp thêm; lỗi bị nuốt. Môi trường không tiêm (khung thử cố ý) → không làm gì (an toàn: không cấp).
   */
  /** `chiBaoMa` (cấp bù khi lô vào kho, vòng sửa 1 I-1/I-2): chỉ xét / báo thiếu dịch vụ đúng mã của lô — đơn không còn thiếu ở mã đó thì không chạy lô giữ vé nào. */
  capVeSauXacNhan: (orderId: string, chiBaoMa?: string) => Promise<void>;
  /** Các dịch vụ của đơn có thể giữ vé + số khách HIỆU LỰC (`orders.dichVuChoVe`) — cho route xem vé của `ve-dien-tu`. KHÔNG tự kiểm quyền: route hỏi `can(` trước. Không tiêm ⇒ rỗng. */
  dichVuChoVe: (orderId: string) => Promise<{ serviceId: string; catalogCode: string; ngayDi: string; coVe: boolean; nguonVe: NguonVe; pax: { adult: number; child: number; senior: number; infant: number } }[]>;
  /**
   * {số tính «thu đủ», phải thu, số khai chưa nộp, số chờ Kế toán xác nhận, thông tin Trả sau} (`billing.tienDonVe`; `daThu` đã trừ `choNop`, ADR-0159 Đ2, và `choXacNhan`, ADR-0170 Đ2) — để so ở một hàm thuần. Không tiêm / không đọc được ⇒ `null` (KHÔNG mở khoá).
   * `congNoDoiTac` (quyết định A, chủ duyệt 25/12/2026): Phiếu công nợ với Tour Đảo, CHỈ có ở đơn thuộc Đ1 — cửa vé của đơn Thanh toán ngay thuộc Đ1 chỉ so «Công nợ còn lại ≤ 0» của trường này (`thuDu`, ve-dien-tu/rules.ts).
   */
  tienDonVe: (orderId: string) => Promise<{ daThu: number; phaiThu: number; choNop?: number; choXacNhan?: number; traSau?: { hanTra: string | null; hetAnHan: string | null; no: number } | null; congNoDoiTac?: CongNoDoiTac | null } | null>;
  /** Màn quét vé (ADR-0282 Đ9, ADR-0284 Đ6): số còn cần thu của khách ở đơn theo luật sổ mới (`receipt.soCanThuKhach`), chỉ để CHỌN CÂU. null = không áp dụng hoặc không đọc được. */
  soCanThuKhach: (orderId: string) => Promise<number | null>;
  /** ADR-0284 Đ8 mục 5 (lát L6): số khách đã trả ĐỐI TÁC ghi trên một đơn theo luật sổ mới, cho lệnh chuyển cọc của billing (billing không đọc cột này). 0 = không có, hoặc đơn luật cũ; null = không đọc được. */
  soKhachTraDoiTac: (orderId: string) => Promise<number | null>;
  /** `chanVeDaMoTraSau` (BẮT BUỘC, kế hoạch 2026-11-05 Task 2): `qua.chanVeDaMo` của cổng huỷ Trả sau — lô mang câu bảo vệ «vé HÃNG NGOÀI vừa mở» (ADR-0175 Đ2.6) kể cả khi người bấm không giữ quyền Đối tác; người giữ quyền Đối tác luôn mang câu bảo vệ mọi loại vé. */
  /** `null` (Task 5 việc B): lô huỷ phải mang câu bảo vệ mà không soạn được câu trả vé ⇒ nơi gọi trả 503 `VE_CHUA_SOAN_DUOC`, KHÔNG chạy lô (bỏ câu bảo vệ = mở cửa). */
  traVeKhiHuy: (orderId: string, lyDo: "DON_HUY" | "RUT_XAC_NHAN", chanVeDaMoTraSau: boolean) => Promise<D1PreparedStatement[] | null>;
  canBangVeSauSuaKhach: (orderId: string) => Promise<void>;
  /**
   * ADR-0175 Đ1.5a (cấp bù khi lô vào kho): tối đa `toiDa` id ỨNG VIÊN — đơn ĐÃ XÁC NHẬN có dòng dịch vụ mã `catalogCode`, ngày đi ≥ hôm nay giờ Việt Nam, ngày đi gần trước
   * (`orders.donXacNhanTheoMa`); `conNua` = còn ứng viên sau `toiDa`. CHƯA lọc «còn thiếu»: route lọc dần trong vòng lặp (qua `capVeSauXacNhan(id, mã)`) và dừng khi lô hết vé —
   * giữ lệnh dưới trần số câu D1 mỗi lần gọi (vòng sửa 1, I-1). KHÔNG tự kiểm quyền: route hỏi cửa quyền của lô trước. Không tiêm ⇒ rỗng (không cấp bù).
   */
  donChoCapBu: (catalogCode: string, toiDa: number) => Promise<{ ids: string[]; conNua: boolean }>;
  /**
   * ADR-0175 Đ2.2, Đ2.4: diện đối tác của đơn cho cổng mở vé Tour Đảo — `doiTacLap` (người lập giữ quyền Đối tác, ADR-0170 Đ2), `benDatDoiTac` (cùng nghĩa `bookerLaDoiTac`
   * của chi tiết đơn). Không tiêm / không có đơn / lỗi đọc ⇒ `null` — nơi dùng coi như diện đối tác (an toàn: vé Tour Đảo chờ cổng tiền).
   */
  dienDoiTacCuaDon: (orderId: string) => Promise<{ doiTacLap: boolean; benDatDoiTac: boolean } | null>;
  /**
   * ADR-0175 Đ3 (quét vé Tour Đảo): dữ kiện của MỘT dòng dịch vụ cho luật quét — trạng thái đơn, ngày đi hiện hành, số khách hiệu lực (không em bé). `maDon` CHỈ khi người quét có
   * `order.view` trên đơn đó; `xemTien` theo `money.view` trên đơn đó. Không tên khách, không SĐT, không giá. `staffId` phải là người đang gọi, khác ⇒ `null`. Không tiêm / không có dòng ⇒ `null`.
   */
  donChoQuet: (orderId: string, serviceId: string, staffId: string) => Promise<{ trangThai: string; ngayDi: string | null; soKhachHieuLuc: number; maDon: string | null; xemTien: boolean } | null>;
  /** ADR-0175 §2.7 (màn đối chiếu): dịch vụ của đơn ĐÃ XÁC NHẬN đi ngày `ngay` + số khách hiệu lực (không em bé). Không tên khách, SĐT, tiền. Không tiêm / lỗi ⇒ `null` (route báo 503, không đoán «không có»). */
  dichVuChoDoiChieu: (ngay: string) => Promise<{ serviceId: string; catalogCode: string; tenDichVu: string; soKhach: number }[] | null>;
  /**
   * «DÒNG NÀY ĐÃ ĐƯỢC CHỤP CHƯA» (ADR-0148 Đ1) — do gốc lắp ráp tiêm (`orders.ngayChupGanNhat`; `pricing` KHÔNG đọc bảng `ord_`, không phụ thuộc `orders` — sẽ thành vòng; khuôn
   * `mocToiThieu`). `{ ngay }` = ngày chụp gần nhất, `ngay: null` = chưa có bản chụp nào (mở đường huỷ hẳn dòng). `null` = môi trường không tiêm ⇒ route TỪ CHỐI KÍN (503),
   * KHÔNG BAO GIỜ đoán «chưa chụp». MỘT truy vấn mỗi lần gọi.
   */
  hoiDaChup: (q: HoiDaChup) => Promise<{ ngay: string | null } | null>;
  /** ADR-0220 Đ5: số ĐƠN ĐÃ XÁC NHẬN có dịch vụ thuộc `codes` với ngày khởi hành trong khoảng — do gốc lắp ráp tiêm (`orders`); `catalog` không đọc bảng đơn. `null` = không tiêm / lỗi. */
  demDonTrongKhoangNgay: (q: { codes: readonly string[]; tuNgay: string; denNgay: string }) => Promise<number | null>;
  /**
   * TIN CHUYẾN (ADR-0052 D6.3) — dữ kiện chuyến theo id (mã, ngày, khoảng lái, đơn của suất vắng) do gốc lắp ráp tiêm (`van-chuyen.chuyenChoTinTheoId`;
   * thongbao không import van-chuyen). Một lần gọi = ba truy vấn mảng JSON (mảng chuyến rỗng: không truy vấn). `null` = môi trường không tiêm (khung thử cố ý)
   * ⇒ không có tin chuyến. `legIds` (MQ-07, ADR-0052 D6.2): thêm suất khách của các chặng đó + dữ kiện chuyến của chúng.
   */
  chuyenChoTin: (q: HoiChuyenChoTin) => Promise<ChuyenChoTin | null>;
  /** Phiếu đăng ký đối tác gửi lần đầu từ mốc `tu` — do gốc lắp ráp tiêm (`dang-ky.phieuDangKyMoi`; thongbao không import dang-ky). Môi trường không tiêm ⇒ rỗng. */
  phieuDangKyMoi: (tu: string) => Promise<DongPhieuDangKy[]>;
  /** Gõ cửa màn hình khoá «có phiếu đăng ký mới», gọi SAU lô gửi thắng. Bắn-và-quên (router bọc waitUntil + bắt lỗi); route công khai, không cần người đăng nhập. */
  baoPhieuDangKyMoi: (maPhieu: string) => void;
}

export interface Route {
  method: string;
  path: string;
  access: Access;
  handler: (ctx: Ctx) => Promise<Response>;
}

export interface AppModule {
  name: string;
  routes: Route[];
}

/** Khai một route. `path` dạng "/api/orders/:id/status". */
export function route<A extends Access>(method: string, path: string, access: A, handler: (ctx: Ctx<A>) => Promise<Response>): Route {
  return { method, path, access, handler: handler as (ctx: Ctx) => Promise<Response> };
}

function match(pattern: string, pathname: string): Record<string, string> | null {
  const p = pattern.split("/").filter(Boolean);
  const s = pathname.split("/").filter(Boolean);
  if (p.length !== s.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < p.length; i++) {
    if (p[i]!.startsWith(":")) {
      try {
        params[p[i]!.slice(1)] = decodeURIComponent(s[i]!);
      } catch {
        return null;
      }
    } else if (p[i] !== s[i]) return null;
  }
  return params;
}

const WRITE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
/** Câu 503 của cổng ghi đơn đã xoá khi không đọc được Thùng rác (không tiêm / lỗi) ⇒ từ chối kín. */
const CAU_CHUA_KIEM_DON = "Chưa kiểm được đơn này. Thử lại sau ít phút.";

/**
 * Chặn yêu cầu ghi không đến từ chính trang này (CSRF). Cookie SameSite=Lax đã chặn site khác; lớp này chặn thêm trang
 * cùng site (*.tourdao.vn) và form `enctype="text/plain"` giả JSON. Trả Response lỗi, hoặc null nếu hợp lệ.
 */
export function checkWriteRequest(request: Request, url: URL): Response | null {
  if (!WRITE_METHODS.has(request.method)) return null;
  const origin = request.headers.get("origin");
  const sameOrigin = origin ? origin === url.origin : request.headers.get("sec-fetch-site") === "same-origin";
  if (!sameOrigin) return error(403, "cross_origin", "Yêu cầu không đến từ trang của hệ thống.");
  const type = request.headers.get("content-type");
  const hasBody = type !== null || (request.headers.get("content-length") ?? "0") !== "0";
  if (hasBody && !(type ?? "").toLowerCase().startsWith("application/json")) return error(415, "unsupported_media_type", "Dữ liệu phải gửi dạng JSON.");
  return null;
}

/**
 * LỚP CHỐNG GHI TRÙNG (ADR-0094 đ2) — phần của module `lan-gui` mà router cần; gốc lắp ráp tiêm (`AppOptions.injected.lanGui`), router không import module.
 * Ở đây (không ở lan-gui-luat.ts) vì dùng kiểu D1 của Worker — lan-gui-luat.ts còn được giao diện import. `vanTay` đọc khoá `LAN_GUI_SECRET` từ `env`.
 * Mọi hàm nhận tay cầm D1 GỐC (không bọc) trừ `cauChenVe` — câu chưa chạy, bộ bọc nối vào lô.
 */
export interface LanGuiNoi {
  vanTay: (env: Env, method: string, duongDanThat: string, than: string) => Promise<string>;
  tra: (db: D1Database, staffId: string, khoa: string) => Promise<DongVe | null>;
  cauChenVe: (db: D1Database, v: { staffId: string; khoa: string; vanTay: string; duong: string; at: string }) => D1PreparedStatement;
  capNhatKetQua: (db: D1Database, v: { staffId: string; khoa: string; maTra: number; maLoi: string | null; ketQua: string | null; at: string }) => Promise<void>;
  tangLap: (db: D1Database, staffId: string, khoa: string) => Promise<void>;
}

export interface AppOptions {
  modules: AppModule[];
  /** Nhân viên đang đăng nhập + mã phiên (sổ phiên ADR-0075) ứng với request (đọc cookie phiên), hoặc null. */
  currentStaff: (request: Request, env: Env, exec?: ExecutionContext) => Promise<{ staff: StaffProfile; sessionId: string; baoTri?: unknown } | null>;
  /** Kiểm cấu hình bắt buộc trước khi xử lý; trả thông báo lỗi (→ 500) hoặc null. */
  checkConfig?: (env: Env) => string | null;
  /**
   * Hàm nối chéo module do gốc lắp ráp cung cấp, router chỉ đưa vào `ctx` (ADR-0007 điều 4(b)) — router không biết chúng đến từ module nào và module
   * nhận (`orders`) không import module cung cấp (`dispatch`). BẮT BUỘC: thiếu là ô `ownOrAssigned` lặng lẽ tụt về `own`.
   */
  injected: {
    isAssigned: (env: Env, staffId: string, orderId: string) => Promise<boolean>;
    /** BÁN HÀNG PHỤ TRÁCH (ADR-0142). BẮT BUỘC trong mã chạy thật (`src/index.ts`); thiếu (khung thử cũ) ⇒ `ctx.isSalesOwner` = false, các hàm khác ném lỗi khi gọi. */
    banHang: (env: Env) => BanHangNoi;
    /** ADR-0030 S20-4. BẮT BUỘC. `actor` = người đang đăng nhập (người lập — ghi vào cột người thao tác và nhật ký), `staffId` = người được chọn. */
    newOrderHandler: (env: Env, actor: StaffProfile, staffId: string) => Promise<NewOrderHandler>;
    /** ADR-0030 S20-13. BẮT BUỘC: thiếu là `orders` không biết đơn nào đang có người phụ trách (Trang chủ đếm sai "Chưa phụ trách"). */
    ordersWithHandler: (env: Env, orderIds: readonly string[]) => Promise<Set<string>>;
    /** ADR-0030. BẮT BUỘC. Router luôn truyền `staffId` = người đang đăng nhập (`ctx.myHandledOrderIds`). */
    handledOrderIdsOf: (env: Env, staffId: string) => Promise<string[]>;
    /**
     * Cổng CHẾ ĐỘ BẢO TRÌ (module `maintenance`, gốc lắp ráp tiêm — router không biết module đó): Response 503 nếu tài khoản này bị chặn LÚC NÀY (ADR-0071 điều 3:
     * theo QUYỀN của phiên — không giữ Toàn quyền thì bị chặn), hoặc null để cho qua.
     * Chạy cho mọi route cần đăng nhập, ngay sau khi biết ai đang đăng nhập và TRƯỚC kiểm quyền admin/văn phòng (người bị chặn thấy "đang bảo trì", không phải "không đủ quyền").
     * Route công khai (`/api/auth/*` trừ `/me`, `/api/company`) không qua cổng. BẮT BUỘC: thiếu là chế độ bảo trì lặng lẽ không còn hiệu lực với phiên đang mở.
     */
    maintenanceBlock: (env: Env, staff: StaffProfile, truoc?: unknown) => Promise<Response | null>;
    /** ADR-0013 điều 4. BẮT BUỘC: thiếu là route Hồ sơ không biết hồ sơ nào gắn tài khoản. */
    partyAccount: (env: Env, actor: StaffProfile, partyId: string) => Promise<PartyAccountVerdict>;
    /** BẢNG TIN (ADR-0022). BẮT BUỘC: router gọi cho MỌI route có đăng nhập gọi `ctx.baoThayDoi`. Bản thật ở `src/index.ts` (trạm `BangTin` đã có); chỉ là no-op khi môi trường không có binding `BANG_TIN` (khung thử). */
    /**
     * `batDau` (ADR-0062 Đ4): mốc ISO router chụp TRƯỚC khi chạy handler của request này — gốc lắp ráp chỉ gõ cửa theo dòng đổi ghi từ mốc đó (dòng do CHÍNH
     * request này ghi), nên lệnh báo "chuyen" / "tien" mà không ghi dòng đổi (ghi khoản thu, đặt gấp…) không gõ cửa lại dòng đổi cũ. Không vào sự kiện Bảng tin.
     */
    baoThayDoi: (env: Env, actor: StaffProfile, e: BaoThayDoiDon, batDau: string) => Promise<void>;
    /** TIN CHUYẾN (ADR-0052 D6.3, D6.4). BẮT BUỘC trong mã chạy thật (`src/index.ts`): phát Bảng tin chuyến + gõ cửa tin chuyến; thiếu (khung thử cũ) → no-op. */
    baoThayDoiChuyen: (env: Env, actor: StaffProfile, e: { tripId: string; requestId: string }) => Promise<void>;
    /** BẢNG TIN (ADR-0022). BẮT BUỘC. Bản thật ở `src/index.ts` (`dongCua` của module `bangtin`); chỉ là no-op khi môi trường không có binding `BANG_TIN`. */
    dongBangTin: (env: Env, muc: MucDongBangTin) => Promise<void>;
    /** WEB PUSH (ADR-0036). BẮT BUỘC. Bản thật ở `src/index.ts` (`xepHangDay` của module `bangtin`); `[]` khi môi trường không có binding `BANG_TIN`. */
    giaoLoDay: (env: Env, ds: string[]) => Promise<string[]>;
    /**
     * MỐC TỐI THIỂU (ADR-0049 D2, I25). BẮT BUỘC trong mã chạy thật (`src/index.ts`: `mocToiThieuHienHanh(env.DB)`); thiếu (chỉ khung thử cố ý — TC-26) thì
     * router trả `null` ⇒ `orders` chặn lệnh cần mốc (khuôn `isAssigned`: không bao giờ lặng lẽ "không có mốc").
     */
    mocToiThieu: (env: Env) => Promise<MocToiThieu | null>;
    /** TÀI KHOẢN CHƯA KÍCH HOẠT (ADR-0207 Đ7). BẮT BUỘC (như `mocToiThieu`): bản thật ở `src/index.ts` (`chuaKichHoat` của dang-ky); thiếu thì typecheck đỏ — không có mặc định cho qua. */
    chuaKichHoat: (env: Env, staffId: string) => Promise<boolean>;
    /** HẬU KIỂM ĐÃ CÓ KẾT LUẬN CUỐI (ADR-0257 Đ5.6). BẮT BUỘC: bản thật ở `src/index.ts` (`hauKiemDaKetLuan` của dang-ky); thiếu thì typecheck đỏ. */
    hauKiemDaKetLuan: (env: Env, partyId: string) => Promise<boolean>;
    /** Danh sách tài khoản chưa kích hoạt — MỘT truy vấn (Task 12 vòng sửa 1). BẮT BUỘC: bản thật ở `src/index.ts` (`taiKhoanChuaKichHoat` của dang-ky). */
    taiKhoanChuaKichHoat: (env: Env) => Promise<Set<string>>;
    /** LÔ DUYỆT PHIẾU ĐĂNG KÝ (ADR-0207 Đ5). BẮT BUỘC: bản thật ở `src/index.ts`; thiếu thì typecheck đỏ. */
    loDuyetDangKy: (env: Env, v: LoDuyetDangKyVao) => Promise<LoDuyetDangKyRa>;
    /** ADR-0264 Đ2: lô tài khoản cho phiếu và «tài khoản của phiếu đã xoá». BẮT BUỘC: bản thật ở `src/index.ts`. */
    loXoaTaiKhoanChoPhieu: (env: Env, actor: StaffProfile, staffId: string, v: { at: string; lyDo: string | null; lyDoNhatKy: string }) => Promise<LoTaiKhoanChoPhieu>;
    loKhoiPhucTaiKhoanChoPhieu: (env: Env, actorId: string, staffId: string, v: { at: string; lyDo: string }) => Promise<LoTaiKhoanChoPhieu>;
    taiKhoanCuaPhieuDaXoa: (env: Env, staffId: string) => Promise<boolean>;
    /** CHÍNH SÁCH GIAO DIỆN (ADR-0194 đợt 1). Bản thật ở `src/index.ts` (`chinhSachChoNguoi` của giao-dien); thiếu (khung thử cũ) ⇒ `[]` — không đổi hành vi. */
    chinhSachGiaoDien?: (env: Env, actor: StaffProfile) => Promise<TruongDaGiai[]>;
    /** KHU VỰC ĐÓN ĐANG BẬT (Task 4). Bản thật ở `src/index.ts` (`vungDangBat` của locations); thiếu (khung thử cũ) ⇒ `[]`. */
    vungDon?: (env: Env) => Promise<{ code: string; name: string }[]>;
    /** MỌI ĐIỂM ĐẾN cho phí đưa đón (ADR-0254 Đ2.3). Bản thật ở `src/index.ts` (`diemDenChoPhiDon` của locations); thiếu (khung thử cũ) ⇒ `[]`. */
    diemDenPhiDon?: (env: Env) => Promise<{ ma: string; ten: string; macDinh: boolean }[]>;
    /** ĐỒNG BỘ CHUYẾN THEO ĐƠN (ADR-0104 Đ2.1). BẮT BUỘC trong mã chạy thật (`src/index.ts`: `dongBoChuyenChoDon` của van-chuyen); thiếu (khung thử cố ý) → `dongBoDiThang`. */
    dongBoChuyen: (env: Env, actor: StaffProfile, x: VaoDongBoTheoDon) => Promise<DongBoTheoDon>;
    /** Mốc sắp hết hạn (ADR-0040 D1). BẮT BUỘC trong mã chạy thật (`src/index.ts`: `nguongHetHanHienHanh(env.DB)`). */
    nguongHetHan: (env: Env) => Promise<number>;
    /** Người đi kèm gắn được. BẮT BUỘC trong mã chạy thật (src/index.ts). */
    huongDanVien: (env: Env) => Promise<{ partyId: string; ten: string }[]>;
    /** R-P20. BẮT BUỘC trong mã chạy thật (`src/index.ts`: `nhanNhanVienTheoId` của staff); thiếu (khung thử cố ý) → router trả `null` (route để trống nhãn). */
    nhanNhanVien: (env: Env, ids: readonly string[]) => Promise<Map<string, string>>;
    /** ADR-0125 đ3, đ5. BẮT BUỘC trong mã chạy thật (`src/index.ts`: `taiKhoanChoXacMinh` của staff); thiếu (khung thử cũ) → router trả `[]` (chỉ Toàn quyền xác minh được). */
    taiKhoanXacMinh: (env: Env) => Promise<TaiKhoanXacMinh[]>;
    /** ADR-0213 Đ2.8. Mã chạy thật (`src/index.ts`: parties + staff); thiếu (khung thử cố ý) → router trả `null` (không ai là người quản lý có hiệu lực). */
    nguoiQuanLyCoHieuLuc?: (env: Env, orgPartyId: string) => Promise<NguoiQuanLyHieuLuc | null>;
    /** ADR-0213 Đ2.6. Mã chạy thật (`src/index.ts`: staff + dang-ky); thiếu (khung thử cố ý) → router trả `KHONG_TAI_KHOAN`. */
    taiKhoanGanDuoc?: (env: Env, personPartyId: string) => Promise<KetLuanGanToChuc>;
    /** ADR-0213 Đ7.4, Đ7.5. Mã chạy thật (`src/index.ts`: staff + parties); thiếu (khung thử cố ý) → router trả `false`. */
    conQuyenMoi?: (env: Env, staffId: string, orgPartyId: string) => Promise<boolean>;
    /** ADR-0213 Đ7.3. Mã chạy thật (`src/index.ts`: auth); thiếu (khung thử cố ý) → `giu` luôn từ chối. */
    luotThuGiu?: (env: Env, key: string, max: number, windowMs: number) => Promise<{ allowed: true; ids: Record<string, string> } | { allowed: false; retryAfterSeconds: number }>;
    luotThuBo?: (env: Env, ids: Record<string, string>) => Promise<void>;
    /** ADR-0126 đ8. BẮT BUỘC trong mã chạy thật (`src/index.ts`: `anDanhPhienCuaTaiKhoanStatement` của auth); thiếu (khung thử cũ) → router trả `null` (route Thực hiện 503). */
    cauAnDanhPhien: (env: Env, staffId: string, at: string, by: string) => D1PreparedStatement;
    /** ADR-0259 Đ6. BẮT BUỘC trong mã chạy thật (`src/index.ts`: `goEmailDangNhapStatements` của staff); thiếu (khung thử cũ) → router trả `null` (route Thực hiện 503). */
    cauGoEmailDangNhap: (env: Env, staffId: string) => D1PreparedStatement[];
    /** ADR-0126 đ8. BẮT BUỘC trong mã chạy thật (`src/index.ts`: `hanGiuPhienNgay` của parties); thiếu (khung thử cũ) hoặc chưa đăng nhập → `null`. */
    hanGiuPhienNgay: (env: Env) => Promise<number | null>;
    /** ADR-0232 Đ4. Mã chạy thật (`src/index.ts`: van-chuyen); thiếu → false. `driverPartyId` = hồ sơ của người đang đăng nhập. */
    taiXeLaiChang?: (env: Env, driverPartyId: string, legId: string) => Promise<boolean>;
    /** ADR-0232 Đ10. Mã chạy thật (`src/index.ts`: parties); thiếu → null (không nhận ảnh). */
    soNamGiuAnh?: (env: Env) => Promise<number | null>;
    /** ADR-0232 Đ7 (7B). Mã chạy thật (`src/index.ts`: anh-ban-giao); thiếu → [] / không làm gì. */
    cauXoaAnhTheoPhieu?: (env: Env, phieuId: string, at: string, by: string) => D1PreparedStatement[];
    xoaKhoAnhTheoPhieu?: (env: Env, phieuId: string) => Promise<void>;
    /** Task 11 (Ruling 21). BẮT BUỘC trong mã chạy thật (`src/index.ts`: `nguoiHuongCuaHoSo` của pricing, chỉ cho tài khoản giữ quyền Đối tác); thiếu (khung thử cũ) → router trả `null`. */
    benDatCuaToi: (env: Env, actor: StaffProfile) => Promise<{ partyId: string; ten: string } | null>;
    /** ADR-0213 Đ3 (Task 11). BẮT BUỘC (như `mocToiThieu`): bản thật ở `src/index.ts`; thiếu thì typecheck đỏ. Khung thử dựng `injected` thiếu hàm ⇒ router trả `[]` (đường hôm nay). */
    tuCachCuaToi: (env: Env, actor: StaffProfile) => Promise<TuCachDong[]>;
    /** ADR-0213 Đ5 (Task 12). BẮT BUỘC (như `tuCachCuaToi`): bản thật ở `src/index.ts`. Khung thử dựng `injected` thiếu hàm ⇒ router trả `false` / `[]` (đóng kín). */
    laQuanLyCuaBen: (env: Env, actor: StaffProfile, partyId: string) => Promise<boolean>;
    toChucToiQuanLy: (env: Env, actor: StaffProfile) => Promise<string[]>;
    /** ADR-0213 Đ8.2 (Task 16). Bản thật ở `src/index.ts`; thiếu (khung thử cũ) ⇒ router trả «SOAN_VA_GUI». */
    cheDoThanhVien?: (env: Env, orgPartyId: string) => Promise<"CHI_SOAN" | "SOAN_VA_GUI">;
    /** ADR-0213 Đ5 (Task 16 vòng sửa 1). Bản thật ở `src/index.ts`; thiếu ⇒ router trả false. */
    nguoiLapConThayMat?: (env: Env, staffId: string, orgPartyId: string) => Promise<boolean>;
    /** ADR-0146 Đ4 (T9). BẮT BUỘC trong mã chạy thật (`src/index.ts`: `nguoiHuongCuaHoSo` + `kiemLuatBan` của pricing); thiếu (khung thử cũ) → router trả tập rỗng. */
    dichVuBiChanChoToi: (env: Env, actor: StaffProfile, codes: readonly string[]) => Promise<ReadonlySet<string>>;
    /** ADR-0178 Đ2, ADR-0230 Đ1. Mã chạy thật (`src/index.ts`: `danhMucChoTraSauDichVu` của catalog); thiếu (khung thử cũ) → router trả `null`. */
    danhMucTraSauDichVu?: (env: Env) => Promise<DanhMucTraSauDichVu>;
    /** GỘP HỒ SƠ (ADR-0068). BẮT BUỘC trong mã chạy thật (`src/index.ts`). */
    gopHoSo: (env: Env) => GopHoSoNoi;
    /** ADR-0155 C3. BẮT BUỘC trong mã chạy thật (`src/index.ts`: `donChuaXacNhanCua` của orders + `viecDoKhiThoiVai` của pricing); thiếu (khung thử cố ý) → router trả `null`. */
    viecDoKhiThoiVai: (env: Env, partyId: string, vaiConLai: readonly string[]) => Promise<ViecDoKhiThoiVai>;
    /** ADR-0060 điều 5. BẮT BUỘC trong mã chạy thật (`src/index.ts`: `nhapKeToanCuaDon` của billing); thiếu (khung thử cố ý) → router trả `null`. */
    nhapKeToanCuaDon: (env: Env, orderIds: readonly string[]) => Promise<Set<string>>;
    /** ADR-0136 Đ3. BẮT BUỘC trong mã chạy thật (`src/index.ts`: `daThuCuaDon` của billing); thiếu (khung thử cố ý) → router trả `null`. */
    daThuCuaDon: (env: Env, orderId: string) => Promise<number | null>;
    /** ADR-0159. BẮT BUỘC trong mã chạy thật (`src/index.ts`: billing); thiếu (khung thử cố ý) → `null` / câu chặn 503. */
    cauCocKhiXacNhan: (env: Env, i: VaoCauCoc) => Promise<CauCocXacNhan>;
    /** ADR-0251 Q2.2. BẮT BUỘC trong mã chạy thật (`src/index.ts`: billing); thiếu (khung thử cố ý) → `null` (lệnh đơn dấu 1 bị chặn 503). */
    cauPhiDonTrenSo: (env: Env, i: VaoPhiSo) => Promise<KetQuaPhiSo>;
    /** ADR-0168. BẮT BUỘC trong mã chạy thật (`src/index.ts`: billing); thiếu (khung thử cố ý) → `null` (đơn Trả sau bị chặn 503) / câu gác rỗng. */
    /** ADR-0230 Đ1: `null` = không đọc được danh mục khi đơn đã chụp loại SERVICE (không đoán). */
    kiemTraSau: (env: Env, i: HoiTraSau) => Promise<KetQuaKiemTraSau | null>;
    cauGacPhienBanTraSau: (env: Env, partyId: string, version: number, at: string) => D1PreparedStatement[];
    traSauCuaDon: (env: Env, orderId: string) => Promise<{ hanTra: string | null; hetAnHan?: string | null; no: number; cocConGiu?: number; benDat?: string | null; version?: number } | null>;
    /** ADR-0273 Đ1 mục 11. BẮT BUỘC trong mã chạy thật (`src/index.ts`: billing `kiemDuyetTraSau` / `chinhSachDuyetHienHanh`; kho vé `conThieuVe` + `orders.dichVuChoVe`); thiếu (khung thử cố ý) → `null` / false / "khong_doc_duoc" (lệnh duyệt bị chặn 503, nút không hiện). */
    kiemDuyetTraSau: (env: Env, i: { orderId: string; benDat: string; nguoiDuyetPartyId: string | null }) => Promise<KetQuaKiemDuyet | null>;
    duyetTraSauBat: (env: Env) => Promise<boolean>;
    donDuVe: (env: Env, orderId: string) => Promise<DonDuVe>;
    /** ADR-0246 Đ1. BẮT BUỘC trong mã chạy thật (`src/index.ts`: billing); thiếu (khung thử cố ý) → true (không mở lối ghi thay). */
    doiTacTuGhiDuoc: (env: Env, nguoiLapId: string, bookerPartyId: string | null) => Promise<boolean>;
    /** ADR-0168 Đ3 mục 3, ADR-0170 Đ3: BẮT BUỘC trong mã chạy thật (`src/index.ts`: `ve-dien-tu`); `null` = không đọc được ⇒ người giữ quyền Đối tác KHÔNG huỷ / sửa số khách được (chặn, không đoán). */
    veDaMoCuaDon: (env: Env, orderId: string) => Promise<boolean | null>;
    /** ADR-0175 Đ2.6: BẮT BUỘC trong mã chạy thật (`src/index.ts`: `ve-dien-tu`); thiếu → `null` ⇒ cổng huỷ Trả sau chặn 503. */
    veHangNgoaiDaMoCuaDon: (env: Env, orderId: string) => Promise<boolean | null>;
    /** ADR-0238 Đ4. BẮT BUỘC trong mã chạy thật (`src/index.ts`: billing `donDaCoDongTien`); thiếu (khung thử cố ý) hoặc ném lỗi → `null` (route coi như có tiền). */
    donDaCoTien: (env: Env, orderId: string) => Promise<boolean>;
    /** ADR-0288: BẮT BUỘC trong mã chạy thật (`src/index.ts`). `soDienThoai`: SĐT đăng nhập của người bấm, để kiểm lại PIN. */
    xoaHan: (env: Env, request: Request, soDienThoai: string) => XoaHanCtx;
    /** ADR-0291: BẮT BUỘC trong mã chạy thật (`src/index.ts`). */
    xoaHanLoai: (env: Env, request: Request, soDienThoai: string) => XoaHanLoaiCtx;
    /** ADR-0164 Đ2 (ADR-0238). BẮT BUỘC trong mã chạy thật (`src/index.ts`: van-chuyen / ve-dien-tu); thiếu (khung thử cố ý) hoặc ném lỗi → `null` (route chặn 503). */
    donConKhachTrenChuyenMo: (env: Env, orderId: string) => Promise<number>;
    donConVeMo: (env: Env, orderId: string) => Promise<number>;
    /** Cổng ghi đơn đã xoá (`chanGhiDonDaXoa`). BẮT BUỘC trong mã chạy thật (`src/index.ts`: orders `donTrongThungRac`); thiếu hoặc ném lỗi → route trả 503. */
    donTrongThungRac: (env: Env, orderId: string) => Promise<boolean>;
    /** Hai cổng ghi hồ sơ / tài khoản đã xoá (`chanGhiHoSoDaXoa`, `chanGhiTaiKhoanDaXoa` — Task 5 Bước 4). BẮT BUỘC trong mã chạy thật (`src/index.ts`: parties `hoSoTrongThungRac`, staff
     *  `taiKhoanTrongThungRac`); thiếu hoặc ném lỗi → route trả 503. */
    hoSoTrongThungRac: (env: Env, partyId: string) => Promise<boolean>;
    taiKhoanTrongThungRac: (env: Env, staffId: string) => Promise<boolean>;
    /** ADR-0238 Phần 3 (ruling 1): cổng ghi cấu hình đã xoá. BẮT BUỘC trong mã chạy thật (`src/index.ts`: catalog `dichVuTrongThungRac`…); thiếu / ném lỗi / loại chưa dựng → route trả 503. */
    cauHinhTrongThungRac: (env: Env, loai: LoaiCauHinhXoa, ma: string) => Promise<boolean>;
    /** ADR-0238 Phần 3 (Task 2, 3). BẮT BUỘC trong mã chạy thật (`src/index.ts`); thiếu (khung thử cố ý) / ném lỗi / loại chưa dựng → `null` (route chặn 503). */
    vuongXoaCauHinh: (env: Env, loai: LoaiCauHinhXoa, ma: string) => Promise<VuongXoa[]>;
    cauGacXoaCauHinh: (env: Env, loai: LoaiCauHinhXoa, ma: string) => Promise<D1PreparedStatement[]>;
    /** ADR-0238 Phần 3 (Task 4): tập mã cấu hình đã xoá theo loại (`src/index.ts`: catalog / parties / pricing). BẮT BUỘC trong mã chạy thật (đợt sửa cuối m2 — như hai hàm kề trên:
     *  typecheck bắt gốc lắp ráp quên khai); ném lỗi / loại chưa dựng → `null` (route chặn 503). */
    maCauHinhDaXoa: (env: Env, loai: LoaiCauHinhXoa) => Promise<ReadonlySet<string>>;
    /** Vòng sửa 1 (I-1): câu gác CHƯA CHẠY của lô Xoá. BẮT BUỘC trong mã chạy thật (`src/index.ts`: van-chuyen / ve-dien-tu / billing); thiếu (khung thử cố ý) hoặc ném lỗi → `null` (route chặn 503). */
    cauChanKhachTrenChuyen: (env: Env, orderId: string) => D1PreparedStatement;
    cauChanVeMo: (env: Env, orderId: string) => D1PreparedStatement;
    cauChanDonCoTien: (env: Env, orderId: string) => D1PreparedStatement;
    /** ADR-0238 Phần 2 (Task 2). BẮT BUỘC trong mã chạy thật (`src/index.ts`); thiếu (khung thử cố ý) hoặc ném lỗi → `null` (route chặn 503). */
    vuongXoaHoSo: (env: Env, partyId: string) => Promise<VuongXoa[]>;
    cauGacXoaHoSo: (env: Env, partyId: string) => Promise<D1PreparedStatement[]>;
    vuongXoaTaiKhoan: (env: Env, staffId: string) => Promise<VuongXoa[]>;
    cauGacXoaTaiKhoan: (env: Env, staffId: string, partyId: string | null) => Promise<D1PreparedStatement[]>;
    /** ADR-0238 Phần 2 (Task 3). BẮT BUỘC trong mã chạy thật (`src/index.ts`: parties / thongbao); thiếu (khung thử cố ý) hoặc ném lỗi → `null` (route chặn 503). */
    cauHoSoTaiKhoanVaoThungRac: (env: Env, partyId: string, v: { at: string; by: string; lyDo: string | null }) => D1PreparedStatement;
    cauHoSoTaiKhoanRaThungRac: (env: Env, partyId: string, v: { at: string; by: string; lyDo: string }) => D1PreparedStatement;
    cauTatThongBaoTaiKhoan: (env: Env, staffId: string, at: string, by: string) => D1PreparedStatement;
    cauGacHoSoChuaCoTaiKhoan: (env: Env, partyId: string) => D1PreparedStatement;
    /** ADR-0175 Đ3 mục 3: BẮT BUỘC trong mã chạy thật (`src/index.ts`: `ve-dien-tu`). */
    soVeDaDungTheoDichVu: (env: Env, orderId: string) => Promise<Map<string, number> | null>;
    /** Đi đôi với `soVeDaDungTheoDichVu`: BẮT BUỘC trong mã chạy thật (`src/index.ts`: `ve-dien-tu`). */
    cauChanDuoiSoDaDung: (env: Env, orderId: string, serviceId: string, soKhachMoi: number) => D1PreparedStatement;
    /** ADR-0178 Đ1. Mã chạy thật (`src/index.ts`: billing) PHẢI tiêm (bài `src/modules/orders/kenh-thu-chup.test.ts` ca «đường thật»); thiếu (khung thử) → router trả 1; ném lỗi → `null`. */
    kenhThuHienTai: (env: Env) => Promise<0 | 1>;
    /** ADR-0283 Đ1: `mocSoLuongAHienHanh` của billing. */
    mocSoLuongA: (env: Env) => Promise<string | null>;
    chanKhaiCocLai: (env: Env, nguoiLapId: string) => Promise<ChanKhaiLai>;
    /** ADR-0153 Đ1 mục 4. BẮT BUỘC trong mã chạy thật (`src/index.ts`: `ve-dien-tu` + `dichVuChoVe` của orders); thiếu (khung thử cố ý) → router không cấp / không trả vé. Tự nuốt lỗi. */
    capVeSauXacNhan: (env: Env, actor: StaffProfile, orderId: string, chiBaoMa?: string) => Promise<void>;
    traVeKhiHuy: (env: Env, actor: StaffProfile, orderId: string, lyDo: "DON_HUY" | "RUT_XAC_NHAN", chanVeDaMoTraSau: boolean) => Promise<D1PreparedStatement[] | null>;
    canBangVeSauSuaKhach: (env: Env, actor: StaffProfile, orderId: string) => Promise<void>;
    /** ADR-0175 Đ1.5a. Mã chạy thật (`src/index.ts`: `orders.donXacNhanTheoMa`); thiếu (khung thử cố ý) → rỗng. */
    donChoCapBu: (env: Env, catalogCode: string, toiDa: number) => Promise<{ ids: string[]; conNua: boolean }>;
    /** ADR-0175 Đ2.4. Mã chạy thật (`src/index.ts`: `orders.dienDoiTacCuaDon`); thiếu (khung thử cố ý) hoặc ném lỗi → `null` (diện đối tác). */
    dienDoiTacCuaDon: (env: Env, orderId: string) => Promise<{ doiTacLap: boolean; benDatDoiTac: boolean } | null>;
    /** ADR-0175 Đ3. Mã chạy thật (`src/index.ts`: `orders.donChoQuet` + `can`); thiếu (khung thử cố ý) hoặc ném lỗi → `null`. */
    donChoQuet: (env: Env, actor: StaffProfile, orderId: string, serviceId: string) => Promise<{ trangThai: string; ngayDi: string | null; soKhachHieuLuc: number; maDon: string | null; xemTien: boolean } | null>;
    /** ADR-0175 §2.7. Mã chạy thật (`src/index.ts`: `orders.dichVuChoDoiChieu`); thiếu (khung thử cố ý) hoặc ném lỗi → `null`. */
    dichVuChoDoiChieu: (env: Env, ngay: string) => Promise<{ serviceId: string; catalogCode: string; tenDichVu: string; soKhach: number }[] | null>;
    /** ADR-0153 Đ3. BẮT BUỘC trong mã chạy thật (`src/index.ts`: `orders.dichVuChoVe`, `billing.tienDonVe`); thiếu (khung thử cố ý) → rỗng / null. */
    dichVuChoVe: (env: Env, orderId: string) => Promise<{ serviceId: string; catalogCode: string; ngayDi: string; coVe: boolean; nguonVe: NguonVe; pax: { adult: number; child: number; senior: number; infant: number } }[]>;
    tienDonVe: (env: Env, orderId: string) => Promise<{ daThu: number; phaiThu: number; choNop?: number; choXacNhan?: number; traSau?: { hanTra: string | null; hetAnHan: string | null; no: number } | null; congNoDoiTac?: CongNoDoiTac | null } | null>;
    soCanThuKhach: (env: Env, orderId: string) => Promise<number | null>;
    /** ADR-0284 Đ8 mục 5: `haiSoKhachNhieuDon` của orders. Thiếu (khung thử cố ý) hoặc lỗi ⇒ null, lệnh chuyển cọc vào đơn luật mới bị từ chối. */
    soKhachTraDoiTac: (env: Env, orderId: string) => Promise<number>;
    /** ADR-0148 Đ1. BẮT BUỘC trong mã chạy thật (`src/index.ts`: `ngayChupGanNhat` của orders); thiếu (khung thử cố ý) → router trả `null` (route Sửa / Đổi / Ngừng của pricing 503). */
    hoiDaChup: (env: Env, q: HoiDaChup) => Promise<string | null>;
    /** ADR-0220 Đ5. Thiếu (khung thử cố ý) → router trả `null`. */
    demDonTrongKhoangNgay: (env: Env, q: { codes: readonly string[]; tuNgay: string; denNgay: string }) => Promise<number>;
    /** TIN CHUYẾN (ADR-0052 D6.3). BẮT BUỘC trong mã chạy thật (`src/index.ts`: `chuyenChoTinTheoId` của van-chuyen); thiếu (khung thử cố ý) → router trả `null`. */
    chuyenChoTin: (env: Env, q: HoiChuyenChoTin) => Promise<ChuyenChoTin>;
    /** Tin phiếu đăng ký mới. BẮT BUỘC trong mã chạy thật (`src/index.ts`: `phieuDangKyMoi` của dang-ky + `dayGoCua` của thongbao); thiếu (khung thử cố ý) → không có tin. */
    phieuDangKyMoi: (env: Env, tu: string) => Promise<DongPhieuDangKy[]>;
    baoPhieuDangKyMoi: (env: Env, maPhieu: string) => Promise<void>;
    /**
     * LỚP CHỐNG GHI TRÙNG (ADR-0094 đ2) — phần của module `lan-gui` (gốc lắp ráp tiêm; router không import module). BẮT BUỘC: thiếu ⇒ MỌI route ghi có
     * đăng nhập trả 500 `server_misconfigured` (T18) — không bao giờ lặng lẽ tắt lớp.
     */
    lanGui: LanGuiNoi;
  };
}

/** Hỏi một hàm đọc do gốc lắp ráp tiêm (lệnh Xoá hồ sơ / tài khoản — ADR-0238 Phần 2): thiếu tiêm hoặc ném lỗi ⇒ `null` (route chặn 503). Log chỉ tên việc và tên lỗi, không dữ liệu. */
async function hoiKin<T>(viec: string, hoi: (() => Promise<T>) | null): Promise<T | null> {
  if (hoi === null) return null;
  try {
    return await hoi();
  } catch (e) {
    console.error(JSON.stringify({ level: "error", event: "xoa_ho_so_tai_khoan_loi", viec, name: e instanceof Error ? e.name : "loi" }));
    return null;
  }
}
/**
 * Thân chung của BA cổng ghi Thùng rác (`chanGhiDonDaXoa`, `chanGhiHoSoDaXoa`, `chanGhiTaiKhoanDaXoa`): mã rỗng / null bỏ qua; không tiêm / ném lỗi ⇒ 503 câu `cau503`; một mã ở Thùng rác ⇒
 * 410 câu chung.
 * Log chỉ tên việc và tên lỗi, không mã bản ghi.
 */
async function chanGhiTheoThungRac(
  env: Env, ids: readonly (string | null | undefined)[], hoi: ((env: Env, id: string) => Promise<boolean>) | undefined, viec: string, cau503: string,
): Promise<Response | null> {
  const ds = [...new Set(ids.filter((id): id is string => typeof id === "string" && id !== ""))];
  if (ds.length === 0) return null;
  if (typeof hoi !== "function") return error(503, "unavailable", cau503);
  try {
    return (await Promise.all(ds.map((id) => hoi(env, id)))).some(Boolean) ? error(HTTP_DA_XOA, MA_DA_XOA, CAU_DA_XOA) : null;
  } catch (e) {
    console.error(viec, e instanceof Error ? e.name : "loi");
    return error(503, "unavailable", cau503);
  }
}
/** Dựng một câu gác CHƯA CHẠY do gốc lắp ráp tiêm (lô Xoá — ADR-0238): thiếu tiêm hoặc ném lỗi ⇒ `null` (route chặn). Log chỉ tên việc và tên lỗi, không dữ liệu. */
function dungCauGac(viec: string, dung: () => D1PreparedStatement | undefined): D1PreparedStatement | null {
  try {
    return dung() ?? null;
  } catch (e) {
    console.error(JSON.stringify({ level: "error", event: "cau_gac_xoa_loi", viec, name: e instanceof Error ? e.name : "loi" }));
    return null;
  }
}

/** Log lỗi phát tin (DP-3): KHÔNG ghi SĐT/email/tên/nội dung lỗi — chỉ mã lỗi (`name`) và việc nào (`bao` báo thay đổi đơn, `bao_chuyen` báo thay đổi chuyến, `bao_phieu_dang_ky` báo phiếu đăng ký mới, `dong` đóng kết nối). */
function ghiLoiBangTin(viec: "bao" | "dong" | "bao_chuyen" | "bao_phieu_dang_ky", e: unknown): void {
  const name = e instanceof Error ? e.name : "unknown";
  console.error(JSON.stringify({ level: "error", event: "bang_tin_loi", viec, name }));
}

/** Lớp vé (ADR-0094): lỗi của việc chạy nền (cập nhật kết quả, đếm lặp) — chỉ tên lỗi, không dữ liệu. Dữ liệu nghiệp vụ không bị ảnh hưởng. */
function ghiLoiLanGui(viec: "cap_nhat" | "tang_lap", e: unknown): void {
  console.error(JSON.stringify({ level: "error", event: "lan_gui_loi", viec, name: e instanceof Error ? e.name : "unknown" }));
}
/** H5 (ADR-0094 đ3): lệnh ghi > 1 lần mỗi yêu cầu — đo ở giai đoạn 1; e2e đối chiếu với danh sách nợ có tên (src/shared/lan-gui-no.ts). */
function ghiNhieuLan(duong: string, so: number): void {
  if (so > 1) console.warn(JSON.stringify({ event: "lan_gui_ghi_nhieu_lan", duong, so }));
}
/** Mã lỗi máy (`error.code`) của phản hồi 4xx — đọc từ bản sao, chỉ giữ mã (không câu chữ: có thể chứa tên). */
async function maLoiCua(res: Response): Promise<string | null> {
  try {
    const code = ((await res.clone().json()) as { error?: { code?: unknown } } | null)?.error?.code;
    return typeof code === "string" && /^[a-z0-9_]{1,64}$/.test(code) ? code : null;
  } catch {
    return null;
  }
}

/** `ctx.banHang`: mỗi phương thức hỏi hàm tiêm khi GỌI (không lúc dựng ctx); thiếu tiêm ⇒ ném lỗi rõ, không trả giá trị đoán. */
function banHangLuoi(opts: AppOptions, envH: Env): BanHangNoi {
  const lay = (): BanHangNoi => {
    if (typeof opts.injected.banHang !== "function") throw new Error("banHang chưa được tiêm vào gốc lắp ráp (ADR-0142)");
    return opts.injected.banHang(envH);
  };
  return {
    laBanHangPhuTrach: (s, o) => lay().laBanHangPhuTrach(s, o),
    kiemBanHangMoi: (s) => lay().kiemBanHangMoi(s),
    kiemBanHangMoiTheoHoSo: (p) => lay().kiemBanHangMoiTheoHoSo(p),
    danhSachBanHangMoi: () => lay().danhSachBanHangMoi(),
    gioHanhChinh: () => lay().gioHanhChinh(),
    loiMoiMoCua: (o) => lay().loiMoiMoCua(o),
    banHangCuaDon: (ids) => lay().banHangCuaDon(ids),
    cauMoLoiMoi: (x) => lay().cauMoLoiMoi(x),
    cauMoBanHangBatBuoc: (x) => lay().cauMoBanHangBatBuoc(x),
    cauKhepLoiMoiSauLenhDon: (x) => lay().cauKhepLoiMoiSauLenhDon(x),
    cauMoBanHangNeuTrong: (x) => lay().cauMoBanHangNeuTrong(x),
    cauKhepLoiMoiSauNhan: (x) => lay().cauKhepLoiMoiSauNhan(x),
    cauTuChoiLoiMoi: (x) => lay().cauTuChoiLoiMoi(x),
    cauDoiBanHang: (x) => lay().cauDoiBanHang(x),
  };
}

/** `ctx.newOrderHandler` ở route công khai (không ai đăng nhập): không đạt, không truy vấn. */
const NOT_SIGNED_IN: NewOrderHandler = { ok: false, message: "Chưa đăng nhập hoặc đã hết hạn đăng nhập." };

export function createApp(opts: AppOptions) {
  const routes = opts.modules.flatMap((m) => m.routes);

  async function dispatch(request: Request, env: Env, exec: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const candidates = routes.flatMap((r) => {
      const params = match(r.path, url.pathname);
      return params ? [{ r, params }] : [];
    });
    if (candidates.length === 0) return error(404, "not_found", "Không tìm thấy.");
    const hit = candidates.find((c) => c.r.method === request.method);
    if (!hit) {
      const allow = [...new Set(candidates.map((c) => c.r.method))].join(", ");
      return json({ error: { code: "method_not_allowed", message: "Phương thức không được hỗ trợ." } }, 405, { allow });
    }

    const misconfigured = opts.checkConfig?.(env);
    if (misconfigured) {
      console.error(JSON.stringify({ level: "error", event: "server_misconfigured", message: misconfigured }));
      return error(500, "server_misconfigured", "Hệ thống chưa được cấu hình đúng. Hãy báo quản trị viên.");
    }
    const blocked = checkWriteRequest(request, url);
    if (blocked) return blocked;

    let staff: StaffProfile | null = null;
    let sessionId: string | null = null;
    let baoTri: unknown;
    if (hit.r.access !== "public") {
      const cur = await opts.currentStaff(request, env, exec);
      if (!cur) return error(401, "unauthenticated", "Chưa đăng nhập hoặc đã hết hạn đăng nhập.");
      staff = cur.staff;
      sessionId = cur.sessionId;
      baoTri = cur.baoTri;
      // ADR-0180 Đ3: cổng bảo trì xét quyền THẬT — Toàn quyền đang "xem như" vai khác vẫn được miễn (không bao giờ tự khoá mình). Các cổng dưới theo bộ HIỆU LỰC.
      const staffThat: StaffProfile = { ...staff, permissions: [...quyenThat(staff)] };
      const maintenance = await opts.injected.maintenanceBlock(env, staffThat, baoTri);
      if (maintenance) return maintenance;
      // ADR-0014 điều 2: SUPER_ADMIN = any ở mọi thao tác, kể cả admin.manage — không thay thế ADMIN, nên tài khoản chỉ giữ SUPER_ADMIN (không giữ ADMIN)
      // vẫn phải dùng được route access "admin" (bản đồ quyền — MATRIX — đã cho phép; cổng thô này chỉ đi theo, không siết chặt hơn).
      if (hit.r.access === "admin" && !passesAdminGate(staff)) return error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
      if (hit.r.access === "accounts" && !passesAccountsGate(staff)) return error(403, "forbidden", "Tài khoản này không quản lý được tài khoản.");
      if (hit.r.access === "office" && !isOffice(staff)) return error(403, "forbidden", "Tài khoản này chỉ dùng cho việc được giao, không dùng màn hình này.");
      if (hit.r.access === "orders" && !canAccessOrders(staff)) return error(403, "forbidden", "Tài khoản này không dùng được màn hình đơn.");
    }
    const who = staff;
    // Mốc bắt đầu request (trước handler): dòng nhật ký do handler ghi luôn có created_at ≥ mốc này (đồng hồ một request không lùi) — xem `batDau` ở trên.
    const batDau = new Date().toISOString();
    // `envH` = env đưa cho handler và cho các hàm tiêm có câu đi vào CHÍNH lô của handler (ADR-0094 đặc tả §3.5 bẫy 6) — bản BỌC khi lệnh mang vé. Việc
    // bắn-và-quên (Bảng tin, đóng kết nối, gõ cửa) ghi trong waitUntil, KHÔNG thuộc lô của lệnh ⇒ luôn dùng `env` gốc (không ăn vé, không bị từ chối).
    const chayHandler = (envH: Env): Promise<Response> => hit.r.handler({
      request, env: envH, exec, url, params: hit.params, staff, sessionId, baoTri,
      isAssigned: (orderId) => (who ? opts.injected.isAssigned(envH, who.id, orderId) : Promise.resolve(false)),
      // Bán hàng phụ trách (ADR-0142). Lười: kiểm lúc GỌI — khung thử cũ không tiêm vẫn chạy route khác; thiếu tiêm thì isSalesOwner = false (từ chối), hàm khác ném lỗi.
      isSalesOwner: (orderId) => (who && typeof opts.injected.banHang === "function" ? opts.injected.banHang(envH).laBanHangPhuTrach(who.id, orderId) : Promise.resolve(false)),
      banHang: banHangLuoi(opts, envH),
      newOrderHandler: (staffId) => (who ? opts.injected.newOrderHandler(envH, who, staffId) : Promise.resolve(NOT_SIGNED_IN)),
      ordersWithHandler: (orderIds) => opts.injected.ordersWithHandler(envH, orderIds),
      myHandledOrderIds: () => (who ? opts.injected.handledOrderIdsOf(envH, who.id) : Promise.resolve([])),
      partyAccount: (partyId) => (who ? opts.injected.partyAccount(envH, who, partyId) : Promise.resolve({ linked: true, manageable: false } as const)),
      baoThayDoi: (e) => {
        if (!who) return; // route công khai: không ai "báo" thay mặt.
        exec.waitUntil(Promise.resolve().then(() => opts.injected.baoThayDoi(env, who, e, batDau)).catch((err) => ghiLoiBangTin("bao", err)));
      },
      baoThayDoiChuyen: (e) => {
        if (!who || typeof opts.injected.baoThayDoiChuyen !== "function") return;
        exec.waitUntil(Promise.resolve().then(() => opts.injected.baoThayDoiChuyen(env, who, e)).catch((err) => ghiLoiBangTin("bao_chuyen", err)));
      },
      baoPhieuDangKyMoi: (maPhieu) => {
        if (typeof opts.injected.baoPhieuDangKyMoi !== "function") return;
        exec.waitUntil(Promise.resolve().then(() => opts.injected.baoPhieuDangKyMoi(env, maPhieu)).catch((err) => ghiLoiBangTin("bao_phieu_dang_ky", err)));
      },
      // ADR-0292 Đ3: đọc phiếu lỗi thì hộp thông báo chỉ thiếu tin phiếu, không hỏng cả hộp.
      phieuDangKyMoi: async (tu) => { if (typeof opts.injected.phieuDangKyMoi !== "function") return []; try { return await opts.injected.phieuDangKyMoi(envH, tu); } catch (e) { console.error("phieu_dang_ky_moi_loi", e instanceof Error ? e.name : "loi"); return []; } },
      dongBangTin: (muc) => {
        exec.waitUntil(Promise.resolve().then(() => opts.injected.dongBangTin(env, muc)).catch((err) => ghiLoiBangTin("dong", err)));
      },
      giaoLoDay: (ds) => opts.injected.giaoLoDay(env, ds),
      // Thiếu hàm tiêm (khung thử cố ý) → null: route chặn, không đoán (I25). Kiểm lúc GỌI, không lúc dựng app (typeof — JS không kiểm kiểu).
      mocToiThieu: () => (typeof opts.injected.mocToiThieu === "function" ? opts.injected.mocToiThieu(envH) : Promise.resolve(null)),
      chuaKichHoat: (staffId) => opts.injected.chuaKichHoat(envH, staffId),
      // Thiếu hàm tiêm (app dựng bằng injected cũ) ⇒ false = «chưa kết luận» ⇒ cổng gộp chặn hồ sơ còn dấu (kiểm lúc GỌI, typeof — JS không kiểm kiểu).
      hauKiemDaKetLuan: (partyId) => (typeof opts.injected.hauKiemDaKetLuan === "function" ? opts.injected.hauKiemDaKetLuan(envH, partyId) : Promise.resolve(false)),
      taiKhoanChuaKichHoat: () => opts.injected.taiKhoanChuaKichHoat(envH),
      loDuyetDangKy: (v) => opts.injected.loDuyetDangKy(envH, v),
      loXoaTaiKhoanChoPhieu: (actor, staffId, v) => opts.injected.loXoaTaiKhoanChoPhieu(envH, actor, staffId, v),
      loKhoiPhucTaiKhoanChoPhieu: (actorId, staffId, v) => opts.injected.loKhoiPhucTaiKhoanChoPhieu(envH, actorId, staffId, v),
      taiKhoanCuaPhieuDaXoa: (staffId) => opts.injected.taiKhoanCuaPhieuDaXoa(envH, staffId),
      vungDon: () => (typeof opts.injected.vungDon === "function" ? opts.injected.vungDon(envH) : Promise.resolve([])),
      diemDenPhiDon: () => (typeof opts.injected.diemDenPhiDon === "function" ? opts.injected.diemDenPhiDon(envH) : Promise.resolve([])),
      chinhSachGiaoDien: async () => {
        if (!who || typeof opts.injected.chinhSachGiaoDien !== "function") return [];
        try {
          return await opts.injected.chinhSachGiaoDien(envH, who);
        } catch (e) {
          console.error("chinh_sach_giao_dien_doc_loi", e instanceof Error ? e.message : "?"); // chính sách là bề mặt: đọc hỏng ⇒ mặc định đầy đủ, không chặn lập đơn
          return [];
        }
      },
      // ADR-0104 Đ2.1: `sauKhiGhi` bọc thêm việc báo Bảng tin / tin chuyến cho từng khúc thắng (khuôn baoThayDoiChuyen bên trên — bắn-và-quên, env gốc).
      dongBoChuyen: async (x) => {
        if (!who || typeof opts.injected.dongBoChuyen !== "function") return dongBoDiThang(x);
        const d = await opts.injected.dongBoChuyen(envH, who, x);
        return {
          ...d,
          sauKhiGhi: (kq) => {
            const r = d.sauKhiGhi(kq);
            if (typeof opts.injected.baoThayDoiChuyen === "function") {
              for (const b of r.bao) exec.waitUntil(Promise.resolve().then(() => opts.injected.baoThayDoiChuyen(env, who, b)).catch((err) => ghiLoiBangTin("bao_chuyen", err)));
            }
            return r;
          },
        };
      },
      nguongHetHan: () => (typeof opts.injected.nguongHetHan === "function" ? opts.injected.nguongHetHan(envH) : Promise.resolve(NGUONG_MAC_DINH)),
      huongDanVien: () => (typeof opts.injected.huongDanVien === "function" ? opts.injected.huongDanVien(envH) : Promise.resolve([])),
      nhanNhanVien: (ids) =>
        typeof opts.injected.nhanNhanVien !== "function" ? Promise.resolve(null) : ids.length === 0 ? Promise.resolve(new Map()) : opts.injected.nhanNhanVien(envH, ids),
      taiKhoanXacMinh: () => (who && typeof opts.injected.taiKhoanXacMinh === "function" ? opts.injected.taiKhoanXacMinh(envH) : Promise.resolve([])),
      nguoiQuanLyCoHieuLuc: (org) => (who && typeof opts.injected.nguoiQuanLyCoHieuLuc === "function" ? opts.injected.nguoiQuanLyCoHieuLuc(envH, org) : Promise.resolve(null)),
      taiKhoanGanDuoc: (p) => (who && typeof opts.injected.taiKhoanGanDuoc === "function" ? opts.injected.taiKhoanGanDuoc(envH, p) : Promise.resolve("KHONG_TAI_KHOAN" as const)),
      conQuyenMoi: (id, org) => (who && id && typeof opts.injected.conQuyenMoi === "function" ? opts.injected.conQuyenMoi(envH, id, org) : Promise.resolve(false)),
      luotThu: {
        giu: (k, max, ms) => (who && typeof opts.injected.luotThuGiu === "function" ? opts.injected.luotThuGiu(envH, k, max, ms) : Promise.resolve({ allowed: false as const, retryAfterSeconds: 60 })),
        bo: (ids) => (typeof opts.injected.luotThuBo === "function" ? opts.injected.luotThuBo(envH, ids) : Promise.resolve()),
      },
      cauAnDanhPhien: (id, at, by) => (typeof opts.injected.cauAnDanhPhien === "function" ? opts.injected.cauAnDanhPhien(envH, id, at, by) : null),
      cauGoEmailDangNhap: (id) => (typeof opts.injected.cauGoEmailDangNhap === "function" ? opts.injected.cauGoEmailDangNhap(envH, id) : null),
      hanGiuPhienNgay: () => (who && typeof opts.injected.hanGiuPhienNgay === "function" ? opts.injected.hanGiuPhienNgay(envH) : Promise.resolve(null)),
      taiXeLaiChang: (legId) =>
        who && who.partyId && typeof opts.injected.taiXeLaiChang === "function" ? opts.injected.taiXeLaiChang(envH, who.partyId, legId) : Promise.resolve(false),
      soNamGiuAnh: () => (who && typeof opts.injected.soNamGiuAnh === "function" ? opts.injected.soNamGiuAnh(envH) : Promise.resolve(null)),
      cauXoaAnhTheoPhieu: (pid, at, by) => (typeof opts.injected.cauXoaAnhTheoPhieu === "function" ? opts.injected.cauXoaAnhTheoPhieu(envH, pid, at, by) : []),
      xoaKhoAnhTheoPhieu: (pid) => (typeof opts.injected.xoaKhoAnhTheoPhieu === "function" ? opts.injected.xoaKhoAnhTheoPhieu(envH, pid) : Promise.resolve()),
      benDatCuaToi: () => (who && typeof opts.injected.benDatCuaToi === "function" ? opts.injected.benDatCuaToi(envH, who) : Promise.resolve(null)),
      tuCachCuaToi: () => (who && typeof opts.injected.tuCachCuaToi === "function" ? opts.injected.tuCachCuaToi(envH, who) : Promise.resolve([])),
      benDangThayMat: async (tuCach) => chonTuCach(who && typeof opts.injected.tuCachCuaToi === "function" ? await opts.injected.tuCachCuaToi(envH, who) : [], tuCach),
      laQuanLyCuaBen: (partyId) =>
        who && partyId !== null && who.permissions.includes("PARTNER") && typeof opts.injected.laQuanLyCuaBen === "function" ? opts.injected.laQuanLyCuaBen(envH, who, partyId) : Promise.resolve(false),
      toChucToiQuanLy: () =>
        who && who.permissions.includes("PARTNER") && typeof opts.injected.toChucToiQuanLy === "function" ? opts.injected.toChucToiQuanLy(envH, who) : Promise.resolve([]),
      nguoiLapConThayMat: (sid, org) => (who && typeof opts.injected.nguoiLapConThayMat === "function" ? opts.injected.nguoiLapConThayMat(envH, sid, org) : Promise.resolve(false)),
      cheDoThanhVien: (org) => (who && typeof opts.injected.cheDoThanhVien === "function" ? opts.injected.cheDoThanhVien(envH, org) : Promise.resolve("SOAN_VA_GUI" as const)),
      dichVuBiChanChoToi: (codes) =>
        who && codes.length > 0 && typeof opts.injected.dichVuBiChanChoToi === "function" ? opts.injected.dichVuBiChanChoToi(envH, who, codes) : Promise.resolve(new Set<string>()),
      danhMucTraSauDichVu: () => (who && typeof opts.injected.danhMucTraSauDichVu === "function" ? opts.injected.danhMucTraSauDichVu(envH) : Promise.resolve(null)),
      // Lười (kế hoạch R9): gọi opts.injected.gopHoSo(env) trong từng phương thức — app dựng bằng injected cũ (src/shared/router.test.ts) không vỡ ở route khác.
      gopHoSo: {
        viecCua: (id) => opts.injected.gopHoSo(envH).viecCua(id),
        donNguoiDat: (id) => opts.injected.gopHoSo(envH).donNguoiDat(id),
        conNoTraSau: (id) => opts.injected.gopHoSo(envH).conNoTraSau(id),
        donTraSauDaXacNhan: (id) => opts.injected.gopHoSo(envH).donTraSauDaXacNhan(id),
        coHanMucTraSauMo: (id) => opts.injected.gopHoSo(envH).coHanMucTraSauMo(id),
        cauDongHanMucKhiHetVai: (id, at, by) => opts.injected.gopHoSo(envH).cauDongHanMucKhiHetVai(id, at, by),
        cauDoiDon: (tu, sang, at) => opts.injected.gopHoSo(envH).cauDoiDon(tu, sang, at),
        laDoiTacTraPhi: (id) => opts.injected.gopHoSo(envH).laDoiTacTraPhi(id),
        soDongNo: (id) => opts.injected.gopHoSo(envH).soDongNo(id),
        soDangNhap: () => opts.injected.gopHoSo(envH).soDangNhap(),
      },
      viecDoKhiThoiVai: (id, vai) => (typeof opts.injected.viecDoKhiThoiVai !== "function" ? Promise.resolve(null) : opts.injected.viecDoKhiThoiVai(envH, id, vai)),
      nhapKeToanCuaDon: (ids) =>
        typeof opts.injected.nhapKeToanCuaDon !== "function" ? Promise.resolve(null) : ids.length === 0 ? Promise.resolve(new Set<string>()) : opts.injected.nhapKeToanCuaDon(envH, ids),
      daThuCuaDon: (id) => (typeof opts.injected.daThuCuaDon !== "function" ? Promise.resolve(null) : opts.injected.daThuCuaDon(envH, id)),
      cauCocKhiXacNhan: (i) => (typeof opts.injected.cauCocKhiXacNhan !== "function" ? Promise.resolve(null) : opts.injected.cauCocKhiXacNhan(envH, i)),
      cauPhiDonTrenSo: (i) => (typeof opts.injected.cauPhiDonTrenSo !== "function" ? Promise.resolve(null) : opts.injected.cauPhiDonTrenSo(envH, i)),
      kiemTraSau: (i) => (typeof opts.injected.kiemTraSau !== "function" ? Promise.resolve(null) : opts.injected.kiemTraSau(envH, i)),
      cauGacPhienBanTraSau: (partyId, version, at) => (typeof opts.injected.cauGacPhienBanTraSau !== "function" ? [] : opts.injected.cauGacPhienBanTraSau(envH, partyId, version, at)),
      traSauCuaDon: (id) => (typeof opts.injected.traSauCuaDon !== "function" ? Promise.resolve(null) : opts.injected.traSauCuaDon(envH, id)),
      // Đọc lỗi (cơ sở dữ liệu trục trặc giữa chừng) ⇒ null ⇒ lệnh trả 503 «chưa đọc được công nợ», không phải 500 thô (người kiểm độc lập 17/12).
      kiemDuyetTraSau: async (i) => { if (typeof opts.injected.kiemDuyetTraSau !== "function") return null; try { return await opts.injected.kiemDuyetTraSau(envH, i); } catch (e) { console.error("duyet_tra_sau_cong_loi", e instanceof Error ? e.name : "loi"); return null; } },
      // Công tắc chỉ quyết việc HIỆN NÚT: đọc lỗi ⇒ false (nút ẩn), không làm hỏng cả trang đơn. Lệnh duyệt hỏi lại cổng và trả 503 / 409 thật.
      duyetTraSauBat: async () => { if (typeof opts.injected.duyetTraSauBat !== "function") return false; try { return (await opts.injected.duyetTraSauBat(envH)) === true; } catch { return false; } },
      donDuVe: async (id) => { if (typeof opts.injected.donDuVe !== "function") return "khong_doc_duoc"; try { return await opts.injected.donDuVe(envH, id); } catch { return "khong_doc_duoc"; } },
      doiTacTuGhiDuoc: (nguoiLap, ben) => (typeof opts.injected.doiTacTuGhiDuoc !== "function" ? Promise.resolve(true) : opts.injected.doiTacTuGhiDuoc(envH, nguoiLap, ben)),
      kenhThuHienTai: async () => {
        if (typeof opts.injected.kenhThuHienTai !== "function") return 1;
        try {
          const v = await opts.injected.kenhThuHienTai(envH);
          return v === 0 || v === 1 ? v : null;
        } catch {
          return null;
        }
      },
      mocSoLuongA: async () => {
        if (typeof opts.injected.mocSoLuongA !== "function") return { moc: null };
        try { return { moc: await opts.injected.mocSoLuongA(envH) }; } catch (e) { console.error("moc_so_luong_a_loi", e instanceof Error ? e.name : "loi"); return null; }
      },
      veDaMoCuaDon: (id) => (typeof opts.injected.veDaMoCuaDon !== "function" ? Promise.resolve(null) : opts.injected.veDaMoCuaDon(envH, id)),
      soVeDaDungTheoDichVu: (id) => (typeof opts.injected.soVeDaDungTheoDichVu !== "function" ? Promise.resolve(new Map<string, number>()) : opts.injected.soVeDaDungTheoDichVu(envH, id)),
      cauChanDuoiSoDaDung: (orderId, serviceId, n) => (typeof opts.injected.cauChanDuoiSoDaDung !== "function" ? null : opts.injected.cauChanDuoiSoDaDung(envH, orderId, serviceId, n)),
      veHangNgoaiDaMoCuaDon: (id) => (typeof opts.injected.veHangNgoaiDaMoCuaDon !== "function" ? Promise.resolve(null) : opts.injected.veHangNgoaiDaMoCuaDon(envH, id)),
      chanKhaiCocLai: (id) =>
        typeof opts.injected.chanKhaiCocLai !== "function"
          ? Promise.resolve({ status: 503 as const, code: "dat_coc_chua_kiem", message: "Chưa kiểm được tiền đặt cọc của đơn cũ — báo người phụ trách hệ thống." })
          : opts.injected.chanKhaiCocLai(envH, id),
      // ADR-0153: câu của kho vé đi vào CHÍNH lô của lệnh (huỷ) hoặc lô riêng sau lệnh ⇒ dùng `envH` như `dongBoChuyen`.
      capVeSauXacNhan: async (id, chiBaoMa) => { if (who && typeof opts.injected.capVeSauXacNhan === "function") await opts.injected.capVeSauXacNhan(envH, who, id, chiBaoMa); },
      dichVuChoVe: async (id) => (typeof opts.injected.dichVuChoVe === "function" ? opts.injected.dichVuChoVe(envH, id) : []),
      tienDonVe: async (id) => (typeof opts.injected.tienDonVe === "function" ? opts.injected.tienDonVe(envH, id) : null),
      soCanThuKhach: async (id) => (typeof opts.injected.soCanThuKhach === "function" ? opts.injected.soCanThuKhach(envH, id) : null),
      soKhachTraDoiTac: async (id) => {
        if (typeof opts.injected.soKhachTraDoiTac !== "function") return null;
        try { return await opts.injected.soKhachTraDoiTac(envH, id); } catch (e) { console.error("so_khach_tra_doi_tac_loi", e instanceof Error ? e.name : "loi"); return null; }
      },
      traVeKhiHuy: async (id, lyDo, chanVeDaMoTraSau) => (who && typeof opts.injected.traVeKhiHuy === "function" ? opts.injected.traVeKhiHuy(envH, who, id, lyDo, chanVeDaMoTraSau) : []),
      canBangVeSauSuaKhach: async (id) => { if (who && typeof opts.injected.canBangVeSauSuaKhach === "function") await opts.injected.canBangVeSauSuaKhach(envH, who, id); },
      donChoCapBu: async (ma, toiDa) => (typeof opts.injected.donChoCapBu === "function" ? opts.injected.donChoCapBu(envH, ma, toiDa) : { ids: [], conNua: false }),
      dienDoiTacCuaDon: async (id) => {
        if (typeof opts.injected.dienDoiTacCuaDon !== "function") return null;
        try { return await opts.injected.dienDoiTacCuaDon(envH, id); } catch { return null; }
      },
      // ADR-0238: ba câu hỏi của lệnh Xoá đơn — thiếu tiêm hoặc ném lỗi ⇒ null (route từ chối kín; chỉ ghi TÊN lỗi, không dữ liệu).
      xoaHan: who && typeof opts.injected.xoaHan === "function" ? opts.injected.xoaHan(envH, request, who.phone) : null,
      xoaHanLoai: who && typeof opts.injected.xoaHanLoai === "function" ? opts.injected.xoaHanLoai(envH, request, who.phone) : null,
      donDaCoTien: async (id) => {
        if (typeof opts.injected.donDaCoTien !== "function") return null;
        try { return await opts.injected.donDaCoTien(envH, id); } catch (e) { console.error("don_da_co_tien_loi", e instanceof Error ? e.name : "loi"); return null; }
      },
      donConKhachTrenChuyenMo: async (id) => {
        if (typeof opts.injected.donConKhachTrenChuyenMo !== "function") return null;
        try { return await opts.injected.donConKhachTrenChuyenMo(envH, id); } catch (e) { console.error("don_con_khach_tren_chuyen_loi", e instanceof Error ? e.name : "loi"); return null; }
      },
      donConVeMo: async (id) => {
        if (typeof opts.injected.donConVeMo !== "function") return null;
        try { return await opts.injected.donConVeMo(envH, id); } catch (e) { console.error("don_con_ve_mo_loi", e instanceof Error ? e.name : "loi"); return null; }
      },
      // Ba cổng ghi Thùng rác (đơn — Phần 1; hồ sơ, tài khoản — Phần 2) dùng MỘT thân `chanGhiTheoThungRac` (soát Task 5, nhỏ 6), mỗi cổng câu 503 riêng.
      chanGhiDonDaXoa: (...ids) => chanGhiTheoThungRac(envH, ids, opts.injected.donTrongThungRac, "chan_ghi_don_da_xoa_loi", CAU_CHUA_KIEM_DON),
      chanGhiHoSoDaXoa: (...ids) => chanGhiTheoThungRac(envH, ids, opts.injected.hoSoTrongThungRac, "chan_ghi_ho_so_da_xoa_loi", CAU_CHUA_KIEM_HO_SO),
      chanGhiTaiKhoanDaXoa: (...ids) => chanGhiTheoThungRac(envH, ids, opts.injected.taiKhoanTrongThungRac, "chan_ghi_tai_khoan_da_xoa_loi", CAU_CHUA_KIEM_TAI_KHOAN),
      // ADR-0238 Phần 3 (ruling 1): cổng ghi cấu hình — cùng thân, mỗi loại câu 503 riêng; hàm tiêm thiếu ⇒ `undefined` ⇒ 503.
      chanGhiCauHinhDaXoa: (loai, ...ids) => {
        const f = opts.injected.cauHinhTrongThungRac;
        return chanGhiTheoThungRac(envH, ids, typeof f === "function" ? (e, id) => f(e, loai, id) : undefined, "chan_ghi_cau_hinh_da_xoa_loi", CAU_CHUA_KIEM_CAU_HINH[loai] ?? CAU_CHUA_KIEM_CAU_HINH.dich_vu);
      },
      vuongXoaCauHinh: (loai, ma) => { const f = opts.injected.vuongXoaCauHinh; return hoiKin(`vuong_${loai}`, typeof f === "function" ? () => f(envH, loai, ma) : null); },
      cauGacXoaCauHinh: (loai, ma) => { const f = opts.injected.cauGacXoaCauHinh; return hoiKin(`gac_${loai}`, typeof f === "function" ? () => f(envH, loai, ma) : null); },
      maCauHinhDaXoa: (loai) => { const f = opts.injected.maCauHinhDaXoa; return hoiKin(`ma_da_xoa_${loai}`, typeof f === "function" ? () => f(envH, loai) : null); },
      // Vòng sửa 1 (I-1): câu gác đi vào CHÍNH lô Xoá ⇒ dựng trên `envH` (khuôn `cauChanDuoiSoDaDung`). Thiếu tiêm / ném lỗi ⇒ null.
      cauChanKhachTrenChuyen: (id) => dungCauGac("chan_khach", () => opts.injected.cauChanKhachTrenChuyen?.(envH, id)),
      cauChanVeMo: (id) => dungCauGac("chan_ve", () => opts.injected.cauChanVeMo?.(envH, id)),
      cauChanDonCoTien: (id) => dungCauGac("chan_tien", () => opts.injected.cauChanDonCoTien?.(envH, id)),
      // ADR-0238 Phần 2 (Task 2): câu gác đi vào CHÍNH lô Xoá ⇒ dựng trên `envH` (khuôn cauChanDonCoTien).
      vuongXoaHoSo: (id) => { const f = opts.injected.vuongXoaHoSo; return hoiKin("vuong_ho_so", typeof f === "function" ? () => f(envH, id) : null); },
      cauGacXoaHoSo: (id) => { const f = opts.injected.cauGacXoaHoSo; return hoiKin("gac_ho_so", typeof f === "function" ? () => f(envH, id) : null); },
      vuongXoaTaiKhoan: (id) => { const f = opts.injected.vuongXoaTaiKhoan; return hoiKin("vuong_tai_khoan", typeof f === "function" ? () => f(envH, id) : null); },
      cauGacXoaTaiKhoan: (id, partyId) => { const f = opts.injected.cauGacXoaTaiKhoan; return hoiKin("gac_tai_khoan", typeof f === "function" ? () => f(envH, id, partyId) : null); },
      // ADR-0238 Phần 2 (Task 3): câu của parties / thongbao đi vào CHÍNH lô Xoá / Khôi phục tài khoản ⇒ dựng trên `envH` (khuôn cauChanDonCoTien). Thiếu tiêm / ném lỗi ⇒ null.
      cauHoSoTaiKhoanVaoThungRac: (id, v) => dungCauGac("ho_so_tk_vao", () => opts.injected.cauHoSoTaiKhoanVaoThungRac?.(envH, id, v)),
      cauHoSoTaiKhoanRaThungRac: (id, v) => dungCauGac("ho_so_tk_ra", () => opts.injected.cauHoSoTaiKhoanRaThungRac?.(envH, id, v)),
      cauTatThongBaoTaiKhoan: (id, at, by) => dungCauGac("tat_thong_bao_tk", () => opts.injected.cauTatThongBaoTaiKhoan?.(envH, id, at, by)),
      cauGacHoSoChuaCoTaiKhoan: (id) => dungCauGac("ho_so_chua_tk", () => opts.injected.cauGacHoSoChuaCoTaiKhoan?.(envH, id)),
      donChoQuet: async (orderId, serviceId, staffId) => {
        if (!who || who.id !== staffId || typeof opts.injected.donChoQuet !== "function") return null;
        try { return await opts.injected.donChoQuet(envH, who, orderId, serviceId); } catch { return null; }
      },
      dichVuChoDoiChieu: async (ngay) => {
        if (typeof opts.injected.dichVuChoDoiChieu !== "function") return null;
        try { return await opts.injected.dichVuChoDoiChieu(envH, ngay); } catch { return null; }
      },
      demDonTrongKhoangNgay: async (q) => {
        if (typeof opts.injected.demDonTrongKhoangNgay !== "function") return null;
        try { return await opts.injected.demDonTrongKhoangNgay(envH, q); } catch { return null; }
      },
      hoiDaChup: (q) => (typeof opts.injected.hoiDaChup !== "function" ? Promise.resolve(null) : opts.injected.hoiDaChup(envH, q).then((ngay) => ({ ngay }))),
      chuyenChoTin: (q) =>
        // Không hỏi chuyến NÀO và không hỏi chặng nào → không truy vấn. Hỏi CHỈ chặng (MQ-07) vẫn phải gọi hàm thật — chuyến suy từ suất của chặng.
        typeof opts.injected.chuyenChoTin !== "function" ? Promise.resolve(null)
          : q.tripIds.length === 0 && !q.legIds?.length ? Promise.resolve({ chuyen: [], vang: [] }) : opts.injected.chuyenChoTin(envH, q),
    } as Ctx);

    // ---- LỚP CHỐNG GHI TRÙNG (ADR-0094 đ3; đặc tả §3.3 bước 1–8), giai đoạn 1. SAU mọi cổng (đăng nhập, bảo trì, access), TRƯỚC handler; chỉ route GHI có
    // đăng nhập, không nằm trong tệp miễn (src/shared/lan-gui-mien.ts).
    if (!WRITE_METHODS.has(request.method) || !who || laMienLanGui(request.method, hit.r.path)) return chayHandler(env);
    const lanGui = opts.injected.lanGui;
    if (typeof lanGui !== "object" || lanGui === null) {
      // T18: thiếu phần tiêm thì TỪ CHỐI lệnh ghi, không lặng lẽ tắt lớp.
      console.error(JSON.stringify({ level: "error", event: "server_misconfigured", message: "Thiếu injected.lanGui (lớp chống ghi trùng)." }));
      return error(500, "server_misconfigured", "Hệ thống chưa được cấu hình đúng. Hãy báo quản trị viên.");
    }
    const duong = `${request.method} ${hit.r.path}`; // MẪU route — không id, không dữ liệu
    const ve = request.headers.get(HEADER_VE);
    if (ve === null) {
      // Bước 1, giai đoạn 1 (đ7): thiếu vé ⇒ cho qua và ĐẾM (máy còn bản cũ). Bản siết sẽ trả 400.
      console.warn(JSON.stringify({ event: "thieu_ma_lan_gui", duong }));
      return chayHandler(env);
    }
    if (!kiemKhoa(ve)) return error(400, "ma_lan_gui_sai_dang", "Mã lần gửi không hợp lệ. Tải lại trang rồi thử lại.");

    // Bước 2: vân tay của phương thức + đường dẫn thật (kèm query) + thân THÔ — đọc từ bản sao, handler đọc bản gốc.
    const vanTay = await lanGui.vanTay(env, request.method, url.pathname + url.search, await request.clone().text());
    const tra = () => lanGui.tra(env.DB, who.id, ve);
    /** Bước 3a–3d: trả lời cho lần gửi trúng một vé đã có dòng. */
    const traLoiVeCo = (dong: DongVe): Response => {
      const loai = phanLoai(dong, vanTay, Date.now());
      if (loai === "khac_noi_dung") return error(422, "ma_lan_gui_khac_noi_dung", "Lần gửi trước đã ghi với nội dung khác. Tải lại để xem.");
      if (loai === "dang_xu_ly") return error(409, "dang_xu_ly", "Lần bấm trước đang được xử lý. Chờ chút rồi thử lại.");
      exec.waitUntil(lanGui.tangLap(env.DB, who.id, ve).catch((e) => ghiLoiLanGui("tang_lap", e))); // A-1
      const p = thanPhatLai(dong, loai);
      return json(p.body, p.status, { [HEADER_PHAT_LAI]: "true" });
    };

    const dong0 = await tra(); // Bước 3: tra trước bằng env GỐC
    if (dong0) return traLoiVeCo(dong0);

    // Bước 4: handler chạy với env BỌC — lô ghi đầu tiên thành công mang câu chèn vé.
    const boc = bocDb(env.DB, (g) => lanGui.cauChenVe(g, { staffId: who.id, khoa: ve, vanTay, duong, at: new Date().toISOString() }));
    const capNhat = (maTra: number, maLoi: string | null, ketQua: string | null): void =>
      exec.waitUntil(lanGui.capNhatKetQua(env.DB, { staffId: who.id, khoa: ve, maTra, maLoi, ketQua, at: new Date().toISOString() }).catch((e) => ghiLoiLanGui("cap_nhat", e)));
    let res: Response;
    try {
      res = await chayHandler({ ...env, DB: boc.db });
    } catch (e) {
      boc.dong();
      ghiNhieuLan(duong, boc.soLanGhi());
      if (boc.dungVe()) {
        // Bước 5 ở nhánh NÉM (handler ném lại lỗi đụng vé — vd createOrder): không tin lỗi của handler; tra lại, không thấy thì "đang xử lý" (không 500).
        const d = await tra();
        return d ? traLoiVeCo(d) : error(409, "dang_xu_ly", "Lần bấm trước đang được xử lý. Chờ chút rồi thử lại.");
      }
      if (boc.daGhiVe()) capNhat(500, null, null); // Bước 8: đã ghi vé ⇒ lần sau "đã ghi, tải lại để xem"
      else {
        // Bước 7 ở nhánh ném (lỗi khác, nhưng một lần gửi đồng thời cùng vé có thể đã thắng): tra lại một lần.
        const d = await tra();
        if (d) return traLoiVeCo(d);
      }
      throw e;
    }
    boc.dong(); // lệnh ghi trễ của handler (waitUntil) đi thẳng D1 gốc
    ghiNhieuLan(duong, boc.soLanGhi());
    if (boc.dungVe()) {
      // Bước 5: lô đụng khoá vé (lần gửi đồng thời đã thắng) — KHÔNG tin phản hồi handler tự dựng (có thể đã nuốt lỗi).
      const d = await tra();
      if (d) return traLoiVeCo(d);
      return error(409, "dang_xu_ly", "Lần bấm trước đang được xử lý. Chờ chút rồi thử lại.");
    }
    if (boc.daGhiVe()) {
      // Bước 6: ghi kết quả lần đầu (chạy nền). Mã lỗi máy chỉ khi 4xx; địa chỉ kết quả chỉ khi 2xx và là đường dẫn nội bộ chỉ chứa id.
      const maLoi = res.status >= 400 && res.status < 500 ? await maLoiCua(res) : null;
      capNhat(res.status, maLoi, res.status < 300 ? ketQuaDeLuu(res.headers.get("location")) : null);
      return res;
    }
    if (res.status >= 400) {
      // Bước 7: handler báo lỗi mà lệnh này không ghi vé — có thể một lần gửi đồng thời cùng vé đã thắng (vd handler đọc thấy "đã có" rồi trả 409).
      const d = await tra();
      if (d) return traLoiVeCo(d);
    }
    return res;
  }

  return {
    async fetch(request: Request, env: Env, exec: ExecutionContext): Promise<Response> {
      try {
        return await dispatch(request, env, exec);
      } catch (e) {
        const requestId = request.headers.get("cf-ray") ?? crypto.randomUUID();
        // Sổ tiền lượt 1 (ADR-0025 đ4; kiểm độc lập T-1): route đã đọc "chưa Đã giao" nhưng người khác bấm Đã giao / Hoàn thành giữa lúc đọc và lúc ghi →
        // trigger 0044 RAISE (`order_delivered:` / `order_completed:`), cả lô đã huỷ. Trả 409 câu cố định (không lộ chữ thô của CSDL), không 500 chung.
        const msg = e instanceof Error ? e.message : String(e);
        if (/\border_(delivered|completed):/.test(msg)) {
          console.warn(JSON.stringify({ level: "warn", event: "order_delivered_race", requestId, method: request.method, path: new URL(request.url).pathname }));
          return json({ error: { code: "order_delivered", message: "Đơn đã ở bước Đối tác đã trả đủ (vừa có người bấm) — không sửa được nữa. Tải lại để xem đơn mới nhất." } }, 409);
        }
        // ADR-0238 / ADR-0164 Đ4 (Trọng tâm soát 1): lệnh ghi vào bản ghi đã ở Thùng rác (người khác vừa xoá giữa lúc đọc và lúc ghi) → trigger 0196 RAISE `da_xoa: …`, cả lô đã huỷ.
        // Trả 410 câu đã chốt (không lộ chữ thô của CSDL), không 500 chung.
        if (/\bda_xoa:/.test(msg)) {
          console.warn(JSON.stringify({ level: "warn", event: "da_xoa_race", requestId, method: request.method, path: new URL(request.url).pathname }));
          return json({ error: { code: MA_DA_XOA, message: CAU_DA_XOA } }, HTTP_DA_XOA);
        }
        const err = e instanceof Error ? { name: e.name, message: e.message, stack: e.stack } : { message: String(e) };
        console.error(JSON.stringify({ level: "error", event: "unhandled", requestId, method: request.method, path: new URL(request.url).pathname, error: err }));
        return json({ error: { code: "internal", message: cauLoiHeThong(requestId), requestId } }, 500);
      }
    },
  };
}
