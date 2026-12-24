// Chữ của màn «Sổ công nợ» (Kế toán, Toàn quyền — bản vẽ docs/design/so-cong-no-2026-10-25/ bản 2a). Luật thuần dùng ở CẢ máy chủ (nhãn trạng thái đơn trong DTO
// chi tiết một bên) và giao diện (web/so-cong-no.ts). Không cộng trừ tiền ở đây — số do máy chủ tính; tệp chỉ đặt chữ. Bài kiểm: so-cong-no-hien-thi.test.ts.
import { trangThaiHienThi } from "./order-status-label.ts";
import { nhanNoDoiTac } from "./nhan-no-doi-tac.ts";
import { NHAN_HINH_THUC } from "./tra-sau.ts";
import type { DoiTacNoHangDto, OrderStatus } from "./contracts.ts";

/** Nhãn trạng thái của một đơn trong chi tiết một bên. Đơn đã huỷ mà bên này còn giữ tiền: nói rõ cọc còn giữ (ADR-0089 — huỷ mặc định giữ cọc). */
export function nhanDonTrongSo(o: { status: OrderStatus; deliveredAt: string | null; completedAt: string | null } | null, benDangGiu: boolean): string {
  if (!o) return "Không gắn đơn";
  if (o.status === "cancelled" && benDangGiu) return "Đã huỷ — cọc còn giữ";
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

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Thẻ «Đối tác nợ» (đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md; chủ duyệt 24/12/2026 theo cột khuyến nghị của câu hỏi 2). Màn có HAI thẻ, hai nguồn số:
// «Tiền đang giữ» đọc sổ; «Đối tác nợ» đọc Phiếu công nợ của từng đơn. Tệp chỉ đặt chữ và luật lọc — mọi số do máy chủ cộng (`GET /api/ledger/doi-tac-no`).
// ---------------------------------------------------------------------------------------------------------------------------------------------------
export type TheSoCongNo = "giu" | "no";
export const TEN_THE: Record<TheSoCongNo, string> = { giu: "Tiền đang giữ", no: "Đối tác nợ" };
/** Câu dẫn của từng thẻ: nói số lấy từ đâu, để hai nhóm số có thể trái chiều nhau không bị đọc lẫn (đặc tả ví dụ 3). */
export const CAU_DAN_THE: Record<TheSoCongNo, string> = { giu: "Theo sổ: ai đang cầm tiền của Công ty.", no: "Theo Phiếu công nợ: đối tác còn phải trả Tour Đảo." };
/** Bốn ô tổng của thẻ «Đối tác nợ». Tên chiều ngược lấy từ MỘT nguồn (`nhanNoDoiTac` — cùng chữ với cột «Còn thu», trang đơn và Phiếu công nợ). */
export const O_TONG_NO = { quaHan: "Quá hạn", traSauTrongHan: "Trả sau trong hạn", thanhToanNgay: "Thanh toán ngay chưa trả", canTraLai: nhanNoDoiTac(-1).nhan } as const;

export type LocDoiTacNo = "tat_ca" | "qua_han" | "tra_sau" | "thanh_toan_ngay" | "can_tra_lai" | "co_khoan_cho" | "khach_le";
export const NHAN_LOC_NO: Record<LocDoiTacNo, string> = {
  tat_ca: "Tất cả", qua_han: O_TONG_NO.quaHan, tra_sau: NHAN_HINH_THUC.CREDIT, thanh_toan_ngay: NHAN_HINH_THUC.PREPAID, can_tra_lai: "Cần trả lại", co_khoan_cho: "Có khoản chờ", khach_le: "Khách lẻ",
};
type HangNo = Pick<DoiTacNoHangDto, "soDon" | "no" | "canTraLai" | "traSau" | "thanhToanNgay" | "quaHan" | "choXacNhan">;
/** Hàng có qua nút lọc không. «Khách lẻ» không lọc theo hàng: máy chủ gửi nhóm đó riêng (`khachLe.hang`), trang đổi sang danh sách ấy. */
export const quaLocNo = (loc: Exclude<LocDoiTacNo, "khach_le">, h: HangNo): boolean =>
  loc === "tat_ca" || (loc === "qua_han" ? h.quaHan : loc === "tra_sau" ? h.traSau : loc === "thanh_toan_ngay" ? h.thanhToanNgay : loc === "can_tra_lai" ? h.canTraLai : h.choXacNhan) > 0;

/**
 * Câu của một hàng (đặc tả ví dụ 1, 3, 4): chỉ nợ ⇒ «2 đơn · 1.447.500 ₫»; có cả hai chiều ⇒ gọi tên từng chiều «Đối tác nợ Tour Đảo … · Tour Đảo cần trả lại đối tác …»
 * (không tự trừ giữa các đơn); có đơn trả sau còn nợ ⇒ thêm «trong đó trả sau …» (bằng số «Đang nợ» ở màn Hạn mức trả sau — ví dụ 8).
 */
export function cauHangNo(h: HangNo, dinhDang: (n: number) => string): string {
  const haiChieu = h.no > 0 && h.canTraLai > 0;
  return [
    h.no > 0 && (haiChieu ? `${nhanNoDoiTac(h.no).nhan} ${dinhDang(h.no)}` : `${h.soDon} đơn · ${dinhDang(h.no)}`),
    h.traSau > 0 && `trong đó trả sau ${dinhDang(h.traSau)}`,
    h.canTraLai > 0 && `${O_TONG_NO.canTraLai} ${dinhDang(h.canTraLai)}`,
  ].filter(Boolean).join(" · ");
}
/** Khoản đối tác đã bấm «Đã chuyển tiền», Kế toán chưa xác nhận (đặc tả ví dụ 6) — ghi ngay trên hàng và trên đơn để không ai gọi đòi người đã chuyển. `soTien` đã định dạng. */
export const cauChoXacNhan = (soTien: string): string => `trong đó ${soTien} chờ Kế toán xác nhận`;
/** Số còn lại của MỘT đơn nói bằng lời (không dấu âm): âm = Tour Đảo cần trả lại đối tác. Tên cột là tên của Phiếu công nợ. */
export const TEN_SO_PHIEU = { tong: "Tổng công nợ", daThu: "Đã thu", conLai: "Công nợ còn lại", hanTra: "Hạn trả", ngayDi: "Ngày đi" } as const;
export const conLaiCuaDonNo = (conLai: number): { nhan: string; soTien: number } => (conLai < 0 ? nhanNoDoiTac(conLai) : { nhan: TEN_SO_PHIEU.conLai, soTien: conLai });
export const CAU_KHONG_AI_NO = "Không đối tác nào đang nợ Tour Đảo.";
export const NUT_MO_PHIEU = "Mở Phiếu";
