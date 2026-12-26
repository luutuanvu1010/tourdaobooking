// THÔNG BÁO HỆ THỐNG (ADR-0034) — luật thuần dùng chung server ↔ web/: tin về đơn là HÌNH CHIẾU của audit_log; một hàm lọc cho cả số đỏ
// lẫn danh sách. Không I/O. Luật quyền chỉ qua can()/hasPermission/isOffice và các hàm của bang-tin.ts — không viết tay luật mới.
import { duocThayTinDoi, duocThayTinDon, nhanKetNoi, nhanSuKien, type TrangThaiPhuTrach } from "./bang-tin.ts";
import { can, coQuyenTien, hasPermission, holdsPartner, isExternalPermission, isOffice, MA_VAI, PERMISSION_LABEL, type PermissionCode, type PermissionHolder } from "./permissions.ts";
import type { GuiThongBaoRequest, HopThongBaoResponse, LoaiTin, NguoiNhanTin, TinDto } from "./contracts.ts";
import { tinChuyenCho, tinGioHenCho, type ChuyenCuaChang, type DongChuyen, type NguoiNhanChuyen } from "./tin-chuyen.ts";
import { HANH_DONG_DOI_SO_KHACH } from "./audit-actions.ts";
import { phanDoiCuaTin, type PhanDoiTin } from "./tin-doi-don.ts";
import { trangThaiLoiMoi } from "./ban-hang-phu-trach.ts";

/**
 * Tập hành động của view hộp thư `v_aud_order_event` (khai MỘT nơi; bài src/migrations-tin-cho-xac-nhan.test.ts buộc view = ĐÚNG tập này, và mọi hành động gõ cửa
 * màn hình khoá phải thuộc tập). `order_confirm_withdrawn` không thành tin (loaiTinDon trả null) — chỉ để list_don biết yêu cầu xác nhận đã khép (migration 0120).
 */
export const HANH_DONG_TIN_DON = ["created", "order_claimed", "order_handler_changed", "confirmed", "cancelled", "order_cancelled_by_field", "order_confirm_requested", "order_confirm_withdrawn", "deposit_refund_approved",
  // ADR-0142 Đ7 (migration *_hop_thu_ban_hang): lời mời, nhận, đổi, từ chối Bán hàng phụ trách + Hoàn thành. KHÔNG `order_handler_refused` (chủ để sau — BACKLOG mục 3).
  "sales_invited", "sales_owner_claimed", "sales_owner_changed", "sales_invite_refused", "order_completed"] as const;
/**
 * ADR-0213 Đ8.6, Ruling R11 (mốc B2 Task 16): tin ĐÍCH DANH về nháp của thành viên tổ chức — nhật ký ghi `target_type = 'staff'`, `target_id` = người nhận; view `v_aud_order_notice_direct`
 * lọc ĐÚNG tập này (bài src/migrations-thanh-vien.test.ts). KHÔNG vào `HANH_DONG_TIN_DON` / `v_aud_order_event` (tin đơn thường theo quan hệ với đơn — lưu nháp vẫn không báo ai, ADR-0045).
 */
export const HANH_DONG_TIN_DICH_DANH = ["order_member_submitted", "order_member_returned", "order_member_forwarded"] as const;
/**
 * ADR-0062 Đ1 — tập nguồn ĐÓNG của tin "đơn đổi sau xác nhận" (khai MỘT nơi; view `v_aud_order_change` lọc đúng tập này — bài migrations-tin-doi-don):
 * sửa thông tin chuyến, sửa / thêm / bỏ chặng, và MỌI hành động mang cờ `doiSoKhach` (dẫn từ AUDIT_ACTIONS — không gõ tay).
 */
export const HANH_DONG_TIN_DOI: readonly string[] = ["trip_updated", "order_leg_updated", "order_leg_added", "order_leg_closed", ...HANH_DONG_DOI_SO_KHACH];
export const laHanhDongTinDoi = (a: string): boolean => HANH_DONG_TIN_DOI.includes(a);
const laDoiSoKhach = (a: string): boolean => (HANH_DONG_DOI_SO_KHACH as readonly string[]).includes(a);
/**
 * ADR-0062 Đ1 "mốc bắt đầu": chỉ dòng nguồn ghi TỪ mốc này mới thành tin (đơn đổi + MQ-07) — tránh "Của tôi" bật lên hàng loạt tin cũ ngay sau triển khai.
 * GIÁ TRỊ TẠM trong lúc thi công (e2e thấy tin); K1B đặt = lúc gộp / phát hành, rồi bật bài NT-B16 (thong-bao-doi.test.ts). ISO có mili-giây (so CHUỖI).
 */
export const MOC_TIN_DOI = "2026-10-12T23:00:00.000Z";
export const NGAY_GIU_TIN = 30;
export const TOI_DA_TIN = 100;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface DongDon {
  id: string; orderId: string; maDon: string; action: string; actorId: string | null; tenNguoiLam: string | null;
  luc: string; ownerId: string; phuTrach: TrangThaiPhuTrach; lapChuaCoNguoi: boolean;
  /** ADR-0135 Đ4: đơn đang NHÁP — tin chỉ tới người lập (`nhanSuKien` bỏ mọi nhãn khác). Vắng = false. */
  laNhap?: boolean;
  /** Chỉ dòng `order_confirm_requested`: đơn có dòng rút lại / xác nhận / huỷ ghi SAU dòng gửi = yêu cầu đã khép → không còn tin «đang chờ» (chủ dự án 27/10). Vắng = còn mở. */
  yeuCauDaKhep?: boolean;
  /** ADR-0142: Bán hàng phụ trách HIỆN TẠI của đơn (mã tài khoản). Hộp thư tính theo trạng thái hiện tại, không theo trạng thái lúc sự kiện. Vắng / null = chưa có. */
  banHangStaffId?: string | null;
  /** ADR-0142: lời mời Bán hàng phụ trách đang MỞ (người được mời + hạn ưu tiên, ISO). Vắng / null = không có lời mời mở. */
  loiMoi?: { staffId: string | null; hanIso: string } | null;
  cungLoLap: boolean; // order_handler_changed cùng mốc với dòng created của đơn = chọn người phụ trách LÚC LẬP (ADR-0030 Task 1.3) → không thành tin riêng
  // ---- Chỉ dòng ĐỔI (ADR-0062 — view v_aud_order_change; gốc lắp ráp dựng cho gõ cửa). Dòng tin đơn cũ để vắng. ----
  /** Chữ nhật ký có khuôn do máy chủ viết — CHỈ hàm đọc `phanDoiCuaTin` dùng, không bao giờ in thô. */
  detail?: string | null;
  /** Đơn có dòng `confirmed` TRƯỚC dòng này (tính từ nhật ký — cùng một câu cho hộp thư lẫn gõ cửa). Vắng = không biết → không tin. */
  sauXacNhan?: boolean;
  /** MQ-07: id chặng của dòng sửa chặng (cột leg_id) + chuyến giữ suất MỞ của chặng lúc `luc` (dữ kiện van-chuyen qua hàm tiêm). Vắng / rỗng = chưa xếp. */
  legId?: string | null;
  chuyenCuaChang?: readonly ChuyenCuaChang[];
}
/**
 * ADR-0213 Đ8.6, Ruling R11 (Task 16): một dòng tin ĐÍCH DANH về nháp của thành viên (hình chiếu `v_aud_order_notice_direct` — chỉ khoá). Người nhận = `targetId`, không ai khác.
 */
