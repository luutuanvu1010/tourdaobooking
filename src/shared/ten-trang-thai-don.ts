// ADR-0277 Đ2 (chủ duyệt 19/12/2026) — TÊN ở huy hiệu trạng thái của đơn: một trong tám tên, máy tính từ dữ liệu đang có. Cột trạng thái của đơn vẫn ba giá trị.
// Hàm thuần, không đọc cơ sở dữ liệu. Máy chủ gọi rồi gửi tên kèm từng đơn (danh sách Đơn hàng, danh sách đơn đang chờ, chi tiết đơn); màn chỉ hiện, không tự tính (Đ2 điểm 5).
// HAI MỨC TÊN (Đ2 điểm 4, lệch có chủ ý khỏi Hiến chương 5.27 — docs/SYSTEM-DESIGN.md §16): tám tên ở đây là tên chi tiết của huy hiệu; ba tên nhóm theo cột trạng thái
// (`STATUS_LABEL`) vẫn dùng ở ba nút lọc và câu báo khi một lệnh chuyển trạng thái bị từ chối. Hàm cũ `trangThaiHienThi` giữ nguyên cho biên nhận, phiếu hỗ trợ, sổ công nợ,
// dải «Đơn của tôi» (Đ2 điểm 6). Bốn tên đang có lấy từ chính các hằng / hàm cũ, không gõ lại chuỗi. Đơn ở Thùng rác không thuộc tám tên (Đ2 điểm 1).
import type { OrderStatus } from "./contracts.ts";
import { NHAN_DANG_CHO_XAC_NHAN, STATUS_LABEL, trangThaiHienThi, type KhoaTrangThai } from "./order-status-label.ts";

/** Khoá của tám dòng ở bảng Đ2 (thứ tự như bảng). */
export type KhoaTenTrangThai = "chua_xac_nhan" | "cho_xac_nhan" | "cho_thanh_toan" | "xac_nhan_cho_thanh_toan" | "da_thanh_toan" | "hoan_thanh" | "da_huy" | "da_hoan_tien";

/** Tám tên (phương án a, chủ chọn 19/12/2026): bốn tên đang có + bốn tên mới về tiền. */
export const TEN_TRANG_THAI: Readonly<Record<KhoaTenTrangThai, string>> = {
  chua_xac_nhan: STATUS_LABEL.draft,
  cho_xac_nhan: NHAN_DANG_CHO_XAC_NHAN,
  cho_thanh_toan: "Chờ thanh toán",
  xac_nhan_cho_thanh_toan: "Xác nhận và chờ thanh toán",
  da_thanh_toan: "Đã thanh toán",
  hoan_thanh: trangThaiHienThi({ status: "confirmed", completedAt: "x" }).nhan,
  da_huy: STATUS_LABEL.cancelled,
  da_hoan_tien: "Đã hoàn tiền",
};

/**
 * Lớp màu ĐANG CÓ mà huy hiệu dùng lại (không thêm màu): ba tên về tiền của đơn đã xác nhận dùng lớp của «Đã xác nhận»; «Hoàn thành» dùng lớp của «Hoàn thành»;
 * «Đã hoàn tiền» dùng lớp của «Đã huỷ»; hai tên của đơn chưa xác nhận giữ lớp đang có.
 */
const LOP_HUY_HIEU: Readonly<Record<KhoaTenTrangThai, KhoaTrangThai>> = {
  chua_xac_nhan: "draft", cho_xac_nhan: "draft", cho_thanh_toan: "confirmed", xac_nhan_cho_thanh_toan: "confirmed", da_thanh_toan: "confirmed", hoan_thanh: "completed", da_huy: "cancelled", da_hoan_tien: "cancelled",
};

/** Tên trạng thái máy chủ gửi kèm một đơn. `khoa` = dòng của bảng Đ2; `ten` = chữ ở huy hiệu; `lop` = lớp màu đang có (khoá của `web/huy-hieu-don.ts`). */
export interface TenTrangThai { khoa: KhoaTenTrangThai; ten: string; lop: KhoaTrangThai }

