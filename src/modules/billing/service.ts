// Điều phối nhiều bước có I/O của billing (sổ tiền lượt 1): đọc → luật thuần (rules.ts) → gộp câu CHƯA CHẠY của orders / dispatch / audit + câu của billing
// vào MỘT db.batch() (ADR-0024 điều 4, ADR-0002 quy tắc 3). Route (index.ts) hỏi quyền TRƯỚC rồi mới gọi các hàm ở đây. Không SQL thô (module nghiêm).
import { auditStatement } from "../audit";
import { cauBaoVeNguoiPhuTrach } from "../dispatch";
import { cauTriggerKhoa, kyCua, kyDaKhoaTu, ngayCuoiThang, thangDaKhoa, thangKhoaDuocKeTiep } from "../ky-so";
import { datGiaoStatement, hoanThanhStatement, phaiThuNhieuDon, thongTinGiaoDon, type PhanThuongMai, type ThongTinGiaoDon } from "../orders";
import { hoSoDaXoaTrongDs } from "../parties";
import type { CocDonDto, KySoResponse, LanThuDto, LanThuInput, LyDoGiuDonDto, OrderPaymentsResponse, SoCongNoBenResponse, SoCongNoResponse, SoCuaToiResponse } from "../../shared/contracts";
import { nhanDonTrongSo } from "../../shared/so-cong-no-hien-thi";
import { CHU_DON_DA_XOA } from "../../shared/thung-rac";
import { donDaXoaTrong, nhanDonDaXoa } from "./don-da-xoa";
import { UUID_RE, error, json } from "../../shared/http";
import { vnToday } from "../../shared/vn-date";
import { NHAN_DAT_COC } from "../../shared/dat-coc-truoc";
import { nhanTienDaTra } from "../../shared/nhan-tien";
import {
  balanceOfParty, balancesAt, balancesWithOwner, phanDinhTheoBen, orderStatesOfParty, bankTxnInsertStatement, bankTxnOfCode, bankTxnOfOrder, earliestLedgerMonth, lineById, lineIfPostingStatement, lineReversed, linesNopTruocChoChot, linesOfOrder, linesOfParty, linesOfReceipt, mocMaGiaoDich, orderOwners, orderState, ownerCompanyId, partyLabels,
  pendingCompany, postingIfCompletedAtStatement, postingIfDeliveredAtStatement, postingIfReceiptStatement, postingPlainStatement, receiptAtDeliveryStatement,
  receiptBeforeDeliveredStatement, receiptById, mocTienCuaDon, postingIfReconStatement, reconIfMocStatement, reconInsertStatement, reconOfOrder, reconOfReceipt, type ReconDbRow, receiptRefundStatement, receiptReversalStatement, receiptsOfOrder, receiptsOfOrders, unknownReceipts, type LineDbRow,
  type NewLine, type NewReceipt, type ReceiptDbRow,
} from "./repository";
import { GHI_CHU_KHOAN_LOI_KHAI, transferInOf } from "./coc-repo";
import { docGiaoDich, kiemMaGiaoDich, type GiaoDich } from "./ma-giao-dich";
import { phaiThuHienHanh, phaiThuHienHanhNhieuDon } from "./thay-lan-thu-repo";
import { cauTangChoDon } from "./tra-sau-tang";
import { kiemNguoiThuKenh } from "./kenh-thu";
import { cauBienLai, docBienLai, loiTriggerBienLai } from "./bien-lai";
import { datBienLai } from "./kho-bien-lai";
import { trangThaiAnhCuaKhoan, type TrangThaiAnhRow } from "./bien-lai-repo";
import { trangThaiBienLai } from "../../shared/bien-lai";
import { CAU_CONG_TY_THU_TRUNG, CAU_QUYET_TOAN_TRUNG, cauDoiTacConNo } from "../../shared/cong-no-dai-ly";
import { coNopChoCuaBen, coNopChoCuaNguoi, laPhieuKhoanNopDaXacNhan, lanThuKemKhoanNop, nguoiGiuCoQuyenDoiTac, nopCuaDon } from "./khoan-nop-repo";
import { kenhThuCuaDon } from "./kenh-thu-repo";
import { donLuatMoiTrong, luatMoiCuaDon, soDuDonMoi, type DonLuatMoi } from "./so-luong-a-repo";
import { gopSoMoi, laPhiaDoiTacSoMoi, phanLoaiSoMoi } from "./so-moi-rules";
import { CAU_TU_CHOI_TIEN_KHACH_PHIA_DOI_TAC } from "../../shared/so-luong-a";
import { CHU_SO_MOI } from "../../shared/so-luong-a-chu";
import { cauVuotCongNo, soVuotCongNo } from "../../shared/cong-no-dai-ly";
import { donTraSauTheoId } from "./tra-sau-repo";
import { tongNopCho } from "./khoan-nop-repo";
import { CAU_HOAN_SAU_GIAO } from "../../shared/phan-dinh";
import { MA_LOI_TRUNG, kiemTrung, type UngVienTrung } from "../../shared/luat-trung";
import {
  daTraTheoThuCho, CAU_DA_NOP, LY_DO_DIEU_CHINH_TOI_THIEU, METHOD_CODES, benDatHuong, boNoPhanDinh, tachKhoanPhanDinh, congVaoTach, CAU_TU_NOP_PHAN_DINH, canDoiChieu, cumDoiChieu, nhaCungCapCuaDon, phanChuaThuNhaCungCap, soDuGiuHo, type PhanChoNguoiThu, cauLoiCsdlThuongMai, conLai, dongThuongMaiTu, khoanMoiDoiChieu, laKhoanPhiaDoiTac, sinhPhieuDaGiao, sinhPhieuChotLuatMoi, CAU_DON_VUA_DOI, tinhTrangThuongMai, type DoiChieuRow, type DongThuongMai, type TinhTrangThuongMai, dong, khoanChoXacNhan, kiemDaoLanThu, kiemDieuChinh, kiemHoanNguoiGiu, kiemQuyetToan, soDuCap, lyDoChuaGiaoDuoc, phanMayGhi, sinhDongMayGhi, theoCongNoDaiLy, type PhieuDaiLyCuaDon, khongTinhDuocCoc, lyDoChuaHoanThanh, nhaCungCapTheoSo, type CheSoDu, ngayPhatSinh, sinhDongDao, sinhDongHoanKhach, sinhDongLanThu, sinhDongQuyetToan, sinhDongXacNhanCongTy,
  hieuLuc, soDuTheoBen, nhomDonCuaBen, nopTruocChoChot, nopTruocTheoDon, LOAI_DONG_THUONG_MAI, type LineDraft, type LineRow, type MethodCode, type ReceiptRow, type SoTienDon,
} from "./rules";

export const MAX_SO_TIEN = 10_000_000_000;
export const PARTY_ID_RE = /^[0-9A-Za-z_-]{1,64}$/;

/** Nhãn hình thức thu gửi cho trình duyệt (`LanThuDto.hinhThuc`). Trình duyệt SO NHÃN này với `METHOD_LABEL` của `web/format.ts` (ô mã giao dịch ở "Xác nhận đã nhận") — bài `hinh-thuc-nhan.test.ts` khoá hai nơi khớp nhau. */
export const HINH_THUC: Record<string, string> = { CASH: "Tiền mặt", BANK_TRANSFER: "Chuyển khoản", OTHER: "Khác" };
const GIAI_DOAN: Record<string, string> = { PREPAID: "Trả trước", AT_DELIVERY: "Đối tác đã trả đủ" };

export const toReceiptRow = (
  r: Pick<ReceiptDbRow, "id" | "kind_code" | "amount" | "collector_role_code" | "collector_party_id" | "reverses_id"> & { approval_id?: string | null; collected_for_party_id?: string | null },
): ReceiptRow => ({
  id: r.id, kind: r.kind_code, amount: r.amount, collectorRole: r.collector_role_code, collectorPartyId: r.collector_party_id, reversesId: r.reverses_id,
  approvalId: r.approval_id ?? null, collectedForPartyId: r.collected_for_party_id ?? null,
});
export const toDoiChieuRow = (r: ReconDbRow): DoiChieuRow => ({ receiptId: r.receipt_id, kind: r.kind_code, occurredDate: r.occurred_date });
export const toLineRow = (l: LineDbRow) => ({
  id: l.id, debtorPartyId: l.debtor_party_id, creditorPartyId: l.creditor_party_id, amount: l.amount, kind: l.kind_code, orderId: l.order_id, receiptId: l.receipt_id,
  reversesLineId: l.reverses_line_id, agentDebtBasis: l.agent_debt_basis === 1,
});

/**
 * Người gọi (đã qua `can()` ở route). `laKeToan` = có ô `ledger.write` (Kế toán, Toàn quyền) — ghi được người thu là người khác, chọn ngày phát sinh.
 * `laDoiTac` = giữ quyền Đối tác (`holdsPartner`, kể cả tài khoản lai) — không có `ledger.write` thì chỉ tự ghi được chính mình (ADR-0132 Hệ quả; Ruling R-P12).
 */
export interface NguoiGoi {
  staffId: string;
  partyId: string | null;
  laKeToan: boolean;
  laDoiTac: boolean;
  /** ADR-0187 Đ3 mức (a): lệnh đi qua route của nhóm ghi tiền O_GHI_TIEN — phiếu sổ tạo trong lệnh này mang dấu «tự ghi đơn mình lập» khi người gọi là người lập đơn (câu chèn tự quyết). */
  ghiTien: boolean;
}

export type KetQua<T> = { ok: true; value: T } | { ok: false; res: Response };
export const loi = (status: number, code: string, message: string): { ok: false; res: Response } => ({ ok: false, res: error(status, code, message) });

/** Hàm "ngày này thuộc tháng đã khoá sổ chưa" (ADR-0080 D1) — đọc tập tháng đã khoá MỘT lần ở đầu mỗi lệnh ghi, rồi truyền xuống luật thuần. */
export const layKyDaKhoa = async (db: D1Database): Promise<(ngay: string) => boolean> => kyDaKhoaTu(new Set(await thangDaKhoa(db)));

/** Lỗi trigger khoá tháng (tháng vừa khoá giữa lúc kiểm và lúc ghi — Review Focus 3) ⇒ 409 đúng câu của tháng đó. Gọi ĐẦU mọi `catch` của lô ghi tiền. */
export async function loiKhoaKy(db: D1Database, e: unknown, ngays: readonly string[]): Promise<{ ok: false; res: Response } | null> {
  const cau = await cauTriggerKhoa(db, e, ngays);
  return cau ? loi(409, "period_closed", cau) : null;
}

