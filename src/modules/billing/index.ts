// Module billing — sổ công nợ lượt 1 (ADR-0024 điều 1–2, ADR-0025, ADR-0026; kế hoạch docs/superpowers/plans/2026-09-29-so-tien-luot-1-ke-hoach.md §3.3–3.4).
// Giữ khoản thu, phiếu sổ, dòng nợ; hai bước chốt đơn "Đã giao – đã thu đủ" và "Hoàn thành" (lô ghi gộp câu CHƯA CHẠY của orders / dispatch — ADR-0024 đ4).
// Chiều phụ thuộc: billing → orders, parties, staff, dispatch, audit. `orders` KHÔNG đọc bảng bil_; số "đã thu / còn lại" của mọi màn lấy qua route ở đây.
// Mỗi route hỏi `can()` với ô của MATRIX TRƯỚC khi đọc thân / ghi (cổng router chỉ lọc thô — ADR-0019). Bảng tin (ADR-0022, ADR-0025 đ8): route ghi dưới
// /api/orders/* báo `baoThayDoi` ĐÚNG MỘT lần, chỉ ở nhánh thành công, sau khi lô ghi xong (hàng rào src/bang-tin-guard.test.ts phủ tệp này).
import type {
  BienLaiChayLaiResponse, BienLaiChoXoaResponse, DoiTacNoResponse, CongNoCuaToiResponse, DonNoTraSauDto, KenhThuDoiTacDto, CocDemResponse, CocDoiChieuResponse, CocListResponse, ConDuocDungTraSauResponse, DonNoTraSauResponse, GoiYTraSauResponse, HanMucTraSauListResponse, TraSauCuaToiResponse, TraSauHoSoResponse, KySoResponse, LedgerBalancesResponse, NhapKeToanResponse, OrderPaymentsResponse, ReceiptDto, SoCongNoBenResponse, SoCongNoResponse, SoCuaToiResponse,
  TaoYeuCauDieuChinhResponse, TuGhiDemResponse, TuGhiListResponse, UnpaidSummaryResponse, YeuCauDieuChinhListResponse, KhoanNopChoResponse,
} from "../../shared/contracts";
import { UUID_RE, error, json, kemLocation, readJson, trangDon } from "../../shared/http";
import { docLenhNhapKeToan } from "../../shared/nhap-ke-toan";
import { duocHuyKhoanSo, ghiSoNoiBo } from "../../shared/nut-khoan-thu";
import { boGiaCuaTien, boSoTrongLoi } from "../../shared/an-gia-hdv";
import { chiThaySoCanThu } from "../../shared/can-thu-khach";
import { can, holdsPartner, seesOnlyAssignedOrders, type PermissionHolder } from "../../shared/permissions";
import { dauTuGhiThan, tuGhiDonMinhLap } from "../../shared/tach-nhiem-vu";
import { route, type AppModule } from "../../shared/router";
import { vnToday } from "../../shared/vn-date";
import { dongTien } from "../../shared/tra-sau";
import { docGhiChuKy, khoaKyStatements, kiemKhoaKy, thangDaKhoa } from "../ky-so";
import { auditStatement } from "../audit";
import { hoSoTrongThungRac, taiKhoanNhanTienHienHanh } from "../parties";
import { chanGhiNhapCuaDon, donDaiLyTrongTap, donDangThuTien, donThanhVienCungToChuc, donDaXoaHan, donTrongThungRac, locDonConSong, phanThuongMaiCuaDon, thongTinGiaoDon, xemPhieuToChuc, type PhanThuongMai } from "../orders";
import { CAU_DA_XOA, HTTP_DA_XOA, MA_DA_XOA } from "../../shared/thung-rac";
import { CAU_CHUA_KIEM_CAU_HINH } from "../../shared/thung-rac-cau-hinh";
import { donDaXoaTrong, nhanDonDaXoa } from "./don-da-xoa";
import { congNoNhieuDon, phieuCongNoCuaDon } from "./cong-no-dai-ly";
import { benDieuChinh, benDuyetYeuCau, benGhiPhanDinh, benHuyPhanDinh, benNguoiGiu, benNguoiTra, benQuyetToan, benThayLanThu, benXacNhanBenKia, benXacNhanCongTyNhan, benXacNhanKhoanNop } from "./ben-dong-moi";
import { danhSachYeuCau, duyetYeuCau, ruYeuCau, taoYeuCau, tuChoiYeuCau } from "./dieu-chinh";
import { donChoNhapKeToan, docNhapKeToan, ghiNhapKeToan } from "./nhap-ke-toan";
import { chiNguoiLapGhiNhap, donDaGuiLen, ketQuaXemDon } from "../../shared/xem-don-nhap";
import { accountingEnteredAmong, earliestLedgerMonth, orderOwners, orderStatuses, partyLabels, receiptsOfOrder, soDongNoCuaNguoiRow } from "./repository";
import { daTraTheoThuCho, theoCongNoDaiLy } from "./rules";
import { GIO_TOI_DA, kiemSoGio } from "../../shared/tra-sau";
import { doiTacNo } from "./doi-tac-no";
import { congNoCuaToi } from "./cong-no-cua-toi";
import { benCoLienQuanTraSau, cauTangPhienBan, dieuKienDichVuCuaBen, hanMucHieuLuc, hanMucMoiBen, homQua, noCacBenDat, noCuaBenDat, traSauCuaDon } from "./tra-sau";
import { dichVuXetTuDanhMuc } from "../../shared/tra-sau-dich-vu";
import { benChoHauKiem, dangGanToChuc, dongHanMucKhiHetVaiStatement, dongHanMucStatement, ghiGoiYStatement, goiYTheoCap, hanMucDangMo, mucToiDaQuanTri, themHanMucStatement, themMucToiDaStatement } from "./tra-sau-repo";
import { dongKenhThuStatement, kenhThuCuaDon, themKenhThuStatement } from "./kenh-thu-repo";
import { kenhThuDto, kenhThuHienTai as kenhThuDangBat } from "./kenh-thu";
import { datMocSoLuongA, mocSoLuongADto } from "./moc-so-luong-a";
import { donLuatMoiTrong, luatMoiCuaDon } from "./so-luong-a-repo";
import { CHU_SO_MOI } from "../../shared/so-luong-a-chu";
import { traSauDichVuRoutes } from "./tra-sau-dich-vu-route";
import { duyetTraSauRoutes } from "./duyet-tra-sau-route";
import { cocChoBienNhan, cocCuaDon, danhSachCoc, demCoc, doiChieuCoc, ghiChiHoan, ghiChuyen, ghiDuyet, ghiHoanNgoai, ghiHuyDuyet, xacNhanHoanNgoai } from "./coc";
import {
  MAX_SO_TIEN, PARTY_ID_RE, docLyDo, loiTrigger,
  boMaDonDaXoa, daGiao, ghiDieuChinh, ghiHoanKhach, ghiLanThu, ghiQuyetToan, hoanThanh, kySoResponse, soCongNo, soCongNoBen, soCuaToi, tienCuaDon, tienNhieuDon, toReceiptRow, type PhieuDaiLyCuaDon, xacNhanBenKia, xacNhanCongTyNhan, type NguoiGoi,
} from "./service";
import { ghiThayLanThu } from "./thay-lan-thu";
import { daoKhoan, danhSachPhanDinh, doiBenChiu, ghiTheoPhanDinh, khoanCuaToi, phanDinh, phanHoi, taoDeNghi } from "./phan-dinh";
import { phanDinhTheoId } from "./phan-dinh-repo";
import { danhSachTuGhi, soChuaSoat, soatTuGhi } from "./tu-ghi";
import { anhChoXoa, anhCuaKhoan, quyetXoaAnhStatement } from "./bien-lai-repo";
import { BANG_NOP, xoaBienLaiKhoiKho } from "./kho-bien-lai";
import { doiTacTuGhiDuoc, ghiKhoanNop, soNopCuaDon, tuChoiKhoanNop, xacNhanKhoanNop, type DonNop } from "./khoan-nop";
import { anhCuaKhoanNop, anhNopChoXoa, benDatCuaDon, benDatNhieuDon, nopChoTatCa, quyetXoaAnhNopStatement } from "./khoan-nop-repo";
import { coMucCongNo, coPhieuNopTien, laTaiKhoanDoiTac, lamThayBenDat, xemDuocPhieuCongNo } from "../../shared/cong-no-dai-ly";
import { laBenDatCuaDon } from "../../shared/ben-dat-cua-toi";
import { NHAN_THU_HO_TIEN_MAT, duongSoDonDaiLy, keToanThuan, nhanNoDoiTac, nhanNoTrangDon } from "../../shared/no-doi-tac-ke-toan";
import { CAU_BIEN_LAI_QUA_CO, LY_DO_GO_BIEN_LAI, TOI_DA_THAN_KHOAN_THU_CO_ANH } from "../../shared/bien-lai";
import { CHUA_TAI_DUOC_SAU_MS, dauPhanHoiTepChung } from "../../shared/tep-dinh-kem";

const NOT_FOUND = () => error(404, "not_found", "Không tìm thấy đơn.");
/**
 * ADR-0238 Đ1 (Task 5): đường dẫn ĐỌC gắn một đơn đã xoá (tiền của đơn, dấu nhập phần mềm kế toán, ảnh biên lai) ⇒ 410 «Dữ liệu này đã bị xoá», không nội dung. Gọi SAU mọi cổng
 * xem của route (ghế không mở được đơn khi còn sống giữ đúng mã cũ — không dò được đơn nào đã xoá); Toàn quyền (ô `data.restore`) mở thẳng được. Lệnh SỔ (nộp, quyết toán, đảo,
 * phân định, cọc…) KHÔNG đi qua đây — ADR-0165 Đ3: sổ vẫn làm việc với đơn đã xoá.
 */
async function chanDonDaXoa(db: D1Database, staff: PermissionHolder, orderId: string): Promise<Response | null> {
  return (!can(staff, "data.restore") && (await donTrongThungRac(db, orderId))) || (await donDaXoaHan(db, orderId)) ? error(HTTP_DA_XOA, MA_DA_XOA, CAU_DA_XOA) : null;
}
/**
 * Chủ chọn C2 (1/12): nợ / hạn mức Trả sau VẪN tính đơn đã xoá (số đọc từ khoản thu + dòng sổ, ADR-0165 Đ2) — chỉ DÒNG của đơn đã xoá rời DANH SÁCH đơn nợ (Trọng tâm soát 4).
 * Tổng (`dangNo`, `conDuocDung`, `coDonQuaHan`) không đổi. Một truy vấn cho cả danh sách.
 */
async function boDongDonDaXoa(db: D1Database, don: readonly DonNoTraSauDto[]): Promise<DonNoTraSauDto[]> {
  const song = await locDonConSong(db, don.map((d) => d.orderId));
  return don.filter((d) => song.has(d.orderId));
}
const FORBIDDEN_VIEW = () => error(403, "forbidden", "Tài khoản này không được xem thông tin này.");
/** Khuôn R-P18: tài khoản giữ quyền Đối tác (kể cả lai) không đọc sổ công nợ của các bên — dùng chung cho chi tiết một bên và thẻ «Đối tác nợ». */
const DOI_TAC_KHONG_XEM_SO = () => error(403, "forbidden", "Tài khoản có quyền Đối tác không xem được sổ công nợ của các bên.");
const DRAFT_NO_PAYMENT = () => error(409, "order_draft_no_payment", "Đơn chưa xác nhận, chưa ghi thu được.");
const CANNOT_RECEIVE = () => error(403, "forbidden", "Tài khoản này không được ghi tiền cho đơn này.");
const CANNOT_RECEIVE_CANCELLED = () => error(403, "forbidden", "Đơn đã huỷ — chỉ Kế toán hoặc Quản trị hệ thống ghi được khoản thu (khách chuyển khoản muộn).");
// ADR-0279 Đ2 (21/12/2026): thêm «Kế toán» vào danh sách người bấm được — câu cũ thành sai sự thật khi ô quyền đổi.
const CANNOT_HANDOVER = () => error(403, "forbidden", "Chỉ hướng dẫn viên đang phụ trách đơn, Kế toán, Quản trị hoặc Quản trị hệ thống mới bấm được Xác nhận đối tác đã trả đủ.");
const CANNOT_COMPLETE = () => error(403, "forbidden", "Chỉ Kế toán hoặc Quản trị hệ thống mới bấm được Hoàn thành.");
const CANNOT_LEDGER = () => error(403, "forbidden", "Chỉ Kế toán hoặc Quản trị hệ thống mới ghi được sổ công nợ.");
/** Ruling R-P18 (người kiểm Task 6 I-2): tài khoản giữ quyền Đối tác (kể cả lai Kế toán + Đối tác) không xem / tạo / duyệt / từ chối / rút yêu cầu điều chỉnh công nợ —
 *  yêu cầu có thể là giá vốn / hoa hồng của đối tác khác (khuôn «có quyền Đối tác là áp» của ghi mức tay). */
const DOI_TAC_KHONG_DIEU_CHINH = () => error(403, "forbidden", "Tài khoản có quyền Đối tác không xem, tạo hay duyệt được yêu cầu điều chỉnh công nợ.");
const DOI_TAC_KHONG_DAO = () => error(403, "forbidden", "Tài khoản có quyền Đối tác không huỷ được khoản thu hay dòng sổ.");
const DOI_TAC_KHONG_GHI_SO = () => error(403, "forbidden", "Tài khoản có quyền Đối tác không sửa khoản thu, ghi nộp tiền hay hoàn tiền khách được.");
const CANNOT_MARK_ENTRY = () => error(403, "forbidden", "Chỉ Kế toán hoặc Quản trị hệ thống mới đánh dấu được đã nhập phần mềm kế toán.");
const CANNOT_APPROVE_TRANSFER = () => error(403, "forbidden", "Chỉ Kế toán, Quản trị hoặc Quản trị hệ thống mới duyệt được chuyển thu trước sang đơn mới.");
const CANNOT_APPROVE = () => error(403, "forbidden", "Chỉ Quản trị hoặc Quản trị hệ thống mới duyệt được hoàn thu trước / xác nhận dòng đã hoàn ngoài hệ thống.");
const CANNOT_OUTSIDE = () => error(403, "forbidden", "Chỉ Quản trị hệ thống mới ghi được dòng đã hoàn ngoài hệ thống.");
const CANNOT_REFUND = () => error(403, "forbidden", "Chỉ Kế toán hoặc Quản trị hệ thống mới ghi được hoàn tiền cho khách.");
const CANNOT_VIEW_REQUESTS = () => error(403, "forbidden", "Chỉ Kế toán, Quản trị hoặc Quản trị hệ thống mới xem được yêu cầu điều chỉnh công nợ.");
const CANNOT_APPROVE_ADJUSTMENT = () => error(403, "forbidden", "Chỉ Kế toán, Quản trị hoặc Quản trị hệ thống mới duyệt được điều chỉnh công nợ.");
const FORBIDDEN_CREDIT_VIEW = () => error(403, "forbidden", "Chỉ Kế toán, Quản trị hoặc Quản trị hệ thống mới xem được hạn mức trả sau.");
/** ADR-0172 «Chỗ dễ nhầm»: không ai bật, đổi hay ngừng Trả sau cho hồ sơ của chính mình. */
const TU_DAT_TRA_SAU = () => error(403, "tu_dat_tra_sau", "Không tự bật, đổi hay ngừng Trả sau cho hồ sơ của chính mình. Nhờ người khác có quyền làm việc này.");
/** ADR-0172 «Chỗ dễ nhầm» + ADR-0213 Đ4.5 (Task 11): hồ sơ đích là chính mình, HOẶC là tổ chức mình đang gắn (người quản lý / thành viên) ⇒ tự đặt Trả sau. */
const tuDatTraSau = async (db: D1Database, staff: { partyId: string | null }, dich: string): Promise<boolean> =>
  staff.partyId !== null && (staff.partyId === dich || (await dangGanToChuc(db, staff.partyId, dich)));
/**
 * ADR-0173 Đ1 mục 1: người KHÔNG giữ ô `credit.ceiling.write` (Quản trị) chỉ đặt hạn mức tới mức tối đa hiện hành; chưa có mức tối đa thì không đặt được. Toàn quyền không bị giới hạn.
 * `null` = qua. So ở máy chủ; giao diện chỉ báo trước.
 */
async function chanVuotMucToiDa(db: D1Database, staff: Parameters<typeof can>[0], hanMuc: number): Promise<Response | null> {
  if (can(staff, "credit.ceiling.write")) return null;
  const muc = await mucToiDaQuanTri(db);
  if (muc === null) return error(403, "chua_co_muc_toi_da", "Quản trị hệ thống chưa đặt mức tối đa Quản trị được cấp nên Quản trị chưa bật được Trả sau. Nhờ Quản trị hệ thống đặt mức tối đa hoặc tự bật.");
  if (hanMuc > muc) return error(403, "vuot_muc_toi_da", `Hạn mức ${dongTien(hanMuc)} vượt mức tối đa Quản trị được cấp (${dongTien(muc)}). Nhờ Quản trị hệ thống đặt hạn mức này.`);
  return null;
}
const CANNOT_CLOSE_PERIOD = () => error(403, "forbidden", "Chỉ Kế toán hoặc Quản trị hệ thống mới khoá được sổ tháng.");
/** ADR-0187 Đ3 mức (a): khuôn R-P18 — tài khoản giữ quyền Đối tác (kể cả lai) không xem / soát dòng tiền tự ghi (danh sách có hành động của mọi đơn). */
const DOI_TAC_KHONG_SOAT = () => error(403, "forbidden", "Tài khoản có quyền Đối tác không xem hay soát được dòng tiền cần người thứ hai soát.");

/**
 * Người gọi cho service: `laKeToan` = có ô `ledger.write` (Kế toán, Toàn quyền — ghi người thu là người khác, chọn ngày phát sinh); `laDoiTac` = giữ quyền
 * Đối tác (`holdsPartner`, kể cả tài khoản lai — "có quyền Đối tác là áp"): không có `ledger.write` thì chỉ tự ghi chính mình (ADR-0132 Hệ quả; Ruling R-P12).
 */
const nguoiGoi = (staff: PermissionHolder & { partyId: string | null }, o: { ghiTien?: boolean } = {}): NguoiGoi => ({
  staffId: staff.id,
  partyId: staff.partyId,
  laKeToan: can(staff, "ledger.write"),
  laDoiTac: holdsPartner(staff),
  // ADR-0187 Đ3 mức (a): route của nhóm O_GHI_TIEN đặt `ghiTien: true` ⇒ phiếu sổ trong lệnh mang dấu «tự ghi đơn mình lập» khi người gọi là người lập đơn.
  ghiTien: o.ghiTien === true,
});

/**
 * ADR-0238 Phần 2 (Task 6): đường dẫn MỞ THẲNG một hồ sơ ở Thùng rác (cả tập — hồ sơ phụ đã gộp cũng tính) ⇒ 410 «Dữ liệu này đã bị xoá» cho ghế đã qua ô xem của route; Toàn quyền
 * (ô `data.restore`) mở thẳng được (ruling 8a). Gọi SAU mọi cổng xem. Hồ sơ đã xoá không còn hạn mức / nợ Trả sau (điều kiện Xoá) nên không mất dữ liệu đang chạy.
 */
async function moThangHoSoDaXoa(db: D1Database, staff: PermissionHolder, partyId: string): Promise<Response | null> {
  return !can(staff, "data.restore") && (await hoSoTrongThungRac(db, partyId)) ? error(HTTP_DA_XOA, MA_DA_XOA, CAU_DA_XOA) : null;
}

/** Mã hồ sơ người thu chọn trong thân lần thu (`nguoiThu: { partyId }` — Kế toán ghi thay người khác); khác dạng ⇒ null (service kiểm và báo lỗi như cũ). */
const hoSoNguoiThuDuocChon = (raw: unknown): string | null => {
  const nt = raw && typeof raw === "object" ? (raw as { nguoiThu?: unknown }).nguoiThu : undefined;
  const pid = nt && typeof nt === "object" ? (nt as { partyId?: unknown }).partyId : undefined;
  return typeof pid === "string" && PARTY_ID_RE.test(pid) ? pid : null;
};

/**
 * ADR-0187 Đ3 mức (a) — hàm kiểm chung của nhóm O_GHI_TIEN cho route chỉ biết đơn SAU khi ghi (theo khoản thu, phiếu phân định, nộp gộp): có đơn nào trong `orderIds` do chính
 * người gọi lập không. Cùng luật thuần `tuGhiDonMinhLap`; route biết đơn trước thì gọi thẳng luật thuần. Bài quét src/tach-nhiem-vu-route.test.ts đòi mọi route ghi tiền gọi một trong hai.
 */
