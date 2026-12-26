// Luật THUẦN của sổ công nợ lượt 1 (module billing — ADR-0026 điều 4, 5, 8, 12; ADR-0025 điều 3, 7). Không I/O: repository đọc dòng, route gọi luật,
// luật trả câu lệnh cần ghi (dạng dữ liệu) và lời giải thích tiếng Việt. Kế hoạch Task 5.
//
// MỘT NGUỒN (Hiến chương 5.4, NT-R9): `conLai` là hàm DUY NHẤT tính "đã thu / còn lại / dư chờ hoàn" của một đơn — màn đơn, danh sách, Trang chủ,
// "Việc của tôi", biên nhận đều lấy số qua route của billing, không bề mặt nào tự trừ. Cùng định nghĩa "còn hiệu lực" với view `v_bil_order_paid` và
// trigger `bil_posting_delivered_paid` (migration 0045) — bài đối chiếu ở rules.test.ts.
// "Phải thu hiện hành" KHÔNG tính ở đây: `orders` công bố nó (một hàm tính tiền của đơn — `effectiveMoney`), billing nhận số.

import type { KhoanPhiaTourDao } from "../../shared/can-thu-khach.ts";
import { congTyThuChuyenKhoan } from "../../shared/bien-lai.ts";
import { chiaPhanNguoiBan, nguoiBanCuaDong } from "../../shared/chia-phan-nguoi-ban.ts";
import { tinhDongDoiTac, type BanChup } from "../../shared/hoa-hong-dong.ts";
import { cauKyKhoa, kyCua } from "../../shared/ky-khoa.ts";
import { CAU_THIEU_MUC_DA_CHUP } from "../../shared/so-dai-ly-nhan.ts";
import type { NhomHuy } from "../../shared/ly-do-huy.ts";
import { cauChoDoiTacThanhToan } from "../../shared/tra-sau.ts";
import { cauDoiTacConNo } from "../../shared/cong-no-dai-ly.ts";
import { nguoiThuHopLeKenhTat } from "../../shared/kenh-thu-doi-tac.ts";
import { CHU_SO_MOI } from "../../shared/so-luong-a-chu.ts";
import { phanLoaiSoMoi } from "./so-moi-rules.ts";

export type ReceiptKind = "CUSTOMER_PAYMENT" | "CUSTOMER_REFUND";
export type CollectorRole = "COMPANY" | "STAFF" | "BOOKER" | "SUPPLIER" | "UNKNOWN";
/** Loại dòng nợ (`bil_debt_kind`). Ba loại thương mại của phiếu «Đã giao» từ sổ đại lý đợt 2 (ADR-0079 điều 2, migration 0112). */
/** ADR-0251 Q2: `PHI_DUA_DON` — khoản bên đặt nợ Công ty về phí đưa đón của đơn dấu 1; chỉ bốn lệnh của máy ghi (`billing/phi-don-so.ts`), không đường tay. */
/** ADR-0283 Đ5: `MUA_GIA_DAI_LY` (đối tác nợ Công ty tổng giá đại lý) và `THU_HO` (Công ty nợ đối tác phần tiền khách mà phía Tour Đảo đã nhận) — chỉ bước chốt của đơn theo luật sổ mới ghi. */
export type DebtKind = "HELD" | "SETTLEMENT" | "REFUND" | "HOA_HONG" | "GIAM_GIA_BEN_DAT" | "GIA_VON" | "ATTRIBUTION" | "PHI_DUA_DON" | "MUA_GIA_DAI_LY" | "THU_HO";
/**
 * Các loại dòng THƯƠNG MẠI: ba loại của phiếu «Đã giao», và hai loại của bước chốt theo luật sổ mới (ADR-0283 Đ5, Đ9 — lát L6). Ba loại đầu (sổ đại lý đợt 2, ADR-0079 điều 2). Chỉ thay đổi qua yêu cầu điều chỉnh có người thứ hai duyệt (ADR-0115): chờ «Đã giao» (Ruling R-P15) và
 * KHÔNG «Huỷ dòng sổ» riêng (`dao_dong` — BL-SDL2-DAO-DONG-TM, chủ chọn «Chặn» 19/10). MỘT nguồn cho cả `dieu-chinh.ts` lẫn `ghiDieuChinh`.
 */
export const LOAI_DONG_THUONG_MAI: ReadonlySet<string> = new Set<DebtKind>(["HOA_HONG", "GIAM_GIA_BEN_DAT", "GIA_VON", "MUA_GIA_DAI_LY", "THU_HO"]);
/**
 * ADR-0251 Q3.2: loại dòng KHÔNG phải tiền khách mà một bên đang giữ hộ — ba loại thương mại, phí đưa đón (khoản bên đặt nợ Công ty) và hai loại của
 * bước chốt theo luật sổ mới (ADR-0283 Đ5: nghĩa vụ theo giá đại lý, thu hộ). Dùng ở số còn giữ của «Công nợ đại lý» và cổng
 * mở vé (`congNoNhieuDon`, `tienDonVe`). Nơi kiểm trần KHOẢN NỘP (`kiemQuyetToan`, trigger `bil_debt_line_settlement_no_flip`) KHÔNG dùng tập này: phí là số bên đặt thật sự nợ.
 */
export const LOAI_DONG_NGOAI_GIU_HO: ReadonlySet<DebtKind> = new Set<DebtKind>(["HOA_HONG", "GIAM_GIA_BEN_DAT", "GIA_VON", "PHI_DUA_DON", "MUA_GIA_DAI_LY", "THU_HO"]);
export type MethodCode = "CASH" | "BANK_TRANSFER" | "OTHER";

export const METHOD_CODES: readonly MethodCode[] = ["CASH", "BANK_TRANSFER", "OTHER"];
/**
 * Vai người thu của lần thu có thể ĐANG ĐỐI CHIẾU (dấu DECLARED chưa CONFIRMED — ADR-0120 Điều 1; ADR-0132 điều 1: khách trả cho bên đặt / tại quầy nhà cung cấp).
 * `STAFF` (ADR-0287): tiền mặt nhân viên đã thu ở đơn theo luật sổ mới (`laTienMatNhanVienCho`); đơn luật cũ không bao giờ có dấu này trên khoản của nhân viên (trigger
 * `bil_receipt_recon_declared` cũng chặn), nên thêm vai không đổi gì ở đơn cũ.
 * HAI NƠI: vế «khoản MỚI» của view `v_bil_coc_don` và trigger `bil_payment_receipt_coc_reversal` (migration mới nhất tạo chúng — *_so_luong_a_va_phieu_thu) liệt kê ĐÚNG tập này
 * (bài «hai nơi» ở ben-kia.test.ts). Sửa một nơi thì sửa cả nơi kia bằng migration mới.
 */
export const VAI_DOI_CHIEU: readonly CollectorRole[] = ["COMPANY", "BOOKER", "SUPPLIER", "STAFF"];

export interface ReceiptRow {
  id: string;
  kind: ReceiptKind;
  amount: number;
  collectorRole: CollectorRole;
  collectorPartyId: string | null;
  reversesId: string | null;
  /** Khoản duyệt hoàn cọc mà lần trả lại khách này thuộc về (ADR-0089 đ4 — lần chi hoàn / nửa "chi" của lệnh chuyển). Không có = trả dư tự do / hoàn trước huỷ. */
  approvalId?: string | null;
  /** «Thu cho ai» (`collected_for_party_id` — ADR-0078 điều 9): công ty chủ, hoặc nhà cung cấp của đơn (sổ đại lý đợt 2). Vắng = không đọc. */
  collectedForPartyId?: string | null;
}

export interface LineRow {
  id: string;
  debtorPartyId: string;
  creditorPartyId: string;
  amount: number;
  kind: DebtKind;
  orderId: string | null;
  receiptId: string | null;
  reversesLineId: string | null;
  /** Dấu «nộp theo công nợ đại lý» của dòng nộp (ADR-0280 Đ3 mục 3, cột `agent_debt_basis`). Vắng = không mang dấu. */
  agentDebtBasis?: boolean;
}

/** Dòng nợ CẦN GHI (chưa có id) — repository thêm id, phiếu, mốc. `orderServiceId`: dòng dịch vụ của dòng HOA_HONG / GIA_VON (trigger 0112 (i) bắt buộc); vắng = null. */
export interface LineDraft {
  debtorPartyId: string;
  creditorPartyId: string;
  amount: number;
  kind: DebtKind;
  reversesLineId: string | null;
  orderServiceId?: string | null;
}

/** Khoản thu CÒN HIỆU LỰC: không phải dòng đảo và chưa bị đảo (bỏ cặp gốc/đảo). */
export function hieuLuc<T extends Pick<ReceiptRow, "id" | "reversesId">>(receipts: readonly T[]): T[] {
  const biDao = new Set(receipts.flatMap((r) => (r.reversesId ? [r.reversesId] : [])));
  return receipts.filter((r) => r.reversesId === null && !biDao.has(r.id));
}

/**
 * Đã trả ròng theo «thu cho ai» (`collected_for_party_id` — ADR-0078 điều 9): id hồ sơ → Σ khoản thu của khách − trả lại khách, chỉ khoản còn hiệu lực (cùng `hieuLuc`
 * với `conLai` — một định nghĩa «đã trả»). Chỉ dùng chia «đã trả / còn lại» trên biên nhận (sổ đại lý đợt 2 Task 8); sổ nợ dùng NGƯỜI THU. Dòng không ghi «thu cho» bị bỏ.
 */
export function daTraTheoThuCho(receipts: readonly ReceiptRow[]): Map<string, number> {
  const out = new Map<string, number>();
  for (const r of hieuLuc(receipts)) {
    if (!r.collectedForPartyId) continue;
    out.set(r.collectedForPartyId, (out.get(r.collectedForPartyId) ?? 0) + (r.kind === "CUSTOMER_REFUND" ? -r.amount : r.amount));
  }
  return out;
}

/** Khoản thu còn hiệu lực do Công ty hoặc nhân viên nhận, và khoản họ trả lại khách. Quầy trả lại khách thì bỏ: sổ ghi mọi người trả không phải Công ty là vai «nhân viên», nên nhận ra quầy
 * bằng khoản khách trả tại quầy của chính đơn (kể cả khoản đã huỷ). Công ty trả lại tiền THUỘC phần quầy («thu cho» của khoản hoàn là quầy đó) cũng bỏ: hướng dẫn viên không thu bù (lời chủ
 * 25/12/2026). Khoản hoàn ghi trước lát L6 luôn mang «thu cho» Công ty nên không đổi. */
function phiaTourDao<T extends ReceiptRow>(receipts: readonly T[]): T[] {
  const quay = new Set(receipts.flatMap((r) => (r.kind === "CUSTOMER_PAYMENT" && r.collectorRole === "SUPPLIER" && r.collectorPartyId ? [r.collectorPartyId] : [])));
  return hieuLuc(receipts).filter((r) => (r.collectorRole === "COMPANY" || r.collectorRole === "STAFF") && !(r.kind === "CUSTOMER_REFUND" && [r.collectorPartyId, r.collectedForPartyId ?? null].some((p) => p !== null && quay.has(p))));
}
/** Khách đã trả cho CHÍNH Tour Đảo, ròng, mọi hình thức, gồm khoản đang chờ; tiền tại quầy không tính (ADR-0284 Đ8 mục 3: câu không hoàn lại chỉ nói về khoản này). */
export const daTraTourDao = (receipts: readonly ReceiptRow[]): number => phiaTourDao(receipts).reduce((s, r) => s + (r.kind === "CUSTOMER_REFUND" ? -r.amount : r.amount), 0);

/** Một số tiền và phần của nó còn chờ Kế toán xác nhận. */
export interface SoCho { tong: number; cho: number }
/**
 * ADR-0284 Đ5 mục 1 (số «M»), Đ6 mục 1: TIỀN MẶT phía Tour Đảo đã thu của khách, theo «thu cho ai» — người thu là Công ty hoặc nhân viên; gồm khoản đang chờ Kế toán (đã có người cầm thì
 * không thu khách lần nữa); không gồm tiền tại quầy. Kèm phần khách trả không phải tiền mặt và phần đã trả lại khách để tính số ròng ở MỘT hàm (`tienMatDaThuHo`, src/shared/can-thu-khach.ts).
 * Quầy trả lại khách thì không trừ (`phiaTourDao`).
 * Nơi ghép (`receipt`) bỏ phần thu cho nhà cung cấp còn bán trên đơn, đúng luật chia phần của biên nhận. Chỉ dùng để tính số cần thu, không phải «Đã thu» của sổ.
 */
export function tienMatTheoThuCho(receipts: readonly (ReceiptRow & { method: string })[], choXacNhan: ReadonlySet<string>): Map<string, KhoanPhiaTourDao> {
  const gom = new Map<string, KhoanPhiaTourDao>();
  for (const r of phiaTourDao(receipts)) {
    const k = r.collectedForPartyId ?? "";
    const c = gom.get(k) ?? { mat: 0, cho: 0, khac: 0, hoan: 0 };
    if (r.kind === "CUSTOMER_REFUND") c.hoan += r.amount;
    else if (r.method !== "CASH") c.khac += r.amount;
    else { c.mat += r.amount; if (choXacNhan.has(r.id)) c.cho += r.amount; }
    gom.set(k, c);
  }
  return gom;
}

export interface SoTienDon {
  /** Đã thu ròng = thu của khách − trả lại khách (khoản thu còn hiệu lực). */
  daThu: number;
  /** Còn phải thu (≥ 0). */
  conLai: number;
  /** Khách đã trả dư, chờ Kế toán hoàn (≥ 0) — M2 (chủ 29/9 "Không chặn, chờ hoàn"). ≤ đã thu, vì phải thu do `orders` công bố không bao giờ âm (ADR-0109). */
  du: number;
  /** Số khoản thu còn hiệu lực có người thu "chưa rõ" (cọc cũ). */
  chuaRo: number;
}

/**
 * HÀM DUY NHẤT tính đã thu / còn lại / dư của một đơn (NT-R9). `phaiThu` = tổng khách phải trả hiện hành do `orders` công bố.
 * `trangThai` BẮT BUỘC (ADR-0089 đ1, đ14 — hàng rào H-C8): đơn ĐÃ HUỶ thì "còn lại" = 0 (khách không còn nợ) và "dư chờ hoàn" = 0 (cọc mặc định giữ —
 * hoàn chỉ qua khoản duyệt, xem `soTienCoc`). Tham số bắt buộc để mọi nơi gọi phải tự trả lời "đơn này huỷ chưa" — không có mặc định đoán.
 */
