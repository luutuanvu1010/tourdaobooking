// Hình thức «Trả lúc check-in» (ADR-0230 Đ2): khách trả tiền mặt khi check-in, cho hướng dẫn viên hoặc nhân viên Tour Đảo tại nơi đón. Lưu ở bảng chỉ thêm `ord_checkin_payment`
// (migration 0187 phần B); đơn vẫn `payment_term = 'PREPAID'`. Thuần, không I/O — dùng CHUNG máy chủ (cổng lưu đơn của `orders`, cổng người thu của `billing`) và giao diện
// (form Tạo đơn, trang đơn, «Việc của tôi»). Lớp CSDL cùng luật: trigger `ord_checkin_payment_*`, `orders_checkin_payment_prepaid`, `bil_receipt_checkin_cash_only`.
import { CAU_CHO_HAU_KIEM, type HinhThucThanhToan } from "./tra-sau.ts";

/** Mã nội bộ (bảng tham chiếu, ADR-0167). */
export const TRA_LUC_CHECKIN = "TRA_LUC_CHECKIN";
/** Tên đã chốt (chủ 22/11, ADR-0230). */
export const NHAN_TRA_LUC_CHECKIN = "Trả lúc check-in";
/** Câu ngắn trên form khi chọn hình thức này (thay ô cọc / câu chuyển khoản). */
export const CAU_TRA_LUC_CHECKIN_FORM = "Khách trả tiền mặt khi check-in.";

/** Form: đơn đã chọn «Trả lúc check-in» mà lựa chọn không còn dùng được (đổi bên đặt, công tắc Tắt…) ⇒ về Thanh toán ngay, có báo (không đổi âm thầm). */
export const CAU_CHECKIN_VE_TRA_TRUOC = "Đơn này không còn chọn được «Trả lúc check-in» nên chuyển về Thanh toán ngay. Kiểm lại rồi lưu.";
export const CAU_CHECKIN_CHI_THANH_TOAN_NGAY = "«Trả lúc check-in» chỉ dùng cho đơn Thanh toán ngay. Chọn lại hình thức thanh toán rồi lưu.";
export const CAU_CHECKIN_CONG_TAC_TAT = "Đơn này lập lúc khách của đối tác trả tiền cho đối tác, nên không chọn được «Trả lúc check-in».";
export const CAU_CHECKIN_CHI_TIEN_MAT = "Đơn «Trả lúc check-in» chỉ nhận tiền mặt. Không nhận chuyển khoản hay mã QR cho đơn này.";

export type KetQuaTraLucCheckin = { ok: true } | { ok: false; ma: "tra_luc_checkin_chi_thanh_toan_ngay" | "tra_luc_checkin_cong_tac_tat" | "cho_hau_kiem"; cau: string };

/**
 * ADR-0257 Đ5.3: «Trả lúc check-in» theo BÊN ĐẶT — bên đặt đang chờ Tour Đảo hậu kiểm (`choHauKiem`, đọc view công bố `v_pty_post_review_pending` theo `orders.booker_party_id`, không
 * theo người bấm) ⇒ không chọn được, kể cả đơn văn phòng lập thay. MỘT luật cho lập, lưu nháp (qua `traLucCheckinHopLe`), mọi cửa xác nhận (`kiemCongXacNhan`, Gửi xác nhận) và đổi
 * bên đặt. `choHauKiem` BẮT BUỘC; lời gọi JS thiếu cờ ⇒ chặn (phía an toàn). Câu của văn phòng; nơi gọi đổi sang câu đối tác bằng `cauChoHauKiem`.
 */
export function checkinTheoBenDat(i: { chon: boolean; choHauKiem: boolean }): KetQuaTraLucCheckin {
  if (!i.chon || i.choHauKiem === false) return { ok: true };
  return { ok: false, ma: "cho_hau_kiem", cau: CAU_CHO_HAU_KIEM };
}