async function dauTuGhi(db: D1Database, orderIds: readonly (string | null | undefined)[], staffId: string): Promise<boolean> {
  const ids = orderIds.filter((x): x is string => typeof x === "string");
  const owners = await orderOwners(db, ids);
  return ids.some((id) => tuGhiDonMinhLap(owners.get(id), staffId));
}

/** Task 9 (đặc tả P8): người KHÔNG được biết có giá vốn — không ô `supply.terms.view` (Bán hàng, HDV, Thực tập, Đối tác), hoặc giữ quyền Đối tác (kể cả lai). */
const anGiaVon = (staff: PermissionHolder): boolean => holdsPartner(staff) || !can(staff, "supply.terms.view");

/** HÀM CÔNG BỐ (ADR-0068 G10) — CHỈ gốc lắp ráp gọi (ctx.gopHoSo): số dòng công nợ còn hiệu lực của một hồ sơ (dòng ở lại hồ sơ phụ khi gộp). */
export const soDongNoCuaNguoi = (db: D1Database, partyId: string): Promise<number> => soDongNoCuaNguoiRow(db, partyId);

const FORBIDDEN_PHAN_DINH = () => error(403, "forbidden", "Màn Hoàn tiền, bồi thường chỉ Kế toán, Quản trị và Quản trị hệ thống dùng được.");
/** Đơn của một dòng phân định (để đọc phần thương mại sau `can(`) — null nếu id lạ; hàm ghi tự trả 404. */
// ADR-0196 — ảnh biên lai chuyển khoản.
const QUA_CO_THAN_BIEN_LAI = () => error(413, "file_too_large", CAU_BIEN_LAI_QUA_CO);
const KHO_BIEN_LAI_TAT = () => error(503, "storage_unavailable", "Kho ảnh biên lai chưa sẵn sàng. Hãy báo quản trị viên.");
const BIEN_LAI_NOT_FOUND = () => error(404, "not_found", "Không tìm thấy ảnh biên lai này.");
const BIEN_LAI_FORBIDDEN = () => error(403, "forbidden", "Tài khoản này không được xem ảnh biên lai này.");
const BIEN_LAI_TRANG_KHAC = () => error(403, "forbidden", "Không mở được ảnh biên lai từ trang khác. Hãy mở đơn trong Nền tảng rồi bấm «Ảnh chuyển khoản».");
const BIEN_LAI_CHI_TOAN_QUYEN = () => error(403, "forbidden", "Chỉ người phụ trách hệ thống được gỡ ảnh biên lai hay dọn kho ảnh biên lai.");
const donCuaPhieu = async (db: D1Database, id: string): Promise<string | null> => (await phanDinhTheoId(db, id))?.order_id ?? null;
// ADR-0182 phần B — khoản nộp của đại lý.
const NOP_NOT_FOUND = () => error(404, "not_found", "Không tìm thấy khoản nộp này.");
const KHONG_GHI_NOP = () => error(403, "forbidden", "Tài khoản này không ghi được khoản nộp cho đơn này. Chỉ đại lý đặt đơn ghi được, trên phiếu công nợ của đơn.");
/** Phán quyết B2-R13 (8/12): câu riêng của route ghi thay (ADR-0246 Đ3); route của đối tác giữ `KHONG_GHI_NOP`. */
const KHONG_GHI_THAY = () => error(403, "forbidden", "Tài khoản này không ghi thay được khoản nộp cho đơn này.");
const KHONG_QUYET_NOP = () => error(403, "forbidden", "Chỉ Kế toán và Quản trị hệ thống xác nhận hay từ chối được khoản nộp của đại lý.");
const KHONG_XEM_NOP = () => error(403, "forbidden", "Tài khoản này không được xem khoản nộp của đại lý.");
/** Đơn của lệnh khoản nộp: trạng thái / mốc giao (orders `thongTinGiaoDon`) + bên đặt (view công bố `v_ord_order_booker`). null = đơn lạ. */
async function donNop(db: D1Database, id: string): Promise<(DonNop & { ownerId: string }) | null> {
  const [info, ben] = await Promise.all([thongTinGiaoDon(db, id), benDatCuaDon(db, id)]);
  if (!info || !ben) return null;
  return { id, maDon: ben.order_code ?? "này", status: info.status, deliveredAt: info.deliveredAt, bookerPartyId: ben.booker_party_id, ownerId: info.ownerId };
}

/**
 * ADR-0213 Đ5 (mốc B1 Task 12): cờ `quanLyBenDat` cho đường ĐỌC tiền của MỘT đơn — người gọi giữ quyền Đối tác, không phải người lập, đơn đã gửi lên Tour Đảo (đã xác nhận / huỷ — tiền của nháp
 * không có ý nghĩa ở đây) và là người quản lý có hiệu lực của bên đặt (`ctx.laQuanLyCuaBen`, gốc lắp ráp tiêm; billing không đọc bảng parties). Còn lại false, không truy vấn.
 * `laBenDat` (ADR-0271 Đ1): người gọi chính là bên đặt — chỉ bốn ô của `O_NHAN_BEN_DAT` nhận.
 */
async function quanLyBenDatCuaDon(db: D1Database, staff: PermissionHolder & { partyId: string | null }, o: { id: string; ownerId: string; status: "draft" | "confirmed" | "cancelled" }, laQuanLyCuaBen: (p: string | null) => Promise<boolean>): Promise<{ quanLyBenDat: boolean; laBenDat: boolean }> {
  if (o.ownerId === staff.id || !holdsPartner(staff) || !donDaGuiLen({ status: o.status, coYeuCauMo: false })) return { quanLyBenDat: false, laBenDat: false };
  const ben = await benDatCuaDon(db, o.id);
  if (!ben) return { quanLyBenDat: false, laBenDat: false };
  return { quanLyBenDat: await laQuanLyCuaBen(ben.booker_party_id), laBenDat: laBenDatCuaDon(staff, { status: o.status, bookerPartyId: ben.booker_party_id }) };
}

/** ADR-0279 Đ1: phiếu công nợ của MỘT đơn cho luật «Đối tác đã trả đủ» — null khi không phải đơn đại lý / không đọc được bên đặt. KHÔNG tự kiểm quyền (route hỏi `can(` trước). */
async function phieuDaiLyCuaDon(db: D1Database, id: string): Promise<PhieuDaiLyCuaDon | null> {
  const ben = await benDatCuaDon(db, id);
  if (!ben) return null;
  const p = await phieuCongNoCuaDon(db, { id, booker_party_id: ben.booker_party_id, status: "confirmed" });
  return p ? { conLai: p.phieu.conLai, bookerPartyId: ben.booker_party_id, ...(p.chot ? { chot: p.chot } : {}) } : null;
}
/** Như trên, cho đường ĐỌC của trang đơn: tài khoản giữ quyền Đối tác chỉ nhận ở đơn mình mở được phiếu công nợ (`xemDuocPhieuCongNo` + `xemPhieuToChuc`, ADR-0271 Đ2). */
async function phieuDaiLyChoNguoiXem(
  db: D1Database, staff: PermissionHolder & { partyId: string | null }, id: string, ownerId: string,
  tra: Parameters<typeof xemPhieuToChuc>[2],
): Promise<PhieuDaiLyCuaDon | null> {
  if (holdsPartner(staff)) {
    const ben = await benDatCuaDon(db, id);
    if (!ben || !xemDuocPhieuCongNo(staff, ben.booker_party_id, await xemPhieuToChuc(staff, { staffId: ownerId, bookerPartyId: ben.booker_party_id }, tra))) return null;
  }
  return phieuDaiLyCuaDon(db, id);
}

/**
 * ADR-0280 Đ1 mục 6 — số nợ cho DÒNG CHÍNH của trang đơn, hoặc null khi người xem không được nhận / đơn không đi luật công nợ. Ai được nhận: đúng luật của cột «Còn thu»
 * (ADR-0279 Đ3 mục 2): Kế toán thuần; nhân viên không giữ quyền Đối tác có `order.terms.view` trong phạm vi đơn (route đã hỏi `order.view`, `money.view`); tài khoản chỉ giữ quyền
 * Đối tác ở đơn mở được phiếu công nợ (`phieuDaiLyChoNguoiXem`). Tài khoản lai mã nội bộ + Đối tác: không. Chỉ đơn ĐÃ XÁC NHẬN (kể cả đã qua bước chốt).
 * `phan`: phần thương mại của đơn do ROUTE đọc (hàm công bố của orders không tự kiểm quyền nên chỉ gọi trong thân route, SAU `can(` — src/orders-cong-bo.test.ts).
 */
function duocNhanNoTrangDon(staff: PermissionHolder, don: { ownerId: string; status: "draft" | "confirmed" | "cancelled"; assigned: boolean }): boolean {
  if (don.status !== "confirmed") return false;
  const duong = duongSoDonDaiLy(staff);
  return duong === "ke-toan-thuan" || duong === "doi-tac" || (duong === "nhan-vien" && can(staff, "order.terms.view", { ownerId: don.ownerId, assigned: don.assigned }));
}
async function noDoiTacChoTrangDon(
  db: D1Database, staff: PermissionHolder & { partyId: string | null }, don: { id: string; ownerId: string; status: "draft" | "confirmed" | "cancelled"; assigned: boolean },
  phan: PhanThuongMai | null, tra: Parameters<typeof xemPhieuToChuc>[2],
): Promise<{ no: number; nhan: string; coQr: boolean } | null> {
  if (!duocNhanNoTrangDon(staff, don)) return null;
  const phieu = await phieuDaiLyChoNguoiXem(db, staff, don.id, don.ownerId, tra);
  if (!phieu) return null;
  const theoNo = theoCongNoDaiLy({ phieu, phan, kenh: await kenhThuCuaDon(db, don.id), soLuongA: (await luatMoiCuaDon(db, don.id)) !== null });
  if (!theoNo) return null;
  // ADR-0295 Đ-D1 (G4, 27/12/2026): phiếu của đơn có mã QR không — CÙNG con số «trần nộp» và cùng điều kiện tài khoản nhận tiền mà route phiếu dùng để dựng mã (`dungPhieuCongNo`).
  // Còn nợ mà khoản nộp đang chờ đã đủ thì trần về 0 ⇒ không mã ⇒ nút mở phiếu tên «Xem phiếu công nợ».
  const so = await soNopCuaDon(db, { id: don.id, bookerPartyId: (await benDatNhieuDon(db, [don.id])).get(don.id) ?? null, status: don.status });
  const coQr = so !== null && so.tran > 0 && (await taiKhoanNhanTienHienHanh(db)) !== null;
  return { no: theoNo.congNo, nhan: nhanNoTrangDon(theoNo.congNo, duongSoDonDaiLy(staff) === "doi-tac"), coQr };
}

/** ADR-0295 C2: người này ở đơn này chỉ được biết số cần thu (`chiThaySoCanThu`). Hỏi vai trước, chỉ người chỉ-xem-đơn-được-giao mới tốn lượt đọc dấu sổ. */
const chiCanThuCuaDon = async (db: D1Database, staff: PermissionHolder, status: string, id: string): Promise<boolean> =>
  seesOnlyAssignedOrders(staff) && chiThaySoCanThu({ soLuongA: (await luatMoiCuaDon(db, id)) !== null, status }, true);

/**
 * ADR-0295 C5 (chủ dự án 26/12/2026): số «Còn thiếu tiền» ở Trang chủ của Bán hàng thường chỉ tính đơn CHÍNH HỌ lập hoặc đang phụ trách. Quản lý bán hàng, Kế toán, Quản trị, Quản trị hệ thống giữ số toàn công ty; tài
 * khoản kiêm vai theo vai rộng hơn. Tài khoản lai Bán hàng + Đối tác (dữ liệu cũ) giữ số gộp như trước: lọc về đơn mình lập sẽ tách riêng số nợ của một đại lý khác ra khỏi tổng
 * (bài `so-la-thuong-mai-toan-nen-tang.test.ts` bắt được). Chủ nêu phạm vi bằng tên vai nên hỏi mã quyền. Chỉ máy chủ hỏi; màn đọc cờ `cuaToi`, không tự suy.
 */
export const thieuTienChiCuaToi = (who: Pick<PermissionHolder, "permissions">): boolean =>
  who.permissions.includes("SALES") && !(["SALES_MANAGER", "ACCOUNTING", "ADMIN", "SUPER_ADMIN", "PARTNER"] as const).some((p) => who.permissions.includes(p));

