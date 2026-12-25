// KHOẢN NỘP của đại lý theo từng đơn (ADR-0182 phần B, accepted 2026-11-13 — Đ2 mục 4–13). Phần điều phối của billing; route ở index.ts hỏi `can(` và vị từ «đơn có phiếu»
// (`coPhieuNopTien`, src/shared/cong-no-dai-ly.ts) TRƯỚC khi gọi tới đây. Số tiền chỉ tính ở máy chủ, từ phần «Công nợ đại lý» (cong-no-dai-ly.ts) — không công thức thứ hai.
//
// Cách ghi sổ (b1), Đ2 mục 9:
//   ghi    — MỘT lô: khoản nộp CHỜ (câu ĐẦU, lính gác đơn đã xác nhận + chưa «Đối tác đã trả đủ» khi có khoản thu kèm) → khoản «Khách đã trả bạn X ₫» đi ĐÚNG đường «Tôi thu»
//            (`docLanThu` / `cauLanThu`, người thu = chính đại lý, BOOKER, HELD ngay, lính gác `receiptWithRemittanceStatement` = «chưa Đối tác đã trả đủ» + khoản nộp của lô đã chèn) khi X > 0 → dòng ảnh biên lai → nhật ký;
//            đặt kho ảnh SAU lô (kho-bien-lai.ts, không ném).
//   xác nhận — Kế toán / Toàn quyền KHÁC người ghi: kiểm lại trần (Đ2 mục 13) → MỘT lô: phiếu SETTLEMENT (chỉ khi khoản còn chờ) → dòng `sinhDongQuyetToan` (đúng hàm của quyết toán
//            «nộp») → khoản sang CONFIRMED trỏ phiếu → nhật ký. Trigger `settlement_sign_flip` vẫn canh dòng KHÔNG mang dấu.
//            ADR-0280 Đ3 (chủ duyệt 22/12/2026): đơn đi luật công nợ (`theoCongNoDaiLy`) ⇒ trần của khoản nộp là Công nợ còn lại, KHÔNG còn là «số bên đặt đang giữ theo sổ»; dòng nộp
//            mang dấu `agent_debt_basis` (migration 0241). Trần này chỉ canh ở mã, đọc SÁT trước lô. Đơn thuộc hai nhóm của ADR-0280 Đ1 mục 9 và đường ghi quyết toán trực tiếp
//            (`ghiQuyetToan`, service.ts) giữ trần cũ của ADR-0092 Đ2.
//            Bản vá L1 (25/12/2026): trần ở lệnh ghi và lúc xác nhận trừ thêm phần tiền người phía đối tác của đơn (không phải bên đặt) đang cầm chưa nộp (`phiaDoiTacGiu`).
//            ADR-0287 mục 4: trần trừ thêm tiền mặt nhân viên Tour Đảo đã thu, chờ Kế toán xác nhận (`nhanVienCho`), ở cả hai lần kiểm.
//   Đơn theo LUẬT SỔ MỚI (ADR-0283 Đ2, Đ3, Đ12): không khai kèm (`soNopCuaDon` trả `khachDaTra` 0), không công nhận lời khai lúc xác nhận, dòng nộp LUÔN mang dấu.
//   từ chối — có lý do; không dòng sổ nào; khoản «Khách đã trả bạn» ghi kèm VẪN GIỮ.
import { auditStatement } from "../audit";
import type { PhanThuongMai, ThongTinGiaoDon } from "../orders";
import type { KhoanNopDto } from "../../shared/contracts";
import { vnToday } from "../../shared/vn-date";
import { CHU_SO_MOI } from "../../shared/so-luong-a-chu";
import { cauVuotCongNo, soVuotCongNo } from "../../shared/cong-no-dai-ly";
import { CAU_BIEN_LAI_QUA_CO, kiemBienLai, trangThaiBienLai } from "../../shared/bien-lai";
import { CAU_CO_KHOAN_CHO, CAU_PHIEU_CHUA_XAC_NHAN, coPhieuNopTien, khaiKhachDaTra, tranNop, TEN_KHOAN_NOP } from "../../shared/cong-no-dai-ly";
import { getStaffAccount } from "../staff";
import { bamSha256, taoKhoaNgauNhien, TEP_MOI_GIO } from "../../shared/tep-dinh-kem";
import { dauCuaSoBienLai, KHO_BIEN_LAI_CHUA_BAT } from "./bien-lai";
import { phieuCongNoCuaDon, type PhieuCongNo } from "./cong-no-dai-ly";
import { BANG_NOP, datBienLai } from "./kho-bien-lai";
import { kiemNguoiThuKenh } from "./kenh-thu";
import {
  chenAnhNopStatement, chenNopStatement, demAnhNopGanDay, ganMaNopStatement, khoanNopTrungAnh, lanThuKemKhoanNop, nopCuaDon, nopTheoId, trangThaiAnhNop, tuChoiNopStatement, xacNhanNopStatement, type NopRow,
} from "./khoan-nop-repo";
import { docGiaoDich } from "./ma-giao-dich";
import { kenhThuCuaDon } from "./kenh-thu-repo";
import { luatMoiCuaDon } from "./so-luong-a-repo";
import {
  lineIfPostingStatement, lineNopTheoCongNoStatement, linesOfOrder, ownerCompanyId, postingIfRemittancePendingMocStatement, postingIfRemittancePendingStatement, mocTienCuaDon, receiptWithRemittanceStatement, receiptsOfOrder, reconIfRemittancePendingStatement, reconOfOrder,
} from "./repository";
import { benDatHuong, khoanMoiDoiChieu, kiemQuyetToan, sinhDongQuyetToan, soDuCap, theoCongNoDaiLy } from "./rules";
import {
  CHUA_CO_CONG_TY, MAX_SO_TIEN, cauBoQuaTrung, cauLanThu, docLanThu, docLyDo, kiemCacMa, lineOf, loi, loiKhoaKy, loiMaTrigger, loiTrigger, tienNhieuDon, toDoiChieuRow, toLineRow, toReceiptRow, type KetQua, type NguoiGoi,
} from "./service";