/**
 * Cổng lưu đơn (lập mới, lưu nháp) của máy chủ. `congTyThuLucLap` = dấu «Khách của đối tác trả cho Công ty» chụp trên đơn (`company_collects_snapshot`): null = đơn văn phòng lập,
 * 1 = đơn tài khoản Đối tác lập lúc Bật, 0 = lúc Tắt. Đối tác còn hạn mức trả sau cũng chọn được (ADR-0285 Đ1 mục 4,
 * thay luật cũ của ADR-0224). ADR-0257 Đ5.3: `choHauKiem` của bên đặt SẼ lưu xét
 * TRƯỚC hai luật trên (`checkinTheoBenDat`).
 */
export function traLucCheckinHopLe(i: { chon: boolean; hinhThuc: HinhThucThanhToan; congTyThuLucLap: 0 | 1 | null; choHauKiem: boolean }): KetQuaTraLucCheckin {
  if (!i.chon) return { ok: true };
  const benDat = checkinTheoBenDat(i);
  if (!benDat.ok) return benDat;
  if (i.hinhThuc !== "PREPAID") return { ok: false, ma: "tra_luc_checkin_chi_thanh_toan_ngay", cau: CAU_CHECKIN_CHI_THANH_TOAN_NGAY };
  if (i.congTyThuLucLap === 0) return { ok: false, ma: "tra_luc_checkin_cong_tac_tat", cau: CAU_CHECKIN_CONG_TAC_TAT };
  return { ok: true };
}

/**
 * Form Tạo đơn: có hiện lựa chọn «Trả lúc check-in» không. Văn phòng: luôn. Đối tác (`laDoiTacTraSau`): công tắc hiện hành Bật (`congTyThu` từ `con-duoc-dung`; null = chưa biết ⇒
 * không hiện) VÀ `hinhThucDuocNhan` còn nhận «Thanh toán ngay» (từ ADR-0285: mọi trạng thái hạn mức). ADR-0257 Đ5.3: bên đặt
 * chờ hậu kiểm (`choHauKiem` của `con-duoc-dung`) ⇒ không hiện, cả văn phòng lẫn đối tác — cùng dữ kiện máy chủ dùng.
 */
export function traLucCheckinDuocChon(i: { laDoiTac: boolean; congTyThu: boolean | null; chonDuoc: readonly HinhThucThanhToan[]; choHauKiem: boolean }): boolean {
  if (i.choHauKiem === true) return false; // màn gợi ý: `=== true` (bản giao diện lệch bản máy chủ không ẩn lựa chọn của mọi người); máy chủ chặn thật ở `checkinTheoBenDat`
  if (!i.laDoiTac) return true;
  return i.congTyThu === true && i.chonDuoc.includes("PREPAID");
}

export type KetQuaCheckinChiTienMat = { ok: true } | { ok: false; ma: "tra_luc_checkin_chi_tien_mat"; cau: string };

/**
 * Cổng người thu (billing `kiemNguoiThuKenh`): đơn «Trả lúc check-in», khoản khách trả MỚI có người thu phía Tour Đảo (Công ty, nhân viên / HDV) chỉ được là tiền mặt. Miễn GIỐNG luật
 * ADR-0225 (`thuHoChiTienMat`) và trigger 0187 mục 10: bên đặt (BOOKER), quầy nhà cung cấp (SUPPLIER), người thu là chính hồ sơ của tài khoản Đối tác đã lập đơn.
 */
export function checkinChiTienMat(i: { traLucCheckin: boolean; collectorRole: "COMPANY" | "STAFF" | "BOOKER" | "SUPPLIER"; method: string; nguoiThuLaDoiTacLapDon: boolean }): KetQuaCheckinChiTienMat {
  if (!i.traLucCheckin) return { ok: true };
  if (i.collectorRole !== "COMPANY" && i.collectorRole !== "STAFF") return { ok: true };
  if (i.collectorRole === "STAFF" && i.nguoiThuLaDoiTacLapDon) return { ok: true };
  if (i.method === "CASH") return { ok: true };
  return { ok: false, ma: "tra_luc_checkin_chi_tien_mat", cau: CAU_CHECKIN_CHI_TIEN_MAT };
}

