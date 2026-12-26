// Chữ của mục «Công nợ với Tour Đảo» ở trang «Của tôi» của đối tác (đặc tả docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md, chủ duyệt 24/12/2026 theo cột khuyến nghị).
// Thuần, không DOM, KHÔNG cộng trừ tiền: mọi số do máy chủ tính (`GET /api/cong-no/cua-toi`). Không bao giờ có chữ hay số hạn mức (ADR-0198 Đ1). `tien` = hàm định dạng số tiền.
import type { CongNoCuaToiDonDto, CongNoCuaToiNhomDto } from "./contracts.ts";
import { cauDangAnHan } from "./han-muc-tra-sau-hien-thi.ts";
import { CHU_HAN_CHO_VE } from "./tra-sau.ts";
import { NHAN_BAN_CON_PHAI_TRA } from "./nhan-no-doi-tac.ts";
import { cauChoXacNhan, cauNguoiDoiTacGiu } from "./so-cong-no-hien-thi.ts";
import { ngayNgan, vnDateTimeText } from "./vn-date.ts";

export const TEN_MUC_CONG_NO = "Công nợ với Tour Đảo";
export const CAU_KHONG_CON_NO = "Bạn không còn khoản nào phải trả Tour Đảo.";
export const CHU_CHI_DON_BAN_LAP = "chỉ gồm đơn bạn lập";
export const NHAN_CAN_TRA_LAI_BAN = "Tour Đảo cần trả lại bạn";
/** Tên lối mở Phiếu ở từng đơn, đúng hai tên của ADR-0289 Đ4, Đ7: còn nợ thì phiếu có mã QR; không còn nợ thì không. */
export const nhanMoPhieu = (conLai: number): string => (conLai > 0 ? "Quét QR thanh toán" : "Xem phiếu công nợ");
/** Trang đơn tự bật Phiếu công nợ một lần khi mang `phieu=1` (ADR-0271 Đ2) — lối đang có của danh sách Đơn hàng và thẻ «Đối tác nợ». */
export const duongMoPhieu = (orderId: string): string => `/order?phieu=1&id=${encodeURIComponent(orderId)}`;

/** Mọi nhóm đều không có đơn nào ⇒ cả mục chỉ còn câu trống. */
export const mucTrong = (nhom: readonly Pick<CongNoCuaToiNhomDto, "don">[]): boolean => nhom.every((g) => g.don.length === 0);

/**
 * Phần tổng của một nhóm: dòng chính (chữ lớn) rồi các dòng phụ, chỉ dòng khác 0. Nhóm không còn phải trả gì mà Tour Đảo cần trả lại thì dòng chính là số cần trả lại (không để «phải trả 0 ₫»
 * đứng to phía trên). Nhóm trống đứng cạnh nhóm còn nợ: `chinh` null, màn ghi `CAU_KHONG_CON_NO`. Hai chiều tiền không bao giờ trừ cho nhau.
 */
export function dongTongNhom(g: Pick<CongNoCuaToiNhomDto, "phaiTra" | "quaHan" | "choXacNhan" | "canTraLai">, tien: (n: number) => string): { chinh: { nhan: string; so: string } | null; phu: { khoa: "qua-han" | "cho-xac-nhan" | "can-tra-lai"; cau: string }[] } {
  if (g.phaiTra === 0 && g.canTraLai === 0) return { chinh: null, phu: [] };
  if (g.phaiTra === 0) return { chinh: { nhan: NHAN_CAN_TRA_LAI_BAN, so: tien(g.canTraLai) }, phu: [] };
  return {
    chinh: { nhan: NHAN_BAN_CON_PHAI_TRA, so: tien(g.phaiTra) },
    phu: [
      ...(g.quaHan > 0 ? [{ khoa: "qua-han" as const, cau: `trong đó quá hạn ${tien(g.quaHan)}` }] : []),
      ...(g.choXacNhan > 0 ? [{ khoa: "cho-xac-nhan" as const, cau: cauChoXacNhan(tien(g.choXacNhan)) }] : []),
      ...(g.canTraLai > 0 ? [{ khoa: "can-tra-lai" as const, cau: `${NHAN_CAN_TRA_LAI_BAN} ${tien(g.canTraLai)}` }] : []),
    ],
  };
}

/**
 * Một đơn: số (không dấu âm) và các dòng phụ. Đơn Tour Đảo cần trả lại ghi rõ chiều tiền ngay dòng đầu. Hạn trả chỉ ở đơn Trả sau còn phải trả; đơn chưa có hạn dùng câu đã chốt của
 * ADR-0278. `homNay` = ngày Việt Nam (để bỏ năm khi cùng năm).
 */
export function dongDon(d: CongNoCuaToiDonDto, homNay: string, tien: (n: number) => string): { so: string; phu: string[] } {
  const ngay = d.ngayDi ? `đi ${ngayNgan(d.ngayDi, homNay)}` : null;
  const han = d.traSau && d.conLai > 0 ? (d.hanTra ? `hạn trả ${vnDateTimeText(d.hanTra)}` : CHU_HAN_CHO_VE) : null;
  const moc = [ngay, han].filter((x) => x !== null).join(" · ");
  return {
    so: tien(Math.abs(d.conLai)),
    phu: [
      ...(d.conLai < 0 ? [NHAN_CAN_TRA_LAI_BAN] : []),
      ...(moc ? [moc.charAt(0).toUpperCase() + moc.slice(1)] : []),
      ...(d.anHan ? [cauDangAnHan(d.anHan.hetLuc)] : []),
      ...(d.choXacNhan > 0 ? [`Đang chờ Kế toán xác nhận ${tien(d.choXacNhan)}`] : []),
      ...(d.nguoiDoiTacGiu ? [cauNguoiDoiTacGiu(tien(d.nguoiDoiTacGiu))] : []),
    ],
  };
}

/**
 * Khối «Công nợ của tổ chức» khi tổ chức chưa được Trả sau. Số máy chủ gửi cho khối này CHỈ gồm đơn Trả sau; đơn «Thanh toán ngay» còn nợ không có trong đó, nên câu không bao giờ được nói
 * «không còn nợ» — chỉ đường tới mục có tổng thật (chủ dự án 26/12/2026: câu cũ báo sai khi tổ chức còn nợ đơn thanh toán ngay).
 */
export const CAU_TO_CHUC_CHUA_TRA_SAU = `Tổ chức chưa được Trả sau. Tiền còn phải trả Tour Đảo: xem mục «${TEN_MUC_CONG_NO}» ở trang Tôi.`;
/** Cùng lý do: danh sách rỗng ở khối này chỉ nói về đơn Trả sau. */
export const CAU_TO_CHUC_HET_DON_TRA_SAU = "Không có đơn Trả sau nào còn nợ.";

/**
 * Dòng «Đang nợ …» của mục «Trả sau của tôi» khi người đọc CÓ mục «Công nợ với Tour Đảo» ngay cạnh (ADR-0295 C4): nói rõ đây chỉ là phần trả sau và đã nằm trong tổng, để không ai cộng hai số.
 * Không còn nợ trả sau thì không cần vế sau.
 */
export const cauTraSauTrongTong = (dong2: string, dangNo: number): string =>
  `${dong2.replace(/^Đang nợ/u, "Đang nợ trả sau")}${dangNo > 0 ? ` — đã nằm trong số «${NHAN_BAN_CON_PHAI_TRA}» ở mục «${TEN_MUC_CONG_NO}».` : ""}`;
