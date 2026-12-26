// ADR-0182 phần A (accepted 2026-11-12) — luật thuần dùng chung máy chủ ↔ giao diện cho hai phiếu của đơn đại lý. Số tiền KHÔNG tính ở đây (phần nghiệp vụ «Công nợ đại lý» ở billing).
import { can, holdsPartner, type PermissionHolder } from "./permissions.ts";
import { apCongTacAnKhach } from "./an-thong-tin-khach.ts";
import { CHU_SO_MOI } from "./so-luong-a-chu.ts";

/**
 * Quyết định A (đề xuất 2026-12-24 «Cửa mở vé và hạn mức trả sau chỉ xét số nợ với Tour Đảo», chủ duyệt 25/12/2026) — ba số của «Phiếu công nợ với Tour Đảo» mà billing đưa cho kho vé
 * trong `tienDonVe`, CHỈ có ở đơn thuộc Đ1 (đã xác nhận, chưa huỷ, có Phiếu, bên đặt mang loại đối tác được hưởng khác «Khách lẻ»). Số do hàm «Công nợ đại lý» tính; MỘT kiểu cho
 * billing (nơi tính), gốc lắp ráp (`src/shared/router.ts`) và kho vé (nơi so, `thuDu`).
 * `tienMatCho` (ADR-0287 mục 3): tiền mặt nhân viên Tour Đảo đã thu, chờ Kế toán xác nhận — CHỈ cửa mở vé cộng; `conLai` không bớt số này. Vắng = 0 (mọi đơn luật cũ).
 */
export interface CongNoDoiTac { tong: number; daThu: number; conLai: number; tienMatCho?: number; /** Chỉ có ở đơn theo luật sổ mới: để màn quét chọn câu (ADR-0282 Đ9). */ luatSoMoi?: true }

/**
 * «Tài khoản Đối tác» theo ADR-0196 mục 1 (1): giữ quyền Đối tác và KHÔNG giữ quyền Kế toán — hỏi bằng ô `ledger.write` như `laKeToan` của billing (Nền tảng không cho tồn tại tài khoản lai Kế toán + Đối tác, luật vẫn viết đủ).
 * Dùng cho: chữ nút «Tạo biên nhận cho khách» (Đ2 mục 1), bỏ QR giá bán lẻ (Đ2 mục 3 — máy chủ chặn, giao diện ẩn).
 */
export const laTaiKhoanDoiTac = (who: Pick<PermissionHolder, "id" | "permissions">): boolean => holdsPartner(who) && !can(who, "ledger.write"); // «Kế toán» = ô ledger.write, như `laKeToan` của billing

/**
 * Ai có mục «Công nợ với Tour Đảo» ở trang Tôi: «đối tác thuần» (`apCongTacAnKhach` — không giữ quyền nội bộ nào) giữ ô `credit.own.view`. MỘT vị từ cho route, cho việc vẽ mục, và cho việc
 * «Trả sau của tôi» thôi liệt kê đơn: người không có mục này (nhân viên kiêm Đối tác) vẫn thấy danh sách ở «Trả sau của tôi», không mất thông tin.
 */
export const coMucCongNo = (who: Pick<PermissionHolder, "id" | "permissions">): boolean => apCongTacAnKhach(who) && can(who, "credit.own.view", { ownerId: who.id });