export const billingModule: AppModule = {
  name: "billing",
  routes: [
    // Tiền của MỘT đơn (NT-F11): đã thu / còn lại / dư chờ hoàn, khoản thu, lý do đang giữ + ai xử lý, nút nào hiện. Khuôn quyền = chi tiết đơn (ADR-0019 đ2):
    // `order.view` phạm vi đơn (chỉ-FIELD không phụ trách → 404), rồi `money.view`.
    route("GET", "/api/orders/:id/payments", "orders", async ({ env, params, staff, isAssigned, laQuanLyCuaBen, tuCachCuaToi, soCanThuKhach }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [info, assigned] = await Promise.all([thongTinGiaoDon(env.DB, id), isAssigned(id)]);
      if (!info) return NOT_FOUND();
      const scope = { ownerId: info.ownerId, assigned };
      // ADR-0213 Đ5 (Task 12): ba ô ĐỌC của danh sách R13 nhận cờ người quản lý bên đặt; ô ghi thu (`payment.receive`) giữ `scope`.
      const { quanLyBenDat, laBenDat } = await quanLyBenDatCuaDon(env.DB, staff, { id, ownerId: info.ownerId, status: info.status }, laQuanLyCuaBen);
      const scopeXem = { ...scope, quanLyBenDat, laBenDat };
      // ADR-0135 Đ1: đơn nháp của người khác → 404 (luật thuần dùng chung); đơn đã xác nhận / huỷ giữ luật cũ.
      const xem = ketQuaXemDon({ coQuyenXem: can(staff, "order.view", scopeXem), status: info.status, laNguoiLap: info.ownerId === staff.id, dangCho: false, xetDuyetDuoc: false, chiXemDonDuocGiao: seesOnlyAssignedOrders(staff) });
      if (xem !== "ok") return xem === "404" || (await donThanhVienCungToChuc(env.DB, staff, id, tuCachCuaToi)) ? NOT_FOUND() : FORBIDDEN_VIEW(); // Q3 (chủ 17/11): thành viên cùng tổ chức ⇒ 404
      if (!can(staff, "money.view", scopeXem)) return FORBIDDEN_VIEW();
      const daXoa = await chanDonDaXoa(env.DB, staff, id);
      if (daXoa) return daXoa;
      // ADR-0089: khối cọc của đơn huỷ — cờ nút theo ĐÚNG ô của route ghi; tên người giữ tiền chỉ cho `ledger.view` phạm vi any.
      const coc = info.status === "cancelled"
        ? await cocCuaDon(env.DB, id, {
          coThePhanLoai: can(staff, "order.cancel.classify"),
          coTheDuyet: can(staff, "deposit.refund.approve"),
          coTheDuyetChuyen: can(staff, "deposit.transfer.approve"),
          coTheChi: can(staff, "payment.refund"),
          coTheChuyen: can(staff, "ledger.write"),
          coTheGhiHoanNgoai: can(staff, "deposit.outside.record"),
          coTheXacNhanHoanNgoai: can(staff, "deposit.refund.approve"),
          xemNguoiGiu: can(staff, "ledger.view") && !holdsPartner(staff), // Task 9: tài khoản lai Kế toán + Đối tác không thấy tên người giữ tiền
          laDoiTac: holdsPartner(staff), // D-1: Đối tác không thấy lý do tự do / tên người duyệt, người ghi
        })
        : null;
      // Sổ đại lý đợt 2 (ADR-0079 điều 1): phần thương mại quyết lý do giữ «Đã giao» — chỉ đọc khi đơn còn bấm được (xác nhận, chưa giao); hàm công bố của orders
      // KHÔNG tự kiểm quyền nên chỉ gọi ở đây, SAU `can(` (src/orders-cong-bo.test.ts). Chỉ dùng để chọn câu lý do — không số nào của nó ra DTO này.
      const phan = info.status === "confirmed" && info.deliveredAt === null ? await phanThuongMaiCuaDon(env.DB, id) : null;
      const body = await tienCuaDon(env.DB, info, phan, nguoiGoi(staff), {
        laDoiTac: holdsPartner(staff),
        // Cờ theo ĐÚNG luật của route ghi (đ13): đơn huỷ thì thêm ô `ledger.write`.
        coTheGhiThu: info.status !== "draft" && can(staff, "payment.receive", scope) && (info.status !== "cancelled" || can(staff, "ledger.write")),
        coTheBamGiao: can(staff, "order.handover", { assigned }),
        coTheBamHoanThanh: can(staff, "order.complete"),
        // Task 9 (đặc tả P8; I-1 người kiểm Task 3+4): chỉ người có `supply.terms.view` và KHÔNG giữ quyền Đối tác được biết có giá vốn / số dư nhà cung cấp.
        anGiaVon: anGiaVon(staff),
        xemBienLai: can(staff, "payment.proof.view", scopeXem), // ADR-0196 Đ5, Đ10: ownerId = người lập đơn; ADR-0213 Đ5: + người quản lý bên đặt
        // Chủ dự án 12/11 «Chặn tới khi nộp»: số cọc chỉ cần khi đơn còn bấm «Đối tác đã trả đủ» được — để màn đơn báo trước đúng câu của route ghi.
        cocConGiu: phan ? (await traSauCuaDon(env.DB, id))?.cocConGiu : undefined,
        // ADR-0279 Đ1: đơn còn bấm «Đối tác đã trả đủ» được ⇒ đọc phiếu công nợ để chọn lý do giữ theo Công nợ còn lại (cùng hàm «Công nợ đại lý»). Tài khoản giữ quyền Đối tác chỉ
        // nhận câu có số nợ ở đơn mình mở được phiếu (`xemDuocPhieuCongNo`, ADR-0271 Đ2); đơn khác giữ câu cũ.
        phieuDaiLy: phan ? await phieuDaiLyChoNguoiXem(env.DB, staff, id, info.ownerId, { laQuanLyCuaBen, tuCachCuaToi }) : null,
        canThuKhach: phan ? await soCanThuKhach(id) : null, // ADR-0283 Đ6: chỉ để chọn lý do giữ bước chốt ở đơn theo luật sổ mới (đơn luật cũ: null)
      }, coc);
      // ADR-0280 Đ1 mục 6: dòng chính của trang đơn là số nợ, cho ĐÚNG nhóm người đang nhận số nợ ở danh sách (ADR-0279 Đ3 mục 2 — cùng `duongSoDonDaiLy` và cùng phạm vi từng đơn
      // với `POST /api/ledger/balances`), và chỉ ở đơn đi luật công nợ (`theoCongNoDaiLy`, cùng vị từ với bước chốt). Không ai nhận thêm số mới so với ADR-0279.
      const donNo = { id, ownerId: info.ownerId, status: info.status, assigned };
      // Đơn đã qua bước chốt: `phan` ở trên chưa đọc (chỉ đọc cho đơn còn bấm được bước) — đọc ở đây, trong thân route, khi người xem thuộc nhóm được nhận số nợ.
      const phanNo = phan ?? (duocNhanNoTrangDon(staff, donNo) ? await phanThuongMaiCuaDon(env.DB, id) : null);
      const noDoiTac = await noDoiTacChoTrangDon(env.DB, staff, donNo, phanNo, { laQuanLyCuaBen, tuCachCuaToi });
      const ra = { ...body, ...(noDoiTac ? { noDoiTac } : {}) } satisfies OrderPaymentsResponse;
      return json((await chiCanThuCuaDon(env.DB, staff, info.status, id)) ? boGiaCuaTien(ra) : ra); // ADR-0295 C2
    }),

    // Ghi một khoản thu TRƯỚC "Đã giao" (ADR-0026 đ2, đ10): ô `payment.receive` { ownerId, assigned } — Đối tác chỉ đơn mình, HDV chỉ đơn đang phụ trách.
    // Người không phải Kế toán/Toàn quyền chỉ ghi người thu = mình, Công ty, hoặc LỜI KHAI «khách trả cho đại lý / tại quầy nhà cung cấp» (ADR-0132 — 400 khác đi).
    // Sau "Đã giao" → 409 (NT-S3).
    // ADR-0196 Đ2: thân có thể kèm MỘT ảnh biên lai (base64) — chặn Content-Length TRƯỚC khi đọc thân; ghi D1 trước, đặt kho ảnh sau (ghiLanThu). Bài
    // src/kho-tep-bien-lai.test.ts (3) ghim thứ tự TOI_DA_THAN_KHOAN_THU_CO_ANH → readJson.
    route("POST", "/api/orders/:id/payments", "orders", async ({ chanGhiDonDaXoa, chanGhiHoSoDaXoa, env, request, params, staff, isAssigned, baoThayDoi }) => {
      if (Number(request.headers.get("content-length") ?? "0") > TOI_DA_THAN_KHOAN_THU_CO_ANH) return QUA_CO_THAN_BIEN_LAI();
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [info, assigned] = await Promise.all([thongTinGiaoDon(env.DB, id), isAssigned(id)]);
      if (!info) return NOT_FOUND();
      // ADR-0135 Đ7: đơn NHÁP không ghi thu. Đơn nháp của người khác → 404 trước (không dò được); người lập → 409. Áp cả đơn đang chờ xác nhận (vẫn là nháp).
      if (!chiNguoiLapGhiNhap({ status: info.status, laNguoiLap: info.ownerId === staff.id })) return NOT_FOUND();
      if (info.status === "draft") return DRAFT_NO_PAYMENT();
      if (!can(staff, "payment.receive", { ownerId: info.ownerId, assigned })) return CANNOT_RECEIVE();
      // ADR-0089 đ13 (NT-H10, H-C9): khoản thu lên ĐƠN ĐÃ HUỶ (khách chuyển khoản muộn) chỉ Kế toán, Toàn quyền.
      if (info.status === "cancelled" && !can(staff, "ledger.write")) return CANNOT_RECEIVE_CANCELLED();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      // ADR-0187 Đ3 mức (a): chỉ nhánh đơn đã huỷ là việc của nhóm ghi tiền (ô ledger.write) — Kế toán tự ghi cho đơn mình lập thì mang dấu, không chặn.
      const ghiTien = info.status === "cancelled";
      const tuGhi = ghiTien && tuGhiDonMinhLap(info.ownerId, staff.id);
      // Sổ đại lý đợt 2 Task 5 (Ruling R-22): bản chụp quyết bên đặt / nhà cung cấp của lần thu — hàm công bố của orders KHÔNG tự kiểm quyền nên chỉ gọi ở đây, SAU `can(`.
      const raw = await readJson(request);
      const ai = nguoiGoi(staff, { ghiTien });
      // ADR-0238 Phần 2 (Task 6; sổ việc hoãn Task 1 việc c): người thu là hồ sơ KHÁC do Kế toán / Toàn quyền chọn (ô ledger.write — đều xem được Danh bạ) mà hồ sơ đó ở Thùng rác ⇒ 410
      // «Dữ liệu này đã bị xoá» thay cho «Không tìm thấy người thu tiền». Người khác chỉ ghi được chính mình (câu cũ, không dò); bên đặt / nhà cung cấp của đơn còn sống chặn lệnh Xoá.
      const daXoaThu = await chanGhiHoSoDaXoa(ai.laKeToan ? hoSoNguoiThuDuocChon(raw) : null);
      if (daXoaThu) return daXoaThu;
      const phan = await phanThuongMaiCuaDon(env.DB, id);
      const kq = await ghiLanThu(env.DB, { orderId: id, deliveredAt: info.deliveredAt, phan, raw, ai, kho: env.BIEN_LAI });
      if (!kq.ok) return (await chiCanThuCuaDon(env.DB, staff, info.status, id)) ? boSoTrongLoi(kq.res) : kq.res; // ADR-0295 C2
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ ok: true, ...dauTuGhiThan(tuGhi), ...(kq.value.bienLaiChuaTaiXong ? { bienLaiChuaTaiXong: true } : {}) }, 201, { location: trangDon(id) });
    }),

    // ---- ẢNH BIÊN LAI CHUYỂN KHOẢN (ADR-0196 Đ6, Đ7; khuôn GET /api/feedback/:id/tep/:tid của ADR-0144) -----------------------------------------------------------
    // Xem: GET — thẻ ảnh dùng được. Thứ tự: sec-fetch-site (same-origin, none, vắng) → 503 kho → hình dạng mã → đơn → ô payment.proof.view { ownerId = người lập } (403)
    // → ảnh thuộc khoản thu CỦA ĐÚNG đơn :id, đã lưu, chưa quyết xoá (mọi cách hỏng ⇒ CÙNG một 404) → GHI NHẬT KÝ chỉ mã → đọc kho → thân + header no-store, nosniff,
    // CSP sandbox. Ghi nhật ký lỗi thì ném lên (500), KHÔNG đọc kho. Bài src/kho-tep-bien-lai.test.ts (2) ghim thứ tự ô → nhật ký → đọc kho (chú thích đừng viết
    // tên hàm đọc kho kèm ngoặc).
    route("GET", "/api/orders/:id/payments/:receiptId/bien-lai", "orders", async ({ request, env, staff, params, laQuanLyCuaBen, tuCachCuaToi }) => {
      const sfs = request.headers.get("sec-fetch-site");
      if (sfs !== null && sfs !== "same-origin" && sfs !== "none") return BIEN_LAI_TRANG_KHAC();
      const kho = env.BIEN_LAI;
      if (!kho) return KHO_BIEN_LAI_TAT();
      const id = params.id!;
      const rid = params.receiptId!;
      if (!UUID_RE.test(id) || !UUID_RE.test(rid)) return BIEN_LAI_NOT_FOUND();
      const info = await thongTinGiaoDon(env.DB, id);
      if (!info) return BIEN_LAI_NOT_FOUND();
      const { quanLyBenDat } = await quanLyBenDatCuaDon(env.DB, staff, { id, ownerId: info.ownerId, status: info.status }, laQuanLyCuaBen); // ADR-0213 Đ5
      if (!can(staff, "payment.proof.view", { ownerId: info.ownerId, quanLyBenDat })) return (await donThanhVienCungToChuc(env.DB, staff, id, tuCachCuaToi)) ? BIEN_LAI_NOT_FOUND() : BIEN_LAI_FORBIDDEN(); // Q3 (chủ 17/11)
      const anh = await anhCuaKhoan(env.DB, id, rid);
      if (!anh || anh.stored_at === null || anh.purged_at !== null) return BIEN_LAI_NOT_FOUND();
      const daXoa = await chanDonDaXoa(env.DB, staff, id); // ảnh đi theo đơn (ADR-0165 Đ2): trước nhật ký xem và đọc kho
      if (daXoa) return daXoa;
      await env.DB.batch([
        auditStatement(env.DB, { orderId: id, staffId: staff.id, action: "payment_proof_viewed", at: new Date().toISOString(), detail: `ảnh ${anh.id.slice(0, 8)}` }),
      ]);
      const obj = await kho.get(anh.storage_key);
      if (!obj) {
        console.error(JSON.stringify({ level: "error", event: "bien_lai_thieu_doi_tuong", anhId: anh.id }));
        return BIEN_LAI_NOT_FOUND();
      }
      return new Response(obj.body, { status: 200, headers: dauPhanHoiTepChung({ id: anh.id, loai: anh.content_kind, tenDau: "bien-lai" }) });
    }),
    // Gỡ ảnh gửi nhầm (ADR-0196 Đ7): CHỈ Toàn quyền (ô payment.proof.purge), một lệnh có tên, BẮT BUỘC lý do, đi một chiều. Thứ tự: ô → 503 kho → mã → lý do (400) →
    // ảnh thuộc khoản thu của ĐÚNG đơn (đã quyết xoá ⇒ 409; CHƯA LƯU ⇒ 409 «đang tải», như ADR-0144) → LÔ D1 quyết xoá GO_TEP + nhật ký (gác changes() > 0; câu
    // đầu không đổi dòng ⇒ 409) → xoá kho SAU lô (kho-bien-lai.ts — lỗi không ném, dòng còn «chờ xoá»). Không đổi khoản thu hay dấu đối chiếu.
    // Bài src/kho-tep-bien-lai.test.ts (4) ghim thứ tự ô → lô D1 → xoá kho.
    route("POST", "/api/orders/:id/payments/:receiptId/bien-lai/go", "office", async ({ env, request, staff, params, baoThayDoi }) => {
      if (!can(staff, "payment.proof.purge")) return BIEN_LAI_CHI_TOAN_QUYEN();
      const kho = env.BIEN_LAI;
      if (!kho) return KHO_BIEN_LAI_TAT();
      const id = params.id!;
      const rid = params.receiptId!;
      if (!UUID_RE.test(id) || !UUID_RE.test(rid)) return BIEN_LAI_NOT_FOUND();
      const lyDo = docLyDo((await readJson(request))?.lyDo, true);
      if (!lyDo.ok) return lyDo.res;
      const anh = await anhCuaKhoan(env.DB, id, rid);
      if (!anh) return BIEN_LAI_NOT_FOUND();
      const DA_GO = () => error(409, "conflict", "Biên lai này đã được gỡ.");
      if (anh.purged_at !== null) return DA_GO();
      if (anh.stored_at === null) return error(409, "uploading", "Ảnh biên lai này đang được tải lên. Thử lại sau ít phút.");
      const at = new Date().toISOString();
      const res = await env.DB.batch([
        quyetXoaAnhStatement(env.DB, { id: anh.id, lyDo: LY_DO_GO_BIEN_LAI.GO_TEP, at, by: staff.id }),
        auditStatement(env.DB, { orderId: id, staffId: staff.id, action: "payment_proof_purged", at, detail: `ảnh ${anh.id.slice(0, 8)} · gỡ · ${(lyDo.value ?? "").slice(0, 200)}` }, "changes() > 0"),
      ]);
      if ((res[0]?.meta.changes ?? 0) === 0) return DA_GO();
      await xoaBienLaiKhoiKho(env.DB, kho, [{ id: anh.id, storage_key: anh.storage_key }], () => new Date().toISOString());
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ ok: true });
    }),

    // ---- KHOẢN NỘP CỦA ĐẠI LÝ (ADR-0182 phần B, accepted 2026-11-13; migration 0159) -------------------------------------------------------------------------------------------
    // Ghi: cổng `orders`. Thứ tự: cỡ thân (TRƯỚC khi đọc thân — khuôn ADR-0196) → mã → đơn → nháp của người khác 404 → vị từ «đơn có phiếu» với người PHIÊN + ô `dai-ly.nop.ghi` (403)
    // → phần thương mại (hàm công bố của orders, SAU `can(`) → `ghiKhoanNop` (MỘT lô; đặt kho ảnh SAU lô). 201 + Location trang đơn.
    route("POST", "/api/orders/:id/khoan-nop", "orders", async ({ env, request, params, staff, baoThayDoi }) => {
      if (Number(request.headers.get("content-length") ?? "0") > TOI_DA_THAN_KHOAN_THU_CO_ANH) return QUA_CO_THAN_BIEN_LAI();
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const don = await donNop(env.DB, id);
      if (!don) return NOT_FOUND();
      if (!chiNguoiLapGhiNhap({ status: don.status, laNguoiLap: don.ownerId === staff.id })) return NOT_FOUND();
      if (!coPhieuNopTien({ nguoi: staff, partyId: staff.partyId, bookerPartyId: don.bookerPartyId, laDonDaiLy: true }) || !can(staff, "dai-ly.nop.ghi", { ownerId: staff.id })) return KHONG_GHI_NOP();
      const phan = await phanThuongMaiCuaDon(env.DB, id);
      const kq = await ghiKhoanNop(env.DB, { don, phan, raw: await readJson(request), ai: nguoiGoi(staff), kho: env.BIEN_LAI });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ ok: true, id: kq.value.id, ...(kq.value.bienLaiChuaTaiXong ? { bienLaiChuaTaiXong: true } : {}) }, 201, { location: trangDon(id) });
    }),
    // ADR-0246 Đ3: văn phòng ghi thay «đối tác đã chuyển tiền» — cổng `office`, cùng khuôn thân với route của đối tác ở trên (route đó không đổi). Thứ tự: cỡ thân → mã → đơn →
    // nháp của người khác 404 → ô `dai-ly.nop.ghi-thay` theo đơn (Bán hàng: người lập hoặc người phụ trách — `isAssigned`, KHÔNG Bán hàng phụ trách) + `lamThayBenDat` (không giữ quyền
    // Đối tác; đơn không do tài khoản Đối tác bên đặt đang hoạt động tự lập — `doiTacTuGhiDuoc`) + đơn có bên đặt (403) → phần thương mại → `ghiKhoanNop` với người nộp = bên đặt.
    route("POST", "/api/orders/:id/khoan-nop-thay", "office", async ({ env, request, params, staff, isAssigned, baoThayDoi, chanGhiDonDaXoa, benDangThayMat }) => {
      if (Number(request.headers.get("content-length") ?? "0") > TOI_DA_THAN_KHOAN_THU_CO_ANH) return QUA_CO_THAN_BIEN_LAI();
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const don = await donNop(env.DB, id);
      if (!don) return NOT_FOUND();
      { const chan = await chanGhiNhapCuaDon(env.DB, id, staff, benDangThayMat, NOT_FOUND); if (chan) return chan; } // ADR-0213 Đ3.4: cổng ghi nháp chung (nháp người khác 404)
      const duocGiao = await isAssigned(id);
      if (!can(staff, "dai-ly.nop.ghi-thay", { ownerId: don.ownerId, assigned: duocGiao }) || don.bookerPartyId === null) return KHONG_GHI_THAY();
      if (!lamThayBenDat({ nguoi: staff, nguoiLapId: don.ownerId, duocGiao, doiTacTuGhi: await doiTacTuGhiDuoc(env.DB, don.ownerId, don.bookerPartyId) })) return KHONG_GHI_THAY();
      // Cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): route mới «qua cổng», không vào nhóm miễn (MIEN_CONG_DON_DA_XOA chỉ co lại) — đơn ở Thùng rác ⇒ 410, khôi phục rồi mới ghi thay.
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; }
      const phan = await phanThuongMaiCuaDon(env.DB, id);
      const kq = await ghiKhoanNop(env.DB, { don, phan, raw: await readJson(request), ai: nguoiGoi(staff), kho: env.BIEN_LAI, thay: { benDat: don.bookerPartyId } });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ ok: true, id: kq.value.id, ...(kq.value.bienLaiChuaTaiXong ? { bienLaiChuaTaiXong: true } : {}) }, 201, { location: trangDon(id) });
    }),
    // Xem ảnh biên lai của khoản nộp (khuôn route xem ảnh khoản thu, ADR-0196 Đ6): sec-fetch-site → 503 kho → mã → đơn → ô xem (403) → ảnh thuộc khoản nộp CỦA ĐÚNG đơn, đã lưu,
    // chưa quyết xoá (mọi cách hỏng ⇒ CÙNG một 404) → GHI NHẬT KÝ chỉ mã → đọc kho → thân + header no-store, nosniff, CSP sandbox.
    route("GET", "/api/orders/:id/khoan-nop/:nopId/bien-lai", "orders", async ({ request, env, staff, params, laQuanLyCuaBen, tuCachCuaToi }) => {
      const sfs = request.headers.get("sec-fetch-site");
      if (sfs !== null && sfs !== "same-origin" && sfs !== "none") return BIEN_LAI_TRANG_KHAC();
      const kho = env.BIEN_LAI;
      if (!kho) return KHO_BIEN_LAI_TAT();
      const id = params.id!;
      const nid = params.nopId!;
      if (!UUID_RE.test(id) || !UUID_RE.test(nid)) return BIEN_LAI_NOT_FOUND();
      const ben = await benDatCuaDon(env.DB, id);
      if (!ben) return BIEN_LAI_NOT_FOUND();
      // Ô xem khoản nộp + biên lai (Đ3): tài khoản Đối tác chỉ đơn có phiếu của chính hồ sơ mình (cùng vị từ nút «Đã chuyển tiền»); Kế toán, Quản trị, Toàn quyền mọi đơn.
      // ADR-0213 Đ5 (Task 12): người quản lý có hiệu lực của bên đặt (tài khoản Đối tác) XEM khoản nộp của tổ chức — không phải người lập; nút nộp không đổi (R13).
      const xemDuoc = holdsPartner(staff)
        ? coPhieuNopTien({ nguoi: staff, partyId: staff.partyId, bookerPartyId: ben.booker_party_id, laDonDaiLy: true })
          ? can(staff, "dai-ly.nop.xem", { ownerId: staff.id })
          : laTaiKhoanDoiTac(staff) && can(staff, "dai-ly.nop.xem", { quanLyBenDat: await xemPhieuToChuc(staff, { staffId: ben.staff_id, bookerPartyId: ben.booker_party_id }, { laQuanLyCuaBen, tuCachCuaToi }) }) // ADR-0271 Đ2: cùng luật với phiếu
        : can(staff, "dai-ly.nop.xem");
      if (!xemDuoc) return (await donThanhVienCungToChuc(env.DB, staff, id, tuCachCuaToi)) ? BIEN_LAI_NOT_FOUND() : BIEN_LAI_FORBIDDEN(); // Q3 (chủ 17/11)
      const anh = await anhCuaKhoanNop(env.DB, id, nid);
      if (!anh || anh.stored_at === null || anh.purged_at !== null) return BIEN_LAI_NOT_FOUND();
      const daXoa = await chanDonDaXoa(env.DB, staff, id); // ảnh đi theo đơn (ADR-0165 Đ2): trước nhật ký xem và đọc kho
      if (daXoa) return daXoa;
      await env.DB.batch([
        auditStatement(env.DB, { orderId: id, staffId: staff.id, action: "agent_remittance_proof_viewed", at: new Date().toISOString(), detail: `ảnh ${anh.id.slice(0, 8)}` }),
      ]);
      const obj = await kho.get(anh.storage_key);
      if (!obj) {
        console.error(JSON.stringify({ level: "error", event: "bien_lai_nop_thieu_doi_tuong", anhId: anh.id }));
        return BIEN_LAI_NOT_FOUND();
      }
      return new Response(obj.body, { status: 200, headers: dauPhanHoiTepChung({ id: anh.id, loai: anh.content_kind, tenDau: "bien-lai" }) });
    }),
    // Gỡ ảnh biên lai gửi nhầm của khoản nộp (Đ2 mục 5 — khuôn ADR-0196 Đ7): CHỈ Toàn quyền (ô `payment.proof.purge`), bắt buộc lý do, một chiều; lô D1 trước, xoá kho sau.
    route("POST", "/api/orders/:id/khoan-nop/:nopId/bien-lai/go", "office", async ({ env, request, staff, params, baoThayDoi }) => {
      if (!can(staff, "payment.proof.purge")) return BIEN_LAI_CHI_TOAN_QUYEN();
      const kho = env.BIEN_LAI;
      if (!kho) return KHO_BIEN_LAI_TAT();
      const id = params.id!;
      const nid = params.nopId!;
      if (!UUID_RE.test(id) || !UUID_RE.test(nid)) return BIEN_LAI_NOT_FOUND();
      const lyDo = docLyDo((await readJson(request))?.lyDo, true);
      if (!lyDo.ok) return lyDo.res;
      const anh = await anhCuaKhoanNop(env.DB, id, nid);
      if (!anh) return BIEN_LAI_NOT_FOUND();
      const DA_GO = () => error(409, "conflict", "Biên lai này đã được gỡ.");
      if (anh.purged_at !== null) return DA_GO();
      if (anh.stored_at === null) return error(409, "uploading", "Ảnh biên lai này đang được tải lên. Thử lại sau ít phút.");
      const at = new Date().toISOString();
      const res = await env.DB.batch([
        quyetXoaAnhNopStatement(env.DB, { id: anh.id, lyDo: LY_DO_GO_BIEN_LAI.GO_TEP, at, by: staff.id }),
        auditStatement(env.DB, { orderId: id, staffId: staff.id, action: "agent_remittance_proof_purged", at, detail: `ảnh ${anh.id.slice(0, 8)} · gỡ · ${(lyDo.value ?? "").slice(0, 200)}` }, "changes() > 0"),
      ]);
      if ((res[0]?.meta.changes ?? 0) === 0) return DA_GO();
      await xoaBienLaiKhoiKho(env.DB, kho, [{ id: anh.id, storage_key: anh.storage_key }], () => new Date().toISOString(), BANG_NOP);
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ ok: true });
    }),
    // Kế toán xác nhận / từ chối khoản nộp (Đ2 mục 8, 13): cổng `office`, ô `dai-ly.nop.xac-nhan` (Kế toán, Toàn quyền; KHÔNG tài khoản giữ quyền Đối tác). Người quyết ≠ người ghi
    // (máy chủ + CHECK). Xác nhận kiểm lại trần và sinh phiếu SETTLEMENT bằng đúng hàm của quyết toán «nộp»; từ chối bắt buộc lý do.
    route("POST", "/api/orders/:id/khoan-nop/:nopId/xac-nhan", "office", async ({ env, request, params, staff, baoThayDoi, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "dai-ly.nop.xac-nhan") || holdsPartner(staff)) return KHONG_QUYET_NOP();
      const id = params.id!;
      if (!UUID_RE.test(id) || !UUID_RE.test(params.nopId!)) return NOP_NOT_FOUND();
      const don = await donNop(env.DB, id);
      if (!don) return NOP_NOT_FOUND();
      const daXoa = await chanGhiHoSoDaXoa(...(await benXacNhanKhoanNop(env.DB, don.id, params.nopId!))); // ruling 38 (T2-A): đại lý của khoản nộp ở Thùng rác ⇒ 410
      if (daXoa) return daXoa;
      // ADR-0280 Đ3: phần thương mại của đơn (hàm công bố của orders, SAU `can(`) — `xacNhanKhoanNop` dùng để biết đơn có đi luật công nợ không (trần và dấu của dòng nộp).
      const phan = await phanThuongMaiCuaDon(env.DB, id);
      const kq = await xacNhanKhoanNop(env.DB, { don, phan, nopId: params.nopId!, raw: await readJson(request), ai: nguoiGoi(staff, { ghiTien: true }) });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ ok: true, ...dauTuGhiThan(tuGhiDonMinhLap(don.ownerId, staff.id)) });
    }),
    route("POST", "/api/orders/:id/khoan-nop/:nopId/tu-choi", "office", async ({ env, request, params, staff, baoThayDoi }) => {
      if (!can(staff, "dai-ly.nop.xac-nhan") || holdsPartner(staff)) return KHONG_QUYET_NOP();
      const id = params.id!;
      if (!UUID_RE.test(id) || !UUID_RE.test(params.nopId!)) return NOP_NOT_FOUND();
      const don = await donNop(env.DB, id);
      if (!don) return NOP_NOT_FOUND();
      const kq = await tuChoiKhoanNop(env.DB, { don, nopId: params.nopId!, raw: await readJson(request), ai: nguoiGoi(staff) });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ ok: true });
    }),
    // Danh sách khoản nộp đang chờ cho Kế toán (màn Sổ công nợ): ô `dai-ly.nop.xem` mọi đơn; tài khoản giữ quyền Đối tác không xem danh sách của mọi đơn (khuôn R-P18).
    route("GET", "/api/ledger/khoan-nop-cho", "office", async ({ env, staff }) => {
      if (!can(staff, "dai-ly.nop.xem") || holdsPartner(staff)) return KHONG_XEM_NOP();
      const ds = await nopChoTatCa(env.DB);
      const daXoa = await donDaXoaTrong(env.DB, ds.map((r) => r.order_id)); // ADR-0165 Đ3: khoản nộp giữ nguyên, kèm «Đơn đã xoá»
      return json({
        ds: ds.map((r) => ({
          id: r.id, orderId: r.order_id, maDon: r.order_code ?? "", daiLy: r.dai_ly ?? "Đại lý", soTien: r.amount, ngayChuyen: r.transfer_date, ghiLuc: r.created_at, coCongTyCho: r.co_cong_ty_cho === 1, khachDaTraKem: r.khach_da_tra_kem ?? null,
          ...nhanDonDaXoa(daXoa, r.order_id),
        })),
      } satisfies KhoanNopChoResponse);
    }),

    // ---- CỌC ĐƠN HUỶ (ADR-0089; migration 0079). Mỗi lệnh MỘT lô (ADR-0094 V1), 201 + Location trang đơn (V2). Luật tiền kiểm ở máy chủ (rules.ts) rồi
    // trigger 0079 kiểm lại. Các route /coc/... không trùng tiền tố route nào khác của orders/billing.
    // Duyệt hoàn / duyệt chuyển (đ4a, đ6; ADR-0120 Điều 2): duyệt HOÀN hỏi `deposit.refund.approve` (Quản trị, Toàn quyền); duyệt CHUYỂN hỏi
    // `deposit.transfer.approve` (Kế toán, Quản trị, Toàn quyền). Thân { loai: "hoan" | "chuyen", soTien, lyDo, donNhan? (mã đơn) }; loại khác "chuyen" tính như hoàn.
    route("POST", "/api/orders/:id/coc/duyet", "office", async ({ env, request, params, staff, baoThayDoi, soKhachTraDoiTac }) => {
      const raw = await readJson(request);
      const laChuyen = (raw as { loai?: unknown } | null)?.loai === "chuyen";
      if (laChuyen ? !can(staff, "deposit.transfer.approve") : !can(staff, "deposit.refund.approve")) return laChuyen ? CANNOT_APPROVE_TRANSFER() : CANNOT_APPROVE();
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      if (!(await thongTinGiaoDon(env.DB, id))) return NOT_FOUND();
      const kq = await ghiDuyet(env.DB, { orderId: id, raw, ai: nguoiGoi(staff), soKhachTraDoiTac });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ ok: true, duyetId: kq.value.duyetId }, 201, { location: trangDon(id) });
    }),

    // Huỷ duyệt phần chưa chi (đ4c): khoản HOÀN hỏi `deposit.refund.approve`, khoản CHUYỂN hỏi `deposit.transfer.approve` (ADR-0120). Thân { soTien, lyDo }.
    route("POST", "/api/orders/:id/coc/duyet/:duyetId/huy", "office", async ({ env, request, params, staff, baoThayDoi }) => {
      const duocHoan = can(staff, "deposit.refund.approve");
      const duocChuyen = can(staff, "deposit.transfer.approve");
      if (!duocHoan && !duocChuyen) return CANNOT_APPROVE();
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      if (!(await thongTinGiaoDon(env.DB, id))) return NOT_FOUND();
      const kq = await ghiHuyDuyet(env.DB, { orderId: id, duyetId: params.duyetId!, raw: await readJson(request), ai: nguoiGoi(staff), duocHoan, duocChuyen });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ ok: true }, 201, { location: trangDon(id) });
    }),

    // Ghi chi hoàn theo khoản duyệt (đ4b, đ4c): ô `payment.refund` (Kế toán, Toàn quyền); người chi ≠ người duyệt. Thân { duyetId, soTien, hinhThuc, nguoiTra, ngayPhatSinh?, ghiChu? }.
    route("POST", "/api/orders/:id/coc/chi", "office", async ({ env, request, params, staff, baoThayDoi, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "payment.refund")) return CANNOT_REFUND();
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const info = await thongTinGiaoDon(env.DB, id);
      if (!info) return NOT_FOUND();
      const tuGhi = tuGhiDonMinhLap(info.ownerId, staff.id); // ADR-0187 Đ3 mức (a)
      const raw = await readJson(request);
      const daXoa = await chanGhiHoSoDaXoa(...benNguoiTra(raw)); // ruling 38 (T2-A): người trả ở Thùng rác ⇒ 410
      if (daXoa) return daXoa;
      const kq = await ghiChiHoan(env.DB, { orderId: id, raw, ai: nguoiGoi(staff, { ghiTien: true }) });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ ok: true, ...dauTuGhiThan(tuGhi) }, 201, { location: trangDon(id) });
    }),

    // Chuyển tiền sang đơn mới (đ6): ô `ledger.write` (Kế toán, Toàn quyền); người chuyển ≠ người duyệt; MỘT lô hai đơn. Thân { duyetId, soTien, nguoiGiu, ngayPhatSinh? }.
    // Bảng tin: báo CẢ hai đơn (một lời gọi trong vòng lặp — hàng rào đếm lời gọi theo văn bản).
    route("POST", "/api/orders/:id/coc/chuyen", "office", async ({ env, request, params, staff, baoThayDoi, chanGhiHoSoDaXoa, soKhachTraDoiTac }) => {
      if (!can(staff, "ledger.write")) return CANNOT_LEDGER();
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const info = await thongTinGiaoDon(env.DB, id);
      if (!info) return NOT_FOUND();
      const raw = await readJson(request);
      const daXoa = await chanGhiHoSoDaXoa(...benNguoiGiu(raw)); // ruling 39 (T2-A): người cầm tiền ở Thùng rác ⇒ 410
      if (daXoa) return daXoa;
      const kq = await ghiChuyen(env.DB, { orderId: id, raw, ai: nguoiGoi(staff, { ghiTien: true }), soKhachTraDoiTac });
      if (!kq.ok) return kq.res;
      for (const orderId of [id, kq.value.donNhanId]) baoThayDoi({ orderId, thayDoi: "tien" });
      // ADR-0187 Đ3 mức (a): đơn gốc hoặc đơn nhận do chính người gọi lập ⇒ dấu.
      const tuGhi = tuGhiDonMinhLap(info.ownerId, staff.id) || (await dauTuGhi(env.DB, [kq.value.donNhanId], staff.id));
      return json({ ok: true, donNhanId: kq.value.donNhanId, ...dauTuGhiThan(tuGhi) }, 201, { location: trangDon(id) });
    }),

    // Ghi "đã hoàn ngoài hệ thống" cho đơn huỷ cũ (đ16, X-3): ô `deposit.outside.record` (chỉ Toàn quyền). Thân { soTien, lyDo, ngayPhatSinh? }.
    route("POST", "/api/orders/:id/coc/hoan-ngoai", "office", async ({ env, request, params, staff, baoThayDoi }) => {
      if (!can(staff, "deposit.outside.record")) return CANNOT_OUTSIDE();
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      if (!(await thongTinGiaoDon(env.DB, id))) return NOT_FOUND();
      const kq = await ghiHoanNgoai(env.DB, { orderId: id, raw: await readJson(request), ai: nguoiGoi(staff) });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ ok: true }, 201, { location: trangDon(id) });
    }),

    // Xác nhận / từ chối dòng "đã hoàn ngoài hệ thống" (X-4, lời chủ (b)): ô `deposit.refund.approve`; người xác nhận ≠ người ghi. Thân { dongY, lyDo? (bắt buộc khi từ chối) }.
    route("POST", "/api/orders/:id/coc/hoan-ngoai/:ghiId/xac-nhan", "office", async ({ env, request, params, staff, baoThayDoi }) => {
      if (!can(staff, "deposit.refund.approve")) return CANNOT_APPROVE();
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      if (!(await thongTinGiaoDon(env.DB, id))) return NOT_FOUND();
      const kq = await xacNhanHoanNgoai(env.DB, { orderId: id, ghiId: params.ghiId!, raw: await readJson(request), ai: nguoiGoi(staff) });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ ok: true }, 201, { location: trangDon(id) });
    }),

    // "ĐÃ GIAO – ĐÃ THU ĐỦ" (ADR-0025 điều 2–5): ô `order.handover` { assigned } — HDV đang phụ trách, Kế toán (ADR-0279 Đ2), Quản trị, Toàn quyền. MỘT lô ghi: [câu bảo vệ người phụ
    // trách của dispatch — chỉ khi người gọi được phép NHỜ đang phụ trách] → câu orders đặt mốc → [khoản thu nhập ở bước này] → phiếu Đã giao (trigger kiểm
    // đã thu = phải thu) → nhật ký. Thân tuỳ chọn { lanThu }.
    route("POST", "/api/orders/:id/delivered", "orders", async ({ chanGhiDonDaXoa, env, request, params, staff, isAssigned, baoThayDoi, soCanThuKhach }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [info, assigned] = await Promise.all([thongTinGiaoDon(env.DB, id), isAssigned(id)]);
      if (!info) return NOT_FOUND();
      if (!can(staff, "order.handover", { assigned })) return CANNOT_HANDOVER();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      const body = await readJson(request);
      const lanThu = body && typeof body === "object" ? (body as Record<string, unknown>).lanThu : undefined;
      if (lanThu !== undefined && lanThu !== null && !can(staff, "payment.receive", { ownerId: info.ownerId, assigned })) return CANNOT_RECEIVE();
      // Sổ đại lý đợt 2 (ADR-0079 điều 1–6): phần thương mại (bản chụp + thành tiền hiện hành) cho dòng hoa hồng / giảm giá bên đặt chịu / giá vốn của lô — đọc SAU
      // `can(` (hàm công bố không tự kiểm quyền — src/orders-cong-bo.test.ts) và SAU `thongTinGiaoDon`: đơn đổi sau lần đọc khoá lạc quan ⇒ lô không áp (stale).
      const phan = await phanThuongMaiCuaDon(env.DB, id);
      // Người được phép CHỈ vì đang phụ trách (ô `assigned`) ⇒ lô kèm câu bảo vệ (đổi người phụ trách giữa lúc đọc và lúc ghi → lô không áp — NT-F4).
      const kq = await daGiao(env.DB, {
        orderId: id, info, phan, ai: nguoiGoi(staff), canCauBaoVe: !can(staff, "order.handover"), rawLanThu: lanThu, laDoiTac: holdsPartner(staff), anGiaVon: anGiaVon(staff),
        traSau: await traSauCuaDon(env.DB, id), // chủ dự án 12/11 «Chặn tới khi nộp»
        // ADR-0279 Đ1: Công nợ còn lại đọc trong `daGiao`, sát trước lô; số X trình duyệt đã hiện gửi lại ở `khachDaTraDoiTac`.
        phieuDaiLy: () => phieuDaiLyCuaDon(env.DB, id),
        canThuKhach: () => soCanThuKhach(id), // ADR-0283 Đ6: R do gốc lắp ráp tiêm
        mayGhiDaThay: body && typeof body === "object" ? (body as Record<string, unknown>).khachDaTraDoiTac : undefined,
      });
      if (!kq.ok) return (await chiCanThuCuaDon(env.DB, staff, info.status, id)) ? boSoTrongLoi(kq.res) : kq.res; // ADR-0295 C2: câu từ chối cũng không mang số đối tác nợ
      baoThayDoi({ orderId: id, thayDoi: "chot_giao" });
      return json({ ok: true });
    }),

    // "HOÀN THÀNH" (ADR-0025 điều 6–7): ô `order.complete` — Kế toán, Toàn quyền (Quản trị KHÔNG). Lô: câu orders → phiếu Hoàn thành (trigger: không còn ai nợ
    // công ty vì đơn) → nhật ký. Cổng "office".
    route("POST", "/api/orders/:id/completed", "office", async ({ chanGhiDonDaXoa, env, params, staff, baoThayDoi }) => {
      if (!can(staff, "order.complete")) return CANNOT_COMPLETE();
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const info = await thongTinGiaoDon(env.DB, id);
      if (!info) return NOT_FOUND();
      { const xoa = await chanGhiDonDaXoa(id); if (xoa) return xoa; } // cổng ghi đơn đã xoá (ADR-0238 Đ1, ADR-0164 Đ4): sau cổng quyền, trước trạng thái / lô ghi
      const tuGhi = tuGhiDonMinhLap(info.ownerId, staff.id); // ADR-0187 Đ3 mức (a): đánh dấu, không chặn
      const kq = await hoanThanh(env.DB, { orderId: id, info, ai: nguoiGoi(staff, { ghiTien: true }) });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: id, thayDoi: "hoan_thanh" });
      return json({ ok: true, ...dauTuGhiThan(tuGhi) });
    }),

    // DẤU "ĐÃ NHẬP PHẦN MỀM KẾ TOÁN" (ADR-0060 điều 4) — đọc: `order.view` phạm vi đơn (chỉ-FIELD không phụ trách → 404, như /payments), rồi ô xem riêng
    // `accounting.entry.view` cùng phạm vi (Đối tác một mình → 403 — Q-2 "Không"; lai SALES + PARTNER qua nhờ ô SALES). Dòng trước đó chỉ cho ô ghi (A-7).
    route("GET", "/api/orders/:id/nhap-ke-toan", "orders", async ({ env, params, staff, isAssigned, tuCachCuaToi }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const [don, assigned] = await Promise.all([donChoNhapKeToan(env.DB, id), isAssigned(id)]);
      if (!don) return NOT_FOUND();
      const scope = { ownerId: don.ownerId, assigned };
      const xem = ketQuaXemDon({ coQuyenXem: can(staff, "order.view", scope), status: don.status, laNguoiLap: don.ownerId === staff.id, dangCho: false, xetDuyetDuoc: false, chiXemDonDuocGiao: seesOnlyAssignedOrders(staff) });
      if (xem !== "ok") return xem === "404" || (await donThanhVienCungToChuc(env.DB, staff, id, tuCachCuaToi)) ? NOT_FOUND() : FORBIDDEN_VIEW(); // Q3 (chủ 17/11): thành viên cùng tổ chức ⇒ 404 // ADR-0135 Đ1
      if (!can(staff, "accounting.entry.view", scope)) return FORBIDDEN_VIEW();
      const daXoa = await chanDonDaXoa(env.DB, staff, id);
      if (daXoa) return daXoa;
      return json((await docNhapKeToan(env.DB, id, { coTheGhi: can(staff, "accounting.entry.mark"), status: don.status })) satisfies NhapKeToanResponse);
    }),

    // Ghi dấu (ADR-0060 điều 3): ô `accounting.entry.mark` KHÔNG ngữ cảnh (Kế toán, Toàn quyền — Quản trị KHÔNG). Đánh dấu chỉ khi đơn đã xác nhận (A-3);
    // bỏ dấu mọi trạng thái, bắt buộc lý do (A-4). Chạy được sau "Đã giao" / "Hoàn thành" (route billing — không thuộc NT-F7). Khoá lạc quan `truocDo`.
    // Bảng tin: loại "tien" — chỉ làm mới màn hình; không gõ cửa điện thoại vì lệnh này không ghi dòng đổi (gốc lắp ráp chỉ gõ cửa "tien" khi CHÍNH request
    // ghi dòng đổi — ADR-0062 Đ4; ADR-0045); gửi trùng trạng thái → 200, không ghi, không báo.
    route("POST", "/api/orders/:id/nhap-ke-toan", "office", async ({ env, request, params, staff, baoThayDoi }) => {
      if (!can(staff, "accounting.entry.mark")) return CANNOT_MARK_ENTRY();
      const id = params.id!;
      if (!UUID_RE.test(id)) return NOT_FOUND();
      const don = await donChoNhapKeToan(env.DB, id);
      if (!don) return NOT_FOUND();
      const doc = docLenhNhapKeToan(await readJson(request));
      if (!doc.ok) return error(400, "invalid_input", doc.message);
      const tuGhi = tuGhiDonMinhLap(don.ownerId, staff.id); // ADR-0187 Đ3 mức (a): dấu nằm ở dòng nhật ký (insertStatement tự điền), không có phiếu sổ
      const kq = await ghiNhapKeToan(env.DB, { orderId: id, status: don.status, lenh: doc.lenh, staffId: staff.id });
      if (!kq.ok) return kq.res;
      if (kq.doi) baoThayDoi({ orderId: id, thayDoi: "tien" });
      return json({ ok: true, doi: kq.doi, ...dauTuGhiThan(tuGhi && kq.doi) });
    }),

    // Tiền nhiều đơn cùng lúc (danh sách, Trang chủ, "Việc của tôi") — POST chỉ-đọc (thân = danh sách id, tối đa 100; GĐ kế hoạch §3.4). Mỗi đơn hỏi
    // `order.view` + `money.view` với phạm vi CỦA ĐƠN ĐÓ; đơn không được xem tiền bị bỏ khỏi kết quả (không 403 cả lô).
    route("POST", "/api/ledger/balances", "orders", async ({ env, request, staff, myHandledOrderIds, toChucToiQuanLy, tuCachCuaToi }) => {
      if (!can(staff, "money.view", { ownerId: staff.id }) && !can(staff, "money.view", { assigned: true })) return FORBIDDEN_VIEW();
      const body = await readJson(request);
      const raw = body && typeof body === "object" ? (body as Record<string, unknown>).orderIds : undefined;
      if (!Array.isArray(raw) || raw.length > 100 || raw.some((x) => typeof x !== "string" || !UUID_RE.test(x))) {
        return error(400, "invalid_input", "Danh sách đơn không hợp lệ (tối đa 100 mã).");
      }
      // ADR-0238 Đ1, ADR-0165 Đ2 (Task 5): số tiền theo đơn đi theo đơn — mã của đơn đã xoá bị bỏ khỏi kết quả như mã không có thật (mọi ghế, kể cả Toàn quyền: đây là danh sách).
      const song = await locDonConSong(env.DB, raw as string[]);
      const ids = [...new Set(raw as string[])].filter((id) => song.has(id));
      const [owners, handled, trangThai, toChuc] = await Promise.all([orderOwners(env.DB, ids), myHandledOrderIds(), orderStatuses(env.DB, ids), toChucToiQuanLy()]);
      const phuTrach = new Set(handled);
      // ADR-0213 Đ5 (Task 12): người quản lý có hiệu lực — tiền của đơn đã gửi lên có bên đặt thuộc tổ chức mình quản lý (cùng tập với «Đơn của tôi»). Không quản lý ai ⇒ không truy vấn bên đặt.
      const ben = holdsPartner(staff) && (toChuc.length > 0 || staff.partyId !== null) ? await benDatNhieuDon(env.DB, ids) : new Map<string, string | null>();
      const xemDuoc = ids.filter((id) => {
        const b = ben.get(id);
        const st = trangThai.get(id);
        const quanLyBenDat = owners.get(id) !== staff.id && st !== undefined && donDaGuiLen({ status: st, coYeuCauMo: false }) && b != null && toChuc.includes(b);
        const scope = { ownerId: owners.get(id), assigned: phuTrach.has(id), quanLyBenDat, laBenDat: laBenDatCuaDon(staff, { status: st ?? "", bookerPartyId: b ?? null }) }; // ADR-0271 Đ1
        const status = trangThai.get(id);
        // ADR-0135 Đ1: đơn nháp của người khác bị bỏ khỏi kết quả (cùng luật thuần với các đường đọc khác).
        return owners.has(id) && status !== undefined && ketQuaXemDon({ coQuyenXem: can(staff, "order.view", scope), status, laNguoiLap: owners.get(id) === staff.id, dangCho: false, xetDuyetDuoc: false, chiXemDonDuocGiao: false }) === "ok" && can(staff, "money.view", scope);
      });
      // ADR-0226 (Việc 6) + ADR-0279 Đ3 (chủ duyệt 21/12/2026): đơn ĐẠI LÝ mà người gọi được nhận số nợ thì bỏ hẳn khỏi `balances` (không gửi số bán lẻ) và, khi đã xác nhận,
      // nhận Công nợ còn lại của phiếu công nợ (cùng `congNoNhieuDon`, một lượt). Ai được nhận: `duongSoDonDaiLy` + phạm vi từng đơn. Dấu `banLe` («Việc của tôi» xin số bán lẻ —
      // chủ chọn 3a) đưa nhân viên về đường cũ; Kế toán thuần gửi cũng không được số bán lẻ (ADR-0226 Đ3). Đơn chưa xác nhận / đã huỷ: không số nào (Đ3 mục 4).
      const duong = duongSoDonDaiLy(staff);
      const xinBanLe = body !== null && typeof body === "object" && (body as Record<string, unknown>).banLe === true;
      const theoNo = duong === "ke-toan-thuan" || ((duong === "nhan-vien" || duong === "doi-tac") && !xinBanLe);
      const daiLyXem = theoNo && xemDuoc.length > 0 ? await donDaiLyTrongTap(env.DB, xemDuoc) : new Set<string>();
      let daiLy = daiLyXem;
      if (duong === "nhan-vien") {
        // Đ3 mục 2 (a): cả ô xem tiền (đã lọc ở trên) lẫn ô xem hoa hồng trong phạm vi ĐƠN ĐÓ.
        daiLy = new Set([...daiLyXem].filter((id) => can(staff, "order.terms.view", { ownerId: owners.get(id), assigned: phuTrach.has(id) })));
      } else if (duong === "doi-tac") {
        // Đ3 mục 2 (b): đúng những đơn mở được Phiếu công nợ hôm nay (ADR-0271 Đ2) — cùng luật dạng tập với danh sách đơn (`xemPhieuToChuc`).
        // Tổ chức của người xem chỉ cần khi có đơn đại lý do CHÍNH họ lập (thành viên lập đơn đứng tên tổ chức); bên đặt là chính họ thì `xemDuocPhieuCongNo` tự nhận, không cần tập này.
        const toChucToi = [...daiLyXem].some((id) => owners.get(id) === staff.id)
          ? new Set((await tuCachCuaToi()).filter((t) => t.laToChuc).map((t) => t.partyId)) : new Set<string>();
        daiLy = new Set([...daiLyXem].filter((id) => {
          const b = ben.get(id) ?? null;
          return trangThai.get(id) === "confirmed" && xemDuocPhieuCongNo(staff, b, b !== null && (toChuc.includes(b) || (owners.get(id) === staff.id && toChucToi.has(b))));
        }));
      }
      // ADR-0284 Đ6 mục 2: «Việc của tôi» không nhận số theo giá bán của đơn theo luật sổ mới (số đó chưa trừ phần khách đã trả đối tác) — màn đọc `POST /api/orders/can-thu`.
      // ADR-0295 C2: người chỉ xem đơn được giao không nhận số nào (giá bán lẫn số đối tác nợ) của đơn đó, dù có xin `banLe` hay không.
      const chiGiao = seesOnlyAssignedOrders(staff);
      const boSoMoi = xinBanLe || chiGiao ? await donLuatMoiTrong(env.DB, xemDuoc) : new Map<string, unknown>();
      if (chiGiao) daiLy = new Set([...daiLy].filter((id) => !boSoMoi.has(id)));
      const tien = await tienNhieuDon(env.DB, xemDuoc.filter((id) => !daiLy.has(id) && !boSoMoi.has(id)));
      const balances: LedgerBalancesResponse["balances"] = {};
      for (const [id, t] of tien) balances[id] = { phaiThu: t.phaiThu, daThu: t.daThu, conLai: t.conLai, du: t.du, chuaRo: t.chuaRo, daGiao: t.daGiao, hoanThanh: t.hoanThanh };
      if (!theoNo) return json({ balances } satisfies LedgerBalancesResponse);
      const daXacNhan = [...daiLy].filter((id) => trangThai.get(id) === "confirmed");
      const benDat = daXacNhan.length > 0 ? await benDatNhieuDon(env.DB, daXacNhan) : new Map<string, string | null>();
      const kq = await congNoNhieuDon(env.DB, daXacNhan.map((id) => ({ id, booker_party_id: benDat.get(id) ?? null, status: "confirmed" })));
      const noDoiTac: NonNullable<LedgerBalancesResponse["noDoiTac"]> = {};
      for (const [id, x] of kq) if (x.phieu) noDoiTac[id] = { tinh: "co", no: x.phieu.conLai, thuHoTienMat: x.thuHoTienMat, nhan: nhanNoDoiTac(x.phieu.conLai).nhan, nhanThuHo: NHAN_THU_HO_TIEN_MAT };
      return json({ balances, noDoiTac } satisfies LedgerBalancesResponse);
    }),

    // Ô "Còn thiếu tiền" của Trang chủ (rời getDashboard của orders — ADR-0026 đ9): số đơn đã xác nhận chưa Đã giao còn phải thu + tổng. Khuôn quyền của Trang
    // chủ: ba ô KHÔNG ngữ cảnh (xem được mọi đơn, mọi tiền).
    route("GET", "/api/ledger/unpaid-summary", "orders", async ({ env, staff, myHandledOrderIds, banHang }) => {
      if (!can(staff, "order.view") || !can(staff, "money.view")) return FORBIDDEN_VIEW();
      const tatCa = await donDangThuTien(env.DB);
      // ADR-0165 Đ2 (Task 5): «Còn thiếu tiền» tính từ đơn ⇒ không còn tính đơn đã xoá (sổ vẫn đòi — hệ quả có chủ ý).
      // ADR-0295 C5: Bán hàng thường chỉ thấy tiền còn thiếu của đơn mình LẬP hoặc ĐANG PHỤ TRÁCH (Bán hàng phụ trách — ADR-0142, hoặc người phụ trách — ADR-0030); không lộ số của đơn người khác.
      const cuaToi = thieuTienChiCuaToi(staff);
      const ma = [...tatCa.keys()];
      const [song, nguoiLap, dangGiu, banHangPhuTrach] = await Promise.all([
        locDonConSong(env.DB, ma), cuaToi ? orderOwners(env.DB, ma) : null, cuaToi ? myHandledOrderIds().then((d) => new Set(d)) : null, cuaToi ? banHang.banHangCuaDon(ma) : null,
      ]);
      const laCuaToi = (id: string): boolean => nguoiLap === null || nguoiLap.get(id) === staff.id || dangGiu!.has(id) || banHangPhuTrach!.get(id)?.staffId === staff.id;
      const don = new Map([...tatCa].filter(([id]) => song.has(id) && laCuaToi(id)));
      const ids = [...don.keys()];
      // ADR-0280 Đ1 mục 7 (chủ duyệt 22/12/2026): đơn đi luật công nợ góp vào tổng theo SỐ NỢ của đối tác với Tour Đảo (số âm tính 0), cho CẢ nhóm có ô này, cùng một cách — Kế toán
      // thuần không còn bị bỏ các đơn đó. Số nợ từ CÙNG hàm «Công nợ đại lý»; đơn nào đi luật công nợ do cùng vị từ với bước chốt (`luatCongNo` của `congNoNhieuDon`).
      const benDat = ids.length > 0 ? await benDatNhieuDon(env.DB, ids) : new Map<string, string | null>();
      const congNo = await congNoNhieuDon(env.DB, ids.map((id) => ({ id, booker_party_id: benDat.get(id) ?? null, status: "confirmed" })), { kemLuatCongNo: true });
      const theoNo = new Map([...congNo].flatMap(([id, x]) => (x.luatCongNo ? [[id, x.luatCongNo.congNo] as const] : [])));
      // Đơn còn lại (không phải đơn đại lý, hoặc thuộc hai nhóm của ADR-0280 Đ1 mục 9) giữ đúng cách của bản 3.115: số bán lẻ; riêng Kế toán thuần vẫn không cộng số bán lẻ của
      // đơn đối tác (ADR-0226 Đ3).
      const banLe = ids.filter((id) => !theoNo.has(id));
      const daiLy = keToanThuan(staff) && banLe.length > 0 ? await donDaiLyTrongTap(env.DB, banLe) : new Set<string>();
      const tien = await tienNhieuDon(env.DB, ids.filter((id) => theoNo.has(id) || !daiLy.has(id)));
      let count = 0;
      let total = 0;
      let earliestDate: string | null = null;
      for (const [id, t] of tien) {
        const thieu = theoNo.has(id) ? Math.max(0, theoNo.get(id)!) : t.conLai;
        if (thieu <= 0) continue;
        count++;
        total += thieu;
        if (t.ngayDiSomNhat && (earliestDate === null || t.ngayDiSomNhat < earliestDate)) earliestDate = t.ngayDiSomNhat;
      }
      return json({ count, total, earliestDate, ...(cuaToi ? { cuaToi: true as const } : {}) } satisfies UnpaidSummaryResponse);
    }),

    // "Sổ của tôi" (ADR-0026 đ7): ô `ledger.view` phạm vi của mình — mọi tài khoản nội bộ (Đối tác, tài xế: none). Cổng "staff" (HDV không qua cổng office).
    route("GET", "/api/ledger/mine", "staff", async ({ env, staff }) => {
      if (!can(staff, "ledger.view", { ownerId: staff.id })) return FORBIDDEN_VIEW();
      const so = await soCuaToi(env.DB, staff.partyId);
      return json((holdsPartner(staff) ? boMaDonDaXoa(so) : so) satisfies SoCuaToiResponse); // ADR-0165 Đ3: Đối tác (kể cả tài khoản lai) không nhận mã đơn đã xoá
    }),

    // Sổ công nợ của Kế toán (ADR-0026 đ7): ô `ledger.view` KHÔNG ngữ cảnh (= any — Kế toán, Toàn quyền).
    route("GET", "/api/ledger", "office", async ({ env, staff }) => {
      if (!can(staff, "ledger.view")) return FORBIDDEN_VIEW();
      return json((await soCongNo(env.DB)) satisfies SoCongNoResponse);
    }),
    // Thẻ «Đối tác nợ» của màn Sổ công nợ (đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md, chủ duyệt 24/12/2026): mỗi đối tác còn phải trả Tour Đảo bao nhiêu,
    // theo Phiếu công nợ từng đơn (hàm «Công nợ đại lý»). CHỈ ĐỌC. CÙNG ô với danh sách — `ledger.view` không ngữ cảnh (Kế toán, Quản trị hệ thống); tài khoản giữ quyền Đối tác
    // (kể cả lai Kế toán + Đối tác) không xem — thẻ có số nợ, hạn trả của MỌI đối tác (khuôn R-P18, như chi tiết một bên). Tiền tố tĩnh, không route `/api/ledger/:…` nào nuốt.
    route("GET", "/api/ledger/doi-tac-no", "office", async ({ env, staff }) => {
      if (!can(staff, "ledger.view")) return FORBIDDEN_VIEW();
      if (holdsPartner(staff)) return DOI_TAC_KHONG_XEM_SO();
      return json((await doiTacNo(env.DB)) satisfies DoiTacNoResponse);
    }),
    // Mục «Công nợ với Tour Đảo» ở trang «Của tôi» của đối tác (đặc tả docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md, chủ duyệt 24/12/2026). CHỈ ĐỌC. Chỉ «đối tác thuần»
    // giữ ô `credit.own.view` phạm vi own (`coMucCongNo`, cùng vị từ với giao diện; KHÔNG dùng `laTaiKhoanDoiTac`, nó chỉ loại Kế toán). Hồ sơ LẤY TỪ PHIÊN: route không đọc tham số,
    // thân hay header nào. Tư cách tổ chức tính MỘT lần theo tập, lọc trong bộ nhớ bằng cùng vị từ với route Phiếu (`xemDuocPhieuCongNo`).
    route("GET", "/api/cong-no/cua-toi", "orders", async ({ env, staff, toChucToiQuanLy, tuCachCuaToi }) => {
      if (!coMucCongNo(staff) || !can(staff, "credit.own.view", { ownerId: staff.id })) return FORBIDDEN_VIEW();
      const [quanLy, tuCach] = await Promise.all([toChucToiQuanLy(), tuCachCuaToi()]);
      return json((await congNoCuaToi(env.DB, staff, { quanLy, dangGan: tuCach.filter((t) => t.laToChuc).map((t) => t.partyId) })) satisfies CongNoCuaToiResponse);
    }),

    // ---- TÁCH NHIỆM VỤ (ADR-0187 Đ3 mức (a)) — tiền tố tĩnh /api/ledger/tu-ghi, không nuốt route nào khác. Dòng tiền do chính người lập đơn ghi (dấu ở nhật ký, insertStatement
    // tự điền); Kế toán KHÁC hoặc Toàn quyền bấm «Đã soát». Xem: ô `ledger.view` (= any — Kế toán, Toàn quyền); soát: ô `ledger.write`; Đối tác (kể cả lai) không.
    route("GET", "/api/ledger/tu-ghi", "office", async ({ env, staff }) => {
      if (!can(staff, "ledger.view")) return FORBIDDEN_VIEW();
      if (holdsPartner(staff)) return DOI_TAC_KHONG_SOAT();
      return json((await danhSachTuGhi(env.DB)) satisfies TuGhiListResponse);
    }),
    route("GET", "/api/ledger/tu-ghi/dem", "office", async ({ env, staff }) => {
      if (!can(staff, "ledger.view")) return FORBIDDEN_VIEW();
      if (holdsPartner(staff)) return DOI_TAC_KHONG_SOAT();
      return json({ chuaSoat: await soChuaSoat(env.DB) } satisfies TuGhiDemResponse);
    }),
    // «Đã soát»: người soát ≠ người ghi (403 `tu_soat` — máy chủ + trigger 0150); soát rồi ⇒ 409. MỘT lô: dòng soát + nhật ký. Không đổi tiền ⇒ không `baoThayDoi`.
    // Hàm chung của O_GHI_TIEN không áp ở đây (route này không ghi tiền; luật «khác người» nằm trong `soatTuGhi` bằng cùng luật thuần) — ngoại lệ có tên ở bài quét.
    route("POST", "/api/ledger/tu-ghi/:auditId/da-soat", "office", async ({ env, params, staff }) => {
      if (!can(staff, "ledger.write")) return CANNOT_LEDGER();
      if (holdsPartner(staff)) return DOI_TAC_KHONG_SOAT();
      if (!UUID_RE.test(params.auditId!)) return error(404, "not_found", "Không tìm thấy dòng tiền cần soát này.");
      const kq = await soatTuGhi(env.DB, { auditId: params.auditId!, ai: nguoiGoi(staff) });
      if (!kq.ok) return kq.res;
      return json({ ok: true }, 201, { location: kq.value.orderId ? trangDon(kq.value.orderId) : "/so-cong-no" });
    }),

    // Chi tiết MỘT bên của màn «Sổ công nợ» (bản vẽ 2a; kế hoạch 2026-10-24 P1): CÙNG ô với danh sách — `ledger.view` không ngữ cảnh (Kế toán, Toàn quyền). Chỉ đọc.
    // Mã bên lạ (không phải dạng mã hồ sơ) ⇒ 404 trước khi chạm CSDL; bên không có dòng sổ ⇒ 404.
    route("GET", "/api/ledger/ben/:partyId", "office", async ({ env, params, staff }) => {
      if (!can(staff, "ledger.view")) return FORBIDDEN_VIEW();
      // Khuôn các route sổ khác (R-P18): tài khoản giữ quyền Đối tác (kể cả lai) không đọc sổ chi tiết của bên khác — chi tiết có hoa hồng / giá vốn từng đơn.
      if (holdsPartner(staff)) return DOI_TAC_KHONG_XEM_SO();
      const partyId = params.partyId ?? "";
      if (!/^[A-Za-z0-9-]{1,80}$/.test(partyId)) return error(404, "not_found", "Không tìm thấy bên này trong sổ.");
      const r = await soCongNoBen(env.DB, partyId);
      return r ? json(r satisfies SoCongNoBenResponse) : error(404, "not_found", "Không tìm thấy bên này trong sổ.");
    }),

    // ---- Cọc đơn huỷ — danh sách / đối chiếu / ô đếm cho Kế toán (ADR-0089 đ5 nhắc, đ9c, đ11, đ16): ô `ledger.view` KHÔNG ngữ cảnh (= any — Kế toán,
    // Toàn quyền). Tiền tố tĩnh; không có route `/api/ledger/:…` nào nuốt mất.
    route("GET", "/api/ledger/coc", "office", async ({ env, staff }) => {
      if (!can(staff, "ledger.view")) return FORBIDDEN_VIEW();
      return json((await danhSachCoc(env.DB)) satisfies CocListResponse);
    }),
    route("GET", "/api/ledger/coc/doi-chieu", "office", async ({ env, staff }) => {
      if (!can(staff, "ledger.view")) return FORBIDDEN_VIEW();
      return json((await doiChieuCoc(env.DB)) satisfies CocDoiChieuResponse);
    }),
    route("GET", "/api/ledger/coc/dem", "office", async ({ env, staff }) => {
      if (!can(staff, "ledger.view")) return FORBIDDEN_VIEW();
      return json((await demCoc(env.DB)) satisfies CocDemResponse);
    }),

    // Hàng chờ dọn kho ảnh biên lai (ADR-0196 Đ2; khuôn GET /api/feedback/tep-cho-xoa của ADR-0144): ảnh tải dở dang quá CHUA_TAI_DUOC_SAU_MS và ảnh đã quyết xoá mà
    // kho chưa xoá xong. Chỉ Toàn quyền (ô payment.proof.purge). Chỉ mã + trạng thái — không khoá kho.
    route("GET", "/api/ledger/bien-lai-cho-xoa", "office", async ({ env, staff }) => {
      if (!can(staff, "payment.proof.purge")) return BIEN_LAI_CHI_TOAN_QUYEN();
      // ADR-0182 phần B: kho BIEN_LAI có HAI bảng ảnh (khoản thu, khoản nộp) — hàng chờ gộp cả hai để mọi đối tượng trong kho đều thấy được.
      const moc = new Date(Date.now() - CHUA_TAI_DUOC_SAU_MS).toISOString();
      const [thu, nop] = await Promise.all([anhChoXoa(env.DB, moc), anhNopChoXoa(env.DB, moc)]);
      const daXoa = await donDaXoaTrong(env.DB, [...thu.ds, ...nop.ds].map((t) => t.order_id)); // ADR-0165 Đ3: hàng chờ dọn kho giữ dòng, kèm «Đơn đã xoá»
      return json({
        anh: [...thu.ds, ...nop.ds].map((t) => ({
          id: t.id, orderId: t.order_id, trangThai: t.purged_at === null ? ("TAI_DO_DANG" as const) : ("CHO_XOA" as const), lyDo: t.purge_reason, luc: t.purged_at ?? t.created_at, ...nhanDonDaXoa(daXoa, t.order_id),
        })),
        conNua: thu.conNua || nop.conNua,
      } satisfies BienLaiChoXoaResponse);
    }),
    // Chạy lại (khuôn POST /api/feedback/tep-cho-xoa/chay-lai): (1) ảnh tải dở dang ⇒ MỘT lô quyết xoá TAI_LEN_DO_DANG (câu có điều kiện: còn chưa lưu, còn quá mốc —
    // ảnh vừa lưu xong trong khe không bị đụng) + nhật ký chỉ mã; (2) ĐỌC LẠI hàng chờ, chỉ lấy dòng ĐÃ quyết xoá; (3) xoá kho rồi đánh dấu (kho-bien-lai.ts — lỗi không
    // ném). KHÔNG tải lại ảnh: khoản ấy thành «Chưa có biên lai» (ADR-0196 Đ2, Đ11).
    route("POST", "/api/ledger/bien-lai-cho-xoa/chay-lai", "office", async ({ env, staff }) => {
      if (!can(staff, "payment.proof.purge")) return BIEN_LAI_CHI_TOAN_QUYEN();
      const kho = env.BIEN_LAI;
      if (!kho) return KHO_BIEN_LAI_TAT();
      const moc = new Date(Date.now() - CHUA_TAI_DUOC_SAU_MS).toISOString();
      const at = new Date().toISOString();
      const lyDo = LY_DO_GO_BIEN_LAI.TAI_LEN_DO_DANG;
      const lo = (await anhChoXoa(env.DB, moc)).ds
        .filter((t) => t.purged_at === null)
        .flatMap((t) => [
          quyetXoaAnhStatement(env.DB, { id: t.id, lyDo, at, by: staff.id, doDangTruoc: moc }),
          auditStatement(env.DB, { orderId: t.order_id, staffId: staff.id, action: "payment_proof_purged", at, detail: `ảnh ${t.id.slice(0, 8)} · ${lyDo}` }, "changes() > 0"),
        ]);
      // ADR-0182 phần B: cùng việc cho bảng ảnh khoản nộp (cùng kho, tiền tố khoá riêng).
      const loNop = (await anhNopChoXoa(env.DB, moc)).ds
        .filter((t) => t.purged_at === null)
        .flatMap((t) => [
          quyetXoaAnhNopStatement(env.DB, { id: t.id, lyDo, at, by: staff.id, doDangTruoc: moc }),
          auditStatement(env.DB, { orderId: t.order_id, staffId: staff.id, action: "agent_remittance_proof_purged", at, detail: `ảnh ${t.id.slice(0, 8)} · ${lyDo}` }, "changes() > 0"),
        ]);
      if (lo.length + loNop.length > 0) await env.DB.batch([...lo, ...loNop]);
      const canXoa = (await anhChoXoa(env.DB, moc)).ds.filter((t) => t.purged_at !== null);
      const canXoaNop = (await anhNopChoXoa(env.DB, moc)).ds.filter((t) => t.purged_at !== null);
      const kq1 = await xoaBienLaiKhoiKho(env.DB, kho, canXoa, () => new Date().toISOString());
      const kq2 = await xoaBienLaiKhoiKho(env.DB, kho, canXoaNop, () => new Date().toISOString(), BANG_NOP);
      const kq = { daXoa: kq1.daXoa + kq2.daXoa, loi: kq1.loi + kq2.loi };
      if (lo.length + loNop.length === 0 && canXoa.length + canXoaNop.length === 0) return json({ daXoa: 0, conLai: 0 } satisfies BienLaiChayLaiResponse);
      await env.DB.batch([
        auditStatement(env.DB, { staffId: staff.id, action: "payment_proof_purge_retried", at: new Date().toISOString(), targetType: "system", targetId: "bien-lai", detail: `đã xoá ${kq.daXoa}, còn ${kq.loi}` }),
      ]);
      return json({ daXoa: kq.daXoa, conLai: kq.loi } satisfies BienLaiChayLaiResponse);
    }),

    // Kế toán bấm "Công ty đã nhận" (H3): khoản "Công ty thu" do người khác khai hết tính vào nợ người khai. Ô `ledger.write`.
    route("POST", "/api/ledger/company-receipts/:receiptId/confirm", "office", async ({ env, request, params, staff, baoThayDoi, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "ledger.write")) return CANNOT_LEDGER();
      if (!UUID_RE.test(params.receiptId!)) return error(404, "not_found", "Không tìm thấy khoản thu.");
      const daXoa = await chanGhiHoSoDaXoa(...(await benXacNhanCongTyNhan(env.DB, params.receiptId!))); // ruling 38 (T2-A): người khai còn giữ hộ ở Thùng rác ⇒ 410
      if (daXoa) return daXoa;
      const kq = await xacNhanCongTyNhan(env.DB, { receiptId: params.receiptId!, raw: await readJson(request), ai: nguoiGoi(staff, { ghiTien: true }) });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: kq.value.orderId, thayDoi: "tien" });
      return json({ ok: true, ...dauTuGhiThan(await dauTuGhi(env.DB, [kq.value.orderId], staff.id)) });
    }),

    // Kế toán bấm "Bên kia đã nhận" (ADR-0132 điều 2): khoản khách trả cho bên đặt / tại quầy nhà cung cấp do người khác khai thành nợ giữ hộ của bên kia (một phiếu,
    // một dòng). Ô `ledger.write` (Kế toán, Toàn quyền). Không mã giao dịch (điều 4).
    route("POST", "/api/ledger/counterparty-receipts/:receiptId/confirm", "office", async ({ env, request, params, staff, baoThayDoi, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "ledger.write")) return CANNOT_LEDGER();
      if (!UUID_RE.test(params.receiptId!)) return error(404, "not_found", "Không tìm thấy khoản thu.");
      const daXoa = await chanGhiHoSoDaXoa(...(await benXacNhanBenKia(env.DB, params.receiptId!))); // ruling 38 (T2-A): người thu của khoản khai ở Thùng rác ⇒ 410
      if (daXoa) return daXoa;
      const kq = await xacNhanBenKia(env.DB, {
        receiptId: params.receiptId!, raw: await readJson(request), ai: nguoiGoi(staff, { ghiTien: true }), congNoConLai: async (orderId) => (await phieuDaiLyCuaDon(env.DB, orderId))?.conLai ?? null,
      });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: kq.value.orderId, thayDoi: "tien" });
      return json({ ok: true, ...dauTuGhiThan(await dauTuGhi(env.DB, [kq.value.orderId], staff.id)) });
    }),

    // Nộp về công ty / công ty trả (ADR-0026 đ5), phân bổ theo đơn. Ô `ledger.write`.
    route("POST", "/api/ledger/settlements", "office", async ({ env, request, staff, baoThayDoi, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "ledger.write")) return CANNOT_LEDGER();
      // Người kiểm I-1 (19/10, probe route thật: lai Kế toán + Đối tác ghi chính mình «đã nộp» 300.000 ⇒ 201 trước vá): tài khoản giữ quyền Đối tác không ghi nộp / công ty trả.
      if (!ghiSoNoiBo(staff, "ledger.write")) return DOI_TAC_KHONG_GHI_SO();
      const raw = await readJson(request);
      const daXoa = await chanGhiHoSoDaXoa(...benQuyetToan(raw)); // ruling 38 (T2-A): bên nộp / bên nhận ở Thùng rác ⇒ 410
      if (daXoa) return daXoa;
      const kq = await ghiQuyetToan(env.DB, { raw, ai: nguoiGoi(staff, { ghiTien: true }) });
      if (!kq.ok) return kq.res;
      for (const orderId of kq.value.orderIds) baoThayDoi({ orderId, thayDoi: "tien" });
      return json({ ok: true, ...dauTuGhiThan(await dauTuGhi(env.DB, kq.value.orderIds, staff.id)) }, 201, { location: kq.value.orderIds.length === 1 ? trangDon(kq.value.orderIds[0]!) : "/orders" });
    }),

    // Hoàn khách (ADR-0026 đ5, M2): ô `payment.refund` — Kế toán, Toàn quyền (Quản trị không — H4).
    route("POST", "/api/ledger/refunds", "office", async ({ env, request, staff, baoThayDoi, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "payment.refund")) return CANNOT_REFUND();
      // Người kiểm I-1 (19/10, probe route thật: lai ghi chính mình đã hoàn khách 100.000 từ tiền đang giữ ⇒ 201 trước vá, khoản giữ giảm): tài khoản giữ quyền Đối tác không ghi hoàn.
      if (!ghiSoNoiBo(staff, "payment.refund")) return DOI_TAC_KHONG_GHI_SO();
      const raw = await readJson(request);
      const daXoa = await chanGhiHoSoDaXoa(...benNguoiTra(raw)); // ruling 38 (T2-A): người trả ở Thùng rác ⇒ 410
      if (daXoa) return daXoa;
      const kq = await ghiHoanKhach(env.DB, { raw, ai: nguoiGoi(staff, { ghiTien: true }) });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: kq.value.orderId, thayDoi: "tien" });
      return json({ ok: true, ...dauTuGhiThan(await dauTuGhi(env.DB, [kq.value.orderId], staff.id)) }, 201, { location: trangDon(kq.value.orderId) });
    }),

    // Điều chỉnh / đảo, lý do bắt buộc (ADR-0026 đ8). Ô `ledger.write`.
    // ADR-0115: lệnh `dieu_chinh` KHÔNG đổi số dư ngay — tạo một YÊU CẦU CHỜ DUYỆT (201 `TaoYeuCauDieuChinhResponse`, không `baoThayDoi` vì tiền chưa đổi); người thứ hai có ô
    // `ledger.adjust.approve` duyệt ở route bên dưới. `dao_lan_thu` / `dao_dong` vẫn ghi ngay (đảo một dòng gốc, ADR-0115 điều 3) nhưng có hai cổng (BL-SDL2-DAO-DONG-TM, 19/10):
    // tài khoản giữ quyền Đối tác ⇒ 403 cả hai lệnh (`duocHuyKhoanSo`); `dao_dong` trên dòng hoa hồng / giá vốn / giảm giá bên đặt ⇒ 409 (`ghiDieuChinh`, service.ts).
    route("POST", "/api/ledger/adjustments", "office", async ({ env, request, staff, baoThayDoi, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "ledger.write")) return CANNOT_LEDGER();
      const raw = await readJson(request);
      const laYeuCau = raw && typeof raw === "object" && (raw as Record<string, unknown>).loai === "dieu_chinh";
      // Ruling 38 (T2-A): bên của dòng tiền mới (bên nợ / bên được nợ của yêu cầu; người thu và hai bên của dòng bị đảo) ở Thùng rác ⇒ 410 — sau cổng quyền riêng của từng loại lệnh.
      if (laYeuCau ? holdsPartner(staff) : !duocHuyKhoanSo(staff)) return laYeuCau ? DOI_TAC_KHONG_DIEU_CHINH() : DOI_TAC_KHONG_DAO();
      const daXoa = await chanGhiHoSoDaXoa(...(await benDieuChinh(env.DB, raw)));
      if (daXoa) return daXoa;
      if (laYeuCau) {
        const yc = await taoYeuCau(env.DB, { raw, ai: nguoiGoi(staff) });
        if (!yc.ok) return yc.res;
        return json({ ok: true, choDuyet: true, yeuCauId: yc.value.yeuCauId } satisfies TaoYeuCauDieuChinhResponse, 201, { location: "/dieu-chinh-cong-no" });
      }
      // BL-SDL2-DAO-DONG-TM (b): «Huỷ khoản thu» / «Huỷ dòng sổ» ghi ngay, không người duyệt — tài khoản giữ quyền Đối tác (kể cả lai Kế toán + Đối tác) không gọi được,
      // kẻo tự xoá nợ giảm giá / hoa hồng của chính mình. Cùng cổng với nút ở giao diện (`duocHuyKhoanSo`).
      if (!duocHuyKhoanSo(staff)) return DOI_TAC_KHONG_DAO();
      const kq = await ghiDieuChinh(env.DB, { raw, ai: nguoiGoi(staff, { ghiTien: true }) });
      if (!kq.ok) return kq.res;
      if (kq.value.orderId) baoThayDoi({ orderId: kq.value.orderId, thayDoi: "tien" });
      return json({ ok: true, ...dauTuGhiThan(await dauTuGhi(env.DB, [kq.value.orderId], staff.id)) }, 201, { location: kq.value.orderId ? trangDon(kq.value.orderId) : "/home" });
    }),

    // ---- YÊU CẦU ĐIỀU CHỈNH CÔNG NỢ (ADR-0115 đợt 1) — tiền tố tĩnh `/api/ledger/adjustment-requests`, không nuốt route nào khác.
    // Xem danh sách: `ledger.write` (người tạo) HOẶC `ledger.adjust.approve` (người duyệt). Quản trị (chỉ có ô duyệt, `ledger.view` không any) chỉ thấy yêu cầu CHỜ DUYỆT, không thấy cả sổ.
    route("GET", "/api/ledger/adjustment-requests", "office", async ({ env, staff }) => {
      const coTheTaoO = can(staff, "ledger.write");
      const coTheDuyetO = can(staff, "ledger.adjust.approve");
      if (!coTheTaoO && !coTheDuyetO) return CANNOT_VIEW_REQUESTS();
      if (holdsPartner(staff)) return DOI_TAC_KHONG_DIEU_CHINH();
      return json((await danhSachYeuCau(env.DB, { staffId: staff.id, xemDayDu: can(staff, "ledger.view"), coTheDuyetO, coTheTaoO })) satisfies YeuCauDieuChinhListResponse);
    }),
    // Duyệt: ô `ledger.adjust.approve`; người duyệt ≠ người tạo (so theo tài khoản — máy chủ + trigger 0094). MỘT lô: dòng quyết định → nhật ký → phiếu ADJUSTMENT → dòng nợ.
    route("POST", "/api/ledger/adjustment-requests/:requestId/approve", "office", async ({ env, params, staff, baoThayDoi, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "ledger.adjust.approve")) return CANNOT_APPROVE_ADJUSTMENT();
      if (holdsPartner(staff)) return DOI_TAC_KHONG_DIEU_CHINH();
      const daXoa = await chanGhiHoSoDaXoa(...(await benDuyetYeuCau(env.DB, params.requestId!))); // ruling 38 (T2-A): bên của yêu cầu ở Thùng rác ⇒ 410
      if (daXoa) return daXoa;
      const kq = await duyetYeuCau(env.DB, { yeuCauId: params.requestId!, ai: nguoiGoi(staff) });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: kq.value.orderId, thayDoi: "tien" });
      return json({ ok: true }, 201, { location: trangDon(kq.value.orderId) });
    }),
    // Từ chối: ô `ledger.adjust.approve`; thân { lyDo } BẮT BUỘC. Số dư không đổi, không tin bảng tin (không `baoThayDoi`).
    route("POST", "/api/ledger/adjustment-requests/:requestId/reject", "office", async ({ env, request, params, staff }) => {
      if (!can(staff, "ledger.adjust.approve")) return CANNOT_APPROVE_ADJUSTMENT();
      if (holdsPartner(staff)) return DOI_TAC_KHONG_DIEU_CHINH();
      const kq = await tuChoiYeuCau(env.DB, { yeuCauId: params.requestId!, raw: await readJson(request), ai: nguoiGoi(staff) });
      if (!kq.ok) return kq.res;
      return json({ ok: true }, 201, { location: "/dieu-chinh-cong-no" });
    }),
    // Rút: chỉ NGƯỜI TẠO (ô `ledger.write` + đúng tài khoản tạo — kiểm ở service), khi chưa ai quyết.
    route("POST", "/api/ledger/adjustment-requests/:requestId/withdraw", "office", async ({ env, params, staff }) => {
      if (!can(staff, "ledger.write")) return CANNOT_LEDGER();
      if (holdsPartner(staff)) return DOI_TAC_KHONG_DIEU_CHINH();
      const kq = await ruYeuCau(env.DB, { yeuCauId: params.requestId!, ai: nguoiGoi(staff) });
      if (!kq.ok) return kq.res;
      return json({ ok: true }, 201, { location: "/dieu-chinh-cong-no" });
    }),

    // "Sửa khoản thu đã ghi" (ADR-0088 đ2): N khoản thu cũ → M khoản thu mới, MỘT lô; ô `ledger.write` (Kế toán, Toàn quyền — không thêm mã quyền). Đường sửa sai DUY NHẤT
    // của khoản thu sau Đã giao (đảo đơn lẻ bị chặn — đ3).
    route("POST", "/api/ledger/receipt-replacements", "office", async ({ env, request, staff, baoThayDoi, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "ledger.write")) return CANNOT_LEDGER();
      // Người kiểm I-1 (19/10): tài khoản giữ quyền Đối tác (kể cả lai) không sửa khoản thu — kẻo đổi người thu khoản mình đang giữ sang Công ty, không ai duyệt.
      if (!ghiSoNoiBo(staff, "ledger.write")) return DOI_TAC_KHONG_GHI_SO();
      const raw = await readJson(request);
      const orderId = raw && typeof raw === "object" ? (raw as Record<string, unknown>).orderId : undefined;
      if (typeof orderId !== "string" || !UUID_RE.test(orderId)) return error(400, "invalid_input", "Mã đơn không hợp lệ.");
      const daXoa = await chanGhiHoSoDaXoa(...(await benThayLanThu(env.DB, raw))); // ruling 39 (T2-A): người thu tiền của khoản cũ bị đảo / khoản mới ở Thùng rác ⇒ 410
      if (daXoa) return daXoa;
      // Sổ đại lý đợt 2 Task 5 (Ruling R-22): bản chụp quyết bên đặt / nhà cung cấp của lần thu mới — đọc SAU `can(` (src/orders-cong-bo.test.ts).
      const phan = await phanThuongMaiCuaDon(env.DB, orderId);
      const tuGhi = await dauTuGhi(env.DB, [orderId], staff.id); // ADR-0187 Đ3 mức (a)
      const kq = await ghiThayLanThu(env.DB, { orderId, phan, raw, ai: nguoiGoi(staff, { ghiTien: true }) });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: kq.value.orderId, thayDoi: "tien" });
      return json({ ok: true, ...dauTuGhiThan(tuGhi) }, 201, { location: trangDon(kq.value.orderId) });
    }),

    // ---- PHÂN ĐỊNH TRÁCH NHIỆM (ADR-0116; ba nhóm: Kế toán, Quản trị, Toàn quyền). Tài khoản giữ quyền Đối tác (kể cả lai) không vào đường văn phòng. Hàm I/O ở phan-dinh.ts.
    route("GET", "/api/ledger/phan-dinh", "office", async ({ env, staff }) => {
      const coO = can(staff, "attribution.request") || can(staff, "attribution.decide") || can(staff, "ledger.write");
      if (!coO || holdsPartner(staff)) return FORBIDDEN_PHAN_DINH();
      const ghi = ghiSoNoiBo(staff, "ledger.write");
      return json(await danhSachPhanDinh(env.DB, { ai: nguoiGoi(staff), quyen: { deNghi: can(staff, "attribution.request"), quyet: can(staff, "attribution.decide"), ghi, hoan: ghi && can(staff, "payment.refund"), xemHet: can(staff, "ledger.view") } }));
    }),
    route("POST", "/api/ledger/phan-dinh", "office", async ({ env, request, staff }) => {
      if (!can(staff, "attribution.request") || holdsPartner(staff)) return FORBIDDEN_PHAN_DINH();
      const kq = await taoDeNghi(env.DB, { raw: await readJson(request), ai: nguoiGoi(staff) });
      if (!kq.ok) return kq.res;
      return json({ id: kq.value.id }, 201, { location: trangDon(kq.value.orderId) });
    }),
    route("POST", "/api/ledger/phan-dinh/:id/quyet", "office", async ({ env, request, params, staff }) => {
      if (!can(staff, "attribution.decide") || holdsPartner(staff)) return FORBIDDEN_PHAN_DINH();
      const kq = await phanDinh(env.DB, { requestId: params.id!, raw: await readJson(request), ai: nguoiGoi(staff) });
      if (!kq.ok) return kq.res;
      return json({ id: kq.value.id }, 201, { location: trangDon(kq.value.orderId) });
    }),
    route("POST", "/api/ledger/phan-dinh/:id/doi-ben-chiu", "office", async ({ env, request, params, staff }) => {
      if (!can(staff, "attribution.decide") || holdsPartner(staff)) return FORBIDDEN_PHAN_DINH();
      const kq = await doiBenChiu(env.DB, { rootId: params.id!, raw: await readJson(request), ai: nguoiGoi(staff) });
      if (!kq.ok) return kq.res;
      return json({ id: kq.value.id }, 201, { location: trangDon(kq.value.orderId) });
    }),
    // Ghi sổ: `:id` = dòng phân định. Hàm đọc phần thương mại của `orders` KHÔNG tự kiểm quyền nên chỉ gọi SAU `can(` (src/orders-cong-bo.test.ts) — đơn lấy theo id phiếu trong hàm.
    route("POST", "/api/ledger/phan-dinh/:id/ghi", "office", async ({ env, request, params, staff, baoThayDoi, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "ledger.write")) return CANNOT_LEDGER();
      if (!ghiSoNoiBo(staff, "ledger.write")) return DOI_TAC_KHONG_GHI_SO();
      const raw = await readJson(request);
      const daXoa = await chanGhiHoSoDaXoa(...(await benGhiPhanDinh(env.DB, params.id!, raw))); // ruling 39 (T2-A): bên chịu, người trả, người thu ở Thùng rác ⇒ 410
      if (daXoa) return daXoa;
      const orderId = await donCuaPhieu(env.DB, params.id!);
      const phan = orderId ? await phanThuongMaiCuaDon(env.DB, orderId) : null;
      const tuGhi = await dauTuGhi(env.DB, [orderId], staff.id); // ADR-0187 Đ3 mức (a)
      const kq = await ghiTheoPhanDinh(env.DB, { rulingId: params.id!, phan, raw, ai: nguoiGoi(staff, { ghiTien: true }), quyenHoan: can(staff, "payment.refund") });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: kq.value.orderId, thayDoi: "tien" });
      return json({ ok: true, ...dauTuGhiThan(tuGhi) }, 201, { location: trangDon(kq.value.orderId) });
    }),
    route("POST", "/api/ledger/phan-dinh/:id/huy", "office", async ({ env, request, params, staff, baoThayDoi, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "ledger.write")) return CANNOT_LEDGER();
      if (!ghiSoNoiBo(staff, "ledger.write")) return DOI_TAC_KHONG_GHI_SO();
      const raw = await readJson(request);
      const daXoa = await chanGhiHoSoDaXoa(...(await benHuyPhanDinh(env.DB, params.id!, raw))); // ruling 39 (T2-A): bên chịu, người thu ở Thùng rác ⇒ 410
      if (daXoa) return daXoa;
      const orderId = await donCuaPhieu(env.DB, params.id!);
      const phan = orderId ? await phanThuongMaiCuaDon(env.DB, orderId) : null;
      const tuGhi = await dauTuGhi(env.DB, [orderId], staff.id); // ADR-0187 Đ3 mức (a)
      const kq = await daoKhoan(env.DB, { rootId: params.id!, phan, raw, ai: nguoiGoi(staff, { ghiTien: true }) });
      if (!kq.ok) return kq.res;
      baoThayDoi({ orderId: kq.value.orderId, thayDoi: "tien" });
      return json({ ok: true, ...dauTuGhiThan(tuGhi) }, 201, { location: trangDon(kq.value.orderId) });
    }),
    // Bên chịu: CÙNG ô với "Sổ của tôi" (`ledger.view` phạm vi own — đặc tả trang ghép (2), (3)); chỉ khoản của CHÍNH hồ sơ người gọi, không có tham số người. Đối tác, tài xế ô này là none: họ nhận tin, xem qua văn phòng (Tự quyết, mở rộng cần ô mới do chủ duyệt).
    route("GET", "/api/ledger/phan-dinh-cua-toi", "staff", async ({ env, staff }) => {
      if (!can(staff, "ledger.view", { ownerId: staff.id })) return FORBIDDEN_VIEW();
      const khoan = await khoanCuaToi(env.DB, staff.partyId);
      // ADR-0165 Đ3 (vòng sửa 1 Task 5): người giữ quyền Đối tác (kể cả tài khoản lai — Đối tác thuần ô này là none) không nhận mã đơn của khoản thuộc đơn đã xoá (`nhanDon`); khoản, số giữ nguyên.
      return json({ khoan: holdsPartner(staff) ? khoan.map((k) => (k.nhanDon ? { ...k, maDon: "" } : k)) : khoan });
    }),
    route("POST", "/api/ledger/phan-dinh-cua-toi/:id/phan-hoi", "staff", async ({ env, request, params, staff }) => {
      if (!can(staff, "ledger.view", { ownerId: staff.id })) return FORBIDDEN_VIEW();
      const kq = await phanHoi(env.DB, { rootId: params.id!, raw: await readJson(request), ai: nguoiGoi(staff) });
      if (!kq.ok) return kq.res;
      return json({ ok: true }, 201, { location: "/phan-dinh" });
    }),

    // ---- KHOÁ SỔ THÁNG (ADR-0080 phần D1; module ky-so giữ bảng, route ở đây vì cần sổ của billing). Tiền tố tĩnh `/api/ledger/ky`, không nuốt route nào khác.
    // Xem kỳ: ô `ledger.view` KHÔNG ngữ cảnh (= any — Kế toán, Toàn quyền): tháng đã khoá, tháng khoá được kế tiếp, bảng kiểm của tháng đó (chỉ mã đơn, số tiền, ngày).
    // ---- Trả sau theo hạn mức (ADR-0168; sửa bởi ADR-0172, ADR-0173). Đặt / đổi / ngừng: `credit.limit.write` (Quản trị tới mức tối đa, Toàn quyền); xem: `credit.limit.view`
    // (Kế toán, Quản trị, Toàn quyền); tài khoản giữ quyền Đối tác không vào các đường văn phòng (khuôn «có quyền Đối tác là áp») mà đọc Trả sau của mình ở `/api/tra-sau/cua-toi`.
    // Số nợ tính ở máy chủ (`tra-sau.ts`) tại MỘT mốc `bayGio` mỗi lời gọi.
    route("GET", "/api/tra-sau/han-muc", "office", async ({ env, staff }) => {
      if (!can(staff, "credit.limit.view") || holdsPartner(staff)) return FORBIDDEN_CREDIT_VIEW();
      const bayGio = new Date().toISOString();
      const homNay = vnToday(new Date(bayGio));
      const ids = await benCoLienQuanTraSau(env.DB, homNay);
      const [han, no, ten, mucToiDa] = await Promise.all([hanMucMoiBen(env.DB, homNay), noCacBenDat(env.DB, ids, bayGio), partyLabels(env.DB, ids), mucToiDaQuanTri(env.DB)]);
      const danhSach = ids.map((partyId) => {
        const h = han.get(partyId) ?? null;
        const n = no.get(partyId)!;
        return {
          partyId, ten: ten.get(partyId)?.label ?? "Hồ sơ chưa có tên", coHanMuc: h !== null, hanMuc: h?.hanMuc ?? null, gioTra: h?.gioTra ?? null, gioAnHan: h?.gioAnHan ?? null,
          tuNgay: h?.tuNgay ?? null, dangNo: n.tongHanMuc, dangNoDichVu: n.tongDichVu, conDuocDung: h ? Math.max(0, h.hanMuc - n.tongHanMuc) : null, soDonNo: n.don.length,
          soDonAnHan: n.don.filter((d) => d.trangThai === "an_han").length, soDonQuaHan: n.don.filter((d) => d.trangThai === "qua_han").length,
        };
      }).sort((a, b) => a.ten.localeCompare(b.ten, "vi"));
      const res: HanMucTraSauListResponse = { danhSach, coQuyenSua: can(staff, "credit.limit.write"), mucToiDa, coQuyenDatMucToiDa: can(staff, "credit.ceiling.write") };
      return json(res);
    }),
    route("GET", "/api/tra-sau/han-muc/:partyId/don", "office", async ({ env, params, staff }) => {
      if (!can(staff, "credit.limit.view") || holdsPartner(staff)) return FORBIDDEN_CREDIT_VIEW();
      const partyId = params.partyId!;
      const ten = PARTY_ID_RE.test(partyId) ? (await partyLabels(env.DB, [partyId])).get(partyId) : undefined;
      if (!ten) return error(404, "not_found", "Không tìm thấy hồ sơ.");
      const daXoa = await moThangHoSoDaXoa(env.DB, staff, partyId);
      if (daXoa) return daXoa;
      const no = await noCuaBenDat(env.DB, partyId);
      const res: DonNoTraSauResponse = { partyId, ten: ten.label, don: (await boDongDonDaXoa(env.DB, no.don)).sort((a, b) => b.no - a.no || a.maDon.localeCompare(b.maDon)) };
      return json(res);
    }),
    // Trả sau của MỘT hồ sơ — ô «Trả sau» ở màn Cấp độ đại lý (ADR-0172 Đ1 mục 2): hạn mức đang bật (để mở bảng), số đang nợ. Số gợi ý theo cấp đọc ở `/api/tra-sau/goi-y`.
    route("GET", "/api/tra-sau/han-muc/:partyId", "office", async ({ env, params, staff }) => {
      if (!can(staff, "credit.limit.view") || holdsPartner(staff)) return FORBIDDEN_CREDIT_VIEW();
      const partyId = params.partyId!;
      if (!PARTY_ID_RE.test(partyId) || !(await partyLabels(env.DB, [partyId])).has(partyId)) return error(404, "not_found", "Không tìm thấy hồ sơ.");
      const daXoa = await moThangHoSoDaXoa(env.DB, staff, partyId);
      if (daXoa) return daXoa;
      const [h, no] = await Promise.all([hanMucHieuLuc(env.DB, partyId), noCuaBenDat(env.DB, partyId)]);
      const res: TraSauHoSoResponse = {
        partyId, hanMuc: h?.hanMuc ?? null, gioTra: h?.gioTra ?? null, gioAnHan: h?.gioAnHan ?? null, dangNo: no.tongHanMuc, dangNoDichVu: no.tongDichVu, conDuocDung: h ? Math.max(0, h.hanMuc - no.tongHanMuc) : null,
        coQuyenSua: can(staff, "credit.limit.write") && !(await tuDatTraSau(env.DB, staff, partyId)),
      };
      return json(res);
    }),
    // Bật / đổi Trả sau (ADR-0172 Đ1, Đ3; ADR-0173 Đ1 mục 1). Thân { partyId, hanMuc, gioTra, gioAnHan, lyDo? }. Không tự đặt cho hồ sơ của chính mình (ADR-0172 «Chỗ dễ nhầm»).
    // Người không giữ ô mức tối đa (Quản trị) chỉ đặt tới mức tối đa hiện hành; chưa có mức tối đa ⇒ 403. Nhật ký ghi người đặt (dòng nhật ký) và số tiền, giờ.
    // ADR-0238 Phần 2 (Task 6): hồ sơ ở Thùng rác ⇒ 410 ngay sau ô quyền và mã hồ sơ, trước kiểm số / trạng thái / lô (Quản trị, Toàn quyền đều xem được Danh bạ). Hạn mức mở chặn
    // lệnh Xoá (P2-2) nên ở «Ngừng» cổng là lưới cho dữ liệu cũ — CSDL không chặn đóng hạn mức.
    route("POST", "/api/tra-sau/han-muc", "office", async ({ env, request, staff, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "credit.limit.write") || holdsPartner(staff)) return error(403, "forbidden", "Chỉ Quản trị, Quản trị hệ thống mới bật được Trả sau cho đại lý.");
      const b = ((await readJson(request)) ?? {}) as Record<string, unknown>;
      if (typeof b.partyId !== "string" || !PARTY_ID_RE.test(b.partyId)) return error(400, "invalid_input", "Chọn hồ sơ đối tác.");
      const daXoa = await chanGhiHoSoDaXoa(b.partyId);
      if (daXoa) return daXoa;
      if (typeof b.hanMuc !== "number" || !Number.isInteger(b.hanMuc) || b.hanMuc <= 0 || b.hanMuc > MAX_SO_TIEN) return error(400, "invalid_input", "Hạn mức phải là số tiền nguyên dương (đồng).");
      if (!kiemSoGio(b.gioTra, 1)) return error(400, "invalid_input", `Thời hạn trả là số giờ nguyên từ 1 đến ${GIO_TOI_DA}.`);
      if (!kiemSoGio(b.gioAnHan, 0)) return error(400, "invalid_input", `Ân hạn là số giờ nguyên từ 0 đến ${GIO_TOI_DA}.`);
      const lyDo = docLyDo(b.lyDo, false);
      if (!lyDo.ok) return lyDo.res;
      if (await tuDatTraSau(env.DB, staff, b.partyId)) return TU_DAT_TRA_SAU();
      const chanMuc = await chanVuotMucToiDa(env.DB, staff, b.hanMuc);
      if (chanMuc) return chanMuc;
      if (!(await partyLabels(env.DB, [b.partyId])).has(b.partyId)) return error(404, "not_found", "Không tìm thấy hồ sơ.");
      const homNay = vnToday(new Date());
      const at = new Date().toISOString();
      const gioTra = b.gioTra as number;
      const gioAnHan = b.gioAnHan as number;
      try {
        await env.DB.batch([
          dongHanMucStatement(env.DB, b.partyId, homQua(homNay), at, staff.id),
          themHanMucStatement(env.DB, { id: crypto.randomUUID(), partyId: b.partyId, hanMuc: b.hanMuc, gioTra, gioAnHan, tuNgay: homNay, lyDo: lyDo.value, at, by: staff.id }),
          ...cauTangPhienBan(env.DB, b.partyId, at),
          auditStatement(env.DB, { staffId: staff.id, action: "credit_limit_set", at, targetType: "ledger", targetId: b.partyId, detail: `hạn mức ${dongTien(b.hanMuc)} · thời hạn trả ${gioTra} giờ · ân hạn ${gioAnHan} giờ` }),
        ]);
      } catch (e) {
        if (loiTrigger(e, "bil_credit_not_beneficiary")) return error(409, "not_beneficiary", "Hồ sơ này chưa mang Vai người dùng của đối tác nên chưa bật được Trả sau.");
        throw e;
      }
      return json({ ok: true }, 201, { location: "/cap-dai-ly" });
    }),
    route("POST", "/api/tra-sau/han-muc/:partyId/ngung", "office", async ({ env, params, staff, chanGhiHoSoDaXoa }) => {
      if (!can(staff, "credit.limit.write") || holdsPartner(staff)) return error(403, "forbidden", "Chỉ Quản trị, Quản trị hệ thống mới ngừng được Trả sau của đại lý.");
      const partyId = params.partyId!;
      if (await tuDatTraSau(env.DB, staff, partyId)) return TU_DAT_TRA_SAU();
      const daXoa = PARTY_ID_RE.test(partyId) ? await chanGhiHoSoDaXoa(partyId) : null;
      if (daXoa) return daXoa;
      if (!PARTY_ID_RE.test(partyId) || !(await hanMucDangMo(env.DB, partyId))) return error(404, "not_found", "Hồ sơ này chưa có hạn mức trả sau đang hiệu lực.");
      const at = new Date().toISOString();
      await env.DB.batch([
        dongHanMucStatement(env.DB, partyId, homQua(vnToday(new Date())), at, staff.id),
        auditStatement(env.DB, { staffId: staff.id, action: "credit_limit_stopped", at, targetType: "ledger", targetId: partyId, detail: "ngừng hạn mức" }, "changes() > 0"),
        ...cauTangPhienBan(env.DB, partyId, at),
      ]);
      return json({ ok: true });
    }),
    // Mức tối đa Quản trị được cấp (ADR-0173 Đ1 mục 1): xem — người xem hạn mức; đặt — chỉ Toàn quyền (`credit.ceiling.write`). Bảng chỉ thêm, dòng mới nhất hiệu lực.
    route("POST", "/api/tra-sau/muc-toi-da", "office", async ({ env, request, staff }) => {
      if (!can(staff, "credit.ceiling.write") || holdsPartner(staff)) return error(403, "forbidden", "Chỉ Quản trị hệ thống mới đặt được mức tối đa Quản trị được cấp.");
      const b = ((await readJson(request)) ?? {}) as Record<string, unknown>;
      if (typeof b.so !== "number" || !Number.isInteger(b.so) || b.so <= 0 || b.so > MAX_SO_TIEN) return error(400, "invalid_input", "Mức tối đa phải là số tiền nguyên dương (đồng).");
      const at = new Date().toISOString();
      await env.DB.batch([
        themMucToiDaStatement(env.DB, { id: crypto.randomUUID(), so: b.so, at, by: staff.id }),
        auditStatement(env.DB, { staffId: staff.id, action: "credit_ceiling_set", at, targetType: "ledger", targetId: "muc-toi-da", detail: `mức tối đa ${dongTien(b.so)}` }),
      ]);
      return json({ ok: true, mucToiDa: b.so }, 201, { location: "/cap-dai-ly" });
    }),
    // Số gợi ý theo cấp (ADR-0172 Đ2): CHỈ để điền sẵn bảng bật Trả sau — không cổng nào đọc (bài src/tra-sau-goi-y-khong-cong.test.ts).
    route("GET", "/api/tra-sau/goi-y", "office", async ({ env, staff, maCauHinhDaXoa }) => {
      if (!can(staff, "credit.limit.view") || holdsPartner(staff)) return FORBIDDEN_CREDIT_VIEW();
      // ADR-0238 Phần 3 (ruling 19, Task 4): số gợi ý của cấp ở Thùng rác nằm yên (khôi phục thì về y nguyên) nhưng rời màn gợi ý / bảng bật Trả sau. billing không có cạnh tới pricing:
      // tập cấp đã xoá do gốc lắp ráp tiêm; không đọc được ⇒ 503 (không trả danh sách chưa lọc).
      const capXoa = await maCauHinhDaXoa("cap");
      if (!capXoa) return error(503, "unavailable", CAU_CHUA_KIEM_CAU_HINH.cap);
      const res: GoiYTraSauResponse = {
        goiY: (await goiYTheoCap(env.DB)).filter((r) => !capXoa.has(r.tier_code)).map((r) => ({ cap: r.tier_code, hanMuc: r.limit_amount, gioTra: r.term_hours, gioAnHan: r.grace_hours })),
        coQuyenSua: can(staff, "credit.limit.write"),
      };
      return json(res);
    }),
    route("PUT", "/api/tra-sau/goi-y/:cap", "office", async ({ env, request, params, staff, chanGhiCauHinhDaXoa }) => {
      if (!can(staff, "credit.limit.write") || holdsPartner(staff)) return error(403, "forbidden", "Chỉ Quản trị, Quản trị hệ thống mới đặt được số gợi ý Trả sau theo cấp.");
      const cap = params.cap!;
      if (!/^[A-Za-z0-9_-]{1,40}$/.test(cap)) return error(404, "not_found", "Không tìm thấy Cấp độ đại lý này.");
      // ADR-0238 Phần 3 (ruling 1): cấp ở Thùng rác ⇒ 410 TRƯỚC lô. billing không có cạnh tới pricing: KHÔNG có trigger nào — cổng này là lớp chặn duy nhất (khuôn B8 của Task 2).
      const capXoa = await chanGhiCauHinhDaXoa("cap", cap);
      if (capXoa) return capXoa;
      const b = ((await readJson(request)) ?? {}) as Record<string, unknown>;
      if (typeof b.hanMuc !== "number" || !Number.isInteger(b.hanMuc) || b.hanMuc <= 0 || b.hanMuc > MAX_SO_TIEN) return error(400, "invalid_input", "Hạn mức phải là số tiền nguyên dương (đồng).");
      if (!kiemSoGio(b.gioTra, 1)) return error(400, "invalid_input", `Thời hạn trả là số giờ nguyên từ 1 đến ${GIO_TOI_DA}.`);
      if (!kiemSoGio(b.gioAnHan, 0)) return error(400, "invalid_input", `Ân hạn là số giờ nguyên từ 0 đến ${GIO_TOI_DA}.`);
      const at = new Date().toISOString();
      try {
        await env.DB.batch([
          ghiGoiYStatement(env.DB, { cap, hanMuc: b.hanMuc, gioTra: b.gioTra as number, gioAnHan: b.gioAnHan as number, at, by: staff.id }),
          auditStatement(env.DB, { staffId: staff.id, action: "credit_tier_default_set", at, targetType: "ledger", targetId: cap, detail: `gợi ý ${dongTien(b.hanMuc)} · thời hạn trả ${b.gioTra} giờ · ân hạn ${b.gioAnHan} giờ` }),
        ]);
      } catch (e) {
        if (e instanceof Error && /FOREIGN KEY/.test(e.message)) return error(404, "not_found", "Không tìm thấy Cấp độ đại lý này.");
        throw e;
      }
      return json({ ok: true });
    }),
    // ---- Công tắc «Khách của đối tác trả cho Công ty» (ADR-0178 Đ1 mục 1). Xem: `billing.partner_channel.view` (Kế toán, Quản trị, Toàn quyền); đổi: `billing.partner_channel.write` (chỉ Toàn quyền).
    // Mỗi lần đổi đóng dòng cũ + thêm dòng mới + nhật ký trong MỘT lô; đổi sang đúng giá trị đang có thì không làm gì (200, không thêm dòng). Tài khoản giữ quyền Đối tác không vào (khuôn Trả sau).
    route("GET", "/api/kenh-thu-doi-tac", "office", async ({ env, staff }) => {
      if (!can(staff, "billing.partner_channel.view") || holdsPartner(staff)) return error(403, "forbidden", "Chỉ Kế toán, Quản trị hoặc Quản trị hệ thống mới xem được công tắc «Khách của đối tác trả cho Công ty».");
      const res: KenhThuDoiTacDto = await kenhThuDto(env.DB);
      return json(res);
    }),
    route("POST", "/api/kenh-thu-doi-tac", "office", async ({ env, request, staff }) => {
      if (!can(staff, "billing.partner_channel.write") || holdsPartner(staff)) return error(403, "forbidden", "Chỉ Quản trị hệ thống mới đổi được công tắc «Khách của đối tác trả cho Công ty».");
      const b = ((await readJson(request)) ?? {}) as Record<string, unknown>;
      if (typeof b.congTyThu !== "boolean") return error(400, "invalid_input", "Chọn Bật hoặc Tắt cho «Khách của đối tác trả cho Công ty».");
      const muon: 0 | 1 = b.congTyThu ? 1 : 0;
      if ((await kenhThuDangBat(env.DB)) !== muon) {
        const at = new Date().toISOString();
        await env.DB.batch([
          dongKenhThuStatement(env.DB, at, staff.id),
          themKenhThuStatement(env.DB, { id: crypto.randomUUID(), congTyThu: muon, at, by: staff.id }),
          auditStatement(env.DB, { staffId: staff.id, action: "partner_channel_set", at, targetType: "ledger", targetId: "kenh-thu-doi-tac", detail: muon === 1 ? "Bật" : "Tắt" }, "changes() > 0"),
        ]);
      }
      const res: KenhThuDoiTacDto = await kenhThuDto(env.DB);
      return json(res);
    }),
    // ---- Mốc bắt đầu luật sổ mới (ADR-0283 Đ1): chỉ Quản trị hệ thống (ô `settings.ops`) xem và đặt; bảng chỉ-thêm, dừng = thêm dòng để trống ngày. Màn đặt mốc ở lát L4b.
    route("GET", "/api/moc-so-luong-a", "admin", async ({ env, staff }) => {
      if (!can(staff, "settings.ops")) return error(403, "forbidden", CHU_SO_MOI.chiQuanTriHeThong);
      return json(await mocSoLuongADto(env.DB));
    }),
    route("POST", "/api/moc-so-luong-a", "admin", async ({ env, request, staff }) => {
      if (!can(staff, "settings.ops")) return error(403, "forbidden", CHU_SO_MOI.chiQuanTriHeThong);
      return datMocSoLuongA(env.DB, request, staff.id, new Date());
    }),
    // «Trả sau của tôi» (ADR-0173 Đ3 mục 3): ô `credit.own.view` phạm vi own; hồ sơ LẤY TỪ PHIÊN (`staff.partyId`), không nhận tham số nào từ trình duyệt — đại lý A không đọc được B.
    // ADR-0213 Đ5 (Task 12): người quản lý CÓ HIỆU LỰC thấy thêm Trả sau của từng tổ chức mình quản lý (`toChuc`) — tập do gốc lắp ráp tiêm (`ctx.toChucToiQuanLy`), không nhận từ trình duyệt;
    // ô `credit.own.view` KHÔNG nhận cờ (không thuộc danh sách R13) — vế tổ chức đi theo vai trên đối tượng, không nới bảng quyền.
    route("GET", "/api/tra-sau/cua-toi", "orders", async ({ env, staff, toChucToiQuanLy }) => {
      if (!can(staff, "credit.own.view", { ownerId: staff.id })) return error(403, "forbidden", "Tài khoản này không có mục Trả sau.");
      const soCua = async (party: string) => {
        const [h, no] = await Promise.all([hanMucHieuLuc(env.DB, party), noCuaBenDat(env.DB, party)]);
        return {
          coHanMuc: h !== null, hanMuc: h?.hanMuc ?? null, gioTra: h?.gioTra ?? null, gioAnHan: h?.gioAnHan ?? null, dangNo: no.tongHanMuc, dangNoDichVu: no.tongDichVu, conDuocDung: h ? Math.max(0, h.hanMuc - no.tongHanMuc) : null,
          don: (await boDongDonDaXoa(env.DB, no.don)).sort((a, b) => (a.hanTra === null ? 1 : 0) - (b.hanTra === null ? 1 : 0) || (a.hanTra ?? "").localeCompare(b.hanTra ?? "") || a.maDon.localeCompare(b.maDon)), // ADR-0278 Đ2 mục 7: đơn còn chờ vé (chưa có hạn) xếp sau
        };
      };
      const toChuc = await Promise.all((await toChucToiQuanLy()).map(async (party) => ({ partyId: party, ...(await soCua(party)) })));
      const partyId = staff.partyId;
      if (partyId === null) return json({ coHanMuc: false, hanMuc: null, gioTra: null, gioAnHan: null, dangNo: 0, dangNoDichVu: 0, conDuocDung: null, don: [], toChuc } satisfies TraSauCuaToiResponse);
      const res: TraSauCuaToiResponse = { ...(await soCua(partyId)), toChuc };
      return json(res);
    }),
    // Đường đọc HẸP cho người lập đơn (ADR-0168 Đ1 mục 3): chỉ «còn được dùng» của đúng bên đặt, không danh sách đơn. Tài khoản Đối tác bị ÉP về hồ sơ của phiên (bỏ qua `benDat`).
    // ADR-0213 Đ4.4 (Task 11, nhóm THAY_MAT): Đối tác xem theo BÊN ĐANG THAY MẶT — `benDat` là một tư cách của mình thì dùng nó; vắng thì tư cách mặc định (ngoài danh sách ⇒ 403, vòng sửa 1)
    // (cá nhân) như hôm nay; không có tư cách nào ⇒ hồ sơ của phiên (hôm nay). Chỉ là đường đọc gợi ý — cổng thật là lô lưu / xác nhận theo bên đặt đã ghi.
    // ADR-0230 Đ1 mục 5: form gửi kèm mã các dòng dịch vụ đang soạn (`dv` lặp lại, `nhapTay=1` khi có dòng nhập tay) ⇒ thêm `traSauDichVu` (chỉ số giờ trả, không danh sách dấu) —
    // cùng luật thuần máy chủ dùng ở cổng lưu / xác nhận (`dieuKienTraSauDichVu` qua `dieuKienDichVuCuaBen`). Danh mục tới qua `ctx.danhMucTraSauDichVu` (billing không import catalog).
    route("GET", "/api/tra-sau/con-duoc-dung", "orders", async ({ env, request, staff, benDangThayMat, danhMucTraSauDichVu }) => {
      if (!can(staff, "order.create")) return error(403, "forbidden", "Tài khoản này không lập đơn nên không xem được hạn mức trả sau.");
      const q = new URL(request.url).searchParams.get("benDat");
      const thayMat = holdsPartner(staff) ? await benDangThayMat(q) : null;
      // ADR-0213 Đ3.2 (Task 11 vòng sửa 1): Đối tác GỬI một bên đặt không thuộc tư cách của mình ⇒ 403 (không lặng lẽ đổi sang tư cách mặc định). Vắng ⇒ tư cách mặc định như cũ.
      if (thayMat && !thayMat.ok && q !== null && q !== "") return error(403, "not_acting_for_org", "Bạn không còn thay mặt tổ chức này");
      const macDinh = thayMat && !thayMat.ok ? await benDangThayMat(undefined) : thayMat;
      const benDat = macDinh ? (macDinh.ok && macDinh.chon ? macDinh.chon.partyId : staff.partyId) : q;
      if (benDat !== null && !PARTY_ID_RE.test(benDat)) return error(400, "invalid_input", "Mã bên đặt không hợp lệ.");
      // ADR-0230 Đ2 mục 3: công tắc hiện hành cho form của Đối tác (lựa chọn «Trả lúc check-in»); văn phòng không cần (null). Không đọc được ⇒ null (form không hiện lựa chọn).
      const congTyThu = holdsPartner(staff) ? await kenhThuDangBat(env.DB).then((v) => v === 1, () => null) : null;
      if (benDat === null) return json({ coHanMuc: false, conDuocDung: 0, coDonQuaHan: false, traSauDichVu: null, congTyThu, choHauKiem: false } satisfies ConDuocDungTraSauResponse);
      const params = new URL(request.url).searchParams;
      const maDv = params.getAll("dv").filter((m) => /^[^\s]{1,100}$/.test(m)).slice(0, 50);
      const coDichVu = maDv.length > 0;
      // ADR-0257 Đ5.2: dấu chờ hậu kiểm của CHÍNH bên đặt đang hỏi (cùng câu đọc với cổng `kiemTraSau`) — form ẩn Trả sau và «Trả lúc check-in».
      // Siết quyền xem (phán quyết điều phối D5, theo Đ4.1 «tên hồ sơ chỉ với party.view»): chỉ Đối tác (bên đặt đã bị ép về hồ sơ của phiên / tổ chức đang thay mặt ở trên)
      // HOẶC người giữ `party.view` nhận giá trị thật; người khác (Thực tập) nhận false, không đọc dấu. Cổng thật vẫn ở lưu / xác nhận (`kiemTraSau`), không phụ thuộc đường đọc này.
      const xemDauHauKiem = holdsPartner(staff) || can(staff, "party.view");
      const [h, no, dm, choHauKiem] = await Promise.all([
        hanMucHieuLuc(env.DB, benDat), noCuaBenDat(env.DB, benDat), coDichVu ? danhMucTraSauDichVu().catch(() => null) : Promise.resolve(null),
        xemDauHauKiem ? benChoHauKiem(env.DB, benDat) : Promise.resolve(false),
      ]);
      const dk = coDichVu ? await dieuKienDichVuCuaBen(env.DB, benDat, dichVuXetTuDanhMuc([...maDv, ...(params.get("nhapTay") === "1" ? [null] : [])], dm)) : null;
      const res: ConDuocDungTraSauResponse = {
        coHanMuc: h !== null, conDuocDung: h ? Math.max(0, h.hanMuc - no.tongHanMuc) : 0, coDonQuaHan: no.coDonQuaHan, traSauDichVu: dk ? { gioTra: dk.gioTra } : null, congTyThu, choHauKiem,
      };
      return json(res);
    }),

    route("GET", "/api/ledger/ky", "office", async ({ env, staff }) => {
      if (!can(staff, "ledger.view")) return FORBIDDEN_VIEW();
      return json((await kySoResponse(env.DB, { homNay: vnToday(new Date()), coQuyenKhoa: can(staff, "ledger.period.close") })) satisfies KySoResponse);
    }),
    // Khoá MỘT tháng đã qua, lần lượt từng tháng, không mở lại: ô `ledger.period.close` (Kế toán, Toàn quyền — Quản trị KHÔNG). Thân tuỳ chọn { ghiChu? }. MỘT lô: câu khoá + nhật ký
    // (`changes() > 0`); lớp CSDL (trigger 0090) kiểm lại "liền kề" và "không sửa / xoá" — lỗi dịch sang 409 tiếng Việt. 201 + Location + `KySoResponse` mới.
    route("POST", "/api/ledger/ky/:period/khoa", "office", async ({ env, request, params, staff }) => {
      if (!can(staff, "ledger.period.close")) return CANNOT_CLOSE_PERIOD();
      const period = params.period!;
      const homNay = vnToday(new Date());
      const kiem = async () => kiemKhoaKy({ period, homNay, daKhoa: await thangDaKhoa(env.DB), thangSoSomNhat: await earliestLedgerMonth(env.DB) });
      const k = await kiem();
      if (!k.ok) return error(k.status, k.code, k.message);
      const body = await readJson(request);
      const gc = docGhiChuKy(body?.ghiChu);
      if (!gc.ok) return error(400, "invalid_input", gc.message);
      try {
        await env.DB.batch(khoaKyStatements(env.DB, { period, note: gc.value, at: new Date().toISOString(), by: staff.id }));
      } catch (e) {
        const m = e instanceof Error ? e.message : String(e);
        // Hai người khoá cùng lúc / tháng vừa được khoá giữa lúc đọc và lúc ghi.
        if (/UNIQUE constraint failed: ky_period_close\.period/.test(m) || /\bky_append_only:/.test(m)) return error(409, "stale", "Tháng này vừa được khoá — tải lại.");
        if (/\bperiod_not_adjacent:/.test(m)) {
          const lai = await kiem();
          return lai.ok ? error(409, "stale", "Tháng này vừa được khoá — tải lại.") : error(lai.status, lai.code, lai.message);
        }
        throw e;
      }
      return kemLocation(json((await kySoResponse(env.DB, { homNay, coQuyenKhoa: true })) satisfies KySoResponse, 201), "/khoa-thang");
    }),
    // ---- Dấu «Trả sau theo dịch vụ» (ADR-0178 Đ2 mục 1, Đ3; ADR-0230 Đ1): xem `credit.service_rule.view`, đặt / gỡ `credit.service_rule.write` (chỉ Toàn quyền). Tệp tra-sau-dich-vu-route.ts.
    ...traSauDichVuRoutes,
    // ---- Chính sách «Duyệt trả sau» (ADR-0273 Đ2): xem `credit.approval_policy.view`, đặt `credit.approval_policy.write` (chỉ Toàn quyền). Tệp duyet-tra-sau-route.ts.
    ...duyetTraSauRoutes,
  ],
};