const dong = (n: number): string => `${n.toLocaleString("vi-VN")} ₫`;
const NGAY_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Đơn của lệnh (route đọc sau `can(`). `bookerPartyId` từ view công bố `v_ord_order_booker`. */
export interface DonNop { id: string; maDon: string; status: ThongTinGiaoDon["status"]; deliveredAt: string | null; bookerPartyId: string | null }

const CHUA_XAC_NHAN = () => loi(409, "phieu_requires_confirmed", CAU_PHIEU_CHUA_XAC_NHAN);
const KHONG_PHAI_DAI_LY = () => loi(409, "khong_phai_don_dai_ly", "Đơn này không phải đơn đại lý, không có phiếu công nợ.");
const DANG_CHO = () => loi(409, "nop_dang_cho", "Đơn này đã có khoản nộp đang chờ Kế toán xác nhận. Chờ Kế toán xác nhận hoặc từ chối khoản đó rồi mới gửi khoản mới.");
const STALE = () => loi(409, "stale", "Số tiền của đơn vừa thay đổi — tải lại phiếu rồi gửi lại.");
const BIEN_LAI_BAT_BUOC = () => loi(400, "bien_lai_required", "Chọn ảnh biên lai chuyển khoản trước khi gửi.");
/** Số tiền vượt trần khoản nộp (`tranNop`) — MỘT chỗ giữ bốn câu, dùng ở lệnh ghi và ở lần kiểm lại lúc xác nhận. `tran` ≥ 0. */
const VUOT_TRAN = (tran: number, congTyCho: number, nhanVienCho: number) =>
  tran === 0
    ? loi(409, "nop_vuot_tran", nhanVienCho > 0 ? CAU_CO_KHOAN_CHO : congTyCho > 0 ? "Đơn đang có khoản «Công ty thu» chờ Kế toán xác nhận, chưa ghi thêm khoản nộp được." : "Đơn này không còn công nợ để nộp.")
    : loi(409, "nop_vuot_tran", `Số tiền vượt số còn phải nộp của đơn (còn ${dong(tran)}).`);
/**
 * ADR-0246 Đ3 gạch 5: ghi thay có «Khách đã trả đối tác» > 0 mà bản chụp của đơn không chỉ ra bên đặt là người hưởng hoa hồng (`benDatHuong` null hoặc khác bên đặt) ⇒ từ chối, không ghi gì.
 */
const GHI_THAY_BEN_DAT_KHONG_HUONG = () =>
  loi(409, "ghi_thay_ben_dat_khong_huong", "Đơn này chưa ghi nhận bên đặt là người hưởng hoa hồng, nên chưa ghi kèm được khoản khách đã trả đối tác. Nhờ Kế toán ghi khoản nộp này.");
const QUA_TRAN_ANH = () => loi(429, "rate_limited", "Chưa gửi được: bạn đã gửi quá 20 ảnh biên lai trong một giờ. Chờ khoảng một giờ rồi gửi lại.");

/** Số của phiếu kèm phần khoản nộp — MỘT lượt đọc dùng cho phiếu (route receipt), lệnh ghi và lệnh xác nhận. `null` = không phải đơn đại lý. */
export interface SoNop {
  phieu: PhieuCongNo;
  hanTra: string | null;
  khoan: NopRow[];
  /** Tổng khoản nộp đang chờ (mỗi đơn tối đa một). */
  nopCho: number;
  /** Bản vá L1: phần tiền người phía đối tác của đơn (không phải bên đặt) đang cầm chưa nộp — đã trừ trong `tran`; lệnh xác nhận kiểm lại. */
  phiaDoiTacGiu: number;
  /** Trần khoản nộp mới = số trên QR (Đ2 mục 4, 7 — `tranNop`). */
  tran: number;
  /** X của dòng «Khách đã trả bạn X ₫» (Đ2 mục 9): phải thu bán lẻ − mọi khoản thu đang hiệu lực (kể cả khoản chờ đối chiếu, kể cả khách trả thẳng Công ty). */
  khachDaTra: number;
  /** ADR-0286: đơn đi luật công nợ ⇒ khoản nộp một phần không ghi kèm X (`khaiKhachDaTra`). Đơn theo luật sổ mới: luôn true và X luôn 0 (ADR-0283 Đ3) — phiếu, form, máy chủ tự đúng. */
  theoCongNo: boolean;
  /** Đơn theo luật sổ mới (ADR-0283): Kế toán xác nhận được khoản nộp đã ghi dù vượt (`soVuotCongNo`). */
  luatSoMoi: boolean;
}
export async function soNopCuaDon(db: D1Database, d: { id: string; bookerPartyId: string | null; status: string }): Promise<SoNop | null> {
  const [so, khoan, tien, luatMoi] = await Promise.all([phieuCongNoCuaDon(db, { id: d.id, booker_party_id: d.bookerPartyId, status: d.status }), nopCuaDon(db, d.id), tienNhieuDon(db, [d.id]), luatMoiCuaDon(db, d.id)]);
  if (!so) return null;
  const nopCho = khoan.filter((k) => k.status_code === "PENDING").reduce((s, k) => s + k.amount, 0);
  return {
    phieu: so.phieu, hanTra: so.hanTra, khoan, nopCho, phiaDoiTacGiu: so.phiaDoiTacGiu,
    tran: tranNop({ conLai: so.phieu.conLai, nopCho, congTyCho: so.phieu.congTyCho, phiaDoiTacGiu: so.phiaDoiTacGiu, nhanVienCho: so.phieu.nhanVienCho }),
    khachDaTra: luatMoi ? 0 : Math.max(0, tien.get(d.id)?.conLai ?? 0),
    theoCongNo: luatMoi !== null || so.theoCongNo,
    luatSoMoi: luatMoi !== null,
  };
}