export interface DongDichDanh { id: string; orderId: string; maDon: string; action: (typeof HANH_DONG_TIN_DICH_DANH)[number]; actorId: string | null; targetId: string; luc: string }
/** Câu tin đích danh — không tên người làm, không số điện thoại (chủ chưa chọn chữ: dùng chữ của ADR Đ8.6). Loại tin dùng lại loại sẵn có (giao diện Task 17 có thể tách loại riêng). */
const TIN_DICH_DANH: Record<DongDichDanh["action"], { loai: LoaiTin; cau: (ma: string) => string }> = {
  order_member_submitted: { loai: "cho_xac_nhan", cau: (m) => `Đơn ${m} đang chờ bạn xác nhận` },
  order_member_returned: { loai: "giao", cau: (m) => `Người quản lý đã trả lại đơn ${m}` },
  order_member_forwarded: { loai: "xac_nhan", cau: (m) => `Người quản lý đã gửi đơn ${m} lên Tour Đảo` },
};
export interface DongThuCong {
  id: string; tieuDe: string; noiDung: string; quanTrong: boolean; nhan: string[]; nguoiGuiId: string;
  tenNguoiGui: string; luc: string; thuHoi: boolean; daHieuLuc: string | null;
}
/**
 * ADR-0090 đ3: một lần NGƯNG tài khoản (hình chiếu v_aud_account_event — migration 0075) đã ghép tên + quyền HIỆN TẠI của tài khoản bị ngưng (thongbao đọc
 * qua staff). Luật nhận ở locHopThongBao: chỉ Toàn quyền, trừ chính người làm, chỉ khi tài khoản bị ngưng có quyền tiền (coQuyenTien).
 */
export interface DongTaiKhoan {
  id: string; accountId: string; tenTaiKhoan: string; quyenTaiKhoan: readonly PermissionCode[]; actorId: string | null; tenNguoiLam: string | null; luc: string;
}
/**
 * ADR-0115: một dòng nhật ký về yêu cầu điều chỉnh công nợ (hình chiếu v_aud_ledger_event — migration 0094; CHỈ khoá, không chữ nhật ký). Khoá người nhận
 * nằm ở `loaiMuc`/`mucId`: ('ledger', mã yêu cầu) = người có ô duyệt; ('staff', mã tài khoản) = đúng tài khoản đó.
 */
export interface DongDieuChinh {
  id: string; maDon: string; action: string; mucLoai: string; mucId: string; actorId: string | null; tenNguoiLam: string | null; luc: string;
}
/** Một phiếu đăng ký đối tác vừa gửi LẦN ĐẦU (dang-ky cấp qua hàm tiêm `ctx.phieuDangKyMoi`): chỉ mã phiếu, tên vai xin, lúc gửi — không tên, không liên hệ. */
export interface DongPhieuDangKy { id: string; maPhieu: string; tenVai: string | null; luc: string }
/** ADR-0292 Đ2: tin phiếu đăng ký mới chỉ tới người XÁC MINH được phiếu (Quản lý bán hàng, Quản trị hệ thống), hỏi bằng bảng quyền; không tài khoản giữ quyền Đối tác. */
export const nhanTinPhieuDangKy = (staff: PermissionHolder): boolean =>
  !holdsPartner(staff) && can(staff, "registration.verify") && can(staff, "party.view");
/**
 * ADR-0131 đ3: tên người làm trong tin về đơn chỉ hiện cho người có `audit.view` (chỉ Toàn quyền) và KHÔNG giữ quyền Đối tác — cùng luật với lịch sử đơn.
 * MỘT hàm cho mọi tin có tên (tin đơn, tin đổi, tin điều chỉnh); hộp thư và câu màn hình khoá (đẩy) đều đi qua locHopThongBao nên không lệch nhau.
 */
const xemTenNguoiLam = (staff: PermissionHolder): boolean => can(staff, "audit.view") && !holdsPartner(staff);
/** Câu tin nhắc hạn trả sau (ADR-0173 Đ3 mục 2). Không số tiền; đại lý được nói việc cần làm, Kế toán chỉ được báo. */
export const cauNhacTraSau = (action: "credit_due_soon_reminded" | "credit_overdue_reminded", maDon: string, choKeToan: boolean): string =>
  action === "credit_due_soon_reminded"
    ? `Đơn trả sau ${maDon} còn nợ, sắp tới hạn trả (còn dưới 6 giờ). Hãy thanh toán cho công ty trước hạn.`
    : choKeToan
      ? `Đơn trả sau ${maDon} đã quá hạn trả mà còn nợ.`
      : `Đơn trả sau ${maDon} đã quá hạn trả mà còn nợ. Hãy thanh toán phần còn nợ cho công ty.`;
/** Câu tin thiếu vé (ADR-0175 Đ1.5a). Không số khách, không tên khách; chỉ mã đơn và loại vé. */
export const cauThieuVe = (maDon: string, tourDao: boolean): string => `Đơn ${maDon} còn thiếu ${tourDao ? "vé Tour Đảo" : "vé hãng ngoài"} — cần nhập thêm vé vào kho.`;
export const CAU_DIEU_CHINH: Record<string, { coTen: (ten: string, ma: string) => string; khongTen: (ma: string) => string }> = {
  ledger_adjustment_requested: { coTen: (t, m) => `${t} gửi yêu cầu điều chỉnh công nợ đơn ${m} — chờ bạn duyệt`, khongTen: (m) => `Có yêu cầu điều chỉnh công nợ đơn ${m} — chờ bạn duyệt` },
  ledger_adjustment_withdrawn: { coTen: (t, m) => `${t} đã rút yêu cầu điều chỉnh công nợ đơn ${m}`, khongTen: (m) => `Yêu cầu điều chỉnh công nợ đơn ${m} đã được rút` },
  ledger_adjustment_approved: { coTen: (t, m) => `${t} đã duyệt yêu cầu điều chỉnh công nợ đơn ${m} của bạn`, khongTen: (m) => `Yêu cầu điều chỉnh công nợ đơn ${m} của bạn đã được duyệt` },
  ledger_adjustment_rejected: { coTen: (t, m) => `${t} đã từ chối yêu cầu điều chỉnh công nợ đơn ${m} của bạn`, khongTen: (m) => `Yêu cầu điều chỉnh công nợ đơn ${m} của bạn bị từ chối` },
  ledger_adjustment_affected: { coTen: (_t, m) => `Số dư của bạn trên đơn ${m} vừa được điều chỉnh`, khongTen: (m) => `Số dư của bạn trên đơn ${m} vừa được điều chỉnh` },
  // ADR-0116 (đ9 bước 3), ADR-0088 đ2: câu không số tiền, không lý do.
  attribution_requested: { coTen: (t, m) => `${t} gửi đề nghị hoàn, bồi thường đơn ${m}`, khongTen: (m) => `Có đề nghị hoàn, bồi thường đơn ${m}` },
  attribution_ruled: { coTen: (t, m) => `${t} đã quyết định ai chịu ở đơn ${m}, chờ ghi tiền`, khongTen: (m) => `Đơn ${m} đã có quyết định ai chịu, chờ ghi tiền` },
  attribution_posted: { coTen: (_t, m) => `Bạn phải chịu một khoản trên đơn ${m} — xem và phản hồi trong 3 ngày làm việc`, khongTen: (m) => `Bạn phải chịu một khoản trên đơn ${m} — xem và phản hồi trong 3 ngày làm việc` },
  attribution_reassigned: { coTen: (_t, m) => `Khoản bạn phải chịu trên đơn ${m} đã chuyển sang bên khác — bạn không còn chịu khoản này`, khongTen: (m) => `Khoản bạn phải chịu trên đơn ${m} đã chuyển sang bên khác — bạn không còn chịu khoản này` },
  attribution_reversed: { coTen: (_t, m) => `Khoản bạn phải chịu trên đơn ${m} đã được huỷ hoặc giảm — xem số còn lại`, khongTen: (m) => `Khoản bạn phải chịu trên đơn ${m} đã được huỷ hoặc giảm — xem số còn lại` },
  attribution_responded: { coTen: (t, m) => `${t} đã phản hồi khoản phải chịu trên đơn ${m}`, khongTen: (m) => `Có phản hồi khoản phải chịu trên đơn ${m}` },
  ledger_receipt_collector_changed: { coTen: (_t, m) => `Khoản thu có bạn là người thu tiền trên đơn ${m} vừa được sửa`, khongTen: (m) => `Khoản thu có bạn là người thu tiền trên đơn ${m} vừa được sửa` },
};
type LoaiTinDon = Exclude<LoaiTin, "thu_cong" | "chuyen" | "tai_khoan" | "dieu_chinh" | "phieu_dang_ky">;
/** Phần đổi của một dòng đổi (ADR-0062 Đ2) — null = dòng không thành tin (không qua bộ lọc nguồn / không có đoạn nhận ra). */
export const phanDoiCuaDong = (d: DongDon): PhanDoiTin | null => phanDoiCuaTin(d.action, d.detail ?? null, laDoiSoKhach(d.action));
const phanCua = phanDoiCuaDong;