export function conLai(receipts: readonly ReceiptRow[], phaiThu: number, trangThai: "draft" | "confirmed" | "cancelled"): SoTienDon {
  const con = hieuLuc(receipts);
  const daThu = con.reduce((s, r) => s + (r.kind === "CUSTOMER_REFUND" ? -r.amount : r.amount), 0);
  const huy = trangThai === "cancelled";
  return {
    daThu,
    conLai: huy ? 0 : Math.max(0, phaiThu - daThu),
    du: huy ? 0 : Math.max(0, daThu - phaiThu),
    chuaRo: con.filter((r) => r.collectorRole === "UNKNOWN").length,
  };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Đơn huỷ và cọc (ADR-0089 đ2, đ4, đ5, đ15, đ16, X-2…X-4) — MỘT NƠI định nghĩa đã trả / đang đối chiếu / còn giữ / đã duyệt / đã chi / đã chuyển / chờ chi.
// Câu SQL của trigger và view `v_bil_coc_don` (migration Đợt 1 Phần B) theo ĐÚNG định nghĩa này — bài đối chiếu hai nơi ở rules.test.ts.
// ---------------------------------------------------------------------------------------------------------------------------------------------------

/** Số người `ben` đang nợ `chu` trên tập dòng (của MỘT đơn): dương = `ben` còn nợ; âm = `chu` còn nợ `ben`. */
export function soDuCap(lines: readonly Pick<LineRow, "debtorPartyId" | "creditorPartyId" | "amount">[], ben: string, chu: string): number {
  let so = 0;
  for (const l of lines) {
    if (l.debtorPartyId === ben && l.creditorPartyId === chu) so += l.amount;
    else if (l.debtorPartyId === chu && l.creditorPartyId === ben) so -= l.amount;
  }
  return so;
}

/**
 * ADR-0159 Đ2 mục 2: phần tiền khai đặt cọc CHƯA về công ty, tính theo từng người thu. Sổ phân bổ tiền nộp theo đơn, không theo khoản thu, nên khi một người vừa có khoản khai vừa có khoản khác
 * trên cùng đơn, số họ còn nợ được tính vào khoản khai TRƯỚC (cách chặt hơn). Dùng số dư MỌI loại dòng của đơn: hoa hồng cấn trừ lúc «Đã giao» làm giảm số phải nộp, nếu chỉ tính dòng giữ hộ thì vé
 * khoá vĩnh viễn dù đối tác đã hết nợ. Người thu là Công ty: số dư với chính mình luôn 0, tiền đã về công ty.
 */
export function soKhaiChuaNop(
  khoan: readonly { collectorPartyId: string | null; soTien: number }[],
  lines: readonly Pick<LineRow, "kind" | "debtorPartyId" | "creditorPartyId" | "amount">[],
  congTyId: string,
): number {
  // ADR-0251 Q3.2: nợ phí đưa đón không phải tiền khách mà người đó đang cầm — bỏ RIÊNG loại này, hoa hồng vẫn cấn trừ như trên.
  const dong = lines.filter((l) => l.kind !== "PHI_DUA_DON");
  const theoNguoi = new Map<string, number>();
  let so = 0;
  for (const k of khoan) {
    if (k.collectorPartyId === null) so += k.soTien; // sổ không nói ai cầm: coi như chưa nộp
    else theoNguoi.set(k.collectorPartyId, (theoNguoi.get(k.collectorPartyId) ?? 0) + k.soTien);
  }
  for (const [nguoi, khai] of theoNguoi) so += Math.min(khai, Math.max(0, soDuCap(dong, nguoi, congTyId)));
  return so;
}

/**
 * ADR-0170 Đ2: tiền của một đơn do tài khoản giữ quyền Đối tác lập mà CHƯA về công ty — HÀM DUY NHẤT để mở vé (ADR-0168 Đ2 mục 2 dùng chung, không viết hai bản). Tiêu chí là tình trạng của
 * tiền, không phải ai ghi khoản (Kế toán sửa khoản thì người ghi đổi mà dòng giữ hộ vẫn nằm trên người lập). Hai phần, không cộng trùng:
 *  - `choXacNhan`: khoản còn hiệu lực nằm trong `khoanChoXacNhan` (Công ty thu tiền mặt còn dòng giữ hộ, Công ty thu chuyển khoản DECLARED, lời khai bên đặt / quầy nhà cung cấp);
 *  - `nguoiLapGiu`: khoản không nằm ở trên mà người thu là chính người lập (`toi`, `ben_dat` tự ghi), tính như `soKhaiChuaNop`; số nợ của người lập đã bị khoản chờ chiếm thì không tính lần nữa.
 * Tổng hai phần không vượt tổng khoản thu còn hiệu lực. Tiền nhân viên TOUR ĐẢO cầm hộ (vai STAFF, người cầm khác người lập) tính là đã về, có chủ ý (ADR-0170 Đ2 mục 2).
 * Bản vá L1 (24/12/2026): «nhân viên Tour Đảo» KHÔNG gồm người phía đối tác. Sau ADR-0213, người của một tổ chức đối tác ghi «Tôi thu» thì khoản mang vai STAFF (hồ sơ cá nhân
 * khác hồ sơ tổ chức đứng tên đơn); miễn cho họ là để đại lý tự xoá nợ của mình — trái ADR-0182 Đ1 mục 6 («Không tính: khoản đại lý tự khai») và câu «đối tác không tự tạo được
 * ca này» của ADR-0170 Đ2 mục 2. Nên nơi gọi BẮT BUỘC đưa `phiaDoiTac`; tiền người phía đối tác cầm tính như tiền người lập cầm: chỉ về Công ty khi họ đã nộp (số dư thật trên sổ).
 */
/**
 * Bản vá L1: «hồ sơ `partyId` có thuộc PHÍA ĐỐI TÁC đối với khoản thu `receiptId` không» — xét theo TỪNG khoản thu vì vế liên kết tổ chức tính theo ngày ghi khoản đó.
 * MỘT nguồn dựng vị từ: `phiaDoiTacNhieuDon` (cong-no-dai-ly.ts). Bài luật thuần tự dựng vị từ của mình.
 */
export type PhiaDoiTac = (partyId: string, receiptId: string) => boolean;
/** Đơn không có ai phía đối tác ngoài «người lập» của hàm (bài kiểm, và số «trước bản vá» của lệnh đọc `scripts/bang-don-dinh-l1.mjs`). */
export const KHONG_AI_PHIA_DOI_TAC: PhiaDoiTac = () => false;
/** Một liên kết «Người quản lý của» / «Thành viên của» từ hồ sơ cá nhân tới tổ chức; ngày dân sự giờ Việt Nam; `denNgay` null = đang mở. */
export interface LienKetToChuc { personPartyId: string; tuNgay: string; denNgay: string | null }
/**
 * Vế (b) của «phía đối tác»: hồ sơ `partyId` có liên kết tới tổ chức bên đặt CÒN HIỆU LỰC vào ngày `ngay` (ngày ghi khoản thu, giờ Việt Nam). Hai đầu đều tính — cùng quy ước
 * với trigger chống chồng lấn `pty_relationship_no_overlap_*` (migration 0011): người rời tổ chức ngay trong ngày thu vẫn là người của tổ chức ở khoản đó. Liên kết đóng TRƯỚC
 * ngày ghi, hoặc bắt đầu SAU ngày ghi, không tính: không bắt người vô can, không đổi ngược số đã có.
 */
export function coLienKetHieuLuc(lienKet: readonly LienKetToChuc[], partyId: string, ngay: string): boolean {
  return lienKet.some((k) => k.personPartyId === partyId && k.tuNgay <= ngay && (k.denNgay === null || ngay <= k.denNgay));
}
/** Một khoản thu, đủ cột để lần chuỗi về khoản gốc (bản vá L1). `createdAt` = mốc máy chủ ghi (ISO UTC). */
export interface KhoanChuoi {
  id: string; orderId: string; kind: ReceiptKind; collectorPartyId: string | null; reversesId: string | null;
  /** Dấu nối của lô «Sửa khoản thu đã ghi» / phân định (migration 0083): khoản MỚI (`reversesId` null) và dòng ĐẢO khoản cũ của cùng một lô mang cùng mã. */
  replacementId: string | null;
  /** Khoản ở đơn nhận của lệnh «chuyển tiền sang đơn mới» trỏ «nửa chi» ở đơn huỷ. */
  transferOfId: string | null;
  createdAt: string;
  /**
   * NGƯỜI CẦM món tiền của khoản: bên nợ của dòng giữ hộ gốc gắn với khoản (`nguoiCamCuaKhoan`, repository.ts). Vắng / null ⇒ lấy người thu ghi trên khoản. Cần cho khoản của
   * ĐƠN NGUỒN của lệnh chuyển: «Công ty thu» tiền mặt ghi người thu là Công ty trong khi tiền nằm ở tay người khai (lượt soát 3).
   */
  nguoiCamPartyId?: string | null;
}
/**
 * Bản vá L1 (lượt soát 2, 25/12/2026) — MỐC GHI GỐC của từng khoản thu: cùng một món tiền có thể được ghi lại thành khoản MỚI với mốc ghi mới — Kế toán «Sửa khoản thu đã ghi»
 * (khoản mới thay các khoản cũ bị đảo trong cùng lô, nối bằng `replacementId`), lệnh «chuyển tiền sang đơn mới» (khoản ở đơn nhận trỏ «nửa chi» ở đơn huỷ; tiền đó là tiền người
 * cầm đang giữ ở đơn huỷ: mọi khoản khách trả của đơn huỷ do chính người đó CẦM — xét theo người cầm `nguoiCamPartyId`, không theo người thu ghi trên khoản). Lần ngược qua cả hai loại mắt xích, nhiều mắt liên tiếp, và lấy mốc SỚM NHẤT trong các khoản gốc
 * tìm được; khoản không có mắt xích nào (hoặc không lần được) giữ mốc của chính nó. Vế liên kết tổ chức của «phía đối tác» xét theo mốc này: sửa hay chuyển về sau không làm tiền
 * «tự về» (người thu đã rời tổ chức) và không làm số đã có đổi ngược (người thu được gắn vào tổ chức sau khi thu). `rows` phải gồm cả khoản của đơn nguồn khi có lệnh chuyển.
 */
export function mocGhiGoc(rows: readonly KhoanChuoi[]): Map<string, string> {
  const theoId = new Map(rows.map((r) => [r.id, r]));
  const nho = new Map<string, string>();
  const nguoiCam = (x: KhoanChuoi): string | null => x.nguoiCamPartyId ?? x.collectorPartyId;
  const khoanTruoc = (r: KhoanChuoi): string[] => {
    const out: string[] = [];
    if (r.replacementId !== null && r.reversesId === null) {
      for (const v of rows) if (v.replacementId === r.replacementId && v.reversesId !== null && v.reversesId !== r.id) out.push(v.reversesId);
    }
    const chi = r.transferOfId !== null ? theoId.get(r.transferOfId) : undefined;
    if (chi) {
      const giu = nguoiCam(chi);
      for (const x of rows) if (x.orderId === chi.orderId && x.kind === "CUSTOMER_PAYMENT" && x.reversesId === null && giu !== null && nguoiCam(x) === giu && x.id !== r.id) out.push(x.id);
    }
    return out;
  };
  const tinh = (id: string, dangXet: ReadonlySet<string>): string | null => {
    const co = nho.get(id);
    if (co !== undefined) return co;
    const r = theoId.get(id);
    if (!r) return null;
    if (dangXet.has(id)) return r.createdAt; // vòng (không có trong dữ liệu thật): dừng ở mốc của chính khoản
    const tiep = new Set([...dangXet, id]);
    let moc = r.createdAt;
    for (const t of khoanTruoc(r)) {
      const m = tinh(t, tiep);
      if (m !== null && m < moc) moc = m;
    }
    if (dangXet.size === 0) nho.set(id, moc); // chỉ nhớ kết quả tính từ gốc lời gọi (kết quả giữa chừng của một vòng không dùng lại)
    return moc;
  };
  for (const r of rows) tinh(r.id, new Set());
  return nho;
}

/** Đầu vào chung của `soChuaVeCongTy` và `phiaDoiTacDangGiu` (cùng MỘT danh sách khoản, không viết hai bản). */
export interface VaoChuaVeCongTy {
  receipts: readonly ReceiptRow[];
  lines: readonly LineRow[];
  doiChieu: readonly DoiChieuRow[];
  nguoiLapPartyId: string;
  /**
   * Hồ sơ PHÍA ĐỐI TÁC của đơn ngoài `nguoiLapPartyId` (MỘT nguồn: `phiaDoiTacNhieuDon`, cong-no-dai-ly.ts — người lập đơn thay mặt tổ chức; người có liên kết tới tổ chức
   * bên đặt còn hiệu lực vào ngày ghi khoản thu). Bắt buộc, không mặc định: nơi gọi mới phải tự trả lời «đơn này có ai phía đối tác cầm tiền không» (`KHONG_AI_PHIA_DOI_TAC` = không ai).
   */
  phiaDoiTac: PhiaDoiTac;
  congTyId: string;
  /** Khoản khai đặt cọc (ADR-0159) và phần chuyển từ đơn huỷ, mỗi khoản kèm id khoản thu của đơn này: gộp vào CÙNG một lượt tính, khoản trùng id chỉ tính một lần, người cầm có thể khác người lập. */
  khaiThem?: readonly { receiptId: string; collectorPartyId: string | null; soTien: number }[];
}
/**
 * Danh sách khoản CHƯA VỀ công ty ngoài diện chờ xác nhận, mỗi khoản gắn với NGƯỜI ĐANG CẦM tiền, kèm cờ `phia` = người cầm thuộc phía đối tác của đơn mà KHÔNG phải «người lập»
 * của hàm (nơi gọi «Công nợ đại lý» truyền người lập = bên đặt). Phần dùng chung của hai hàm dưới.
 */
function khoanChuaVe(i: VaoChuaVeCongTy): { choXacNhan: number; tong: number; khoan: { collectorPartyId: string | null; soTien: number; phia: boolean }[]; linesDaTru: Pick<LineRow, "kind" | "debtorPartyId" | "creditorPartyId" | "amount">[] } {
  const cho = khoanChoXacNhan(i.receipts, i.lines, i.doiChieu);
  const thu = hieuLuc(i.receipts).filter((r) => r.kind === "CUSTOMER_PAYMENT");
  const choXacNhan = thu.filter((r) => cho.has(r.id)).reduce((s, r) => s + r.amount, 0);
  const daoDong = new Set(i.lines.flatMap((l) => (l.reversesLineId ? [l.reversesLineId] : [])));
  // Nợ của từng người mà một khoản đang chờ xác nhận đã chiếm: không để nó tính thêm lần nữa ở phần «đang giữ».
  const linesDaTru: Pick<LineRow, "kind" | "debtorPartyId" | "creditorPartyId" | "amount">[] = [...i.lines];
  for (const l of i.lines) {
    if (l.kind === "HELD" && l.reversesLineId === null && !daoDong.has(l.id) && l.receiptId !== null && cho.has(l.receiptId) && l.creditorPartyId === i.congTyId) {
      linesDaTru.push({ kind: "HELD", debtorPartyId: i.congTyId, creditorPartyId: l.debtorPartyId, amount: l.amount });
    }
  }
  // Một danh sách khoản, không trùng, mỗi khoản gắn với NGƯỜI ĐANG CẦM tiền: người nợ của dòng giữ hộ gốc chưa đảo (khoản «Công ty thu» tiền mặt do ai ghi thì người đó cầm, dù người thu là Công ty),
  // không có dòng giữ hộ thì người thu. Khoản vừa rời diện chờ xác nhận (nộp MỘT PHẦN) vẫn còn nợ thật nên phải được trừ theo số dư thực ở đây, không được rơi lọt cả hai phần.
  // Miễn: nhân viên Tour Đảo cầm hộ (vai STAFF, khác người lập, KHÔNG thuộc `phiaDoiTac`) — tin nhân viên, có chủ ý (ADR-0170 Đ2 mục 2). Bên đặt / quầy nhà cung cấp khác người lập
  // KHÔNG được miễn: tiền ở tay họ chưa về công ty. Người phía đối tác mang vai STAFF (bản vá L1) cũng KHÔNG được miễn — xét theo NGƯỜI CẦM tiền, không theo ai ghi khoản.
  const khaiId = new Set((i.khaiThem ?? []).map((k) => k.receiptId));
  const nguoiCam = (r: ReceiptRow): string | null =>
    i.lines.find((l) => l.kind === "HELD" && l.reversesLineId === null && !daoDong.has(l.id) && l.receiptId === r.id && l.creditorPartyId === i.congTyId)?.debtorPartyId ?? r.collectorPartyId;
  /** Người cầm thuộc phía đối tác của đơn và KHÔNG phải «người lập» của hàm — xét cho MỌI vai của khoản (cọc do họ khai, «Công ty thu» tiền mặt họ khai, «Tôi thu»). */
  const phiaKhacNguoiLap = (cam: string | null, khoanId: string): boolean => cam !== null && cam !== i.nguoiLapPartyId && i.phiaDoiTac(cam, khoanId);
  const khoan = new Map<string, { collectorPartyId: string | null; soTien: number; phia: boolean }>();
  for (const r of thu) {
    if (cho.has(r.id)) continue;
    const cam = nguoiCam(r);
    const phia = phiaKhacNguoiLap(cam, r.id);
    if (r.collectorRole === "STAFF" && cam !== i.nguoiLapPartyId && !phia && !khaiId.has(r.id)) continue;
    khoan.set(r.id, { collectorPartyId: cam, soTien: r.amount, phia });
  }
  for (const k of i.khaiThem ?? []) if (!khoan.has(k.receiptId) && !cho.has(k.receiptId)) khoan.set(k.receiptId, { collectorPartyId: k.collectorPartyId, soTien: k.soTien, phia: phiaKhacNguoiLap(k.collectorPartyId, k.receiptId) });
  return { choXacNhan, tong: thu.reduce((s, r) => s + r.amount, 0), khoan: [...khoan.values()], linesDaTru };
}
export function soChuaVeCongTy(i: VaoChuaVeCongTy): { nguoiLapGiu: number; choXacNhan: number } {
  const k = khoanChuaVe(i);
  const nguoiLapGiu = Math.min(soKhaiChuaNop(k.khoan, k.linesDaTru, i.congTyId), Math.max(0, k.tong - k.choXacNhan));
  return { nguoiLapGiu, choXacNhan: k.choXacNhan };
}

/**
 * Bản vá L1 (lượt soát 2, 25/12/2026) — phần tiền khách mà người PHÍA ĐỐI TÁC của đơn (không phải «người lập» của hàm, tức không phải bên đặt ở nơi gọi «Công nợ đại lý») ĐANG CẦM
 * chưa nộp về Công ty, tính TRỰC TIẾP từ số họ còn giữ của đơn: mọi khoản họ cầm — «Tôi thu», khoản khai đặt cọc, «Công ty thu» tiền mặt họ khai đã rời diện chờ — theo số dư thật
 * của từng người (cùng danh sách khoản và cùng `soKhaiChuaNop` với `soChuaVeCongTy`, không công thức thứ hai). KHÔNG gồm khoản còn trong diện chờ xác nhận: phần đó trần khoản
 * nộp đã trừ riêng («Công ty thu» chờ), số dư của người khai cũng đã trừ đi phần khoản chờ chiếm — không trừ trùng. Không vượt `nguoiLapGiu` của cùng lượt tính.
 * Dùng cho trần khoản nộp của bên đặt (`tranNop`): phần này chỉ về Công ty bằng đường «người cầm nộp tiền đang giữ».
 */
export function phiaDoiTacDangGiu(i: VaoChuaVeCongTy): number {
  const k = khoanChuaVe(i);
  return Math.min(soKhaiChuaNop(k.khoan.filter((x) => x.phia), k.linesDaTru, i.congTyId), Math.max(0, k.tong - k.choXacNhan));
}

/**
 * ADR-0272 Đ2 (chủ duyệt 2026-12-17): tiền BÊN ĐẶT đang cầm ở một đơn do NHÂN VIÊN lập — không tính là «đã thu» khi mở vé. Chỉ nhìn khoản khách trả còn hiệu lực mà người thu là
 * bên đặt (vai BOOKER — «bên đặt nhận»): khoản còn chờ Kế toán xác nhận «Bên kia đã nhận» ⇒ CẢ khoản; khoản đã xác nhận ⇒ phần bên đặt CHƯA nộp về công ty (số dư thật trên dòng
 * tiền khách — cùng tập dòng với «Công nợ đại lý», `LOAI_DONG_NGOAI_GIU_HO`; tính như `soKhaiChuaNop`). KHÔNG trừ: tiền nhân viên Tour Đảo cầm («Tôi thu»), khoản «Công ty thu»
 * (kể cả chuyển khoản chờ Kế toán), khoản quầy nhà cung cấp thu — khác `soChuaVeCongTy` (hàm của đơn do Đối tác lập, trừ cả các khoản đó). `boKhoan`: id khoản đã tính ở chỗ
 * khác (khoản khai đặt cọc) — không trừ hai lần.
 */
export function tienBenDatCam(i: {
  receipts: readonly ReceiptRow[]; lines: readonly LineRow[]; doiChieu: readonly DoiChieuRow[]; congTyId: string; boKhoan?: ReadonlySet<string>;
  /** Hồ sơ của NGƯỜI LẬP đơn (nhân viên Tour Đảo). Khoản mà người cầm tiền là chính họ KHÔNG trừ, dù vai ghi trên khoản là bên đặt (tài khoản từng là Đối tác, nay là nhân viên — ADR-0170 Đ2: xét theo quyền hiện tại; ADR-0272 Đ2 mục 2: tiền nhân viên Tour Đảo cầm không trừ; chủ dự án đồng ý 17/12/2026). */
  nguoiLapPartyId?: string | null;
}): number {
  const thu = hieuLuc(i.receipts).filter((r) => r.kind === "CUSTOMER_PAYMENT" && r.collectorRole === "BOOKER" && !i.boKhoan?.has(r.id) && (!i.nguoiLapPartyId || r.collectorPartyId !== i.nguoiLapPartyId));
  if (thu.length === 0) return 0;
  const cho = khoanChoXacNhan(i.receipts, i.lines, i.doiChieu);
  const choXacNhan = thu.filter((r) => cho.has(r.id)).reduce((s, r) => s + r.amount, 0);
  const daXacNhan = thu.filter((r) => !cho.has(r.id)).map((r) => ({ collectorPartyId: r.collectorPartyId, soTien: r.amount }));
  return choXacNhan + soKhaiChuaNop(daXacNhan, i.lines.filter((l) => !LOAI_DONG_NGOAI_GIU_HO.has(l.kind)), i.congTyId);
}

/**
 * «Sửa khoản thu» có khoản cũ mang dấu khoản khai (K7c): chọn khoản MỚI nào mang dấu, cho tới khi tổng khoản được chọn phủ đủ số khai; ưu tiên khoản cùng người thu với khoản khai. Khoản mới không tách
 * theo nguồn: một khoản phủ qua ranh giới (gộp khai với thường) thì cả khoản mang dấu (Tự quyết, cách chặt hơn). Đổi người thu vẫn mang dấu, vì mất dấu thì chuyển cọc đi qua và tính hai lần.
 */
export function chonKhoanMangDau(moi: readonly { collectorPartyId: string | null; soTien: number }[], cuKhai: readonly { collectorPartyId: string | null; soTien: number }[]): Set<number> {
  const nguoi = new Set(cuKhai.map((k) => k.collectorPartyId));
  const thuTu = [...moi.keys()].sort((a, b) => Number(!nguoi.has(moi[a]!.collectorPartyId)) - Number(!nguoi.has(moi[b]!.collectorPartyId)) || a - b);
  let con = cuKhai.reduce((s, k) => s + k.soTien, 0);
  const chon = new Set<number>();
  for (const i of thuTu) {
    if (con <= 0) break;
    chon.add(i);
    con -= moi[i]!.soTien;
  }
  return chon;
}

/**
 * Loại dòng mà hàng rào giữ hộ cộng khi hỏi «dòng giữ hộ này đã được tất toán chưa» (trigger `bil_debt_line_held_once`, migration mới nhất tạo nó — 0112): giữ hộ,
 * quyết toán, hoàn khách (kể cả dòng đảo của chúng — dòng đảo mang cùng loại). Dòng thương mại của phiếu «Đã giao» (HOA_HONG / GIAM_GIA_BEN_DAT / GIA_VON) KHÔNG
 * kéo số này xuống (đặc tả sổ đại lý đợt 2 P10). HAI NƠI: trigger đó và nhánh khoản cũ của câu PENDING_COMPANY (repository.ts) — bài «hai nơi» ở ben-kia.test.ts.
 */
export const LOAI_DONG_GIU_HO: readonly DebtKind[] = ["HELD", "SETTLEMENT", "REFUND"];

/** Như `soDuCap` nhưng CHỈ cộng dòng `LOAI_DONG_GIU_HO` — câu hỏi «người khai còn giữ đủ số của dòng giữ hộ không» (khoản cũ chờ «Công ty đã nhận», P10). */
export function soDuGiuHo(lines: readonly Pick<LineRow, "kind" | "debtorPartyId" | "creditorPartyId" | "amount">[], ben: string, chu: string): number {
  return soDuCap(lines.filter((l) => LOAI_DONG_GIU_HO.includes(l.kind)), ben, chu);
}

/** Dấu đối chiếu của một khoản thu (bảng `bil_receipt_recon`, migration 0099 — ADR-0120 Điều 1): DECLARED = người không phải Kế toán khai "Công ty thu"; CONFIRMED = Kế toán đã bấm "Công ty đã nhận". */
export interface DoiChieuRow {
  receiptId: string;
  kind: "DECLARED" | "CONFIRMED";
  /** Ngày dân sự (giờ VN) khai khoản này — gốc tính "quá 3 ngày". */
  occurredDate?: string;
}

/**
 * Khoản thu CHỜ XÁC NHẬN / ĐANG ĐỐI CHIẾU (MỘT định nghĩa — dùng cho màn đơn, cho "đang đối chiếu" của đơn huỷ và cho chặn "Đã giao"; view `v_bil_coc_don` và
 * trigger đảo của 0079/0099/0112 theo đúng định nghĩa này). Hai đường:
 *  - khoản CŨ (tiền mặt «Công ty thu» do người khác khai — H3, khai trước ngày áp ADR-0120): khoản thu vai COMPANY còn dòng giữ hộ (HELD, dòng gốc) chưa bị đảo, VÀ
 *    người khai còn nợ công ty trên đơn ≥ số của dòng giữ hộ (ADR-0092 Đ2b — khoản đã được tất toán bằng "Nộp" không còn chờ; một dòng giữ hộ chỉ tất toán MỘT lần).
 *    Số đó CHỈ cộng `LOAI_DONG_GIU_HO` (`soDuGiuHo` — P10: dòng hoa hồng / giảm giá / giá vốn không làm khoản hết chờ);
 *  - khoản MỚI (ADR-0120 Điều 1; ADR-0132 điều 1): có dấu DECLARED mà chưa có dấu CONFIRMED — không có dòng nợ nào (`khoanMoiDoiChieu`, vai `VAI_DOI_CHIEU`).
 * `lines` = dòng của MỘT đơn. Trả tập id khoản thu. `doiChieu` mặc định rỗng (đơn không có khoản mới).
 */
export function khoanChoXacNhan(
  receipts: readonly (Pick<ReceiptRow, "id" | "collectorRole"> & { reversesId?: string | null })[],
  lines: readonly Pick<LineRow, "id" | "kind" | "receiptId" | "reversesLineId" | "debtorPartyId" | "creditorPartyId" | "amount">[],
  doiChieu: readonly DoiChieuRow[] = [],
): Set<string> {
  const daoDong = new Set(lines.flatMap((l) => (l.reversesLineId ? [l.reversesLineId] : [])));
  const congTyThu = new Set(receipts.filter((r) => r.collectorRole === "COMPANY").map((r) => r.id));
  const cu = lines
    .filter((l) => l.kind === "HELD" && l.reversesLineId === null && !daoDong.has(l.id) && l.receiptId !== null && congTyThu.has(l.receiptId)
      && soDuGiuHo(lines, l.debtorPartyId, l.creditorPartyId) >= l.amount)
    .map((l) => l.receiptId!);
  return new Set([...cu, ...khoanMoiDoiChieu(receipts, doiChieu)]);
}

/**
 * Khoản MỚI đang đối chiếu (ADR-0120; ADR-0132 điều 1): khoản thu vai `VAI_DOI_CHIEU` (Công ty, bên đặt, quầy nhà cung cấp) còn hiệu lực (chưa bị đảo) có dấu DECLARED
 * mà chưa có CONFIRMED. Khoản cũ (dòng giữ hộ) KHÔNG nằm ở đây.
 */
export function khoanMoiDoiChieu(receipts: readonly (Pick<ReceiptRow, "id" | "collectorRole"> & { reversesId?: string | null })[], doiChieu: readonly DoiChieuRow[]): Set<string> {
  const daNhan = new Set(doiChieu.filter((d) => d.kind === "CONFIRMED").map((d) => d.receiptId));
  const biDao = new Set(receipts.flatMap((r) => (r.reversesId ? [r.reversesId] : [])));
  const coTheDoiChieu = new Set(receipts.filter((r) => VAI_DOI_CHIEU.includes(r.collectorRole) && !r.reversesId).map((r) => r.id));
  return new Set(doiChieu.filter((d) => d.kind === "DECLARED" && !daNhan.has(d.receiptId) && !biDao.has(d.receiptId) && coTheDoiChieu.has(d.receiptId)).map((d) => d.receiptId));
}

/** Số ngày khoản đang đối chiếu để quá hạn thì nhắc Kế toán (ADR-0120 Điều 1.3 — chủ để mặc định 3 ngày). Quá = nhiều HƠN số này. */
export const SO_NGAY_NHAC_DOI_CHIEU = 3;

/** Khoản đang đối chiếu khai ngày `ngayKhai` (ngày dân sự giờ VN) có phải nhắc không: `ngayKhai` sớm hơn `homNay` hơn 3 ngày (đúng 3 ngày chưa nhắc, 4 ngày nhắc). */
export const nhacDoiChieu = (input: { homNay: string; ngayKhai: string }): boolean => input.ngayKhai < congNgay(input.homNay, -SO_NGAY_NHAC_DOI_CHIEU);

/**
 * Khoản thu này có phải KHOẢN MỚI ĐANG ĐỐI CHIẾU ngay khi ghi không (ADR-0120 Điều 1.1; chủ chốt 2026-10-15: CHỈ chuyển khoản): khoản thu của khách, người thu = Công ty,
 * hình thức CHUYỂN KHOẢN, mà người GHI không phải Kế toán/Toàn quyền (và không phải hồ sơ công ty). Khi đúng: máy chủ ghi dấu DECLARED, KHÔNG sinh dòng giữ hộ.
 * Tiền mặt (hoặc hình thức khác) ghi "Công ty thu" giữ luật H3 cũ: dòng giữ hộ trên người khai — người cầm tiền thật vẫn chịu nợ.
 */
export const canDoiChieu = (input: {
  kind: ReceiptKind; collectorRole: CollectorRole; collectorPartyId: string | null; method?: MethodCode; nguoiGhiPartyId: string; nguoiGhiLaKeToan: boolean; congTyId: string;
  /** Đơn theo luật sổ mới (ADR-0283 Đ1) — bắt buộc: nơi gọi phải tự trả lời. */
  soLuongA: boolean;
}): boolean =>
  input.kind === "CUSTOMER_PAYMENT"
  && ((congTyThuChuyenKhoan(input) && !input.nguoiGhiLaKeToan && input.nguoiGhiPartyId !== input.congTyId) || laLoiKhaiBenKia(input) || laTienMatNhanVienCho(input));

/**
 * ADR-0287 mục 1: TIỀN MẶT nhân viên Tour Đảo ghi «Tôi thu» ở đơn theo luật sổ mới, người ghi không phải Kế toán ⇒ chờ Kế toán xác nhận: KHÔNG dòng giữ hộ, chỉ dấu DECLARED. MỘT vị
 * từ cho cả hai quyết định «không sinh dòng» và «phải ghi dấu» (khuôn `laLoiKhaiBenKia`). Kế toán tự ghi (kể cả ghi hộ người thu khác) thì không chờ. «Công ty thu» tiền mặt không vào
 * đây: giữ luật H3 (dòng giữ hộ trên người khai, chờ «Công ty đã nhận»). Lớp CSDL: trigger `bil_receipt_recon_declared` chỉ nhận dấu trên khoản nhân viên khi đơn mang dấu 1 và là tiền mặt.
 */
export const laTienMatNhanVienCho = (input: { collectorRole: CollectorRole; method?: MethodCode; nguoiGhiPartyId: string; nguoiGhiLaKeToan: boolean; congTyId: string; soLuongA: boolean }): boolean =>
  input.soLuongA === true && input.collectorRole === "STAFF" && input.method === "CASH" && !input.nguoiGhiLaKeToan && input.nguoiGhiPartyId !== input.congTyId;

/**
 * «KHOẢN THU PHÍA ĐỐI TÁC» (ADR-0283 Đ2, trang ghép mục 4 điểm 1) — MỘT hàm cho ba lệnh ghi tiền khách («Nhập khoản thu», «Sửa khoản thu đã ghi», «Chuyển tiền sang đơn mới»); ở đơn theo
 * luật sổ mới khoản như vậy bị từ chối ngay lúc ghi. Hai vế: (1) người THU là bên đặt — vai `BOOKER` theo bản chụp, hoặc hồ sơ người thu, hoặc hồ sơ sẽ đứng tên dòng giữ hộ («Công ty thu»
 * tiền mặt do chính bên đặt khai) nằm trong `benDat`; (2) người GHI giữ quyền Đối tác (kể cả tài khoản lai), bất kể chọn người thu nào. Vế 2 chỉ máy chủ canh (CSDL không biết quyền của
 * người ghi); vế 1 có lớp CSDL. Chỉ hỏi ở đơn theo luật sổ mới; đơn cũ không đi qua đây.
 */
export const laKhoanPhiaDoiTac = (i: { vai: CollectorRole; nguoiThuPartyId: string | null; nguoiCamPartyId: string | null; benDat: readonly (string | null)[]; nguoiGhiLaDoiTac: boolean }): boolean =>
  i.nguoiGhiLaDoiTac || i.vai === "BOOKER" || [i.nguoiThuPartyId, i.nguoiCamPartyId].some((p) => p !== null && i.benDat.includes(p));

/**
 * LỜI KHAI «khách trả bên kia» (ADR-0132 điều 1, 3): người thu là bên đặt (`BOOKER`) / quầy nhà cung cấp (`SUPPLIER`) mà người GHI không phải chính người thu, không
 * phải Kế toán / Toàn quyền và không phải hồ sơ công ty ⇒ KHÔNG dòng giữ hộ nào (người khai không cầm đồng nào), chỉ dấu DECLARED chờ Kế toán «Bên kia đã nhận».
 * Người thu tự ghi chính mình (Đối tác trên đơn mình), hoặc Kế toán ghi thẳng ⇒ không phải lời khai: giữ hộ sinh ngay trên người thu (`sinhDongLanThu`).
 * MỘT vị từ cho cả hai quyết định «không sinh dòng» và «phải ghi dấu» — hai nơi gọi không thể lệch nhau.
 */
export const laLoiKhaiBenKia = (input: { collectorRole: CollectorRole; collectorPartyId: string | null; nguoiGhiPartyId: string; nguoiGhiLaKeToan: boolean; congTyId: string }): boolean =>
  (input.collectorRole === "BOOKER" || input.collectorRole === "SUPPLIER") && !input.nguoiGhiLaKeToan && input.nguoiGhiPartyId !== input.congTyId
  && input.collectorPartyId !== input.nguoiGhiPartyId;

/**
 * Nộp / trả không đổi dấu số dư (ADR-0092 Đ2): `soDu` = số bên đó đang nợ công ty trên đơn. Nộp ≤ số đang nợ; trả ≤ số công ty đang nợ bên đó.
 * Lớp CSDL: trigger `bil_debt_line_settlement_no_flip` (0080).
 * ADR-0281 Đ2 (chủ duyệt 22/12/2026): chiều «trả» ghi TRỰC TIẾP không trả lại khoản nộp trước chờ chốt (`nopTruoc` = `nopTruocChoChot` của đúng cặp đơn, bên) — trần = số công ty
 * đang nợ theo sổ − khoản đó; vượt ⇒ mã riêng `tra_khoan_nop_truoc`. Luật về ĐƯỜNG GHI, chỉ canh ở lệnh (không trigger): dòng «trả» của yêu cầu điều chỉnh có người thứ hai
 * duyệt không đi hàm này. `nopTruoc` vắng hoặc 0 ⇒ kết quả như trước ADR-0281.
 */
export const MA_TRA_KHOAN_NOP_TRUOC = "tra_khoan_nop_truoc";
/** Câu chặn của ADR-0281 Đ2 (chữ chủ duyệt theo cột «Khuyến nghị»); `soTien` = khoản nộp trước chờ chốt của đơn, đã định dạng. */
export const cauTraKhoanNopTruoc = (maDon: string, soTien: string): string =>
  `Đơn ${maDon}: ${soTien} là tiền đối tác nộp trước, chưa phải tiền công ty nợ. Muốn trả lại trước khi đơn qua bước «Đối tác đã trả đủ» thì tạo yêu cầu điều chỉnh.`;
export function kiemQuyetToan(input: { chieu: "nop" | "tra"; soDu: number; soTien: number; maDon: string; nopTruoc?: number }): { ok: true } | { ok: false; ma: string; cau: string } {
  if (input.chieu === "nop" && input.soTien > Math.max(0, input.soDu)) {
    return { ok: false, ma: "settlement_exceeds_held", cau: `Số tiền nộp vượt số người này chưa nộp về công ty của đơn ${input.maDon} (còn ${dong(Math.max(0, input.soDu))} chưa nộp).` };
  }
  if (input.chieu === "tra") {
    const dangNo = Math.max(0, -input.soDu);
    const nopTruoc = Math.min(Math.max(0, input.nopTruoc ?? 0), dangNo);
    if (nopTruoc > 0 && input.soTien > dangNo - nopTruoc) return { ok: false, ma: MA_TRA_KHOAN_NOP_TRUOC, cau: cauTraKhoanNopTruoc(input.maDon, dong(nopTruoc)) };
  }
  if (input.chieu === "tra" && input.soTien > Math.max(0, -input.soDu)) {
    return { ok: false, ma: "settlement_exceeds_owed", cau: `Số tiền trả vượt số công ty đang nợ người này cho đơn ${input.maDon} (đang nợ ${dong(Math.max(0, -input.soDu))}).` };
  }
  return { ok: true };
}

/**
 * ADR-0281 Đ1 (chủ duyệt 22/12/2026) — «khoản nộp trước chờ chốt» của MỘT cặp (đơn, bên): số nhỏ hơn giữa (a) tổng các dòng nộp mang dấu «nộp theo công nợ đại lý» của bên
 * đó ở đơn và (b) số công ty đang nợ bên đó ở đơn theo sổ (mọi loại dòng giữa bên và công ty — đúng tập dòng lệnh «trả» đang cộng). Chỉ tính khi đơn CHƯA huỷ và CHƯA qua
 * bước «Đối tác đã trả đủ»; ngoài khoảng đó bằng 0. `lines` = dòng sổ của MỘT đơn. Cố ý: KHÔNG trừ phần đã huỷ bằng điều chỉnh và tính theo BÊN ĐÃ NỘP (không theo bên đặt
 * hiện tại) — sai thì chỉ sai về phía giữ lại. Đơn trong Thùng rác không có luật riêng. MỘT định nghĩa cho trần lệnh «công ty trả» (Đ2) và Sổ công nợ (Đ3).
 */
export function nopTruocChoChot(input: {
  lines: readonly Pick<LineRow, "debtorPartyId" | "creditorPartyId" | "amount" | "agentDebtBasis">[];
  ben: string;
  congTyId: string;
  daHuy: boolean;
  daQuaBuoc: boolean;
}): number {
  if (input.daHuy || input.daQuaBuoc) return 0;
  let mangDau = 0;
  for (const l of input.lines) if (l.agentDebtBasis && l.debtorPartyId === input.congTyId && l.creditorPartyId === input.ben) mangDau += l.amount;
  if (mangDau <= 0) return 0;
  return Math.min(mangDau, Math.max(0, -soDuCap(input.lines, input.ben, input.congTyId)));
}

/**
 * ADR-0281 Đ3 mục 1: khoản nộp trước chờ chốt của MỘT bên, theo TỪNG ĐƠN (khoá = mã đơn; đơn ra 0 không có mặt). `lines` = dòng sổ của nhiều đơn (dòng không gắn đơn bị bỏ);
 * `trangThai(orderId)` trả trạng thái đơn, null = không đọc được ⇒ coi như đơn còn trong khoảng chờ (sai về phía giữ lại, như lệnh «trả»). Cùng hàm `nopTruocChoChot`.
 */
export function nopTruocTheoDon(
  lines: readonly Pick<LineRow, "orderId" | "debtorPartyId" | "creditorPartyId" | "amount" | "agentDebtBasis">[],
  ben: string,
  congTyId: string,
  trangThai: (orderId: string) => { daHuy: boolean; daQuaBuoc: boolean } | null,
): Map<string, number> {
  const theoDon = new Map<string, Pick<LineRow, "orderId" | "debtorPartyId" | "creditorPartyId" | "amount" | "agentDebtBasis">[]>();
  for (const l of lines) {
    if (!l.orderId) continue;
    const ds = theoDon.get(l.orderId);
    if (ds) ds.push(l);
    else theoDon.set(l.orderId, [l]);
  }
  const out = new Map<string, number>();
  for (const [orderId, ds] of theoDon) {
    if (!ds.some((l) => l.agentDebtBasis)) continue;
    const tt = trangThai(orderId);
    const so = nopTruocChoChot({ lines: ds, ben, congTyId, daHuy: tt?.daHuy ?? false, daQuaBuoc: tt?.daQuaBuoc ?? false });
    if (so > 0) out.set(orderId, so);
  }
  return out;
}

type KetQuaKiem = { ok: true } | { ok: false; ma: string; cau: string };

/**
 * ADR-0092 Đ1 (A-B16): đảo một khoản thu không được làm đã thu RÒNG của đơn < 0. `daThu` = `conLai(...).daThu` hiện tại (thu cộng, trả lại khách trừ — cùng
 * công thức trigger 0045 / 0082). Đảo một lần TRẢ LẠI KHÁCH làm đã thu tăng — luôn qua.
 */
export function kiemDaoLanThu(input: { daThu: number; goc: Pick<ReceiptRow, "kind" | "amount"> }): KetQuaKiem {
  if (input.goc.kind !== "CUSTOMER_REFUND" && input.goc.amount > input.daThu) {
    return { ok: false, ma: "net_paid_negative", cau: `Huỷ khoản thu này làm số đã thu của đơn bị âm (đang thu ${dong(Math.max(0, input.daThu))}) — huỷ khoản trả lại khách trước, rồi mới huỷ khoản thu.` };
  }
  return { ok: true };
}

/** ADR-0092 Đ3 (A-B7, KT09): người trả không phải công ty hoàn ≤ số người đó đang giữ trên đơn (`dangGiu` = `soDuCap(dòng của đơn, người trả, công ty)`). */
export function kiemHoanNguoiGiu(input: { dangGiu: number; soTien: number }): KetQuaKiem {
  if (input.soTien > Math.max(0, input.dangGiu)) {
    return {
      ok: false, ma: "refund_exceeds_held",
      cau: `Số hoàn vượt số người này chưa nộp về công ty của đơn (còn ${dong(Math.max(0, input.dangGiu))} chưa nộp). Nhân viên ứng tiền túi trả khách thì ghi người trả là Công ty.`,
    };
  }
  return { ok: true };
}

/** ADR-0092 Đ5c: lý do điều chỉnh tối thiểu (ký tự, đã bỏ khoảng trắng hai đầu). Trigger 0082 ép cùng số. */
export const LY_DO_DIEU_CHINH_TOI_THIEU = 10;

/** ADR-0115 điều 1: yêu cầu điều chỉnh tự hết hạn sau số ngày này nếu không ai duyệt (tính lúc đọc, không Cron). Trigger 0094 `bil_adjustment_request_expired` ép cùng số. */
export const HAN_YEU_CAU_NGAY = 7;
/** Yêu cầu tạo lúc `taoLuc` đã quá hạn lúc `bayGio` chưa (ISO có mili-giây; đúng 7 ngày còn duyệt được). */
export const hetHanYeuCau = (taoLuc: string, bayGio: string): boolean => Date.parse(bayGio) - Date.parse(taoLuc) > HAN_YEU_CAU_NGAY * 86_400_000;

/** Hướng của một điều chỉnh: INCREASE = tăng nợ của `benNo` (tính vào trần cộng dồn), DECREASE = giảm nợ (Đ5a). */
export type HuongDieuChinh = "INCREASE" | "DECREASE";
export type KetQuaKiemDieuChinh =
  | { ok: true; huong: HuongDieuChinh; tran: number; tangDaCoToiDa: number }
  | { ok: false; ma: string; cau: string };

/**
 * MỘT HÀM kiểm điều chỉnh (Hiến chương dự án 5.4) — ADR-0092 Đ5a, Đ5b sửa bởi ADR-0115 điều 4: dòng điều chỉnh "`benNo` nợ `benDuocNo` thêm `soTien`", kiểm lúc TẠO yêu cầu
 * và kiểm lại lúc DUYỆT (theo số dư lúc đó). `nguoc` = số `benDuocNo` đang nợ `benNo` trên đơn (`soDuCap(dòng của đơn, benDuocNo, benNo)`). Còn nợ (> 0) ⇒ đây là GIẢM NỢ
 * của `benDuocNo`: ≤ số đang nợ, không đổi dấu (Đ5a). Không còn nợ ⇒ TĂNG NỢ của `benNo`: trần = max(phải thu, đã thu ròng) của đơn — CỘNG DỒN: `tangDaCo` (Σ điều chỉnh tăng nợ
 * còn hiệu lực của đơn) + `tangDangCho` (Σ yêu cầu tăng nợ đang chờ, chưa hết hạn, KHÔNG gồm yêu cầu đang xét) + `soTien` ≤ trần (C-2: hai lệnh 500.000 trên đơn phải thu
 * 500.000 không được cùng qua). Trả thêm `tangDaCoToiDa` = số lớn nhất mà tổng `tangDaCo` được phép đạt — lô duyệt dùng làm lính gác CSDL (cùng một công thức, không tính lần hai).
 */
export function kiemDieuChinh(input: {
  nguoc: number; soTien: number; phaiThu: number; daThu: number; tangDaCo?: number; tangDangCho?: number;
  /** Dòng loại QUYẾT TOÁN (nộp / trả) mà một bên là công ty chủ: trigger 0080 `settlement_sign_flip` chỉ nhận khi số đang nợ NGƯỢC chiều ≥ số tiền (không đổi dấu). */
  quyetToanVoiCongTy?: boolean;
}): KetQuaKiemDieuChinh {
  // Chỉ nhánh «không có nợ ngược chiều»: nếu có nợ mà số tiền vượt, nhánh giảm nợ ngay dưới đã trả cùng mã `adjustment_flips_sign`.
  if (input.quyetToanVoiCongTy && input.nguoc <= 0) {
    return { ok: false, ma: "adjustment_flips_sign", cau: "Trên đơn này chưa có khoản nợ nào để quyết toán (nộp / trả) — ghi quyết toán sẽ làm số dư đổi dấu. Chọn loại dòng khác hoặc kiểm lại hai bên." };
  }
  const tran = Math.max(input.phaiThu, input.daThu);
  if (input.nguoc > 0) {
    if (input.soTien > input.nguoc) {
      return { ok: false, ma: "adjustment_flips_sign", cau: `Điều chỉnh giảm nợ vượt số đang nợ trên đơn (${dong(input.nguoc)}) — số dư không được đổi dấu.` };
    }
    return { ok: true, huong: "DECREASE", tran, tangDaCoToiDa: 0 };
  }
  const daCo = input.tangDaCo ?? 0;
  const dangCho = input.tangDangCho ?? 0;
  if (daCo + dangCho + input.soTien > tran) {
    const them = daCo + dangCho > 0 ? ` Đơn đã có ${dong(daCo)} điều chỉnh tăng nợ còn hiệu lực và ${dong(dangCho)} đang chờ duyệt.` : "";
    return { ok: false, ma: "adjustment_exceeds_cap", cau: `Điều chỉnh tăng nợ vượt trần của đơn (${dong(tran)} — số lớn hơn giữa phải thu và đã thu).${them} Kiểm lại số tiền.` };
  }
  return { ok: true, huong: "INCREASE", tran, tangDaCoToiDa: tran - input.soTien - dangCho };
}

/** Câu chỉ đường khi "Công ty đã nhận" bị từ chối vì khoản đã được ghi nộp (ADR-0092 Đ2b — nguyên văn ví dụ của ADR). */
export const CAU_DA_NOP = "Khoản này đã được ghi nộp — nếu tiền cũng đã về tài khoản công ty thì huỷ lần ghi nộp trước rồi xác nhận.";

export type LoaiDuyet = "REFUND" | "TRANSFER";
/** Một dòng của sổ khoản duyệt (`bil_deposit_approval`): dòng gốc (`voidsId` null) hoặc dòng huỷ duyệt (trỏ gốc, `amount` = phần huỷ). */
export interface DuyetRow {
  id: string;
  kind: LoaiDuyet;
  amount: number;
  voidsId: string | null;
  targetOrderId: string | null;
  createdBy: string | null;
  approvedDate: string;
}
/** Một dòng "đã hoàn ngoài hệ thống" (đ16, X-4): RECORD (Toàn quyền ghi) → CONFIRM (Quản trị xác nhận) hoặc REJECT (từ chối — ghi lại được, lời chủ (b)). */
export interface HoanNgoaiRow {
  id: string;
  kind: "RECORD" | "CONFIRM" | "REJECT";
  amount: number | null;
  targetId: string | null;
  createdBy: string | null;
}
export type { NhomHuy };

export interface SoTienCoc {
  /** Đã trả = Σ khoản thu của khách còn hiệu lực, ĐÃ XÁC NHẬN (bỏ khoản "Công ty thu – CK" chờ xác nhận — đ2). */
  daTra: number;
  /** Phần khách khai chuyển khoản chưa xác nhận (chưa tính vào đã trả). */
  dangDoiChieu: number;
  /** Lần trả lại khách còn hiệu lực KHÔNG gắn khoản duyệt = hoàn trước khi huỷ (sau phát hành, đơn huỷ chỉ hoàn qua khoản duyệt — H-C7). */
  hoanTruocHuy: number;
  /** Tiền còn giữ lúc huỷ = đã trả − hoàn trước khi huỷ: TRẦN của tổng duyệt (đ4a, đ15; lời chủ (c)). */
  conGiuLucHuy: number;
  /** Tổng duyệt (hoàn + chuyển) − phần huỷ duyệt + dòng hoàn ngoài ĐÃ xác nhận (X-4). */
  daDuyet: number;
  /** Đã chi hoàn (lần trả lại khách gắn khoản duyệt REFUND) + dòng hoàn ngoài đã xác nhận (X-4). */
  daChi: number;
  /** Đã chuyển sang đơn mới (lần trả lại khách gắn khoản duyệt TRANSFER — nửa "chi" của lệnh chuyển). */
  daChuyen: number;
  /** Phần của `daDuyet` là duyệt CHUYỂN (khoản TRANSFER − phần huỷ duyệt của chúng) — để biên nhận không gọi khoản chuyển chưa thực hiện là "hoàn" (kiểm độc lập vòng 2). */
  daDuyetChuyen: number;
  /** Phần hoàn ngoài hệ thống ĐÃ xác nhận (tính trong cả daDuyet lẫn daChi). */
  hoanNgoai: number;
  /** Còn giữ = đã trả − đã hoàn (trước huỷ + chi) − đã chuyển − hoàn ngoài (đ2). */
  conGiu: number;
  /** Chờ chi = đã duyệt − đã chi − đã chuyển. */
  choChi: number;
}

/** Số còn lại của MỘT khoản duyệt gốc = số duyệt − phần huỷ duyệt − phần đã chi/chuyển (lần trả lại khách còn hiệu lực gắn khoản đó). */
export function conLaiCuaKhoan(duyetId: string, duyet: readonly DuyetRow[], receipts: readonly ReceiptRow[]): number {
  const goc = duyet.find((d) => d.id === duyetId && d.voidsId === null);
  if (!goc) return 0;
  const huy = duyet.filter((d) => d.voidsId === duyetId).reduce((s, d) => s + d.amount, 0);
  const chi = hieuLuc(receipts).filter((r) => r.kind === "CUSTOMER_REFUND" && r.approvalId === duyetId).reduce((s, r) => s + r.amount, 0);
  return goc.amount - huy - chi;
}

/** Dòng hoàn ngoài RECORD đã được xác nhận (có CONFIRM trỏ tới), và RECORD còn "đang hiệu lực" (chưa bị từ chối). */
export function hoanNgoaiTrangThai(rows: readonly HoanNgoaiRow[]): { daXacNhan: HoanNgoaiRow[]; dangHieuLuc: HoanNgoaiRow[] } {
  const xacNhan = new Set(rows.filter((r) => r.kind === "CONFIRM").map((r) => r.targetId));
  const tuChoi = new Set(rows.filter((r) => r.kind === "REJECT").map((r) => r.targetId));
  const ghi = rows.filter((r) => r.kind === "RECORD");
  return { daXacNhan: ghi.filter((r) => xacNhan.has(r.id)), dangHieuLuc: ghi.filter((r) => !tuChoi.has(r.id)) };
}

/** HÀM DUY NHẤT tính tiền cọc của một đơn (ADR-0089 đ2, đ15). Dùng cho đơn huỷ; với đơn không huỷ các khoản duyệt/hoàn ngoài luôn rỗng. */
export function soTienCoc(input: {
  receipts: readonly ReceiptRow[];
  lines: readonly Pick<LineRow, "id" | "kind" | "receiptId" | "reversesLineId" | "debtorPartyId" | "creditorPartyId" | "amount">[];
  duyet: readonly DuyetRow[];
  hoanNgoai: readonly HoanNgoaiRow[];
  /** Dấu đối chiếu của khoản MỚI (ADR-0120) — thiếu = đơn không có khoản mới. */
  doiChieu?: readonly DoiChieuRow[];
}): SoTienCoc {
  const cho = khoanChoXacNhan(input.receipts, input.lines, input.doiChieu ?? []);
  const con = hieuLuc(input.receipts);
  const thu = con.filter((r) => r.kind === "CUSTOMER_PAYMENT");
  const daTra = thu.filter((r) => !cho.has(r.id)).reduce((s, r) => s + r.amount, 0);
  const dangDoiChieu = thu.filter((r) => cho.has(r.id)).reduce((s, r) => s + r.amount, 0);
  const loai = new Map(input.duyet.filter((d) => d.voidsId === null).map((d) => [d.id, d.kind]));
  const tra = con.filter((r) => r.kind === "CUSTOMER_REFUND");
  const hoanTruocHuy = tra.filter((r) => !r.approvalId).reduce((s, r) => s + r.amount, 0);
  const chiThat = tra.filter((r) => r.approvalId && loai.get(r.approvalId) === "REFUND").reduce((s, r) => s + r.amount, 0);
  const daChuyen = tra.filter((r) => r.approvalId && loai.get(r.approvalId) === "TRANSFER").reduce((s, r) => s + r.amount, 0);
  const hoanNgoai = hoanNgoaiTrangThai(input.hoanNgoai).daXacNhan.reduce((s, r) => s + (r.amount ?? 0), 0);
  const duyetGoc = input.duyet.filter((d) => d.voidsId === null).reduce((s, d) => s + d.amount, 0);
  const huyDuyet = input.duyet.filter((d) => d.voidsId !== null).reduce((s, d) => s + d.amount, 0);
  const daDuyet = duyetGoc - huyDuyet + hoanNgoai;
  const daDuyetChuyen = input.duyet.reduce((s, d) => (loai.get(d.voidsId ?? d.id) === "TRANSFER" ? s + (d.voidsId === null ? d.amount : -d.amount) : s), 0);
  const daChi = chiThat + hoanNgoai;
  const conGiuLucHuy = daTra - hoanTruocHuy;
  return { daTra, dangDoiChieu, hoanTruocHuy, conGiuLucHuy, daDuyet, daChi, daChuyen, daDuyetChuyen, hoanNgoai, conGiu: conGiuLucHuy - daChi - daChuyen, choChi: daDuyet - daChi - daChuyen };
}

const congNgay = (iso: string, ngay: number): string => new Date(Date.parse(`${iso}T00:00:00Z`) + ngay * 86_400_000).toISOString().slice(0, 10);

/** Hạn hoàn cọc (đ5): ngày khởi hành MUỘN NHẤT + 60 ngày; đơn chưa có ngày đi nào thì ngày huỷ + 60. Cùng biểu thức với trigger (`date(…, '+60 days')`). */
export function hanHoanCoc(input: { ngayDi: readonly (string | null)[]; ngayHuy: string }): string {
  const co = input.ngayDi.filter((d): d is string => d !== null).sort();
  return congNgay(co.at(-1) ?? input.ngayHuy, 60);
}

export type KiemCoc = { ok: true } | { ok: false; ma: string; cau: string };
const sai = (ma: string, cau: string): KiemCoc => ({ ok: false, ma, cau });

/** Duyệt hoàn / duyệt chuyển (đ4a, đ5, X-2): nhóm chưa kết luận → chặn; khách huỷ quá hạn → chặn; tổng duyệt vượt tiền còn giữ lúc huỷ → chặn. */
export function kiemDuyet(input: { coc: SoTienCoc; nhom: NhomHuy; han: string; homNay: string; soTien: number }): KiemCoc {
  if (input.nhom === "CHUA_KET_LUAN") return sai("coc_unclassified", "Lý do huỷ chưa được phân loại — Quản trị phân loại lý do trước khi duyệt hoàn thu trước.");
  if (input.nhom === "KHACH_HUY" && input.homNay > input.han) return sai("coc_deadline", `Đã quá hạn hoàn thu trước (hạn: ${ngayVn(input.han)}).`);
  const conDuyetDuoc = input.coc.conGiuLucHuy - input.coc.daDuyet;
  if (input.soTien > conDuyetDuoc) return sai("coc_exceeds_paid", `Vượt số tiền còn giữ của đơn — còn duyệt được tối đa ${dong(Math.max(0, conDuyetDuoc))}.`);
  return { ok: true };
}

/**
 * Bất biến đ15 — đúng MỌI LÚC (kể cả sau đảo khoản thu / "Sửa khoản thu đã ghi"): chi + chuyển ≤ duyệt ≤ tiền còn giữ lúc huỷ. Trả lỗi khi số SAU một lệnh vỡ bất
 * biến (máy chủ kiểm trước khi ghi; trigger khoản thu là lớp CSDL — `coc_paid_below_approved`).
 */
export function kiemBatBien(sau: SoTienCoc): KiemCoc {
  if (sau.daDuyet > sau.conGiuLucHuy) {
    return sai("coc_paid_below_approved", `Đơn đã duyệt hoàn ${dong(sau.daDuyet)} — huỷ duyệt phần chưa chi trước khi huỷ khoản thu.`);
  }
  if (sau.daChi + sau.daChuyen > sau.daDuyet) return sai("coc_exceeds_approved", "Số đã chi / đã chuyển vượt số đã duyệt.");
  return { ok: true };
}

/** Huỷ duyệt (đ4c): chỉ phần CHƯA chi của khoản gốc. */
export function kiemHuyDuyet(input: { conLaiKhoan: number; soTien: number }): KiemCoc {
  if (input.soTien > input.conLaiKhoan) return sai("coc_void_exceeds_unspent", `Chỉ huỷ được phần chưa chi của khoản duyệt (còn ${dong(Math.max(0, input.conLaiKhoan))}).`);
  return { ok: true };
}

/**
 * Chi hoàn / chuyển theo khoản duyệt (đ4b, đ4c, đ6): người chi khác người duyệt; không vượt phần còn lại của khoản; người trả không phải công ty thì không vượt
 * số người đó đang giữ trên đơn.
 */
export function kiemChi(input: { conLaiKhoan: number; soTien: number; nguoiChi: string; nguoiDuyet: string | null; nguoiTraDangGiu: number | null }): KiemCoc {
  if (input.nguoiDuyet !== null && input.nguoiChi === input.nguoiDuyet) return sai("coc_same_person", "Người duyệt không tự chi / chuyển khoản này — cần một người khác (tách nhiệm vụ).");
  if (input.soTien > input.conLaiKhoan) return sai("coc_exceeds_approved", `Vượt phần đã duyệt còn lại (${dong(Math.max(0, input.conLaiKhoan))}).`);
  if (input.nguoiTraDangGiu !== null && input.soTien > input.nguoiTraDangGiu) {
    return sai("coc_exceeds_held", `Người trả chỉ còn ${dong(Math.max(0, input.nguoiTraDangGiu))} của đơn này chưa nộp về công ty.`);
  }
  return { ok: true };
}

/** Ghi "đã hoàn ngoài hệ thống" (đ16, X-3): chỉ đơn huỷ cũ; một dòng đang hiệu lực; số ≤ còn giữ. Không bị hạn chặn. */
export function kiemGhiHoanNgoai(input: { legacy: boolean; coDongHieuLuc: boolean; coc: SoTienCoc; soTien: number }): KiemCoc {
  if (!input.legacy) return sai("coc_outside_not_legacy", "Chỉ ghi được cho đơn huỷ trước khi có lệnh hoàn thu trước trong Nền tảng — đơn này hoàn qua Duyệt hoàn thu trước.");
  if (input.coDongHieuLuc) return sai("coc_outside_once", "Đơn này đã có một dòng đã hoàn ngoài hệ thống đang hiệu lực.");
  if (input.soTien > input.coc.conGiu) return sai("coc_outside_exceeds", `Vượt số tiền còn giữ của đơn (${dong(Math.max(0, input.coc.conGiu))}).`);
  return { ok: true };
}

/** Xác nhận / từ chối dòng hoàn ngoài (X-4): người xác nhận khác người ghi; xác nhận thì số vẫn ≤ còn giữ và ≤ phần còn duyệt được. */
export function kiemXacNhanHoanNgoai(input: { nguoiXacNhan: string; nguoiGhi: string | null; xacNhan: boolean; coc: SoTienCoc; soTien: number }): KiemCoc {
  if (input.nguoiGhi !== null && input.nguoiXacNhan === input.nguoiGhi) return sai("coc_same_person", "Người ghi không tự xác nhận dòng này — cần Quản trị khác (tách nhiệm vụ).");
  if (input.xacNhan && (input.soTien > input.coc.conGiu || input.soTien > input.coc.conGiuLucHuy - input.coc.daDuyet)) {
    return sai("coc_outside_exceeds", "Số tiền của dòng này nay vượt số còn giữ của đơn — từ chối và ghi lại.");
  }
  return { ok: true };
}

/** Nhắc Kế toán (đ5 — chỉ nhắc, không đẩy tin): khoản duyệt chưa chi quá 7 ngày (mọi nhóm); còn ≤ 10 ngày tới hạn (chỉ khách huỷ, còn giữ > 0). */
export function nhacCoc(input: { nhom: NhomHuy; han: string; homNay: string; coc: SoTienCoc; khoanChuaChi: readonly { approvedDate: string; conLai: number }[] }): {
  duyetQua7Ngay: number;
  sapHetHan: boolean;
} {
  const moc7 = congNgay(input.homNay, -7);
  return {
    duyetQua7Ngay: input.khoanChuaChi.filter((k) => k.conLai > 0 && k.approvedDate < moc7).length,
    sapHetHan: input.nhom === "KHACH_HUY" && input.coc.conGiu > 0 && input.homNay <= input.han && congNgay(input.homNay, 10) >= input.han,
  };
}

/**
 * Dòng nợ sinh NGAY khi ghi một khoản thu của khách (ADR-0026 điều 4 gạch 1–2; ADR-0120 Điều 1 chỉ thay gạch 2 cho CHUYỂN KHOẢN):
 *  - người thu không phải Công ty (nhân viên, bên đặt) ⇒ *tiền đang giữ hộ*: người thu nợ công ty đúng số đó;
 *  - người thu = Công ty, người GHI là Kế toán/Toàn quyền ⇒ không dòng (tiền đã về công ty);
 *  - người thu = Công ty, người khác khai, hình thức CHUYỂN KHOẢN ⇒ KHÔNG dòng nào — khoản ĐANG ĐỐI CHIẾU (dấu DECLARED, `canDoiChieu`) tới khi Kế toán bấm
 *    "Công ty đã nhận"; hướng dẫn viên chỉ nợ phần tiền họ thật sự cầm;
 *  - người thu = Công ty, người khác khai, TIỀN MẶT / hình thức khác ⇒ giữ luật H3 cũ: *giữ hộ* trên NGƯỜI KHAI tới khi Kế toán bấm "Công ty đã nhận";
 *  - người thu là bên đặt / quầy nhà cung cấp do NGƯỜI KHÁC khai (không phải Kế toán) ⇒ KHÔNG dòng nào — lời khai chờ «Bên kia đã nhận» (`laLoiKhaiBenKia`, ADR-0132);
 *  - người thu "chưa rõ" (cọc cũ) ⇒ không dòng (không biết ai nợ).
 *  - người thu là nhân viên, TIỀN MẶT, đơn theo luật sổ mới, người ghi không phải Kế toán ⇒ KHÔNG dòng nào — chờ Kế toán xác nhận (`laTienMatNhanVienCho`, ADR-0287);
 * `method` thiếu coi như không phải chuyển khoản (đường H3 cũ). Trả lại khách (CUSTOMER_REFUND) không đi đường này — xem `sinhDongHoanKhach`.
 */
export function sinhDongLanThu(input: {
  kind: ReceiptKind;
  amount: number;
  collectorRole: CollectorRole;
  collectorPartyId: string | null;
  method?: MethodCode;
  nguoiGhiPartyId: string;
  nguoiGhiLaKeToan: boolean;
  congTyId: string;
  /** Đơn theo luật sổ mới (ADR-0283 Đ1) — bắt buộc: nơi gọi phải tự trả lời. */
  soLuongA: boolean;
}): LineDraft[] {
  if (input.kind !== "CUSTOMER_PAYMENT" || input.collectorRole === "UNKNOWN") return [];
  if (laLoiKhaiBenKia(input) || laTienMatNhanVienCho(input)) return [];
  if (input.collectorRole === "COMPANY") {
    if (input.nguoiGhiLaKeToan || input.nguoiGhiPartyId === input.congTyId || input.method === "BANK_TRANSFER") return [];
    return [{ debtorPartyId: input.nguoiGhiPartyId, creditorPartyId: input.congTyId, amount: input.amount, kind: "HELD", reversesLineId: null }];
  }
  if (!input.collectorPartyId || input.collectorPartyId === input.congTyId) return [];
  return [{ debtorPartyId: input.collectorPartyId, creditorPartyId: input.congTyId, amount: input.amount, kind: "HELD", reversesLineId: null }];
}

/**
 * ADR-0279 Đ1 mục 5 (ngoại lệ CÓ TÊN của ADR-0132 điều 1, 3): dòng giữ hộ của KHOẢN DO MÁY GHI ở bước «Đối tác đã trả đủ» của đơn đại lý — sinh NGAY trên bên đặt, dù người bấm
 * là ai, không qua `laLoiKhaiBenKia` (không dấu chờ). Lý do: cùng lô có dòng hoa hồng, nên số dư của đại lý ở đơn sau bước bằng đúng Công nợ còn lại lúc ghi; và máy chỉ ghi
 * khi `lyDoChuaGiaoDuoc` đã cho qua (Công nợ còn lại ≤ 0). Khoản người dùng tự nhập KHÔNG đi hàm này (`sinhDongLanThu`).
 */
export const sinhDongMayGhi = (input: { amount: number; benDatPartyId: string; congTyId: string }): LineDraft[] =>
  [{ debtorPartyId: input.benDatPartyId, creditorPartyId: input.congTyId, amount: input.amount, kind: "HELD", reversesLineId: null }];

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Người thu bên kia: bên đặt (`BOOKER`) và quầy nhà cung cấp (`SUPPLIER`) — sổ đại lý đợt 2 Task 5 (ADR-0132; ADR-0078 điều 9; đặc tả P4). Bên nào là bên đặt được
// hưởng / nhà cung cấp của đơn đọc từ BẢN CHỤP (ADR-0079 đ1 «bản chụp quyết»), không đọc vai hồ sơ (vai không bao giờ là điều kiện cho phép — src/CLAUDE.md).
// ---------------------------------------------------------------------------------------------------------------------------------------------------

/** Phần của bản chụp thương mại mà luật người thu cần (cấu trúc con của `PhanThuongMai` do orders công bố — route đọc sau `can(` rồi truyền xuống). */
export interface PhanChoNguoiThu {
  duKien: boolean;
  chuaChup: boolean;
  chup: readonly BanChup[];
  dichVu: readonly { id: string; thanhTien: number }[];
  /** Công ty chủ hiện tại. KHÔNG dùng để chia phần (việc 15: phần nhà cung cấp đọc `supplierPartyId` của bản chụp — `nguoiBanCuaDong`), chỉ còn để đối chiếu. */
  congTyChuId: string | null;
  /** Giảm giá hiệu lực của đơn — trần phần của quầy tính SAU giảm (Ruling R-154). */
  giamGiaHieuLuc: number;
}

/**
 * Bên đặt ĐƯỢC HƯỞNG của đơn theo bản chụp (người thu `BOOKER`): id hồ sơ người hưởng của các dòng chụp, bỏ dòng «bên đặt không thuộc loại được hưởng»
 * (`BOOKER_NOT_BENEFICIARY` — đơn đó bị giữ ở «Đã giao» tới khi Văn phòng sửa bên đặt). Null khi: không đọc được bản chụp, đơn NHÁP (bản tính thử chưa chốt —
 * đóng an toàn), đơn xác nhận trước khi có bảng mức (chưa chụp), khách lẻ / nội bộ, hoặc các dòng chỉ ra HAI bên khác nhau (không đoán).
 */
export function benDatHuong(phan: PhanChoNguoiThu | null): string | null {
  if (!phan || phan.duKien || phan.chuaChup) return null;
  const ids = new Set(phan.chup.filter((c) => c.beneficiaryPartyId !== null && !(c.hoaHong.status === "MISSING" && c.hoaHong.reason === "BOOKER_NOT_BENEFICIARY")).map((c) => c.beneficiaryPartyId!));
  return ids.size === 1 ? [...ids][0]! : null;
}

/**
 * Nhà cung cấp của đơn theo bản chụp → phần khách phải trả cho họ SAU giảm giá (sửa sau rà soát 24/10, Ruling R-154; ADR-0078 ví dụ B-5): CÙNG hàm chia của biên nhận
 * (`chiaPhanNguoiBan` — giảm giá trừ vào phần Tour Đảo trước, vượt mới trừ phần nhà cung cấp, R-81), nên trần «thu cho» / người thu là quầy luôn bằng số biên nhận in.
 * Nhà cung cấp mà giảm giá ăn hết phần vẫn có mặt (số 0 ⇒ không ghi thêm được). Nháp / chưa chụp ⇒ rỗng.
 */
export function nhaCungCapCuaDon(phan: PhanChoNguoiThu | null): Map<string, number> {
  const out = new Map<string, number>();
  if (!phan || phan.duKien || phan.chuaChup) return out;
  const chupCua = new Map(phan.chup.map((c) => [c.serviceId, c]));
  // Phí đưa đón 0 (Đợt C, Task 5): phí luôn thuộc phần Tour Đảo, không bao giờ vào phần quầy nhà cung cấp ⇒ trần «thu cho» quầy không tăng vì phí.
  for (const p of chiaPhanNguoiBan(phan.dichVu, (d) => nguoiBanCuaDong(chupCua.get(d.id)), (d) => d.thanhTien, phan.giamGiaHieuLuc, 0)) {
    if (p.nguoiBan !== null) out.set(p.nguoiBan, p.tong);
  }
  return out;
}

/**
 * Phần CÒN CHƯA THU cho nhà cung cấp `ncc` (trần của «thu cho» nhà cung cấp — đặc tả P4): phần của họ SAU giảm giá (`tong`, từ `nhaCungCapCuaDon`) − Σ lần thu của khách còn hiệu lực
 * có «thu cho» = `ncc` (lời khai đang chờ cũng tính là đã thu — không khai trùng). `boQua` = lần thu đang bị thay (Thay lần thu), không tính. Có thể âm (dữ liệu cũ).
 */
export function phanChuaThuNhaCungCap(input: { tong: number; ncc: string; receipts: readonly ReceiptRow[]; boQua?: ReadonlySet<string> }): number {
  const daThu = hieuLuc(input.receipts)
    .filter((r) => r.kind === "CUSTOMER_PAYMENT" && r.collectedForPartyId === input.ncc && !input.boQua?.has(r.id))
    .reduce((t, r) => t + r.amount, 0);
  return input.tong - daThu;
}

/**
 * Cụm lời thường của một khoản đang đối chiếu, cho câu giữ «Đã giao» (ADR-0132 Hệ quả). `ten` = tên hồ sơ người thu; `anTen` (người xem giữ quyền Đối tác) ⇒ cụm chung
 * không tên (không lộ tên nhà cung cấp / bên khác qua câu báo). Công ty thu ⇒ cụm cũ.
 */
export function cumDoiChieu(input: { collectorRole: CollectorRole; ten: string | null; anTen: boolean }): string {
  if (input.collectorRole === "BOOKER") return input.anTen || !input.ten ? "khách trả cho bên đặt" : `khách trả cho ${input.ten}`;
  if (input.collectorRole === "SUPPLIER") return input.anTen || !input.ten ? "khách trả tại quầy nhà cung cấp" : `khách trả tại quầy ${input.ten}`;
  if (input.collectorRole === "STAFF") return CHU_SO_MOI.cumTienMatCho;
  return "chuyển khoản “Công ty thu”";
}

/** Dòng ĐẢO của một dòng nợ (ADR-0026 điều 3): cùng số, đổi chỗ hai bên, cùng loại, trỏ gốc. */
export function sinhDongDao(goc: Pick<LineRow, "id" | "debtorPartyId" | "creditorPartyId" | "amount" | "kind">): LineDraft {
  return { debtorPartyId: goc.creditorPartyId, creditorPartyId: goc.debtorPartyId, amount: goc.amount, kind: goc.kind, reversesLineId: goc.id };
}

/** "Công ty đã nhận" (H3): phiếu xác nhận = dòng đảo của dòng giữ hộ trên người khai. */
export const sinhDongXacNhanCongTy = (dongGiuHo: Pick<LineRow, "id" | "debtorPartyId" | "creditorPartyId" | "amount" | "kind">): LineDraft => sinhDongDao(dongGiuHo);

/** "X đã nộp Y về công ty" (ADR-0026 điều 5): dòng *quyết toán* NGƯỢC chiều giữ hộ, phân bổ theo đơn (một lần nộp nhiều đơn = nhiều dòng). */
export function sinhDongQuyetToan(input: { nguoiNopPartyId: string; congTyId: string; phanBo: readonly { orderId: string; amount: number }[] }): (LineDraft & { orderId: string })[] {
  return input.phanBo.map((p) => ({ debtorPartyId: input.congTyId, creditorPartyId: input.nguoiNopPartyId, amount: p.amount, kind: "SETTLEMENT" as const, reversesLineId: null, orderId: p.orderId }));
}

/**
 * "Đã hoàn khách Y (người trả: X)" (ADR-0026 điều 5, M2): khoản thu loại *trả lại khách* (giảm đã thu ròng) + nếu người trả KHÔNG phải công ty (trả bằng tiền mình
 * đang giữ) thì dòng *hoàn khách* công ty → X bù phần giữ hộ đó. Công ty tự trả ⇒ không dòng.
 */
export function sinhDongHoanKhach(input: { nguoiTraPartyId: string; congTyId: string; so: number }): LineDraft[] {
  if (input.nguoiTraPartyId === input.congTyId) return [];
  return [{ debtorPartyId: input.congTyId, creditorPartyId: input.nguoiTraPartyId, amount: input.so, kind: "REFUND", reversesLineId: null }];
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Phần thương mại của phiếu «Đã giao» (sổ đại lý đợt 2 — ADR-0079 điều 1–6; ADR-0078 điều 5; đặc tả P1, P2). Số từng dòng CHỈ qua `tinhDongDoiTac` (một công thức,
// src/shared/hoa-hong-dong.ts — hàng rào src/hoa-hong-mot-nguon.test.ts); ở đây chỉ ghép dòng, không nhân tỷ lệ. Thiếu mức ⇒ giữ đơn, KHÔNG BAO GIỜ tự lấy 0.
// ---------------------------------------------------------------------------------------------------------------------------------------------------

/** Một dòng dịch vụ của đơn lúc «Đã giao»: thành tiền HIỆN HÀNH (đã áp điều chỉnh số khách), hoa hồng / giá vốn tính từ bản chụp hiện hành (null = thiếu / không có). */
export interface DongThuongMai {
  orderServiceId: string;
  tenDichVu: string;
  /** Thành tiền dòng TRƯỚC giảm giá cấp đơn. */
  thanhTien: number;
  /** null = thiếu mức (dòng chưa chụp / bản chụp MISSING); 0 khi đơn không có người hưởng. */
  hoaHong: number | null;
  /** Chỉ khi người bán của dòng là nhà cung cấp (Tour Đảo làm đại lý); null = Tour Đảo bán / thiếu người bán. */
  giaVon: number | null;
  nhaCungCapPartyId: string | null;
}

/** Tình trạng phần thương mại của đơn — quyết đơn có «Đã giao» được không và sổ ghi gì (MỘT hàm `tinhTrangThuongMai`). */
export type TinhTrangThuongMai =
  | { trangThai: "KHONG_NGUOI_HUONG" }
  | { trangThai: "DU"; nguoiHuongPartyId: string }
  | { trangThai: "THIEU"; ma: "terms_missing" | "booker_not_beneficiary"; dichVu: readonly string[]; canChupBu: boolean }
  | { trangThai: "VUOT"; dichVu: readonly string[] }
  /** Route không đọc được phần thương mại của đơn đang xác nhận (đơn vừa bị huỷ / vừa biến mất giữa hai lần đọc — M-5 người kiểm Task 3+4): vẫn GIỮ đơn, câu «tải lại». */
  | { trangThai: "KHONG_DOC" };

/**
 * Dựng các dòng thương mại từ phần thương mại của đơn (`PhanThuongMai` của orders: `chup` = bản chụp hiện hành, `dichVu` = MỌI dòng dịch vụ hiện hành). Đi theo
 * `dichVu`, không theo `chup`: dòng không có bản chụp (vắng khỏi `chup`) ra hoa hồng / giá vốn null — không bao giờ lặng lẽ biến mất khỏi kiểm.
 */
/** `pax` = số khách hiện hành theo loại (ADR-0133) — BẮT BUỘC có khi bản chụp mang ba số theo loại (thiếu thì `tinhDongDoiTac` ném lỗi, không đoán); null = dịch vụ tính theo nhóm/lượt. */
export function dongThuongMaiTu(v: { chup: readonly BanChup[]; dichVu: readonly { id: string; name: string; thanhTien: number; coSoHoaHong: number; soKhachTinh: number; pax?: { adult?: number; child?: number; senior?: number } | null }[] }): DongThuongMai[] {
  const theoDichVu = new Map(v.chup.map((c) => [c.serviceId, c] as const));
  return v.dichVu.map((d) => {
    const c = theoDichVu.get(d.id);
    if (!c) return { orderServiceId: d.id, tenDichVu: d.name, thanhTien: d.thanhTien, hoaHong: null, giaVon: null, nhaCungCapPartyId: null };
    const t = tinhDongDoiTac(c, { thanhTien: d.thanhTien, coSoHoaHong: d.coSoHoaHong, soKhachTinh: d.soKhachTinh, pax: d.pax }); // ADR-0229 Đ10: hoa hồng ghi sổ lúc «Đã giao» trên cơ sở bỏ phần tăng mùa vụ
    const nhaCungCapPartyId = c.cungUng.status === "SET" ? c.cungUng.supplierPartyId : null;
    return { orderServiceId: d.id, tenDichVu: d.name, thanhTien: d.thanhTien, hoaHong: t.hoaHong, giaVon: t.giaVon, nhaCungCapPartyId };
  });
}

/**
 * Tình trạng phần thương mại của đơn (ADR-0079 điều 1, 5, 6; đặc tả P1, P3). `chup` = bản chụp hiện hành từng dòng (dòng chưa chụp mang MISSING / NOT_CAPTURED, hoặc vắng);
 * `dong` = mọi dòng dịch vụ (`dongThuongMaiTu`). Thứ tự:
 *  1. THIEU — có dòng chưa chụp, hoa hồng MISSING, người bán MISSING, hoặc hoa hồng tính ra null. `booker_not_beneficiary` đứng trước `terms_missing` (sửa bên đặt
 *     thì máy chụp lại cả đơn). `canChupBu` = MỌI dòng của đơn đều chưa chụp — «Chụp bù» chỉ nhận đơn chưa có bản chụp nào (Ruling ở sổ thi công).
 *     Hai người hưởng khác nhau trên một đơn (bản chụp lấy người hưởng của bên đặt nên không thể xảy ra) ⇒ THIEU, không đoán dồn hoa hồng cho ai.
 *  2. VUOT — hoa hồng + giá vốn của MỘT dòng > thành tiền dòng đó (lưới CSDL (iii) chỉ canh tổng; kiểm trước ở đây — `terms_exceed_price`).
 *  3. DU (có người hưởng) / KHONG_NGUOI_HUONG.
 */
export function tinhTrangThuongMai(v: { chup: readonly BanChup[]; dong: readonly DongThuongMai[] }): TinhTrangThuongMai {
  const theoDichVu = new Map(v.chup.map((c) => [c.serviceId, c] as const));
  const ban = (d: DongThuongMai): BanChup | undefined => theoDichVu.get(d.orderServiceId);
  const chuaChup = (d: DongThuongMai): boolean => {
    const c = ban(d);
    return !c || (c.hoaHong.status === "MISSING" && c.hoaHong.reason === "NOT_CAPTURED");
  };
  const thieu = v.dong.filter((d) => {
    const c = ban(d);
    return !c || c.hoaHong.status === "MISSING" || c.cungUng.status === "MISSING" || d.hoaHong === null;
  });
  const ten = (ds: readonly DongThuongMai[]) => ds.map((d) => d.tenDichVu);
  if (thieu.length > 0) {
    const khongDuocHuong = thieu.filter((d) => {
      const h = ban(d)?.hoaHong;
      return h?.status === "MISSING" && h.reason === "BOOKER_NOT_BENEFICIARY";
    });
    if (khongDuocHuong.length > 0) return { trangThai: "THIEU", ma: "booker_not_beneficiary", dichVu: ten(khongDuocHuong), canChupBu: false };
    return { trangThai: "THIEU", ma: "terms_missing", dichVu: ten(thieu), canChupBu: v.dong.every(chuaChup) };
  }
  const nguoiHuong = [...new Set(v.dong.flatMap((d) => {
    const c = ban(d)!;
    return c.hoaHong.status === "SET" && c.beneficiaryPartyId !== null ? [c.beneficiaryPartyId] : [];
  }))];
  if (nguoiHuong.length > 1) return { trangThai: "THIEU", ma: "terms_missing", dichVu: ten(v.dong), canChupBu: false };
  const vuot = v.dong.filter((d) => (d.hoaHong ?? 0) + (d.giaVon ?? 0) > d.thanhTien);
  if (vuot.length > 0) return { trangThai: "VUOT", dichVu: ten(vuot) };
  return nguoiHuong.length === 1 ? { trangThai: "DU", nguoiHuongPartyId: nguoiHuong[0]! } : { trangThai: "KHONG_NGUOI_HUONG" };
}

/**
 * Dòng thương mại của phiếu «Đã giao» (ADR-0079 điều 2, phương án A — C1 = A). Theo từng dòng dịch vụ: HOA_HONG (Tour Đảo → người hưởng, hoa hồng > 0), GIA_VON
 * (Tour Đảo → nhà cung cấp, giá vốn > 0); cuối cùng GIAM_GIA_BEN_DAT (người hưởng → Tour Đảo) khi đơn có người hưởng và `giamGiaBenDat` > 0. `giamGiaBenDat` = thành
 * tiền trước giảm (`gross_snapshot`) − phải thu đã chụp (`due_snapshot`) — giảm giá HIỆU LỰC của ADR-0109, không tính `min()` lần hai. Đơn không người hưởng: giảm giá
 * do Tour Đảo chịu, không dòng. Chỉ gọi khi `tinhTrangThuongMai` là DU / KHONG_NGUOI_HUONG; dữ liệu trái điều đó (thiếu mức khi có người hưởng…) ⇒ NÉM LỖI, không tự lấy 0.
 */
export function sinhPhieuDaGiao(v: { congTyId: string; nguoiHuongPartyId: string | null; giamGiaBenDat: number; dong: readonly DongThuongMai[] }): LineDraft[] {
  const out: LineDraft[] = [];
  for (const d of v.dong) {
    if (v.nguoiHuongPartyId !== null) {
      if (d.hoaHong === null) throw new Error(`sinhPhieuDaGiao: dòng ${d.orderServiceId} thiếu mức hoa hồng — phải giữ đơn (terms_missing), không ghi sổ`);
      if (d.hoaHong > 0) out.push({ debtorPartyId: v.congTyId, creditorPartyId: v.nguoiHuongPartyId, amount: d.hoaHong, kind: "HOA_HONG", reversesLineId: null, orderServiceId: d.orderServiceId });
    } else if ((d.hoaHong ?? 0) > 0) {
      throw new Error(`sinhPhieuDaGiao: dòng ${d.orderServiceId} có hoa hồng mà đơn không có người hưởng`);
    }
    if (d.giaVon !== null && d.giaVon > 0) {
      if (d.nhaCungCapPartyId === null) throw new Error(`sinhPhieuDaGiao: dòng ${d.orderServiceId} có giá vốn mà không có nhà cung cấp`);
      out.push({ debtorPartyId: v.congTyId, creditorPartyId: d.nhaCungCapPartyId, amount: d.giaVon, kind: "GIA_VON", reversesLineId: null, orderServiceId: d.orderServiceId });
    }
  }
  if (v.nguoiHuongPartyId !== null && v.giamGiaBenDat > 0) {
    out.push({ debtorPartyId: v.nguoiHuongPartyId, creditorPartyId: v.congTyId, amount: v.giamGiaBenDat, kind: "GIAM_GIA_BEN_DAT", reversesLineId: null, orderServiceId: null });
  }
  return out;
}

/** Ba số của bước chốt ở đơn theo luật sổ mới, do hàm «Công nợ đại lý» tính trong CÙNG lượt với Công nợ còn lại (ADR-0283 Đ5, Đ6). */
export interface ChotLuatMoi {
  /** Tổng giá đại lý các dịch vụ, KHÔNG gồm phí đưa đón (phí đã có dòng riêng từ lúc xác nhận). */
  nghiaVu: number;
  /** Phần tiền khách phía Tour Đảo đã nhận mà «Đã thu» tính (Đã thu trừ tiền đối tác đã nộp). */
  thuHo: number;
  /** Khoản thu của đơn chưa vào «Đã thu» (tổng khoản thu ròng − `thuHo`); khác 0 thì chưa chốt. */
  chuaTinh: number;
  /** Công nợ còn lại − số dư sổ SẼ có sau lô; khác 0 (sổ có điều chỉnh ngoài Phiếu) thì chưa chốt, để số nợ không nhảy. */
  soLech: number;
}
/**
 * Dòng của phiếu chốt ở đơn theo luật sổ MỚI (ADR-0283 Đ5): giá vốn như cũ (cùng `sinhPhieuDaGiao`), một dòng nghĩa vụ (bên đặt → Công ty), một dòng thu hộ (Công ty → bên đặt) nếu > 0. KHÔNG
 * hoa hồng, KHÔNG giảm giá bên đặt chịu. Nghĩa vụ 0 (hoa hồng bằng cả giá bán) thì không dòng. Số âm ⇒ NÉM LỖI: hai luật trước lô (`terms_exceed_price`, `receipt_uncounted`) đã phải chặn.
 */
export function sinhPhieuChotLuatMoi(v: { congTyId: string; benDatPartyId: string; nghiaVu: number; thuHo: number; dong: readonly DongThuongMai[] }): LineDraft[] {
  if (v.nghiaVu < 0 || v.thuHo < 0) throw new Error(`sinhPhieuChotLuatMoi: nghĩa vụ ${v.nghiaVu}, thu hộ ${v.thuHo} không được âm`);
  const out = sinhPhieuDaGiao({ congTyId: v.congTyId, nguoiHuongPartyId: null, giamGiaBenDat: 0, dong: v.dong.map((d) => ({ ...d, hoaHong: 0 })) });
  if (v.nghiaVu > 0) out.push({ debtorPartyId: v.benDatPartyId, creditorPartyId: v.congTyId, amount: v.nghiaVu, kind: "MUA_GIA_DAI_LY", reversesLineId: null, orderServiceId: null });
  if (v.thuHo > 0) out.push({ debtorPartyId: v.congTyId, creditorPartyId: v.benDatPartyId, amount: v.thuHo, kind: "THU_HO", reversesLineId: null, orderServiceId: null });
  return out;
}

type DongSauChot = Pick<LineRow, "id" | "kind" | "debtorPartyId" | "creditorPartyId" | "amount" | "reversesLineId"> & { postingKind: string };
/** Dòng sổ giữa bên đặt và Công ty thuộc Phiếu công nợ: bỏ khoản phân định, và giá vốn (bên đặt cũng là nhà cung cấp của đơn: Công ty nợ họ theo quan hệ khác, trước chốt Phiếu cũng không tính). */
export const dongCuaPhieu = <T extends { kind: DebtKind }>(lines: readonly T[]): T[] => boNoPhanDinh(lines).filter((l) => l.kind !== "GIA_VON");
/**
 * ADR-0283 Đ7: số của Phiếu công nợ SAU bước chốt, đọc từ sổ — đi từng dòng THEO THỨ TỰ GHI (`lines` xếp theo thứ tự đó), giữ hai số dư: `p` = phần của Phiếu, `v` = giá vốn (chỉ khác 0 khi bên
 * đặt cũng là nhà cung cấp của đơn). Phiếu không trừ giá vốn, nên tiền Công ty trả phải tách: trừ số âm của Phiếu TRƯỚC, phần vượt là trả giá vốn và KHÔNG vào «đã trả lại» — kẻo trả xong giá
 * vốn thì Phiếu đòi đối tác lần nữa (lệch chữ của Đ7, SYSTEM-DESIGN §16). Phần không khớp số nào (chỉ có khi sổ đã bị điều chỉnh) vào Phiếu.
 *  - Đối tác nộp: trừ nợ của Phiếu trước, rồi nợ giá vốn (giá vốn điều chỉnh giảm sau khi đã trả), còn lại vào Phiếu. Yêu cầu điều chỉnh chiều nộp hoàn lại phần đã tính là trả giá vốn trước.
 *  - Dòng huỷ chia đúng như dòng gốc đã chia.
 * Tổng = nghĩa vụ ròng + phí; «đã trả lại» = phần vào Phiếu của các lần Công ty trả ghi TRỰC TIẾP; Đã thu là phần còn lại của phép cộng nên ba số LUÔN cộng đúng bằng Công nợ còn lại.
 */
export function soSauChot(lines: readonly DongSauChot[], benDat: string, congTyId: string): { tong: number; daThu: number; daTraLai: number; conLai: number } {
  const { p, daTraLai } = diTungDongSo(lines, benDat, congTyId, "vao_phieu");
  const tong = soDuCap(boNoPhanDinh(lines).filter((l) => l.kind === "MUA_GIA_DAI_LY" || l.kind === "PHI_DUA_DON"), benDat, congTyId);
  return { tong, daThu: tong + daTraLai - p, daTraLai, conLai: p };
}

interface PhanDong { vaoPhieu: number; vaoGiaVon: number; traTrucTiep: boolean }
/**
 * Phép đi từng dòng của `soSauChot`, dùng chung cho đơn cách cũ (`congTyTraDonCu`): `p`, `v`, `chia` như mô tả ở trên. `phanDu` = phần tiền trả không khớp số âm nào của Phiếu hay giá vốn:
 * đơn theo luật sổ mới cho vào Phiếu; đơn cách cũ để ngoài (có thể là trả khoản phân định — không được thành nợ của đối tác).
 */
function diTungDongSo(lines: readonly DongSauChot[], benDat: string, congTyId: string, phanDu: "vao_phieu" | "de_ngoai"): { p: number; daTraLai: number; chia: ReadonlyMap<string, PhanDong> } {
  let [p, v, daTraGiaVon, daTraLai] = [0, 0, 0, 0];
  const chia = new Map<string, PhanDong>();
  const ds = boNoPhanDinh(lines);
  for (const l of ds) {
    const so = soDuCap([l], benDat, congTyId);
    if (so === 0) continue;
    let [vaoPhieu, vaoGiaVon] = [so, 0];
    const goc = l.reversesLineId !== null ? chia.get(l.reversesLineId) : undefined;
    let traTrucTiep = l.kind === "SETTLEMENT" && l.postingKind === "SETTLEMENT" && so > 0;
    if (goc) {
      [vaoPhieu, vaoGiaVon, traTrucTiep] = [-goc.vaoPhieu, -goc.vaoGiaVon, goc.traTrucTiep];
    } else if (l.kind === "GIA_VON") {
      [vaoPhieu, vaoGiaVon] = [0, so];
    } else if (l.kind === "SETTLEMENT" && so > 0) {
      const buPhieu = Math.min(so, Math.max(0, -p));
      vaoGiaVon = Math.min(so - buPhieu, Math.max(0, -v));
      vaoPhieu = phanDu === "vao_phieu" ? so - vaoGiaVon : buPhieu;
    } else if (l.kind === "SETTLEMENT") {
      const nop = -so;
      const truNo = Math.min(nop, Math.max(0, p));
      const giaVon = Math.min(nop - truNo, l.postingKind === "ADJUSTMENT" ? Math.max(0, v, daTraGiaVon) : Math.max(0, v));
      [vaoPhieu, vaoGiaVon] = [giaVon - nop, -giaVon];
    }
    if (l.kind === "SETTLEMENT") daTraGiaVon += vaoGiaVon;
    if (traTrucTiep) daTraLai += vaoPhieu;
    p += vaoPhieu;
    v += vaoGiaVon;
    chia.set(l.id, { vaoPhieu, vaoGiaVon, traTrucTiep });
  }
  return { p, daTraLai, chia };
}

/**
 * ADR-0290 (chủ 26/12/2026 «ok», «sửa luôn»): tiền Tour Đảo đã trả lại bên đặt ở đơn theo CÁCH CŨ, ghi bằng lệnh «Công ty trả» hay bằng yêu cầu điều chỉnh loại «Quyết toán (nộp / trả)» chiều trả.
 * `null` = đơn không có lần nào (mọi số của Phiếu đi đúng đường cũ, không qua hàm này).
 *  - `daTraLai`: phần của các lần trả (đã trừ lần bị huỷ) bù vào số Tour Đảo nợ lại trên Phiếu.
 *  - `dong`: dòng sổ để tính Phiếu, đã BỎ phần quyết toán không thuộc Phiếu (giá vốn của bên đặt kiêm nhà cung cấp, khoản phân định) — kẻo trả giá vốn xong Phiếu đòi đối tác lần nữa.
 */
export function congTyTraDonCu<T extends LineRow>(dong: readonly T[], postingKind: (id: string) => string, benDat: string, congTyId: string): { daTraLai: number; dong: T[] } | null {
  const laLanTra = (l: LineRow): boolean => l.kind === "SETTLEMENT" && l.reversesLineId === null && l.debtorPartyId === benDat && l.creditorPartyId === congTyId;
  if (!dong.some(laLanTra)) return null;
  const { chia } = diTungDongSo(dong.map((l) => ({ ...l, postingKind: postingKind(l.id) })), benDat, congTyId, "de_ngoai");
  const vao = (l: LineRow): number => chia.get(l.id)?.vaoPhieu ?? 0;
  const lanTra = new Set(dong.filter(laLanTra).map((l) => l.id));
  return {
    daTraLai: dong.reduce((s, l) => s + (lanTra.has(l.id) || (l.reversesLineId !== null && lanTra.has(l.reversesLineId)) ? vao(l) : 0), 0),
    dong: dong.flatMap((l) => {
      if (l.kind !== "SETTLEMENT" || !chia.has(l.id) || Math.abs(vao(l)) === l.amount) return [l];
      return vao(l) === 0 ? [] : [{ ...l, amount: Math.abs(vao(l)) }];
    }),
  };
}
/**
 * ADR-0290: phần số dư sổ của bên đặt (dòng tiền khách, quyết toán, hoàn) mà công thức «Đã thu» KHÔNG đưa vào Công nợ còn lại. Công thức chỉ thấy hai thứ của bên đặt: tiền họ còn giữ, tối đa
 * bằng tổng khoản thu gắn với họ, và phần nộp vượt (`nopVuotBenDat` = `phiDaNop` + `nopVuotGiu`). Tour Đảo trả lại họ, hoặc điều chỉnh có duyệt, làm sổ đổi mà không có khoản thu nào nên bị
 * mất. Đo thẳng hiệu «sổ − số công thức đã đưa vào» thay vì suy từ dấu của khoản nộp ròng: mốc bị mất tuỳ cả tiền họ đang giữ (lượt kiểm thứ hai 26/12/2026: suy theo mốc 0 làm Phiếu đòi thêm).
 * CHỈ dùng cho đơn đã có lần trả lại (`congTyTraDonCu` khác null); đơn khác giữ cách tính cũ kể cả khi điều chỉnh làm Phiếu lệch sổ.
 */
export function soCongThucKhongThay(i: VaoChuaVeCongTy, nopVuotBenDat: number): number {
  const k = khoanChuaVe(i);
  const so = soDuCap(k.linesDaTru.filter((l) => l.kind !== "PHI_DUA_DON"), i.nguoiLapPartyId, i.congTyId);
  const khoanThu = k.khoan.reduce((s, x) => s + (x.collectorPartyId === i.nguoiLapPartyId ? x.soTien : 0), 0);
  return so - (Math.min(khoanThu, Math.max(0, so)) - nopVuotBenDat);
}

const tenDichVu = (ds: readonly string[], neuRong: string): string => (ds.length > 0 ? ds.join(", ") : neuRong);
/**
 * Câu `terms_exceed_price` cho người KHÔNG được biết có giá vốn (sổ đại lý đợt 2 Task 9 — I-1 người kiểm Task 3+4; đặc tả P8): người không có ô `supply.terms.view`
 * (Bán hàng, HDV, Thực tập, Đối tác) và mọi tài khoản giữ quyền Đối tác (kể cả lai). Không nêu dịch vụ, không nêu «giá vốn».
 */
export const CAU_VUOT_CHUNG = "Đơn đang chờ Kế toán xem lại mức của một dịch vụ.";
/** M-5: đơn đổi (bị huỷ) giữa hai lần đọc của route ⇒ câu «tải lại», không phải câu «thiếu mức». */
export const CAU_DON_VUA_DOI = "Đơn vừa thay đổi — tải lại trang rồi thử lại.";
/**
 * Lý do giữ «Đã giao» của phần thương mại (câu lời thường cố định — task-3-brief; Hiến chương 5.7: nói rõ ai xử lý). DU / KHONG_NGUOI_HUONG ⇒ null.
 * `anGiaVon` (Task 9) = người xem không được biết có giá vốn ⇒ câu VUOT chung `CAU_VUOT_CHUNG`. Nơi gọi trong máy chủ luôn truyền (vắng chỉ ở bài luật cũ = câu đủ).
 */
export function lyDoGiuThuongMai(t: TinhTrangThuongMai, anGiaVon?: boolean): LyDoGiu | null {
  if (t.trangThai === "KHONG_DOC") return { ma: "stale", cau: CAU_DON_VUA_DOI, aiXuLy: "Văn phòng" };
  if (t.trangThai === "THIEU") {
    if (t.ma === "booker_not_beneficiary") {
      return { ma: "booker_not_beneficiary", cau: "Bên đặt của đơn không thuộc danh sách được hưởng hoa hồng — Văn phòng sửa bên đặt hoặc Kế toán bấm «Sửa hoa hồng, nhà cung cấp».", aiXuLy: "Văn phòng hoặc Kế toán" };
    }
    if (t.canChupBu) return { ma: "terms_missing", cau: "Đơn xác nhận trước khi có bảng mức, chưa chụp mức — Kế toán cài mức rồi bấm «Lấy hoa hồng theo bảng mức».", aiXuLy: "Kế toán" };
    return { ma: "terms_missing", cau: `Thiếu mức hoa hồng / nhà cung cấp cho ${tenDichVu(t.dichVu, "một dịch vụ của đơn")} — ${CAU_THIEU_MUC_DA_CHUP}.`, aiXuLy: "Kế toán" };
  }
  if (t.trangThai === "VUOT") {
    if (anGiaVon) return { ma: "terms_exceed_price", cau: CAU_VUOT_CHUNG, aiXuLy: "Kế toán" };
    return { ma: "terms_exceed_price", cau: `Mức hoa hồng / giá vốn cài cho ${tenDichVu(t.dichVu, "đơn này")} vượt giá bán — Kế toán xem lại.`, aiXuLy: "Kế toán" };
  }
  return null;
}

/**
 * Dịch lỗi lớp CSDL của phần thương mại (migration 0112) ra lời thường — cùng câu của `lyDoGiuThuongMai` khi có (Ruling ở sổ thi công). Lớp CSDL chỉ chạy khi lớp 1
 * (câu «Đã giao» của orders) bị vượt, nên không có tên dịch vụ: `delivered_terms` ⇒ câu `terms_missing` «cho một dịch vụ của đơn»; `commercial_exceeds_gross` ⇒ câu
 * `terms_exceed_price` «cho đơn này» (đúng chữ ADR-0079 điều 6). Ba lưới còn lại và chỉ mục một-dòng-mỗi-dịch-vụ báo MÃ sinh dòng sai (không phải cấu hình) ⇒ câu
 * chung, không lộ mã thô. Không phải lỗi thương mại ⇒ null.
 */
export function cauLoiCsdlThuongMai(e: unknown, anGiaVon?: boolean): string | null {
  const m = e instanceof Error ? e.message : String(e);
  if (/\bdelivered_terms:/.test(m)) return lyDoGiuThuongMai({ trangThai: "THIEU", ma: "terms_missing", dichVu: [], canChupBu: false })!.cau;
  // Task 9 (I-1 người kiểm Task 3+4): cùng câu chung với nhánh kiểm trước cho người không được biết có giá vốn — bề mặt thứ hai của câu VUOT.
  if (/\bcommercial_exceeds_gross:/.test(m)) return lyDoGiuThuongMai({ trangThai: "VUOT", dichVu: [] }, anGiaVon)!.cau;
  if (/\bcommercial_(service_required|wrong_direction|discount_mismatch):/.test(m) || /UNIQUE constraint failed: bil_debt_line\.posting_id, bil_debt_line\.order_service_id/.test(m)) {
    return "Số hoa hồng / giảm giá bên đặt chịu / giá vốn tính ra không khớp sổ — chưa ghi gì; báo người phụ trách hệ thống.";
  }
  return null;
}

/** Số dư từng bên với công ty chủ: dương = bên đó còn NỢ công ty; âm = công ty còn nợ bên đó (gộp mọi dòng kể cả đảo). */
/** ADR-0116: dòng nợ theo phân định là NỢ, không phải tiền đang giữ — không chặn Hoàn thành, không vào "đang giữ" của màn đơn. Vẫn ở Sổ của tôi và trả bằng lệnh nộp. */
export const boNoPhanDinh = <T extends { kind: DebtKind }>(lines: readonly T[]): T[] => lines.filter((l) => l.kind !== "ATTRIBUTION");

/**
 * ADR-0116 đ4 (I1 của lô ghi sổ): sau lô, đã thu ròng = phải thu hiện hành − số giảm trừ. Có tiền ra: trả ĐÚNG số giảm trừ, không vượt đã thu ròng, đơn phải đang khớp. Không tiền ra: khoản thu sau
 * lô (`daThuSauThay` khi lô kèm sửa khoản thu, ngược lại số hiện tại) phải đã đúng thực tế, nếu không từ chối.
 */
/** Chủ quyết 2026-11-02: ca khách chưa trả đồng nào (giảm trừ toàn bộ phải thu mà sổ đang ghi đã thu) CHƯA mở trên Nền tảng; BACKLOG `BL-PD-T4-TOAN-PHAN`. */
export const CAU_KHACH_CHUA_TRA_DONG_NAO = "Khách chưa trả đồng nào cho đơn này thì Nền tảng chưa ghi được: lệnh sửa khoản thu phải còn ít nhất một khoản thu. Hãy xử lý ca này ngoài Nền tảng và báo Quản trị hệ thống.";
export function kiemLoPhanDinh(i: { soTien: number; phaiThuHienHanh: number; daThu: number; coTienRa: boolean; daThuSauThay: number | null }): { ok: true } | { ok: false; ma: string; cau: string } {
  if (i.soTien > i.phaiThuHienHanh) return { ok: false, ma: "attribution_over_due", cau: `Giảm trừ cộng dồn vượt phải thu của đơn (còn ${dong(i.phaiThuHienHanh)}).` };
  const sau = i.phaiThuHienHanh - i.soTien;
  if (i.coTienRa) {
    if (i.soTien > i.daThu) return { ok: false, ma: "refund_exceeds_paid", cau: `Số trả khách vượt số khách đã trả cho đơn (${dong(i.daThu)}).` };
    if (i.daThu !== i.phaiThuHienHanh) return { ok: false, ma: "attribution_i1", cau: `Đơn đang lệch: đã thu ${dong(i.daThu)}, phải thu ${dong(i.phaiThuHienHanh)} — sửa khoản thu trước.` };
    return { ok: true };
  }
  const daThuSau = i.daThuSauThay ?? i.daThu;
  if (daThuSau !== sau) return { ok: false, ma: "attribution_i1", cau: `Sửa khoản thu trước: sau lần ghi số đã thu (${dong(daThuSau)}) phải bằng ${dong(sau)}. Khách thật sự chưa trả thì sổ phải ghi đúng số khách đã trả.` };
  return { ok: true };
}

/**
 * ADR-0116 (kiểm độc lập, R-BIL-13): phần bên chịu ĐÃ NỘP vào khoản phân định trên một đơn = tiền nộp ròng vượt tiền mặt đang giữ. Khác 0 ⇒ không đổi bên chịu, không huỷ khoản, vì dòng ngược sẽ làm số dư âm.
 * Lớp CSDL cùng công thức: trigger `bil_attribution_da_nop`.
 */
export function soDaNopKhoanPhanDinh(lines: readonly Pick<LineRow, "kind" | "debtorPartyId" | "creditorPartyId" | "amount">[], ben: string, chu: string): number {
  const nop = -soDuCap(lines.filter((l) => l.kind === "SETTLEMENT"), ben, chu);
  return Math.min(Math.max(0, nop), Math.max(0, -soDuGiuHo(lines, ben, chu)));
}
export const CAU_DA_NOP_PHAN_DINH = "Bên chịu đã nộp tiền cho khoản này nên không đổi bên chịu hay huỷ khoản được trên Nền tảng. Cần xử lý thì báo Quản trị hệ thống.";
export const CAU_TU_NOP_PHAN_DINH = "Đây là khoản chính bạn phải chịu. Nhờ người khác ghi lần nộp này.";

/**
 * MỘT phép tách số dư của một bên trên MỘT đơn: `giuHo` = dòng HELD + SETTLEMENT + REFUND, `nop` = riêng SETTLEMENT (âm khi đã nộp), `khac` = dòng thương mại (hoa hồng, giá vốn: công ty nợ bên đó), `khoan` = dòng phân định.
 * CHỈ tiền nộp vượt tiền đang giữ mới trừ vào khoản (cùng công thức `soDaNopKhoanPhanDinh`): công ty còn nợ hoa hồng, giá vốn không làm khoản của T8, T9 biến mất. Tổng bốn số luôn = dangGiu + phaiNop.
 */
export function tachKhoanPhanDinh(d: { giuHo: number; nop: number; khac: number; khoan: number }): { dangGiu: number; phaiNop: number } {
  const daNop = Math.min(Math.max(0, -d.nop), Math.max(0, -d.giuHo));
  const phaiNop = Math.max(0, d.khoan - daNop);
  return { dangGiu: d.giuHo + d.khac + d.khoan - phaiNop, phaiNop };
}
/** Cộng một dòng vào bốn số của `tachKhoanPhanDinh`. Vắng `kind` ⇒ dòng khác. */
export function congVaoTach(d: { giuHo: number; nop: number; khac: number; khoan: number }, kind: string | undefined, so: number): void {
  if (kind === "ATTRIBUTION") d.khoan += so;
  else if ((LOAI_DONG_GIU_HO as readonly string[]).includes(kind ?? "")) {
    d.giuHo += so;
    if (kind === "SETTLEMENT") d.nop += so;
  } else d.khac += so;
}

export function soDuTheoBen(lines: readonly Pick<LineRow, "debtorPartyId" | "creditorPartyId" | "amount">[], congTyId: string): Map<string, number> {
  const out = new Map<string, number>();
  const cong = (ben: string, so: number) => out.set(ben, (out.get(ben) ?? 0) + so);
  for (const l of lines) {
    if (l.creditorPartyId === congTyId) cong(l.debtorPartyId, l.amount);
    else if (l.debtorPartyId === congTyId) cong(l.creditorPartyId, -l.amount);
  }
  return out;
}

/**
 * Chi tiết MỘT bên của màn «Sổ công nợ» (bản vẽ 2a): cộng từng dòng sổ theo đơn — CHỈ dòng giữa bên và công ty chủ (cùng bộ lọc với `soDuTheoBen` và view số dư),
 * dương ⇒ nhóm «bên này đang giữ», âm ⇒ nhóm «công ty nợ bên này» (số tiền trả về luôn dương), đơn cộng ra 0 bị bỏ. `congCacDon` = X − Y. Thứ tự: số tiền lớn trước,
 * rồi mã đơn. Không I/O; số dư so sánh (`lech`) do nơi gọi đưa từ nguồn KHÁC (view) để cờ lệch có nghĩa.
 * ADR-0281 Đ3 (chủ duyệt 22/12/2026): `nopTruoc` (khoản nộp trước chờ chốt theo đơn — `nopTruocTheoDon`) tách khỏi «công ty nợ bên này» thành nhóm riêng «Đối tác nộp trước»;
 * phần công ty nợ thật của cùng đơn (nếu còn) vẫn ở nhóm «công ty nợ». `congCacDon` = X − Y + Z − W (W = tổng nhóm nộp trước) — bỏ W thì mọi bên có khoản này bị báo lệch.
 * ADR-0283 Đ11: `donMoi` = các đơn luật sổ mới mà bên này là phía đối tác — chia theo `phanLoaiSoMoi`, số dương sang nhóm riêng «Đối tác nợ theo sổ» (V); `congCacDon` cộng thêm V.
 */
export interface DongCuaBen { orderId: string | null; maDon: string | null; ngay: string; debtorPartyId: string; creditorPartyId: string; amount: number; kind?: string }
export interface DonCuaBen { orderId: string | null; maDon: string | null; ngayGanNhat: string; soTien: number }
export function nhomDonCuaBen(lines: readonly DongCuaBen[], partyId: string, congTyId: string, nopTruocDon: ReadonlyMap<string, number> = new Map(), donMoi: ReadonlyMap<string, { daHuy: boolean; daChot: boolean }> = new Map()): { dangGiu: DonCuaBen[]; congTyNo: DonCuaBen[]; phanDinh: DonCuaBen[]; nopTruoc: DonCuaBen[]; noTheoSo: DonCuaBen[]; x: number; y: number; z: number; w: number; v: number } {
  const theoDon = new Map<string, { orderId: string | null; maDon: string | null; ngay: string; tach: { giuHo: number; nop: number; khac: number; khoan: number } }>();
  for (const l of lines) {
    const so = l.debtorPartyId === partyId && l.creditorPartyId === congTyId ? l.amount : l.creditorPartyId === partyId && l.debtorPartyId === congTyId ? -l.amount : 0;
    if (so === 0) continue;
    const k = l.orderId ?? "";
    const cu = theoDon.get(k);
    const d = cu ?? { orderId: l.orderId, maDon: l.maDon, ngay: l.ngay, tach: { giuHo: 0, nop: 0, khac: 0, khoan: 0 } };
    congVaoTach(d.tach, l.kind, so);
    if (l.ngay > d.ngay) d.ngay = l.ngay;
    theoDon.set(k, d);
  }
  const dangGiu: DonCuaBen[] = [];
  const phanDinh: DonCuaBen[] = [];
  const congTyNo: DonCuaBen[] = [];
  const nopTruoc: DonCuaBen[] = [];
  const noTheoSo: DonCuaBen[] = [];
  for (const d of theoDon.values()) {
    const t = tachKhoanPhanDinh(d.tach);
    if (t.phaiNop > 0) phanDinh.push({ orderId: d.orderId, maDon: d.maDon, ngayGanNhat: d.ngay, soTien: t.phaiNop });
    const moi = d.orderId ? donMoi.get(d.orderId) : undefined;
    if (moi) {
      const l = phanLoaiSoMoi({ so: t.dangGiu, ...moi });
      for (const [ds, soTien] of [[noTheoSo, l.noTheoSo], [nopTruoc, l.nopTruoc], [congTyNo, l.congTyNo]] as const) if (soTien > 0) ds.push({ orderId: d.orderId, maDon: d.maDon, ngayGanNhat: d.ngay, soTien });
      continue;
    }
    // Khoản nộp trước chỉ có khi sổ ghi công ty nợ bên này ở đơn (Đ1: ≤ số công ty đang nợ) ⇒ kẹp theo phần «công ty nợ» của đơn, không bao giờ làm đơn đổi sang «đang giữ».
    const nt = Math.min(d.orderId ? nopTruocDon.get(d.orderId) ?? 0 : 0, Math.max(0, -t.dangGiu));
    if (nt > 0) nopTruoc.push({ orderId: d.orderId, maDon: d.maDon, ngayGanNhat: d.ngay, soTien: nt });
    const con = t.dangGiu + nt;
    if (con === 0) continue;
    (con > 0 ? dangGiu : congTyNo).push({ orderId: d.orderId, maDon: d.maDon, ngayGanNhat: d.ngay, soTien: Math.abs(con) });
  }
  const xep = (a: DonCuaBen, b: DonCuaBen) => b.soTien - a.soTien || String(a.maDon ?? "").localeCompare(String(b.maDon ?? ""));
  dangGiu.sort(xep);
  congTyNo.sort(xep);
  phanDinh.sort(xep);
  nopTruoc.sort(xep);
  noTheoSo.sort(xep);
  const cong = (ds: DonCuaBen[]) => ds.reduce((t, d) => t + d.soTien, 0);
  return { dangGiu, congTyNo, phanDinh, nopTruoc, noTheoSo, x: cong(dangGiu), y: cong(congTyNo), z: cong(phanDinh), w: cong(nopTruoc), v: cong(noTheoSo) };
}

/** 1000000 → "1.000.000 ₫" (không phụ thuộc bảng ngôn ngữ của máy chạy). */
export const dong = (n: number): string => `${String(Math.trunc(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ".")} ₫`;
const ngayVn = (iso: string): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/** Ai phải xử lý (Hiến chương 5.7 — giữ đối tượng khi thiếu điều kiện: nói rõ lý do + ai làm tiếp). */
/** «Văn phòng hoặc Kế toán»: lý do `booker_not_beneficiary` — Văn phòng sửa bên đặt, hoặc Kế toán ghi mức tay (ADR-0079 điều 1; đặc tả P1). */
/** «Đối tác, Kế toán»: đơn của đối tác bị chặn vì Công nợ còn lại > 0 — đối tác nộp tiền, Kế toán xác nhận (ADR-0280 Đ1 mục 5, chủ duyệt theo cột «Khuyến nghị» 22/12/2026). */
/** «Hướng dẫn viên hoặc Người lập đơn»: còn phải thu hộ (ADR-0283 Đ6) — thu nốt, hoặc hạ số nhờ thu hộ. */
export type AiXuLy = "Hướng dẫn viên hoặc Người lập đơn" | "Kế toán" | "Hướng dẫn viên" | "Người lập đơn" | "Văn phòng" | "Văn phòng hoặc Kế toán" | "Đối tác, Kế toán";
export type MaLyDo =
  | "not_confirmed" | "cancelled" | "already_delivered" | "missing_date" | "before_departure" | "terms_missing" | "booker_not_beneficiary" | "terms_exceed_price"
  | "unknown_collector" | "reconciling" | "underpaid" | "deposit_held" | "overpaid" | "stale"
  | "beneficiary_mismatch" | "remittance_pending" | "receipt_uncounted" | "ledger_mismatch" | "collect_pending"; // năm mã chỉ ở đơn theo luật sổ mới (ADR-0283 Đ6, Đ12)
export interface LyDoGiu {
  ma: MaLyDo;
  cau: string;
  aiXuLy: AiXuLy;
}

/**
 * Vì sao đơn CHƯA bấm "Đã giao – đã thu đủ" được (ADR-0025 điều 3; NT-F6c; ADR-0079 điều 1) — lý do ĐẦU TIÊN theo thứ tự cố định, hoặc null khi đủ điều kiện.
 * Lý do phần thương mại (`terms_missing` / `booker_not_beneficiary` / `terms_exceed_price` — thay `booker_partner` của lượt 1) đứng sau "chưa tới ngày đi", trước
 * "đang đối chiếu". Máy chủ vẫn kiểm lại TRONG lô (câu `orders` + trigger billing) — hàm này để trả câu dễ hiểu và để màn đơn hiện "đang giữ vì…" (NT-F11).
 */
/** Câu giữ «Đối tác đã trả đủ» của đơn Trả sau còn cọc ở tay đối tác (chủ dự án 12/11). Tên khoản theo bảng tham chiếu: «Khách đặt cọc cho đối tác». */
export const CAU_COC_CHUA_NOP = (soTien: number): string =>
  `Còn ${dong(soTien)} tiền khách đặt cọc cho đối tác chưa nộp về Công ty — đối tác nộp xong mới bấm Xác nhận đối tác đã trả đủ được.`;

/** Đơn Trả sau còn bấm «Đối tác đã trả đủ» được mà KHÔNG tính được số cọc (`cocConGiu` vắng) ⇒ route trả 503, không đoán «hết cọc» (chủ dự án 12/11). */
export function khongTinhDuocCoc(traSau: { cocConGiu?: number } | null, info: { status: string; deliveredAt: string | null }): boolean {
  return traSau !== null && traSau.cocConGiu === undefined && info.status === "confirmed" && info.deliveredAt === null;
}

/** Bản chụp ghi hoa hồng cho bên khác bên đặt (chữ chủ duyệt, ADR-0283 Đ12). */
export const CAU_BEN_HUONG_KHAC = "Hoa hồng của đơn đang ghi cho bên khác bên đặt — Kế toán lấy lại hoa hồng theo bảng mức.";

export function lyDoChuaGiaoDuoc(input: {
  status: "draft" | "confirmed" | "cancelled";
  deliveredAt: string | null;
  homNay: string;
  /** Ngày đi của từng dịch vụ (null = chưa có ngày). */
  ngayDi: readonly (string | null)[];
  /** Tên dịch vụ thiếu ngày đi (để câu báo). */
  dichVuThieuNgay: readonly string[];
  /** Phần thương mại của đơn (`tinhTrangThuongMai`) — thiếu bản chụp / thiếu mức / vượt giá bán ⇒ giữ. */
  thuongMai: TinhTrangThuongMai;
  /** Task 9: người xem / người bấm không được biết có giá vốn (không `supply.terms.view`, hoặc giữ quyền Đối tác) ⇒ câu VUOT chung. */
  anGiaVon: boolean;
  /** Số khoản ĐANG ĐỐI CHIẾU của đơn (ADR-0120 Điều 1.2; ADR-0132) — còn khoản thì chưa "Đã giao" được. */
  soKhoanDoiChieu: number;
  /** Cụm lời thường của từng khoản đang đối chiếu (`cumDoiChieu`). Vắng, hoặc mọi khoản là «Công ty thu» ⇒ câu cũ của ADR-0120 giữ nguyên chữ. */
  cumDoiChieu?: readonly string[];
  /** ADR-0168 Đ3 mục 2: đơn Trả sau — còn nợ thì cùng mã `underpaid` nhưng câu khác và Kế toán xử lý. Vắng / false = đơn Trả trước, giữ nguyên chữ. */
  traSau?: boolean;
  /** Chủ dự án 12/11 «Chặn tới khi nộp» (ADR-0173 Đ3.1 áp cho ô cọc của ADR-0197): đơn Trả sau còn tiền khách đặt cọc ở tay đối tác (`cocConGiu` của `traSauCuaDon`)
   *  thì chưa «Đối tác đã trả đủ» — hoa hồng không vào sổ, không cấn trừ trước khi cọc về Công ty. Chỉ xét khi `traSau`; vắng = 0. */
  cocConGiu?: number;
  /**
   * ADR-0279 Đ1 mục 2: Công nợ còn lại của ĐƠN ĐẠI LÝ với Tour Đảo — số của hàm «Công nợ đại lý» (ADR-0182 Đ1 mục 9), nơi gọi đọc sát trước lô; âm = Tour Đảo nợ lại đại lý.
   * Có số ⇒ điều kiện tiền là số này (> 0 chặn, ≤ 0 qua), KHÔNG so giá bán lẻ (ADR-0280 Đ1 mục 3: bất kể sổ bán lẻ đã ghi đủ hay chưa). Vắng / null ⇒ luật cũ: đơn không phải
   * đơn đại lý và hai nhóm của ADR-0280 Đ1 mục 9 (`theoCongNoDaiLy` trả null). Lệnh kèm khoản thu của người bấm ở đơn đi luật công nợ bị từ chối ở nơi gọi (`daGiao`, ADR-0280 Đ1 mục 4).
   */
  congNoDaiLy?: number | null;
  /**
   * ADR-0283 Đ6, Đ12 — CHỈ ở đơn theo luật sổ mới (vắng = luật cũ, không đổi gì): bản chụp ghi bên hưởng khác bên đặt; khoản thu chưa vào «Đã thu»; sổ lệch Phiếu (`ChotLuatMoi`); `canThu` =
   * số còn phải thu hộ R do gốc lắp ráp tiêm (billing không đọc hai số của khách; null = không đọc được ⇒ giữ, không đoán). Có trường này thì bỏ hai điều kiện thuộc tiền của khách («cọc
   * trả sau còn ở tay đối tác», «khách trả dư»). Thứ tự: R đứng CUỐI, sau «đối tác còn nợ».
   */
  luatMoi?: { benHuongKhac: boolean; /** Tổng khoản nộp của đối tác còn chờ Kế toán (Đ6 «không còn khoản chờ Kế toán xác nhận»; điều phối chốt 26/12/2026). */ nopCho: number; chuaTinh: number; soLech: number; canThu: number | null };
  so: SoTienDon;
}): LyDoGiu | null {
  if (input.deliveredAt) return { ma: "already_delivered", cau: "Đơn đã ở bước Đối tác đã trả đủ.", aiXuLy: "Văn phòng" };
  if (input.status === "cancelled") return { ma: "cancelled", cau: "Đơn đã huỷ.", aiXuLy: "Văn phòng" };
  if (input.status !== "confirmed") return { ma: "not_confirmed", cau: "Đơn chưa xác nhận — xác nhận đơn trước.", aiXuLy: "Người lập đơn" };
  if (input.dichVuThieuNgay.length > 0 || input.ngayDi.length === 0 || input.ngayDi.some((d) => d === null)) {
    const ten = input.dichVuThieuNgay.length ? `Dịch vụ ${input.dichVuThieuNgay.join(", ")}` : "Có dịch vụ";
    return { ma: "missing_date", cau: `${ten} chưa có ngày đi — sửa đơn trước.`, aiXuLy: "Người lập đơn" };
  }
  const muonNhat = [...(input.ngayDi as string[])].sort().at(-1)!;
  if (input.homNay < muonNhat) {
    return { ma: "before_departure", cau: `Chưa tới ngày đi (${ngayVn(muonNhat)}). Từ ngày đi trở đi mới bấm được «Xác nhận đối tác đã trả đủ».`, aiXuLy: "Hướng dẫn viên" };
  }
  const thuongMai = lyDoGiuThuongMai(input.thuongMai, input.anGiaVon);
  if (thuongMai) return thuongMai;
  const moi = input.luatMoi;
  if (moi?.benHuongKhac) return { ma: "beneficiary_mismatch", cau: CAU_BEN_HUONG_KHAC, aiXuLy: "Kế toán" };
  if (input.soKhoanDoiChieu > 0) {
    const cum = [...new Set(input.cumDoiChieu ?? [])];
    if (cum.length > 0 && cum.some((c) => c !== cumDoiChieu({ collectorRole: "COMPANY", ten: null, anTen: true }))) {
      return { ma: "reconciling", cau: `Còn khoản ${cum.join(", ")} đang chờ Kế toán xác nhận — Kế toán xác nhận xong mới bấm Xác nhận đối tác đã trả đủ được.`, aiXuLy: "Kế toán" };
    }
    return { ma: "reconciling", cau: "Còn khoản chuyển khoản “Công ty thu” đang chờ Kế toán đối chiếu — Kế toán bấm “Xác nhận đã nhận” rồi mới bấm Xác nhận đối tác đã trả đủ được.", aiXuLy: "Kế toán" };
  }
  if (moi && moi.nopCho > 0) return { ma: "remittance_pending", cau: CHU_SO_MOI.chotConKhoanNop(dong(moi.nopCho)), aiXuLy: "Kế toán" };
  if (input.so.chuaRo > 0) {
    return { ma: "unknown_collector", cau: "Còn tiền trả trước chưa rõ người thu tiền — Kế toán xác nhận lại người thu tiền trước.", aiXuLy: "Kế toán" };
  }
  if (moi && moi.chuaTinh !== 0) return { ma: "receipt_uncounted", cau: CHU_SO_MOI.chotConKhoanChuaTinh(dong(Math.abs(moi.chuaTinh))), aiXuLy: "Kế toán" };
  if (moi && moi.soLech !== 0) return { ma: "ledger_mismatch", cau: CHU_SO_MOI.chotSoLech(dong(Math.abs(moi.soLech))), aiXuLy: "Kế toán" };
  if (input.congNoDaiLy !== undefined && input.congNoDaiLy !== null) {
    // ADR-0279 Đ1 mục 2, làm rõ và siết bởi ADR-0280 Đ1 mục 3 (chủ duyệt 22/12/2026; lời chủ: «hệ thống chỉ theo dõi công nợ giữa đại lý và công ty Tour đảo, không theo dõi công nợ
    // giữa khách lẻ và đại lý»): đơn đi luật công nợ CHỈ xét Công nợ còn lại. > 0 thì chặn, bất kể sổ bán lẻ (`so.conLai`) đã ghi đủ hay chưa; ≤ 0 thì không chặn vì tiền (phần bán
    // lẻ còn thiếu do máy tự ghi trong lô, `daGiao`). Câu giữ nguyên chữ đã duyệt ở ADR-0279; «Ai xử lý» ghi cả Đối tác lẫn Kế toán (ADR-0280 Đ1 mục 5).
    if (input.congNoDaiLy > 0) return { ma: "underpaid", cau: cauDoiTacConNo(dong(input.congNoDaiLy)), aiXuLy: "Đối tác, Kế toán" };
  } else if (input.so.conLai > 0 && input.traSau) {
    return { ma: "underpaid", cau: cauChoDoiTacThanhToan(input.so.conLai), aiXuLy: "Kế toán" };
  } else if (input.so.conLai > 0) {
    return { ma: "underpaid", cau: `Còn thiếu ${dong(input.so.conLai)} — ghi thêm khoản thu hoặc sửa đơn trước.`, aiXuLy: "Hướng dẫn viên" };
  }
  if (moi) {
    if (moi.canThu === null) return { ma: "stale", cau: CHU_SO_MOI.suaTienKhachChuaDocTien, aiXuLy: "Văn phòng" };
    return moi.canThu > 0 ? { ma: "collect_pending", cau: CHU_SO_MOI.chotConThuHo(dong(moi.canThu)), aiXuLy: "Hướng dẫn viên hoặc Người lập đơn" } : null;
  }
  if (input.traSau && (input.cocConGiu ?? 0) > 0) {
    return { ma: "deposit_held", cau: CAU_COC_CHUA_NOP(input.cocConGiu!), aiXuLy: "Kế toán" };
  }
  if (input.so.du > 0) return { ma: "overpaid", cau: `Khách đã trả dư ${dong(input.so.du)} — chờ Kế toán hoàn.`, aiXuLy: "Kế toán" };
  return null;
}

/**
 * ADR-0279 Đ1 mục 4: phần chênh X máy tự ghi ở bước «Đối tác đã trả đủ» = phải thu bán lẻ còn lại, CHỈ khi đơn đi luật «theo Công nợ còn lại» (`congNoDaiLy` có số). Luật cũ ⇒ 0.
 * Hàm này KHÔNG tự kiểm «Công nợ còn lại ≤ 0»: điều kiện đó có đúng MỘT chỗ (`lyDoChuaGiaoDuoc`); nơi gọi chỉ dùng X sau khi hàm đó trả null.
 */
export const phanMayGhi = (input: { congNoDaiLy: number | null | undefined; so: Pick<SoTienDon, "conLai"> }): number =>
  input.congNoDaiLy === undefined || input.congNoDaiLy === null ? 0 : Math.max(0, input.so.conLai);

/** Số của phiếu công nợ MỘT đơn đại lý (hàm «Công nợ đại lý», ADR-0182 Đ1 mục 9) mà route đọc rồi truyền xuống luật của bước «Đối tác đã trả đủ». */
export interface PhieuDaiLyCuaDon { conLai: number; bookerPartyId: string | null; /** Chỉ đơn theo luật sổ mới chưa qua bước chốt. */ chot?: ChotLuatMoi }

/**
 * ADR-0279 Đ1 mục 1, 4 — đơn này có đi luật «theo Công nợ còn lại» ở bước «Đối tác đã trả đủ» không; có thì trả Công nợ còn lại và bên đặt (người thu của khoản máy ghi). MỘT vị từ cho
 * trang đơn (`tienCuaDon`) và lệnh bấm (`daGiao`). null ⇒ luật cũ (so giá bán lẻ), máy không ghi gì:
 *  - không phải đơn đại lý (`phieu` null — hàm «Công nợ đại lý» quyết, ADR-0182 Đ1 mục 1);
 *  - đơn không có bên đặt được hưởng theo bản chụp, hoặc bên đó khác bên đặt của đơn (không đoán ai giữ hộ);
 *  - đơn mang dấu Tắt của ADR-0178 mà người lập KHÔNG phải bên đặt: ADR-0279 Đ1 mục 6 miễn cổng máy chủ cho khoản máy ghi, nhưng trigger `bil_receipt_partner_channel` (0144) vẫn
 *    chặn đúng khoản đó và ADR cấm đổi lớp CSDL (Đ1 mục 8) ⇒ máy không ghi được, đơn giữ luật cũ. Đã trình chủ (sổ điều phối ADR-0279, mục «Câu hỏi cho chủ»).
 * ADR-0283 Đ12: đơn theo luật sổ MỚI (`soLuongA`) LUÔN theo công nợ đại lý — không hỏi bản chụp, không hỏi kênh thu; dấu đặt ở ĐÂY để trang đơn, ô tổng Trang chủ, bước chốt và khoản nộp cùng đổi.
 * ADR-0280 Đ1 mục 1, 9: các trường hợp null ở trên là ĐÚNG hai nhóm đơn còn đi luật bán lẻ (cộng đơn không phải đơn đại lý). Hàm này không còn loại trừ lệnh kèm khoản thu:
 * nơi gọi (`daGiao`) hỏi hàm này cả khi lệnh có kèm khoản thu, và từ chối lệnh đó nếu đơn đi luật công nợ (ADR-0280 Đ1 mục 4).
 */
export function theoCongNoDaiLy(input: { phieu: PhieuDaiLyCuaDon | null; phan: PhanChoNguoiThu | null; kenh: { dau: 0 | 1 | null; nguoiLap: string | null } | undefined; soLuongA: boolean }): { congNo: number; benDat: string } | null {
  if (!input.phieu) return null;
  if (input.soLuongA) return input.phieu.bookerPartyId === null ? null : { congNo: input.phieu.conLai, benDat: input.phieu.bookerPartyId };
  const benDat = benDatHuong(input.phan);
  if (!benDat || benDat !== input.phieu.bookerPartyId) return null;
  if (input.kenh && !nguoiThuHopLeKenhTat({ dauDon: input.kenh.dau, nguoiLapPartyId: input.kenh.nguoiLap, collectorPartyId: benDat }).ok) return null;
  return { congNo: input.phieu.conLai, benDat };
}

export type MaLyDoHoanThanh = "not_delivered" | "already_completed" | "unsettled" | "due_mismatch";
/**
 * Người xem câu «còn người chưa nộp» thấy tới đâu (sổ đại lý đợt 2 Task 9; đặc tả P8; ADR-0081 điều 4):
 *  - `du` — Kế toán / Toàn quyền / Quản trị (có `supply.terms.view`, không giữ quyền Đối tác): mọi tên, mọi số;
 *  - `doiTac` — tài khoản giữ quyền Đối tác (kể cả lai): chỉ dòng của CHÍNH hồ sơ mình; bên khác gộp thành «còn khoản của bên khác — Kế toán xử lý» (không tên, không số);
 *  - `anNhaCungCap` — người không có `supply.terms.view` (Bán hàng, HDV, Thực tập): số dư của nhà cung cấp (suy ra được giá vốn) gộp thành `CAU_NCC_CHUNG`.
 */
export type CheSoDu = { kieu: "du" } | { kieu: "doiTac"; partyId: string | null } | { kieu: "anNhaCungCap"; nhaCungCap: ReadonlySet<string> };
export const CAU_NCC_CHUNG = "còn khoản giữa công ty và nhà cung cấp — Kế toán xử lý";
export const CAU_BEN_KHAC = "còn khoản của bên khác — Kế toán xử lý";
/**
 * Nhà cung cấp của đơn theo SỔ (không cần bản chụp — sau «Đã giao» route không đọc phần thương mại): bên có dòng `GIA_VON` của đơn, hoặc người thu vai `SUPPLIER`.
 */
export function nhaCungCapTheoSo(lines: readonly Pick<LineRow, "kind" | "creditorPartyId">[], receipts: readonly Pick<ReceiptRow, "collectorRole" | "collectorPartyId">[]): Set<string> {
  const out = new Set<string>();
  for (const l of lines) if (l.kind === "GIA_VON") out.add(l.creditorPartyId);
  for (const r of receipts) if (r.collectorRole === "SUPPLIER" && r.collectorPartyId) out.add(r.collectorPartyId);
  return out;
}
/** Vì sao chưa "Hoàn thành" được (ADR-0025 điều 7): chưa Đã giao, đã Hoàn thành, hoặc còn bên nợ công ty. `tenBen` đổi id hồ sơ → tên (không SĐT). */
export function lyDoChuaHoanThanh(input: {
  deliveredAt: string | null;
  completedAt: string | null;
  soDu: ReadonlyMap<string, number>;
  tenBen: (partyId: string) => string;
  /** ADR-0088 đ1, đ5: đã thu ròng hiện tại và phải thu lúc Đã giao (bản chụp phiếu DELIVERED; null = chưa có phiếu). */
  daThu: number;
  phaiThuLucGiao: number | null;
  /** Task 9: người xem thấy tới đâu. Nơi gọi trong máy chủ luôn truyền (vắng chỉ ở bài luật cũ = thấy đủ). */
  che?: CheSoDu;
}): { ma: MaLyDoHoanThanh; cau: string; aiXuLy: AiXuLy } | null {
  if (!input.deliveredAt) return { ma: "not_delivered", cau: "Đơn chưa tới bước Đối tác đã trả đủ.", aiXuLy: "Hướng dẫn viên" };
  if (input.completedAt) return { ma: "already_completed", cau: "Đơn đã Hoàn thành.", aiXuLy: "Kế toán" };
  const no = [...input.soDu.entries()].filter(([, so]) => so > 0);
  if (no.length > 0) {
    const che = input.che ?? { kieu: "du" };
    const thay = no.filter(([ben]) => (che.kieu === "du" ? true : che.kieu === "doiTac" ? ben === che.partyId : !che.nhaCungCap.has(ben)));
    const ds = thay.map(([ben, so]) => `${input.tenBen(ben)} còn ${dong(so)} chưa nộp`).join("; ");
    if (thay.length === no.length) return { ma: "unsettled", cau: `Còn người chưa nộp tiền về công ty: ${ds} — ghi nộp tiền / xác nhận công ty đã nhận trước.`, aiXuLy: "Kế toán" };
    const duoi = che.kieu === "doiTac" ? CAU_BEN_KHAC : CAU_NCC_CHUNG;
    return { ma: "unsettled", cau: thay.length > 0 ? `Còn người chưa nộp tiền về công ty: ${ds}; ${duoi}.` : `Chưa Hoàn thành được: ${duoi}.`, aiXuLy: "Kế toán" };
  }
  if (input.phaiThuLucGiao !== null && input.daThu !== input.phaiThuLucGiao) {
    return {
      ma: "due_mismatch", aiXuLy: "Kế toán",
      cau: `Số đã thu (${dong(input.daThu)}) khác phải thu lúc xác nhận đối tác đã trả đủ (${dong(input.phaiThuLucGiao)}) — Kế toán dùng “Sửa khoản thu đã ghi” trước khi Hoàn thành.`,
    };
  }
  return null;
}

/**
 * Ngày phát sinh (Hiến chương 5.14): mặc định hôm nay giờ VN; chỉ Kế toán/Toàn quyền chọn ngày khác (NT-S8). Trả lỗi tiếng Việt nếu không được.
 * Ngày chọn thuộc tháng ĐÃ KHOÁ sổ (ADR-0080 D1) ⇒ lỗi kèm `khoa: true` (route đổi sang 409 `period_closed`); mặc định hôm nay không cần kiểm (tháng hiện tại không khoá được).
 */
export function ngayPhatSinh(input: { chon: unknown; homNay: string; laKeToan: boolean; kyDaKhoa: (ngay: string) => boolean }): { ok: true; value: string } | { ok: false; message: string; khoa?: true } {
  if (input.chon === undefined || input.chon === null || input.chon === "") return { ok: true, value: input.homNay };
  if (typeof input.chon !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(input.chon) || Number.isNaN(Date.parse(`${input.chon}T00:00:00Z`))) {
    return { ok: false, message: "Ngày phát sinh không hợp lệ." };
  }
  if (new Date(`${input.chon}T00:00:00Z`).toISOString().slice(0, 10) !== input.chon) return { ok: false, message: "Ngày phát sinh không hợp lệ." };
  if (input.chon !== input.homNay && !input.laKeToan) return { ok: false, message: "Chỉ Kế toán chọn được ngày phát sinh khác hôm nay." };
  if (input.chon > input.homNay) return { ok: false, message: "Ngày phát sinh không được sau hôm nay." };
  if (input.kyDaKhoa(input.chon)) return { ok: false, message: cauKyKhoa(kyCua(input.chon)), khoa: true };
  return { ok: true, value: input.chon };
}

/**
 * ADR-0226 (Việc 6, chủ chọn 6D): «Tour Đảo đã thu hộ tiền mặt» của MỘT đơn đại lý = Σ khoản thu của khách bằng TIỀN MẶT còn hiệu lực, do người phía Tour Đảo thu (vai Công ty hoặc nhân viên,
 * không phải bên đặt / quầy nhà cung cấp), không đang chờ Kế toán đối chiếu — tức phần tiền mặt nằm trong «Đã thu» của phiếu công nợ (nhân viên cầm hộ được tin như `soChuaVeCongTy`, ADR-0170 Đ2).
 * Luật thuần; chỉ để HIỂN THỊ, không vào số nợ (số nợ vẫn là `tinhConLai`). Kẹp trên bằng `daThu` của phiếu (người kiểm độc lập 21/11, mục Vừa): khoản khai / cọc còn ở tay người thu đã bị
 * trừ khỏi «Đã thu», nên thu hộ không bao giờ hiện lớn hơn số đã trừ vào nợ.
 * Bản vá L1 (24/12/2026): người phía đối tác mang vai nhân viên (`phiaDoiTac` — cùng vị từ với `soChuaVeCongTy`) KHÔNG phải «người phía Tour Đảo»: tiền họ thu rồi nộp là tiền đối tác
 * nộp, không phải Tour Đảo thu hộ.
 */
export function thuHoTienMat(i: { receipts: readonly (ReceiptRow & { method: string })[]; bookerPartyId: string | null; phiaDoiTac: PhiaDoiTac; choXacNhan: ReadonlySet<string>; daThu: number }): number {
  return Math.min(Math.max(0, i.daThu), hieuLuc(i.receipts)
    .filter((r) => r.kind === "CUSTOMER_PAYMENT" && r.method === "CASH" && (r.collectorRole === "COMPANY" || r.collectorRole === "STAFF") && !i.choXacNhan.has(r.id)
      && (r.collectorPartyId === null || (r.collectorPartyId !== i.bookerPartyId && !i.phiaDoiTac(r.collectorPartyId, r.id))))
    .reduce((s, r) => s + r.amount, 0));
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// ADR-0251 Q2: dòng «Phí đưa đón» (PHI_DUA_DON) — luật thuần của `phi-don-so.ts` (bên đặt nợ Công ty phí đưa đón của đơn dấu 1).
// ---------------------------------------------------------------------------------------------------------------------------------------------------
type DongPhi = Pick<LineRow, "kind" | "debtorPartyId" | "creditorPartyId" | "amount">;

/** Tổng ròng dòng PHI_DUA_DON của `partyId` với Công ty ở đơn: (bên đặt → Công ty) − (Công ty → bên đặt). */
export function phiTrenSo(lines: readonly DongPhi[], partyId: string, congTyId: string): number {
  return soDuCap(lines.filter((l) => l.kind === "PHI_DUA_DON"), partyId, congTyId);
}

/**
 * Luật thuần: các dòng phải ghi để mỗi hồ sơ có dòng phí với Công ty về đúng đích — `benDat` ⇒ `phiMoi`, mọi hồ sơ khác ⇒ 0. Thứ tự cố định: hồ sơ cũ (theo thứ tự xuất hiện trên sổ)
 * rồi bên đặt. Không dòng 0, không dòng âm.
 */
export function dongPhiCanGhi(lines: readonly DongPhi[], congTyId: string, benDat: string | null, phiMoi: number): { debtorPartyId: string; creditorPartyId: string; amount: number }[] {
  const ben: string[] = [];
  for (const l of lines) {
    if (l.kind !== "PHI_DUA_DON") continue;
    const p = l.debtorPartyId === congTyId ? l.creditorPartyId : l.creditorPartyId === congTyId ? l.debtorPartyId : null;
    if (p !== null && !ben.includes(p)) ben.push(p);
  }
  if (benDat !== null && !ben.includes(benDat)) ben.push(benDat);
  const out: { debtorPartyId: string; creditorPartyId: string; amount: number }[] = [];
  for (const p of ben) {
    const chenh = (p === benDat ? phiMoi : 0) - phiTrenSo(lines, p, congTyId);
    if (chenh > 0) out.push({ debtorPartyId: p, creditorPartyId: congTyId, amount: chenh });
    else if (chenh < 0) out.push({ debtorPartyId: congTyId, creditorPartyId: p, amount: -chenh });
  }
  return out;
}

/**
 * ADR-0251 Q3.1: phần bên đặt đã nộp cho dòng phí — khoản nộp trừ vào tiền khách bên đặt đang giữ trước, phần dư mới trừ vào phí, không vượt phí trên sổ.
 * `giuHo` = tổng dòng HELD ròng của bên đặt ở đơn (số khách đã trả bên đặt, TRƯỚC khi trừ khoản nộp); `daNop` = tổng dòng SETTLEMENT chiều nộp ròng.
 */
export function phiDaNop(i: { giuHo: number; daNop: number; phiTrenSo: number }): number {
  return Math.min(Math.max(0, i.phiTrenSo), Math.max(0, i.daNop - i.giuHo));
}

/**
 * ADR-0280 Đ3 mục 2 — loại (e) của «Đã thu»: phần khoản nộp của bên đặt VƯỢT số tiền khách họ đang giữ, SAU khi đã trừ phần nộp cho dòng phí (`phiDaNop`). Cùng ba số đầu vào với
 * `phiDaNop`, nên một đồng nộp chỉ rơi vào đúng MỘT chỗ: tiền đang giữ (vế gốc của `tinhConLai`, qua «còn giữ» giảm), phí (`phiDaNop`), hoặc phần dư ở đây.
 */
export function nopVuotGiu(i: { giuHo: number; daNop: number; phiTrenSo: number }): number {
  return Math.max(0, i.daNop - i.giuHo) - phiDaNop(i);
}

/**
 * ADR-0280 Đ2 mục 1 — loại (d) của «Đã thu»: tiền khách trả tại QUẦY NHÀ CUNG CẤP đã được Kế toán xác nhận («Bên kia đã nhận», ADR-0132; Kế toán ghi thẳng cũng là đã xác nhận).
 * `soChuaVeCongTy` coi phần quầy còn giữ là «chưa về công ty» (đúng cho cửa mở vé — ADR-0170 Đ2, hàm đó KHÔNG đổi); với công nợ của ĐỐI TÁC thì tiền đó không còn là nợ của đối
 * tác (chủ dự án 22/12/2026: «2 đúng»), nên hàm «Công nợ đại lý» cộng lại đúng phần đó. Tính bằng HIỆU của chính `soChuaVeCongTy` khi có và khi bỏ các khoản quầy đã xác nhận:
 * chỉ là phần quầy CÒN giữ theo sổ (phần quầy đã nộp về Công ty đã nằm ở vế gốc), không cộng trùng. Khoản quầy còn chờ xác nhận nằm ở `choXacNhan` — không vào đây.
 * Việc quầy nợ lại Tour Đảo vẫn nằm ở sổ của nhà cung cấp (Đ2 mục 3), hàm này không đụng.
 */
export function tienQuayDaXacNhan(i: VaoChuaVeCongTy): number {
  const cho = khoanChoXacNhan(i.receipts, i.lines, i.doiChieu);
  const quay = new Set(hieuLuc(i.receipts).filter((r) => r.kind === "CUSTOMER_PAYMENT" && r.collectorRole === "SUPPLIER" && !cho.has(r.id)).map((r) => r.id));
  if (quay.size === 0) return 0;
  const khongQuay = soChuaVeCongTy({ ...i, receipts: i.receipts.filter((r) => !quay.has(r.id)), khaiThem: i.khaiThem?.filter((k) => !quay.has(k.receiptId)) });
  return Math.max(0, soChuaVeCongTy(i).nguoiLapGiu - khongQuay.nguoiLapGiu);
}

/**
 * «Công nợ đại lý» (ADR-0182 Đ1 mục 9; ADR-0251 Q3.1; ADR-0280 Đ2 mục 1, Đ3 mục 2): Đã thu = tiền khách đã về Công ty + phần bên đặt đã nộp cho dòng phí
 * + (d) tiền quầy nhà cung cấp đã được Kế toán xác nhận (`tienQuayDaXacNhan`) + (e) phần bên đặt nộp vượt tiền đang giữ (`nopVuotGiu`). Vế gốc không âm (đơn theo luật sổ mới thì giữ dấu); Còn lại giữ dấu.
 */
export function tinhConLai(i: { tong: number; daThuRong: number; dangDoiChieu: number; conGiu: number; phiDaNop: number; quayDaXacNhan?: number; nopVuot?: number; soLuongA?: boolean }): { daThu: number; conLai: number } {
  const goc = i.daThuRong - i.dangDoiChieu - i.conGiu;
  // Đơn theo luật sổ mới (điều phối quyết 26/12/2026): KHÔNG chặn vế gốc ở 0. Tiền Công ty bỏ ra hoàn cho khách có thể lớn hơn tiền phía Tour Đảo đang tính là đã thu (khách trả tại quầy, hoặc
  // khoản còn chờ Kế toán); chặn ở 0 là làm mất dấu khoản hoàn đó: Phiếu thiếu nợ, vé mở sớm, đơn không chốt được mãi. Đã thu có thể âm trong lúc chờ Kế toán. Đơn cũ giữ nguyên.
  const daThu = (i.soLuongA ? goc : Math.max(0, goc)) + i.phiDaNop + (i.quayDaXacNhan ?? 0) + (i.nopVuot ?? 0);
  return { daThu, conLai: i.tong - daThu };
}