/**
 * ADR-0246 Đ1: NGƯỜI LẬP đơn là tài khoản ĐANG HOẠT ĐỘNG, là tài khoản Đối tác (`laTaiKhoanDoiTac`), có hồ sơ bằng bên đặt của đơn không — tức đối tác tự ghi khoản nộp được, văn phòng
 * không làm thay. Cùng vị từ với cổng mở vé (`coPhieuNopTien` với người lập — `moVeTheoGiaDaiLy`), thêm điều «còn hoạt động»: đọc bằng `getStaffAccount` của module staff (view
 * `v_stf_quyen_mo` của `quyenMoCua` không lọc tài khoản đã ngưng). Không đọc được tài khoản, tài khoản ngưng / chưa kích hoạt, hoặc bên đặt null ⇒ false. KHÔNG tự kiểm quyền.
 */
export async function doiTacTuGhiDuoc(db: D1Database, nguoiLapId: string, bookerPartyId: string | null): Promise<boolean> {
  if (bookerPartyId === null) return false;
  const tk = await getStaffAccount(db, nguoiLapId);
  return tk !== null && tk.active && coPhieuNopTien({ nguoi: tk, partyId: tk.partyId, bookerPartyId, laDonDaiLy: true });
}

/**
 * ADR-0246 Đ4: lời khai «Khách đã trả đối tác» ghi KÈM khoản nộp `nop` mà CÒN CHỜ đối chiếu (dấu DECLARED, chưa CONFIRMED, chưa bị đảo — `khoanMoiDoiChieu`, cùng định nghĩa của
 * nút «Bên kia đã nhận»). Khoản kèm do Kế toán ghi (giữ hộ ngay) hay của đối tác tự ghi (BOOKER chính mình) không có dấu chờ ⇒ null.
 */
async function loiKhaiKemCho(db: D1Database, nop: Pick<NopRow, "id" | "order_id">): Promise<{ id: string; amount: number } | null> {
  const kem = await lanThuKemKhoanNop(db, nop);
  if (!kem) return null;
  const [rs, dc] = await Promise.all([receiptsOfOrder(db, nop.order_id), reconOfOrder(db, nop.order_id)]);
  return khoanMoiDoiChieu(rs.map(toReceiptRow), dc.map(toDoiChieuRow)).has(kem.id) ? kem : null;
}
/** `khachDaTraKem` của từng khoản nộp đang chờ (khoản đã quyết: không có). */
async function khachDaTraKemCua(db: D1Database, cho: readonly NopRow[]): Promise<Map<string, number>> {
  const out = new Map<string, number>();
  for (const k of cho) {
    const kem = await loiKhaiKemCho(db, k);
    if (kem) out.set(k.id, kem.amount);
  }
  return out;
}

/**
 * DTO các khoản nộp của một đơn (người xem giữ ô `dai-ly.nop.xem` — route quyết). Không khoá kho, không băm; `laNguoiGhi` để giao diện ẩn nút xác nhận (máy chủ vẫn chặn).
 * `conLaiLuatMoi`: Công nợ còn lại, CHỈ truyền ở đơn theo luật sổ mới ⇒ khoản còn chờ mà vượt thì mang `vuotCongNo` để Kế toán thấy trước khi bấm (cùng điều kiện quyền với `bienLaiTrung`).
 * `xacNhanDuoc` (route đã hỏi ô xác nhận, không tài khoản Đối tác): chỉ khi đó mới tính cờ `bienLaiTrung` cho khoản còn chờ — đại lý không được biết ảnh của mình trùng ảnh của ai.
 */
export async function khoanNopDto(db: D1Database, khoan: readonly NopRow[], staffId: string, xacNhanDuoc = false, conLaiLuatMoi: number | null = null): Promise<KhoanNopDto[]> {
  const anh = new Map((await trangThaiAnhNop(db, khoan.map((k) => k.id))).map((a) => [a.remittance_id, trangThaiBienLai(a)]));
  const cho = khoan.filter((k) => k.status_code === "PENDING").map((k) => k.id);
  const trung = xacNhanDuoc ? await khoanNopTrungAnh(db, cho) : new Set<string>();
  const kem = await khachDaTraKemCua(db, khoan.filter((k) => k.status_code === "PENDING"));
  return khoan.map((k) => ({
    id: k.id, soTien: k.amount, ngayChuyen: k.transfer_date, trangThai: k.status_code, lyDoTuChoi: k.reject_reason, ghiLuc: k.created_at, quyetLuc: k.decided_at,
    bienLai: anh.get(k.id) ?? "CHUA_CO", laNguoiGhi: k.created_by === staffId, khachDaTraKem: kem.get(k.id) ?? null,
    ...(xacNhanDuoc && k.status_code === "PENDING" ? { bienLaiTrung: trung.has(k.id) } : {}),
    ...(xacNhanDuoc && k.status_code === "PENDING" && conLaiLuatMoi !== null && soVuotCongNo(k.amount, conLaiLuatMoi) > 0 ? { vuotCongNo: soVuotCongNo(k.amount, conLaiLuatMoi), congNoLucDoc: conLaiLuatMoi } : {}),
  }));
}