export function loaiTinDon(d: DongDon): LoaiTinDon | null {
  switch (d.action) {
    // ADR-0045: lưu NHÁP không báo ai (chỉ còn ở ngăn "Tất cả", xem locHopThongBao); "chờ nhận" nảy ra lúc XÁC NHẬN đơn chưa có Hướng dẫn viên
    // (theo người phụ trách HIỆN TẠI — có người nhận rồi thì thành tin "xác nhận" thường). `lapChuaCoNguoi` không còn quyết loại tin.
    case "created": return "lap";
    case "order_claimed": return "nhan";
    case "order_handler_changed": return d.cungLoLap ? null : "giao";
    case "confirmed": return d.phuTrach.coNguoi ? "xac_nhan" : "cho_nhan";
    case "cancelled": case "order_cancelled_by_field": return "huy";
    case "order_confirm_requested": return "cho_xac_nhan"; // ADR-0136 Đ10: người xét duyệt biết có đơn chờ kiểm vé
    case "sales_invited": return "moi_ban_hang"; // ADR-0142 Đ7 — người nhận ở `nguoiNhanBanHang`
    case "sales_owner_claimed": return "ban_hang_nhan";
    case "sales_invite_refused": return "ban_hang_tu_choi";
    case "sales_owner_changed": return "doi_ban_hang";
    case "order_completed": return "hoan_thanh";
    case "deposit_refund_approved": return "duyet_hoan"; // ADR-0089 (NT-V7; chủ 28/10): người ghi chi hoàn biết có khoản đã duyệt chờ chi
    // ADR-0062 Đ1: dòng đổi thành tin khi đơn ĐÃ xác nhận trước đó VÀ hàm đọc nhận ra phần đổi (mốc / cửa sổ do locHopThongBao xét).
    default: return laHanhDongTinDoi(d.action) && d.sauXacNhan === true && phanCua(d) !== null ? "doi_sau_xac_nhan" : null;
  }
}

const LOAI_BAN_HANG = ["moi_ban_hang", "ban_hang_nhan", "ban_hang_tu_choi", "doi_ban_hang", "hoan_thanh"] as const;
type LoaiBanHang = (typeof LOAI_BAN_HANG)[number];
const laLoaiBanHang = (l: LoaiTinDon): l is LoaiBanHang => (LOAI_BAN_HANG as readonly string[]).includes(l);
/**
 * ADR-0142 Đ7 / thiết kế L9 — người nhận tin của Bán hàng phụ trách, tính theo trạng thái HIỆN TẠI của đơn (khuôn `handlerTruoc` giả của ô HDV):
 *   lời mời → X khi lời mời còn mở, hoặc X đang là Bán hàng phụ trách; nhận phụ trách / X từ chối → người lập; đổi → người mới + người lập;
 *   hoàn thành → Bán hàng phụ trách + người lập. Người cũ khi Đổi, và X khi người khác nhận thay, KHÔNG có dòng hộp thư (Bảng tin / báo đẩy lúc sự kiện).
 */
function nguoiNhanBanHang(d: DongDon, loai: LoaiBanHang): string[] {
  const ra = loai === "moi_ban_hang" ? [d.loiMoi?.staffId, d.banHangStaffId]
    : loai === "ban_hang_nhan" || loai === "ban_hang_tu_choi" ? [d.ownerId]
    : [d.ownerId, d.banHangStaffId]; // doi_ban_hang, hoan_thanh
  return ra.filter((x): x is string => typeof x === "string" && x !== "");
}
/** Lời mời mở còn trong thời gian ưu tiên lúc `now` (ISO) — dùng `trangThaiLoiMoi`, một nguồn với route. */
const uuTienConHieuLuc = (l: NonNullable<DongDon["loiMoi"]>, now: string): boolean =>
  l.staffId !== null && trangThaiLoiMoi({ hanIso: l.hanIso, nowMs: Date.parse(now), xConHopLe: true, daKhep: false }) === "UU_TIEN";