/**
 * Dòng nhắc ở «Việc của tôi» của hướng dẫn viên: số lấy từ sổ tiền (`conLai`); chưa tải được ⇒ không số. CHỈ cho đơn luật sổ cũ: đơn theo luật sổ mới có dòng số cần thu riêng
 * (`dongCanThu`, can-thu-khach.ts — ADR-0284 Đ6 mục 2), hình thức chỉ nhắc cạnh số còn phải thu (`nhacHinhThucCheckin`).
 */
export const cauNhacCheckin = (conLai: number | null, dongTien: (n: number) => string): string =>
  conLai === null ? `${NHAN_TRA_LUC_CHECKIN} — cần thu tiền mặt` : conLai > 0 ? `${NHAN_TRA_LUC_CHECKIN} — cần thu ${dongTien(conLai)}` : `${NHAN_TRA_LUC_CHECKIN} — khách đã trả đủ`;
/** Đơn theo luật sổ mới, người chỉ thấy số cần thu: hiện chữ «Trả lúc check-in» chỉ khi còn phải thu — đứng một mình lúc đã thu xong thì đọc như còn phải thu. */
export const nhacHinhThucCheckin = (canThu: number | null): boolean => canThu === null || canThu > 0;

// ---- «Trả lúc check-in» theo nhóm / dịch vụ (ADR-0237; migration 0194, bảng `ord_checkin_service_rule`). Cùng luật trigger `orders_checkin_service_allowed`. ----
/** Một dấu đang mở: đích nhóm hoặc dịch vụ, cho (true) hay không cho (false). */
export interface DauCheckin { targetKind: "GROUP" | "SERVICE"; targetCode: string; allowed: boolean }
/** Một dòng dịch vụ của đơn: `ma` null = dòng nhập tay; `nhom` = nhóm hiện tại (null = Chưa phân loại). */
export interface DichVuXetCheckin { ma: string | null; nhom: string | null }

export const CAU_CHECKIN_DICH_VU_KHONG_CHO = "Đơn có dịch vụ chưa được bật «Trả lúc check-in». Chọn Thanh toán ngay, hoặc nhờ Quản trị bật dịch vụ đó rồi lưu lại.";

/**
 * Một dịch vụ có được «Trả lúc check-in» không: dấu riêng thắng dấu nhóm; không dấu nào ⇒ không (ADR-0237 Đ1 mục 2, chủ chọn «a»).
 * Dòng nhập tay (không mã danh mục, không có chỗ đặt dấu) ⇒ KHÔNG chặn (chủ 30/11: «đơn có dòng nhập tay vẫn được trả lúc checkin»).
 */
export function dichVuDuocCheckin(d: DichVuXetCheckin, dau: readonly DauCheckin[]): boolean {
  if (d.ma === null) return true;
  const rieng = dau.find((x) => x.targetKind === "SERVICE" && x.targetCode === d.ma);
  if (rieng) return rieng.allowed;
  const nhom = d.nhom === null ? undefined : dau.find((x) => x.targetKind === "GROUP" && x.targetCode === d.nhom);
  return nhom?.allowed === true;
}

/** Đơn được chọn «Trả lúc check-in» khi có ít nhất một dòng và MỌI dòng danh mục được cho; dòng nhập tay không chặn (ADR-0237 Đ1 mục 3). */
export function checkinTheoDichVuDuoc(dong: readonly DichVuXetCheckin[], dau: readonly DauCheckin[]): boolean {
  return dong.length > 0 && dong.every((d) => dichVuDuocCheckin(d, dau));
}