/**
 * Ghi khoản nộp (Đ2 mục 4, 5, 9, 13). Route đã kiểm: ô `dai-ly.nop.ghi`, vị từ «đơn có phiếu» với người PHIÊN, cỡ thân. Thân: `{ soTien, ngayChuyen, khachDaTra, bienLai: { noiDung } }`.
 * `khachDaTra` là số X trình duyệt đã thấy (nộp một phần thì 0 — ADR-0286) — máy chủ tính lại, lệch ⇒ 409 (không nhận số X do người dùng tự gõ).
 * `thay` (ADR-0246 Đ3 — văn phòng ghi thay, route `…/khoan-nop-thay` đã kiểm `lamThayBenDat`): người nộp = `thay.benDat` (bên đặt của đơn), người ghi = người bấm; khoản «Khách đã trả
 * đối tác X ₫» đi đường «khách trả cho đại lý» (`nguoiThu: "ben_dat"` — lời khai có dấu chờ khi người bấm không phải Kế toán, giữ hộ ngay khi là Kế toán) và người thu phải đúng bên
 * đặt được hưởng theo bản chụp, sai ⇒ 409 `ghi_thay_ben_dat_khong_huong`; nhật ký `agent_remittance_recorded_for`. Vắng `thay` ⇒ đường của đối tác, không đổi hành vi.
 */
