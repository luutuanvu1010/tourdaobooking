// Chữ của màn «Sổ công nợ» (Kế toán, Toàn quyền — bản vẽ docs/design/so-cong-no-2026-10-25/ bản 2a). Luật thuần dùng ở CẢ máy chủ (nhãn trạng thái đơn trong DTO
// chi tiết một bên) và giao diện (web/so-cong-no.ts). Không cộng trừ tiền ở đây — số do máy chủ tính; tệp chỉ đặt chữ. Bài kiểm: so-cong-no-hien-thi.test.ts.
import { trangThaiHienThi } from "./order-status-label.ts";
import { nhanNoDoiTac } from "./nhan-no-doi-tac.ts";
import { NHAN_HINH_THUC } from "./tra-sau.ts";
import type { DoiTacNoHangDto, OrderStatus, SoMoiCuaBenDto } from "./contracts.ts";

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

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Thẻ «Đối tác nợ» (đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md; chủ duyệt 24/12/2026 theo cột khuyến nghị của câu hỏi 2). Màn có HAI thẻ, hai nguồn số:
// «Tiền đang giữ» đọc sổ; «Đối tác nợ» đọc Phiếu công nợ của từng đơn. Tệp chỉ đặt chữ và luật lọc — mọi số do máy chủ cộng (`GET /api/ledger/doi-tac-no`).
// ---------------------------------------------------------------------------------------------------------------------------------------------------
export type TheSoCongNo = "giu" | "no";
export const TEN_THE: Record<TheSoCongNo, string> = { giu: "Tiền đang giữ", no: "Đối tác nợ" };
/** Câu dẫn của từng thẻ: nói số lấy từ đâu, để hai nhóm số có thể trái chiều nhau không bị đọc lẫn (đặc tả ví dụ 3). */
export const CAU_DAN_THE: Record<TheSoCongNo, string> = { giu: "Theo sổ: ai đang cầm tiền của Công ty.", no: "Theo Phiếu công nợ: đối tác còn phải trả Tour Đảo." };
/** Mỗi thẻ một câu ngắn nói vì sao số có thể khác thẻ kia; đúng cho cả đơn cách cũ lẫn đơn theo cách ghi sổ mới. Các ca khác số: docs/SYSTEM-DESIGN.md, đoạn Sổ công nợ. */
export const CAU_KHAC_THE: Record<TheSoCongNo, string> = {
  giu: "Có thể khác thẻ «Đối tác nợ» khi đơn chưa qua bước «Đối tác đã trả đủ».",
  no: "Có thể khác thẻ «Tiền đang giữ»: tính ngay khi đơn được xác nhận, kể cả khi sổ chưa ghi.",
};
/** Thứ tự danh sách thẻ «Đối tác nợ» (đặc tả mục 2) — máy chủ xếp (`gomDoiTacNo`), câu này nói ra cho người đọc. */
export const CAU_THU_TU_NO = "Xếp theo: quá hạn trước, rồi ngày đi gần nhất, rồi số nợ lớn.";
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

const cauTrongDoTraSau = (h: Pick<HangNo, "traSau" | "no">, dinhDang: (n: number) => string): string | false => h.traSau > 0 && h.traSau < h.no && `trong đó trả sau ${dinhDang(h.traSau)}`;
/**
 * Một hàng của DANH SÁCH: số đứng ở cột số (kèm nhãn nhìn thấy, để hai chiều tiền không lẫn nhau) và các dòng phụ. Cột số là số Tour Đảo cần trả lại khi đang lọc «Cần trả lại», hoặc khi đối
 * tác không nợ gì; còn lại là số đối tác nợ. `truoc`, `sau`: dòng phụ đứng trước và sau hai dòng nói về số NỢ («trong đó … chờ …», người của đối tác đang giữ).
 */