/**
 * API công khai cho module `receipt` (biên nhận — Task 8 lượt 1): đã trả / còn lại của một đơn, cùng hàm `conLai` (một nguồn). KHÔNG tự kiểm quyền.
 * Sổ đại lý đợt 2 Task 8: thêm `theoThuCho` = đã trả ròng theo «thu cho ai» (`daTraTheoThuCho`) để biên nhận chia phần theo người bán — chỉ số tiền khách trả, không người thu.
 */
export async function soTienBienNhan(db: D1Database, orderId: string): Promise<{ daTra: number; conLai: number; giamTru: number; huy: ReceiptDto["huy"]; theoThuCho: ReadonlyMap<string, number> } | null> {
  const [t, huy, receipts] = await Promise.all([tienNhieuDon(db, [orderId]).then((m) => m.get(orderId)), cocChoBienNhan(db, orderId), receiptsOfOrder(db, orderId)]);
  return t ? { daTra: t.daThu, conLai: t.conLai, giamTru: t.giamTru, huy, theoThuCho: daTraTheoThuCho(receipts.map(toReceiptRow)) } : null;
}

/** API công khai cho `receipt` (QR thanh toán — ADR-0108 đ3): còn lại + đơn đã "Đã giao" chưa, cùng hàm `conLai` (một nguồn). KHÔNG tự kiểm quyền. */
export async function soTienChoQr(db: D1Database, orderId: string): Promise<{ conLai: number; daGiao: boolean } | null> {
  const t = (await tienNhieuDon(db, [orderId])).get(orderId);
  return t ? { conLai: t.conLai, daGiao: t.daGiao } : null;
}