export async function ghiKhoanNop(
  db: D1Database, input: { don: DonNop; phan: PhanThuongMai | null; raw: unknown; ai: NguoiGoi; kho?: R2Bucket; thay?: { benDat: string } },
): Promise<KetQua<{ id: string; bienLaiChuaTaiXong: boolean }>> {
  const { don, ai, thay } = input;
  if (don.status !== "confirmed") return CHUA_XAC_NHAN();
  const b = (input.raw && typeof input.raw === "object" && !Array.isArray(input.raw) ? input.raw : {}) as Record<string, unknown>;
  const soTien = b.soTien;
  if (typeof soTien !== "number" || !Number.isInteger(soTien) || soTien <= 0 || soTien > MAX_SO_TIEN) return loi(400, "invalid_input", "Số tiền phải là số nguyên dương (đồng).");
  const homNay = vnToday(new Date());
  if (typeof b.ngayChuyen !== "string" || !NGAY_RE.test(b.ngayChuyen) || Number.isNaN(Date.parse(`${b.ngayChuyen}T00:00:00Z`))) return loi(400, "invalid_input", "Chọn ngày chuyển tiền.");
  if (b.ngayChuyen > homNay) return loi(400, "invalid_input", "Ngày chuyển tiền không được sau hôm nay.");
  const khachDaTra = b.khachDaTra;
  if (typeof khachDaTra !== "number" || !Number.isInteger(khachDaTra) || khachDaTra < 0) return loi(400, "invalid_input", `Thiếu số tiền khách đã trả ${thay ? "đối tác" : "bạn"} — tải lại phiếu rồi gửi lại.`);
  const congTyId = await ownerCompanyId(db);
  if (!congTyId) return CHUA_CO_CONG_TY();
  const so = await soNopCuaDon(db, { id: don.id, bookerPartyId: don.bookerPartyId, status: don.status });
  if (!so) return KHONG_PHAI_DAI_LY();
  if (so.nopCho > 0) return DANG_CHO();
  if (soTien > so.tran) return VUOT_TRAN(so.tran, so.phieu.congTyCho, so.phieu.nhanVienCho);
  const X = don.deliveredAt ? 0 : khaiKhachDaTra({ soTien, tran: so.tran, khachDaTra: so.khachDaTra, theoCongNo: so.theoCongNo });
  if (khachDaTra !== X) return STALE();
  // Khoản «Khách đã trả bạn X ₫» — ĐÚNG đường «Tôi thu» của tài khoản Đối tác (`ben_dat` tự ghi ⇒ BOOKER, HELD ngay, không dấu chờ). Hình thức «Khác»: đại lý không khai cách khách trả
  // (giả định của người thi công, ghi ở nhật ký thi công). Kiểm cùng cổng công tắc ADR-0178 Đ1 như lệnh ghi khoản thu.
  let lt: Awaited<ReturnType<typeof docLanThu>> | null = null;
  // ADR-0246 Đ3 gạch 5: kiểm TRƯỚC `docLanThu` (đường «ben_dat» của văn phòng sẽ trả 400 «không có đại lý đặt» chung chung).
  if (thay && X > 0 && benDatHuong(input.phan) !== thay.benDat) return GHI_THAY_BEN_DAT_KHONG_HUONG();
  if (X > 0) {
    lt = await docLanThu(db, { soTien: X, hinhThuc: "OTHER", nguoiThu: "ben_dat" }, ai, congTyId, { phan: input.phan, receipts: (await receiptsOfOrder(db, don.id)).map(toReceiptRow), kemDaGiao: false, luatMoi: null }); // X > 0 chỉ có ở đơn luật cũ
    if (!lt.ok) return lt;
    if (thay && (lt.value.collectorRole !== "BOOKER" || lt.value.collectorPartyId !== thay.benDat)) return GHI_THAY_BEN_DAT_KHONG_HUONG();
    const kenh = await kiemNguoiThuKenh(db, don.id, lt.value);
    if (kenh) return { ok: false, res: kenh };
  }
  // Ảnh biên lai BẮT BUỘC (Đ2 mục 4, 5 — khuôn ADR-0196): kiểm chữ ký thật / cỡ, kho, trần giờ TRƯỚC lô.
  const k = kiemBienLai(b.bienLai);
  if (!k.ok) return loi(k.status, k.code, k.status === 413 ? CAU_BIEN_LAI_QUA_CO : k.message);
  if (!k.tep) return BIEN_LAI_BAT_BUOC();
  if (!input.kho) return KHO_BIEN_LAI_CHUA_BAT();
  const now = new Date();
  if ((await demAnhNopGanDay(db, ai.staffId, dauCuaSoBienLai(now))) >= TEP_MOI_GIO) return QUA_TRAN_ANH();
  const at = now.toISOString();
  const id = crypto.randomUUID();
  const anhId = crypto.randomUUID();
  const key = taoKhoaNgauNhien("nop");
  const bam = await bamSha256(k.tep.bytes);
  // Người nộp: đường đối tác = hồ sơ của phiên (route đã kiểm bằng bên đặt); ghi thay = bên đặt của đơn (trigger 0204 canh cả hai).
  const nguoiNop = thay ? thay.benDat : ai.partyId;
  if (!nguoiNop) return KHONG_PHAI_DAI_LY();
  const stmts: D1PreparedStatement[] = [chenNopStatement(db, { id, orderId: don.id, partyId: nguoiNop, soTien, ngayChuyen: b.ngayChuyen, by: ai.staffId, at, coThuKem: X > 0 })];
  if (lt?.ok) {
    stmts.push(...cauLanThu(db, { orderId: don.id, lt: lt.value, stage: "PREPAID", ai, congTyId, soLuongA: false, at, nhatKy: { staffId: ai.staffId, detail: `ghi kèm ${TEN_KHOAN_NOP.toLowerCase()} · ${dong(X)}` } }, (r) => receiptWithRemittanceStatement(db, r, id)));
  }
  const viTriAnh = stmts.length;
  stmts.push(
    chenAnhNopStatement(db, { id: anhId, remittanceId: id, key, loai: k.tep.loai, kichThuoc: k.tep.bytes.length, bam, by: ai.staffId, at }),
    auditStatement(db, { orderId: don.id, staffId: ai.staffId, action: thay ? "agent_remittance_recorded_for" : "agent_remittance_recorded", at, detail: `${TEN_KHOAN_NOP.toLowerCase()} ${dong(soTien)} · ngày chuyển ${b.ngayChuyen} · ảnh ${anhId.slice(0, 8)}` }, "changes() > 0"),
  );
  let kq: D1Result[];
  try {
    kq = await db.batch(stmts);
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    if (/UNIQUE constraint failed: bil_agent_remittance\.order_id/.test(m)) return DANG_CHO();
    if (/\bremittance_payer_not_booker:/.test(m)) return STALE(); // ADR-0246 Đ5: bên đặt vừa đổi giữa lúc đọc và lúc ghi
    const khoa = await loiKhoaKy(db, e, [homNay]);
    if (khoa) return khoa;
    if (/\bproof_rate_limited:/.test(m)) return QUA_TRAN_ANH();
    if (/\bproof_(author_mismatch|no_replace):/.test(m)) return STALE();
    throw e;
  }
  if ((kq[0]!.meta.changes ?? 0) === 0) return loi(409, "stale", "Đơn vừa đổi trạng thái — tải lại phiếu.");
  // Khoản nộp đã chèn: câu khoản thu kèm có cùng lính gác «chưa Đối tác đã trả đủ» nên không thể thua riêng. Dòng ảnh không chèn (lưới phòng) ⇒ báo «chưa tải xong», không 5xx.
  if ((kq[viTriAnh]!.meta.changes ?? 0) === 0) return { ok: true, value: { id, bienLaiChuaTaiXong: true } };
  const daLuu = await datBienLai(db, input.kho, { receiptId: id, anhId, bytes: k.tep.bytes, loai: k.tep.loai, luc: () => new Date().toISOString() }, BANG_NOP);
  return { ok: true, value: { id, bienLaiChuaTaiXong: !daLuu } };
}

const STALE_XAC_NHAN = () => loi(409, "stale", "Số tiền của đơn vừa thay đổi — tải lại rồi xác nhận lại.");
const DA_QUYET = () => loi(409, "nop_da_quyet", "Khoản nộp này đã được xác nhận hoặc từ chối.");
const KHONG_THAY = () => loi(404, "not_found", "Không tìm thấy khoản nộp này.");

