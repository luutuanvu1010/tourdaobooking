// Luật THUẦN quét vé Tour Đảo (ADR-0175 Đ3; đặc tả docs/superpowers/specs/2026-11-05-ve-tour-dao-design.md §2.5). Không I/O, không import module.
// Thứ tự kiểm đúng bảng §2.5: mã lạ/hãng ngoài → huỷ → chưa giao → hạn → đã dùng → ba cảnh báo vàng (lệch ngày, chưa thu đủ, vượt số khách) → nhập tay (ADR-0217, chỉ khi gõ số sê-ri) → xanh.
import type { NguonVe } from "./nguon-ve.ts";

export type MauQuet = "DO" | "VANG" | "XANH";
export type MaQuet = "KHONG_PHAI_VE_TD" | "VE_DA_HUY" | "CHUA_GIAO" | "HET_HAN" | "CHUA_TOI_NGAY" | "DA_DUNG" | "LECH_NGAY" | "CHUA_THU_DU" | "VUOT_KHACH" | "NHAP_TAY" | "HOP_LE";
export type GhiQuet = "DA_TINH" | "CHI_XEM" | "TU_CHOI";

export type VeQuet = {
  nguon: NguonVe;
  trangThaiVe: string;
  trangThaiDon: string | null;
  /** Vé đã được giao cho khách (có phân bổ `revealed_at`). */
  daMo: boolean;
  tuNgay: string;
  denNgay: string;
  daDung: { luc: string; nguoi: string } | null;
  /** Ngày đi hiện hành của dòng dịch vụ; null = chưa có. */
  ngayDi: string | null;
  /** Kết quả cổng tiền `moVeDuoc` (`tra-sau.ts`) với vé chưa mở: Trả trước phải thu đủ, Trả sau trong hạn là true, quá hạn còn nợ là false. false = đơn chưa thu đủ ⇒ vàng. KHÔNG phải `veMoDuocTheoVe` (vé Tour Đảo nội bộ mở không cần tiền, nhưng đặc tả 2.5 vẫn báo vàng khi chưa thu). */
  moTheoTien: boolean;
  soLuotDaTinh: number;
  soKhachHieuLuc: number;
  /** ADR-0217 Đ2: người quét GÕ số sê-ri thay vì quét QR. Luôn thêm một cảnh báo vàng trước khi ghi «Đã dùng». */
  nhapTay?: boolean;
};

export type XacNhanQuet = { lechNgay: boolean; chuaThu: boolean; vuotKhach: boolean; nhapTay?: boolean };

/** Một nơi khai câu chữ cho người quét. «Đã dùng» được máy chủ nối thêm giờ và tên người. Tên chữ chờ chủ chọn (ADR-0175 mục tên). */
export const CAU_QUET: Readonly<Record<MaQuet, string>> = {
  KHONG_PHAI_VE_TD: "Không phải vé Tour Đảo",
  VE_DA_HUY: "Vé đã huỷ",
  CHUA_GIAO: "Vé chưa được giao cho khách, báo văn phòng",
  HET_HAN: "Vé hết hạn",
  CHUA_TOI_NGAY: "Chưa tới ngày dùng",
  DA_DUNG: "Đã dùng",
  LECH_NGAY: "Ngày đi của đơn khác hôm nay. Bấm xác nhận nếu vẫn cho khách đi",
  CHUA_THU_DU: "Đơn chưa thu đủ, báo văn phòng trước khi thu khách",
  VUOT_KHACH: "Số vé đã dùng đã đủ số khách của đơn. Bấm xác nhận nếu vẫn cho khách đi",
  NHAP_TAY: "Số sê-ri này do bạn nhập tay, không quét mã. Kiểm đúng vé trước khi bấm xác nhận",
  HOP_LE: "Vé hợp lệ",
};

/**
 * Quyết định A Đ9 (đề xuất 2026-12-24 «Cửa mở vé và hạn mức trả sau chỉ xét số nợ với Tour Đảo», câu 2 phương án b; chủ duyệt 25/12/2026; tên trong docs/BANG-THAM-CHIEU.md):
 * câu của cảnh báo vàng `CHUA_THU_DU` ở ĐƠN CỦA ĐỐI TÁC. Ở các đơn đó vàng hiện khi vé đã giao mà đối tác còn nợ Tour Đảo, nên câu «Đơn chưa thu đủ … trước khi thu khách»
 * (bảo đừng thu khách) không còn đúng. MỘT câu chung cho bản A; tách đơn thường và đơn «Trả lúc check-in» để tới bản B cùng C.
 */