const CAU: Record<Exclude<LoaiTinDon, "doi_sau_xac_nhan">, { coTen: (ten: string, ma: string) => string; khongTen: (ma: string) => string }> = {
  lap: { coTen: (t, m) => `${t} vừa lập đơn mới ${m}`, khongTen: (m) => `Có đơn mới ${m}` },
  cho_nhan: { coTen: (t, m) => `${t} vừa xác nhận đơn ${m}, chưa có Hướng dẫn viên`, khongTen: (m) => `Có đơn mới ${m}, chưa có Hướng dẫn viên` },
  nhan: { coTen: (t, m) => `${t} vừa nhận đơn ${m}`, khongTen: (m) => `Đơn ${m} vừa có người nhận` },
  giao: { coTen: (t, m) => `${t} vừa giao đơn ${m} cho người khác làm Hướng dẫn viên`, khongTen: (m) => `Đơn ${m} vừa đổi Hướng dẫn viên` },
  xac_nhan: { coTen: (t, m) => `${t} vừa xác nhận đơn ${m}`, khongTen: (m) => `Đơn ${m} vừa được xác nhận` },
  huy: { coTen: (t, m) => `${t} vừa huỷ đơn ${m}`, khongTen: (m) => `Đơn ${m} vừa bị huỷ` },
  cho_xac_nhan: { coTen: (_t, m) => `Đơn ${m} đang chờ xác nhận`, khongTen: (m) => `Đơn ${m} đang chờ xác nhận` }, // ADR-0136 Đ10: không bao giờ kèm tên người gửi
  // ADR-0089 NT-V7: không số tiền (nhật ký duyệt chỉ ghi lý do — khuôn tin điều chỉnh ADR-0115), chữ «thu trước» không «cọc» (chủ 14/10).
  // ADR-0142 Đ7: tin tới Đối tác / Thực tập (người lập) không kèm tên người làm — `coTen` chỉ dùng cho người qua `xemTenNguoiLam` (Toàn quyền, không giữ quyền Đối tác).
  moi_ban_hang: { coTen: (t, m) => `${t} mời bạn làm người phụ trách đơn ${m}`, khongTen: (m) => `Đơn ${m}: bạn được mời làm người phụ trách` },
  ban_hang_nhan: { coTen: (t, m) => `${t} đã nhận phụ trách đơn ${m}`, khongTen: (m) => `Đơn ${m} đã có người phụ trách` },
  ban_hang_tu_choi: { coTen: (t, m) => `${t} không nhận phụ trách đơn ${m}, đơn đang Chờ Bán hàng nhận`, khongTen: (m) => `Đơn ${m}: người được mời chưa nhận, đang Chờ Bán hàng nhận` },
  doi_ban_hang: { coTen: (t, m) => `${t} đã đổi người phụ trách đơn ${m}`, khongTen: (m) => `Đơn ${m} vừa đổi người phụ trách` },
  hoan_thanh: { coTen: (t, m) => `${t} đã bấm Hoàn thành đơn ${m}`, khongTen: (m) => `Đơn ${m} đã Hoàn thành` },
  duyet_hoan: { coTen: (t, m) => `${t} đã duyệt hoàn thu trước đơn ${m} cho khách, chờ ghi chi hoàn`, khongTen: (m) => `Đơn ${m} đã được duyệt hoàn thu trước cho khách, chờ ghi chi hoàn` },
};
/** Tin "giao" đọc bởi chính người đang phụ trách đơn: "cho người khác" dễ làm họ tưởng mình không phải đi (B-01). Chọn theo `d.phuTrach` (người HIỆN TẠI —
 * nhật ký chỉ ghi tên) VÀ dòng phải là lần đổi người MỚI NHẤT của đơn (giao / tự nhận; kiểm độc lập F-1): dòng giao cũ hơn đã có người khác nhận sau. */
const CAU_GIAO_CHO_BAN = { coTen: (t: string, m: string) => `${t} vừa giao đơn ${m} cho bạn làm Hướng dẫn viên`, khongTen: (m: string) => `Đơn ${m} vừa được giao cho bạn làm Hướng dẫn viên` };

/** Chữ của một phần đổi khi GHÉP nhiều dòng cùng lô (câu chung thành cụm cố định — không chữ thô). */
const chuPhan = (p: PhanDoiTin): string => (p.loai === "cu-the" ? p.phan : p.cau === "so-khach" ? "đổi số khách" : "đổi lượt đưa đón");
/**
 * Câu tin "đơn đổi sau xác nhận" (ADR-0062 Đ2): chỉ nhãn cố định + giá trị đã kiểm dạng (phanDoiCuaTin). Một dòng: câu theo loại; nhiều dòng cùng lô: nối phần
 * đổi bằng "; " (bỏ trùng). `ten` = null khi người xem không qua xemTenNguoiLam (ADR-0131).
 */
/** Thứ tự phần đổi trong MỘT lô (cùng đơn + người làm + mốc): bỏ chặng đứng trước thêm chặng (lô thay chặng đọc như người làm đã làm). */
const THU_TU_PHAN_DOI: readonly string[] = ["trip_updated", "order_leg_closed", "order_leg_updated", "order_leg_added", "order_money_adjusted_by_field", "order_money_adjusted"];
function cauTinDoi(ten: string | null, ma: string, phan: readonly PhanDoiTin[]): string {
  const dau = (x: string) => (ten !== null ? `${ten} đổi đơn ${ma}: ${x}` : `Đơn ${ma}: ${x}`);
  const p = phan[0]!;
  if (phan.length === 1 && p.loai === "chung" && p.cau === "chang") return ten !== null ? `${ten} vừa đổi lượt đưa đón của đơn ${ma}` : `Đơn ${ma} vừa đổi lượt đưa đón`;
  return dau([...new Set(phan.map(chuPhan))].join("; "));
}
/** Liên kết tin đổi (ADR-0062 Đ2, NT-B11): văn phòng → trang đơn; người lập xem được đơn mình (Đối tác / Thực tập — order.view own) → trang đơn; còn lại → "Việc của tôi". */
const lienKetTinDoi = (staff: PermissionHolder, d: DongDon): string =>
  isOffice(staff) || (d.ownerId === staff.id && can(staff, "order.view", { ownerId: d.ownerId })) ? `/order?id=${d.orderId}` : "/account";

/**
 * "Toàn công ty" (K3; ADR-0034 điều 6 sửa bởi ADR-0048): có ít nhất một quyền KHÔNG thuộc EXTERNAL_PERMISSIONS (Đối tác, Tài xế đối tác) — cùng hằng với LC-1.
 * Tài xế công ty (DRIVER) vẫn nhận; tài khoản chỉ Đối tác hay chỉ Tài xế đối tác không nhận. MỘT nguồn cho hộp thư lẫn màn hình khoá (locNguoiNhan dùng lại).
 */
export const laNoiBo = (staff: PermissionHolder): boolean => staff.permissions.some((p) => !isExternalPermission(p));
export function nhanNguoiNhan(n: NguoiNhanTin): string[] {
  return n === "noi-bo" ? ["noi-bo"] : [...new Set(n)].map((p) => `quyen:${p}`).sort();
}
export function nhanThayTinThuCong(staff: PermissionHolder, nhan: string[]): boolean {
  return nhan.some((t) => (t === "noi-bo" ? laNoiBo(staff) : t.startsWith("quyen:") && hasPermission(staff, t.slice(6) as PermissionCode)));
}
/** Nhãn tiếng Việt "Gửi cho" của tin thủ công (5b, đúng bản mẫu): "Toàn công ty" cho `noi-bo`, tên (các) nhóm quyền nối bằng ", " khi gửi theo nhóm. */
export function nhanNhomNhan(nhan: string[]): string {
  if (nhan.includes("noi-bo")) return "Toàn công ty";
  return nhan
    .filter((t) => t.startsWith("quyen:") && t !== "quyen:SUPER_ADMIN") // ADR-0042: Toàn quyền là vai ẩn — không hiện trong "Gửi cho"
    .map((t) => PERMISSION_LABEL[t.slice(6) as PermissionCode])
    .join(", ");
}

/**
 * Chuẩn hoá một mốc giờ về ISO có mili-giây (`…T…Z`, luôn 3 chữ số). `locHopThongBao` so mốc giờ BẰNG CHUỖI (không `Date.parse` lại), nên
 * mọi giá trị đưa vào (`luc`, `docDenLuc`, `now`) phải cùng dạng — thiếu mili-giây làm chuỗi so SAI thứ tự (`"…:00Z" > "…:00.150Z"` theo
 * so sánh ký tự, vì `Z` (0x5A) > `.` (0x2E), dù mốc trước thật ra đứng TRƯỚC). Dùng cho mốc không tự sinh ở dạng chuẩn (vd `staff.createdAt`
 * — nguồn của mốc đọc mặc định khi tài khoản chưa từng mở hộp).
 */