/**
 * Kế toán xác nhận khoản nộp (Đ2 mục 8, 9, 13). Route đã kiểm ô `dai-ly.nop.xac-nhan`. Kiểm lại TẠI LÚC XÁC NHẬN: người quyết ≠ người ghi; đơn chưa huỷ; không còn khoản «Công ty thu»
 * chờ đối chiếu; số ≤ Công nợ còn lại. Vượt / còn chờ ⇒ 409, khoản vẫn chờ.
 * ADR-0280 Đ3: `phan` = phần thương mại của đơn (route đọc sau `can(`). Đơn đi luật công nợ (`theoCongNoDaiLy` khác null — ADR-0280 Đ1 mục 1) ⇒ trần CHỈ là Công nợ còn lại và dòng
 * nộp mang dấu; đơn khác (hai nhóm của Đ1 mục 9) ⇒ thêm trần cũ: số ≤ số dư bên đặt đang giữ ở đơn (`kiemQuyetToan` — đúng hàm của quyết toán «nộp»), dòng không mang dấu.
 * Công nợ còn lại đọc SAU mọi lần đọc khác, sát trước lô (Đ3 mục 3: trần của dòng mang dấu chỉ canh ở mã).
 */
export async function xacNhanKhoanNop(db: D1Database, input: { don: DonNop; phan: PhanThuongMai | null; nopId: string; raw: unknown; ai: NguoiGoi }): Promise<KetQua<null>> {
  const { don, ai } = input;
  const nop = await nopTheoId(db, don.id, input.nopId);
  if (!nop) return KHONG_THAY();
  if (nop.status_code !== "PENDING") return DA_QUYET();
  if (nop.created_by === ai.staffId) return loi(409, "tach_nguoi", "Người ghi khoản nộp không tự xác nhận được — cần một Kế toán khác.");
  if (don.status === "cancelled") return loi(409, "don_da_huy", "Đơn đã huỷ — từ chối khoản nộp này kèm lý do.");
  // ADR-0246 Đ4: bên đặt của đơn đổi («Đổi khách») sau lúc ghi ⇒ không xác nhận (dòng quyết toán và dòng giữ hộ sẽ trỏ sai bên); khoản vẫn chờ, từ chối được.
  if (don.bookerPartyId !== nop.agent_party_id) return loi(409, "ben_dat_da_doi", "Bên đặt của đơn đã đổi — từ chối khoản nộp này kèm lý do.");
  // Mã giao dịch ngân hàng + số thực chuyển theo sao kê: BẮT BUỘC (kiểm toán 14/11 — một lần chuyển không xác nhận được cho hai đơn vượt số thực chuyển). Thiếu ⇒ 400, khoản vẫn chờ.
  const b = (input.raw && typeof input.raw === "object" && !Array.isArray(input.raw) ? input.raw : {}) as { maGiaoDich?: unknown; soThucChuyen?: unknown; boQuaTrung?: unknown; vuotDaXem?: unknown };
  const gd = docGiaoDich(b, { choPhep: true, batBuoc: true });
  if (!gd.ok) return loi(400, gd.ma, gd.cau);
  const congTyId = await ownerCompanyId(db);
  if (!congTyId) return CHUA_CO_CONG_TY();
  const lines = (await linesOfOrder(db, don.id)).map(toLineRow);
  // ADR-0246 Đ4: lời khai «Khách đã trả đối tác» ghi KÈM chính khoản nộp này, còn chờ đối chiếu ⇒ được công nhận trong CÙNG lô (dòng giữ hộ bên đặt → Công ty), nên số dư
  // kiểm quyết toán tính như thể dòng đó đã có. Lời khai khác của đơn không vào (vẫn chờ nút «Bên kia đã nhận»).
  // ADR-0283 Đ2 đường (5): đơn theo luật sổ mới không có lời khai nào để công nhận.
  const luatMoi = await luatMoiCuaDon(db, don.id);
  const kem = luatMoi ? null : await loiKhaiKemCho(db, nop);
  // Lớp 1 của mã (cả khoản thu «Công ty thu» lẫn khoản nộp khác cùng mã): trùng cùng đơn, số thực chuyển khác, tổng vượt; cùng mã ở đơn khác ⇒ cảnh báo, gửi lại kèm lý do thì qua.
  const k = await kiemCacMa(db, [{ gd: gd.value!, orderId: don.id, soTien: nop.amount }], new Set(), b.boQuaTrung);
  if (!k.ok) return k;
  const kenh = await kenhThuCuaDon(db, don.id);
  // Đơn theo luật sổ mới: mốc tiền đọc TRƯỚC số nợ, so lại trong lô — Kế toán khác vừa xác nhận một khoản khác của đơn thì số vượt đã đổi, người này phải tải lại.
  const moc = luatMoi ? await mocTienCuaDon(db, don.id) : null;
  // ADR-0280 Đ3 mục 3: Công nợ còn lại đọc SAU mọi lần đọc khác, sát trước lô — đừng thêm lần đọc nào giữa dòng này và `db.batch` (bài src/don-doi-tac-theo-no-0280.test.ts quét thứ tự).
  const so = await soNopCuaDon(db, { id: don.id, bookerPartyId: don.bookerPartyId, status: don.status });
  if (!so) return KHONG_PHAI_DAI_LY();
  if (so.phieu.congTyCho > 0) {
    return loi(409, "con_cong_ty_cho", "Đơn còn khoản «Công ty thu» đang chờ đối chiếu. Xử lý khoản đó trước, hoặc từ chối khoản nộp này kèm lý do.");
  }
  // Lời chủ 25/12/2026: đơn theo luật sổ mới, khách và đối tác cùng trả ⇒ xác nhận được cả khi vượt, miễn người bấm ĐÃ THẤY đúng số vượt lúc này (gửi lại ở `vuotDaXem`; vắng hoặc khác ⇒ 409
  // kèm số, không ghi gì). Không trừ tiền mặt còn chờ: khoản đó Kế toán cũng xác nhận được. Đơn luật cũ giữ nguyên hai phép kiểm ở dưới.
  if (luatMoi) {
    const vuot = soVuotCongNo(nop.amount, so.phieu.conLai);
    if (vuot > 0 && b.vuotDaXem !== vuot) return loi(409, "nop_vuot_chua_xem", `${cauVuotCongNo(nop.amount, so.phieu.conLai, dong)} ${CHU_SO_MOI.nopVuotTaiLai}`);
  } else if (nop.amount > so.phieu.conLai) {
    return loi(409, "nop_vuot_cong_no", `Khoản nộp ${dong(nop.amount)} vượt Công nợ còn lại của đơn (${dong(Math.max(0, so.phieu.conLai))}). Từ chối khoản này kèm lý do, hoặc dùng điều chỉnh có duyệt.`);
  }
  // Bản vá L1 (điểm 1 sau kiểm độc lập, 25/12/2026): kiểm lại ĐÚNG trần của lệnh ghi — trong Công nợ còn lại, phần người phía đối tác của đơn đang cầm chưa nộp không được nộp
  // trùng bằng khoản nộp của bên đặt (người cầm nộp sau thì Tour Đảo thu hai lần). Cùng câu với lệnh ghi; khoản nộp vẫn chờ, Kế toán từ chối được.
  // ADR-0287 mục 4: tiền mặt nhân viên đã thu còn chờ cũng trừ — Kế toán xác nhận hoặc huỷ khoản đó trước, kẻo Tour Đảo nhận hai lần cùng một món nợ.
  // Đơn theo luật sổ mới: chỉ còn chặn phần người phía đối tác đang cầm (hiếm: khoản ghi trước khi người đó vào tổ chức), vì tiền đó họ phải tự nộp.
  const tranLucNay = Math.max(0, so.phieu.conLai - so.phiaDoiTacGiu - so.phieu.nhanVienCho);
  if (luatMoi ? so.phiaDoiTacGiu > 0 && nop.amount > Math.max(0, so.phieu.conLai - so.phiaDoiTacGiu) : nop.amount > tranLucNay) return VUOT_TRAN(tranLucNay, 0, so.phieu.nhanVienCho);
  // ADR-0280 Đ3 mục 1: đơn đi luật công nợ (Đ1 mục 1 — MỘT vị từ `theoCongNoDaiLy`, cùng hàm với bước chốt) ⇒ trần chỉ là Công nợ còn lại (đã kiểm ở trên), dòng nộp mang dấu.
  // Đơn thuộc hai nhóm của Đ1 mục 9 ⇒ giữ trần cũ của ADR-0092 Đ2 (số ≤ số bên đặt đang nợ theo sổ), dòng không mang dấu.
  const theoCongNo = theoCongNoDaiLy({ phieu: { conLai: so.phieu.conLai, bookerPartyId: don.bookerPartyId }, phan: input.phan, kenh, soLuongA: luatMoi !== null }) !== null;
  if (!theoCongNo) {
    const kt = kiemQuyetToan({ chieu: "nop", soDu: soDuCap(lines, nop.agent_party_id, congTyId) + (kem?.amount ?? 0), soTien: nop.amount, maDon: don.maDon });
    if (!kt.ok) return loi(409, kt.ma, kt.cau);
  }
  const at = new Date().toISOString();
  const postingId = crypto.randomUUID();
  const drafts = sinhDongQuyetToan({ nguoiNopPartyId: nop.agent_party_id, congTyId, phanBo: [{ orderId: don.id, amount: nop.amount }] });
  // ADR-0246 Đ4, thứ tự như `xacNhanBenKia` (trigger `bil_receipt_recon_confirmed` canh): dấu CONFIRMED → phiếu COUNTERPARTY_CONFIRMED → dòng giữ hộ mang receipt_id của lời khai →
  // nhật ký. Dấu và phiếu đều có lính gác «khoản nộp còn PENDING»; dòng có lính gác «phiếu đã chèn». Thua đua ⇒ không câu nào của phần này chèn.
  const kemPostingId = crypto.randomUUID();
  const cauKem: D1PreparedStatement[] = kem
    ? [
      reconIfRemittancePendingStatement(db, { id: crypto.randomUUID(), receiptId: kem.id, kind: "CONFIRMED", occurredDate: nop.transfer_date, at, by: ai.staffId }, nop.id),
      postingIfRemittancePendingStatement(db, { id: kemPostingId, kind: "COUNTERPARTY_CONFIRMED", orderId: don.id, reason: null, reversesPostingId: null, occurredDate: nop.transfer_date, dueSnapshot: null, at, by: ai.staffId, ghiTien: ai.ghiTien }, nop.id),
      lineIfPostingStatement(db, lineOf({ debtorPartyId: nop.agent_party_id, creditorPartyId: congTyId, amount: kem.amount, kind: "HELD", reversesLineId: null }, kemPostingId, don.id, kem.id, at, ai.staffId)),
      auditStatement(db, { orderId: don.id, staffId: ai.staffId, action: "ledger_counterparty_confirmed", at }, "changes() > 0"),
    ]
    : [];
  const phieuNop = { id: postingId, kind: "SETTLEMENT" as const, orderId: don.id, reason: null, reversesPostingId: null, occurredDate: nop.transfer_date, dueSnapshot: null, at, by: ai.staffId, ghiTien: ai.ghiTien };
  const phieuQuyetToan = () => (moc === null ? postingIfRemittancePendingStatement(db, phieuNop, nop.id) : postingIfRemittancePendingMocStatement(db, phieuNop, nop.id, moc));
  const stmts = [
    ...cauKem,
    phieuQuyetToan(),
    ...drafts.map((d) => {
      const l = lineOf(d, postingId, d.orderId, null, at, ai.staffId);
      return theoCongNo ? lineNopTheoCongNoStatement(db, l) : lineIfPostingStatement(db, l);
    }),
    // Dòng mã TRƯỚC câu khoản sang CONFIRMED (trigger `bil_agent_remittance_txn_required`); khoản còn PENDING ở lúc này. Nhật ký KHÔNG chép mã.
    ganMaNopStatement(db, { id: crypto.randomUUID(), remittanceId: nop.id, ma: gd.value!.ma, soThucChuyen: gd.value!.soThucChuyen, at, by: ai.staffId, postingId }),
    auditStatement(db, { orderId: don.id, staffId: ai.staffId, action: "ledger_bank_txn_linked", at, targetType: "ledger", targetId: nop.id, detail: "gắn mã giao dịch ngân hàng" }, "changes() > 0"),
    xacNhanNopStatement(db, { id: nop.id, postingId, at, by: ai.staffId }),
    auditStatement(db, { orderId: don.id, staffId: ai.staffId, action: "agent_remittance_confirmed", at, detail: `${TEN_KHOAN_NOP.toLowerCase()} ${dong(nop.amount)}` }, "changes() > 0"),
  ];
  if (k.value) stmts.push(cauBoQuaTrung(db, { orderId: don.id, by: ai.staffId, at, boQua: k.value }, "changes() > 0"));
  let kq: D1Result[];
  try {
    kq = await db.batch(stmts);
  } catch (e) {
    const khoa = await loiKhoaKy(db, e, [nop.transfer_date]);
    if (khoa) return khoa;
    // `agent_debt_basis_invalid`: bên đặt của đơn vừa đổi giữa lúc đọc và lúc ghi (trigger 0241 tự kiểm bên nộp của dòng mang dấu là bên đặt) ⇒ tải lại, không 5xx.
    if (loiTrigger(e, "settlement_sign_flip") || loiTrigger(e, "settlement_exceeds_held") || loiTrigger(e, "agent_debt_basis_invalid")) return loi(409, "stale", "Số tiền đại lý đang giữ ở đơn vừa thay đổi — tải lại rồi thử lại.");
    // ADR-0246 Đ4: lời khai ghi kèm vừa được «Bên kia đã nhận» bằng nút riêng giữa lúc đọc và lúc ghi (UNIQUE / trigger dấu đối chiếu) ⇒ tải lại rồi xác nhận lại.
    if (/UNIQUE constraint failed: bil_receipt_recon\./.test(e instanceof Error ? e.message : String(e)) || loiTrigger(e, "recon_not_declared")) return loi(409, "stale", "Khoản khách đã trả đối tác vừa được xác nhận riêng — tải lại rồi thử lại.");
    const m = loiMaTrigger(e);
    if (m) return m;
    throw e;
  }
  if ((kq[0]!.meta.changes ?? 0) === 0) return moc !== null && (await nopTheoId(db, don.id, nop.id))?.status_code === "PENDING" ? STALE_XAC_NHAN() : DA_QUYET();
  return { ok: true, value: null };
}