export const CAU_QUET_DOI_TAC_CHUA_TRA_DU = "Đối tác chưa trả đủ cho Tour Đảo, báo văn phòng trước khi cho khách đi.";
/** ADR-0282 Đ9 (ii) phương án a, dùng từ khi có số «Cần thu của khách» (ADR-0283, 0284): CHỈ đơn theo luật sổ mới. Đơn luật cũ giữ câu chung ở trên. */
export const CAU_QUET_DOI_TAC_DON_THUONG = "Đối tác chưa trả đủ cho Tour Đảo, báo văn phòng. Không thu thêm của khách.";
export const CAU_QUET_DOI_TAC_CHECKIN = "Đối tác chưa trả đủ cho Tour Đảo. Xem số cần thu của khách ở Việc của tôi, thu xong thì quét lại.";
/**
 * Câu của cảnh báo vàng mã `CHUA_THU_DU` — MỘT nơi chọn câu cho route quét; mã kết quả và ô xác nhận `chuaThu` không đổi (Đ9 mục iii).
 * `doiTacConNo`: đơn của đối tác mà cửa tiền là số nợ với Tour Đảo (máy chủ tính — `vangDoDoiTacNo`, ve-dien-tu/rules.ts) ⇒ câu chung ở trên, KHÔNG kèm số: số còn thiếu ở đơn
 * đó là nợ của đối tác, không phải số cần thu của khách (Đ9 mục i). Đơn khác («Khách lẻ», đơn không có Phiếu): giữ hai câu cũ — người có quyền xem tiền thấy thêm số còn
 * thiếu `conThieu` (đã định dạng dấu chấm hàng nghìn), `null` = không kèm số.
 */
export function cauChuaThuDu(v: { doiTacConNo: boolean; conThieu: string | null; /** Có = đơn theo luật sổ mới. `canThu` = số còn cần thu của khách (ADR-0284 Đ6 mục 1); null = không đọc được. */ luatSoMoi?: { canThu: number | null } | null }): string {
  // Câu bảo thu rồi quét lại chỉ đúng khi CÒN phải thu: chỉ đơn «Trả lúc check-in» mới có số này. Thu xong rồi, hoặc đối tác không nhờ thu, mà đối tác còn nợ thì phần còn lại là việc của
  // đối tác: nói như đơn thường, không thu thêm của khách. Không đọc được số thì không đoán, dùng câu chung.
  if (v.doiTacConNo) return !v.luatSoMoi || v.luatSoMoi.canThu === null ? CAU_QUET_DOI_TAC_CHUA_TRA_DU : v.luatSoMoi.canThu > 0 ? CAU_QUET_DOI_TAC_CHECKIN : CAU_QUET_DOI_TAC_DON_THUONG;
  return v.conThieu === null ? CAU_QUET.CHUA_THU_DU : `Đơn chưa thu đủ, còn thiếu ${v.conThieu} đ, báo văn phòng trước khi thu khách`;
}

/** Câu cho vé hợp lệ (xanh): người tính được thì «đã tính», người chỉ xem (Tài xế công ty) thì nói rõ «chưa tính đã dùng». */
export const CAU_HOP_LE: Readonly<Record<"DA_TINH" | "CHI_XEM", string>> = {
  DA_TINH: "Vé hợp lệ. Đã tính đã dùng",
  CHI_XEM: "Vé hợp lệ. Chỉ xem, chưa tính đã dùng",
};

/** Cảnh báo vàng mà vé này đang gặp (chưa xét người quét đã xác nhận chưa). */
export function canXacNhanQuet(v: VeQuet, homNay: string): XacNhanQuet {
  return {
    lechNgay: v.ngayDi !== null && v.ngayDi !== homNay,
    chuaThu: !v.moTheoTien,
    vuotKhach: v.soLuotDaTinh >= v.soKhachHieuLuc,
  };
}

const DO = (ma: MaQuet): { mau: MauQuet; ma: MaQuet; ghi: GhiQuet | null } => ({ mau: "DO", ma, ghi: "TU_CHOI" });

export function ketQuaQuet(
  v: VeQuet | null,
  ngu: { homNay: string; quyenTinh: boolean; xacNhan: XacNhanQuet },
): { mau: MauQuet; ma: MaQuet; ghi: GhiQuet | null } {
  if (v === null || v.nguon === "HANG_NGOAI") return { mau: "DO", ma: "KHONG_PHAI_VE_TD", ghi: null };
  if (v.trangThaiVe === "VOID" || v.trangThaiDon === "cancelled") return DO("VE_DA_HUY");
  if (!v.daMo || v.trangThaiDon === null) return DO("CHUA_GIAO");
  if (ngu.homNay > v.denNgay) return DO("HET_HAN");
  if (ngu.homNay < v.tuNgay) return DO("CHUA_TOI_NGAY");
  if (v.daDung !== null) return DO("DA_DUNG");
  const can = canXacNhanQuet(v, ngu.homNay);
  if (can.lechNgay && !ngu.xacNhan.lechNgay) return { mau: "VANG", ma: "LECH_NGAY", ghi: null };
  if (can.chuaThu && !ngu.xacNhan.chuaThu) return { mau: "VANG", ma: "CHUA_THU_DU", ghi: null };
  if (can.vuotKhach && !ngu.xacNhan.vuotKhach) return { mau: "VANG", ma: "VUOT_KHACH", ghi: null };
  if (v.nhapTay === true && ngu.xacNhan.nhapTay !== true) return { mau: "VANG", ma: "NHAP_TAY", ghi: null };
  return { mau: "XANH", ma: "HOP_LE", ghi: ngu.quyenTinh ? "DA_TINH" : "CHI_XEM" };
}
