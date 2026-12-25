// Chữ của màn «Sổ công nợ» (Kế toán, Toàn quyền — bản vẽ docs/design/so-cong-no-2026-10-25/ bản 2a). Luật thuần dùng ở CẢ máy chủ (nhãn trạng thái đơn trong DTO
// chi tiết một bên) và giao diện (web/so-cong-no.ts). Không cộng trừ tiền ở đây — số do máy chủ tính; tệp chỉ đặt chữ. Bài kiểm: so-cong-no-hien-thi.test.ts.
import { trangThaiHienThi } from "./order-status-label.ts";
import type { OrderStatus, SoMoiCuaBenDto } from "./contracts.ts";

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

/** ADR-0283 Đ11 (chữ chủ chốt, câu 3): số đối tác nợ Tour Đảo theo sổ ở đơn theo luật sổ mới (phí chưa nộp, nợ tăng sau bước chốt) — không phải tiền đang giữ. */
export const TEN_NO_THEO_SO = "Đối tác nợ theo sổ";
/** Câu số dư của một bên: có đơn luật sổ mới (`soMoi`) thì liệt kê từng phía, không bù nhau; không có thì đúng câu cũ. */
export function cauSoDuCuaBen(b: { soDu: number; nopTruoc?: number; soMoi?: SoMoiCuaBenDto }, dinhDang: (n: number) => string): string {
  if (!b.soMoi) return cauSoDu(b.soDu, dinhDang, b.nopTruoc);
  return khoanSoDuCuaBen(b).map((k) => `${k.nhan} ${dinhDang(k.so)}`).join(" · ");
}
/** Từng khoản của câu trên, để màn hẹp hiện mỗi khoản một dòng; rỗng khi bên không có số của đơn luật sổ mới (màn giữ câu cũ). */
export function khoanSoDuCuaBen(b: { nopTruoc?: number; soMoi?: SoMoiCuaBenDto }): { nhan: string; so: number }[] {
  const m = b.soMoi;
  if (!m) return [];
  return [{ nhan: "Đang giữ", so: m.dangGiu }, { nhan: "Công ty nợ", so: m.congTyNo }, { nhan: TEN_NO_THEO_SO, so: m.noTheoSo }, { nhan: TEN_NOP_TRUOC_NGAN, so: b.nopTruoc ?? 0 }].filter((k) => k.so > 0);
}
/** Số dư ròng của một bên có đơn luật sổ mới: chỉ để đối chiếu với sổ, nên là một câu nói rõ ai nợ ai. `soDu` không gồm khoản nộp trước. */
export const cauSoDuRong = (ten: string, soDu: number, coNopTruoc: boolean, dinhDang: (n: number) => string): string =>
  `Bù trừ các số trên${coNopTruoc ? ", không tính nộp trước" : ""}: ${soDu > 0 ? `${ten} nợ Công ty ${dinhDang(soDu)}` : soDu < 0 ? `Công ty nợ ${ten} ${dinhDang(-soDu)}` : "không bên nào nợ bên nào"}. ✓ Khớp với sổ`;
/** Các dòng số của một bên ở bảng kiểm khoá tháng. Đơn luật cũ: một dòng «Số dư» như trước. Có số của đơn luật sổ mới: «Số dư» chỉ hiện khi khác 0, rồi từng số mới. */
export function dongKiemThang(s: { soDu: number; nopTruoc?: number; noTheoSo?: number; congTyNo?: number }): { nhan: string; so: number }[] {
  const moi = ([[TEN_NO_THEO_SO, s.noTheoSo], ["Công ty nợ", s.congTyNo], [TEN_NOP_TRUOC_NGAN, s.nopTruoc]] as const).flatMap(([nhan, so]) => ((so ?? 0) > 0 ? [{ nhan, so: so! }] : []));
  return s.soDu !== 0 || moi.length === 0 ? [{ nhan: "Số dư", so: s.soDu }, ...moi] : moi;
}

/** Số chứng từ của Kế toán ở lần «Công ty trả» (lời chủ 25/12/2026: Kế toán ghi phiếu theo Thông tư 99) — đi vào ô ghi chú sẵn có của lệnh. Lệnh cấm dãy từ 8 chữ số (chống lộ số điện thoại). */
export const chungTuHopLe = (so: string): boolean => so.trim().length <= 40 && !/\d{8,}/.test(so.replace(/[\s.-]/g, ""));
export const ghiChuChungTu = (so: string): string | null => (so.trim() ? `Số chứng từ: ${so.trim()}` : null);

export type LocSoCongNo = "tat_ca" | "dang_giu" | "cong_ty_no" | "no_theo_so" | "nop_truoc";
export const NHAN_LOC: Record<LocSoCongNo, string> = { tat_ca: "Tất cả", dang_giu: "Đang giữ", cong_ty_no: "Công ty nợ", no_theo_so: TEN_NO_THEO_SO, nop_truoc: TEN_NOP_TRUOC_NGAN };
/** Bên có khoản nộp trước nằm ở «Nộp trước»; chỉ nằm ở «Công ty nợ» khi số dư còn lại âm (công ty nợ thật). */
export function qua(loc: LocSoCongNo, soDu: number, nopTruoc = 0, soMoi?: SoMoiCuaBenDto): boolean {
  switch (loc) {
    case "tat_ca": return true;
    case "nop_truoc": return nopTruoc > 0;
    case "no_theo_so": return (soMoi?.noTheoSo ?? 0) > 0;
    case "dang_giu": return (soMoi?.dangGiu ?? soDu) > 0;
    case "cong_ty_no": return soMoi ? soMoi.congTyNo > 0 : soDu < 0;
  }
}

export type XepSoCongNo = "so_tien" | "ten";
export const NHAN_XEP: Record<XepSoCongNo, string> = { so_tien: "Số tiền lớn nhất", ten: "Tên A → Z" };
/** Thứ tự danh sách bên: theo độ lớn số dư (lớn trước) hoặc theo tên (tiếng Việt). */
/** Độ lớn để xếp: đơn luật cũ theo số dư; bên có đơn luật sổ mới theo số lớn nhất trong các phía. */
const doLon = (b: { dangGiu: number; soMoi?: SoMoiCuaBenDto }): number => (b.soMoi ? Math.max(b.soMoi.dangGiu, b.soMoi.congTyNo, b.soMoi.noTheoSo) : Math.abs(b.dangGiu));
export function xepBen<T extends { ten: string; dangGiu: number; soMoi?: SoMoiCuaBenDto }>(ds: readonly T[], xep: XepSoCongNo): T[] {
  return [...ds].sort((a, b) => (xep === "ten" ? a.ten.localeCompare(b.ten, "vi") : doLon(b) - doLon(a) || a.ten.localeCompare(b.ten, "vi")));
}

/** Bỏ dấu + chữ thường để tìm tên bên («dai ly» khớp «Đại Lý»). */
export const boDau = (s: string): string => s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/g, "d").replace(/Đ/g, "D").toLowerCase();
export const khopTen = (ten: string, tim: string): boolean => boDau(ten).includes(boDau(tim.trim()));

/** Số bên hiện mỗi lần và số đơn hiện mỗi nhóm trước nút «Xem thêm» (bản vẽ 2a). */
export const BEN_MOI_LAN = 50;
export const DON_MOI_LAN = 30;

export const CAU_LECH = (lech: string): string => `Lệch ${lech} — báo Kế toán trưởng. Cộng các đơn không bằng số dư của bên này; đừng đối chiếu tiếp tới khi kiểm xong.`;