/** Kế toán từ chối khoản nộp, BẮT BUỘC lý do (Đ2 mục 8). Không dòng sổ; khoản «Khách đã trả bạn» ghi kèm giữ nguyên. Người quyết ≠ người ghi (CHECK của bảng là lớp sau). */
export async function tuChoiKhoanNop(db: D1Database, input: { don: DonNop; nopId: string; raw: unknown; ai: NguoiGoi }): Promise<KetQua<null>> {
  const nop = await nopTheoId(db, input.don.id, input.nopId);
  if (!nop) return KHONG_THAY();
  if (nop.status_code !== "PENDING") return DA_QUYET();
  if (nop.created_by === input.ai.staffId) return loi(409, "tach_nguoi", "Người ghi khoản nộp không tự từ chối được — cần một Kế toán khác.");
  const lyDo = docLyDo((input.raw as { lyDo?: unknown } | null | undefined)?.lyDo, true);
  if (!lyDo.ok) return lyDo;
  if ((lyDo.value ?? "").length < 5) return loi(400, "invalid_input", "Lý do từ chối cần ít nhất 5 ký tự để đại lý hiểu.");
  const at = new Date().toISOString();
  const kq = await db.batch([
    tuChoiNopStatement(db, { id: nop.id, lyDo: lyDo.value!, at, by: input.ai.staffId }),
    auditStatement(db, { orderId: input.don.id, staffId: input.ai.staffId, action: "agent_remittance_rejected", at, detail: `${TEN_KHOAN_NOP.toLowerCase()} ${dong(nop.amount)} · ${lyDo.value!.slice(0, 200)}` }, "changes() > 0"),
  ]);
  if ((kq[0]!.meta.changes ?? 0) === 0) return DA_QUYET();
  return { ok: true, value: null };
}