/**
 * ADR-0060 điều 5 — hàm đọc tập id do GỐC LẮP RÁP tiêm vào `ctx.nhapKeToanCuaDon` (orders không đọc bảng bil_): trong các đơn `orderIds`, đơn nào có trạng
 * thái hiện tại = đã nhập phần mềm kế toán. KHÔNG tự kiểm quyền — route của orders hỏi `accounting.entry.view` trước khi dùng kết quả. Một truy vấn, MỘT tham số.
 */
export const nhapKeToanCuaDon = (db: D1Database, orderIds: readonly string[]): Promise<Set<string>> => accountingEnteredAmong(db, orderIds);

/**
 * ADR-0136 Đ3 — số ĐÃ THU RÒNG của MỘT đơn do GỐC LẮP RÁP tiêm vào `ctx.daThuCuaDon` (orders không đọc bảng bil_): cùng `tienNhieuDon` mà danh sách đơn và Trang chủ dùng, nên `daThu` đã
 * loại khoản bị đảo (`hieuLuc`) và trừ tiền trả lại khách. KHÔNG tự kiểm quyền — route của orders hỏi `can(` trước. `null` khi không đọc được số của đơn (route từ chối kín).
 */
export const daThuCuaDon = async (db: D1Database, orderId: string): Promise<number | null> => (await tienNhieuDon(db, [orderId])).get(orderId)?.daThu ?? null;