/** Câu khi đơn chưa xác nhận (Đ2 mục 2; chữ khuyến nghị ở bảng «Chữ chờ chủ chọn», chủ duyệt theo khuyến nghị 12/11). */
export const CAU_PHIEU_CHUA_XAC_NHAN = "Phiếu công nợ có sau khi đơn được xác nhận.";
/** Tên phiếu (Đ2 mục 2; khuyến nghị, chủ duyệt 12/11). */
export const TEN_PHIEU_CONG_NO = "Phiếu công nợ với Tour Đảo";
/** Ghi chú của dòng dịch vụ / đơn thiếu mức hoa hồng (Đ1 mục 3: dòng đó tính theo giá bán lẻ) — MỘT nguồn cho Phiếu công nợ (trang đơn) và thẻ «Đối tác nợ» của Sổ công nợ. */
export const CHU_THIEU_MUC = "chưa có mức hoa hồng, tính theo giá bán lẻ";
/** Cùng ghi chú khi CHÍNH đối tác đọc Phiếu: màn của đối tác không nói hoa hồng (ADR-0295 E1). */
export const chuThieuMuc = (laDoiTac: boolean): string => (laDoiTac ? "chưa có giá đại lý, tính theo giá bán lẻ" : CHU_THIEU_MUC);
/** ADR-0295 C4: câu «Đang giữ đơn… Ai xử lý» chỉ hiện với tài khoản Đối tác khi chính họ phải làm: lý do ghi «Đối tác», hoặc ghi «Người lập đơn» mà họ là người lập. */
export const doiTacPhaiXuLy = (aiXuLy: string, laNguoiLap: boolean): boolean => /[Đđ]ối tác/u.test(aiXuLy) || (laNguoiLap && /[Nn]gười lập đơn/u.test(aiXuLy));
/** Tiền tố nội dung chuyển khoản trên QR của phiếu (khuyến nghị «DL», chủ duyệt 12/11) — để Kế toán nhìn sao kê biết tiền đại lý nộp. QR của khách giữ nguyên. */
export const TIEN_TO_NOI_DUNG_DAI_LY = "DL";

/**
 * Ai xem được phiếu công nợ với Tour Đảo (kể cả QR của phiếu) — ADR-0182 Đ2 mục 2, dòng «Xem phiếu» ở Đ3: Kế toán, Quản trị, Toàn quyền (dùng ô sẵn có `credit.limit.view`, đúng
 * nhóm này) và đại lý CHỦ ĐƠN (ô `credit.own.view`, hồ sơ của PHIÊN phải là bên đặt của đơn). Bán hàng, Hướng dẫn viên, Thực tập: không. Không thêm ô mới, không nới ô nào.
 * Tài khoản giữ quyền Đối tác chỉ đi nhánh đại lý (khuôn route hạn mức: `credit.limit.view || holdsPartner` ⇒ chặn).
 */