/** Lỗi kèm trường dữ liệu trong thân `error` (giao diện đọc qua ApiError.details) — vd 409 "số thực chuyển lệch" mang số đã ghi để điền sẵn (không route tra mã). */
export const loiKem = (status: number, code: string, message: string, them: Record<string, unknown>): { ok: false; res: Response } => ({
  ok: false,
  res: json({ error: { code, message, ...them } }, status),
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Mã giao dịch ngân hàng (ADR-0092 Đ6 + ADR-0108 đ4) — ba đường ghi đòi mã (T1): "Công ty đã nhận"; Kế toán / Toàn quyền tự ghi (kể cả kèm Đã giao); khoản thu
// mới trong "Sửa khoản thu đã ghi". Lớp CSDL: trigger 0088 (đường 2 chỉ máy chủ — lưới thứ hai R-BIL-D6b).
// ---------------------------------------------------------------------------------------------------------------------------------------------------
/** T1 đường 2 + 3: khoản thu CK – Công ty thu do người có `ledger.write` ghi — đúng vị từ mà `sinhDongLanThu` KHÔNG sinh dòng giữ hộ ⇒ bắt buộc mã. */
export const canMaGiaoDich = (lt: LanThuHopLe, ai: NguoiGoi): boolean => ai.laKeToan && lt.collectorRole === "COMPANY" && lt.hinhThuc === "BANK_TRANSFER";

/** Đọc mã của một khoản thu MỚI (đường 2, 3). Thân `raw` là thân khoản thu (có `maGiaoDich`, `soThucChuyen`). */
export function docGiaoDichCuaLanThu(raw: unknown, lt: LanThuHopLe, ai: NguoiGoi): KetQua<GiaoDich | null> {
  const b = (raw && typeof raw === "object" ? raw : {}) as { maGiaoDich?: unknown; soThucChuyen?: unknown };
  const can = canMaGiaoDich(lt, ai);
  const d = docGiaoDich(b, { choPhep: can, batBuoc: can });
  return d.ok ? d : loi(400, d.ma, d.cau);
}

/** Kiểm trước lô (lớp 1) mọi gắn mã của MỘT lệnh. `boQua` = khoản thu sắp bị thay (Sửa khoản thu đã ghi) — loại khỏi kiểm khi chúng còn hiệu lực lúc đọc. */
export async function kiemCacMa(
  db: D1Database,
  gan: readonly { gd: GiaoDich; orderId: string; soTien: number }[],
  boQua: ReadonlySet<string> = new Set(),
  /** Thân `boQuaTrung` của lần gửi lại ("Vẫn ghi") — ADR-0092 đ6: Kế toán bỏ qua cảnh báo cùng mã khác đơn, lý do bắt buộc. */
  boQuaTrung?: unknown,
): Promise<KetQua<{ ma: string; lyDo: string } | null>> {
  let daBoQua: { ma: string; lyDo: string } | null = null;
  const trongLenh: { ma: string; receiptId: string; orderId: string; soTien: number; soThucChuyen: number }[] = [];
  for (const g of gan) {
    const daCo = [
      ...(await bankTxnOfCode(db, g.gd.ma)).filter((r) => !boQua.has(r.receipt_id)).map((r) => ({ receiptId: r.receipt_id, orderId: r.order_id, soTien: r.amount, soThucChuyen: r.transferred_amount })),
      ...trongLenh.filter((x) => x.ma === g.gd.ma),
    ];
    const k = kiemMaGiaoDich({ soThucChuyen: g.gd.soThucChuyen, soTien: g.soTien, orderId: g.orderId, daCo });
    if (!k.ok) return k.soThucChuyen !== undefined ? loiKem(409, k.ma, k.cau, { soThucChuyen: k.soThucChuyen }) : loi(409, k.ma, k.cau);
    // Đ6 phần cảnh báo: cùng mã ở ĐƠN KHÁC (một lần chuyển có thể trả nhiều đơn) — qua cùng bảng luật và cùng hộp thoại với Đ6a. Chỉ tới được đây khi người ghi có ô ledger.write (mã chỉ Kế toán nhập).
    const donKhac = daCo.filter((d) => d.orderId !== g.orderId);
    const t = kiemTrung("ma_giao_dich_khac_don", { ungVien: donKhac.map((d) => ({ soTien: d.soTien, ngay: "" })), boQua: boQuaTrung, tongDaGan: donKhac.reduce((s, d) => s + d.soTien, 0) });
    if (!t.ok) return loiKem(409, MA_LOI_TRUNG, t.lyDoLoi ?? t.canhBao.cau, { canhBao: t.canhBao });
    if (t.boQua) daBoQua = t.boQua;
    trongLenh.push({ ma: g.gd.ma, receiptId: `moi-${trongLenh.length}`, orderId: g.orderId, soTien: g.soTien, soThucChuyen: g.gd.soThucChuyen });
  }
  return { ok: true, value: daBoQua };
}

/** Nhật ký "vẫn ghi dù có cảnh báo trùng" (ADR-0092 CT4): người bỏ qua = người gọi; lý do đã qua `kiemTrung`. `dieuKien`: câu cuối lô có lính gác — bên thua không để lại dòng. */
export const cauBoQuaTrung = (db: D1Database, i: { orderId: string; by: string; at: string; boQua: { ma: string; lyDo: string } }, dieuKien?: string) =>
  auditStatement(db, { orderId: i.orderId, staffId: i.by, action: "ledger_duplicate_overridden", at: i.at, detail: `${i.boQua.ma === "lan_thu_tien_mat" ? "khoản thu tiền mặt giống nhau" : "mã giao dịch ở đơn khác"} · ${i.boQua.lyDo}` }, dieuKien);

/**
 * ADR-0092 Đ6a (CT3, CT4; dòng `lan_thu_tien_mat` của bảng luật trùng): cùng đơn, cùng số tiền, cùng ngày, cùng tiền mặt ⇒ 409 `co_the_trung`; người đang ghi gửi lại với lý do thì qua, vào nhật ký.
 * Tên người chỉ cho Kế toán / Toàn quyền không giữ quyền Đối tác (`laKeToan`, đặc tả "chưa chắc" 1 — chọn chặt).
 */
export function kiemTrungTienMat(i: {
  receipts: readonly Pick<ReceiptDbRow, "id" | "kind_code" | "amount" | "method_code" | "occurred_date" | "reverses_id" | "collector_label" | "collector_role_code">[];
  boQua?: ReadonlySet<string>;
  moiDaDoc?: readonly LanThuHopLe[];
  lt: LanThuHopLe;
  ai: NguoiGoi;
  raw: unknown;
}): KetQua<{ ma: string; lyDo: string } | null> {
  if (i.lt.hinhThuc !== "CASH") return { ok: true, value: null };
  const biDao = new Set(i.receipts.flatMap((r) => (r.reverses_id ? [r.reverses_id] : [])));
  const xemTen = i.ai.laKeToan && !i.ai.laDoiTac;
  const ungVien: UngVienTrung[] = [
    ...i.receipts.filter((r) => r.kind_code === "CUSTOMER_PAYMENT" && !r.reverses_id && !biDao.has(r.id) && !i.boQua?.has(r.id) && r.method_code === "CASH" && r.amount === i.lt.soTien && r.occurred_date === i.lt.ngayPhatSinh)
      .map((r) => ({ soTien: r.amount, ngay: r.occurred_date, ...(xemTen ? { chiTiet: r.collector_role_code === "COMPANY" ? "Công ty thu" : (r.collector_label ?? "—") } : {}) })),
    ...(i.moiDaDoc ?? []).filter((m) => m.hinhThuc === "CASH" && m.soTien === i.lt.soTien && m.ngayPhatSinh === i.lt.ngayPhatSinh).map((m) => ({ soTien: m.soTien, ngay: m.ngayPhatSinh })),
  ];
  const t = kiemTrung("lan_thu_tien_mat", { ungVien, boQua: i.raw });
  if (!t.ok) return loiKem(409, MA_LOI_TRUNG, t.lyDoLoi ?? t.canhBao.cau, { canhBao: t.canhBao });
  return { ok: true, value: t.boQua };
}

/** Câu gắn mã + nhật ký (`changes() > 0`: chỉ ghi khi dòng nối đã chèn). Nhật ký KHÔNG chép mã. */
export function cauGanMa(db: D1Database, i: { receiptId: string; orderId: string; gd: GiaoDich; at: string; by: string }): D1PreparedStatement[] {
  const id = crypto.randomUUID();
  return [
    bankTxnInsertStatement(db, { id, receiptId: i.receiptId, ma: i.gd.ma, soThucChuyen: i.gd.soThucChuyen, at: i.at, by: i.by }),
    auditStatement(db, { orderId: i.orderId, staffId: i.by, action: "ledger_bank_txn_linked", at: i.at, targetType: "ledger", targetId: i.receiptId, detail: "gắn mã giao dịch ngân hàng" }, "changes() > 0"),
  ];
}

/** Lỗi lớp CSDL của mã (dữ liệu đổi giữa lúc kiểm và lúc ghi, hoặc hai người bấm cùng lúc) — null nếu không phải lỗi mã. */
export function loiMaTrigger(e: unknown): { ok: false; res: Response } | null {
  const m = e instanceof Error ? e.message : String(e);
  if (/UNIQUE constraint failed: bil_(receipt_bank_txn\.receipt_id|remittance_bank_txn\.remittance_id)/.test(m)) return loi(409, "stale", "Khoản này vừa được xác nhận — tải lại để xem.");
  if (loiTrigger(e, "bank_txn_remittance_invalid") || loiTrigger(e, "bank_txn_no_replace")) return loi(409, "stale", "Khoản nộp vừa thay đổi — tải lại rồi thử lại.");
  if (loiTrigger(e, "bank_txn_duplicate")) return loi(409, "bank_txn_duplicate", "Mã giao dịch này vừa được gắn với một khoản thu khác của đơn — tải lại để xem.");
  if (loiTrigger(e, "bank_txn_amount_mismatch")) return loi(409, "bank_txn_amount_mismatch", "Mã này vừa được ghi với số tiền thực chuyển khác — tải lại rồi thử lại.");
  if (loiTrigger(e, "bank_txn_over")) return loi(409, "bank_txn_over", "Tổng các khoản thu gắn mã này vượt số tiền thực chuyển — tải lại rồi thử lại.");
  if (loiTrigger(e, "bank_txn_required")) return loi(400, "bank_txn_required", "Nhập mã giao dịch ngân hàng và số tiền thực chuyển theo sao kê.");
  if (loiTrigger(e, "bank_txn_receipt_invalid")) return loi(409, "stale", "Khoản thu vừa thay đổi — tải lại rồi thử lại.");
  return null;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Đọc thân khoản thu
// ---------------------------------------------------------------------------------------------------------------------------------------------------
export interface LanThuHopLe {
  soTien: number;
  hinhThuc: MethodCode;
  /** Vai người thu (sổ đại lý đợt 2 Task 5): bên đặt `BOOKER` / quầy nhà cung cấp `SUPPLIER` chỉ theo BẢN CHỤP của đơn (`benDatHuong`, `nhaCungCapCuaDon`). */
  collectorRole: "COMPANY" | "STAFF" | "BOOKER" | "SUPPLIER";
  collectorPartyId: string;
  /** «Thu cho» nhà cung cấp (ADR-0078 điều 9 — đã kiểm: nhà cung cấp của đơn, trong trần); null ⇒ công ty chủ (câu SQL tự đọc). */
  collectedForPartyId: string | null;
  ngayPhatSinh: string;
  ghiChu: string | null;
}

/**
 * Đơn của khoản thu, do nơi gọi đọc: `phan` = bản chụp thương mại (ROUTE đọc bằng `phanThuongMaiCuaDon` SAU `can(` — null ⇒ không có bên đặt / nhà cung cấp nào:
 * đóng an toàn); `receipts` = khoản thu đã có (trần «thu cho»); `kemDaGiao` = khoản thu nhập kèm «Đã giao» (lời khai bên kia không đi đường này); `boQua` = khoản thu
 * đang bị sửa (Sửa khoản thu đã ghi), không tính vào trần.
 */
export interface DonCuaLanThu {
  phan: PhanChoNguoiThu | null;
  receipts: readonly ReceiptRow[];
  kemDaGiao: boolean;
  boQua?: ReadonlySet<string>;
  /** ADR-0283 Đ2: đơn theo luật sổ MỚI (`luatMoiCuaDon`) ⇒ khoản phía đối tác bị từ chối; null = đơn luật cũ. BẮT BUỘC: nơi gọi mới phải tự trả lời. */
  luatMoi: DonLuatMoi | null;
}

/** ADR-0283 Đ2 — câu từ chối chung của ba lệnh ghi tiền khách phía đối tác ở đơn theo luật sổ mới (chữ ở ADR-0284 Đ11). */
export const TIEN_KHACH_PHIA_DOI_TAC = () => loi(409, "tien_khach_phia_doi_tac", CAU_TU_CHOI_TIEN_KHACH_PHIA_DOI_TAC);
/** Cùng luật ở lớp CSDL (trigger `bil_receipt_basis_partner`, `bil_debt_line_basis_partner`): bên đặt vừa đổi giữa lúc đọc và lúc ghi ⇒ cùng câu, không 5xx. null = lỗi khác. */
export const loiPhiaDoiTac = (e: unknown): { ok: false; res: Response } | null => (loiTrigger(e, "partner_side_money") ? TIEN_KHACH_PHIA_DOI_TAC() : null);

const KEM_GIAO_BEN_KIA = () => loi(400, "invalid_input", "Ghi khoản khách trả cho đại lý / tại quầy trước, chờ Kế toán xác nhận rồi mới bấm Xác nhận đối tác đã trả đủ được.");
/** Ruling R-P12: MỘT câu cho mọi lần Đối tác khai hộ bên kia bị từ chối — không nêu, không phân biệt ai là bên đặt / nhà cung cấp. */
const DOI_TAC_CHI_TU_GHI = () => loi(400, "invalid_input", "Tài khoản đối tác chỉ ghi được khoản do chính mình thu.");
// Minor 4 người kiểm Task 5 (Task 9): đơn ĐÃ xác nhận mà chưa có bản chụp (xác nhận trước khi có bảng mức) ⇒ nói việc cần làm, không nói «không có đại lý đặt».
const KHONG_CO_DAI_LY = (phan: PhanChoNguoiThu | null) =>
  phan?.duKien
    ? loi(400, "invalid_input", "Đơn nháp chưa chốt đại lý đặt — xác nhận đơn trước rồi mới ghi khoản khách trả cho đại lý.")
    : phan?.chuaChup
      ? loi(400, "invalid_input", "Đơn xác nhận trước khi có bảng mức, chưa chụp mức — Kế toán bấm «Lấy hoa hồng theo bảng mức» rồi mới ghi được khoản khách trả cho đại lý.")
      : loi(400, "invalid_input", "Đơn này không có đại lý đặt.");
const KHONG_PHAI_NCC = (phan: PhanChoNguoiThu | null) =>
  phan?.duKien
    ? loi(400, "invalid_input", "Đơn nháp chưa chốt nhà cung cấp — xác nhận đơn trước rồi mới ghi khoản khách trả tại quầy.")
    : phan?.chuaChup
      ? loi(400, "invalid_input", "Đơn xác nhận trước khi có bảng mức, chưa chụp mức — Kế toán bấm «Lấy hoa hồng theo bảng mức» rồi mới ghi được khoản khách trả tại quầy.")
      : loi(400, "invalid_input", "Nhà cung cấp này không bán dịch vụ nào trên đơn.");
/**
 * Sửa 3 sau rà soát «Sổ đại lý đợt 2» (chủ duyệt 24/10, Ruling R-155): tài khoản giữ quyền Đối tác (`holdsPartner`, KỂ CẢ tài khoản lai — cùng luật «có quyền Đối tác là áp»
 * của `ghiSoNoiBo`) không gửi «thu cho» — 403 MỘT câu, kiểm TRƯỚC mọi kiểm dạng / nhà cung cấp / trần, nên không phân biệt được nhà cung cấp thật, hồ sơ khác hay mã sai
 * (đóng khe M-3 của R-96: một «thu cho» hợp lệ số nhỏ từng ra 201). Cần thì báo Kế toán ghi giúp.
 */
const DOI_TAC_KHONG_THU_CHO = () => loi(403, "forbidden", "Tài khoản có quyền Đối tác không chọn được «Phần tiền này cho» — báo Kế toán ghi giúp.");
/** Task 9 (vòng sửa Task 5): MỘT câu cho mọi «thu cho» bị từ chối của tài khoản Đối tác — hồ sơ không phải nhà cung cấp, sai dạng, hay vượt phần chưa thu — không dò được ai là nhà cung cấp. */
const DOI_TAC_THU_CHO = () => loi(400, "invalid_input", "Không ghi được «thu cho» này — báo Kế toán ghi giúp.");

/**
 * Kiểm thân khoản thu (ADR-0026 đ2; sổ đại lý đợt 2 Task 5 — ADR-0132, ADR-0078 điều 9, đặc tả P4). Người không phải Kế toán/Toàn quyền chỉ ghi người thu = chính mình,
 * Công ty, «khách trả cho đại lý» (`"ben_dat"`) hoặc «khách trả tại quầy nhà cung cấp» (`{ nhaCungCapPartyId }`) — hai lựa chọn sau là LỜI KHAI chờ Kế toán
 * (`laLoiKhaiBenKia`). Người ghi «tôi» mà chính là bên đặt được hưởng của đơn (Đối tác trên đơn mình) ⇒ vai `BOOKER`. Kế toán chọn hồ sơ: bên đặt ⇒ `BOOKER`, nhà
 * cung cấp của đơn ⇒ `SUPPLIER` (thu cho chính họ), người khác ⇒ `STAFF`. «Thu cho» nhà cung cấp có trần = phần còn chưa thu cho họ.
 */
export async function docLanThu(db: D1Database, raw: unknown, ai: NguoiGoi, congTyId: string, don: DonCuaLanThu): Promise<KetQua<LanThuHopLe>> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return loi(400, "invalid_input", "Thiếu thông tin khoản thu.");
  // ADR-0283 Đ2 vế 2: người ghi giữ quyền Đối tác (kể cả lai) — từ chối trước mọi kiểm khác, bất kể chọn người thu nào.
  if (don.luatMoi && ai.laDoiTac) return TIEN_KHACH_PHIA_DOI_TAC();
  const b = raw as Partial<Record<keyof LanThuInput, unknown>>;
  const soTien = b.soTien;
  if (typeof soTien !== "number" || !Number.isInteger(soTien) || soTien <= 0 || soTien > MAX_SO_TIEN) return loi(400, "invalid_input", "Số tiền phải là số nguyên dương (đồng).");
  if (typeof b.hinhThuc !== "string" || !(METHOD_CODES as readonly string[]).includes(b.hinhThuc)) return loi(400, "invalid_input", "Chọn hình thức thu (tiền mặt, chuyển khoản hoặc khác).");
  const thuCho = b.thuChoNhaCungCapPartyId;
  const coThuCho = thuCho !== undefined && thuCho !== null && thuCho !== "";
  if (coThuCho && ai.laDoiTac) return DOI_TAC_KHONG_THU_CHO();
  const benDat = benDatHuong(don.phan);
  const ncc = nhaCungCapCuaDon(don.phan);
  let collectorRole: LanThuHopLe["collectorRole"];
  let collectorPartyId: string;
  let collectedForPartyId: string | null = null;
  const nt = b.nguoiThu;
  const nccChon = nt && typeof nt === "object" ? (nt as { nhaCungCapPartyId?: unknown }).nhaCungCapPartyId : undefined;
  // ADR-0132 Hệ quả «Đối tác chỉ tự ghi được chính mình (sinh nợ ngay)» (Ruling R-P12, người kiểm Task 5 I-2): tài khoản giữ quyền Đối tác (kể cả lai) không có
  // `ledger.write` không khai hộ bên kia. Kiểm TRƯỚC mọi kiểm khác của hai lựa chọn mới, MỘT câu cho mọi lần từ chối — 400 không dò được ai là bên đặt / nhà cung cấp.
  const doiTacTuGhi = ai.laDoiTac && !ai.laKeToan;
  if (nt === "cong_ty") {
    // "Công ty thu" do người không phải Kế toán khai ⇒ giữ hộ trên NGƯỜI KHAI tới khi Kế toán xác nhận (H3) — cần hồ sơ người khai.
    if (!ai.laKeToan && !ai.partyId) return loi(400, "invalid_input", "Tài khoản chưa có hồ sơ nên không khai được khoản công ty thu.");
    collectorRole = "COMPANY";
    collectorPartyId = congTyId;
  } else if (nt === "toi") {
    if (!ai.partyId) return loi(400, "invalid_input", "Tài khoản chưa có hồ sơ nên không ghi được mình là người thu tiền.");
    // Danh tính hồ sơ quyết (không quyền, không vai): người ghi chính là bên đặt được hưởng của đơn ⇒ bên đặt tự thu (ADR-0132 điều 3) — nợ ngay trên chính họ.
    collectorRole = ai.partyId === benDat ? "BOOKER" : "STAFF";
    collectorPartyId = ai.partyId;
  } else if (nt === "ben_dat" && doiTacTuGhi) {
    // Bên đặt là CHÍNH hồ sơ người gọi ⇒ y như «tôi» (BOOKER, giữ hộ ngay, không dấu chờ); khác (đại lý khác, khách lẻ, đơn nháp) ⇒ 400 câu chung.
    if (!ai.partyId || ai.partyId !== benDat) return DOI_TAC_CHI_TU_GHI();
    collectorRole = "BOOKER";
    collectorPartyId = ai.partyId;
  } else if (nt === "ben_dat") {
    if (don.luatMoi) return TIEN_KHACH_PHIA_DOI_TAC(); // vế 1, kể cả khi bản chụp không chỉ ra bên đặt được hưởng
    if (don.kemDaGiao) return KEM_GIAO_BEN_KIA();
    if (!benDat) return KHONG_CO_DAI_LY(don.phan);
    collectorRole = "BOOKER";
    collectorPartyId = benDat;
  } else if (typeof nccChon === "string" && doiTacTuGhi) {
    return DOI_TAC_CHI_TU_GHI();
  } else if (typeof nccChon === "string") {
    if (don.kemDaGiao) return KEM_GIAO_BEN_KIA();
    if (!PARTY_ID_RE.test(nccChon) || !ncc.has(nccChon)) return KHONG_PHAI_NCC(don.phan);
    collectorRole = "SUPPLIER";
    collectorPartyId = nccChon;
    collectedForPartyId = nccChon;
  } else if (nt && typeof nt === "object" && typeof (nt as { partyId?: unknown }).partyId === "string") {
    const pid = (nt as { partyId: string }).partyId;
    if (!ai.laKeToan && pid !== ai.partyId) return loi(400, "invalid_input", "Chỉ ghi được người thu tiền là chính bạn hoặc Công ty. Kế toán ghi thay người khác.");
    if (!PARTY_ID_RE.test(pid)) return loi(400, "invalid_input", "Người thu tiền không hợp lệ.");
    if (pid === congTyId) {
      collectorRole = "COMPANY";
    } else {
      const nhan = (await partyLabels(db, [pid])).get(pid);
      if (!nhan || !nhan.active) return loi(400, "invalid_input", "Không tìm thấy người thu tiền (hồ sơ đang hoạt động).");
      if (pid === benDat) collectorRole = "BOOKER";
      else if (ncc.has(pid)) {
        collectorRole = "SUPPLIER";
        collectedForPartyId = pid;
      } else collectorRole = "STAFF";
    }
    collectorPartyId = pid;
  } else {
    return loi(400, "invalid_input", "Chọn người thu tiền.");
  }
  // ADR-0283 Đ2 vế 1: người thu là bên đặt. «Công ty thu» không phải chuyển khoản do người khác Kế toán khai thì người khai cầm tiền (dòng giữ hộ mang tên họ) — cũng xét.
  if (don.luatMoi) {
    const nguoiCam = collectorRole === "COMPANY" && !ai.laKeToan && b.hinhThuc !== "BANK_TRANSFER" ? ai.partyId : collectorPartyId;
    if (laKhoanPhiaDoiTac({ vai: collectorRole, nguoiThuPartyId: collectorPartyId, nguoiCamPartyId: nguoiCam, benDat: [benDat, don.luatMoi.benDat], nguoiGhiLaDoiTac: ai.laDoiTac })) return TIEN_KHACH_PHIA_DOI_TAC();
    // Người thu là hồ sơ khác bên đặt nhưng có tài khoản giữ quyền Đối tác (thành viên, người quản lý của tổ chức đặt đơn; tài khoản lai) cũng là phía đối tác — cùng phép kiểm với lệnh
    // «Chuyển tiền sang đơn mới» (`ghiChuyen`). Tiền ở tay họ không vào «Đã thu», ghi vào là khoản thu treo. Quầy nhà cung cấp không xét: đó là lựa chọn riêng của ADR-0284 Đ7.
    if (collectorRole === "STAFF" && (await nguoiGiuCoQuyenDoiTac(db, collectorPartyId))) return TIEN_KHACH_PHIA_DOI_TAC();
    // ADR-0284 Đ7: văn phòng ở đơn theo luật sổ mới chỉ còn «Tôi thu» tiền mặt và «Khách trả tại quầy». Chuyển khoản do cổng «chỉ tiền mặt» của đơn đối tác trả câu riêng (ADR-0225 Đ2).
    if (collectorRole === "COMPANY" && !ai.laKeToan && b.hinhThuc !== "BANK_TRANSFER") return loi(409, "chi_toi_thu_hoac_tai_quay", CHU_SO_MOI.chiToiThuHoacTaiQuay);
  }
  // «Thu cho» nhà cung cấp (ADR-0078 điều 9; đặc tả P4): chỉ nhà cung cấp của một dòng trên đơn; quầy nhà cung cấp thu thì luôn thu cho chính họ.
  if (coThuCho) {
    // Tài khoản giữ quyền Đối tác không tới được đây (403 `DOI_TAC_KHONG_THU_CHO` ở đầu hàm — R-155), nên không còn nhánh câu chung của Đối tác.
    if (typeof thuCho !== "string" || !PARTY_ID_RE.test(thuCho) || !ncc.has(thuCho)) return loi(400, "invalid_input", "«Thu cho» chỉ chọn được nhà cung cấp của một dịch vụ trên đơn.");
    if (collectorRole === "SUPPLIER" && thuCho !== collectorPartyId) return loi(400, "invalid_input", "Khách trả tại quầy nhà cung cấp thì tiền thu cho chính nhà cung cấp đó.");
    collectedForPartyId = thuCho;
  }
  if (collectedForPartyId !== null) {
    const con = phanChuaThuNhaCungCap({ tong: ncc.get(collectedForPartyId) ?? 0, ncc: collectedForPartyId, receipts: don.receipts, boQua: don.boQua });
    // Lớp phụ: vẫn tới được khi hồ sơ CỦA CHÍNH Đối tác là nhà cung cấp của đơn và họ ghi người thu = mình (`{ partyId }` / «tôi» ⇒ SUPPLIER, thu cho chính họ) — giữ câu chung.
    if (soTien > con) return doiTacTuGhi ? DOI_TAC_THU_CHO() : loi(400, "invalid_input", `Số tiền vượt phần còn chưa thu cho nhà cung cấp (${dong(Math.max(0, con))}).`);
  }
  const ngay = ngayPhatSinh({ chon: b.ngayPhatSinh, homNay: vnToday(new Date()), laKeToan: ai.laKeToan, kyDaKhoa: await layKyDaKhoa(db) });
  if (!ngay.ok) return ngay.khoa ? loi(409, "period_closed", ngay.message) : loi(400, "invalid_input", ngay.message);
  let ghiChu: string | null = null;
  if (b.ghiChu !== undefined && b.ghiChu !== null && b.ghiChu !== "") {
    if (typeof b.ghiChu !== "string" || b.ghiChu.length > 500) return loi(400, "invalid_input", "Ghi chú tối đa 500 ký tự.");
    if (/\d{8,}/.test(b.ghiChu.replace(/[\s.-]/g, ""))) return loi(400, "invalid_input", "Ghi chú không được chứa số điện thoại / số tài khoản.");
    ghiChu = b.ghiChu.trim() || null;
    // ADR-0159: chữ này là dấu nhận ra khoản sinh từ lời khai (coKhoanLoiKhai, R-BIL-DC*). Để người dùng gõ được thì khoản thu tay thành «khoản khai» giả: chặn chuyển cọc đúng, báo sai bất biến.
    // ADR-0197 Đ1: tên hiển thị mới của khoản cọc cũng dành riêng — dòng thu tay mang chữ đó sẽ trông y khoản cọc thật.
    if (ghiChu === GHI_CHU_KHOAN_LOI_KHAI || ghiChu === NHAN_DAT_COC) return loi(400, "invalid_input", "Ghi chú này dành riêng cho số đặt cọc khai lúc lập đơn. Hãy viết ghi chú khác.");
  }
  return { ok: true, value: { soTien, hinhThuc: b.hinhThuc as MethodCode, collectorRole, collectorPartyId, collectedForPartyId, ngayPhatSinh: ngay.value, ghiChu } };
}

/** Khoản thu vừa đọc (chưa ghi) dưới dạng dòng luật — để cộng dồn trần «thu cho» qua nhiều khoản thu mới của MỘT lệnh (Sửa khoản thu đã ghi). */
export const lanThuMoiRow = (lt: LanThuHopLe, id: string): ReceiptRow => ({
  id, kind: "CUSTOMER_PAYMENT", amount: lt.soTien, collectorRole: lt.collectorRole, collectorPartyId: lt.collectorPartyId, reversesId: null, collectedForPartyId: lt.collectedForPartyId,
});

/** Cụm lời thường của các khoản đang đối chiếu `ids` (câu giữ «Đã giao» — ADR-0132 Hệ quả); `anTen` = người xem giữ quyền Đối tác. */
const cumCuaKhoan = (receipts: readonly Pick<ReceiptDbRow, "id" | "collector_role_code" | "collector_label">[], ids: ReadonlySet<string>, anTen: boolean): string[] =>
  receipts.filter((r) => ids.has(r.id)).map((r) => cumDoiChieu({ collectorRole: r.collector_role_code, ten: r.collector_label, anTen }));

/** Câu lệnh của MỘT khoản thu: khoản thu (lính gác do `receiptStmt`), nhật ký (chỉ khi khoản thu đã chèn), phiếu RECEIPT + dòng giữ hộ (nếu có). */
export function cauLanThu(
  db: D1Database,
  /** `nhatKy`: người BẤM và chữ nhật ký khi khác người ghi (ADR-0159: người ghi là người lập, người bấm ghi ở nhật ký); vắng ⇒ như cũ. */
  /** `receiptId`: ADR-0196 — lệnh ghi khoản thu kèm ảnh biên lai cấp mã trước để câu chèn ảnh cùng lô trỏ đúng khoản; vắng ⇒ sinh mới như cũ. */
  /** `mayGhi`: ADR-0279 Đ1 mục 4, 5 — khoản do MÁY ghi ở bước «Đối tác đã trả đủ» của đơn đại lý (chỉ `daGiao` đặt): giữ hộ ngay trên bên đặt, KHÔNG dấu chờ, dù người bấm là ai. */
  input: { orderId: string; lt: LanThuHopLe; stage: "PREPAID" | "AT_DELIVERY"; ai: NguoiGoi; congTyId: string; /** Đơn theo luật sổ mới (ADR-0287: tiền mặt nhân viên thu chờ Kế toán xác nhận) — bắt buộc. */ soLuongA: boolean; at: string; giaoDich?: GiaoDich | null; nhatKy?: { staffId: string; detail: string }; receiptId?: string; mayGhi?: true },
  receiptStmt: (r: NewReceipt) => D1PreparedStatement,
): D1PreparedStatement[] {
  const receiptId = input.receiptId ?? crypto.randomUUID();
  const r: NewReceipt = {
    id: receiptId, orderId: input.orderId, kind: "CUSTOMER_PAYMENT", amount: input.lt.soTien, collectorPartyId: input.lt.collectorPartyId, collectorRole: input.lt.collectorRole,
    method: input.lt.hinhThuc, stage: input.stage, occurredDate: input.lt.ngayPhatSinh, note: input.lt.ghiChu, at: input.at, by: input.ai.staffId,
    collectedForPartyId: input.lt.collectedForPartyId,
  };
  const dong = input.mayGhi
    ? sinhDongMayGhi({ amount: r.amount, benDatPartyId: input.lt.collectorPartyId, congTyId: input.congTyId })
    : sinhDongLanThu({
      kind: "CUSTOMER_PAYMENT", amount: r.amount, collectorRole: r.collectorRole, collectorPartyId: r.collectorPartyId, method: input.lt.hinhThuc, nguoiGhiPartyId: input.ai.partyId ?? congTyNeuKeToan(input.ai, input.congTyId),
      nguoiGhiLaKeToan: input.ai.laKeToan, congTyId: input.congTyId, soLuongA: input.soLuongA,
    });
  const out = [
    receiptStmt(r),
    auditStatement(db, { orderId: input.orderId, staffId: input.nhatKy?.staffId ?? input.ai.staffId, action: "payment_recorded", at: input.at, detail: input.nhatKy?.detail ?? (input.stage === "AT_DELIVERY" ? "lúc xác nhận đối tác đã trả đủ" : "trả trước") }, "changes() > 0"),
  ];
  // ADR-0092 Đ6: dòng nối mã (lính gác "khoản thu đã chèn") ngay sau nhật ký khoản thu; khoản thu luôn là câu ĐẦU (ghiLanThu đọc kq[0]).
  if (input.giaoDich) out.push(...cauGanMa(db, { receiptId, orderId: input.orderId, gd: input.giaoDich, at: input.at, by: input.ai.staffId }));
  // ADR-0120 Điều 1 + ADR-0132 điều 1: "Công ty thu – CK" / khoản khách trả bên kia do người không phải Kế toán khai ⇒ KHÔNG dòng giữ hộ, chỉ dấu ĐANG ĐỐI CHIẾU
  // (lính gác "khoản thu đã chèn"). Cùng vị từ với `sinhDongLanThu` ở trên (`laLoiKhaiBenKia`) — không thể vừa có dòng vừa có dấu.
  // ADR-0279 Đ1 mục 5: khoản máy ghi không phải «lời khai bên kia» — không dấu chờ.
  if (!input.mayGhi && canDoiChieu({ kind: r.kind, collectorRole: r.collectorRole, collectorPartyId: r.collectorPartyId, method: input.lt.hinhThuc, nguoiGhiPartyId: input.ai.partyId ?? congTyNeuKeToan(input.ai, input.congTyId), nguoiGhiLaKeToan: input.ai.laKeToan, congTyId: input.congTyId, soLuongA: input.soLuongA })) {
    out.push(reconInsertStatement(db, { id: crypto.randomUUID(), receiptId, kind: "DECLARED", occurredDate: vnToday(new Date()), at: input.at, by: input.ai.staffId }));
  }
  if (dong.length > 0) {
    const postingId = crypto.randomUUID();
    out.push(postingIfReceiptStatement(db, { id: postingId, kind: "RECEIPT", orderId: input.orderId, reason: null, reversesPostingId: null, occurredDate: input.lt.ngayPhatSinh, dueSnapshot: null, at: input.at, by: input.ai.staffId, ghiTien: input.ai.ghiTien }, receiptId));
    for (const d of dong) out.push(lineIfPostingStatement(db, lineOf(d, postingId, input.orderId, receiptId, input.at, input.ai.staffId)));
  }
  return out;
}

/** ADR-0196 Đ10: thêm khoá `bienLai` (chỉ trạng thái) vào khoản thu có dòng ảnh; `anh` rỗng khi người xem không giữ ô xem ảnh. */
const ganBienLai = (ds: LanThuDto[], anh: readonly TrangThaiAnhRow[]): LanThuDto[] => {
  if (anh.length === 0) return ds;
  const theo = new Map(anh.map((a) => [a.receipt_id, trangThaiBienLai(a)]));
  return ds.map((l) => (theo.has(l.id) ? { ...l, bienLai: theo.get(l.id)! } : l));
};

/**
 * ADR-0246 Đ4: khoản thu «Khách đã trả đối tác» ghi KÈM một khoản nộp ĐANG CHỜ (`lanThuKemKhoanNop`) — lần «Xác nhận đã nhận» của khoản nộp công nhận luôn lời khai đó, nên màn Kế toán
 * ẩn nút «Bên kia đã nhận» riêng của nó (route «Bên kia đã nhận» vẫn nhận như ADR-0132). Khoản nộp đã quyết ⇒ không còn cờ.
 */
async function kemKhoanNopChoCuaDon(db: D1Database, orderId: string): Promise<Set<string>> {
  const out = new Set<string>();
  for (const k of (await nopCuaDon(db, orderId)).filter((x) => x.status_code === "PENDING")) {
    const kem = await lanThuKemKhoanNop(db, k);
    if (kem) out.add(kem.id);
  }
  return out;
}
const ganKemKhoanNopCho = (ds: LanThuDto[], kem: ReadonlySet<string>): LanThuDto[] => (kem.size === 0 ? ds : ds.map((l) => (kem.has(l.id) ? { ...l, kemKhoanNopCho: true as const } : l)));

/** Kế toán không hồ sơ ghi "Công ty thu" ⇒ không dòng nào (sinhDongLanThu trả rỗng khi người ghi là Kế toán) — id công ty chỉ để đủ kiểu. */
const congTyNeuKeToan = (ai: NguoiGoi, congTyId: string): string => (ai.laKeToan ? congTyId : "");

export const lineOf = (d: LineDraft, postingId: string, orderId: string, receiptId: string | null, at: string, by: string): NewLine => ({
  id: crypto.randomUUID(), postingId, debtorPartyId: d.debtorPartyId, creditorPartyId: d.creditorPartyId, amount: d.amount, kind: d.kind, orderId, orderServiceId: d.orderServiceId ?? null,
  receiptId, reversesLineId: d.reversesLineId, at, by,
});

/**
 * Phần thương mại của đơn cho «Đã giao» (sổ đại lý đợt 2 — ADR-0079 điều 1–6; đặc tả P1–P3): dòng thương mại (`dongThuongMaiTu` — số chỉ qua `tinhDongDoiTac`),
 * tình trạng (`tinhTrangThuongMai`) và thành tiền TRƯỚC giảm của đơn (`gross` = Σ thành tiền hiện hành các dòng dịch vụ + Σ phí đưa đón hiện hành — cột `gross_snapshot`, controller notes đ7).
 * Đợt C, Task 5: phải thu nay gồm phí mà giảm giá không trừ vào phí, nên `gross` phải gồm phí để `gross − phải thu` (dòng GIAM_GIA_BEN_DAT, R-BIL-16) vẫn đúng bằng giảm giá hiệu lực.
 * `phan` do ROUTE đọc (`phanThuongMaiCuaDon`, sau `can(`) rồi truyền xuống. `phan` null (đơn huỷ / vừa biến mất / route không đọc vì đơn không còn bấm «Đã giao»
 * được) ⇒ THIẾU — đóng an toàn: không bao giờ coi «không đọc được» là «không có người hưởng» (Ruling R-20). Nơi gọi chỉ dùng tình trạng này SAU các lý do
 * trạng thái đơn (đã giao / huỷ / chưa xác nhận — `lyDoChuaGiaoDuoc`), nên null không đổi câu của các đơn đó.
 */
export function thuongMaiCuaDon(phan: PhanThuongMai | null): { dong: DongThuongMai[]; tinhTrang: TinhTrangThuongMai; gross: number } {
  // M-5 (Task 9): vẫn đóng an toàn (giữ đơn), nhưng câu là «đơn vừa thay đổi — tải lại», không phải «thiếu mức».
  if (!phan) return { dong: [], tinhTrang: { trangThai: "KHONG_DOC" }, gross: 0 };
  const dongTm = dongThuongMaiTu({ chup: phan.chup, dichVu: phan.dichVu });
  return { dong: dongTm, tinhTrang: tinhTrangThuongMai({ chup: phan.chup, dong: dongTm }), gross: phan.dichVu.reduce((t, d) => t + d.thanhTien, 0) + phan.phiTrongPhaiThu }; // ADR-0251: đơn phí bên đặt trả ⇒ phí ngoài gross
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Tiền của một đơn (màn đơn — NT-F11)
// ---------------------------------------------------------------------------------------------------------------------------------------------------
function lanThuDto(
  rows: readonly ReceiptDbRow[], xemNguoiThu: boolean, ma: Map<string, { ma: string; soThucChuyen: number }> | null,
  /**
   * D-1: người xem giữ quyền Đối tác ⇒ `nguoiGhi` / `ghiChu` chỉ ở khoản thu CHÍNH họ ghi (`created_by` = id người xem); khoản thu của người khác: khoá VẮNG.
   * Task 9 (đặc tả P8, ADR-0081 điều 4): tên người thu không phải Công ty / chính hồ sơ người xem ⇒ «Người thu tiền khác»; không id hồ sơ người thu (kể cả lai Kế toán + Đối tác).
   */
  doiTac: { staffId: string; partyId: string | null } | null,
): LanThuDto[] {
  const biDao = new Set(rows.flatMap((r) => (r.reverses_id ? [r.reverses_id] : [])));
  return rows.map((r) => ({
    id: r.id,
    traLai: r.kind_code === "CUSTOMER_REFUND",
    soTien: r.amount,
    hinhThuc: HINH_THUC[r.method_code] ?? "Khác",
    nguoiThu: r.collector_role_code === "UNKNOWN" ? "Chưa rõ" : r.collector_role_code === "COMPANY" ? "Công ty"
      : doiTac && r.collector_party_id !== doiTac.partyId ? NGUOI_THU_KHAC : (r.collector_label ?? "—"),
    nguoiThuPartyId: xemNguoiThu && !doiTac ? r.collector_party_id : null,
    nguoiThuChuaRo: r.collector_role_code === "UNKNOWN",
    giaiDoan: GIAI_DOAN[r.stage_code] ?? "",
    ngayPhatSinh: r.occurred_date,
    daDao: biDao.has(r.id),
    laDongDao: r.reverses_id !== null,
    ...(doiTac && r.created_by !== doiTac.staffId
      ? {}
      // ADR-0197 Đ1: chuỗi dấu khoản cọc lưu trong CSDL giữ chữ cũ; người xem thấy tên ô mới.
      : { nguoiGhi: r.created_by === "he-thong" ? "Hệ thống (chuyển thu trước cũ)" : r.created_by_label, ghiChu: r.kind_code === "CUSTOMER_PAYMENT" && r.note === GHI_CHU_KHOAN_LOI_KHAI ? NHAN_DAT_COC : r.note }),
    ghiLuc: r.created_at,
    // ADR-0092 Đ6: chỉ người có ledger.write thấy mã + số thực chuyển — người khác KHÔNG có khoá này (không chỉ là null).
    ...(ma?.has(r.id) ? { maGiaoDich: ma.get(r.id)!.ma, soThucChuyen: ma.get(r.id)!.soThucChuyen } : {}),
  }));
}

/** Số của phiếu công nợ MỘT đơn đại lý mà route đọc rồi truyền xuống (billing/cong-no-dai-ly.ts import tệp này nên tệp này không gọi ngược — tránh vòng). Luật: `theoCongNoDaiLy` (rules.ts). */
export type { PhieuDaiLyCuaDon };

/** Tên người thu khác cho tài khoản giữ quyền Đối tác (Task 9; «Người thu tiền» theo bảng từ ADR-0130 lượt 2 — Ruling R-90). */
export const NGUOI_THU_KHAC = "Người thu tiền khác";

export interface QuyenXemTien {
  /** Người xem giữ quyền Đối tác (`holdsPartner`, kể cả tài khoản lai) — D-1: bỏ người ghi / ghi chú nội bộ của khoản thu do người khác ghi. */
  laDoiTac: boolean; // BẮT BUỘC (không mặc định): nơi gọi mới phải tự quyết, kẻo Đối tác nhận đủ người ghi / ghi chú nội bộ
  coTheGhiThu: boolean;
  coTheBamGiao: boolean;
  coTheBamHoanThanh: boolean;
  /** Task 9: không được biết có giá vốn (không `supply.terms.view`, hoặc giữ quyền Đối tác) — câu VUOT chung, số dư nhà cung cấp gộp. BẮT BUỘC như `laDoiTac`. */
  anGiaVon: boolean;
  /** ADR-0196 Đ10: người xem giữ ô `payment.proof.view` cho đơn (route hỏi `can(` với ownerId = người lập) ⇒ khoản thu mang trạng thái ảnh biên lai. BẮT BUỘC. */
  xemBienLai: boolean;
  /** Đơn Trả sau: tiền khách đặt cọc cho đối tác chưa nộp (`traSauCuaDon().cocConGiu`, route tính) — chỉ để chọn lý do giữ (chủ dự án 12/11). Vắng = không xét. */
  cocConGiu?: number;
  /** ADR-0279 Đ1: phiếu công nợ của đơn đại lý (route đọc khi đơn còn bấm «Đối tác đã trả đủ» được và người xem được biết số nợ) — chọn lý do giữ theo Công nợ còn lại. Vắng / null = luật cũ. */
  phieuDaiLy?: PhieuDaiLyCuaDon | null;
  /** ADR-0283 Đ6: số còn phải thu hộ của khách (R, `ctx.soCanThuKhach` do gốc lắp ráp tiêm; null = đơn luật cũ, đơn không còn bấm được bước chốt, hoặc không đọc được). BẮT BUỘC. */
  canThuKhach: number | null;
}

/**
 * Dựng `OrderPaymentsResponse` cho người xem (đơn `info` đã đọc; quyền đã hỏi ở route). `phan` = phần thương mại của đơn do route đọc (sau `can(`) — chỉ cần khi đơn
 * còn bấm «Đã giao» được (xác nhận, chưa giao), để chọn lý do giữ; khác đi thì null (`thuongMaiCuaDon`). Không số nào của `phan` ra DTO này.
 */
export async function tienCuaDon(db: D1Database, info: ThongTinGiaoDon, phan: PhanThuongMai | null, ai: NguoiGoi, quyen: QuyenXemTien, coc: CocDonDto | null = null): Promise<OrderPaymentsResponse> {
  const [receipts, lines, congTyId, maDon, recon, luatMoi] = await Promise.all([
    receiptsOfOrder(db, info.orderId), linesOfOrder(db, info.orderId), ownerCompanyId(db), ai.laKeToan ? bankTxnOfOrder(db, info.orderId) : Promise.resolve(null), reconOfOrder(db, info.orderId),
    luatMoiCuaDon(db, info.orderId).then((x) => x !== null),
  ]);
  const doiChieu = recon.map(toDoiChieuRow);
  // ADR-0116 đ5: đơn đã giao — phải thu hiện hành (trừ giảm trừ đã phân định) là MỘT nguồn; "còn lại" tính trên số đó, không bao giờ báo khách còn nợ phần đã giảm trừ.
  const hienHanh = info.deliveredAt ? (await phaiThuHienHanhNhieuDon(db, [info.orderId])).get(info.orderId) : undefined;
  const phaiThuNay = hienHanh?.phaiThu ?? info.phaiThu;
  const so = conLai(receipts.map(toReceiptRow), phaiThuNay, info.status);
  const dangDoiChieu = khoanMoiDoiChieu(receipts.map(toReceiptRow), doiChieu);
  // ADR-0279 Đ1: đơn đại lý — lý do giữ và phần máy sẽ ghi tính bằng CÙNG vị từ, cùng hàm luật với lệnh bấm (`daGiao`).
  // Đơn theo luật sổ mới mà người xem không mở được phiếu (tài khoản giữ quyền Đối tác ở đơn không phải của mình): không so giá bán lẻ thay, cũng không báo «bấm được».
  const chuaBietNo = luatMoi && !quyen.phieuDaiLy;
  const theoNo = quyen.phieuDaiLy ? theoCongNoDaiLy({ phieu: quyen.phieuDaiLy, phan, kenh: await kenhThuCuaDon(db, info.orderId), soLuongA: luatMoi }) : null;
  const lyGiao = lyDoChuaGiaoDuoc({
    status: info.status, deliveredAt: info.deliveredAt, homNay: vnToday(new Date()), ngayDi: info.ngayDi, dichVuThieuNgay: info.dichVuThieuNgay, thuongMai: thuongMaiCuaDon(phan).tinhTrang,
    soKhoanDoiChieu: dangDoiChieu.size, cumDoiChieu: cumCuaKhoan(receipts, dangDoiChieu, quyen.laDoiTac), so: chuaBietNo ? { ...so, conLai: 0, du: 0 } : so, anGiaVon: quyen.anGiaVon,
    traSau: (await donTraSauTheoId(db, info.orderId)) !== null, // ADR-0168 Đ3 mục 2
    cocConGiu: quyen.cocConGiu, // chủ dự án 12/11 «Chặn tới khi nộp»
    congNoDaiLy: theoNo?.congNo ?? null,
    ...(luatMoi && quyen.phieuDaiLy ? { luatMoi: phanLuatMoi(quyen.phieuDaiLy, phan, quyen.canThuKhach, info.deliveredAt === null ? await tongNopCho(db, info.orderId) : 0) } : {}),
  });
  const coTheGiao = quyen.coTheBamGiao && info.deliveredAt === null && lyGiao === null && !chuaBietNo;
  const soDu = congTyId ? soDuTheoBen(boNoPhanDinh(lines.map(toLineRow)), congTyId) : new Map<string, number>();
  const ten = await partyLabels(db, [...soDu.keys()]); // khoá của soDuGiu nằm trong khoá của soDu (lọc bớt dòng)
  // ADR-0251 Q3.2 (B4-R33): «còn … chưa nộp về công ty» (Kế toán) và «Bạn còn … chưa nộp» chỉ là tiền khách đang cầm — bỏ nợ phí đưa đón; lý do giữ «Hoàn thành» vẫn tính phí.
  // ADR-0283: hai loại của bước chốt theo luật sổ mới (nghĩa vụ, thu hộ) cũng không phải tiền khách đang cầm.
  const soDuGiu = congTyId ? soDuTheoBen(boNoPhanDinh(lines.map(toLineRow)).filter((l) => l.kind !== "PHI_DUA_DON" && l.kind !== "MUA_GIA_DAI_LY" && l.kind !== "THU_HO"), congTyId) : new Map<string, number>();
  // Khoản thu chờ Kế toán xác nhận — MỘT định nghĩa (`khoanChoXacNhan`, dùng chung với "đang đối chiếu" của đơn huỷ — ADR-0089 đ2), tách theo NÚT xác nhận:
  // `choXacNhan` = khoản «Công ty thu» (nút «Xác nhận đã nhận» → «Công ty đã nhận»); `choBenKia` = khoản khách trả cho bên đặt / tại quầy nhà cung cấp (nút «Bên kia đã nhận» — ADR-0132).
  const vaiCua = new Map(receipts.map((r) => [r.id, r.collector_role_code]));
  const tatCaCho = [...khoanChoXacNhan(receipts.map(toReceiptRow), lines.map(toLineRow), doiChieu)];
  const choXacNhan = tatCaCho.filter((id) => vaiCua.get(id) === "COMPANY");
  const choBenKia = tatCaCho.filter((id) => vaiCua.get(id) === "BOOKER" || vaiCua.get(id) === "SUPPLIER");
  const choNhanVien = tatCaCho.filter((id) => vaiCua.get(id) === "STAFF"); // ADR-0287: tiền mặt nhân viên đã thu, chỉ ở đơn theo luật sổ mới
  // ADR-0092 Đ2b (V2.6): phần "Công ty thu – CK" CHỜ XÁC NHẬN của từng người khai — nút "Đã nộp" không gộp phần đó (nộp nó = tất toán bằng đường nộp bù).
  const choCuaNguoi = new Map<string, number>();
  for (const l of lines) {
    if (l.kind_code === "HELD" && l.reverses_line_id === null && l.receipt_id !== null && choXacNhan.includes(l.receipt_id)) {
      choCuaNguoi.set(l.debtor_party_id, (choCuaNguoi.get(l.debtor_party_id) ?? 0) + l.amount);
    }
  }
  const lyHoan = lyDoChuaHoanThanh({
    deliveredAt: info.deliveredAt, completedAt: info.completedAt, soDu, tenBen: (id) => ten.get(id)?.label ?? "Một người", daThu: so.daThu,
    phaiThuLucGiao: luatMoi ? null : (hienHanh?.phaiThu ?? null), // ADR-0283 Đ8: đơn theo luật sổ mới không so đã thu bán lẻ với phải thu
    che: cheSoDu(quyen, ai, lines.map(toLineRow), receipts.map(toReceiptRow)),
  });
  const quayDaTra = luatMoi && ai.laKeToan && !quyen.laDoiTac ? [...daTraTheoThuCho(receipts.map(toReceiptRow))].filter(([p, v]) => p !== congTyId && v > 0) : [];
  const tenQuay = quayDaTra.length > 0 ? await partyLabels(db, quayDaTra.map(([p]) => p)) : new Map<string, { label: string }>();
  return {
    phaiThu: phaiThuNay,
    // Dương khi đơn có giảm trừ đã phân định: trang đơn ghi rõ một dòng, không để số "phải thu" đổi không lời giải thích.
    giamTru: hienHanh?.giamTru ?? 0,
    daThu: so.daThu,
    // ADR-0287: ở đơn theo luật sổ mới tiền mặt nhân viên thu còn chờ Kế toán thì CHƯA gọi là «đã thu» — phần đó nói riêng; `daThu` giữ nghĩa «khách đã trả» như biên nhận.
    ...(luatMoi ? { daThuChoKeToan: hieuLuc(receipts.map(toReceiptRow)).filter((r) => r.kind === "CUSTOMER_PAYMENT" && tatCaCho.includes(r.id)).reduce((s, r) => s + r.amount, 0) } : {}),
    conLai: so.conLai,
    du: so.du,
    chuaRo: so.chuaRo,
    lanThu: ganKemKhoanNopCho(ganBienLai(
      lanThuDto(receipts, ai.laKeToan, maDon, quyen.laDoiTac ? { staffId: ai.staffId, partyId: ai.partyId } : null),
      quyen.xemBienLai ? await trangThaiAnhCuaKhoan(db, receipts.map((r) => r.id)) : [],
    ), ai.laKeToan ? await kemKhoanNopChoCuaDon(db, info.orderId) : new Set<string>()),
    bienLaiKhiCongTyCk: ai.laDoiTac && !ai.laKeToan,
    deliveredAt: info.deliveredAt,
    completedAt: info.completedAt,
    lyDoChuaGiao: info.deliveredAt ? null : (lyGiao as LyDoGiuDonDto | null),
    lyDoChuaHoanThanh: info.deliveredAt && !info.completedAt ? (lyHoan as LyDoGiuDonDto | null) : null,
    banDangGiu: ai.partyId ? Math.max(0, soDuGiu.get(ai.partyId) ?? 0) : 0,
    // ADR-0284 Đ7: đơn theo luật sổ mới — tài khoản giữ quyền Đối tác không có lối vào «Nhập khoản thu» (máy chủ từ chối ở `docLanThu`).
    coTheGhiThu: quyen.coTheGhiThu && info.deliveredAt === null && !(luatMoi && quyen.laDoiTac),
    quyenGiao: quyen.coTheBamGiao,
    coTheGiao,
    // ADR-0279 Đ1 mục 4, 7: số X máy sẽ ghi — chỉ gửi cho người bấm được ngay lúc này (hộp hỏi lại hiện số, lệnh gửi lại đúng số).
    // ADR-0283 Đ5: đơn theo luật sổ mới máy không ghi gì về tiền khách trả đối tác.
    mayGhiKhachDaTra: coTheGiao && !luatMoi ? phanMayGhi({ congNoDaiLy: theoNo?.congNo, so }) : 0,
    quyenHoanThanh: quyen.coTheBamHoanThanh,
    coTheHoanThanh: quyen.coTheBamHoanThanh && info.deliveredAt !== null && info.completedAt === null && lyHoan === null,
    laKeToan: ai.laKeToan,
    keToan: ai.laKeToan
      ? {
          // Task 9: tài khoản lai Kế toán + Đối tác chỉ thấy dòng của chính hồ sơ mình (không tên, không số người khác giữ — ADR-0081 điều 4).
          dangGiu: [...soDuGiu].filter(([p, v]) => v > 0 && (!quyen.laDoiTac || p === ai.partyId)).map(([partyId, soTien]) => ({ partyId, ten: ten.get(partyId)?.label ?? "Một người", soTien, choXacNhan: Math.min(soTien, choCuaNguoi.get(partyId) ?? 0) })),
          choXacNhan,
          choBenKia,
          ...(choNhanVien.length > 0 ? { choNhanVien } : {}),
          ...(quayDaTra.length > 0 ? { hoanPhanQuay: quayDaTra.map(([partyId, daTra]) => ({ partyId, ten: tenQuay.get(partyId)?.label ?? "Nhà cung cấp", daTra })) } : {}),
        }
      : null,
    coc: coc && luatMoi ? cocLuatMoi(coc) : coc,
    benKia: quyen.laDoiTac || !quyen.coTheGhiThu || info.deliveredAt !== null ? null : await luaChonBenKia(db, phan),
    kenhThu: await kenhThuChoTrang(db, info.orderId, phan),
    chiTienMat: await chiNhanTienMat(db, info.orderId), // ADR-0225 Đ2 + ADR-0230 Đ2 (đơn «Trả lúc check-in»): cùng một cờ cho giao diện — chỉ tiền mặt, không QR
  };
}

/** ADR-0284 Đ8 mục 1: đơn huỷ theo luật sổ mới mà chưa có khoản nào vào phía Tour Đảo thì không nhãn «giữ lại», không hạn hoàn. Có khoản rồi thì giữ nguyên ADR-0089. */
const cocLuatMoi = (coc: CocDonDto): CocDonDto =>
  coc.daTra + coc.dangDoiChieu + coc.hoanTruocHuy > 0 ? coc : { ...coc, nhan: nhanTienDaTra({ status: "cancelled", deliveredAt: null }).nhan, nhanPhu: null, chuaCoTien: true };

/** Phần chỉ của đơn theo luật sổ mới trong điều kiện bước chốt (ADR-0283 Đ6, Đ12) — MỘT chỗ ghép cho trang đơn và lệnh bấm. */
function phanLuatMoi(phieu: PhieuDaiLyCuaDon, phan: PhanThuongMai | null, canThu: number | null, nopCho: number): NonNullable<Parameters<typeof lyDoChuaGiaoDuoc>[0]["luatMoi"]> {
  const huong = benDatHuong(phan);
  return { benHuongKhac: huong !== null && huong !== phieu.bookerPartyId, nopCho, chuaTinh: phieu.chot?.chuaTinh ?? 0, soLech: phieu.chot?.soLech ?? 0, canThu };
}

const chiNhanTienMat = async (db: D1Database, orderId: string): Promise<boolean> => {
  const k = await kenhThuCuaDon(db, orderId);
  return k?.chiTienMat === true || k?.traLucCheckin === true;
};

/**
 * ADR-0178 Đ1 mục 2 (Task A5): khối «người thu» của trang đơn mang dấu Tắt. Chỉ đơn dấu 0 có khối; dấu 1 / không dấu ⇒ null (giữ như cũ). Không gác theo quyền ghi: người chỉ
 * xem tiền cũng phải biết đơn không có QR công ty. «Người lập là bên đặt được hưởng» = CÙNG `benDatHuong` mà lựa chọn «Khách trả cho đại lý ‹tên›» và lệnh ghi dùng.
 */
async function kenhThuChoTrang(db: D1Database, orderId: string, phan: PhanThuongMai | null): Promise<OrderPaymentsResponse["kenhThu"]> {
  const k = await kenhThuCuaDon(db, orderId);
  if (!k || k.dau !== 0) return null;
  const ten = k.nguoiLap ? (await partyLabels(db, [k.nguoiLap])).get(k.nguoiLap)?.label ?? null : null;
  return { congTyThu: false, nguoiLapTen: ten, nguoiLapLaBenDatHuong: k.nguoiLap !== null && benDatHuong(phan) === k.nguoiLap, nguoiLapPartyId: k.nguoiLap };
}

/**
 * Sổ đại lý đợt 2, Task 12: hai lựa chọn người thu tiền mới của form «Nhập khoản thu» — CÙNG `benDatHuong` / `nhaCungCapCuaDon` mà `docLanThu` dùng khi ghi (giao diện không tự
 * suy). Chỉ tên hồ sơ (và id nhà cung cấp, để gửi lại `{ nhaCungCapPartyId }` / «thu cho»), không số nào của `phan`. Nơi gọi đã loại người xem giữ quyền Đối tác (R-91, R-P12).
 */
async function luaChonBenKia(db: D1Database, phan: PhanThuongMai | null): Promise<OrderPaymentsResponse["benKia"]> {
  const benDat = benDatHuong(phan);
  const ncc = [...nhaCungCapCuaDon(phan).keys()];
  if (!benDat && ncc.length === 0) return null;
  const ten = await partyLabels(db, benDat ? [benDat, ...ncc] : ncc);
  return {
    benDat: benDat ? { ten: ten.get(benDat)?.label ?? "Đại lý của đơn" } : null,
    nhaCungCap: ncc.map((partyId) => ({ partyId, ten: ten.get(partyId)?.label ?? "Nhà cung cấp" })),
  };
}

/** Người xem câu «còn người chưa nộp» (Task 9): Đối tác (kể cả lai) trước; rồi người không được biết giá vốn; còn lại thấy đủ. */
function cheSoDu(quyen: Pick<QuyenXemTien, "laDoiTac" | "anGiaVon">, ai: Pick<NguoiGoi, "partyId">, lines: readonly LineRow[], receipts: readonly ReceiptRow[]): CheSoDu {
  if (quyen.laDoiTac) return { kieu: "doiTac", partyId: ai.partyId };
  if (quyen.anGiaVon) return { kieu: "anNhaCungCap", nhaCungCap: nhaCungCapTheoSo(lines, receipts) };
  return { kieu: "du" };
}

/** Tiền của NHIỀU đơn (danh sách, Trang chủ, "Việc của tôi") — cùng hàm `conLai`. */
type TienMotDon = SoTienDon & { phaiThu: number; giamTru: number; daGiao: boolean; hoanThanh: boolean; ngayDiSomNhat: string | null };
export async function tienNhieuDon(db: D1Database, orderIds: readonly string[]): Promise<Map<string, TienMotDon>> {
  const [base, receipts, hienHanh] = await Promise.all([phaiThuNhieuDon(db, orderIds), receiptsOfOrders(db, orderIds), phaiThuHienHanhNhieuDon(db, orderIds)]);
  const theoDon = new Map<string, ReceiptRow[]>();
  for (const r of receipts) theoDon.set(r.order_id, [...(theoDon.get(r.order_id) ?? []), toReceiptRow(r)]);
  const out = new Map<string, TienMotDon>();
  for (const [id, b] of base) {
    const hh = hienHanh.get(id); // ADR-0116 đ5
    const phaiThu = hh?.phaiThu ?? b.phaiThu;
    out.set(id, { ...conLai(theoDon.get(id) ?? [], phaiThu, b.status), phaiThu, giamTru: hh?.giamTru ?? 0, daGiao: b.deliveredAt !== null, hoanThanh: b.completedAt !== null, ngayDiSomNhat: b.ngayDiSomNhat });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Nhập khoản thu trước "Đã giao" (ADR-0026 đ2, đ4; NT-S3)
// ---------------------------------------------------------------------------------------------------------------------------------------------------
/** ADR-0283 Đ9: đơn theo luật sổ mới (`moi`) thì câu trỏ sang yêu cầu điều chỉnh; đơn khác giữ câu cũ. */
const DA_GIAO = (moi: boolean) => loi(409, "order_delivered", `Đơn đã ở bước Đối tác đã trả đủ: không ghi thêm khoản thu. ${moi ? CHU_SO_MOI.sauChotDuongSua : "Sai sót thì Kế toán dùng “Sửa khoản thu đã ghi”."}`);
export const CHUA_CO_CONG_TY = () => loi(503, "owner_company_missing", "Chưa có hồ sơ công ty chủ — báo người phụ trách hệ thống.");

/** `phan` = phần thương mại của đơn do ROUTE đọc (`phanThuongMaiCuaDon`, sau `can(`) — quyết bên đặt / nhà cung cấp của lần thu (sổ đại lý đợt 2 Task 5, Ruling R-22). */
/**
 * ADR-0196 Đ2: `kho` = kho ảnh biên lai (`env.BIEN_LAI`, vắng khi chưa khai binding). Thứ tự: đọc khoản thu → kiểm ảnh (`docBienLai` — bắt buộc / sai loại / quá cỡ /
 * trần giờ, không ghi gì) → MỘT lô D1: khoản thu, dấu DECLARED, dòng ảnh (chưa lưu), nhật ký chỉ mã → đặt R2 → đánh dấu đã lưu. Đặt R2 hỏng không ném, không 5xx:
 * khoản thu vẫn ghi, dòng ảnh «tải dở dang» (`bienLaiChuaTaiXong`).
 */
export async function ghiLanThu(
  db: D1Database, input: { orderId: string; deliveredAt: string | null; phan: PhanThuongMai | null; raw: unknown; ai: NguoiGoi; kho?: R2Bucket },
): Promise<KetQua<{ bienLaiChuaTaiXong: boolean }>> {
  if (input.deliveredAt) return DA_GIAO((await luatMoiCuaDon(db, input.orderId)) !== null);
  const congTyId = await ownerCompanyId(db);
  if (!congTyId) return CHUA_CO_CONG_TY();
  const receiptsDb = await receiptsOfOrder(db, input.orderId);
  const daCo = receiptsDb.map(toReceiptRow);
  const luatMoi = await luatMoiCuaDon(db, input.orderId);
  const lt = await docLanThu(db, input.raw, input.ai, congTyId, { phan: input.phan, receipts: daCo, kemDaGiao: false, luatMoi });
  if (!lt.ok) return lt;
  // ADR-0178 Đ1 mục 2: đơn mang dấu Tắt chỉ nhận người thu = hồ sơ người lập — kiểm TRƯỚC khi dựng lô (trigger 0144 là lớp sau).
  const kenh = await kiemNguoiThuKenh(db, input.orderId, lt.value);
  if (kenh) return { ok: false, res: kenh };
  // ADR-0182 Đ2 mục 13 (chiều ngược): người đang có khoản nộp chờ của đơn không khai thêm «Công ty thu» (trigger `bil_payment_receipt_nop_cho_cong_ty` là lớp sau).
  if (lt.value.collectorRole === "COMPANY" && (await coNopChoCuaNguoi(db, input.orderId, input.ai.staffId))) return loi(409, "nop_dang_cho", CAU_CONG_TY_THU_TRUNG);
  const boQuaTrung = (input.raw as { boQuaTrung?: unknown } | null | undefined)?.boQuaTrung;
  const trung = kiemTrungTienMat({ receipts: receiptsDb, lt: lt.value, ai: input.ai, raw: boQuaTrung });
  if (!trung.ok) return trung;
  const gd = docGiaoDichCuaLanThu(input.raw, lt.value, input.ai);
  if (!gd.ok) return gd;
  let boQuaMa: { ma: string; lyDo: string } | null = null;
  if (gd.value) {
    const k = await kiemCacMa(db, [{ gd: gd.value, orderId: input.orderId, soTien: lt.value.soTien }], new Set(), boQuaTrung);
    if (!k.ok) return k;
    boQuaMa = k.value;
  }
  const now = new Date();
  const bl = await docBienLai(db, { raw: (input.raw as { bienLai?: unknown } | null | undefined)?.bienLai, lt: lt.value, ai: input.ai, congTyId, coKho: !!input.kho, now });
  if (!bl.ok) return bl;
  const at = now.toISOString();
  const receiptId = crypto.randomUUID();
  const stmts = cauLanThu(db, { orderId: input.orderId, lt: lt.value, stage: "PREPAID", ai: input.ai, congTyId, soLuongA: luatMoi !== null, at, giaoDich: gd.value, receiptId }, (r) => receiptBeforeDeliveredStatement(db, r));
  for (const bq of [trung.value, boQuaMa]) if (bq) stmts.push(cauBoQuaTrung(db, { orderId: input.orderId, by: input.ai.staffId, at, boQua: bq }, "changes() > 0"));
  // ADR-0196 Đ3: dòng ảnh ĐỨNG SAU khoản thu trong cùng lô (lính gác EXISTS khoản thu) — khoản thu luôn là câu ĐẦU (kq[0]).
  const viTriAnh = stmts.length;
  if (bl.value) stmts.push(...cauBienLai(db, { orderId: input.orderId, receiptId, bl: bl.value, by: input.ai.staffId, at }));
  let kq: D1Result[];
  try {
    kq = await db.batch(stmts);
  } catch (e) {
    const k = await loiKhoaKy(db, e, [lt.value.ngayPhatSinh]);
    if (k) return k;
    const m = loiMaTrigger(e) ?? loiTriggerBienLai(e);
    if (m) return m;
    if (loiTrigger(e, "remittance_pending_company")) return loi(409, "nop_dang_cho", CAU_CONG_TY_THU_TRUNG);
    const pdt = loiPhiaDoiTac(e);
    if (pdt) return pdt;
    throw e;
  }
  if ((kq[0]!.meta.changes ?? 0) === 0) return DA_GIAO(luatMoi !== null); // đơn vừa "Đã giao" giữa lúc đọc và lúc ghi (lính gác của câu khoản thu)
  if (!bl.value) return { ok: true, value: { bienLaiChuaTaiXong: false } };
  // Khoản thu đã chèn mà dòng ảnh không (không thể khi trigger còn — lưới phòng): báo «chưa tải xong», không 5xx.
  if ((kq[viTriAnh]!.meta.changes ?? 0) === 0) return { ok: true, value: { bienLaiChuaTaiXong: true } };
  const daLuu = input.kho ? await datBienLai(db, input.kho, { receiptId, anhId: bl.value.anhId, bytes: bl.value.tep.bytes, loai: bl.value.tep.loai, luc: () => new Date().toISOString() }) : false;
  return { ok: true, value: { bienLaiChuaTaiXong: !daLuu } };
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// "Đã giao – đã thu đủ" (ADR-0025 điều 3–4; kế hoạch §3.3 — MỘT lô: [câu bảo vệ dispatch] → câu orders → [khoản thu] → phiếu Đã giao (trigger kiểm tiền, bản chụp)
// → dòng thương mại (sổ đại lý đợt 2, ADR-0079 điều 2: HOA_HONG / GIA_VON từng dòng dịch vụ, GIAM_GIA_BEN_DAT) → nhật ký)
// ---------------------------------------------------------------------------------------------------------------------------------------------------
export const loiTrigger = (e: unknown, ma: string): boolean => new RegExp(`\\b${ma}:`).test(e instanceof Error ? e.message : String(e));

export async function daGiao(
  db: D1Database,
  /** `laDoiTac` = người bấm giữ quyền Đối tác (`holdsPartner`) — câu giữ «đang đối chiếu» dùng cụm chung, không tên bên kia (ADR-0132 Hệ quả). */
  /** `traSau` = `traSauCuaDon` của đơn (null = không phải đơn Trả sau) — BẮT BUỘC: route tính, vì tra-sau.ts đã import tệp này (tránh vòng). */
  /**
   * ADR-0279 Đ1: `phieuDaiLy` = hàm đọc phiếu công nợ của đơn (route truyền — tránh vòng import; null = không phải đơn đại lý), gọi SÁT trước lô, sau mọi lần đọc khác (Đ1 mục 8:
   * điều kiện «Công nợ còn lại ≤ 0» chỉ canh ở mã). `mayGhiDaThay` = số X trình duyệt đã hiện trong hộp hỏi lại (thân `khachDaTraDoiTac`); máy chủ tính lại, lệch ⇒ 409 (Đ1 mục 7).
   */
  input: {
    orderId: string; info: ThongTinGiaoDon; phan: PhanThuongMai | null; ai: NguoiGoi; canCauBaoVe: boolean; rawLanThu: unknown; laDoiTac: boolean; anGiaVon: boolean; traSau: { cocConGiu?: number } | null;
    phieuDaiLy: () => Promise<PhieuDaiLyCuaDon | null>; mayGhiDaThay: unknown;
    /** ADR-0283 Đ6: số còn phải thu hộ của khách (R) do gốc lắp ráp tiêm (`ctx.soCanThuKhach`) — billing không đọc hai số của khách. Đọc TRƯỚC phiếu. null = không đọc được ⇒ chưa chốt. */
    canThuKhach: () => Promise<number | null>;
  },
): Promise<KetQua<null>> {
  const { info, ai } = input;
  // Chủ dự án 12/11 «Chặn tới khi nộp»: đơn Trả sau mà không tính được số cọc còn ở tay đối tác ⇒ 503, không đoán «hết cọc» (khuôn cổng huỷ của ADR-0197).
  if (khongTinhDuocCoc(input.traSau, info)) {
    return loi(503, "tra_sau_khong_doc_duoc", "Chưa tính được tiền cọc của đơn trả sau — thử lại sau ít phút.");
  }
  const congTyId = await ownerCompanyId(db);
  if (!congTyId) return CHUA_CO_CONG_TY();
  const tm = thuongMaiCuaDon(input.phan);
  const receiptsDb = await receiptsOfOrder(db, input.orderId);
  const luatMoi = await luatMoiCuaDon(db, input.orderId);
  let lt: LanThuHopLe | null = null;
  if (input.rawLanThu !== undefined && input.rawLanThu !== null) {
    const doc = await docLanThu(db, input.rawLanThu, ai, congTyId, { phan: input.phan, receipts: receiptsDb.map(toReceiptRow), kemDaGiao: true, luatMoi });
    if (!doc.ok) return doc;
    lt = doc.value;
    // ADR-0178 Đ1 mục 2: khoản thu kèm «Đối tác đã trả đủ» của đơn mang dấu Tắt — kiểm TRƯỚC lô (đơn không sang «Đối tác đã trả đủ»).
    const kenh = await kiemNguoiThuKenh(db, input.orderId, lt);
    if (kenh) return { ok: false, res: kenh };
    // ADR-0182 Đ2 mục 13 (chiều ngược): cùng chốt với `ghiLanThu` — người có khoản nộp chờ của đơn không khai «Công ty thu» kèm «Đối tác đã trả đủ».
    if (lt.collectorRole === "COMPANY" && (await coNopChoCuaNguoi(db, input.orderId, ai.staffId))) return loi(409, "nop_dang_cho", CAU_CONG_TY_THU_TRUNG);
  }
  let gd: GiaoDich | null = null;
  const boQuaGhi: { ma: string; lyDo: string }[] = [];
  if (lt) {
    const boQuaTrung = (input.rawLanThu as { boQuaTrung?: unknown } | null | undefined)?.boQuaTrung;
    const trung = kiemTrungTienMat({ receipts: receiptsDb, lt, ai, raw: boQuaTrung });
    if (!trung.ok) return trung;
    if (trung.value) boQuaGhi.push(trung.value);
    const d = docGiaoDichCuaLanThu(input.rawLanThu, lt, ai);
    if (!d.ok) return d;
    gd = d.value;
    if (gd) {
      const k = await kiemCacMa(db, [{ gd, orderId: input.orderId, soTien: lt.soTien }], new Set(), boQuaTrung);
      if (!k.ok) return k;
      if (k.value) boQuaGhi.push(k.value);
    }
  }
  // Kiểm TRƯỚC lô (để trả câu dễ hiểu) — tính cả khoản thu nhập ở bước này. Máy chủ vẫn kiểm lại TRONG lô (câu orders + trigger billing).
  const receipts = receiptsDb.map(toReceiptRow);
  // ADR-0120 Điều 1.2 + ADR-0132: khoản đang đối chiếu (đã có + khoản đang nhập kèm nếu người bấm không phải Kế toán) chặn "Đã giao".
  const dangDoiChieu = khoanMoiDoiChieu(receipts, (await reconOfOrder(db, input.orderId)).map(toDoiChieuRow));
  const kemDoiChieu = lt !== null && canDoiChieu({
    kind: "CUSTOMER_PAYMENT", collectorRole: lt.collectorRole, collectorPartyId: lt.collectorPartyId, method: lt.hinhThuc, nguoiGhiPartyId: ai.partyId ?? congTyNeuKeToan(ai, congTyId),
    nguoiGhiLaKeToan: ai.laKeToan, congTyId, soLuongA: luatMoi !== null,
  });
  const soKhoanDoiChieu = dangDoiChieu.size + (kemDoiChieu ? 1 : 0);
  const cum = [...cumCuaKhoan(receiptsDb, dangDoiChieu, input.laDoiTac), ...(kemDoiChieu && lt ? [cumDoiChieu({ collectorRole: lt.collectorRole, ten: null, anTen: true })] : [])];
  if (lt) receipts.push(lanThuMoiRow(lt, "moi"));
  const homNay = vnToday(new Date());
  const so = conLai(receipts, info.phaiThu, info.status);
  // ADR-0279 Đ1: đơn đại lý đã xác nhận ⇒ điều kiện tiền là Công nợ còn lại. Đọc phiếu SAU mọi lần đọc khác, sát trước lô (mục 8). ADR-0280 Đ1 mục 4: vẫn hỏi `theoCongNoDaiLy`
  // cả khi lệnh CÓ kèm khoản thu của người bấm (bản 3.115 thì không hỏi, nên lệnh có kèm rơi xuống luật bán lẻ — lối đi đã đóng).
  const xetCongNo = info.status === "confirmed" && info.deliveredAt === null;
  const kenh = xetCongNo ? await kenhThuCuaDon(db, input.orderId) : undefined;
  const canThu = xetCongNo && luatMoi ? await input.canThuKhach() : null;
  const nopCho = xetCongNo && luatMoi ? await tongNopCho(db, input.orderId) : 0;
  const phieu = xetCongNo ? await input.phieuDaiLy() : null;
  const theoNo = xetCongNo ? theoCongNoDaiLy({ phieu, phan: input.phan, kenh, soLuongA: luatMoi !== null }) : null;
  // Đơn theo luật sổ mới luôn có phiếu và ba số của bước chốt; thiếu là đơn vừa đổi giữa lúc đọc — không rơi về luật bán lẻ.
  if (xetCongNo && luatMoi && (!theoNo || !phieu?.chot)) return loi(409, "stale", CAU_DON_VUA_DOI);
  // ADR-0280 Đ1 mục 4: đơn đi luật công nợ mà lệnh kèm khoản thu ⇒ 409, không ghi gì (trả về TRƯỚC mọi câu ghi). Câu: còn nợ thì đúng câu chặn đã duyệt; hết nợ thì câu «tải lại»
  // sẵn có (màn trang đơn không gửi kiểu lệnh này — bấm lại từ màn vừa tải thì lệnh không kèm khoản thu). Hai câu này là câu TẠM dùng chữ đã có: sổ điều phối ADR-0280, câu hỏi 1.
  if (theoNo && lt) {
    return theoNo.congNo > 0 ? loi(409, "not_deliverable", cauDoiTacConNo(dong(theoNo.congNo))) : loi(409, "stale", "Số tiền đã thu vừa thay đổi — tải lại màn hình rồi thử lại.");
  }
  const ly = lyDoChuaGiaoDuoc({
    status: info.status, deliveredAt: info.deliveredAt, homNay, ngayDi: info.ngayDi, dichVuThieuNgay: info.dichVuThieuNgay, thuongMai: tm.tinhTrang, soKhoanDoiChieu, cumDoiChieu: cum,
    so, anGiaVon: input.anGiaVon, traSau: input.traSau !== null, // ADR-0168 Đ3 mục 2
    cocConGiu: input.traSau?.cocConGiu, // chủ dự án 12/11 «Chặn tới khi nộp»
    congNoDaiLy: theoNo?.congNo ?? null,
    ...(luatMoi && phieu ? { luatMoi: phanLuatMoi(phieu, input.phan, canThu, nopCho) } : {}),
  });
  if (ly) return loi(409, ly.ma === "already_delivered" ? "order_delivered" : ly.ma === "stale" ? "stale" : "not_deliverable", ly.cau);
  // ADR-0279 Đ1 mục 4, 7: phần chênh X do MÁY CHỦ tính; số trình duyệt đã hiện (vắng = 0) lệch ⇒ 409 «tải lại», không nhận số người dùng tự gõ (khuôn của khoản nộp).
  // ADR-0283 Đ5: đơn theo luật sổ mới máy không ghi khoản nào, nên màn cũ gửi số khác 0 cũng bị từ chối ở đây.
  const mayGhi = luatMoi ? 0 : phanMayGhi({ congNoDaiLy: theoNo?.congNo, so });
  const daThay = input.mayGhiDaThay === undefined || input.mayGhiDaThay === null ? 0 : input.mayGhiDaThay;
  if (daThay !== mayGhi) return loi(409, "stale", "Số tiền đã thu vừa thay đổi — tải lại màn hình rồi thử lại.");
  if (input.canCauBaoVe && !ai.partyId) return loi(403, "forbidden", "Chỉ hướng dẫn viên đang phụ trách đơn mới bấm được Xác nhận đối tác đã trả đủ.");
  // Dòng thương mại (ADR-0079 điều 2, C1 = A): tới đây tình trạng chỉ còn DU / KHONG_NGUOI_HUONG (THIEU, VUOT đã trả 409 ở trên). Giảm giá bên đặt chịu =
  // thành tiền trước giảm − phải thu lúc giao (giảm giá HIỆU LỰC — ADR-0109; lưới (iv) của 0112 đòi đúng từng đồng). Dữ liệu trái tình trạng ⇒ hàm NÉM (500), không lấy 0.
  const nguoiHuong = tm.tinhTrang.trangThai === "DU" ? tm.tinhTrang.nguoiHuongPartyId : null;
  // ADR-0283 Đ5: đơn theo luật sổ mới ghi thẳng nghĩa vụ theo giá đại lý và phần Tour Đảo đã thu hộ (hai số đọc cùng lượt với Công nợ còn lại, sát trước lô), không hoa hồng, không giảm giá.
  const dongTm = luatMoi && theoNo && phieu?.chot
    ? sinhPhieuChotLuatMoi({ congTyId, benDatPartyId: theoNo.benDat, nghiaVu: phieu.chot.nghiaVu, thuHo: phieu.chot.thuHo, dong: tm.dong })
    : sinhPhieuDaGiao({ congTyId, nguoiHuongPartyId: nguoiHuong, giamGiaBenDat: Math.max(0, tm.gross - info.phaiThu), dong: tm.dong });

  const at = new Date().toISOString();
  const stmts: D1PreparedStatement[] = [];
  if (input.canCauBaoVe) stmts.push(cauBaoVeNguoiPhuTrach(db, input.orderId, ai.partyId!));
  stmts.push(datGiaoStatement(db, { orderId: input.orderId, at, by: ai.staffId, expectedUpdatedAt: info.updatedAt, expectedAdjSeq: info.adjSeq, homNay, sauCauBaoVe: input.canCauBaoVe }));
  if (lt) stmts.push(...cauLanThu(db, { orderId: input.orderId, lt, stage: "AT_DELIVERY", ai, congTyId, soLuongA: luatMoi !== null, at, giaoDich: gd }, (r) => receiptAtDeliveryStatement(db, r, at)));
  // ADR-0279 Đ1 mục 4–6: khoản «khách đã trả đại lý» do MÁY ghi (người thu là bên đặt, hình thức «Khác»), CÙNG lô với bước này — một câu hỏng thì không ghi gì. Nhánh riêng: không qua
  // `docLanThu` (đường người dùng gửi `ben_dat` kèm bước này vẫn bị cấm), không qua cổng `kiemNguoiThuKenh` (mục 6; `theoCongNoDaiLy` đã loại đơn mà trigger 0144 sẽ chặn).
  if (theoNo && mayGhi > 0) {
    const ltMay: LanThuHopLe = { soTien: mayGhi, hinhThuc: "OTHER", collectorRole: "BOOKER", collectorPartyId: theoNo.benDat, collectedForPartyId: null, ngayPhatSinh: homNay, ghiChu: null };
    stmts.push(...cauLanThu(db, { orderId: input.orderId, lt: ltMay, stage: "AT_DELIVERY", ai, congTyId, soLuongA: false, at, mayGhi: true }, (r) => receiptAtDeliveryStatement(db, r, at)));
  }
  const postingId = crypto.randomUUID();
  // R-P8: MỌI phiếu Đã giao mới mang `gross_snapshot` (kể cả đơn khách lẻ không dòng thương mại) — chữ ký `postingIfDeliveredAtStatement` bắt buộc trường này.
  stmts.push(postingIfDeliveredAtStatement(db, { id: postingId, kind: "DELIVERED", orderId: input.orderId, reason: null, reversesPostingId: null, occurredDate: homNay, dueSnapshot: info.phaiThu, grossSnapshot: tm.gross, collectedSnapshot: luatMoi ? (phieu?.chot?.thuHo ?? 0) : null, at, by: ai.staffId, ghiTien: ai.ghiTien }, at));
  // Dòng thương mại NGAY sau phiếu (lính gác "phiếu đã chèn" của LINE_IF_POSTING): phiếu thua ⇒ không dòng nào. Mỗi dòng > 0 nên câu áp đổi đúng 1 dòng.
  for (const d of dongTm) stmts.push(lineIfPostingStatement(db, lineOf(d, postingId, input.orderId, null, at, ai.staffId)));
  // Nhật ký LUÔN cuối lô: `changes() > 0` của câu ngay trước (phiếu, hoặc dòng thương mại cuối — chỉ áp khi phiếu đã chèn) — bên thua không để lại dòng nào.
  stmts.push(auditStatement(db, { orderId: input.orderId, staffId: ai.staffId, action: "order_delivered", at }, "changes() > 0"));
  for (const bq of boQuaGhi) stmts.push(cauBoQuaTrung(db, { orderId: input.orderId, by: ai.staffId, at, boQua: bq }, "changes() > 0"));
  try {
    await db.batch(stmts);
  } catch (e) {
    // Phiếu Đã giao ghi ngày hôm nay (không khoá được); khoản thu nhập kèm (Kế toán / Toàn quyền ghi lùi ngày) có thể thuộc tháng vừa bị khoá.
    const k = await loiKhoaKy(db, e, [homNay, ...(lt ? [lt.ngayPhatSinh] : [])]);
    if (k) return k;
    const m = loiMaTrigger(e);
    if (m) return m;
    // Sổ đại lý đợt 2 (0112): lớp 2 thiếu bản chụp (`delivered_terms`) và bốn lưới số thương mại ⇒ cùng câu lời thường của lý do giữ (rules.ts), không lộ mã thô.
    const tmLoi = cauLoiCsdlThuongMai(e, input.anGiaVon);
    if (tmLoi) return loi(409, "not_deliverable", tmLoi);
    // Trigger 0099 không phân biệt vai người thu (Công ty thu – CK, khách trả bên đặt / quầy nhà cung cấp) ⇒ câu chung (Ruling ở sổ thi công).
    if (loiTrigger(e, "delivered_reconciling")) return loi(409, "not_deliverable", "Còn khoản đang chờ Kế toán đối chiếu / xác nhận — tải lại màn hình rồi thử lại.");
    // ADR-0283 Đ5 (lớp CSDL): có khoản thu chen giữa lúc đọc và lúc ghi ⇒ dòng thu hộ không còn bằng tổng khoản thu.
    if (loiTrigger(e, "basis_collected_mismatch")) return loi(409, "stale", "Số tiền đã thu vừa thay đổi — tải lại màn hình rồi thử lại.");
    if (loiTrigger(e, "delivered_not_paid")) return loi(409, "not_deliverable", "Số tiền đã thu vừa thay đổi — tải lại màn hình rồi thử lại.");
    if (loiTrigger(e, "order_delivered")) return loi(409, "order_delivered", "Đơn đã ở bước Đối tác đã trả đủ.");
    if (loiTrigger(e, "remittance_pending_company")) return loi(409, "nop_dang_cho", CAU_CONG_TY_THU_TRUNG); // ADR-0182 Đ2 mục 13 (lớp CSDL, khe đọc–ghi)
    // ADR-0279: khoản máy ghi bị trigger 0144 chặn (hồ sơ người lập vừa đổi giữa lúc đọc và lúc ghi) ⇒ không ghi gì, tải lại — không 5xx.
    if (loiTrigger(e, "partner_channel_collector")) return loi(409, "stale", "Đơn vừa thay đổi (số khách, Hướng dẫn viên, ngày đi…) — tải lại màn hình rồi thử lại.");
    throw e;
  }
  const sau = await thongTinGiaoDon(db, input.orderId);
  if (sau?.deliveredAt === at) return { ok: true, value: null };
  // Lô không áp (thua khoá lạc quan / không còn là người phụ trách / vừa đổi ngày hay bên đặt): đọc lại để trả đúng lý do.
  if (sau && sau.deliveredAt) return loi(409, "order_delivered", "Đơn vừa được người khác bấm Xác nhận đối tác đã trả đủ.");
  return loi(409, "stale", "Đơn vừa thay đổi (số khách, Hướng dẫn viên, ngày đi…) — tải lại màn hình rồi thử lại.");
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// "Hoàn thành" (ADR-0025 điều 6–7; khuôn V1: câu orders đầu → phiếu Hoàn thành (trigger kiểm còn ai nợ công ty) → nhật ký)
// ---------------------------------------------------------------------------------------------------------------------------------------------------
export async function hoanThanh(db: D1Database, input: { orderId: string; info: ThongTinGiaoDon; ai: NguoiGoi }): Promise<KetQua<null>> {
  const { info, ai } = input;
  const congTyId = await ownerCompanyId(db);
  if (!congTyId) return CHUA_CO_CONG_TY();
  const lines = (await linesOfOrder(db, input.orderId)).map(toLineRow);
  // ADR-0116: khoản nợ theo phân định không chặn Hoàn thành; tiền đang giữ vẫn chặn (lớp CSDL: bil_posting_completed_settled, 0135).
  const soDu = soDuTheoBen(boNoPhanDinh(lines), congTyId);
  const ten = await partyLabels(db, [...soDu.keys()]);
  // ADR-0088 đ5: I1 (đã thu ròng = phải thu hiện hành = phải thu lúc giao − giảm trừ đã phân định) — lớp CSDL: trigger bil_posting_completed_due (0135).
  // ADR-0283 Đ8: đơn theo luật sổ mới bỏ vế này — chỉ xét còn bên nào nợ Công ty theo sổ (sổ không ghi tiền khách trả đối tác nên không so được).
  const [cacLanThu, dueCu, luatMoi] = await Promise.all([receiptsOfOrder(db, input.orderId), phaiThuHienHanh(db, input.orderId), luatMoiCuaDon(db, input.orderId)]);
  const due = luatMoi ? null : dueCu;
  const ly = lyDoChuaHoanThanh({
    deliveredAt: info.deliveredAt, completedAt: info.completedAt, soDu, tenBen: (id) => ten.get(id)?.label ?? "Một người",
    daThu: conLai(cacLanThu.map(toReceiptRow), info.phaiThu, info.status).daThu, phaiThuLucGiao: due,
    // Task 9: người bấm Hoàn thành có `order.complete` (Kế toán, Toàn quyền — đều có `supply.terms.view`); tài khoản lai Đối tác chỉ thấy dòng của mình.
    che: cheSoDu({ laDoiTac: ai.laDoiTac, anGiaVon: false }, ai, lines, cacLanThu.map(toReceiptRow)),
  });
  if (ly) return loi(409, ly.ma === "already_completed" ? "order_completed" : "not_completable", ly.cau);
  const at = new Date().toISOString();
  const stmts = [
    hoanThanhStatement(db, input.orderId, at, ai.staffId),
    postingIfCompletedAtStatement(db, { id: crypto.randomUUID(), kind: "COMPLETED", orderId: input.orderId, reason: null, reversesPostingId: null, occurredDate: vnToday(new Date()), dueSnapshot: null, at, by: ai.staffId, ghiTien: ai.ghiTien }, at),
    auditStatement(db, { orderId: input.orderId, staffId: ai.staffId, action: "order_completed", at }, "changes() > 0"),
  ];
  try {
    await db.batch(stmts);
  } catch (e) {
    const k = await loiKhoaKy(db, e, [vnToday(new Date())]);
    if (k) return k;
    if (loiTrigger(e, "completed_unsettled")) return loi(409, "not_completable", "Còn người chưa nộp tiền về công ty vì đơn này — tải lại màn hình để xem.");
    if (loiTrigger(e, "completed_due_mismatch")) return loi(409, "not_completable", "Số đã thu khác phải thu lúc xác nhận đối tác đã trả đủ — tải lại màn hình để xem.");
    if (loiTrigger(e, "order_completed")) return loi(409, "order_completed", "Đơn đã Hoàn thành.");
    throw e;
  }
  const sau = await thongTinGiaoDon(db, input.orderId);
  if (sau?.completedAt === at) return { ok: true, value: null };
  if (sau?.completedAt) return loi(409, "order_completed", "Đơn vừa được người khác bấm Hoàn thành.");
  return loi(409, "stale", "Đơn vừa thay đổi — tải lại màn hình rồi thử lại.");
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Sổ của Kế toán (ADR-0026 điều 5, 8 — Kế toán / Toàn quyền ghi; "thận trọng": khoản chưa được Kế toán ghi thì chưa coi là đã nộp / đã trả)
// ---------------------------------------------------------------------------------------------------------------------------------------------------
export const docLyDo = (raw: unknown, batBuoc: boolean): KetQua<string | null> => {
  if (raw === undefined || raw === null || raw === "") return batBuoc ? loi(400, "invalid_input", "Cần ghi lý do.") : { ok: true, value: null };
  if (typeof raw !== "string" || raw.trim().length === 0) return batBuoc ? loi(400, "invalid_input", "Cần ghi lý do.") : { ok: true, value: null };
  if (raw.length > 500) return loi(400, "invalid_input", "Lý do / ghi chú tối đa 500 ký tự.");
  if (/\d{8,}/.test(raw.replace(/[\s.-]/g, ""))) return loi(400, "invalid_input", "Lý do / ghi chú không được chứa số điện thoại / số tài khoản.");
  return { ok: true, value: raw.trim() };
};
export const docSoTien = (raw: unknown): KetQua<number> =>
  typeof raw === "number" && Number.isInteger(raw) && raw > 0 && raw <= MAX_SO_TIEN ? { ok: true, value: raw } : loi(400, "invalid_input", "Số tiền phải là số nguyên dương (đồng).");
/** Ngày phát sinh do Kế toán chọn (đường ghi sổ): tháng đã khoá ⇒ 409 `period_closed`; `kyDaKhoa` do hàm gọi đọc một lần ở đầu lệnh (`layKyDaKhoa`). */
export const docNgay = (raw: unknown, kyDaKhoa: (ngay: string) => boolean): KetQua<string> => {
  const n = ngayPhatSinh({ chon: raw, homNay: vnToday(new Date()), laKeToan: true, kyDaKhoa });
  if (n.ok) return { ok: true, value: n.value };
  return n.khoa ? loi(409, "period_closed", n.message) : loi(400, "invalid_input", n.message);
};

/**
 * "Công ty đã nhận": Kế toán xác nhận khoản "Công ty thu" do người khác khai. Hai đường (ADR-0120 Điều 1):
 *  - khoản MỚI (có dấu DECLARED, chưa CONFIRMED): ghi dấu CONFIRMED + mã giao dịch (nếu chuyển khoản) + nhật ký — KHÔNG sinh dòng nợ nào;
 *  - khoản CŨ (đã có dòng giữ hộ trước ngày áp luật): phiếu COMPANY_RECEIVED = dòng đảo của dòng giữ hộ trên người khai (H3, ADR-0092 Đ2b) — dữ liệu cũ không đổi.
 * Phân biệt bằng DỮ LIỆU: còn dòng giữ hộ chưa bị đảo ⇒ khoản cũ; còn DECLARED chưa CONFIRMED (khoản thu chưa bị đảo) ⇒ khoản mới.
 */
export async function xacNhanCongTyNhan(db: D1Database, input: { receiptId: string; raw: unknown; ai: NguoiGoi }): Promise<KetQua<{ orderId: string }>> {
  const rc = await receiptById(db, input.receiptId);
  if (!rc) return loi(404, "not_found", "Không tìm thấy khoản thu.");
  if (rc.collector_role_code !== "COMPANY") return loi(409, "invalid_state", "Khoản thu này không phải khoản Công ty thu.");
  const cho = [];
  for (const l of await linesOfReceipt(db, rc.id)) if (l.kind_code === "HELD" && l.reverses_line_id === null && !(await lineReversed(db, l.id))) cho.push(l);
  const recon = (await reconOfReceipt(db, rc.id)).map(toDoiChieuRow);
  const daDao = rc.reverses_id !== null || (await receiptsOfOrder(db, rc.order_id)).some((x) => x.reverses_id === rc.id);
  const laKhoanMoi = cho.length === 0 && !daDao && khoanMoiDoiChieu([{ id: rc.id, collectorRole: "COMPANY" }], recon).size > 0;
  if (cho.length === 0 && !laKhoanMoi) return loi(409, "invalid_state", "Khoản này không còn chờ xác nhận.");
  const dongDon = (await linesOfOrder(db, rc.order_id)).map(toLineRow);
  if (!laKhoanMoi) {
    // ADR-0092 Đ2b (TNV-VP01): một dòng giữ hộ tất toán MỘT lần — "Công ty đã nhận" chỉ khi người khai còn giữ hộ trên đơn ≥ số dòng giữ hộ (chưa bị "Nộp").
    // Số giữ hộ chỉ cộng HELD / SETTLEMENT / REFUND (`soDuGiuHo` — P10: dòng hoa hồng / giảm giá / giá vốn của «Đã giao» không làm khoản «đã tất toán»), đúng tập
    // của trigger `bil_debt_line_held_once` (0112) — lớp 2 của chính lệnh này.
    const conNo = soDuGiuHo(dongDon, cho[0]!.debtor_party_id, cho[0]!.creditor_party_id);
    if (conNo < cho.reduce((t, l) => t + l.amount, 0)) return loi(409, "held_already_settled", CAU_DA_NOP);
  }
  const b = (input.raw ?? {}) as Record<string, unknown>;
  const ngay = docNgay(b.ngayPhatSinh, await layKyDaKhoa(db));
  if (!ngay.ok) return ngay;
  // ADR-0092 Đ6 đường 1 + C1: khoản chuyển khoản ghi TỪ mốc cắt bắt buộc mã; khoản cũ hơn mốc không bắt buộc (nhập thì vẫn gắn và kiểm). Tiền mặt không nhận mã.
  const laCK = rc.method_code === "BANK_TRANSFER";
  const moc = laCK ? await mocMaGiaoDich(db) : null;
  const d = docGiaoDich(b, { choPhep: laCK, batBuoc: laCK && (moc === null || rc.created_at >= moc) });
  if (!d.ok) return loi(400, d.ma, d.cau);
  let boQuaMa: { ma: string; lyDo: string } | null = null;
  if (d.value) {
    const k = await kiemCacMa(db, [{ gd: d.value, orderId: rc.order_id, soTien: rc.amount }], new Set(), b.boQuaTrung);
    if (!k.ok) return k;
    boQuaMa = k.value;
  }
  const at = new Date().toISOString();
  const ganMa = d.value ? cauGanMa(db, { receiptId: rc.id, orderId: rc.order_id, gd: d.value, at, by: input.ai.staffId }) : [];
  let stmts: D1PreparedStatement[];
  if (laKhoanMoi) {
    // Khoản MỚI: dấu CONFIRMED (trigger 0099 canh "còn chờ" và mã), nhật ký chỉ khi dấu đã chèn; không phiếu, không dòng nợ.
    stmts = [
      ...ganMa,
      reconInsertStatement(db, { id: crypto.randomUUID(), receiptId: rc.id, kind: "CONFIRMED", occurredDate: ngay.value, at, by: input.ai.staffId }),
      auditStatement(db, { orderId: rc.order_id, staffId: input.ai.staffId, action: "ledger_company_received", at }, "changes() > 0"),
    ];
  } else {
    const postingId = crypto.randomUUID();
    stmts = [
      ...ganMa,
      postingPlainStatement(db, { id: postingId, kind: "COMPANY_RECEIVED", orderId: rc.order_id, reason: null, reversesPostingId: null, occurredDate: ngay.value, dueSnapshot: null, at, by: input.ai.staffId, ghiTien: input.ai.ghiTien }),
      ...cho.map((l) => lineIfPostingStatement(db, lineOf(sinhDongXacNhanCongTy(toLineRow(l)), postingId, rc.order_id, rc.id, at, input.ai.staffId))),
      auditStatement(db, { orderId: rc.order_id, staffId: input.ai.staffId, action: "ledger_company_received", at }),
    ];
  }
  if (boQuaMa) stmts.push(cauBoQuaTrung(db, { orderId: rc.order_id, by: input.ai.staffId, at, boQua: boQuaMa }, "changes() > 0"));
  try {
    await db.batch(stmts);
  } catch (e) {
    const k = await loiKhoaKy(db, e, [ngay.value]);
    if (k) return k;
    const m = loiMaTrigger(e);
    if (m) return m;
    if (/UNIQUE constraint failed: bil_debt_line\.reverses_line_id/.test(e instanceof Error ? e.message : String(e))) return loi(409, "stale", "Khoản này vừa được xác nhận.");
    if (/UNIQUE constraint failed: bil_receipt_recon\./.test(e instanceof Error ? e.message : String(e))) return loi(409, "stale", "Khoản này vừa được xác nhận.");
    if (loiTrigger(e, "recon_not_declared")) return loi(409, "invalid_state", "Khoản này không còn chờ xác nhận.");
    if (loiTrigger(e, "held_already_settled")) return loi(409, "held_already_settled", CAU_DA_NOP);
    throw e;
  }
  return { ok: true, value: { orderId: rc.order_id } };
}

/**
 * «Bên kia đã nhận» (ADR-0132 điều 2, tiêu chí 2, 4): Kế toán xác nhận khoản khách trả cho bên đặt / tại quầy nhà cung cấp do người khác khai (dấu DECLARED). MỘT lô
 * theo thứ tự: dấu CONFIRMED (trigger 0099 `bil_receipt_recon_confirmed` canh «còn DECLARED, lần thu chưa bị đảo»; UNIQUE canh hai người bấm) → phiếu
 * COUNTERPARTY_CONFIRMED → MỘT dòng giữ hộ người thu → công ty đúng số lần thu, mang `receipt_id` của lần thu GỐC (để «đảo lần thu» về sau đảo được nó) — lính
 * ADR-0287 mục 5: cùng lệnh, cùng lô cho TIỀN MẶT nhân viên đã thu ở đơn theo luật sổ mới (vai STAFF, còn dấu chờ) — dòng giữ hộ đứng tên nhân viên, nợ của đối tác giảm từ lúc này;
 * nhật ký mang mã riêng. Khoản nhân viên thu ở đơn cũ không bao giờ có dấu chờ ⇒ vẫn 409 câu cũ.
 * gác «phiếu đã chèn» → nhật ký (`changes() > 0`). Không mã giao dịch ngân hàng: tiền vào tài khoản của bên kia, công ty không có mã (điều 4) — gửi mã ⇒ 400.
 */
/**
 * `congNoConLai` = Công nợ còn lại của đơn (route truyền — tránh vòng import). Tiền mặt nhân viên thu mà vượt số đó (đối tác đã nộp rồi): người bấm phải gửi lại đúng số vượt đã thấy
 * (`vuotDaXem`), cùng luật với xác nhận khoản nộp; ai ghi thêm tiền của đơn giữa lúc đọc và lúc ghi thì 409 tải lại (`mocTienCuaDon`).
 */
export async function xacNhanBenKia(db: D1Database, input: { receiptId: string; raw: unknown; ai: NguoiGoi; congNoConLai: (orderId: string) => Promise<number | null> }): Promise<KetQua<{ orderId: string }>> {
  const rc = await receiptById(db, input.receiptId);
  if (!rc) return loi(404, "not_found", "Không tìm thấy khoản thu.");
  const recon = await reconOfReceipt(db, rc.id);
  const tienMatNv = rc.collector_role_code === "STAFF" && recon.length > 0;
  if ((rc.collector_role_code !== "BOOKER" && rc.collector_role_code !== "SUPPLIER" && !tienMatNv) || !rc.collector_party_id || rc.kind_code !== "CUSTOMER_PAYMENT") {
    return loi(409, "invalid_state", "Khoản thu này không phải khoản khách trả cho đại lý / tại quầy nhà cung cấp.");
  }
  const congTyId = await ownerCompanyId(db);
  if (!congTyId) return CHUA_CO_CONG_TY();
  const cacLanThu = await receiptsOfOrder(db, rc.order_id);
  if (!khoanMoiDoiChieu(cacLanThu.map(toReceiptRow), recon.map(toDoiChieuRow)).has(rc.id)) return loi(409, "invalid_state", "Khoản này không còn chờ xác nhận.");
  const b = (input.raw && typeof input.raw === "object" ? input.raw : {}) as Record<string, unknown>;
  if ((b.maGiaoDich !== undefined && b.maGiaoDich !== null && b.maGiaoDich !== "") || (b.soThucChuyen !== undefined && b.soThucChuyen !== null)) {
    return loi(400, "invalid_input", tienMatNv ? "Tiền mặt không có mã giao dịch ngân hàng." : "Tiền này vào tài khoản của bên kia nên không có mã giao dịch của công ty — Kế toán đối chiếu với bên kia rồi bấm xác nhận.");
  }
  const ngay = docNgay(b.ngayPhatSinh, await layKyDaKhoa(db));
  if (!ngay.ok) return ngay;
  const moc = tienMatNv ? await mocTienCuaDon(db, rc.order_id) : null;
  if (tienMatNv) {
    const conNo = await input.congNoConLai(rc.order_id);
    const vuot = conNo === null ? 0 : soVuotCongNo(rc.amount, conNo);
    if (conNo !== null && vuot > 0 && b.vuotDaXem !== vuot) return loi(409, "nop_vuot_chua_xem", `${cauVuotCongNo(rc.amount, conNo, dong)} ${CHU_SO_MOI.nopVuotTaiLai}`);
  }
  const at = new Date().toISOString();
  const by = input.ai.staffId;
  const postingId = crypto.randomUUID();
  const reconId = crypto.randomUUID();
  const dongGiu: LineDraft = { debtorPartyId: rc.collector_party_id, creditorPartyId: congTyId, amount: rc.amount, kind: "HELD", reversesLineId: null };
  const stmts = [
    moc === null ? reconInsertStatement(db, { id: reconId, receiptId: rc.id, kind: "CONFIRMED", occurredDate: ngay.value, at, by })
      : reconIfMocStatement(db, { id: reconId, receiptId: rc.id, kind: "CONFIRMED", occurredDate: ngay.value, at, by }, rc.order_id, moc),
    postingIfReconStatement(db, { id: postingId, kind: "COUNTERPARTY_CONFIRMED", orderId: rc.order_id, reason: null, reversesPostingId: null, occurredDate: ngay.value, dueSnapshot: null, at, by, ghiTien: input.ai.ghiTien }, reconId),
    lineIfPostingStatement(db, lineOf(dongGiu, postingId, rc.order_id, rc.id, at, by)),
    auditStatement(db, { orderId: rc.order_id, staffId: by, action: tienMatNv ? "ledger_staff_cash_confirmed" : "ledger_counterparty_confirmed", at }, "changes() > 0"),
  ];
  try {
    const kq = await db.batch(stmts);
    if ((kq[0]!.meta.changes ?? 0) === 0) return loi(409, "stale", "Số tiền của đơn vừa thay đổi — tải lại rồi xác nhận lại.");
  } catch (e) {
    const k = await loiKhoaKy(db, e, [ngay.value]);
    if (k) return k;
    if (/UNIQUE constraint failed: bil_receipt_recon\./.test(e instanceof Error ? e.message : String(e))) return loi(409, "stale", "Khoản này vừa được xác nhận.");
    if (loiTrigger(e, "recon_not_declared")) return loi(409, "invalid_state", "Khoản này không còn chờ xác nhận.");
    const pdt = loiPhiaDoiTac(e); // bên đặt của đơn đổi sang chính người thu sau lúc ghi (ADR-0283 Đ2 lớp 7)
    if (pdt) return pdt;
    throw e;
  }
  return { ok: true, value: { orderId: rc.order_id } };
}

/**
 * Nộp / trả (ADR-0026 điều 5), phân bổ theo đơn: `chieu: "nop"` = người đó nộp tiền đang giữ về công ty (dòng quyết toán công ty → người đó);
 * `chieu: "tra"` = công ty trả người đó khoản công ty còn nợ (dòng quyết toán người đó → công ty). Một phiếu, nhiều dòng (mỗi đơn một dòng).
 */
export async function ghiQuyetToan(db: D1Database, input: { raw: unknown; ai: NguoiGoi }): Promise<KetQua<{ orderIds: string[] }>> {
  const b = (input.raw ?? {}) as Record<string, unknown>;
  if (b.chieu !== "nop" && b.chieu !== "tra") return loi(400, "invalid_input", "Chọn nộp về công ty hay công ty trả.");
  if (typeof b.partyId !== "string" || !PARTY_ID_RE.test(b.partyId)) return loi(400, "invalid_input", "Chọn người nộp / người nhận.");
  if (!Array.isArray(b.phanBo) || b.phanBo.length === 0 || b.phanBo.length > 100) return loi(400, "invalid_input", "Chọn đơn và số tiền của từng đơn (tối đa 100 đơn).");
  const phanBo: { orderId: string; amount: number }[] = [];
  for (const p of b.phanBo as unknown[]) {
    const x = (p ?? {}) as Record<string, unknown>;
    if (typeof x.orderId !== "string" || !UUID_RE.test(x.orderId)) return loi(400, "invalid_input", "Mã đơn không hợp lệ.");
    const so = docSoTien(x.soTien);
    if (!so.ok) return so;
    if (phanBo.some((y) => y.orderId === x.orderId)) return loi(400, "invalid_input", "Mỗi đơn chỉ ghi một dòng.");
    phanBo.push({ orderId: x.orderId, amount: so.value });
  }
  const congTyId = await ownerCompanyId(db);
  if (!congTyId) return CHUA_CO_CONG_TY();
  if (b.partyId === congTyId) return loi(400, "invalid_input", "Người nộp / người nhận không thể là công ty.");
  const [nhan, owners] = await Promise.all([partyLabels(db, [b.partyId]), orderOwners(db, phanBo.map((p) => p.orderId))]);
  if (!nhan.get(b.partyId)) return loi(400, "invalid_input", "Không tìm thấy người nộp / người nhận.");
  if (phanBo.some((p) => !owners.has(p.orderId))) return loi(404, "not_found", "Không tìm thấy đơn.");
  const ngay = docNgay(b.ngayPhatSinh, await layKyDaKhoa(db));
  if (!ngay.ok) return ngay;
  const ghiChu = docLyDo(b.ghiChu, false);
  if (!ghiChu.ok) return ghiChu;
  // ADR-0092 Đ2 (TNV-G4 KT04, TNV-VP01): nộp ≤ số người đó đang nợ công ty trên TỪNG đơn; trả ≤ số công ty đang nợ người đó. Lớp CSDL: trigger 0080.
  for (const p of phanBo) {
    const dongDon = await linesOfOrder(db, p.orderId);
    // Tách nhiệm vụ: không tự ghi đã nộp khoản phân định của chính mình. Lớp CSDL: `bil_debt_line_tu_nop`.
    if (b.chieu === "nop" && b.partyId === input.ai.partyId && soDuCap(dongDon.map(toLineRow).filter((l) => l.kind === "ATTRIBUTION"), b.partyId, congTyId) > 0) return loi(409, "attribution_tu_nop", CAU_TU_NOP_PHAN_DINH);
    // ADR-0182 Đ2 mục 13: đơn đang có khoản nộp CHỜ của chính người nộp ⇒ một lần chuyển tiền không ghi được ở hai đường (xác nhận hoặc từ chối khoản đó trước).
    if (b.chieu === "nop" && (await coNopChoCuaBen(db, p.orderId, b.partyId))) return loi(409, "nop_dang_cho", CAU_QUYET_TOAN_TRUNG);
    // ADR-0281 Đ2: «công ty trả» ghi trực tiếp không trả lại khoản nộp trước chờ chốt của đơn (Đ1 — một hàm thuần; trạng thái đơn đọc từ view công bố). Chỉ canh ở lệnh này.
    let nopTruoc = 0;
    if (b.chieu === "tra") {
      const tt = await orderState(db, p.orderId);
      const dongSo = dongDon.map(toLineRow);
      const luatMoi = await luatMoiCuaDon(db, p.orderId);
      // ADR-0283 Đ10, Đ11: đơn luật sổ mới, phía đối tác — trước bước chốt MỌI số Công ty nợ là «Nộp trước», kể cả phần không mang dấu nộp (lớp CSDL: `bil_debt_line_basis_pay_early`).
      nopTruoc = luatMoi && laPhiaDoiTacSoMoi({ benDat: luatMoi.benDat, ben: b.partyId, lines: dongSo })
        ? phanLoaiSoMoi({ so: soDuCap(dongSo, b.partyId, congTyId), daHuy: tt?.status === "cancelled", daChot: tt?.delivered_at != null }).nopTruoc
        : nopTruocChoChot({ lines: dongSo, ben: b.partyId, congTyId, daHuy: tt?.status === "cancelled", daQuaBuoc: tt?.delivered_at != null });
    }
    const k = kiemQuyetToan({ chieu: b.chieu, soDu: soDuCap(dongDon.map(toLineRow), b.partyId, congTyId), soTien: p.amount, maDon: dongDon[0]?.order_code ?? "này", nopTruoc });
    if (!k.ok) return loi(409, k.ma, k.cau);
  }
  const at = new Date().toISOString();
  const postingId = crypto.randomUUID();
  const drafts = b.chieu === "nop"
    ? sinhDongQuyetToan({ nguoiNopPartyId: b.partyId, congTyId, phanBo })
    : phanBo.map((p) => ({ debtorPartyId: b.partyId as string, creditorPartyId: congTyId, amount: p.amount, kind: "SETTLEMENT" as const, reversesLineId: null, orderId: p.orderId }));
  const stmts = [
    postingPlainStatement(db, { id: postingId, kind: "SETTLEMENT", orderId: phanBo.length === 1 ? phanBo[0]!.orderId : null, reason: ghiChu.value, reversesPostingId: null, occurredDate: ngay.value, dueSnapshot: null, at, by: input.ai.staffId, ghiTien: input.ai.ghiTien }),
    ...drafts.map((d) => lineIfPostingStatement(db, lineOf(d, postingId, d.orderId, null, at, input.ai.staffId))),
    auditStatement(db, { staffId: input.ai.staffId, action: "ledger_settlement", at, targetType: "party", targetId: b.partyId, detail: `${b.chieu === "nop" ? "nộp về công ty" : "công ty trả"} · ${phanBo.length} đơn${b.chieu === "tra" && ghiChu.value ? ` · ${ghiChu.value}` : ""}` }), // số chứng từ của Kế toán (lời chủ 25/12/2026) nằm ở ghi chú
  ];
  try {
    await db.batch(stmts);
  } catch (e) {
    const k = await loiKhoaKy(db, e, [ngay.value]);
    if (k) return k;
    // Người khác vừa ghi nộp / xác nhận giữa lúc đọc và lúc ghi → trigger 0080 huỷ cả lô.
    if (loiTrigger(e, "attribution_tu_nop")) return loi(409, "attribution_tu_nop", CAU_TU_NOP_PHAN_DINH);
    if (loiTrigger(e, "settlement_sign_flip")) return loi(409, "stale", "Số tiền người này chưa nộp về công ty vừa thay đổi — tải lại rồi thử lại.");
    if (loiTrigger(e, "tra_truoc_chot")) return loi(409, "stale", "Trạng thái đơn vừa thay đổi — tải lại rồi thử lại.");
    throw e;
  }
  return { ok: true, value: { orderIds: phanBo.map((p) => p.orderId) } };
}

/**
 * Khoản hoàn cho khách thuộc phần nào của đơn (lời chủ 25/12/2026, điểm 4; lát L6) — CHỈ đơn theo luật sổ mới. Ghi vào cột sẵn có `collected_for_party_id` của khoản hoàn («thu cho ai» của khoản thu):
 * quầy nhà cung cấp, hoặc null = Công ty (Tour Đảo). Đơn không có tiền khách trả cho quầy thì không hỏi. Có mà không nói ⇒ từ chối, không đoán: đoán sai là khách bị thu hai lần.
 */
function phanCuaKhoanHoan(i: { raw: unknown; nguoiTra: string; congTyId: string; receipts: readonly ReceiptRow[]; daThu: number; soTien: number }): KetQua<string | null> {
  const quay = new Map([...daTraTheoThuCho(i.receipts)].filter(([id, so]) => id !== i.congTyId && so > 0));
  const chon = i.raw && typeof i.raw === "object" ? (i.raw as { nhaCungCapPartyId?: unknown }).nhaCungCapPartyId : i.raw;
  const phan = quay.has(i.nguoiTra) && chon === undefined ? i.nguoiTra : chon;
  if (phan === undefined && quay.size === 0) return { ok: true, value: null };
  if (phan === undefined && i.raw === undefined) return loi(400, "can_chon_phan_hoan", CHU_SO_MOI.hoanChonPhan);
  if (phan === "tour_dao" && !quay.has(i.nguoiTra)) {
    const con = Math.max(0, i.daThu - [...quay.values()].reduce((s, x) => s + x, 0));
    return i.soTien > con ? loi(400, "invalid_input", CHU_SO_MOI.hoanPhanTourDaoVuot(dong(con))) : { ok: true, value: null };
  }
  if (typeof phan !== "string" || typeof i.raw === "string" || !quay.has(phan) || (quay.has(i.nguoiTra) && phan !== i.nguoiTra)) return loi(400, "invalid_input", CHU_SO_MOI.hoanPhanSai);
  return i.soTien > quay.get(phan)! ? loi(400, "invalid_input", CHU_SO_MOI.hoanPhanQuayVuot(dong(quay.get(phan)!))) : { ok: true, value: phan };
}

/** Hoàn khách (ADR-0026 điều 5, M2): khoản thu "trả lại khách" + (người trả không phải công ty) dòng hoàn khách công ty → người trả. Không hoàn quá số đã thu. */
export async function ghiHoanKhach(db: D1Database, input: { raw: unknown; ai: NguoiGoi }): Promise<KetQua<{ orderId: string }>> {
  const b = (input.raw ?? {}) as Record<string, unknown>;
  if (typeof b.orderId !== "string" || !UUID_RE.test(b.orderId)) return loi(400, "invalid_input", "Mã đơn không hợp lệ.");
  const so = docSoTien(b.soTien);
  if (!so.ok) return so;
  if (typeof b.hinhThuc !== "string" || !(METHOD_CODES as readonly string[]).includes(b.hinhThuc)) return loi(400, "invalid_input", "Chọn hình thức hoàn (tiền mặt, chuyển khoản hoặc khác).");
  const congTyId = await ownerCompanyId(db);
  if (!congTyId) return CHUA_CO_CONG_TY();
  let nguoiTra: string;
  if (b.nguoiTra === "cong_ty") nguoiTra = congTyId;
  else if (b.nguoiTra && typeof b.nguoiTra === "object" && typeof (b.nguoiTra as { partyId?: unknown }).partyId === "string" && PARTY_ID_RE.test((b.nguoiTra as { partyId: string }).partyId)) {
    nguoiTra = (b.nguoiTra as { partyId: string }).partyId;
    if (nguoiTra !== congTyId && !(await partyLabels(db, [nguoiTra])).get(nguoiTra)) return loi(400, "invalid_input", "Không tìm thấy người trả.");
  } else return loi(400, "invalid_input", "Chọn người trả tiền cho khách (Công ty hoặc người chưa nộp tiền về công ty).");
  const [state, receipts] = await Promise.all([orderState(db, b.orderId), receiptsOfOrder(db, b.orderId)]);
  if (!state) return loi(404, "not_found", "Không tìm thấy đơn.");
  // ADR-0089 (H-C7): đơn HUỶ không trả dư tự do — hoàn qua khoản duyệt (lớp CSDL: trigger coc_needs_approval).
  if (state.status === "cancelled") return loi(409, "coc_needs_approval", "Đơn huỷ: hoàn qua “Duyệt hoàn thu trước” rồi “Ghi chi hoàn”.");
  // ADR-0088 đ4 (iv), ADR-0116 đ7: hoàn sau Đã giao chỉ đi qua màn Phân định trách nhiệm (phan-dinh.ts) — route này giữ làm hàng rào (lớp CSDL: trigger bil_receipt_after_delivered, 0135).
  const luatMoi = await luatMoiCuaDon(db, b.orderId);
  if (state.delivered_at) return luatMoi ? DON_MOI_DA_CHOT(CHU_SO_MOI.sauChotHoanKhach) : HOAN_SAU_GIAO();
  const daThu = conLai(receipts.map(toReceiptRow), 0, state.status).daThu;
  if (so.value > daThu) return loi(400, "invalid_input", "Không hoàn quá số khách đã trả.");
  if (!luatMoi && b.thuocPhan !== undefined) return loi(400, "invalid_input", CHU_SO_MOI.hoanPhanKhongAp);
  const thuocPhan = luatMoi ? phanCuaKhoanHoan({ raw: b.thuocPhan, nguoiTra, congTyId, receipts: receipts.map(toReceiptRow), daThu, soTien: so.value }) : { ok: true as const, value: null };
  if (!thuocPhan.ok) return thuocPhan;
  if (nguoiTra !== congTyId) {
    // ADR-0092 Đ3 (KT09): người trả không phải công ty chỉ hoàn trong số đang giữ cho đơn (lớp CSDL: trigger bil_refund_within_held, 0082).
    // ADR-0251 Q3.2: số đang giữ để hoàn khách bỏ dòng phân định và dòng phí đưa đón — đúng tập của trigger `bil_refund_within_held` (0224); nợ phí không thành «tiền giữ».
    const giu = kiemHoanNguoiGiu({ dangGiu: soDuCap((await linesOfOrder(db, b.orderId)).map(toLineRow).filter((l) => l.kind !== "ATTRIBUTION" && l.kind !== "PHI_DUA_DON" && l.kind !== "MUA_GIA_DAI_LY" && l.kind !== "THU_HO"), nguoiTra, congTyId), soTien: so.value });
    if (!giu.ok) return loi(409, giu.ma, giu.cau);
  }
  const ngay = docNgay(b.ngayPhatSinh, await layKyDaKhoa(db));
  if (!ngay.ok) return ngay;
  const ghiChu = docLyDo(b.ghiChu, false);
  if (!ghiChu.ok) return ghiChu;
  const at = new Date().toISOString();
  const receiptId = crypto.randomUUID();
  const stmts: D1PreparedStatement[] = [
    receiptRefundStatement(db, {
      id: receiptId, orderId: b.orderId, kind: "CUSTOMER_REFUND", amount: so.value, collectorPartyId: nguoiTra, collectorRole: nguoiTra === congTyId ? "COMPANY" : "STAFF",
      method: b.hinhThuc, stage: state.delivered_at ? "AT_DELIVERY" : "PREPAID", occurredDate: ngay.value, note: ghiChu.value, at, by: input.ai.staffId, collectedForPartyId: thuocPhan.value,
    }),
    auditStatement(db, { orderId: b.orderId, staffId: input.ai.staffId, action: "ledger_refund", at }),
  ];
  const dong = sinhDongHoanKhach({ nguoiTraPartyId: nguoiTra, congTyId, so: so.value });
  if (dong.length > 0) {
    const postingId = crypto.randomUUID();
    stmts.push(postingIfReceiptStatement(db, { id: postingId, kind: "REFUND", orderId: b.orderId, reason: ghiChu.value, reversesPostingId: null, occurredDate: ngay.value, dueSnapshot: null, at, by: input.ai.staffId, ghiTien: input.ai.ghiTien }, receiptId));
    for (const d of dong) stmts.push(lineIfPostingStatement(db, lineOf(d, postingId, b.orderId, receiptId, at, input.ai.staffId)));
  }
  stmts.push(...(await cauTangChoDon(db, b.orderId, at))); // ADR-0168 Đ2 mục 4: hoàn tiền làm nợ của đơn Trả sau tăng ⇒ tăng phiên bản
  try {
    await db.batch(stmts);
  } catch (e) {
    const k = await loiKhoaKy(db, e, [ngay.value]);
    if (k) return k;
    // Kiểm độc lập T-3: người khác vừa ghi hoàn / đảo khoản thu giữa lúc đọc và lúc ghi → trigger bil_payment_receipt_refund_within_paid huỷ cả lô.
    if (loiTrigger(e, "refund_exceeds_paid")) return loi(409, "stale", "Không hoàn quá số khách đã trả — số đã thu vừa thay đổi, tải lại rồi thử lại.");
    if (loiTrigger(e, "coc_needs_approval")) return loi(409, "coc_needs_approval", "Đơn huỷ: hoàn qua “Duyệt hoàn thu trước” rồi “Ghi chi hoàn”.");
    if (loiTrigger(e, "refund_exceeds_held")) return loi(409, "refund_exceeds_held", "Số hoàn vượt số người này chưa nộp về công ty của đơn — số vừa thay đổi, tải lại rồi thử lại.");
    if (loiTrigger(e, "receipt_after_delivered")) return HOAN_SAU_GIAO();
    throw e;
  }
  return { ok: true, value: { orderId: b.orderId } };
}

/**
 * Điều chỉnh / đảo (ADR-0026 điều 8, Q6 — lý do BẮT BUỘC):
 *  - `{ loai: "dao_lan_thu", receiptId }` — đảo một khoản thu (vd cọc cũ "chưa rõ") + đảo các dòng nợ còn hiệu lực của nó, một phiếu REVERSAL;
 *  - `{ loai: "dao_dong", lineId }` — đảo một dòng nợ;
 *  - `{ loai: "dieu_chinh", … }` — ADR-0115: KHÔNG ghi ở đây nữa; thành yêu cầu CHỜ DUYỆT (`taoYeuCau` trong dieu-chinh.ts), chỉ lúc người thứ hai duyệt mới có phiếu ADJUSTMENT.
 */
export async function ghiDieuChinh(db: D1Database, input: { raw: unknown; ai: NguoiGoi }): Promise<KetQua<{ orderId: string | null }>> {
  const b = (input.raw ?? {}) as Record<string, unknown>;
  const lyDo = docLyDo(b.lyDo, true);
  if (!lyDo.ok) return lyDo;
  const ngay = docNgay(b.ngayPhatSinh, await layKyDaKhoa(db));
  if (!ngay.ok) return ngay;
  const at = new Date().toISOString();
  const by = input.ai.staffId;
  const postingId = crypto.randomUUID();
  if (b.loai === "dao_lan_thu") {
    if (typeof b.receiptId !== "string" || !UUID_RE.test(b.receiptId)) return loi(400, "invalid_input", "Mã khoản thu không hợp lệ.");
    const rc = await receiptById(db, b.receiptId);
    if (!rc) return loi(404, "not_found", "Không tìm thấy khoản thu.");
    if (rc.reverses_id) return loi(409, "invalid_state", "Không huỷ được một dòng huỷ.");
    // ADR-0092 Đ1 (KT06): đảo không được làm đã thu ròng của đơn âm (lớp CSDL: trigger bil_receipt_reversal_net_paid, 0082).
    const [cacLanThu, st] = await Promise.all([receiptsOfOrder(db, rc.order_id), orderState(db, rc.order_id)]);
    if (cacLanThu.some((r) => r.reverses_id === rc.id)) return loi(409, "stale", "Khoản thu này đã bị huỷ.");
    // ADR-0088 đ3: đơn đã ở bước Đã giao — không đảo đơn lẻ (lớp CSDL: trigger bil_receipt_after_delivered, 0083).
    if ((await phaiThuHienHanh(db, rc.order_id)) !== null) return DAO_SAU_GIAO(db, rc.order_id);
    // Kiểm độc lập vòng 2 CAO-2: không đảo riêng một nửa của lệnh chuyển đã ghép đôi (lớp CSDL: trigger coc_transfer_locked).
    if (rc.transfer_of_id || (await transferInOf(db, rc.id)).length > 0) return CHUYEN_KHOA();
    if (st) {
      const rong = kiemDaoLanThu({ daThu: conLai(cacLanThu.map(toReceiptRow), 0, st.status).daThu, goc: toReceiptRow(rc) });
      if (!rong.ok) return loi(409, rong.ma, rong.cau);
    }
    // Người kiểm Task 5 I-1 (ADR-0132): lời khai bên đặt / quầy nhà cung cấp lúc đọc còn chưa «Bên kia đã nhận» thì chưa có dòng giữ hộ nào để đảo; nếu Kế toán
    // khác xác nhận chen giữa lúc đọc và lúc ghi, lô xác nhận đã sinh MỘT dòng giữ hộ mang receipt_id này ⇒ câu đảo có lính gác «vẫn chưa CONFIRMED», không áp ⇒ 409.
    // Vòng 2: đọc DẤU TRƯỚC, dòng giữ hộ SAU (khuôn thay-lan-thu.ts) — xác nhận chen giữa hai lần đọc thì hoặc đã thấy CONFIRMED (dòng đọc sau thấy dòng giữ hộ,
    // đảo đủ), hoặc chưa thấy (câu có lính gác, không áp ⇒ 409). Đọc ngược lại để hở một khe: dòng rỗng mà dấu đã CONFIRMED ⇒ câu đảo không lính gác, dòng mồ côi.
    // ADR-0287 mục 6: tiền mặt nhân viên đã thu đang chờ (vai STAFF) cùng khe đua đó ⇒ cùng lính gác.
    const chuaXacNhan = (rc.collector_role_code === "BOOKER" || rc.collector_role_code === "SUPPLIER" || rc.collector_role_code === "STAFF") && !(await reconOfReceipt(db, rc.id)).some((x) => x.kind_code === "CONFIRMED");
    const dongDao = [];
    for (const l of await linesOfReceipt(db, rc.id)) if (l.reverses_line_id === null && !(await lineReversed(db, l.id))) dongDao.push(l);
    const daoId = crypto.randomUUID();
    const stmts = [
      receiptReversalStatement(db, { id: daoId, occurredDate: ngay.value, note: lyDo.value, at, by, reversesId: rc.id, chuaXacNhan }),
      auditStatement(db, { orderId: rc.order_id, staffId: by, action: "ledger_reversal", at, detail: lyDo.value ?? undefined }, "changes() > 0"),
    ];
    if (dongDao.length > 0) {
      // Phiếu chỉ áp khi dòng đảo lần thu đã chèn (lính gác cả chuỗi: phiếu → dòng `lineIfPosting`).
      stmts.push(postingIfReceiptStatement(db, { id: postingId, kind: "REVERSAL", orderId: rc.order_id, reason: lyDo.value, reversesPostingId: null, occurredDate: ngay.value, dueSnapshot: null, at, by, ghiTien: input.ai.ghiTien }, daoId));
      for (const l of dongDao) stmts.push(lineIfPostingStatement(db, lineOf(sinhDongDao(toLineRow(l)), postingId, rc.order_id, rc.id, at, by)));
    }
    stmts.push(...(await cauTangChoDon(db, rc.order_id, at))); // ADR-0168 Đ2 mục 4–5: đảo khoản thu KHÔNG bị chặn nhưng làm nợ tăng ⇒ tăng phiên bản (chỉ đơn Trả sau)
    try {
      const kq = await db.batch(stmts);
      if ((kq[0]!.meta.changes ?? 0) === 0) return loi(409, "stale", "Khoản này vừa được Kế toán xác nhận — tải lại rồi huỷ khoản thu lại.");
    } catch (e) {
      const k = await loiKhoaKy(db, e, [ngay.value]);
      if (k) return k;
      if (/UNIQUE constraint failed: bil_(payment_receipt\.reverses_id|debt_line\.reverses_line_id)/.test(e instanceof Error ? e.message : String(e))) return loi(409, "stale", "Khoản thu này đã bị huỷ.");
      // ADR-0089 đ15 (mọi lúc — NT-B2): đảo làm đã trả dưới tổng duyệt hoàn cọc của đơn huỷ.
      if (loiTrigger(e, "coc_paid_below_approved")) return loi(409, "coc_paid_below_approved", "Đơn đã duyệt hoàn thu trước — huỷ duyệt phần chưa chi trước khi huỷ khoản thu.");
      // ADR-0092 Đ2b: khoản giữ hộ của khoản thu đã được ghi nộp — đảo lần nộp trước (cùng thứ tự "ghi mới trước, đảo sau").
      if (loiTrigger(e, "held_already_settled")) return loi(409, "held_already_settled", "Tiền của khoản thu này đã được ghi nộp về công ty — huỷ lần ghi nộp trước, rồi mới huỷ khoản thu.");
      if (loiTrigger(e, "net_paid_negative")) return loi(409, "net_paid_negative", "Huỷ khoản thu này làm số đã thu của đơn bị âm — số vừa thay đổi, tải lại rồi thử lại.");
      if (loiTrigger(e, "coc_transfer_locked")) return CHUYEN_KHOA();
      if (loiTrigger(e, "receipt_after_delivered") || loiTrigger(e, "don_moi_da_chot")) return DAO_SAU_GIAO(db, rc.order_id);
      throw e;
    }
    return { ok: true, value: { orderId: rc.order_id } };
  }
  if (b.loai === "dao_dong") {
    if (typeof b.lineId !== "string" || !UUID_RE.test(b.lineId)) return loi(400, "invalid_input", "Mã dòng không hợp lệ.");
    const l = await lineById(db, b.lineId);
    if (!l) return loi(404, "not_found", "Không tìm thấy dòng sổ.");
    if (l.reverses_line_id) return loi(409, "invalid_state", "Không huỷ được một dòng huỷ.");
    if (!l.order_id) return loi(409, "invalid_state", "Dòng không gắn đơn.");
    // BL-SDL2-DAO-DONG-TM (chủ chọn «Chặn» 19/10): dòng thương mại — gốc của phiếu «Đã giao» hay của phiếu điều chỉnh đã duyệt — không huỷ riêng; lệnh đảo ghi ngay,
    // không người thứ hai duyệt (ADR-0115 điều 3) nên sẽ là đường vòng qua luật hai người. Sửa bằng yêu cầu điều chỉnh có duyệt. Câu không nêu số, không nêu bên.
    if (LOAI_DONG_THUONG_MAI.has(l.kind_code)) return DAO_THUONG_MAI();
    if (l.kind_code === "ATTRIBUTION") return loi(409, "attribution_line", "Khoản nợ theo quyết định ai chịu chỉ đổi hoặc huỷ ở màn «Hoàn tiền, bồi thường».");
    // ADR-0251 Q2.5: dòng phí đưa đón chỉ do bốn lệnh của máy ghi (xác nhận, sửa số khách, huỷ, đổi khách) — không đường tay, kể cả «Huỷ dòng sổ». Chữ TẠM, chờ chủ chọn.
    if (l.kind_code === "PHI_DUA_DON") return loi(409, "phi_dua_don_line", "Dòng phí đưa đón đi theo đơn — sửa số khách, đổi khách hoặc huỷ đơn thì sổ tự ghi lại; không huỷ riêng được.");
    // ADR-0092 Đ4: không đảo riêng dòng giữ hộ khi khoản thu sinh ra nó còn hiệu lực (lớp CSDL: trigger bil_held_no_single_reversal, 0082).
    if (l.kind_code === "HELD" && l.receipt_id !== null && !(await receiptsOfOrder(db, l.order_id)).some((r) => r.reverses_id === l.receipt_id)) return HELD_DON_LE();
    // Kiểm toán 14/11 (T2): dòng của phiếu quyết toán một khoản nộp ĐÃ XÁC NHẬN không huỷ riêng — sổ đảo mà khoản vẫn «đã xác nhận». Lớp CSDL: trigger `remittance_line_no_reversal` (0166).
    if (await laPhieuKhoanNopDaXacNhan(db, l.posting_id)) return DAO_KHOAN_NOP();
    const stmts = [
      postingPlainStatement(db, { id: postingId, kind: "REVERSAL", orderId: l.order_id, reason: lyDo.value, reversesPostingId: null, occurredDate: ngay.value, dueSnapshot: null, at, by, ghiTien: input.ai.ghiTien }),
      lineIfPostingStatement(db, lineOf(sinhDongDao(toLineRow(l)), postingId, l.order_id, l.receipt_id, at, by)),
      auditStatement(db, { orderId: l.order_id, staffId: by, action: "ledger_reversal", at, detail: lyDo.value ?? undefined }),
      ...(await cauTangChoDon(db, l.order_id, at)), // ADR-0168 Đ2 mục 4: huỷ dòng nộp / giữ hộ có thể làm nợ tăng ⇒ tăng phiên bản
    ];
    try {
      await db.batch(stmts);
    } catch (e) {
      const k = await loiKhoaKy(db, e, [ngay.value]);
      if (k) return k;
      if (/UNIQUE constraint failed: bil_debt_line\.reverses_line_id/.test(e instanceof Error ? e.message : String(e))) return loi(409, "stale", "Dòng này đã bị huỷ.");
      if (loiTrigger(e, "held_already_settled")) return loi(409, "held_already_settled", "Khoản tiền này đã được ghi nộp về công ty — huỷ lần ghi nộp trước.");
      if (loiTrigger(e, "held_single_reversal")) return HELD_DON_LE();
      if (loiTrigger(e, "remittance_line_no_reversal")) return DAO_KHOAN_NOP();
      throw e;
    }
    return { ok: true, value: { orderId: l.order_id } };
  }
  // `dieu_chinh` (ADR-0115): không còn ghi ngay — route chuyển sang `taoYeuCau` (dieu-chinh.ts), nên không bao giờ tới đây.
  return loi(400, "invalid_input", "Chọn loại: huỷ khoản thu, huỷ dòng sổ hoặc điều chỉnh.");
}

const DAO_SAU_GIAO = async (db: D1Database, orderId: string) =>
  loi(409, "receipt_after_delivered", `Đơn đã tới bước Đối tác đã trả đủ — không huỷ riêng một khoản thu được. ${(await luatMoiCuaDon(db, orderId)) ? CHU_SO_MOI.sauChotDuongSua : "Dùng “Sửa khoản thu đã ghi”."}`);
/** ADR-0088 đ4 (iv); đuôi câu đổi theo ADR-0116 đ7. */
const HOAN_SAU_GIAO = () => loi(409, "refund_after_delivered", CAU_HOAN_SAU_GIAO);
/** ADR-0283 Đ9 (lát L6): lệnh sau bước chốt không còn ở đơn theo luật sổ mới. Lớp CSDL: trigger `bil_receipt_basis_delivered`, `bil_attribution_basis`. */
export const DON_MOI_DA_CHOT = (cau: string) => loi(409, "don_moi_da_chot", cau);
const CHUYEN_KHOA = () =>
  loi(409, "coc_transfer_locked", "Tiền này đã chuyển sang đơn mới — không huỷ riêng một phía của lần chuyển được. Cần sửa thì báo Quản trị hệ thống.");
const DAO_THUONG_MAI = () =>
  loi(409, "commercial_line_needs_approval", "Dòng hoa hồng, giá vốn hay giảm giá bên đặt chịu không huỷ riêng được — tạo yêu cầu điều chỉnh để người thứ hai duyệt.");
const DAO_KHOAN_NOP = () => loi(409, "remittance_line_needs_approval", "Dòng này thuộc một khoản nộp đã xác nhận — không huỷ riêng được. Ghi nhầm thì sửa bằng điều chỉnh có người thứ hai duyệt.");
const HELD_DON_LE = () =>
  loi(409, "held_single_reversal", "Không huỷ riêng dòng tiền nhân viên chưa nộp về công ty khi khoản thu vẫn còn — huỷ khoản thu, hoặc dùng “Xác nhận đã nhận” cho khoản chuyển khoản.");

const LOAI_DONG: Record<string, string> = {
  RECEIPT: "Khoản thu", DELIVERED: "Đối tác đã trả đủ", COMPLETED: "Hoàn thành", COMPANY_RECEIVED: "Công ty đã nhận", COUNTERPARTY_CONFIRMED: "Bên kia đã nhận", SETTLEMENT: "Nộp / trả", REFUND: "Hoàn khách",
  ADJUSTMENT: "Điều chỉnh", REVERSAL: "Huỷ", REPLACEMENT: "Sửa khoản thu đã ghi", ATTRIBUTION: "Quyết định ai chịu",
};

/**
 * "Sổ của tôi" (ADR-0026 điều 7): nợ của CHÍNH hồ sơ mình với công ty — mã đơn, ngày, loại, số tiền, số dư; không tên/SĐT khách (NT-S2).
 * ADR-0165 Đ3 (Task 5): dòng của đơn đã xoá GIỮ NGUYÊN (số không đổi), kèm nhãn «Đơn đã xoá» (`nhanDon`). Người giữ quyền Đối tác không nhận mã đơn của dòng đó — route bỏ
 * bằng `boMaDonDaXoa` (kể cả tài khoản lai, khuôn «có quyền Đối tác là áp»).
 */
export async function soCuaToi(db: D1Database, partyId: string | null): Promise<SoCuaToiResponse> {
  const congTyId = await ownerCompanyId(db);
  if (!partyId || !congTyId) return { dangGiu: 0, khoanPhanDinh: 0, dong: [] };
  // ADR-0116: khoản phân định không phải tiền đang giữ. `soDu` của từng dòng vẫn là số dư sổ (gồm khoản); hai số tổng tách theo từng đơn.
  const theoDon = new Map<string, { giuHo: number; nop: number; khac: number; khoan: number }>();
  let du = 0;
  const dong: SoCuaToiResponse["dong"] = [];
  for (const l of await linesOfParty(db, partyId)) {
    const so = l.debtor_party_id === partyId && l.creditor_party_id === congTyId ? l.amount : l.creditor_party_id === partyId && l.debtor_party_id === congTyId ? -l.amount : 0;
    if (so === 0) continue;
    du += so;
    const d = theoDon.get(l.order_id ?? "") ?? { giuHo: 0, nop: 0, khac: 0, khoan: 0 };
    congVaoTach(d, l.kind_code, so);
    theoDon.set(l.order_id ?? "", d);
    const daXoa = l.don_da_xoa === 1;
    dong.push({ maDon: l.order_code, ngay: l.occurred_date, loai: LOAI_DONG[l.posting_kind] ?? "Khác", soTien: so, soDu: du, ...(daXoa ? { nhanDon: CHU_DON_DA_XOA } : {}) });
  }
  const tach = [...theoDon.values()].map((d) => tachKhoanPhanDinh(d));
  return { dangGiu: tach.reduce((s, t) => s + t.dangGiu, 0), khoanPhanDinh: tach.reduce((s, t) => s + t.phaiNop, 0), dong };
}

/** ADR-0165 Đ3: «Sổ của tôi» cho người giữ quyền Đối tác — dòng của đơn đã xoá (có `nhanDon`) không mang mã đơn. Dòng, số giữ nguyên. */
export const boMaDonDaXoa = (so: SoCuaToiResponse): SoCuaToiResponse => ({ ...so, dong: so.dong.map((d) => (d.nhanDon ? { ...d, maDon: null } : d)) });

/** Loại khoản chờ xác nhận cho màn Kế toán (nút nào xác nhận nó): «Công ty thu» / khách trả cho bên đặt / khách trả tại quầy nhà cung cấp (ADR-0132). */
/** ADR-0287: `nhan_vien` = tiền mặt nhân viên đã thu ở đơn theo luật sổ mới. */
export const loaiCho = (vai: "COMPANY" | "BOOKER" | "SUPPLIER" | "STAFF"): "cong_ty" | "ben_dat" | "nha_cung_cap" | "nhan_vien" => (vai === "BOOKER" ? "ben_dat" : vai === "SUPPLIER" ? "nha_cung_cap" : vai === "STAFF" ? "nhan_vien" : "cong_ty");

/** Số dư theo bên đã tách khoản phân định: `balance` (số dư sổ) − khoản = đang giữ. Bên chỉ có khoản (số dư sổ bằng 0) vẫn hiện. MỘT hàm cho Sổ công nợ và bảng khoá tháng. */
function tachSoDu(soDu: readonly { party_id: string; label: string | null; balance: number }[], khoan: readonly { party_id: string; label: string | null; khoan: number }[]): { partyId: string; ten: string; dangGiu: number; khoan: number }[] {
  const theoBen = new Map(khoan.map((k) => [k.party_id, k]));
  const out = soDu.map((r) => { const k = theoBen.get(r.party_id)?.khoan ?? 0; return { partyId: r.party_id, ten: r.label ?? "—", dangGiu: r.balance - k, khoan: k }; });
  for (const k of khoan) if (!soDu.some((r) => r.party_id === k.party_id)) out.push({ partyId: k.party_id, ten: k.label ?? "—", dangGiu: -k.khoan, khoan: k.khoan });
  return out;
}
/** Số dư cuối ngày cho bảng kiểm khoá tháng (ADR-0080 D1), tách khoản phân định (ADR-0116). */
export async function soDuTheoBenTaiNgay(db: D1Database, ngay: string): Promise<NonNullable<KySoResponse["bangKiem"]>["soDuCuoiThang"]> {
  const [soDu, khoan, moi] = await Promise.all([balancesAt(db, ngay), phanDinhTheoBen(db, ngay), soMoiTheoBen(db, ngay)]);
  // ADR-0283 Đ11: phần của đơn luật sổ mới tách ra ba số, không bù vào «Số dư» của đơn luật cũ. Bên không có đơn luật mới: đúng như trước.
  return (await themBenThieu(db, tachSoDu(soDu, khoan), [...moi.keys()])).map((r) => {
    const m = moi.get(r.partyId);
    return {
      ten: r.ten, soDu: r.dangGiu - (m?.rong ?? 0), ...(r.khoan > 0 ? { khoanPhanDinh: r.khoan } : {}),
      ...(m && m.nopTruoc > 0 ? { nopTruoc: m.nopTruoc } : {}), ...(m && m.noTheoSo > 0 ? { noTheoSo: m.noTheoSo } : {}), ...(m && m.congTyNo > 0 ? { congTyNo: m.congTyNo } : {}),
    };
  });
}
/** ADR-0283 Đ11: phần đơn luật sổ mới của từng bên tính đến ngày `ngay`, phân loại theo TỪNG ĐƠN rồi cộng từng loại (không bù giữa các đơn). `rong` = tổng số dư sổ của các đơn đó, để bỏ khỏi số dư chung. */
async function soMoiTheoBen(db: D1Database, ngay: string): Promise<Map<string, { rong: number; noTheoSo: number; nopTruoc: number; congTyNo: number }>> {
  const out = new Map<string, { rong: number; noTheoSo: number; nopTruoc: number; congTyNo: number }>();
  for (const d of await soDuDonMoi(db, ngay)) {
    const c = out.get(d.ben) ?? { rong: 0, noTheoSo: 0, nopTruoc: 0, congTyNo: 0 };
    const l = phanLoaiSoMoi(d);
    out.set(d.ben, { rong: c.rong + d.so, noTheoSo: c.noTheoSo + l.noTheoSo, nopTruoc: c.nopTruoc + l.nopTruoc, congTyNo: c.congTyNo + l.congTyNo });
  }
  return out;
}
/** Thêm hàng số dư 0 cho bên không có trong view số dư (các đơn của họ cộng lại vừa bằng 0) mà vẫn có số phải hiện. */
async function themBenThieu(db: D1Database, ds: ReturnType<typeof tachSoDu>, ben: readonly string[]): Promise<ReturnType<typeof tachSoDu>> {
  const thieu = [...new Set(ben)].filter((p) => !ds.some((r) => r.partyId === p));
  if (thieu.length === 0) return ds;
  const nhan = await partyLabels(db, thieu);
  return [...ds, ...thieu.map((p) => ({ partyId: p, ten: nhan.get(p)?.label ?? "—", dangGiu: 0, khoan: 0 }))];
}

/**
 * ADR-0281 Đ3 mục 1: tổng khoản nộp trước chờ chốt của TỪNG BÊN — tính theo từng đơn bằng hàm của Đ1 rồi cộng lên. Câu đọc chỉ chọn đơn còn trong khoảng chờ; số do hàm thuần tính
 * (không có nơi thứ hai tự cộng). Bài đối chiếu: tiêu chí 10 ở src/don-doi-tac-theo-no-0280.test.ts. Chỉ đơn luật cũ: đơn luật sổ mới đi `soMoiTheoBen` (ADR-0283 Đ11).
 */
async function nopTruocTheoBen(db: D1Database, congTyId: string | null): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  if (!congTyId) return out;
  const rows = await linesNopTruocChoChot(db);
  const donMoi = await donLuatMoiTrong(db, [...new Set(rows.map((l) => l.order_id))]);
  const lines = rows.filter((l) => !donMoi.has(l.order_id)).map((l) => ({ orderId: l.order_id, debtorPartyId: l.debtor_party_id, creditorPartyId: l.creditor_party_id, amount: l.amount, agentDebtBasis: l.agent_debt_basis === 1 }));
  const ben = new Set(lines.filter((l) => l.agentDebtBasis && l.debtorPartyId === congTyId).map((l) => l.creditorPartyId));
  for (const b of ben) {
    let tong = 0;
    for (const so of nopTruocTheoDon(lines, b, congTyId, () => ({ daHuy: false, daQuaBuoc: false })).values()) tong += so;
    if (tong > 0) out.set(b, tong);
  }
  return out;
}

/** Màn sổ của Kế toán (ADR-0026 điều 7): số dư mọi bên, khoản chờ xác nhận («Công ty thu», khách trả bên kia), khoản thu chưa rõ người thu. */
export async function soCongNo(db: D1Database): Promise<SoCongNoResponse> {
  const [soDuSo, khoan, cho, chuaRo, congTyId, moi] = await Promise.all([balancesWithOwner(db), phanDinhTheoBen(db, "9999-12-31"), pendingCompany(db), unknownReceipts(db), ownerCompanyId(db), soMoiTheoBen(db, "9999-12-31")]);
  const nopTruocCu = await nopTruocTheoBen(db, congTyId);
  // ADR-0238 Phần 2 (Task 6 phần 2; kế hoạch Task 6 Bước 1 «bỏ hàng hồ sơ đã xoá có số dư 0»): hàng «chỉ có khoản phân định» (tổng số dư 0 — khoản bù bằng dòng loại khác) của hồ sơ ở
  // Thùng rác bị bỏ KHỎI DANH SÁCH; dòng sổ không lọc. Ruling 33(c): ba ô tổng tính trên TOÀN BỘ sổ (`tatCa` — cùng nguồn bảng khoá tháng), không trên danh sách đã lọc — xoá chỉ ẩn
  // hàng, không đổi số tổng. Bảng khoá tháng (soDuTheoBenTaiNgay) giữ cả hàng đó (ruling 33(b)). Một câu đọc Thùng rác cho cả danh sách (soát m5).
  // ADR-0281 Đ3 mục 1: bên có khoản nộp trước mà số dư sổ bằng 0 (giữ ở đơn này đúng bằng số nộp trước ở đơn khác) không có trong view số dư ⇒ thêm hàng, số dư sổ 0. ADR-0283 Đ11 cũng vậy.
  const goc = await themBenThieu(db, tachSoDu(soDuSo, khoan), [...nopTruocCu.keys(), ...moi.keys()]);
  // `dangGiu` từ đây là SỐ DƯ CÒN LẠI sau khi bỏ khoản nộp trước ra (khoản này nằm ở phía «công ty nợ» của sổ ⇒ cộng lại); phần còn lại vẫn bù giữa các đơn như trước.
  // ADR-0283 Đ11: bỏ hẳn phần đơn luật sổ mới của phía đối tác ra khỏi số được bù; phần đó cộng theo từng đơn ở `moi`.
  const tatCa = goc.map((r) => {
    const cu = nopTruocCu.get(r.partyId) ?? 0;
    const m = moi.get(r.partyId);
    const dangGiu = r.dangGiu + cu - (m?.rong ?? 0);
    return { ...r, dangGiu, nopTruoc: cu + (m?.nopTruoc ?? 0), noTheoSo: m?.noTheoSo ?? 0, congTyNoMoi: m?.congTyNo ?? 0, soMoi: m ? gopSoMoi(dangGiu, m) : undefined };
  });
  const benDaXoa = await hoSoDaXoaTrongDs(db, tatCa.filter((r) => r.dangGiu + r.khoan === 0 && r.nopTruoc === 0 && r.soMoi === undefined).map((r) => r.partyId));
  const soDu = tatCa.filter((r) => !benDaXoa.has(r.partyId));
  const daXoa = await donDaXoaTrong(db, [...cho, ...chuaRo].map((r) => r.order_id)); // ADR-0165 Đ3: dòng giữ nguyên, kèm «Đơn đã xoá»
  return {
    soDu: soDu.map((r) => ({ partyId: r.partyId, ten: r.ten, dangGiu: r.dangGiu, ...(r.khoan > 0 ? { khoanPhanDinh: r.khoan } : {}), ...(r.nopTruoc > 0 ? { nopTruoc: r.nopTruoc } : {}), ...(r.soMoi ? { soMoi: r.soMoi } : {}) })),
    tongDangGiu: tatCa.reduce((t, r) => t + (r.dangGiu > 0 ? r.dangGiu : 0), 0),
    tongCongTyNo: tatCa.reduce((t, r) => t + (r.dangGiu < 0 ? -r.dangGiu : 0) + r.congTyNoMoi, 0),
    tongNopTruoc: tatCa.reduce((t, r) => t + r.nopTruoc, 0),
    tongNoTheoSo: tatCa.reduce((t, r) => t + r.noTheoSo, 0),
    tongPhanDinh: tatCa.reduce((t, r) => t + r.khoan, 0),
    choXacNhan: cho.map((r) => ({
      receiptId: r.receipt_id, orderId: r.order_id, maDon: r.order_code, soTien: r.amount, ngay: r.occurred_date, nguoiKhai: r.nguoi_khai ?? "—", loai: loaiCho(r.collector_role_code), benKia: r.ben_kia,
      ...nhanDonDaXoa(daXoa, r.order_id),
    })),
    chuaRo: chuaRo.map((r) => ({ receiptId: r.receipt_id, orderId: r.order_id, maDon: r.order_code, soTien: r.amount, ngay: r.occurred_date, ...nhanDonDaXoa(daXoa, r.order_id) })),
  };
}

/**
 * Chi tiết MỘT bên của màn «Sổ công nợ» (bản vẽ 2a; kế hoạch 2026-10-24 P1). Hai nguồn độc lập: số dư từ view (`balanceOfParty`, cùng nguồn danh sách) và hai nhóm
 * cộng từ từng dòng sổ (`nhomDonCuaBen`) ⇒ `lech` ≠ 0 là sổ có lỗi. null = không có bên này / bên không có dòng sổ nào (route trả 404).
 */
export async function soCongNoBen(db: D1Database, partyId: string): Promise<SoCongNoBenResponse | null> {
  const congTyId = await ownerCompanyId(db);
  if (!congTyId) return null;
  const [lines, soDu, trangThai, nhan] = await Promise.all([linesOfParty(db, partyId), balanceOfParty(db, partyId), orderStatesOfParty(db, partyId), partyLabels(db, [partyId])]);
  if (lines.length === 0 || !nhan.has(partyId)) return null;
  const tt = new Map(trangThai.map((r) => [r.id, { status: r.status, deliveredAt: r.delivered_at, completedAt: r.completed_at, daXoa: r.is_trashed === 1 }]));
  // ADR-0283 Đ11: đơn luật sổ mới mà bên này là phía đối tác — chia nhóm riêng.
  const luatMoi = await donLuatMoiTrong(db, trangThai.map((o) => o.id));
  const dongTheoDon = new Map<string, ReturnType<typeof toLineRow>[]>();
  for (const l of lines) if (l.order_id && luatMoi.has(l.order_id)) dongTheoDon.set(l.order_id, [...(dongTheoDon.get(l.order_id) ?? []), toLineRow(l)]);
  const donMoi = new Map([...dongTheoDon].filter(([id, ds]) => laPhiaDoiTacSoMoi({ benDat: luatMoi.get(id)!.benDat, ben: partyId, lines: ds })).map(([id]) => [id, { daHuy: tt.get(id)?.status === "cancelled", daChot: tt.get(id)?.deliveredAt != null }]));
  // ADR-0281 Đ3: khoản nộp trước chờ chốt theo từng đơn — cùng hàm của Đ1; trạng thái đơn từ view công bố (đã đọc cho nhãn).
  const nopTruocDon = nopTruocTheoDon(lines.map(toLineRow), partyId, congTyId, (id) => { const o = tt.get(id); return o ? { daHuy: o.status === "cancelled", daQuaBuoc: o.deliveredAt !== null } : null; });
  const nhom = nhomDonCuaBen(lines.map((l) => ({ orderId: l.order_id, maDon: l.order_code, ngay: l.occurred_date, debtorPartyId: l.debtor_party_id, creditorPartyId: l.creditor_party_id, amount: l.amount, kind: l.kind_code })), partyId, congTyId, nopTruocDon, donMoi);
  // ADR-0165 Đ3 (Task 5): đơn đã xoá giữ dòng (số không đổi); nhãn trạng thái thành «Đơn đã xoá» — màn chỉ dành Kế toán, Toàn quyền (nội bộ) nên giữ mã đơn.
  const dto = (benDangGiu: boolean) => (d: (typeof nhom.dangGiu)[number]) => ({
    orderId: d.orderId, maDon: d.maDon, ngayGanNhat: d.ngayGanNhat, soTien: d.soTien, daHuy: !!d.orderId && tt.get(d.orderId)?.status === "cancelled",
    trangThai: d.orderId && tt.get(d.orderId)?.daXoa ? CHU_DON_DA_XOA : nhanDonTrongSo(d.orderId ? tt.get(d.orderId) ?? null : null, benDangGiu, d.orderId !== null && luatMoi.get(d.orderId)?.benDat === partyId), // ADR-0284 Đ8: không «cọc còn giữ»
  });
  // ADR-0283 Đ10: trần của nút «Công ty trả» = số Công ty đang nợ theo sổ ở đơn (đúng phép tính của lệnh `ghiQuyetToan`); đơn ở Thùng rác không có nút. Chỉ màn ẩn nút: lệnh vẫn nhận đơn đã xoá như mọi lệnh sổ (luật cũ, ADR-0165 Đ2).
  const congTyNoDto = (d: (typeof nhom.dangGiu)[number]) => {
    const duoc = d.orderId && donMoi.has(d.orderId) && !tt.get(d.orderId)?.daXoa ? Math.max(0, -soDuCap(dongTheoDon.get(d.orderId)!, partyId, congTyId)) : 0;
    return { ...dto(false)(d), ...(duoc > 0 ? { traDuoc: duoc } : {}) };
  };
  const congCacDon = nhom.x - nhom.y + nhom.z - nhom.w + nhom.v;
  const cong = (ds: typeof nhom.dangGiu, moi: boolean) => ds.filter((d) => (d.orderId !== null && donMoi.has(d.orderId)) === moi).reduce((t, d) => t + d.soTien, 0);
  const congTyNoMoi = cong(nhom.congTyNo, true);
  const soMoi = gopSoMoi(nhom.x - (nhom.y - congTyNoMoi), { noTheoSo: nhom.v, congTyNo: congTyNoMoi });
  return {
    partyId, ten: nhan.get(partyId)!.label, soDu, conLai: soDu + nhom.w, congConLai: congCacDon + nhom.w,
    dangGiu: { don: nhom.dangGiu.map(dto(true)), tong: nhom.x },
    congTyNo: { don: nhom.congTyNo.map(congTyNoDto), tong: nhom.y },
    nopTruoc: { don: nhom.nopTruoc.map(dto(false)), tong: nhom.w },
    khoanPhanDinh: { don: nhom.phanDinh.map(dto(true)), tong: nhom.z },
    noTheoSo: { don: nhom.noTheoSo.map(dto(true)), tong: nhom.v },
    ...(soMoi ? { soMoi } : {}),
    congCacDon, lech: soDu - congCacDon,
  };
}

/**
 * Khoá sổ tháng (ADR-0080 D1): tháng đã khoá, tháng khoá được kế tiếp và bảng kiểm của tháng đó — dùng chung cho `GET /api/ledger/ky` và thân `201` của lệnh khoá.
 * Bảng kiểm chỉ có mã đơn, số tiền, ngày (không SĐT, không mã giao dịch, không người khai). `coTheKhoa` = người gọi có ô `ledger.period.close` (route hỏi) VÀ còn tháng khoá được.
 */
export async function kySoResponse(db: D1Database, v: { homNay: string; coQuyenKhoa: boolean }): Promise<KySoResponse> {
  const [daKhoa, som] = await Promise.all([thangDaKhoa(db), earliestLedgerMonth(db)]);
  const keTiep = thangKhoaDuocKeTiep({ homNay: v.homNay, daKhoa, thangSoSomNhat: som });
  if (keTiep === null) return { daKhoa, keTiep: null, coTheKhoa: false, bangKiem: null };
  const [cho, chuaRo, soDu] = await Promise.all([pendingCompany(db), unknownReceipts(db), soDuTheoBenTaiNgay(db, ngayCuoiThang(keTiep))]);
  const trongThang = <T extends { occurred_date: string }>(rows: readonly T[]): T[] => rows.filter((r) => kyCua(r.occurred_date) === keTiep);
  const daXoa = await donDaXoaTrong(db, [...trongThang(cho), ...trongThang(chuaRo)].map((r) => r.order_id)); // ADR-0165 Đ2: bảng kiểm không đổi số; dòng kèm «Đơn đã xoá»
  return {
    daKhoa,
    keTiep,
    coTheKhoa: v.coQuyenKhoa,
    bangKiem: {
      thang: keTiep,
      choXacNhanCongTy: trongThang(cho).map((r) => ({ orderCode: r.order_code, amount: r.amount, ngay: r.occurred_date, ...nhanDonDaXoa(daXoa, r.order_id) })),
      chuaRoNguoiThu: trongThang(chuaRo).map((r) => ({ orderCode: r.order_code, amount: r.amount, ngay: r.occurred_date, ...nhanDonDaXoa(daXoa, r.order_id) })),
      soDuCuoiThang: soDu,
    },
  };
}