/** ADR-0238 Đ4: «đơn đã có tiền» cho lệnh Xoá đơn — gốc lắp ráp tiêm vào `ctx.donDaCoTien` (orders không đọc bảng bil_). KHÔNG tự kiểm quyền; route của orders hỏi `can(` trước. */
export { cauChanXoaDonCoTien, donDaCoDongTien } from "./repository"; // + câu gác CHƯA CHẠY cùng định nghĩa cho lô Xoá (vòng sửa 1, I-1)
// ADR-0238 Phần 2 (Task 2): MỘT hàm — số dư mọi cặp nợ, hạn mức Trả sau mở, nợ Trả sau theo đơn (kể cả đơn đã xoá) chặn Xoá hồ sơ / tài khoản + câu gác. CHỈ gốc lắp ráp gọi.
export { tienCuaTapDeXoa, type TienCuaTapDeXoa } from "./xoa-ho-so";

export { cauDatCocKhiXacNhan, chanKhaiCocLai, tienDonVe } from "./dat-coc";
export { cauPhiDonTrenSo } from "./phi-don-so"; // ADR-0251 Q2: gốc lắp ráp tiêm vào bốn lô của orders
// Trả sau theo hạn mức (ADR-0168): hàm công bố cho gốc lắp ráp tiêm vào `ctx` của orders / ve-dien-tu (orders không import billing).
export { cauGacPhienBan, cauTangPhienBan, hanMucHieuLuc, kiemTraSau, maDonTraSauDaXacNhan, noCuaBenDat, traSauCuaDon } from "./tra-sau";
export { nhacHanTraSau, nhacHanTraSauAnToan } from "./tra-sau-nhac";
// ADR-0273 Đ1 mục 11 (i): cổng duyệt và công tắc cho gốc lắp ráp tiêm vào `orders`.
export { chinhSachDuyetHienHanh, kiemDuyetTraSau } from "./duyet-tra-sau";
/** ADR-0178 Đ2, ADR-0230 Đ1: dấu «Trả sau theo dịch vụ» đang mở (dạng luật thuần `DauDichVu`) — cho cổng Trả sau ở bước sau. KHÔNG tự kiểm quyền. */
export { dauTraSauDichVu } from "./tra-sau-dich-vu-route";
// ADR-0238 Phần 3 (Task 2): dấu «Trả sau theo dịch vụ» còn mở chặn Xoá dịch vụ + câu gác cùng hằng — CHỈ gốc lắp ráp gọi.
export { cauGacDauTraSauTheoDichVu, demDauTraSauTheoDichVu } from "./tra-sau-dich-vu-repo";
// ADR-0182 Đ2 mục 2: số của phiếu công nợ MỘT đơn (phần nghiệp vụ «Công nợ đại lý»). KHÔNG tự kiểm quyền — route của receipt hỏi `xemDuocPhieuCongNo` trước.
export { phieuCongNoCuaDon };
// ADR-0182 phần B: số của phiếu kèm phần khoản nộp + DTO khoản nộp — route phiếu của receipt gọi SAU `xemDuocPhieuCongNo`. KHÔNG tự kiểm quyền.
export { khoanNopDto, soNopCuaDon } from "./khoan-nop";
// ADR-0246 Đ1: «đối tác tự ghi được» theo NGƯỜI LẬP đơn — route phiếu của receipt (receipt không import staff) và route ghi thay dùng chung. KHÔNG tự kiểm quyền.
export { doiTacTuGhiDuoc } from "./khoan-nop";
/** ADR-0181 Đ2 (b): hồ sơ có dòng hạn mức ĐANG MỞ (không xét vai) — gốc lắp ráp tiêm cho đường gỡ vai (parties, accounts) để chỉ nối câu đóng khi cần. */
export const coHanMucTraSauMo = (db: D1Database, partyId: string): Promise<boolean> => hanMucDangMo(db, partyId);
/**
 * ADR-0181 Đ2 (b): câu CHƯA CHẠY đóng hạn mức khi gỡ vai được hưởng cuối cùng — parties / accounts không ghi bảng bil_, nối vào CÙNG lô SAU câu đóng vai. Câu đóng tự kiểm
 * «không còn vai được hưởng» (cùng định nghĩa trigger 0141) nên lô đóng vai thua hoặc còn vai khác thì không đổi gì; nhật ký `credit_limit_stopped` chỉ ghi khi câu đóng có đổi
 * (người gỡ vai là người ghi); phiên bản bên đặt tăng để lệnh xác nhận đang chờ thua (khuôn route «ngừng hạn mức»). Hạn mức hết hiệu lực từ hôm nay (đóng tới hôm qua).
 */