export const chuanHoaMocGio = (x: string): string => new Date(x).toISOString();

export function locHopThongBao(
  staff: PermissionHolder & { readonly partyId?: string | null },
  vao: {
    don: DongDon[]; thuCong: DongThuCong[]; chuyen?: DongChuyen[]; taiKhoan?: DongTaiKhoan[]; dieuChinh?: DongDieuChinh[]; docDenLuc: string; now: string; ngan: "cua-toi" | "tat-ca";
    /** ADR-0213 Đ8.6 (Task 16): tin đích danh — luật nhận: đúng `targetId`, không phải người làm. */
    dichDanh?: DongDichDanh[];
    /** Phiếu đăng ký đối tác mới gửi — luật nhận: `nhanTinPhieuDangKy`. */
    phieuDangKy?: readonly DongPhieuDangKy[];
    /** ADR-0062 Đ1 mốc bắt đầu của dòng đổi — vắng = MOC_TIN_DOI (bài kiểm truyền mốc riêng). */
    mocTinDoi?: string;
  },
): HopThongBaoResponse {
  const moc = new Date(Date.parse(vao.now) - NGAY_GIU_TIN * 86400000).toISOString();
  const mocDoi = vao.mocTinDoi ?? MOC_TIN_DOI;
  const ketNoi = new Set(nhanKetNoi(staff));
  const nguoiChuyen: NguoiNhanChuyen = { id: staff.id, permissions: staff.permissions, partyId: staff.partyId ?? null };
  const tat: TinDto[] = [];
  /** Dòng đổi đủ điều kiện nguồn, gom theo LÔ (cùng đơn + cùng người làm + cùng mốc — ADR-0062 Đ1 "cùng lô = một tin"). */
  const loDoi = new Map<string, { d: DongDon; p: PhanDoiTin }[]>();
  /** Mốc đổi người phụ trách mới nhất của từng đơn (CAU_GIAO_CHO_BAN) — xét MỌI dòng, kể cả dòng do chính người xem làm (tự nhận). */
  const doiNguoiCuoi = new Map<string, string>();
  for (const d of vao.don) {
    if (d.action !== "order_handler_changed" && d.action !== "order_claimed") continue;
    const truoc = doiNguoiCuoi.get(d.orderId);
    if (truoc === undefined || d.luc > truoc) doiNguoiCuoi.set(d.orderId, d.luc);
  }
  for (const d of vao.don) {
    if (d.luc < moc || d.actorId === staff.id) continue;
    if (laHanhDongTinDoi(d.action)) {
      if (d.luc < mocDoi || loaiTinDon(d) !== "doi_sau_xac_nhan") continue;
      const k = JSON.stringify([d.orderId, d.actorId, d.luc]);
      const lo = loDoi.get(k) ?? [];
      lo.push({ d, p: phanCua(d)! });
      loDoi.set(k, lo);
      continue;
    }
    let loai = loaiTinDon(d);
    // ADR-0045 (vòng kiểm độc lập I-1): người KHÔNG nhận được đơn (Kế toán…) thấy dòng xác nhận của đơn chưa có người như tin "xác nhận"
    // thường (ở "Tất cả") — giữ đúng hành vi trước 1.30, không để việc xác nhận biến mất khỏi hộp của họ.
    if (loai === "cho_nhan" && !duocThayTinDon(staff, true)) loai = "xac_nhan";
    if (!loai || loai === "doi_sau_xac_nhan") continue; // dòng đổi đã rẽ nhánh ở trên
    // ADR-0142 Đ7 (ADR-0136 Đ10 bổ sung): yêu cầu xác nhận có lời mời mở và còn trong thời gian ưu tiên → CHỈ X nhận; hết ưu tiên thì mọi người giữ ô nhận lại (trạng thái hiện tại).
    if (loai === "cho_xac_nhan" && d.loiMoi && uuTienConHieuLuc(d.loiMoi, vao.now) && d.loiMoi.staffId !== staff.id) continue;
    if (loai === "cho_xac_nhan" && d.yeuCauDaKhep === true) continue; // hết chờ (rút lại / quyết định) → không còn tin «đang chờ»; đơn rút lại lại là nháp riêng tư (ADR-0135 Đ6)
    // ADR-0142 Đ7: năm loại của Bán hàng phụ trách — người nhận RIÊNG (không qua nhanSuKien: lời mời mở lúc đơn còn NHÁP chờ xác nhận, nhanSuKien(laNhap) sẽ chỉ để lại người lập). Người lập là
    // Đối tác / Thực tập vẫn nhận (xem được đơn mình lập), không có tin nổi (thongBaoNoi); câu không tên người làm trừ người qua `xemTenNguoiLam`. Luôn «Của tôi», mở thẳng trang đơn.
    if (laLoaiBanHang(loai)) {
      if (!nguoiNhanBanHang(d, loai).includes(staff.id)) continue;
      if (!(d.ownerId === staff.id && can(staff, "order.view", { ownerId: d.ownerId })) && !duocThayTinDon(staff, false)) continue;
      const coTenBh = d.tenNguoiLam !== null && xemTenNguoiLam(staff);
      tat.push({
        id: d.id, loai, maDon: d.maDon, noiDung: null, nguoiGui: null, nhomNhan: null, quanTrong: false, daHieuLuc: null,
        cau: coTenBh ? CAU[loai].coTen(d.tenNguoiLam!, d.maDon) : CAU[loai].khongTen(d.maDon),
        lienKet: `/order?id=${d.orderId}`, luc: d.luc, cuaToi: true, chuaDoc: d.luc > vao.docDenLuc, mo: false,
      });
      continue;
    }
    // ADR-0089 NT-V7 (chủ 28/10): «đã duyệt hoàn thu trước» → người giữ ô ghi chi hoàn (`payment.refund` — Kế toán, Toàn quyền), trừ người duyệt (đã bỏ ở đầu vòng),
    // không tài khoản giữ quyền Đối tác; luôn «Của tôi» (việc của họ), mở thẳng trang đơn. Không qua nhanSuKien: người nhận theo Ô, không theo quan hệ với đơn (khuôn ADR-0136 Đ10).
    if (loai === "duyet_hoan") {
      if (!can(staff, "payment.refund") || holdsPartner(staff)) continue;
      const coTenHoan = d.tenNguoiLam !== null && xemTenNguoiLam(staff);
      tat.push({
        id: d.id, loai, maDon: d.maDon, noiDung: null, nguoiGui: null, nhomNhan: null, quanTrong: false, daHieuLuc: null,
        cau: coTenHoan ? CAU.duyet_hoan.coTen(d.tenNguoiLam!, d.maDon) : CAU.duyet_hoan.khongTen(d.maDon),
        lienKet: `/order?id=${d.orderId}`, luc: d.luc, cuaToi: true, chuaDoc: d.luc > vao.docDenLuc, mo: false,
      });
      continue;
    }
    // ADR-0136 Đ10: (1) «đơn chờ xác nhận» chỉ cho người giữ ô xét duyệt; (2) người LẬP đơn (kể cả Đối tác, Thực tập) nhận tin xác nhận / huỷ của ĐƠN MÌNH — mọi loại tin khác vẫn theo `duocThayTinDon`.
    const laTinCuaChu = d.ownerId === staff.id && (loai === "xac_nhan" || loai === "huy") && can(staff, "order.view", { ownerId: d.ownerId });
    if (loai === "cho_xac_nhan" ? !can(staff, "order.confirm.review") : !duocThayTinDon(staff, loai === "cho_nhan") && !laTinCuaChu) continue;
    // Hộp KHÔNG biết người phụ trách trước sự kiện. Nhãn cho-nhan do chính loại tin quyết (dòng dưới), nên bỏ mọi cho-nhan nhanSuKien suy ra.
    // Hôm nay (ADR-0030 chưa lên main) nhanSuKien chưa nhận null → truyền { coNguoi: false, staffId: null }; kết quả đúng nhờ .filter.
    // KHI GỘP ADR-0030 Task 1.4: đổi thành handlerTruoc: null ("không biết" — không bao giờ coi là "chưa ai", NT-3). Mục "Phụ thuộc ADR-0030" điểm 6.
    const nhan = nhanSuKien({ ownerId: d.ownerId, handlerTruoc: { coNguoi: false, staffId: null }, handlerSau: d.phuTrach, laNhap: d.laNhap, choXacNhan: loai === "cho_xac_nhan",
      // ADR-0142 L9: nhận / giao / huỷ thêm Bán hàng phụ trách vào người nhận hiện có.
      thayDoi: loai === "nhan" || loai === "giao" || loai === "huy" ? loai : undefined, banHang: d.banHangStaffId ?? null })
      .filter((t) => t !== "cho-nhan");
    if (loai === "cho_nhan" && d.laNhap !== true) nhan.push("cho-nhan");
    // ADR-0045: đơn NHÁP chưa là việc của ai — tin "lập đơn" chỉ ở ngăn "Tất cả" (không "Của tôi" → không số đỏ, không gõ cửa màn hình khoá).
    if (d.action === "created") nhan.splice(0, nhan.length, ...nhan.filter((t) => t === "tat-ca"));
    const chung = nhan.filter((t) => ketNoi.has(t));
    if (!chung.length) continue;
    const cuaToi = chung.some((t) => t !== "tat-ca");
    const coTen = d.tenNguoiLam !== null && xemTenNguoiLam(staff);
    tat.push({
      id: d.id, loai, maDon: d.maDon, noiDung: null, nguoiGui: null, nhomNhan: null, quanTrong: false, daHieuLuc: null,
      cau: loai === "giao" && d.phuTrach.staffId === staff.id && doiNguoiCuoi.get(d.orderId) === d.luc
        ? (coTen ? CAU_GIAO_CHO_BAN.coTen(d.tenNguoiLam!, d.maDon) : CAU_GIAO_CHO_BAN.khongTen(d.maDon))
        : coTen ? CAU[loai].coTen(d.tenNguoiLam!, d.maDon) : CAU[loai].khongTen(d.maDon),
      lienKet: isOffice(staff) || loai === "cho_xac_nhan" || laTinCuaChu ? `/order?id=${d.orderId}` : "/account",
      luc: d.luc, cuaToi, chuaDoc: d.luc > vao.docDenLuc, mo: false, // ADR-0045: "chờ nhận" chỉ tồn tại khi đơn ĐANG chưa có người → không còn tin chờ nhận "mờ"
    });
  }
  // ADR-0062 + ADR-0052 D6.2 MQ-07 — MỘT hàm chọn tin cho mỗi lô đổi: mỗi người nhận TỐI ĐA MỘT tin (ADR-0062 Đ3 "chống trùng"). Xét MQ-07 TRƯỚC (tài xế không
  // qua cửa tin đơn); người đủ điều kiện MQ-07 nhận tin chuyến "gọi báo khách" / "mở để xem" và KHÔNG nhận tin đơn đổi cho lô đó ở ngăn nào.
  for (const lo of loDoi.values()) {
    // Thứ tự CỐ ĐỊNH trong lô (SQL không hứa thứ tự cho các dòng cùng mốc): theo THU_TU_PHAN_DOI rồi theo id — câu "bỏ chặng đón; thêm chặng đón" của lô
    // thay chặng và id tin không đổi giữa các lần đọc (phiếu kiểm A3 T3).
    lo.sort((a, b) => THU_TU_PHAN_DOI.indexOf(a.d.action) - THU_TU_PHAN_DOI.indexOf(b.d.action) || (a.d.id < b.d.id ? -1 : a.d.id > b.d.id ? 1 : 0));
    const d = lo[0]!.d;
    let gioHen: { cau: string; lienKet: string } | null = null;
    for (const x of lo) {
      if (x.d.action !== "order_leg_updated" || !x.p.gioHen || !x.d.chuyenCuaChang?.length) continue;
      gioHen = tinGioHenCho(nguoiChuyen, {
        actorId: x.d.actorId, luc: x.d.luc, maDon: x.d.maDon, ownerId: x.d.ownerId, handlerStaffId: x.d.phuTrach.staffId, banHangStaffId: x.d.banHangStaffId ?? null, chuyen: x.d.chuyenCuaChang,
      });
      if (gioHen) break;
    }
    if (gioHen) {
      tat.push({
        id: d.id, loai: "chuyen", cau: gioHen.cau, maDon: null, noiDung: null, nguoiGui: null, nhomNhan: null, quanTrong: false, daHieuLuc: null,
        lienKet: gioHen.lienKet, luc: d.luc, cuaToi: true, chuaDoc: d.luc > vao.docDenLuc, mo: false,
      });
      continue;
    }
    if (!duocThayTinDoi(staff, d.ownerId)) continue;
    // Người lập + người phụ trách HIỆN TẠI (handlerTruoc "không biết") + tat-ca; bỏ cho-nhan (đơn đã xác nhận — tin đổi không phải việc hàng chờ).
    const chung = nhanSuKien({ ownerId: d.ownerId, handlerTruoc: null, handlerSau: d.phuTrach, laNhap: d.laNhap }).filter((t) => t !== "cho-nhan" && ketNoi.has(t));
    if (!chung.length) continue;
    const coTen = d.tenNguoiLam !== null && xemTenNguoiLam(staff);
    tat.push({
      id: d.id, loai: "doi_sau_xac_nhan", maDon: d.maDon, noiDung: null, nguoiGui: null, nhomNhan: null, quanTrong: false, daHieuLuc: null,
      cau: cauTinDoi(coTen ? d.tenNguoiLam : null, d.maDon, lo.map((x) => x.p)), lienKet: lienKetTinDoi(staff, d),
      luc: d.luc, cuaToi: chung.some((t) => t !== "tat-ca"), chuaDoc: d.luc > vao.docDenLuc, mo: false,
    });
  }
  // ADR-0052 D6.2: tin CHUYẾN — người nhận do MỘT hàm (tinChuyenCho, src/shared/tin-chuyen.ts); luôn ở "Của tôi" của người nhận, không bao giờ tat-ca.
  for (const d of vao.chuyen ?? []) {
    if (d.luc < moc) continue;
    const t = tinChuyenCho(nguoiChuyen, d);
    if (!t) continue;
    tat.push({
      id: d.id, loai: "chuyen", cau: t.cau, maDon: null, noiDung: null, nguoiGui: null, nhomNhan: null, quanTrong: false, daHieuLuc: null,
      lienKet: t.lienKet, luc: d.luc, cuaToi: true, chuaDoc: d.luc > vao.docDenLuc, mo: false,
    });
  }
  // ADR-0090 đ3: ngưng tài khoản giữ tiền làm đứt người duyệt tiền → tin vào "Của tôi" của Toàn quyền (không phải người làm). Ai ngưng cũng báo (Quản trị,
  // Nhân sự, Toàn quyền khác — ruling R-Q2 ở sổ thi công luồng Q). Tài khoản không còn quyền tiền lúc đọc thì thôi báo.
  if (can(staff, "admin.manage.superadmin")) {
    for (const d of vao.taiKhoan ?? []) {
      if (d.luc < moc || d.actorId === staff.id || !coQuyenTien(d.quyenTaiKhoan)) continue;
      tat.push({
        id: d.id, loai: "tai_khoan", cau: `${d.tenNguoiLam ?? "Có người"} vừa ngưng tài khoản giữ tiền ${d.tenTaiKhoan}`, maDon: null, noiDung: null, nguoiGui: null,
        nhomNhan: null, quanTrong: false, daHieuLuc: null, lienKet: "/staff", luc: d.luc, cuaToi: true, chuaDoc: d.luc > vao.docDenLuc, mo: false,
      });
    }
  }
  // ADR-0115: tin về yêu cầu điều chỉnh công nợ — MỘT nơi chọn người nhận. Yêu cầu mới / rút: mọi người có ô `ledger.adjust.approve` TRỪ người làm; đã duyệt /
  // từ chối / số dư của bạn đổi: đúng tài khoản trỏ ở khoá. Luôn vào "Của tôi"; câu không chứa số tiền, lý do hay tên bên nợ; tên người làm chỉ hiện cho Toàn quyền không giữ quyền Đối tác (ADR-0131 — xemTenNguoiLam), còn lại là câu không tên + mã đơn.
  const duyetDuoc = can(staff, "ledger.adjust.approve");
  const xemKhoanMinh = can(staff, "ledger.view", { ownerId: staff.id }); // CÙNG ô route khoản của tôi; Đối tác, tài xế không có
  for (const d of vao.dieuChinh ?? []) {
    if (d.luc < moc || d.actorId === staff.id) continue;
    // ADR-0173 Đ3 mục 2: tin nhắc hạn trả sau (Cron ghi). Khoá 'staff' = đúng tài khoản của bên đặt; khoá 'ledger' (chỉ lúc quá hạn) = người ghi sổ (Kế toán, Toàn quyền),
    // không giữ quyền Đối tác. Câu không số tiền, chỉ mã đơn.
    if (d.action === "credit_due_soon_reminded" || d.action === "credit_overdue_reminded") {
      const choKeToan = d.mucLoai === "ledger";
      const denToi = choKeToan ? d.action === "credit_overdue_reminded" && can(staff, "ledger.write") && !holdsPartner(staff) : d.mucLoai === "staff" && d.mucId === staff.id;
      if (denToi) {
        tat.push({
          id: d.id, loai: "dieu_chinh", cau: cauNhacTraSau(d.action, d.maDon, choKeToan), maDon: d.maDon, noiDung: null, nguoiGui: null, nhomNhan: null, quanTrong: false, daHieuLuc: null,
          lienKet: choKeToan ? "/order" : "/account", luc: d.luc, cuaToi: true, chuaDoc: d.luc > vao.docDenLuc, mo: false,
        });
      }
      continue;
    }
    // ADR-0175 Đ1.5a: tin thiếu vé (kho vé ghi khi giữ vé xong mà dịch vụ còn thiếu). Khoá ('ve', nguồn): vé Tour Đảo → người giữ `ve.phat-hanh`; vé hãng ngoài → người giữ
    // `ve.kho.manage`; không tài khoản giữ quyền Đối tác. Câu chỉ mã đơn + nguồn, mở màn kho vé.
    if (d.action === "ve_thieu") {
      const denToi = d.mucLoai === "ve" && !holdsPartner(staff) && (d.mucId === "TOUR_DAO" ? can(staff, "ve.phat-hanh") : d.mucId === "HANG_NGOAI" && can(staff, "ve.kho.manage"));
      if (denToi) {
        tat.push({
          id: d.id, loai: "dieu_chinh", cau: cauThieuVe(d.maDon, d.mucId === "TOUR_DAO"), maDon: d.maDon, noiDung: null, nguoiGui: null, nhomNhan: null, quanTrong: false, daHieuLuc: null,
          lienKet: "/ve-kho", luc: d.luc, cuaToi: true, chuaDoc: d.luc > vao.docDenLuc, mo: false,
        });
      }
      continue;
    }
    // ADR-0116: tin phân định — đề nghị mới cho người có ô phân định; đã phân định cho người có ô ghi sổ (khoá 'ledger'); bên chịu và người đề nghị theo khoá 'staff'. Tài khoản bên ngoài chỉ nhận đúng tin của chính mình.
    if (d.action.startsWith("attribution_") || d.action === "ledger_receipt_collector_changed") {
      const c = CAU_DIEU_CHINH[d.action];
      const denToi = d.mucLoai === "staff" ? d.mucId === staff.id && !(d.action === "attribution_ruled" && can(staff, "ledger.write"))
        : d.action === "attribution_requested" ? can(staff, "attribution.decide") && !holdsPartner(staff)
        : d.action === "attribution_ruled" ? can(staff, "ledger.write") && !holdsPartner(staff)
        : false;
      if (c && denToi) {
        tat.push({
          id: d.id, loai: "dieu_chinh", cau: d.action === "attribution_posted" && !xemKhoanMinh ? `Bạn phải chịu một khoản trên đơn ${d.maDon} — liên hệ văn phòng để biết chi tiết` : d.tenNguoiLam !== null && xemTenNguoiLam(staff) ? c.coTen(d.tenNguoiLam, d.maDon) : c.khongTen(d.maDon), maDon: d.maDon, noiDung: null, nguoiGui: null, nhomNhan: null, quanTrong: false, daHieuLuc: null,
          lienKet: d.action === "ledger_receipt_collector_changed" || !xemKhoanMinh ? (isOffice(staff) ? "/order" : "/account") : "/phan-dinh", luc: d.luc, cuaToi: true, chuaDoc: d.luc > vao.docDenLuc, mo: false,
        });
      }
      continue;
    }
    const cho = d.mucLoai === "ledger" && (d.action === "ledger_adjustment_requested" || d.action === "ledger_adjustment_withdrawn");
    // «Số dư của bạn đổi» (ADR-0092 Đ5d, ADR-0115 điều 5) tới MỌI tài khoản của bên bị đổi, kể cả Đối tác và Tài xế đối tác. Ai không xem được sổ của mình nhận câu
    // nhắc liên hệ văn phòng (cùng khuôn attribution_posted ở trên): không số tiền, lý do, tên bên nợ hay tên người làm.
    const rieng = d.mucLoai === "staff" && d.mucId === staff.id && d.action !== "ledger_adjustment_requested" && d.action !== "ledger_adjustment_withdrawn";
    const cau = CAU_DIEU_CHINH[d.action];
    if (!cau || !(cho ? duyetDuoc : rieng)) continue;
    // Tài xế đối tác chỉ thấy mã đơn như một ngoại lệ có tên, trong khung thấy khách của chuyến họ chạy (ADR-0053 D7, ADR-0048 D2): tin số dư của họ KHÔNG kèm mã đơn, cả câu lẫn `maDon`.
    const anMaDon = d.action === "ledger_adjustment_affected" && hasPermission(staff, "DRIVER_PARTNER");
    tat.push({
      id: d.id, loai: "dieu_chinh", cau: anMaDon ? "Số dư của bạn vừa được điều chỉnh — liên hệ văn phòng để biết chi tiết" : d.action === "ledger_adjustment_affected" && !xemKhoanMinh ? `Số dư của bạn trên đơn ${d.maDon} vừa được điều chỉnh — liên hệ văn phòng để biết chi tiết` : d.tenNguoiLam !== null && xemTenNguoiLam(staff) ? cau.coTen(d.tenNguoiLam, d.maDon) : cau.khongTen(d.maDon), maDon: anMaDon ? null : d.maDon, noiDung: null, nguoiGui: null, nhomNhan: null, quanTrong: false, daHieuLuc: null,
      lienKet: (cho || can(staff, "ledger.write")) && !holdsPartner(staff) ? "/dieu-chinh-cong-no" : isOffice(staff) ? "/order" : "/account", luc: d.luc, cuaToi: true, chuaDoc: d.luc > vao.docDenLuc, mo: false,
    });
  }
  // ADR-0213 Đ8.6 (Ruling R11): tin đích danh về nháp của thành viên — chỉ đúng người nhận ghi ở nhật ký (người quản lý lúc thành viên gửi; thành viên lúc bị trả lại / được gửi lên). Luôn «Của tôi».
  for (const d of vao.dichDanh ?? []) {
    if (d.luc < moc || d.targetId !== staff.id || d.actorId === staff.id) continue;
    const t = TIN_DICH_DANH[d.action];
    if (!t) continue;
    tat.push({
      id: d.id, loai: t.loai, cau: t.cau(d.maDon), maDon: d.maDon, noiDung: null, nguoiGui: null, nhomNhan: null, quanTrong: false, daHieuLuc: null,
      lienKet: `/order?id=${d.orderId}`, luc: d.luc, cuaToi: true, chuaDoc: d.luc > vao.docDenLuc, mo: false,
    });
  }
  // Phiếu đăng ký đối tác mới: luôn «Của tôi». Câu không tên, không số điện thoại (hiện cả ở màn hình khoá).
  if (nhanTinPhieuDangKy(staff)) {
    for (const d of vao.phieuDangKy ?? []) {
      if (d.luc < moc) continue;
      tat.push({
        id: d.id, loai: "phieu_dang_ky", cau: `Có phiếu đăng ký đối tác mới: ${d.maPhieu}${d.tenVai ? ` (${d.tenVai})` : ""}`, maDon: null, noiDung: null, nguoiGui: null, nhomNhan: null,
        quanTrong: false, daHieuLuc: null, lienKet: can(staff, "registration.queue.view") ? "/phieu-dang-ky" : null, luc: d.luc, cuaToi: true, chuaDoc: d.luc > vao.docDenLuc, mo: false,
      });
    }
  }
  for (const t of vao.thuCong) {
    if (t.thuHoi || t.nguoiGuiId === staff.id || !nhanThayTinThuCong(staff, t.nhan)) continue;
    const conGiu = t.luc >= moc || (t.quanTrong && t.daHieuLuc === null);
    if (!conGiu) continue;
    tat.push({
      id: t.id, loai: "thu_cong", cau: t.tieuDe, maDon: null, noiDung: t.noiDung, nguoiGui: t.tenNguoiGui, nhomNhan: nhanNhomNhan(t.nhan), quanTrong: t.quanTrong,
      daHieuLuc: t.daHieuLuc, lienKet: null, luc: t.luc, cuaToi: true, chuaDoc: t.luc > vao.docDenLuc, mo: false,
    });
  }
  tat.sort((a, b) => (a.luc < b.luc ? 1 : a.luc > b.luc ? -1 : 0));
  // cuaToiDay: ngăn "Của tôi" ĐÃ lọc quyền, CHƯA cắt trần TOI_DA_TIN — nguồn cho quanTrongChuaHieu (X4 đứng trên trần: tin quan trọng
  // chưa "Đã hiểu" không được biến mất khỏi dải chỉ vì hộp có > 100 tin mới hơn). Sửa vòng kiểm Task 5→6, một nguồn luật duy nhất ở đây.
  const cuaToiDay = tat.filter((x) => x.cuaToi);
  const cua = cuaToiDay.slice(0, TOI_DA_TIN);
  const soChuaDoc = cua.filter((x) => x.chuaDoc).length; // đếm trên ĐÚNG danh sách ngăn "Của tôi" trả về → số đỏ không bao giờ lệch danh sách (Review Focus 5)
  const tin = vao.ngan === "cua-toi" ? cua : tat.slice(0, TOI_DA_TIN);
  const quanTrongChuaHieu = cuaToiDay.filter((x) => x.loai === "thu_cong" && x.quanTrong && x.daHieuLuc === null);
  return { tin, soChuaDoc, quanTrongChuaHieu };
}