export function hangDanhSachNo(h: HangNo, dangLocCanTraLai: boolean, dinhDang: (n: number) => string): { nhan: string; so: number; truoc: string[]; sau: string[] } {
  const soDon = `${h.soDon} đơn`;
  if (h.canTraLai > 0 && (dangLocCanTraLai || h.no === 0)) {
    const no = h.no > 0 ? [[`${nhanNoDoiTac(h.no).nhan} ${dinhDang(h.no)}`, cauTrongDoTraSau(h, dinhDang)].filter(Boolean).join(" · ")] : [];
    return { nhan: NHAN_LOC_NO.can_tra_lai, so: h.canTraLai, truoc: [soDon, ...no], sau: [] };
  }
  return { nhan: TEN_THE.no, so: h.no, truoc: [[soDon, cauTrongDoTraSau(h, dinhDang)].filter(Boolean).join(" · ")], sau: h.canTraLai > 0 ? [`${O_TONG_NO.canTraLai} ${dinhDang(h.canTraLai)}`] : [] };
}
/**
 * Câu của một hàng (đặc tả ví dụ 1, 3, 4): chỉ nợ ⇒ «2 đơn · 1.447.500 ₫»; có cả hai chiều ⇒ gọi tên từng chiều «Đối tác nợ Tour Đảo … · Tour Đảo cần trả lại đối tác …»
 * (không tự trừ giữa các đơn); chỉ MỘT PHẦN nợ là trả sau ⇒ thêm «trong đó trả sau …» (cả hàng là trả sau thì hai số bằng nhau, không lặp lại). Số trả sau bằng «Đang nợ» ở màn
 * Hạn mức trả sau CHỈ KHI đối tác không có đơn trả sau còn nợ đã «Hoàn thành» hay ở Thùng rác: màn đó tính cả hai loại đơn này, thẻ thì không.
 */
export function cauHangNo(h: HangNo, dinhDang: (n: number) => string): string {
  const haiChieu = h.no > 0 && h.canTraLai > 0;
  return [
    h.no > 0 && (haiChieu ? `${nhanNoDoiTac(h.no).nhan} ${dinhDang(h.no)}` : `${h.soDon} đơn · ${dinhDang(h.no)}`),
    cauTrongDoTraSau(h, dinhDang),
    h.canTraLai > 0 && `${O_TONG_NO.canTraLai} ${dinhDang(h.canTraLai)}`,
  ].filter(Boolean).join(" · ");
}
/** Khoản đối tác đã bấm «Đã chuyển tiền», Kế toán chưa xác nhận (đặc tả ví dụ 6) — ghi ngay trên hàng và trên đơn để không ai gọi đòi người đã chuyển. `soTien` đã định dạng. */
export const cauChoXacNhan = (soTien: string): string => `trong đó ${soTien} chờ Kế toán xác nhận`;
/** Bản vá L1: tiền khách đang ở tay người của đối tác (không phải chính bên đặt) — đối tác vẫn nợ đủ tới khi họ nộp về Công ty. Không nêu tên người giữ. `soTien` đã định dạng. */
export const cauNguoiDoiTacGiu = (soTien: string): string => `Người của đối tác đang giữ ${soTien} tiền khách, chưa nộp về Công ty`;
/** Số còn lại của MỘT đơn nói bằng lời (không dấu âm): âm = Tour Đảo cần trả lại đối tác. Tên cột là tên của Phiếu công nợ. */
export const TEN_SO_PHIEU = { tong: "Tổng công nợ", daThu: "Đã thu", conLai: "Công nợ còn lại", hanTra: "Hạn trả", ngayDi: "Ngày đi" } as const;
export const conLaiCuaDonNo = (conLai: number): { nhan: string; soTien: number } => (conLai < 0 ? nhanNoDoiTac(conLai) : { nhan: TEN_SO_PHIEU.conLai, soTien: conLai });
export const CAU_KHONG_AI_NO = "Không đối tác nào đang nợ Tour Đảo.";
export const NUT_MO_PHIEU = "Mở Phiếu";