export interface VaoTenTrangThai {
  /** Giá trị cột trạng thái của đơn. */
  status: OrderStatus;
  /** Đơn chưa xác nhận đang có một yêu cầu xác nhận mở (vì bất kỳ lý do nào: vé, giờ đón, phí đưa đón, đặt gấp). */
  dangCho: boolean;
  /** Mốc «Hoàn thành» (Kế toán đã bấm). Mốc «Khách đã trả đủ» KHÔNG phải đầu vào (Đ2 điểm 3). */
  completedAt: string | null;
  /** Hình thức Trả sau (theo hạn mức, theo dịch vụ, hoặc theo «Duyệt trả sau»). */
  traSau: boolean;
  /** «Đủ tiền» theo Đ2 điểm 2 (`duTienChoTen`). */
  duTien: boolean;
  /** Đơn huỷ đã có khoản hoàn trả cho khách và không còn khoản hoàn nào chờ chi (`daHoanTienChoTen`). */
  daHoanTien: boolean;
}

/** Thứ tự xét: đơn huỷ → đơn chưa xác nhận → đơn đã xác nhận (mốc «Hoàn thành» → đủ tiền → Trả sau → còn lại). Mỗi đầu vào ra đúng một tên. */
export function tenTrangThaiDon(i: VaoTenTrangThai): TenTrangThai {
  const khoa: KhoaTenTrangThai =
    i.status === "cancelled" ? (i.daHoanTien ? "da_hoan_tien" : "da_huy")
    : i.status === "draft" ? (i.dangCho ? "cho_xac_nhan" : "chua_xac_nhan")
    : i.completedAt ? "hoan_thanh"
    : i.duTien ? "da_thanh_toan"
    : i.traSau ? "xac_nhan_cho_thanh_toan"
    : "cho_thanh_toan";
  return { khoa, ten: TEN_TRANG_THAI[khoa], lop: LOP_HUY_HIEU[khoa] };
}

/**
 * Đ2 điểm 2 — «đủ tiền» ghép từ hai số ĐANG CÓ, không đặt luật tiền mới. Đơn Thanh toán ngay (`noTraSau` null): đúng kết quả «đã thu đủ» mà phép tính của vùng tiền đang trả cho
 * cổng mở vé (`thuDu`). Đơn Trả sau: số nợ của đơn bằng 0 — đúng số đang hiện ở khối Thanh toán. Đây là điều kiện để đặt TÊN; cổng mở vé không đổi.
 */
export const duTienChoTen = (i: { thuDu: boolean; noTraSau: number | null }): boolean => (i.noTraSau === null ? i.thuDu : i.noTraSau <= 0);

/** Bảng Đ2 dòng 8 — đơn huỷ «đã có khoản hoàn trả cho khách và không còn khoản hoàn nào chờ chi»: hai số «đã chi» và «chờ chi» của khối tiền đơn huỷ. */
export const daHoanTienChoTen = (i: { daChi: number; choChi: number }): boolean => i.daChi > 0 && i.choChi <= 0;

/**
 * Số liệu tiền của MỘT đơn mà vùng tiền trao cho vùng đơn để đặt tên (qua gốc lắp ráp — vùng đơn không đọc bảng tiền, Đ2 điểm 5). `thuDu` = kết quả «đã thu đủ» của cổng mở vé;
 * `noTraSau` = số nợ của đơn Trả sau, `null` = đơn Thanh toán ngay; `daChi` / `choChi` = hai số của khối tiền đơn huỷ (đơn chưa huỷ: 0).
 */
export interface TienDatTen { thuDu: boolean; noTraSau: number | null; daChi: number; choChi: number }

/** Tên của một đơn từ dữ liệu của đơn và số liệu tiền vừa đọc. Không có số liệu tiền (không đọc được) ⇒ coi như chưa đủ tiền, chưa hoàn tiền — không bao giờ đoán «đã». */
export const tenTrangThaiTheoTien = (o: Pick<VaoTenTrangThai, "status" | "dangCho" | "completedAt">, t: TienDatTen | undefined): TenTrangThai =>
  tenTrangThaiDon({ ...o, traSau: t !== undefined && t.noTraSau !== null, duTien: t !== undefined && duTienChoTen(t), daHoanTien: t !== undefined && daHoanTienChoTen(t) });