export function kiemTinThuCong(raw: unknown): { ok: true; value: GuiThongBaoRequest } | { ok: false; message: string } {
  const r = (raw ?? {}) as Record<string, unknown>;
  const tieuDe = typeof r.tieuDe === "string" ? r.tieuDe.trim() : "";
  const noiDung = typeof r.noiDung === "string" ? r.noiDung.trim() : "";
  if (!tieuDe) return { ok: false, message: "Chưa có tiêu đề. Viết một câu ngắn nói tin này về việc gì." };
  if (tieuDe.length > 120) return { ok: false, message: "Tiêu đề tối đa 120 ký tự." };
  if (!noiDung) return { ok: false, message: "Chưa có nội dung." };
  if (noiDung.length > 2000) return { ok: false, message: "Nội dung tối đa 2000 ký tự." };
  const n = r.nguoiNhan;
  const hopLe = n === "noi-bo" || (Array.isArray(n) && n.length > 0 && n.every((p) => (MA_VAI as readonly unknown[]).includes(p))); // nhóm nhận = vai (ADR-0238 Đ2), cùng danh sách với web/gui-thong-bao.ts
  if (!hopLe) return { ok: false, message: "Chưa chọn nhóm nhận hợp lệ. Chọn Toàn công ty hoặc tick ít nhất một nhóm." };
  if (typeof r.quanTrong !== "boolean") return { ok: false, message: "Thiếu lựa chọn tin quan trọng." };
  if (typeof r.clientRequestId !== "string" || !UUID.test(r.clientRequestId)) return { ok: false, message: "Thiếu mã yêu cầu. Tải lại trang rồi gửi lại." };
  return { ok: true, value: { tieuDe, noiDung, nguoiNhan: n as NguoiNhanTin, quanTrong: r.quanTrong, clientRequestId: r.clientRequestId } };
}