export const cauDongHanMucKhiHetVai = (db: D1Database, partyId: string, at: string, by: string): D1PreparedStatement[] => [
  dongHanMucKhiHetVaiStatement(db, partyId, homQua(vnToday(new Date(at))), at, by),
  auditStatement(db, { staffId: by, action: "credit_limit_stopped", at, targetType: "ledger", targetId: partyId, detail: "đóng hạn mức vì gỡ vai trò đối tác cuối cùng" }, "changes() > 0"),
  ...cauTangPhienBan(db, partyId, at),
];
export { congTyNhanTienKhach, kenhThuHienTai } from "./kenh-thu";
export { tienKhachTraNhieuDon, type TienKhachTra } from "./tien-khach-tra"; // ADR-0284 Đ6 mục 4: số khách đã trả phía Tour Đảo, cho receipt ghép
export { mocSoLuongAHienHanh } from "./moc-so-luong-a";
// ADR-0288: phần «Xoá hẳn» đơn của module — CHỈ gốc lắp ráp gọi (`lapRapXoaHan` ở src/index.ts).
export { donDinhTien, tomTatTienXoaHan, xoaHanSoTien } from "./xoa-han-repo";
export { goTepXoaHanBienLai } from "./kho-bien-lai";
// ADR-0291: phần của billing trong «Xoá hẳn» từng loại; gốc lắp ráp ghép (`lapRapXoaHanLoai`).
export { xoaHanLoai as xoaHanLoaiBilling } from "./xoa-han-loai-repo";