export function xemDuocPhieuCongNo(who: Pick<PermissionHolder, "id" | "permissions"> & { partyId: string | null }, bookerPartyId: string | null, laNguoiToChuc = false): boolean {
  // ADR-0213 Đ5, ADR-0271 Đ2: `laNguoiToChuc` = `xemPhieuToChuc` (người quản lý có hiệu lực của bên đặt, hoặc thành viên đang gắn trên đơn chính mình lập). Chỉ XEM — nút nộp (`coPhieuNopTien`) không đổi (R13).
  if (holdsPartner(who)) return laTaiKhoanDoiTac(who) && can(who, "credit.own.view", { ownerId: who.id }) && bookerPartyId !== null && (who.partyId === bookerPartyId || laNguoiToChuc);
  return can(who, "credit.limit.view");
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// ADR-0182 phần B (accepted 2026-11-13) — khoản nộp của đại lý. Chữ theo cột «Khuyến nghị» của bảng «Chữ chờ chủ chọn» (chủ duyệt theo khuyến nghị).
// ---------------------------------------------------------------------------------------------------------------------------------------------------

/**
 * Đơn CÓ PHIẾU theo phạm vi phần B (Đ2 mục 11 «Phạm vi», mục 12) — MỘT vị từ cho route ghi khoản nộp, cổng mở vé (B2) và bài tài khoản lai: đơn đại lý, `nguoi` là tài khoản Đối tác
 * (ADR-0196 mục 1 — giữ quyền Đối tác, không giữ quyền Kế toán) và hồ sơ của `nguoi` CHÍNH LÀ bên đặt. Route ghi truyền người PHIÊN (kèm ô `dai-ly.nop.ghi` own = người lập);
 * cổng vé truyền NGƯỜI LẬP đơn. Sai một điều ⇒ không phiếu, không nút «Đã chuyển tiền», cổng vé giữ như cũ.
 */
export function coPhieuNopTien(v: { nguoi: Pick<PermissionHolder, "id" | "permissions">; partyId: string | null; bookerPartyId: string | null; laDonDaiLy: boolean }): boolean {
  return v.laDonDaiLy && laTaiKhoanDoiTac(v.nguoi) && v.partyId !== null && v.partyId === v.bookerPartyId;
}

/**
 * Trần chống khai trùng (Đ2 mục 4) = số trên QR của phiếu khi có khoản chờ (Đ2 mục 7) — MỘT con số: Công nợ còn lại − khoản nộp đang chờ − khoản «Công ty thu» đang chờ đối chiếu
 * − phần tiền người PHÍA ĐỐI TÁC của đơn (không phải bên đặt) đang cầm chưa nộp. Không âm (≤ 0 ⇒ không ghi được khoản nộp, không hiện QR).
 * `phiaDoiTacGiu` (bản vá L1, 25/12/2026): người của tổ chức bên đặt cầm tiền khách («Tôi thu», cọc họ khai, «Công ty thu» tiền mặt họ khai) thì số đó chưa nằm trong Đã thu, nhưng nó phải về Công ty bằng đường
 * «người cầm nộp tiền đang giữ» (dòng giữ hộ nằm trên hồ sơ CÁ NHÂN người đó). Để tổ chức nộp trùng phần ấy bằng khoản nộp thì khi người cầm nộp nốt, Tour Đảo thu hai lần.
 * `nhanVienCho` (ADR-0287 mục 4): tiền mặt nhân viên Tour Đảo đã thu, chờ Kế toán xác nhận — trừ để đối tác không nộp trùng khoản khách đã trả.
 * Bắt buộc, không mặc định: nơi gọi phải tự trả lời (đơn không có ai như vậy = 0).
 */
export const tranNop = (v: { conLai: number; nopCho: number; congTyCho: number; phiaDoiTacGiu: number; nhanVienCho: number }): number => Math.max(0, v.conLai - v.nopCho - v.congTyCho - v.phiaDoiTacGiu - v.nhanVienCho);

/**
 * Phiếu công nợ khi có tiền mặt nhân viên đang chờ Kế toán (ADR-0287 mục 2, 4): «Công nợ còn lại» chưa giảm, nên số cần chuyển (= trần nộp, = số trên QR) nhỏ hơn. `null` = không có khoản
 * chờ đó, phiếu như trước. `so` = 0: các khoản chờ đã đủ số còn nợ, không cần chuyển thêm.
 */
export const soCanChuyen = (nop: { tran: number; nhanVienCho?: number } | null | undefined): { so: number } | null => ((nop?.nhanVienCho ?? 0) > 0 ? { so: nop!.tran } : null);

/**
 * ADR-0286 (chủ 25/12/2026, chọn «Không ghi gì»): số «Khách đã trả đối tác» ghi KÈM một khoản nộp — MỘT hàm cho máy chủ và form. Nộp một phần ⇒ 0 (Tour Đảo chưa biết khách đã trả
 * bao nhiêu); nộp đủ số còn phải nộp ⇒ phần khách chưa trả trên sổ, như cũ. Đơn không đi luật công nợ (ADR-0280 Đ1 mục 9) luôn ghi kèm: thiếu nó Kế toán không xác nhận được.
 */
export const khaiKhachDaTra = (v: { soTien: number; tran: number; khachDaTra: number; theoCongNo: boolean }): number => (v.theoCongNo && v.soTien < v.tran ? 0 : v.khachDaTra);

/**
 * Lời chủ 25/12/2026 («cho Kế toán xác nhận cả hai khoản»): phần của một khoản ĐÃ GHI (khoản nộp, tiền mặt nhân viên thu) vượt Công nợ còn lại ở đơn theo luật sổ mới — thành tiền Tour Đảo nợ
 * lại đối tác. MỘT hàm cho số hiện trước khi bấm và số máy chủ kiểm. Trần lúc GHI và số trên QR (`tranNop`) không đổi.
 */
export const soVuotCongNo = (soTien: number, conLai: number): number => Math.max(0, soTien - Math.max(0, conLai));
/** Câu nói rõ số vượt trước khi bấm; null = không vượt. `conLai` âm = Tour Đảo đang nợ lại sẵn ⇒ nói «nợ thêm» và tổng sau khi xác nhận. */
export function cauVuotCongNo(soTien: number, conLai: number, vnd: (n: number) => string): string | null {
  const vuot = soVuotCongNo(soTien, conLai);
  if (vuot === 0) return null;
  return conLai < 0 ? CHU_SO_MOI.nopVuotThem(vnd(-conLai), vnd(vuot), vnd(soTien - conLai)) : CHU_SO_MOI.nopVuotCongNo(vnd(vuot));
}
/** Dòng của Phiếu sau bước chốt ở đơn theo luật sổ mới (ADR-0283 Đ7, tên chủ duyệt ở câu 3). */
/**
 * Dòng «Đã thu» của Phiếu ở đơn theo cách ghi sổ mới. Công ty hoàn cho khách khi khoản khách trả còn chờ Kế toán thì số này âm: hiện «Đã thu 0» và một dòng riêng, Tổng − Đã thu + dòng đó vẫn
 * bằng Công nợ còn lại.
 */
export const NHAN_HOAN_QUA_DA_THU = "Tour Đảo hoàn cho khách nhiều hơn đã thu";
export const dongDaThu = (daThu: number): { nhan: string; so: number; khoa: string }[] =>
  daThu < 0 ? [{ nhan: "Đã thu", so: 0, khoa: "da-thu" }, { nhan: NHAN_HOAN_QUA_DA_THU, so: -daThu, khoa: "hoan-qua-da-thu" }] : [{ nhan: "Đã thu", so: daThu, khoa: "da-thu" }];
export const NHAN_DA_TRA_LAI = "Tour Đảo đã trả lại đối tác";
/** Nút ghi khoản nộp trên phiếu (Đ2 mục 4). */
export const NUT_DA_CHUYEN_TIEN = "Đã chuyển tiền";
/** Tên khoản (Đ2 mục 4, 7). */
export const TEN_KHOAN_NOP = "Khoản nộp";
/** Dòng khai trong form «Đã chuyển tiền» (Đ2 mục 9); `soTien` đã định dạng. */
export const dongKhachDaTra = (soTien: string): string => `Khách đã trả bạn ${soTien}`;
/**
 * ADR-0279 Đ1 mục 9 (chủ duyệt 21/12/2026, cột «Khuyến nghị» của bảng chữ): câu giữ bước «Đối tác đã trả đủ» của ĐƠN ĐẠI LÝ khi đại lý chưa trả đủ cho Tour Đảo. Số là Công nợ
 * còn lại (hàm «Công nợ đại lý»), không phải số bán lẻ còn thiếu. `soTien` đã định dạng.
 */
export const cauDoiTacConNo = (soTien: string): string => `Đối tác còn nợ Tour Đảo ${soTien} — chờ đối tác thanh toán.`;
/** ADR-0279 Đ1 mục 4 (cột «Khuyến nghị»): câu thêm trong hộp hỏi lại của «Xác nhận đối tác đã trả đủ» khi máy sẽ tự ghi phần chênh X > 0. `soTien` đã định dạng. */
export const cauMayGhiKhachDaTra = (soTien: string): string => `Máy sẽ ghi khách đã trả đối tác ${soTien}.`;
/** ADR-0246 «Chữ trên màn»: nút ghi thay của văn phòng; nhãn nhật ký dùng lại đúng chữ này. */
export const NUT_GHI_THAY = "Ghi đối tác đã chuyển tiền";
/** ADR-0246 «Chữ trên màn»: dòng khai trong form ghi thay (khuôn `dongKhachDaTra`); `soTien` đã định dạng. */
export const dongKhachDaTraDoiTac = (soTien: string): string => `Khách đã trả đối tác ${soTien}`;
/**
 * ADR-0246 Đ1, Đ2: người này làm thay bên đặt của đơn này được không (ghi thay khoản nộp, xem phiếu và danh sách khoản nộp của đơn). Ô `dai-ly.nop.ghi-thay`
 * (Bán hàng: đơn mình lập hoặc đang là người phụ trách — `duocGiao` chỉ là người phụ trách, KHÔNG «Bán hàng phụ trách»; Kế toán, Quản trị hệ thống: mọi đơn); tài khoản giữ
 * quyền Đối tác (kể cả lai) không bao giờ; đơn do chính tài khoản Đối tác đang hoạt động là bên đặt lập (`doiTacTuGhi`) thì không ai làm thay. «Đơn có phiếu» do nơi gọi kiểm riêng.
 */
export function lamThayBenDat(v: { nguoi: Pick<PermissionHolder, "id" | "permissions">; nguoiLapId: string; duocGiao: boolean; doiTacTuGhi: boolean }): boolean {
  return !holdsPartner(v.nguoi) && !v.doiTacTuGhi && can(v.nguoi, "dai-ly.nop.ghi-thay", { ownerId: v.nguoiLapId, assigned: v.duocGiao });
}
/** Câu thay QR khi đơn có khoản chờ (Đ2 mục 7). */
export const CAU_CO_KHOAN_CHO = "Đơn đang có khoản chờ Kế toán xác nhận.";
/** Câu chặn quyết toán «nộp» trùng (Đ2 mục 13). */
export const CAU_QUYET_TOAN_TRUNG = "Đơn này đang có khoản nộp chờ xác nhận. Xác nhận hoặc từ chối khoản đó trước.";
/** Câu nhắc ở màn gửi đơn xong (Đ2 mục 11): A = đơn chờ xác nhận, B = đơn đã xác nhận ngay. Cùng chữ cái nhánh với `CAU_BAO_GUI_DON`. */
export const CAU_NHAC_NOP_TIEN: { readonly A: string; readonly B: string } = {
  A: "Đơn đang chờ xác nhận. Khi được xác nhận, bạn chuyển tiền và gửi biên lai ở mục Quét QR thanh toán.",
  B: "Đơn đã được xác nhận. Bạn có thể chuyển tiền và gửi biên lai ở mục Quét QR thanh toán.",
};
/** Nhãn trạng thái khoản nộp (Đ2 mục 7, 8). */
export const NHAN_TRANG_THAI_NOP: Readonly<Record<"PENDING" | "CONFIRMED" | "REJECTED", string>> = {
  PENDING: "Chờ Kế toán xác nhận",
  CONFIRMED: "Kế toán đã xác nhận",
  REJECTED: "Kế toán từ chối",
};
/** Câu chặn tài khoản Đối tác khai «Công ty thu» cho đơn đang có khoản nộp chờ (Đ2 mục 13, chiều ngược — một lần tiền chỉ khai ở một đường). */
export const CAU_CONG_TY_THU_TRUNG = "Đơn này đang có khoản nộp chờ Kế toán xác nhận. Một lần chuyển tiền chỉ khai ở một chỗ: chờ Kế toán xử lý khoản nộp đó rồi mới ghi «Công ty thu».";
/** Đường xem ảnh biên lai của khoản nộp (qua Worker, nhật ký trước — khuôn `duongBienLai` của ADR-0196). */
export const duongBienLaiNop = (orderId: string, nopId: string): string => `/api/orders/${encodeURIComponent(orderId)}/khoan-nop/${encodeURIComponent(nopId)}/bien-lai`;
