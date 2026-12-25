// Chữ của màn «Sổ công nợ» (Kế toán, Toàn quyền — bản vẽ docs/design/so-cong-no-2026-10-25/ bản 2a). Luật thuần dùng ở CẢ máy chủ (nhãn trạng thái đơn trong DTO
// chi tiết một bên) và giao diện (web/so-cong-no.ts). Không cộng trừ tiền ở đây — số do máy chủ tính; tệp chỉ đặt chữ. Bài kiểm: so-cong-no-hien-thi.test.ts.
import { trangThaiHienThi } from "./order-status-label.ts";
import type { OrderStatus } from "./contracts.ts";

/** Nhãn trạng thái của một đơn trong chi tiết một bên. Đơn đã huỷ mà bên này còn giữ tiền: nói rõ cọc còn giữ (ADR-0089 — huỷ mặc định giữ cọc). */
export function nhanDonTrongSo(o: { status: OrderStatus; deliveredAt: string | null; completedAt: string | null } | null, benDangGiu: boolean, /** Bên này là bên đặt của một đơn theo luật sổ mới: số khách đã trả đối tác không phải tiền của Công ty nên không có «cọc còn giữ» (ADR-0284 Đ8 mục 1). */ benDatLuatMoi = false): string {
  if (!o) return "Không gắn đơn";
  if (o.status === "cancelled" && benDangGiu && !benDatLuatMoi) return "Đã huỷ — cọc còn giữ";
  return trangThaiHienThi(o).nhan;
}

/**
 * ADR-0281 Đ3 (chủ duyệt 22/12/2026, cột «Khuyến nghị»): tên khoản «tiền đối tác đã nộp cho đơn chưa qua bước Đối tác đã trả đủ» — dùng cho ô tổng và nhóm; dạng ngắn dùng
 * cho nút lọc, hàng danh sách, câu đầu trang chi tiết, dòng cộng. Khoản này KHÔNG phải tiền công ty nợ.
 */
export const TEN_NOP_TRUOC = "Đối tác nộp trước";
export const TEN_NOP_TRUOC_NGAN = "Nộp trước";

/**
 * Câu số dư một bên bằng LỜI (không chỉ dấu ±): dương = bên đó còn tiền chưa nộp về công ty; âm = công ty nợ bên đó. `soDu` là số dư CÒN LẠI (máy chủ đã bỏ khoản nộp trước ra);
 * có `nopTruoc` thì ghi số dư còn lại trước (nếu khác 0), rồi «Nộp trước …» (ADR-0281 Đ3 mục 2).
 */
export function cauSoDu(soDu: number, dinhDang: (n: number) => string, nopTruoc = 0): string {
  const conLai = soDu > 0 ? `Đang giữ ${dinhDang(soDu)}` : soDu < 0 ? `Công ty nợ ${dinhDang(-soDu)}` : null;
  if (nopTruoc > 0) return [conLai, `${TEN_NOP_TRUOC_NGAN} ${dinhDang(nopTruoc)}`].filter(Boolean).join(" · ");
  return conLai ?? "Không còn số dư";
}

export type LocSoCongNo = "tat_ca" | "dang_giu" | "cong_ty_no" | "nop_truoc";
export const NHAN_LOC: Record<LocSoCongNo, string> = { tat_ca: "Tất cả", dang_giu: "Đang giữ", cong_ty_no: "Công ty nợ", nop_truoc: TEN_NOP_TRUOC_NGAN };
/** Bên có khoản nộp trước nằm ở «Nộp trước»; chỉ nằm ở «Công ty nợ» khi số dư còn lại âm (công ty nợ thật). */
export const qua = (loc: LocSoCongNo, soDu: number, nopTruoc = 0): boolean =>
  loc === "tat_ca" || (loc === "nop_truoc" ? nopTruoc > 0 : loc === "dang_giu" ? soDu > 0 : soDu < 0);

export type XepSoCongNo = "so_tien" | "ten";
export const NHAN_XEP: Record<XepSoCongNo, string> = { so_tien: "Số tiền lớn nhất", ten: "Tên A → Z" };
/** Thứ tự danh sách bên: theo độ lớn số dư (lớn trước) hoặc theo tên (tiếng Việt). */
export function xepBen<T extends { ten: string; dangGiu: number }>(ds: readonly T[], xep: XepSoCongNo): T[] {
  return [...ds].sort((a, b) => (xep === "ten" ? a.ten.localeCompare(b.ten, "vi") : Math.abs(b.dangGiu) - Math.abs(a.dangGiu) || a.ten.localeCompare(b.ten, "vi")));
}

/** Bỏ dấu + chữ thường để tìm tên bên («dai ly» khớp «Đại Lý»). */
export const boDau = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
export const khopTen = (ten: string, tim: string): boolean => boDau(ten).includes(boDau(tim.trim()));

/** Số bên hiện mỗi lần và số đơn hiện mỗi nhóm trước nút «Xem thêm» (bản vẽ 2a). */
export const BEN_MOI_LAN = 50;
export const DON_MOI_LAN = 30;

export const CAU_LECH = (lech: string): string => `Lệch ${lech} — báo Kế toán trưởng. Cộng các đơn không bằng số dư của bên này; đừng đối chiếu tiếp tới khi kiểm xong.`;
