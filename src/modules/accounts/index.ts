// Module accounts — Quản lý tài khoản (cổng "accounts": Quản trị, Toàn quyền, Hành chính nhân sự — ADR-0071) và đổi PIN cá nhân. Route: /api/staff*, /api/account/*, /api/sessions* (sổ phiên — ADR-0075 điều 7–8).
// ADR-0071 điều 1b: TẠO tài khoản = ô account.create (HCNS + Toàn quyền, Quản trị KHÔNG); xem / sửa = account.view / account.edit; hỗ trợ đăng nhập (đặt lại PIN,
// mở khoá, gỡ Face ID) giữ cổng "admin" + admin.manage + account.access.manage. Đồng bộ nhân viên từ Google Sheet đã GỠ HẲN (ADR-0071 điều 2).
// Quyền trong app (ADR-0005) là tập SALES/ACCOUNTING/ADMIN/FIELD của tài khoản; KHÔNG phải vai trò hồ sơ (HDV, tài xế… — module parties).
import { CAU_VAI_XEM_KHACH_NHO_QUAN_TRI, HAU_TO_NHAT_KY_CHO_PIN, coXemMoiKhach } from "../../shared/xem-moi-khach.ts";
import { auditStatement, CHI_TIET_DOI_SDT, type AuditAction } from "../audit";
import {
  PASSKEY_ERRORS, checkPasskeyAssertion, clearChallengeCookie, countActivePasskeys, deviceLabel, endAllSessionsIfSuspendedStatement, endAllSessionsStatement,
  demSietTheoTap, docChinhSachPhien, docTapNhieuMay, endOneSessionStatement, laLoiChinhSachCu, luuChinhSachStatements, sietTheoTapStatements, endOtherSessionsStatement, exemptionChangeStatements, getSession, listMySessions, listSessions, toSessionDto, firstUserHandle, insertPasskeyStatement, issuePasskeyChallenge, limitChallenge, listActivePasskeys, lockedPhones, logPasskeyRejected,
  markSessionReissuedStatement, passkeyRp, readPasskeyChallenge, revokeAllPasskeysIfSuspendedStatement, reissueSessionCookie, revokeAllPasskeysStatement,
  revokePasskeyStatement, toPasskeyDto, verifyPinThrottled, verifyRegistration,
  MFA_UNAVAILABLE, allowedFactors, daBatHaiLop, batTotpStatements, boMaDuPhongMoi, goYeuToStatements, isInternal, khopKhoaMoi, kiemMaHienCo, mayTinSong, mfaBanner, moiKhoaTotp,
  quenMayStatement, quenMoiMayStatement, recoveryCountLeft, yeuToSong, lockedMfaStaffIds, factorKindsByStaff, tatHaiLopStatements, trustedRevokeAllIfSuspendedStatement, unlockLoginStatements,
  trustedRevokeOfSessionStatement, trustedRevokeOnEmailLossStatement, trustedRevokeOnPinStatement,
  anDanhPhienCuStatement, demPhienCanAnDanh,
  EMAIL_VAI_LON, batEmailStatements, factorEndKindStatement, guiMaBatEmail, kiemMaBatEmail, normalizeEmail,
  dungMeResponse, setActingRoleStatement,
  chuanHoaEmailMoi, goKhoaDangNhapTheoEmailStatements, guiMaEmailDangNhap, guiThuBaoDoiEmailDangNhap, kiemMaEmailDangNhap, phanHoiGuiMaEmailDangNhap, phanHoiKiemMaEmailDangNhap,
} from "../auth";
import {
  KHONG_NHAN_VAI_NOI_BO, accountRoleCodes, canManageAccount, checkAccountChange, chuPhienTheoId, hoSoCoLienKetToChuc, hoSoCoNhanDoiTac, moNoiBoChoHoSoCoNhanProblem, checkStaffName, countActiveAdmins, createAccountStatements, createAccountWithRolesStatements, findStaffByPhone, hoSoKhopKhiTaoTaiKhoan,
  dauXacMinhTaiKhoan, generatePin, getAccountRoleState, getStaffAccount, isValidPin, listStaffAccounts, mfaDeadlinesOf, normalizePhone, renameAccountStatements, roleChangeStatements,
  setPermissionStatements, setPinStatement, tenVaiTaiKhoan, demTaiKhoanKieuCuGiuQuyen, docChinhSachQuyenXoa, docDauVaoDoiCongTac, docNguoiCapRiengQuyenXoa, doiCongTacStatements, touchCredentialsStatement, updateStaffStatement, validateFreshPin, validateNewPin, type StaffAccount,
  MFA_ENROLL_WINDOW_MS, mfaEnrollWindowStatement, mfaGraceIfNullStatement, mfaSauDoiQuyen, mfaGraceOnReactivate, mfaGraceTheoId, datThanhDuoiStatement,
  taiKhoanDaXoaTatCa, taiKhoanTrongThungRac, CAU_TAI_KHOAN_GOC, CAU_TOAN_QUYEN_CUOI, chuyenTaiKhoanGocStatement, docTaiKhoanGoc, demToanQuyenKhacHoatDong, cauChotToanQuyenKhac, chinhSachXoaKhiDongVai,
  datEmailDangNhapStatements, emailDangNhapCuaTaiKhoan,
} from "../staff";
import { xetMoThangDaXoa } from "../../shared/thung-rac-ho-so";
import type {
  AccountMfaResponse, EmailDangNhapGuiMaResponse, EmailDangNhapXacNhanResponse, MfaEmailStartResponse, MfaRecoveryCodesResponse, MfaTotpConfirmResponse, MfaTotpStartResponse, PartyMatchResponse, PasskeyCreationOptionsResponse, PasskeyListResponse, PasskeyResponse, PasskeyRequestOptionsResponse, SessionListResponse, SessionPolicyPreviewResponse,
  PhienCuAnDanhKetQua, PhienCuAnDanhResponse,
  SessionPolicyResponse, SessionPolicyRowDto, SessionPolicySaveResponse, ThanhDuoiResponse, StaffAccountDto, StaffListResponse, DoiTaiKhoanGocRequest, DoiTaiKhoanGocResponse, QuanTriHeThongRequest, QuyenXoaTheoVaiDong, QuyenXoaTheoVaiRequest, QuyenXoaTheoVaiResponse, QuyenXoaTheoVaiSo, QuyenXoaTheoVaiXemTruoc, StaffResponse, StaffRolesResponse, StaffSessionListResponse, StaffWithPinResponse, TaoTaiKhoanResponse,
} from "../../shared/contracts";
import type { StaffProfile } from "../../shared/contracts";
import { toBase64Url } from "../../shared/encoding";
import { UUID_RE, error, json, readJson } from "../../shared/http";
import { PARTY_ID_RE } from "../../shared/party-id";
import {
  QUYEN_DAT_DUOC, docTapNhieuMayThamSo, kiemThayDoiChinhSach, moTaThayDoiChinhSach, tapNhieuMaySau, type QuyenDatDuoc,
} from "../../shared/chinh-sach-dang-nhap";
import { PERMISSION_CODES, PERMISSION_LABEL, can, isPermissionCode, type PermissionCode, quyenHienThi } from "../../shared/permissions";
import { kiemGhim, luaChonGhim } from "../../shared/muc-giao-dien";
import { route, type AppModule, type Ctx } from "../../shared/router";
import { laToanQuyenThat, laVaiChonDuoc, quyenHieuLuc, quyenThat } from "../../shared/xem-nhu-vai";
import { laBanDungThu, laTaiKhoanDungThu } from "../../shared/ban-dung-thu";
import {
  TIEN_CHI_TOAN_QUYEN_MESSAGE, chamTaiKhoanTienDuoc, chanTatHaiLop, datLaiPinDuoc as datLaiPinDuocTheoDong, highPermissionProblem, tatHaiLopDuoc, parseRoleAssignment, permissionsLabel, roleAssignmentProblem,
  rolesLabelTheo, taiKhoanLaiProblem, laiNoiBoBenNgoaiProblem, quyenNgoaiDuongCuProblem, quyenXoaThieuGocProblem, CAU_DUONG_CU_QUYEN_NGOAI, CAU_GO_QUAN_TRI_SANG_DOI_TAC, type RoleCode, type RoleProblem,
} from "../../shared/roles";
import { vnDateTimeText, vnToday } from "../../shared/vn-date";
import { capDuocCho, cuaCap, cuaGo, giuQuanTriHeThong } from "../../shared/cap-quan-tri-he-thong";
import { DAU_CHAN_QUYEN_XOA, loaiChanQuyenXoa, tinhDoiCongTac, type TaiKhoanCongTac } from "../../shared/quyen-xoa-theo-vai";
import { GOC_QUYEN_XOA_THU_TU, effectivePermissions, type ChinhSachQuyenXoa, type GocQuyenXoa } from "../../shared/roles";
import { cauConNoTraSau } from "../../shared/tra-sau";
import { dungLoKhoiPhucTaiKhoan, dungLoXoaTaiKhoan, thungRacTaiKhoanRoutes, type NguonXoaTaiKhoan } from "./thung-rac-route";
import { datPinQuenPinRoute, guiMaQuenPinRoute } from "./quen-ma-pin-route";

const isUniqueViolation = (e: unknown) => e instanceof Error && /UNIQUE constraint failed: staff\.phone/.test(e.message);
// A-1: trùng khoá passkey là một ràng buộc UNIQUE KHÁC (aut_passkey.credential_id) — isUniqueViolation ở trên KHÔNG khớp, nên phải kiểm riêng.
const isPasskeyTaken = (e: unknown) => e instanceof Error && /UNIQUE constraint failed: aut_passkey\.credential_id/.test(e.message);
// ADR-0074: hai lần bật cùng lúc đụng chỉ mục "một yếu tố sống mỗi loại" (hoặc băm mã dự phòng trùng) — bên thua nhận 409, không 500.
const isMfaRace = (e: unknown) => e instanceof Error && /UNIQUE constraint failed: aut_mfa_(factor|recovery_code)\./.test(e.message);
const MFA_CHANGED = () => error(409, "mfa_changed", "Bảo mật hai lớp vừa được đổi ở nơi khác — tải lại trang rồi thử lại.");
const MFA_LAST_FACTOR = () => error(409, "mfa_last_factor", "Tài khoản nội bộ phải giữ ít nhất một cách xác thực.");
const PHONE_TAKEN = () => error(409, "phone_taken", "Số điện thoại này đã có tài khoản.");
// ADR-0259 Đ2.2: lô đặt email đăng nhập hỏng vì chỉ mục staff_login_email_uq (email đã là email đăng nhập của tài khoản khác). Người gọi đã chứng minh giữ hộp thư nên câu không lộ gì.
const isLoginEmailTaken = (e: unknown) => e instanceof Error && /UNIQUE constraint failed: staff\.login_email/.test(e.message);
const LOGIN_EMAIL_TAKEN = () => error(409, "login_email_taken", "Email này đang dùng để đăng nhập một tài khoản khác. Hãy nhập email khác.");
const EMAIL_DN_SAI_DANG = () => error(400, "invalid_input", "Địa chỉ email chưa đúng (dạng ten@vidu.com)."); // chữ chờ chủ chọn
const EMAIL_DN_TRUNG_MINH = () => error(400, "same_email", "Email này đã là email đăng nhập của bạn."); // chữ chờ chủ chọn
const NOT_FOUND = () => error(404, "not_found", "Không tìm thấy nhân viên.");
const LAST_ADMIN = () => error(409, "account_rule", "Hệ thống phải còn ít nhất một quản trị viên đang hoạt động.");
const LAST_SUPER_ADMIN = () => error(409, "account_rule", CAU_TOAN_QUYEN_CUOI);
// ADR-0270: mọi lần đổi làm tài khoản gốc mất quyền Quản trị hệ thống, bị ngưng hay bị xoá.
const TAI_KHOAN_GOC = () => error(409, "tai_khoan_goc", CAU_TAI_KHOAN_GOC);
const CHI_GOC_DOI = () => error(403, "forbidden", "Chỉ tài khoản gốc mới chuyển được tài khoản gốc cho người khác.");
// ADR-0270 Đ2: lệnh «cấp / gỡ quyền Quản trị hệ thống».
const CAP_KHONG_HOP_LE = () => error(409, "account_rule", "Chỉ cấp quyền Quản trị hệ thống cho tài khoản nội bộ đang hoạt động.");
const QUYEN_NHO_VAI_TRO = () => error(409, "quyen_nho_vai_tro", "Quyền này của người đó đến từ vai trò hoặc quyền kiểu cũ, không gỡ được ở đây. Hãy đổi ở màn sửa tài khoản.");
const GOC_MOI_SAI = () => error(409, "tai_khoan_goc", "Chỉ chuyển tài khoản gốc cho một Quản trị hệ thống khác đang hoạt động. Tải lại rồi thử lại.");
/**
 * Câu bảo vệ trong lô ghi báo thua (`changes() = 0`): chọn đúng câu 409. Chỉ mất Toàn quyền (không mất Quản trị) ⇒ câu Toàn quyền; mất cả hai ⇒ đếm lại Toàn quyền khác (0 ⇒ câu Toàn quyền,
 * còn ⇒ lý do là Quản trị cuối); chỉ mất Quản trị ⇒ câu Quản trị như cũ.
 */
async function loiBaoVeCuoi(db: D1Database, id: string, mat: { quanTri: boolean; toanQuyen: boolean }): Promise<Response> {
  if (mat.toanQuyen && (!mat.quanTri || (await demToanQuyenKhacHoatDong(db, id)) === 0)) return LAST_SUPER_ADMIN();
  return LAST_ADMIN();
}
// ADR-0240 L6: câu chốt đầu lô báo chính sách «Quyền xoá» theo vai trò (hoặc, ở lô đổi công tắc, vai/quyền của người được chọn) đã khác bản vừa đọc ⇒ cả lô lui, không dòng nào đổi.
const CHINH_SACH_DA_DOI = () => error(409, "chinh_sach_da_doi", "Quyền xoá theo vai trò vừa được người khác đổi — tải lại rồi thử lại.");
/** Dịch lỗi của CÂU CHỐT đầu lô (dấu riêng mỗi lý do; ADR-0240 L6) — gọi TRƯỚC `ruleViolation` / `isUniqueViolation`. Lỗi khác ⇒ null (nơi gọi ném tiếp). */
function loiChotQuyenXoa(e: unknown): Response | null {
  const loai = loaiChanQuyenXoa(e);
  if (loai === "quanTriKhac") return LAST_ADMIN();
  if (loai === "toanQuyenKhac") return LAST_SUPER_ADMIN();
  if (loai === "chinhSach") return CHINH_SACH_DA_DOI();
  // Hai Toàn quyền lưu công tắc cùng lúc: dòng mới không lớn hơn dòng hiệu lực (trigger) hoặc trùng mốc (UNIQUE) — bên thua nhận 409, không 500.
  const m = e instanceof Error ? e.message : "";
  return /stf_policy_stale|UNIQUE constraint failed: stf_role_grant_policy/.test(m) ? CHINH_SACH_DA_DOI() : null;
}
// ADR-0019 điều 2: lời cổng `admin` của router, nhắc lại ở thân handler khi ô `admin.manage` của bảng quyền không cho.
const NOT_ACTING_ROLE = () => error(403, "forbidden", "Chỉ người phụ trách hệ thống mới dùng được chức năng này.");
const NOT_ADMIN = () => error(403, "forbidden", "Chỉ quản trị viên được thực hiện thao tác này.");
// ADR-0071 điều 1b: lời từ chối của ba ô Quản lý tài khoản (cổng "accounts").
const NOT_ACCOUNT_VIEW = () => error(403, "forbidden", "Tài khoản này không quản lý được tài khoản.");
const NOT_ACCOUNT_CREATE = () => error(403, "forbidden", "Chỉ Hành chính nhân sự hoặc người phụ trách hệ thống được thêm tài khoản.");
// ADR-0075 điều 7: xem sổ phiên của mọi người / gỡ phiên — chỉ IT/Toàn quyền.
const NOT_SESSION_ADMIN = () => error(403, "forbidden", "Chỉ IT/Quản trị hệ thống xem và đăng xuất được máy đang đăng nhập.");
// ADR-0085 Q1 điều 3: chính sách đăng nhập — chỉ Toàn quyền.
/** Số mili-giây của MỘT ngày (đơn vị đổi ngày → mốc), KHÔNG phải thời hạn giữ: thời hạn chỉ đến từ dòng chính sách riêng tư (ADR-0126 đ8). */
const MOT_NGAY_MS = 86_400_000;
const NOT_SESSION_POLICY = () => error(403, "forbidden", "Chỉ người phụ trách hệ thống đặt được chính sách đăng nhập.");
const POLICY_STALE = () => error(409, "policy_stale", "Chính sách vừa được người khác đổi — tải lại.");
/** 9 dòng theo QUYEN_DAT_DUOC; quyền chưa có dòng = Một máy, banId null. */
const chinhSachDto = (rows: readonly { id: string; permissionCode: QuyenDatDuoc; multi: boolean }[]): SessionPolicyRowDto[] =>
  QUYEN_DAT_DUOC.map((c) => {
    const r = rows.find((x) => x.permissionCode === c);
    return { permissionCode: c, label: PERMISSION_LABEL[c], multi: r?.multi ?? false, banId: r?.id ?? null };
  });
const NOT_SUPER_ONLY = () => error(403, "forbidden", "Việc này chỉ người phụ trách hệ thống làm được.");
// ADR-0207 Đ7: tài khoản sinh từ phiếu đã duyệt mà người đăng ký chưa đặt PIN — các lệnh hỗ trợ đăng nhập từ chối, đường duy nhất là «Gửi lại lời mời» (để câu «không ai trong công ty biết PIN» đúng thật).
const CHUA_KICH_HOAT = () => error(409, "chua_kich_hoat", "Tài khoản chưa kích hoạt — dùng \"Gửi lại lời mời\"");
const NOT_MANAGER = () => error(403, "forbidden", "Chỉ quản lý được tài khoản cấp dưới.");
// DK-T3-02: đặt lại PIN ở đây KHÔNG hỏi PIN cũ — áp lên chính mình thì một phiên bỏ quên đủ để chiếm hẳn tài khoản (vượt ADR-0016 điều 2a).
const SELF_RESET_PIN = () => error(403, "forbidden", "Không tự đặt lại PIN của chính mình ở đây. Để đổi PIN, vào trang Tôi, mục “Đổi mã PIN”, rồi nhập PIN hiện tại.");
const NO_PARTY = () => error(409, "no_party", "Tài khoản này chưa có hồ sơ (đang di trú dữ liệu). Thử lại sau ít phút.");
const ROLE_MANAGED = () => error(409, "role_managed", "Tài khoản đã gán vai trò — đổi quyền bằng cách chọn vai trò hoặc chỉnh riêng ở mục Vai trò và quyền.");
// ADR-0068 Đ9 (C2): chặn tạo hồ sơ trùng ở MÁY CHỦ — không đặt trong createAccountWithRolesStatements (đường tạo DUY NHẤT từ khi gỡ đồng bộ Sheet — ADR-0071).
// ADR-0071 điều 3b: chỉ có hồ sơ trùng người gọi không được thấy (cờ, `khop` rỗng) → câu riêng, không nhắc "Dùng hồ sơ này".
const MATCH_EXISTS = (kq: PartyMatchResponse) =>
  json({
    error: {
      code: "party_match_exists",
      message: kq.khop.length > 0
        ? "Đã có hồ sơ cá nhân trùng số điện thoại hoặc họ tên. Chọn “Dùng hồ sơ này”, hoặc đánh dấu “Vẫn tạo hồ sơ mới” nếu là người khác."
        : "Số hoặc tên này đã có trong Danh bạ. Vẫn tạo được hồ sơ mới; sau đó nhờ Quản trị gộp hồ sơ trùng.",
      ...kq,
    },
  }, 409);
const coTrung = (kq: PartyMatchResponse) => kq.khop.length > 0 || kq.coHoSoKhacTrongDanhBa;
const problemResponse = (p: RoleProblem): Response => error(p.forbidden ? 403 : 400, p.forbidden ? "forbidden" : "invalid_input", p.message);
/** Lỗi trigger luật cứng / ràng buộc duy nhất → phản hồi rõ nghĩa (lưới cuối — kiểm thuần đã chặn trước). */
function ruleViolation(e: unknown): Response | null {
  const m = e instanceof Error ? e.message : "";
  // ADR-0270: trigger goc_* (gỡ quyền, ngưng, xoá tài khoản gốc) — lưới cuối; checkAccountChange đã trả cùng câu trước lô.
  if (/goc: khong_/.test(m)) return TAI_KHOAN_GOC();
  if (/party_role_group_conflict/.test(m)) return error(409, "account_rule", "Một hồ sơ không giữ cùng lúc vai trò nội bộ và vai trò bên ngoài.");
  if (/lc1_external_account_permission/.test(m)) return error(409, "account_rule", "Tài khoản bên ngoài chỉ giữ quyền bên ngoài (Đối tác hoặc Tài xế đối tác).");
  // LC-1b (ADR-0048 B2.2): lớp CSDL — chỉ tới đây khi lời kiểm máy chủ (taiKhoanLaiProblem / roleAssignmentProblem, 400 invalid_input) bị vượt.
  if (/lc1b_driver_partner_alone/.test(m)) return error(409, "account_rule", "Tài khoản Tài xế đối tác không giữ thêm quyền nào khác.");
  // ADR-0185 Đ2 mục 3: trigger lc1c (mở quyền Đối tác khi hồ sơ chưa mang vai trò đối tác) — chỉ tới đây khi lời kiểm máy chủ (quyenNgoaiDuongCuProblem, K6) bị vượt.
  if (/lc1c_partner_needs_role/.test(m)) return error(409, "account_rule", CAU_DUONG_CU_QUYEN_NGOAI);
  // ADR-0213 Đ9: trigger lc1d (hồ sơ chỉ có liên kết người quản lý / thành viên của tổ chức, không vai riêng) — lưới cuối; lời kiểm máy chủ thuộc Task 10.
  if (/lc1d_link_only_partner/.test(m)) return error(409, "account_rule", "Tài khoản của người làm việc cho tổ chức chỉ giữ quyền Đối tác.");
  // ADR-0117 điều 4: hồ sơ mang loại đối tác được hưởng không nhận vai / quyền nội bộ (trigger *_partner_label_conflict ở vai hồ sơ và ở quyền). Câu KHÔNG nêu
  // tên loại: người gọi có thể là Nhân sự (không xem Danh bạ). Lưới cuối cho PUT …/permissions kiểu cũ và lô hai của PUT …/roles.
  if (/partner_label_conflict/.test(m)) return error(409, "account_rule", KHONG_NHAN_VAI_NOI_BO);
  if (/UNIQUE constraint failed: staff\.party_id/.test(m)) return error(409, "account_rule", "Hồ sơ này đã có tài khoản.");
  // R20 (điều phối viên 2026-09-24): tranh chấp ghi ĐỒNG THỜI trên cùng tài khoản (hai lần chỉnh tay trùng quyền, vai chồng lấn thời gian,
  // hoặc hai lần cùng mở một vai) — một bên thua cuộc đua, không phải lỗi hệ thống; báo tải lại rồi thử lại thay vì 500.
  // KHÔNG viết liền "pty_" + tên bảng vai hồ sơ ở đây (R-N1-12 quét cả chú thích) — khớp theo TÊN CHỈ MỤC không mang tiền tố "pty_".
  if (/UNIQUE constraint failed: stf_permission_adjustment/.test(m) || /party_role_overlap/.test(m) || /party_role_open_uq/.test(m)) {
    return error(409, "account_rule", "Tài khoản vừa được người khác sửa — tải lại rồi thử lại.");
  }
  return null;
}
/**
 * ADR-0014 điều 8 + ADR-0071 điều 1c áp cho tài khoản NGƯỜI KHÁC ("Admin không làm được các việc đó với một Admin/Super Admin KHÁC"; Quản trị và HCNS không
 * sửa tài khoản giữ Quản trị / Toàn quyền / Nhân sự) — tự sửa chính
 * mình đi theo luật riêng đã có từ trước (`checkAccountChange`: không tự ngưng/tự đổi quyền), không bị chặn thêm ở đây, kẻo che mất
 * thông báo cụ thể hơn của luật đó (và khoá luôn cả việc tự mở khoá của chính mình — chưa từng bị cấm).
 * Riêng tự ĐẶT LẠI PIN của chính mình thì bị chặn ngay trong route reset-pin (DK-T3-02, `SELF_RESET_PIN`), không ở hàm này — unlock và
 * passkeys/remove-all vẫn dùng hàm này nguyên như cũ.
 */
const mayManage = (actor: { id: string; permissions: readonly PermissionCode[] }, target: { id: string; permissions: readonly PermissionCode[] }): boolean => actor.id === target.id || canManageAccount(actor.permissions, target.permissions);

// Giới hạn độ dài do module parties giữ (khớp CHECK của pty_person): kiểm Ở ĐÂY để tên quá dài thành 400, không làm vỡ db.batch() thành 500.
function cleanName(v: unknown): { value?: string; error?: string } {
  if (typeof v !== "string" || !v.trim()) return { error: "Họ tên là bắt buộc." };
  const s = v.trim().replace(/\s+/g, " ");
  const problem = checkStaffName(s);
  return problem ? { error: problem } : { value: s };
}

/** Tập quyền từ đầu vào: mảng mã hợp lệ, không trùng, ít nhất một (tài khoản không quyền không làm được gì). Trả tập theo thứ tự chuẩn hoặc lỗi. */
function cleanPermissions(v: unknown): { value?: PermissionCode[]; error?: string } {
  if (!Array.isArray(v) || v.length === 0 || !v.every(isPermissionCode)) return { error: "Danh sách quyền không hợp lệ: chọn ít nhất một quyền." };
  return { value: PERMISSION_CODES.filter((code) => v.includes(code)) };
}

// `locked`: khoá "sai PIN quá nhiều" (theo SĐT) HOẶC khoá "sai mã bước hai quá nhiều" (`mfa:<id>`, kế hoạch Task 6) — để nút "Mở khoá" hiện ở cả hai trường hợp.
const dto = (s: StaffAccount, locked: Set<string>, mfaLocked: Set<string>, passkeys: Map<string, number>, roles: Map<string, RoleCode[]>): StaffAccountDto => ({
  ...s,
  locked: locked.has(s.phone) || mfaLocked.has(s.id),
  passkeyCount: passkeys.get(s.id) ?? 0,
  roles: roles.get(s.id) ?? [],
});
/** DTO của MỘT tài khoản sau thao tác — đọc lại khoá đăng nhập, số Face ID, vai. */
async function one(db: D1Database, id: string): Promise<StaffAccountDto> {
  const s = (await getStaffAccount(db, id))!;
  const [locked, mfaLocked, passkeys, roles] = await Promise.all([lockedPhones(db), lockedMfaStaffIds(db), countActivePasskeys(db), accountRoleCodes(db, [s])]);
  return dto(s, locked, mfaLocked, passkeys, roles);
}

/** Câu lệnh nhật ký cho thao tác quản trị trên một tài khoản. */
const adminAudit = (db: D1Database, adminId: string, action: AuditAction, targetId: string | undefined, detail?: string, onlyIf?: string) =>
  auditStatement(db, { staffId: adminId, action, at: new Date().toISOString(), targetType: "staff", targetId, detail }, onlyIf);

/** Tài khoản theo `:id`; id sai dạng hoặc không có → null (route trả 404). */
async function target(ctx: Ctx): Promise<StaffAccount | null> {
  const id = ctx.params.id!;
  return UUID_RE.test(id) ? getStaffAccount(ctx.env.DB, id) : null;
}

/**
 * ĐƯỜNG ĐỌC của màn Quản lý tài khoản (ADR-0238 Phần 2, Task 5 Bước 2 — N4): danh sách tài khoản BỎ tài khoản ở Thùng rác (Toàn quyền xem ở trang «Dữ liệu đã xoá»). Câu chung
 * `listStaffAccounts` không đổi — module khác đọc nó theo luật riêng (Task 6). Hai truy vấn, một lần cho cả màn.
 */
async function listStaffAccountsConSong(db: D1Database): Promise<StaffAccount[]> {
  const [ds, daXoa] = await Promise.all([listStaffAccounts(db), taiKhoanDaXoaTatCa(db)]);
  return ds.filter((s) => !daXoa.has(s.id));
}

export interface StaffPatch {
  fullName?: string;
  phone?: string;
  active?: boolean;
}

/**
 * Các câu lệnh của MỘT `PATCH /api/staff/:id` (tách khỏi route để kiểm được bằng SQLite thật).
 * Trả `null` khi phải đổi tên mà tài khoản chưa có hồ sơ (route trả 409 `no_party`).
 * `guardIndex` là vị trí câu chốt thắng/thua trong batch, hoặc −1 nếu lần sửa này không có câu chốt (chỉ đổi tên).
 *
 * Thứ tự BẮT BUỘC khi có câu chốt (`updateStaffStatement`, mang vị từ OTHER_ADMIN): chốt → nhật ký (`changes() > 0`) → đổi tên
 * (cũng `changes() > 0`). Mọi câu ghi của cùng một PATCH mang CÙNG điều kiện thắng, như `PUT /api/staff/:id/permissions` và
 * `wonGuard` của orders: bên thua không ghi gì, không nhật ký; bên thắng đổi đủ. Hai điều làm chuỗi này đúng:
 * (1) mỗi mắt xích đều đổi ≥ 1 dòng ở đường thắng (dòng nhật ký được chèn; dòng `pty_party` chắc chắn có — xem renamePersonStatements);
 * (2) hễ có câu đổi tên thì CHẮC CHẮN có dòng nhật ký `staff_updated` đứng trước (cả hai cùng do `patch.fullName !== undefined` sinh ra).
 * Sửa ở đây phải giữ hai điều đó.
 *
 * Ngưng tài khoản (`active: false`) gỡ mọi Face ID trong CÙNG lô (ADR-0016 điều 6; chủ chọn A-4 phương án 1). Câu gỡ có thể đổi 0 dòng
 * (không có khoá) nên KHÔNG được chen vào chuỗi trên — nó đứng CUỐI, sau mọi mắt xích cũ, và mang điều kiện riêng "tài khoản đang ngưng"
 * (câu chốt thua ⇒ vẫn active = 1 ⇒ không gỡ gì). Thứ tự: gỡ → touch `credentials_changed_at` (`changes() > 0`, phải NGAY SAU câu gỡ — A-3)
 * → nhật ký `passkey_removed` (`changes() > 0`, đọc câu touch: touch đổi đúng 1 dòng khi và chỉ khi câu gỡ đổi ≥ 1 dòng).
 * Mốc `credentials_changed_at` = `Date.parse(at)`: một mốc duy nhất cho cả lần sửa.
 */
export function patchStaffStatements(
  db: D1Database,
  args: { target: StaffAccount; patch: StaffPatch; adminId: string; at: string; losesAdmin: boolean; /** Ngưng tài khoản đang là Toàn quyền hoạt động ⇒ câu chốt mang thêm vị từ «còn Toàn quyền hoạt động khác». */ losesSuperAdmin?: boolean; anHanKhiKichHoat?: string | null },
): { statements: D1PreparedStatement[]; guardIndex: number } | null {
  const { target: t, patch, adminId, at, losesAdmin } = args;
  const needsUpdate = patch.phone !== undefined || patch.active !== undefined;
  const rename = patch.fullName === undefined ? [] : renameAccountStatements(db, t, patch.fullName, adminId, at, needsUpdate);
  if (rename === null) return null;
  const stmts: D1PreparedStatement[] = [];
  if (needsUpdate) stmts.push(updateStaffStatement(db, t.id, patch, losesAdmin, args.losesSuperAdmin ?? false));
  // Chỉ ghi nhật ký nếu câu chốt thực sự áp dụng (changes() > 0), tránh ghi dấu vết cho thao tác bị chặn khi tranh chấp.
  const onlyIf = needsUpdate ? "changes() > 0" : undefined;
  const log = (action: AuditAction, detail?: string) => adminAudit(db, adminId, action, t.id, detail, onlyIf);
  if (patch.fullName !== undefined || patch.phone !== undefined) {
    const bits = [patch.fullName !== undefined && `tên "${t.fullName}" → "${patch.fullName}"`, patch.phone !== undefined && CHI_TIET_DOI_SDT].filter(Boolean); // KHÔNG ghi số: nhật ký không chứa SĐT/email/MST (chủ chốt 2026-09-21)
    stmts.push(log("staff_updated", bits.join("; ")));
  }
  if (patch.active === false) stmts.push(log("staff_suspended"));
  if (patch.active === true) stmts.push(log("staff_reactivated"));
  stmts.push(...rename);
  if (patch.active === false) {
    stmts.push(
      revokeAllPasskeysIfSuspendedStatement(db, t.id, at, adminId),
      touchCredentialsStatement(db, t.id, Date.parse(at), true),
      adminAudit(db, adminId, "passkey_removed", t.id, "gỡ khi ngưng tài khoản", "changes() > 0"),
      // ADR-0075 điều 4: CUỐI lô (sau câu chốt "còn quản trị viên khác" và sau chuỗi changes() ở trên) — chỉ kết thúc phiên khi tài khoản đã thật sự ngưng.
      endAllSessionsIfSuspendedStatement(db, t.id, at, adminId),
      // ADR-0074 Phần B Task 8 (bất biến R-AUT-MFA-3): máy được tin thu hồi 'ngung' — cùng điều kiện "đang ngưng", ngoài chuỗi changes(). Lưới
      // credentials_changed_at ở trên chỉ touch khi gỡ được Face ID, nên không có câu này thì máy tin cũ qua được bước hai sau khi kích hoạt lại.
      trustedRevokeAllIfSuspendedStatement(db, t.id, at, adminId),
    );
  }
  // ADR-0074 điều 1 (kế hoạch Task 6, nhóm (b)): kích hoạt lại tài khoản nội bộ chưa có yếu tố → ân hạn 14 ngày (`anHanKhiKichHoat`, route tính bằng
  // mfaGraceOnReactivate). CUỐI lô, không chen vào chuỗi changes(); câu tự giữ điều kiện "đang hoạt động, hạn NULL" (vòng sửa 1: hạn đã qua không gia hạn).
  if (patch.active === true && args.anHanKhiKichHoat) stmts.push(mfaGraceIfNullStatement(db, t.id, args.anHanKhiKichHoat));
  return { statements: stmts, guardIndex: needsUpdate ? 0 : -1 };
}

/**
 * Câu lệnh bảo mật hai lớp của một lô đổi quyền / vai (đọc yếu tố qua auth — staff không đọc bảng aut_*). Luật thuần: mfaSauDoiQuyen (staff/rules.ts).
 * - ADR-0074 điều 7 (Phần C Task 3): quyền SAU lô không cho email (Quản trị / Toàn quyền / Kế toán — `allowedFactors`) mà đang có yếu tố email → kết thúc yếu tố
 *   email trong CÙNG lô (người làm = người đổi quyền) + nhật ký mfa_removed (`changes() > 0`, chi tiết chỉ loại yếu tố — không địa chỉ).
 * - ADR-0074 điều 1 (kế hoạch Phần B Task 6, nhóm (a); vòng sửa 1) và điều 7: SAU lô là nội bộ mà không còn yếu tố sống (trừ yếu tố email vừa kết thúc), khi
 *   trước đó không nội bộ HOẶC lô vừa lấy mất yếu tố email:
 *   - hạn NULL → câu ân hạn 14 ngày (câu chỉ đặt khi cột còn NULL);
 *   - hạn đã qua → kết thúc MỌI phiên của tài khoản (lý do 'bi_go', người làm = người đổi quyền) + nhật ký session_revoked (khuôn của POST /api/sessions/:id/revoke:
 *     câu nhật ký ngay sau câu kết thúc, `changes() > 0`) — không gia hạn (kẽ hở gia hạn vô hạn đã bịt ở Phần B);
 *   - hạn còn → không làm gì.
 * - Vòng sửa 1 (an ninh): lô vừa kết thúc yếu tố email ⇒ trong CÙNG lô thu hồi MỌI máy được tin ('tat_hai_lop') và kết thúc MỌI phiên ('bi_go') + nhật ký
 *   session_revoked — không tách được máy tin / phiên nào sinh từ mã email, nên thu hồi toàn bộ (câu ân hạn nếu có vẫn đặt; phiên không kết thúc hai lần).
 * `ketThucPhien` để route đóng Bảng tin + tắt thông báo của tài khoản. Câu CHƯA chạy; người gọi đặt TRƯỚC câu phiên của exemptionChangeStatements (ketQua đọc vị
 * trí cuối lô). Lô có câu chốt (gỡ ADMIN): người gọi chỉ chạy các câu này ở lô thứ hai, sau khi câu chốt thắng.
 */
async function haiLopSauDoiQuyen(
  db: D1Database, t: Pick<StaffAccount, "id" | "permissions">, next: readonly PermissionCode[], at: string, adminId: string,
): Promise<{ statements: D1PreparedStatement[]; ketThucPhien: boolean }> {
  const boEmail = !allowedFactors(next).includes("EMAIL");
  // Nhanh: không mất email, không chuyển bên ngoài → nội bộ ⇒ không đọc gì thêm.
  if (!boEmail && (isInternal(t.permissions) || !isInternal(next))) return { statements: [], ketThucPhien: false };
  const [song, han] = await Promise.all([yeuToSong(db, t.id), mfaDeadlinesOf(db, t.id)]);
  const vuaMatEmail = boEmail && song.some((f) => f.kind === "EMAIL");
  const conSauLo = song.some((f) => !(vuaMatEmail && f.kind === "EMAIL"));
  const kq = mfaSauDoiQuyen(t.permissions, next, conSauLo, vuaMatEmail, han.graceUntil, Date.parse(at));
  const anHan = kq.anHan ? [mfaGraceIfNullStatement(db, t.id, kq.anHan)] : [];
  if (vuaMatEmail) {
    return {
      statements: [
        factorEndKindStatement(db, t.id, "EMAIL", at, adminId),
        adminAudit(db, adminId, "mfa_removed", t.id, "EMAIL — quyền mới chỉ dùng ứng dụng xác thực", "changes() > 0"),
        trustedRevokeOnEmailLossStatement(db, t.id, at, adminId),
        endAllSessionsStatement(db, t.id, "bi_go", at, adminId),
        adminAudit(db, adminId, "session_revoked", t.id, "mọi máy đang đăng nhập và máy được tin — quyền mới không dùng được email", "changes() > 0"),
        ...anHan,
      ],
      ketThucPhien: true,
    };
  }
  if (kq.anHan) return { statements: anHan, ketThucPhien: false };
  if (!kq.ketThucPhien) return { statements: [], ketThucPhien: false };
  return {
    statements: [
      endAllSessionsStatement(db, t.id, "bi_go", at, adminId),
      adminAudit(db, adminId, "session_revoked", t.id, "mọi máy đang đăng nhập — lên quyền nội bộ khi chưa bật bảo mật hai lớp và đã hết ân hạn", "changes() > 0"),
    ],
    ketThucPhien: true,
  };
}


// ---- «Quyền xoá» THEO VAI TRÒ (ADR-0240): số liệu hiển thị, kế hoạch dùng CHUNG cho xem trước (L3) và lưu (L2) --------------------------------------------------------------
/** Nguồn «Quyền xoá» của từng người giữ mã: có dòng «Cộng thêm» ⇒ cấp riêng; nhờ quyền gốc đang bật (có vai, không Toàn quyền) ⇒ theo vai trò; còn lại (cấp tay kiểu cũ) ⇒ cấp riêng. */
function nguonQuyenXoaTheoId(staff: readonly StaffAccount[], roles: ReadonlyMap<string, RoleCode[]>, cs: ChinhSachQuyenXoa, capRieng: ReadonlySet<string>): Map<string, "vai_tro" | "cap_rieng" | null> {
  return new Map(staff.map((s) => {
    if (!s.permissions.includes("DATA_TRASH")) return [s.id, null] as const;
    if (capRieng.has(s.id)) return [s.id, "cap_rieng"] as const;
    const nhoVai = (roles.get(s.id) ?? []).length > 0 && !s.permissions.includes("SUPER_ADMIN") && GOC_QUYEN_XOA_THU_TU.some((g) => cs[g] && s.permissions.includes(g));
    return [s.id, nhoVai ? "vai_tro" : "cap_rieng"] as const;
  }));
}
/** Ba dòng sau khi lưu (đọc lại từ CSDL). Route chỉ Toàn quyền gọi nên `nguoiDoi` luôn trả. */
async function dongSauKhiLuu(db: D1Database): Promise<QuyenXoaTheoVaiDong[]> {
  const [cs, capRieng, staff] = await Promise.all([docChinhSachQuyenXoa(db), docNguoiCapRiengQuyenXoa(db), listStaffAccountsConSong(db)]);
  return dongQuyenXoaTheoVai(cs.hang, staff, nguonQuyenXoaTheoId(staff, await accountRoleCodes(db, staff), cs.chinhSach, capRieng), true);
}
/** Ba dòng công tắc cho màn Quản lý tài khoản. `nguoiDoi` chỉ cho Toàn quyền (người đổi là Toàn quyền — vai ẩn, ADR-0042). */
function dongQuyenXoaTheoVai(
  hang: readonly { goc: GocQuyenXoa; bat: boolean; luc: string | null; nguoi: string | null }[],
  staff: readonly StaffAccount[],
  nguon: ReadonlyMap<string, "vai_tro" | "cap_rieng" | null>,
  chiChoToanQuyen: boolean,
): QuyenXoaTheoVaiDong[] {
  return hang.map((h) => ({
    goc: h.goc, bat: h.bat, luc: h.luc, nguoiDoi: chiChoToanQuyen ? h.nguoi : null,
    soNguoiNhoVaiTro: h.bat ? staff.filter((s) => nguon.get(s.id) === "vai_tro" && s.permissions.includes(h.goc)).length : 0,
  }));
}
const tiepTheoQuyenXoa = (t: TaiKhoanCongTac, them: boolean): PermissionCode[] => PERMISSION_CODES.filter((p) => (p === "DATA_TRASH" ? them : t.permissions.includes(p)));
const NOT_QUYEN_XOA_THEO_VAI = () => error(403, "forbidden", "Việc này chỉ người phụ trách hệ thống làm được.");
const gocQuyenXoaTuDauVao = (v: unknown): GocQuyenXoa | null => (GOC_QUYEN_XOA_THU_TU as readonly unknown[]).includes(v) ? (v as GocQuyenXoa) : null;

/**
 * Kế hoạch đổi MỘT công tắc (L2 và L3 gọi CÙNG hàm — xem trước và lưu không thể lệch nhau): đọc chính sách + mọi tài khoản được chọn (câu chọn dùng chung, kể cả đang ngưng), tính L1 trước / sau,
 * dựng câu cho từng người mất / có thêm mã, rồi `haiLopSauDoiQuyen` cho người đổi quyền (đếm số người bị đăng xuất từ chính kết quả đó). Không ghi gì.
 */
async function lapKeHoachCongTac(db: D1Database, goc: GocQuyenXoa, bat: boolean, adminId: string, at: string) {
  const dv = await docDauVaoDoiCongTac(db);
  const moi: ChinhSachQuyenXoa = { ...dv.chinhSach, [goc]: bat };
  const { coThem, matDi } = tinhDoiCongTac(dv.taiKhoan, dv.chinhSach, moi);
  const theoNguoi = [...coThem.map((t) => ({ t, them: true })), ...matDi.map((t) => ({ t, them: false }))];
  const haiLop = new Map<string, { statements: D1PreparedStatement[]; ketThucPhien: boolean }>();
  for (const { t, them } of theoNguoi) haiLop.set(t.id, await haiLopSauDoiQuyen(db, { id: t.id, permissions: t.permissions }, tiepTheoQuyenXoa(t, them), at, adminId));
  const so: QuyenXoaTheoVaiSo = {
    coThem: coThem.length, matDi: matDi.length, dangXuat: [...haiLop.values()].filter((h) => h.ketThucPhien).length,
    kieuCu: await demTaiKhoanKieuCuGiuQuyen(db, goc), ngung: theoNguoi.filter((x) => !x.t.active).length,
  };
  return { dv, moi, theoNguoi, haiLop, so, khongDoi: dv.chinhSach[goc] === bat };
}

/** Route "staff" luôn có mã phiên (router đọc từ sổ phiên — ADR-0075); thiếu là bất thường → coi như chưa đăng nhập, không cấp lại cookie. */
const NO_SESSION = () => error(401, "unauthenticated", "Chưa đăng nhập hoặc đã hết hạn đăng nhập.");

/**
 * ADR-0264 Đ2 mục 4, 6: gốc lắp ráp ghép lô «xoá / khôi phục phiếu đăng ký đã có tài khoản» từ ĐÚNG lô Xoá / Khôi phục tài khoản (dang-ky không import accounts). Hai hàm của tệp
 * này (`haiLopSauDoiQuyen`, `loiChotQuyenXoa`) đi kèm như ở route khôi phục.
 */
export const dungLoXoaTaiKhoanChoGoc = (db: D1Database, nguon: NguonXoaTaiKhoan, actor: StaffProfile, id: string, v: { at: string; lyDo: string | null; lyDoNhatKy: string }) =>
  dungLoXoaTaiKhoan(db, nguon, actor, id, v);
export const dungLoKhoiPhucTaiKhoanChoGoc = (
  db: D1Database, cauHoSoRa: (partyId: string, v: { at: string; by: string; lyDo: string }) => D1PreparedStatement | null, actorId: string, id: string, v: { at: string; lyDo: string },
) => dungLoKhoiPhucTaiKhoan(db, { haiLopSauDoiQuyen, loiChotQuyenXoa }, cauHoSoRa, actorId, id, v);
export type { NguonXoaTaiKhoan };

export const accountsModule: AppModule = {
  name: "accounts",
  routes: [
    // ADR-0238 Phần 2 (Task 3): «Thùng rác», «Xoá», «Khôi phục» tài khoản (cùng hồ sơ gắn kèm) — ĐẦU mảng, trước mọi route `/api/staff/:id…` (thung-rac-route.ts).
    ...thungRacTaiKhoanRoutes({ haiLopSauDoiQuyen, loiChotQuyenXoa }),
    // ADR-0263: «Quên mã PIN» — hai route CÔNG KHAI (thân ở quen-ma-pin-route.ts); lô đặt PIN có dòng nhật ký nên ở accounts. Không cấp phiên, không vé (mục miễn congKhai).
    route("POST", "/api/auth/quen-pin/gui-ma", "public", async (ctx) => {
      return guiMaQuenPinRoute(ctx);
    }),
    route("POST", "/api/auth/quen-pin/dat-pin", "public", async (ctx) => {
      const kq = await datPinQuenPinRoute(ctx);
      if (kq.staffId) ctx.dongBangTin({ staffId: kq.staffId, tatThongBao: true }); // BẢNG TIN (KN-2): PIN vừa đổi — đóng kết nối cũ của tài khoản
      return kq.res;
    }),
    // ---- Đổi PIN của chính mình -------------------------------------------------
    route("POST", "/api/account/change-pin", "staff", async ({ request, env, staff, sessionId, dongBangTin }) => {
      if (!sessionId) return NO_SESSION();
      const body = await readJson(request);
      const currentPin = body?.currentPin;
      if (!isValidPin(currentPin)) return error(400, "invalid_input", "Cần nhập PIN hiện tại (6 số).");
      const problem = validateNewPin(body?.newPin, currentPin);
      if (problem) return error(400, "invalid_input", problem);
      // Cùng bộ đếm chống dò với đăng nhập: đổi PIN không được thành đường vòng để dò PIN hiện tại.
      const check = await verifyPinThrottled(request, env, staff.phone, currentPin);
      if (!check.ok) return check.response.status === 401 ? error(403, "invalid_credentials", "PIN hiện tại không đúng.") : check.response;
      const now = Date.now(); // MỘT mốc: credentials_changed_at = now, at = ISO của now (last_seen_at của phiên giữ lại), cookie cấp lại cũng mốc now
      const at = new Date(now).toISOString();
      await env.DB.batch([
        await setPinStatement(env.DB, staff.id, body!.newPin as string, now),
        auditStatement(env.DB, { staffId: staff.id, action: "pin_changed", at, targetType: "staff", targetId: staff.id }),
        endOtherSessionsStatement(env.DB, staff.id, sessionId, "doi_pin", at, staff.id), // ADR-0075 điều 5: máy khác bị đăng xuất trong cùng lô
        markSessionReissuedStatement(env.DB, sessionId, at, staff.id),
        trustedRevokeOnPinStatement(env.DB, staff.id, "doi_pin", at, staff.id), // đặc tả hai lớp §6.3: mọi máy được tin bị thu hồi
        ...(await unlockLoginStatements(env, staff)), // ADR-0259 Đ3: đổi PIN gỡ khoá theo số, theo email đăng nhập và lớp hai (hàm dùng chung)
      ]);
      // BẢNG TIN (KN-2): PIN vừa đổi — đóng các kết nối cũ của chính tài khoản này (thiết bị khác sẽ phải đăng nhập lại rồi mới nối lại được).
      dongBangTin({ staffId: staff.id, tatThongBao: true });
      // Phiên khác đã kết thúc trong lô (credentials_changed_at giữ làm lưới); cấp lại cookie cho phiên đang dùng (giữ mã phiên — ADR-0075 điều 5) để thiết bị này không phải đăng nhập lại.
      return json({ ok: true }, 200, { "set-cookie": await reissueSessionCookie(request, env, staff.id, sessionId, now) });
    }),

    // ---- Email đăng nhập của chính mình (ADR-0259 Đ1–Đ4) ------------------------------------------------------
    // Bước 1: PIN TRƯỚC (bộ chống dò PIN — sai không gửi thư, lượt sai tính như đăng nhập) → dạng email → trùng email đang dùng của mình → auth phát mã + gửi thư (ba trần, ngoài vé).
    // Trả CÙNG một phản hồi kể cả khi địa chỉ đã thuộc tài khoản khác (Đ2.1 — không tra). Không lô ghi mang vé.
    route("POST", "/api/account/email-dang-nhap/gui-ma", "staff", async ({ request, env, staff }) => {
      const body = await readJson(request);
      if (!isValidPin(body?.pin)) return error(400, "invalid_input", "Cần nhập email và mã PIN hiện tại (6 số)."); // chữ chờ chủ chọn
      const check = await verifyPinThrottled(request, env, staff.phone, body!.pin as string);
      if (!check.ok) return check.response.status === 401 ? error(401, "invalid_pin", "PIN hiện tại không đúng.") : check.response;
      const email = chuanHoaEmailMoi(body?.email);
      if (!email) return EMAIL_DN_SAI_DANG();
      if (email === (await emailDangNhapCuaTaiKhoan(env.DB, staff.id))) return EMAIL_DN_TRUNG_MINH();
      const chan = phanHoiGuiMaEmailDangNhap(await guiMaEmailDangNhap(env, staff.id, email));
      if (chan) return chan;
      return json({ sent: true } satisfies EmailDangNhapGuiMaResponse);
    }),

    // Bước 2: auth kiểm và TIÊU mã (ngoài vé — cách (b), phán quyết R1) → MỘT lô {câu đặt cột của staff, nhật ký «thêm»/«đổi» không địa chỉ, gỡ khoá chống dò theo địa chỉ mới (R4)}.
    // Trùng tài khoản khác ⇒ chỉ mục làm lô hỏng ⇒ 409 (mã đã tiêu, cột không đổi). Có email cũ ⇒ thư báo tới email cũ SAU lô (waitUntil, hỏng không làm hỏng lệnh — Đ4).
    route("POST", "/api/account/email-dang-nhap/xac-nhan", "staff", async ({ request, env, staff, exec }) => {
      const body = await readJson(request);
      const email = chuanHoaEmailMoi(body?.email);
      const code = typeof body?.code === "string" ? body.code.trim().slice(0, 32) : "";
      if (!email || !code) return error(400, "invalid_input", "Cần địa chỉ email và mã 6 số trong thư."); // chữ chờ chủ chọn
      const cu = await emailDangNhapCuaTaiKhoan(env.DB, staff.id);
      if (email === cu) return EMAIL_DN_TRUNG_MINH();
      const chan = phanHoiKiemMaEmailDangNhap(await kiemMaEmailDangNhap(env, staff.id, code, email));
      if (chan) return chan;
      const at = new Date().toISOString();
      try {
        await env.DB.batch([
          ...datEmailDangNhapStatements(env.DB, staff.id, email),
          auditStatement(env.DB, { staffId: staff.id, action: "login_email_set", at, targetType: "staff", targetId: staff.id, detail: cu ? "đổi" : "thêm" }),
          ...(await goKhoaDangNhapTheoEmailStatements(env, email)),
        ]);
      } catch (e) {
        if (isLoginEmailTaken(e)) return LOGIN_EMAIL_TAKEN();
        throw e;
      }
      if (cu) guiThuBaoDoiEmailDangNhap(env, exec, cu);
      return json({ loginEmail: email } satisfies EmailDangNhapXacNhanResponse);
    }),

    // ---- Đăng nhập bằng Face ID (passkey, ADR-0016) — của chính mình ------------------------------------------
    // Bật: nhập lại PIN (điều 2a, cùng bộ chống dò của đăng nhập) → thách thức "register" → trình duyệt tạo khoá → kiểm → lưu + nhật ký.
    route("POST", "/api/account/passkeys/options", "staff", async ({ request, env, staff }) => {
      const rp = passkeyRp(env);
      if (!rp) return PASSKEY_ERRORS.off();
      const pin = (await readJson(request))?.pin;
      if (!isValidPin(pin)) return error(400, "invalid_input", "Cần nhập PIN hiện tại (6 số).");
      const check = await verifyPinThrottled(request, env, staff.phone, pin);
      if (!check.ok) return check.response.status === 401 ? error(403, "invalid_credentials", "PIN không đúng.") : check.response;
      const [keys, handle] = await Promise.all([listActivePasskeys(env.DB, staff.id), firstUserHandle(env.DB, staff.id)]);
      const userHandle = handle ?? toBase64Url(crypto.getRandomValues(new Uint8Array(16)));
      const { challenge, cookie } = await issuePasskeyChallenge(request, env, "register", staff.id, userHandle);
      const name = staff.fullName.trim() || "Tài khoản Tour Đảo"; // KHÔNG dùng SĐT (ADR-0016 điều 8)
      return json(
        {
          publicKey: {
            challenge,
            rp: { id: rp.rpId, name: "Island Booking System" }, // tên app hiện trong hộp thoại Face ID; rpId (miền) KHÔNG đổi nên khoá đã bật vẫn dùng được
            user: { id: userHandle, name, displayName: name },
            pubKeyCredParams: [{ type: "public-key", alg: -7 }, { type: "public-key", alg: -257 }],
            timeout: 120_000,
            attestation: "none",
            authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "required" },
            excludeCredentials: keys.map((k) => ({ type: "public-key" as const, id: k.credential_id })),
          },
        } satisfies PasskeyCreationOptionsResponse,
        200,
        { "set-cookie": cookie },
      );
    }),

    route("POST", "/api/account/passkeys", "staff", async ({ request, env, staff }) => {
      const rp = passkeyRp(env);
      if (!rp) return PASSKEY_ERRORS.off();
      const credential = (await readJson(request))?.credential;
      const ch = await readPasskeyChallenge(request, env, "register", staff.id);
      if (!ch?.extra) return PASSKEY_ERRORS.expired();
      let reg;
      try {
        reg = await verifyRegistration(rp, ch.challenge, credential);
      } catch (e) {
        logPasskeyRejected(e);
        return PASSKEY_ERRORS.registerInvalid();
      }
      const at = new Date().toISOString();
      const id = crypto.randomUUID();
      const label = deviceLabel(request.headers.get("user-agent"));
      try {
        await env.DB.batch([
          insertPasskeyStatement(env.DB, { id, staffId: staff.id, ...reg, userHandle: ch.extra, label, at }),
          auditStatement(env.DB, { staffId: staff.id, action: "passkey_added", at, targetType: "staff", targetId: staff.id }),
        ]);
      } catch (e) {
        if (isPasskeyTaken(e)) return PASSKEY_ERRORS.exists();
        throw e;
      }
      const res = json({ passkey: { id, label, createdAt: at, lastUsedAt: null } } satisfies PasskeyResponse, 201, { location: "/account" });
      res.headers.append("set-cookie", clearChallengeCookie(request));
      return res;
    }),

    // Đặc tả §2.3: Face ID TẮT ⇒ MỌI route passkey trả 503, kể cả xem danh sách và gỡ (đặt lại PIN do quản trị viên vẫn gỡ hết Face ID).
    route("GET", "/api/account/passkeys", "staff", async ({ env, staff }) => {
      if (!passkeyRp(env)) return PASSKEY_ERRORS.off();
      return json({ passkeys: (await listActivePasskeys(env.DB, staff.id)).map(toPasskeyDto) } satisfies PasskeyListResponse);
    }),

    // Gỡ = đóng hiệu lực + đăng xuất mọi máy khác (điều 6); máy đang thao tác nhận phiên mới cùng mốc `now`.
    route("POST", "/api/account/passkeys/remove-all", "staff", async ({ request, env, staff, sessionId, dongBangTin }) => {
      if (!passkeyRp(env)) return PASSKEY_ERRORS.off();
      if (!sessionId) return NO_SESSION();
      // Ruling điều phối (Task 5): không còn Face ID nào thì không có gì đổi — KHÔNG kết thúc phiên khác (bản ghi "Đã gỡ Face ID" sẽ sai). Đếm TRƯỚC lô.
      const coKhoa = (await listActivePasskeys(env.DB, staff.id)).length > 0;
      const now = Date.now();
      const at = new Date(now).toISOString();
      const [revoked] = await env.DB.batch([
        revokeAllPasskeysStatement(env.DB, staff.id, at, staff.id),
        touchCredentialsStatement(env.DB, staff.id, now, true),
        auditStatement(env.DB, { staffId: staff.id, action: "passkey_removed", at, targetType: "staff", targetId: staff.id, detail: "gỡ tất cả" }, "changes() > 0"),
        // ADR-0075 điều 5: CUỐI lô (không chen vào chuỗi changes() ở trên); chỉ khi có khoá để gỡ.
        ...(coKhoa ? [endOtherSessionsStatement(env.DB, staff.id, sessionId, "doi_face_id", at, staff.id), markSessionReissuedStatement(env.DB, sessionId, at, staff.id)] : []),
      ]);
      const removed = revoked!.meta.changes ?? 0;
      // BẢNG TIN (KN-2): có khoá bị gỡ thì phiên khác vừa kết thúc trong lô — đóng kết nối cũ (giữ hành vi cũ: gọi cả khi không gỡ được khoá nào).
      dongBangTin({ staffId: staff.id, tatThongBao: true });
      return json({ removed }, 200, removed > 0 ? { "set-cookie": await reissueSessionCookie(request, env, staff.id, sessionId, now) } : {});
    }),

    route("DELETE", "/api/account/passkeys/:id", "staff", async ({ request, env, staff, sessionId, params, dongBangTin }) => {
      if (!passkeyRp(env)) return PASSKEY_ERRORS.off();
      if (!sessionId) return NO_SESSION();
      const id = params.id!;
      if (!UUID_RE.test(id)) return error(404, "not_found", "Không tìm thấy Face ID này.");
      // Kiểm TRƯỚC lô: mã khoá sai / không phải của mình không được đăng xuất máy khác (lô dưới kết thúc phiên khác vô điều kiện).
      if (!(await listActivePasskeys(env.DB, staff.id)).some((k) => k.id === id)) return error(404, "not_found", "Không tìm thấy Face ID này.");
      const now = Date.now();
      const at = new Date(now).toISOString();
      const [revoked] = await env.DB.batch([
        revokePasskeyStatement(env.DB, id, staff.id, at, staff.id),
        touchCredentialsStatement(env.DB, staff.id, now, true),
        auditStatement(env.DB, { staffId: staff.id, action: "passkey_removed", at, targetType: "staff", targetId: staff.id }, "changes() > 0"),
        // ADR-0075 điều 5 — CUỐI lô (không chen vào chuỗi changes() ở trên).
        endOtherSessionsStatement(env.DB, staff.id, sessionId, "doi_face_id", at, staff.id),
        markSessionReissuedStatement(env.DB, sessionId, at, staff.id),
      ]);
      if ((revoked!.meta.changes ?? 0) === 0) return error(404, "not_found", "Không tìm thấy Face ID này.");
      dongBangTin({ staffId: staff.id, tatThongBao: true }); // BẢNG TIN (KN-2): gỡ thành công — đóng kết nối cũ.
      return json({ ok: true }, 200, { "set-cookie": await reissueSessionCookie(request, env, staff.id, sessionId, now) });
    }),

    // Đặt PIN mới bằng Face ID, không cần PIN cũ (điều 2b): bắt buộc MỘT lần ký passkey mới với thách thức "pin" riêng — phiên đang mở là không đủ.
    route("POST", "/api/account/pin-by-passkey/options", "staff", async ({ request, env, staff }) => {
      const rp = passkeyRp(env);
      if (!rp) return PASSKEY_ERRORS.off();
      const limited = await limitChallenge(request, env);
      if (limited) return limited;
      const keys = await listActivePasskeys(env.DB, staff.id);
      if (keys.length === 0) return PASSKEY_ERRORS.none();
      const { challenge, cookie } = await issuePasskeyChallenge(request, env, "pin", staff.id);
      return json(
        { publicKey: { challenge, rpId: rp.rpId, timeout: 120_000, userVerification: "required", allowCredentials: keys.map((k) => ({ type: "public-key" as const, id: k.credential_id })) } } satisfies PasskeyRequestOptionsResponse,
        200,
        { "set-cookie": cookie },
      );
    }),

    route("POST", "/api/account/pin-by-passkey", "staff", async ({ request, env, staff, sessionId, dongBangTin }) => {
      const rp = passkeyRp(env);
      if (!rp) return PASSKEY_ERRORS.off();
      if (!sessionId) return NO_SESSION();
      const body = await readJson(request);
      const problem = validateFreshPin(body?.newPin);
      if (problem) return error(400, "invalid_input", problem);
      const ch = await readPasskeyChallenge(request, env, "pin", staff.id);
      if (!ch) return PASSKEY_ERRORS.expired();
      const checked = await checkPasskeyAssertion(env, rp, ch, body?.credential, staff.id);
      if (!checked.ok) return checked.response;
      const now = Date.now();
      const at = new Date(now).toISOString();
      await env.DB.batch([
        await setPinStatement(env.DB, staff.id, body!.newPin as string, now),
        auditStatement(env.DB, { staffId: staff.id, action: "pin_set_by_passkey", at, targetType: "staff", targetId: staff.id }),
        endOtherSessionsStatement(env.DB, staff.id, sessionId, "doi_pin", at, staff.id), // ADR-0075 điều 5
        markSessionReissuedStatement(env.DB, sessionId, at, staff.id),
        trustedRevokeOnPinStatement(env.DB, staff.id, "doi_pin", at, staff.id), // đặc tả hai lớp §6.3
      ]);
      await env.DB.batch(await unlockLoginStatements(env, staff)); // chủ quyết 2026-09-23: có PIN mới thì gỡ khoá "sai PIN quá nhiều", như admin reset-pin (ADR-0259 Đ3: số, email, lớp hai)
      dongBangTin({ staffId: staff.id, tatThongBao: true }); // BẢNG TIN (KN-2): PIN vừa đổi.
      const res = json({ ok: true }, 200, { "set-cookie": await reissueSessionCookie(request, env, staff.id, sessionId, now) });
      res.headers.append("set-cookie", clearChallengeCookie(request));
      return res;
    }),

    // ---- «Quyền xoá» THEO VAI TRÒ (ADR-0240 L2, L3). ĐẶT TRƯỚC mọi route `/api/staff/:id…` để `:id` không nuốt đường dẫn (bài src/modules/accounts/quyen-xoa-theo-vai-route.test.ts kiểm). Cổng `admin`; ô
    // `admin.manage.superadmin` (chỉ Toàn quyền) kiểm trong thân — Quản trị, Nhân sự: 403, không dòng nào đổi. ----
    // ---- CHUYỂN TÀI KHOẢN GỐC (ADR-0270 Đ3). ĐẶT TRƯỚC mọi route `/api/staff/:id…`. Cổng `admin`; trong thân: ô `admin.manage.superadmin` VÀ người gọi phải LÀ tài khoản gốc.
    // Tài khoản mới: khác mình, đang hoạt động, đang giữ Quản trị hệ thống, không ở Thùng rác. MỘT lô: câu CHÈN dòng gốc mới (bảng chỉ-thêm; chỉ thắng khi gốc vẫn là người gọi)
    // + nhật ký có điều kiện. Trigger goc_chi_goc_chuyen kiểm lại mọi điều trên ở CSDL. Sau khi chuyển, tài khoản cũ vẫn giữ quyền nhưng hết được bảo vệ. ----
    route("POST", "/api/staff/tai-khoan-goc", "admin", async (ctx) => {
      const { env, staff: admin } = ctx;
      if (!can(admin, "admin.manage.superadmin")) return NOT_ACTING_ROLE();
      const db = env.DB;
      if ((await docTaiKhoanGoc(db)) !== admin.id) return CHI_GOC_DOI();
      const body = (await readJson(ctx.request)) as Partial<DoiTaiKhoanGocRequest> | null;
      const id = typeof body?.staffId === "string" && UUID_RE.test(body.staffId) ? body.staffId : null;
      if (!id) return error(400, "invalid_input", "Chọn tài khoản sẽ làm tài khoản gốc.");
      const xoa = await ctx.chanGhiTaiKhoanDaXoa(id); // tài khoản nhận đang ở dữ liệu đã xoá ⇒ 410 (trigger xoa_tk_stf_tai_khoan_goc là lưới cuối)
      if (xoa) return xoa;
      const t = await getStaffAccount(db, id);
      if (!t) return NOT_FOUND();
      if (t.id === admin.id || !t.active || !t.permissions.includes("SUPER_ADMIN")) return GOC_MOI_SAI();
      const at = new Date().toISOString();
      let kq: D1Result[];
      try {
        kq = await db.batch([chuyenTaiKhoanGocStatement(db, t.id, admin.id, at), adminAudit(db, admin.id, "root_account_changed", t.id, undefined, "changes() > 0")]);
      } catch (e) {
        if (e instanceof Error && /goc: doi_sai|da_xoa:/.test(e.message)) return GOC_MOI_SAI(); // tài khoản mới vừa bị ngưng / gỡ quyền / xoá chen giữa
        throw e;
      }
      if ((kq[0]!.meta.changes ?? 0) === 0) return CHI_GOC_DOI(); // gốc vừa được chuyển ở một máy khác của chính người này
      return json({ taiKhoanGoc: t.id } satisfies DoiTaiKhoanGocResponse);
    }),

    // ---- CẤP / GỠ QUYỀN QUẢN TRỊ HỆ THỐNG (ADR-0270 Đ2): MỘT lệnh có nghĩa — `{ giu: true }` cấp, `{ giu: false }` gỡ. Cổng `admin`; thân hỏi ô `admin.manage.superadmin`.
    // Máy chủ tự đọc trạng thái vai trò của tài khoản, dựng thân đổi quyền bằng phần thuần cuaCap / cuaGo, rồi GỌI ĐÚNG hàm xử lý của cửa đổi vai trò hoặc cửa quyền kiểu cũ
    // (cùng một `ctx`, chỉ thay thân yêu cầu) — nên mọi luật cũ (LC-4, «còn ít nhất một», «không tự đổi quyền của mình», tài khoản gốc, phiên, lớp hai, nhật ký) chạy NGUYÊN,
    // không chép lại. Lệnh này KHÔNG tự ghi gì: lô ghi duy nhất là lô của cửa được gọi. Đã ở trạng thái muốn có ⇒ 200, không ghi. ----
    route("POST", "/api/staff/:id/quan-tri-he-thong", "admin", async (ctx) => {
      const { env, staff: admin } = ctx;
      if (!can(admin, "admin.manage.superadmin")) return NOT_ACTING_ROLE();
      const t = await target(ctx);
      if (!t) return NOT_FOUND();
      const xoa = await ctx.chanGhiTaiKhoanDaXoa(t.id);
      if (xoa) return xoa;
      const body = (await readJson(ctx.request)) as Partial<QuanTriHeThongRequest> | null;
      if (typeof body?.giu !== "boolean") return error(400, "invalid_input", "Thiếu lựa chọn cấp hay gỡ quyền.");
      if (giuQuanTriHeThong(t) === body.giu) return json({ staff: await one(env.DB, t.id) } satisfies StaffResponse);
      const state = await getAccountRoleState(env.DB, t, vnToday(new Date()));
      const chinhRieng = state && state.roles.length > 0 ? { roles: state.roles, adds: state.adds, removes: state.removes, reason: state.reason } : null;
      const xet = { permissions: t.permissions, roles: chinhRieng?.roles ?? [], active: t.active, chuaKichHoat: await ctx.chuaKichHoat(t.id) };
      if (body.giu && !capDuocCho(xet)) return CAP_KHONG_HOP_LE();
      const c = body.giu ? cuaCap(xet, chinhRieng) : cuaGo(xet, chinhRieng);
      if (c.cua === "mo_sua") return QUYEN_NHO_VAI_TRO();
      const duong = c.cua === "vai_tro" ? "/api/staff/:id/roles" : "/api/staff/:id/permissions";
      const cua = accountsModule.routes.find((r) => r.method === "PUT" && r.path === duong)!;
      return cua.handler({ ...ctx, request: new Request(ctx.request.url, { method: "PUT", headers: ctx.request.headers, body: JSON.stringify(c.body) }) });
    }),

    route("GET", "/api/staff/quyen-xoa-theo-vai/xem-truoc", "admin", async ({ env, url, staff }) => {
      if (!can(staff, "admin.manage.superadmin")) return NOT_QUYEN_XOA_THEO_VAI();
      const goc = gocQuyenXoaTuDauVao(url.searchParams.get("vaiTro"));
      const bat = url.searchParams.get("bat");
      if (!goc || (bat !== "0" && bat !== "1")) return error(400, "invalid_input", "Chọn vai trò và trạng thái bật hoặc tắt.");
      const kh = await lapKeHoachCongTac(env.DB, goc, bat === "1", staff.id, new Date().toISOString());
      return json({ vaiTro: goc, bat: bat === "1", khongDoi: kh.khongDoi, ...kh.so } satisfies QuyenXoaTheoVaiXemTruoc);
    }),

    route("PUT", "/api/staff/quyen-xoa-theo-vai", "admin", async (ctx) => {
      const { env, staff: admin } = ctx;
      if (!can(admin, "admin.manage.superadmin")) return NOT_QUYEN_XOA_THEO_VAI();
      const body = (await readJson(ctx.request)) as Partial<QuyenXoaTheoVaiRequest> | null;
      const goc = gocQuyenXoaTuDauVao(body?.vaiTro);
      const xem = body?.xemTruoc as Record<string, unknown> | undefined;
      const khoaSo = ["coThem", "matDi", "dangXuat", "kieuCu", "ngung"] as const;
      if (!goc || typeof body?.bat !== "boolean" || !xem || !khoaSo.every((k) => Number.isInteger(xem[k]))) return error(400, "invalid_input", "Thiếu vai trò, trạng thái hoặc các con số đã xem trước.");
      const db = env.DB;
      const at = new Date().toISOString(); // MỘT mốc cho dòng chính sách, quyền, nhật ký
      const kh = await lapKeHoachCongTac(db, goc, body.bat, admin.id, at);
      if (kh.khongDoi) return json({ ...kh.so, rows: await dongSauKhiLuu(db), daDoi: false } satisfies QuyenXoaTheoVaiResponse); // đã ở trạng thái đó: không ghi, không nhật ký
      if (khoaSo.some((k) => xem[k] !== kh.so[k])) return error(409, "xem_truoc_da_doi", "Dữ liệu vừa đổi so với lúc xem trước — xem lại các con số rồi xác nhận lại.");
      const stm = doiCongTacStatements(db, {
        goc, bat: body.bat, dauVan: kh.dv.dauVan, at, by: admin.id,
        theoNguoi: kh.theoNguoi.map((x) => ({ id: x.t.id, permissions: x.t.permissions, them: x.them })),
      });
      const chiTiet = `${PERMISSION_LABEL[goc]}: ${body.bat ? "bật" : "tắt"}; thêm ${kh.so.coThem}, bớt ${kh.so.matDi}, đăng xuất ${kh.so.dangXuat}`; // KHÔNG tên, SĐT
      try {
        await db.batch([
          stm.chot, stm.chinhSach,
          ...kh.theoNguoi.flatMap((x) => [...(stm.quyen.get(x.t.id) ?? []), ...(kh.haiLop.get(x.t.id)?.statements ?? [])]),
          auditStatement(db, { staffId: admin.id, action: "role_grant_policy_changed", at, targetType: "staff", detail: chiTiet }),
        ]);
      } catch (e) {
        const chot = loiChotQuyenXoa(e);
        if (chot) return chot;
        throw e;
      }
      // L7: mỗi yêu cầu đọc lại quyền từ CSDL ⇒ người mất quyền bị từ chối ở lần bấm kế tiếp. Đóng Bảng tin của người đổi quyền; người bị đăng xuất vì mất mã email thì tắt cả thông báo.
      for (const x of kh.theoNguoi) {
        if (kh.haiLop.get(x.t.id)?.ketThucPhien === true) ctx.dongBangTin({ staffId: x.t.id, tatThongBao: true });
        else ctx.dongBangTin({ staffId: x.t.id, tatThongBao: false });
      }
      return json({ ...kh.so, rows: await dongSauKhiLuu(db), daDoi: true } satisfies QuyenXoaTheoVaiResponse);
    }),

    // ---- Danh sách / tạo thủ công ------------------------------------------------
    route("GET", "/api/staff", "accounts", async ({ env, staff: admin, taiKhoanChuaKichHoat }) => {
      if (!can(admin, "account.view")) return NOT_ACCOUNT_VIEW();
      const [staff, locked, mfaLocked, passkeys, loaiYeuTo, anHan, tenVai] = await Promise.all([
        listStaffAccountsConSong(env.DB), lockedPhones(env.DB), lockedMfaStaffIds(env.DB), countActivePasskeys(env.DB), factorKindsByStaff(env.DB), mfaGraceTheoId(env.DB),
        tenVaiTaiKhoan(env.DB),
      ]);
      const roles = await accountRoleCodes(env.DB, staff);
      const dau = await dauXacMinhTaiKhoan(env.DB, staff.map((s) => s.partyId), vnToday(new Date())); // ADR-0210 Đ3: chỉ người giữ account.view (cổng ở trên)
      // ADR-0207 Đ7: tài khoản sinh từ phiếu đăng ký chưa đặt PIN hiện «Chưa kích hoạt» thay cho «Ngưng». MỘT truy vấn cho cả danh sách (hàm tiêm của gốc lắp ráp), không truy vấn theo dòng.
      const chuaKH = await taiKhoanChuaKichHoat();
      const coLienKet = await hoSoCoLienKetToChuc(env.DB, staff.map((s) => s.partyId)); // ADR-0213: tài khoản chỉ làm cho tổ chức (không vai riêng) không bị báo «chưa gán vai trò»
      const seesHidden = can(admin, "admin.manage.superadmin"); // ADR-0042: Toàn quyền là vai ẩn với người khác
      const [csQuyenXoa, capRieng] = await Promise.all([docChinhSachQuyenXoa(env.DB), docNguoiCapRiengQuyenXoa(env.DB)]); // ADR-0240: bốn công tắc (ADR-0264 Đ3) + người có dòng «Cộng thêm» «Quyền xoá»
      const nguonTheoId = nguonQuyenXoaTheoId(staff, roles, csQuyenXoa.chinhSach, capRieng); // tính trên quyền THẬT, trước khi che Toàn quyền
      // ADR-0090 đ2: cờ theo dòng tính trên quyền THẬT (trước khi che Toàn quyền thành Quản trị). Kế hoạch Task 6: nhãn hai lớp + cờ "tắt lớp hai được" cũng vậy.
      return json({
        staff: staff.map((s) => {
          const daBat = daBatHaiLop(s.permissions, loaiYeuTo.get(s.id) ?? []); // dòng EMAIL lệch của vai lớn không tính (Phần C Task 4)
          return {
            ...dto(s, locked, mfaLocked, passkeys, roles), quyenXoaNguon: nguonTheoId.get(s.id) ?? null, permissions: quyenHienThi(s.permissions, seesHidden), datLaiPinDuoc: datLaiPinDuocTheoDong(admin, s) && !chuaKH.has(s.id), // ADR-0207 Đ7: tài khoản chưa kích hoạt — máy chủ trả 409, cờ không mời bấm
            canResetMfa: tatHaiLopDuoc(admin, s) && !chuaKH.has(s.id), chuaKichHoat: !s.active && chuaKH.has(s.id), lamChoToChuc: (roles.get(s.id) ?? []).length === 0 && s.partyId !== null && coLienKet.has(s.partyId), dauXacMinh: s.partyId ? (dau.get(s.partyId) ?? null) : null, mfa: { enabled: daBat, graceUntil: daBat || !isInternal(s.permissions) ? null : (anHan.get(s.id) ?? null) },
          };
        }),
        tenVai, // Task 3b: tên hiện hành của mọi mã vai tài khoản (đổi tên loại đối tác Có sẵn ở màn Hoa hồng → màn này hiện tên mới)
        quyenXoaTheoVai: dongQuyenXoaTheoVai(csQuyenXoa.hang, staff, nguonTheoId, seesHidden),
        taiKhoanGoc: seesHidden ? await docTaiKhoanGoc(env.DB) : null, // ADR-0270: chỉ Toàn quyền biết ai là tài khoản gốc (ADR-0042: vai ẩn)
      } satisfies StaffListResponse);
    }),

    route("POST", "/api/staff", "accounts", async (ctx) => {
      const { request, env, staff: admin } = ctx;
      if (!can(admin, "account.create")) return NOT_ACCOUNT_CREATE(); // ADR-0071 điều 1b: Quản trị KHÔNG tạo tài khoản nữa
      const actorIsSuper = can(admin, "admin.manage.superadmin"); // LC-4 (ADR-0019): "là Toàn quyền" do bảng quyền trả lời, không kiểm tay
      const xemDanhBa = can(admin, "party.view"); // ADR-0071 điều 3b: hồ sơ trùng / hồ sơ có sẵn thu hẹp theo quyền xem Danh bạ
      const db = env.DB;
      const body = await readJson(request);
      const phone = typeof body?.phone === "string" ? normalizePhone(body.phone) : null;
      if (body?.roles !== undefined) {
        // ---- Đường MỚI (ADR-0018): tạo theo vai, có thể trên hồ sơ cá nhân có sẵn.
        const parsed = parseRoleAssignment(body);
        if (!parsed.ok) return error(400, "invalid_input", parsed.message);
        const existingPartyId = typeof body.partyId === "string" && body.partyId ? body.partyId : null;
        if (existingPartyId !== null && !PARTY_ID_RE.test(existingPartyId)) return error(400, "invalid_input", "Hồ sơ đã chọn không hợp lệ.");
        // ADR-0238 Phần 2 (Task 5 Bước 4): tạo tài khoản trên hồ sơ có sẵn đang ở Thùng rác (cả tập) ⇒ 410 — CHỈ với người xem được Danh bạ (party.view). Người không xem Danh bạ
        // (Nhân sự) giữ câu «Không tìm thấy hồ sơ đã chọn.» của createAccountWithRolesStatements cho hồ sơ họ không được thấy (không dò được hồ sơ nào đã xoá); hồ sơ họ thấy được
        // mà đã xoá thì đổ ở trigger xoa_hs_staff ⇒ 410 của router.
        const xoaHs = await ctx.chanGhiHoSoDaXoa(xemDanhBa ? existingPartyId : null);
        if (xoaHs) return xoaHs;
        const name: { value?: string | null; error?: string } = existingPartyId ? { value: null } : cleanName(body.fullName);
        if (name.error) return error(400, "invalid_input", name.error);
        if (!phone) return error(400, "invalid_input", "Số điện thoại không hợp lệ (cần 10 số, bắt đầu bằng 0 hoặc +84).");
        const { chinhSach } = await docChinhSachQuyenXoa(db); // ADR-0240 L1: chính sách đọc ĐẦU request, cùng bản cho kiểm luật, tính quyền và câu chốt đầu lô
        const problem = roleAssignmentProblem({ actorIsSuper, actorLaQuanTri: can(admin, "admin.manage"), currentRoles: [], currentPermissions: [], currentAdjustments: { adds: [], removes: [] }, next: parsed.value, chinhSach });
        if (problem) return problemResponse(problem);
        if (await findStaffByPhone(db, phone)) return PHONE_TAKEN();
        if (!existingPartyId && body.taoHoSoMoi !== true) {
          const kq = await hoSoKhopKhiTaoTaiKhoan(db, { phone, ten: name.value ?? null }, xemDanhBa);
          if (coTrung(kq)) return MATCH_EXISTS(kq);
        }
        const created = await createAccountWithRolesStatements(db, { fullName: name.value ?? null, phone, assignment: parsed.value, existingPartyId, xemDanhBa, chinhSach }, admin.id);
        if (!created.ok) return error(409, created.code ?? "account_rule", created.message);
        const choQuanTriCapPin = !can(admin, "admin.manage") && coXemMoiKhach(created.permissions); // ADR-0191: quyền hiệu lực do effectivePermissions tính, không suy từ tên vai
        const detail = [
          `vai trò: ${rolesLabelTheo(parsed.value.roles, await tenVaiTaiKhoan(db))}`, // Task 3b: tên hiện hành; nhật ký cũ giữ chữ đã ghi
          `quyền: ${permissionsLabel(created.permissions)}`,
          existingPartyId ? "dùng hồ sơ có sẵn" : "",
          parsed.value.reason ? `lý do: ${parsed.value.reason}` : "",
        ].filter(Boolean).join("; ") + (choQuanTriCapPin ? HAU_TO_NHAT_KY_CHO_PIN : "");
        try {
          await db.batch([...created.statements, adminAudit(db, admin.id, "staff_created", created.id, detail)]);
        } catch (e) {
          const chot = loiChotQuyenXoa(e); // câu chốt chính sách ở ĐẦU lô (ADR-0240 L6)
          if (chot) return chot;
          if (isUniqueViolation(e)) return PHONE_TAKEN();
          const rule = ruleViolation(e);
          if (rule) return rule;
          throw e;
        }
        return json({ staff: await one(db, created.id), pin: choQuanTriCapPin ? null : created.pin, choQuanTriCapPin } satisfies TaoTaiKhoanResponse, 201, { location: "/staff" });
      }
      // ---- Đường CŨ (giữ nguyên hành vi, thêm LC-4): danh sách quyền, hồ sơ mới mang vai STAFF.
      const name = cleanName(body?.fullName);
      if (name.error) return error(400, "invalid_input", name.error);
      if (!phone) return error(400, "invalid_input", "Số điện thoại không hợp lệ (cần 10 số, bắt đầu bằng 0 hoặc +84).");
      // D-02 (ADR-0014 điều 7): trường permissions HOÀN TOÀN VẮNG MẶT → không quyền nào (trước đây tự động Bán hàng — lỗ khi gọi thẳng API,
      // bỏ qua màn quản trị vốn luôn gửi danh sách và bắt chọn ít nhất một). Gửi permissions: [] tường minh vẫn bị cleanPermissions từ chối.
      const perms = body?.permissions === undefined ? { value: [] } : cleanPermissions(body.permissions);
      if (perms.error) return error(400, "invalid_input", perms.error);
      // LC-4 (ADR-0018 điều 5): chỉ Toàn quyền cấp Quản trị/Toàn quyền — thay luật cũ chỉ chặn SUPER_ADMIN (trước đây Quản trị cấp được Quản trị).
      const high = highPermissionProblem(actorIsSuper, [], perms.value!, can(admin, "admin.manage"));
      if (high) return problemResponse(high);
      const thieuGoc = quyenXoaThieuGocProblem(perms.value!); // ADR-0238 Đ2: luật kéo theo của «Quyền xoá» (đường vai: trong roleAssignmentProblem)
      if (thieuGoc) return problemResponse(thieuGoc);
      // LC-1b (ADR-0048 B2.2) rồi chặn lai nội bộ + bên ngoài (ADR-0083 điều 1b): đường cũ không qua roleAssignmentProblem. Rồi ADR-0185 Đ2: đường cũ không
      // cấp quyền bên ngoài — tài khoản Đối tác, Tài xế đối tác tạo theo vai trò (K7: tài khoản lai giữ câu cũ).
      const lai = taiKhoanLaiProblem(perms.value!) ?? laiNoiBoBenNgoaiProblem(perms.value!) ?? quyenNgoaiDuongCuProblem(perms.value!);
      if (lai) return problemResponse(lai);
      if (await findStaffByPhone(db, phone)) return PHONE_TAKEN();
      if (body?.taoHoSoMoi !== true) {
        const kq = await hoSoKhopKhiTaoTaiKhoan(db, { phone, ten: name.value! }, xemDanhBa);
        if (coTrung(kq)) return MATCH_EXISTS(kq);
      }
      const created = await createAccountStatements(db, { fullName: name.value!, phone, permissions: perms.value! }, admin.id);
      const choQuanTriCapPin = !can(admin, "admin.manage") && coXemMoiKhach(perms.value!); // ADR-0191
      try {
        await db.batch([...created.statements, adminAudit(db, admin.id, "staff_created", created.id, `quyền: ${permissionsLabel(perms.value!)}${choQuanTriCapPin ? HAU_TO_NHAT_KY_CHO_PIN : ""}`)]);
      } catch (e) {
        if (isUniqueViolation(e)) return PHONE_TAKEN();
        const rule = ruleViolation(e); // lưới cuối: lỗi trigger (LC-1b…) thành 409, không 500
        if (rule) return rule;
        throw e;
      }
      return json({ staff: await one(db, created.id), pin: choQuanTriCapPin ? null : created.pin, choQuanTriCapPin } satisfies TaoTaiKhoanResponse, 201, { location: "/staff" });
    }),

    // ADR-0068 Đ9 (C1): giao diện Thêm tài khoản hỏi "có hồ sơ khớp không" TRONG LÚC GÕ — cùng một hàm với 409 party_match_exists (không hai luật).
    // ADR-0071: cùng ô account.create với POST /api/staff (một phần của luồng tạo; 409 party_match_exists của POST trả đúng dữ liệu này — không lộ thêm gì).
    route("GET", "/api/staff/ho-so-khop", "accounts", async ({ env, url, staff: admin }) => {
      if (!can(admin, "account.create")) return NOT_ACCOUNT_CREATE();
      const phone = normalizePhone(url.searchParams.get("phone") ?? "");
      const ten = (url.searchParams.get("ten") ?? "").trim().slice(0, 200);
      if (!phone && !ten) return json({ khop: [], coHoSoKhacTrongDanhBa: false } satisfies PartyMatchResponse);
      return json((await hoSoKhopKhiTaoTaiKhoan(env.DB, { phone, ten: ten || null }, can(admin, "party.view"))) satisfies PartyMatchResponse);
    }),

    // ---- Sửa một tài khoản (tên, SĐT đăng nhập, ngưng/kích hoạt) --------------------------------
    route("PATCH", "/api/staff/:id", "accounts", async (ctx) => {
      const { request, env, staff: admin } = ctx;
      if (!can(admin, "account.edit")) return NOT_ACCOUNT_VIEW();
      const db = env.DB;
      const t = await target(ctx);
      if (!t) return NOT_FOUND();
      // ADR-0014 điều 8 + ADR-0071 điều 1c: Quản trị / HCNS chỉ quản lý được tài khoản cấp dưới (không giữ ADMIN/SUPER_ADMIN/HR); Toàn quyền quản lý được mọi tài khoản.
      if (!mayManage(admin, t)) return NOT_MANAGER();
      // ADR-0238 Phần 2 (Task 5 Bước 4): tài khoản ở Thùng rác ⇒ 410 SAU mọi cổng xem (ghế không quản lý được giữ 403 cũ), TRƯỚC thân / trạng thái — trước đây đổ ở trigger
      // xoa_tk_khong_mo_lai / xoa_tk_sua / xoa_hs_sua_* (kế hoạch Task 5 Bước 4 «410 thay vì 500»). Kích hoạt lại tài khoản đã xoá: khôi phục trước (ADR-0164 Đ5).
      const xoa = await ctx.chanGhiTaiKhoanDaXoa(t.id);
      if (xoa) return xoa;
      const body = await readJson(request);
      if (!body) return error(400, "invalid_input", "Dữ liệu không hợp lệ.");
      const patch: { fullName?: string; phone?: string; active?: boolean } = {};
      if (body.fullName !== undefined) {
        const n = cleanName(body.fullName);
        if (n.error) return error(400, "invalid_input", n.error);
        if (n.value !== t.fullName) patch.fullName = n.value;
      }
      if (body.phone !== undefined) {
        const phone = typeof body.phone === "string" ? normalizePhone(body.phone) : null;
        if (!phone) return error(400, "invalid_input", "Số điện thoại không hợp lệ.");
        if (phone !== t.phone) {
          // ADR-0071 điều 3d: bảo trì miễn trừ theo QUYỀN Toàn quyền, không theo SĐT — đổi SĐT không còn đụng tới chế độ bảo trì (bỏ luật phoneChangeProblem).
          if (await findStaffByPhone(db, phone)) return PHONE_TAKEN();
          patch.phone = phone;
        }
      }
      if (body.active !== undefined) {
        if (typeof body.active !== "boolean") return error(400, "invalid_input", "Trạng thái phải là true/false.");
        if (body.active !== t.active) patch.active = body.active;
      }
      if (Object.keys(patch).length === 0) return json({ staff: await one(db, t.id) } satisfies StaffResponse);
      if (patch.active === true && (await ctx.chuaKichHoat(t.id))) return CHUA_KICH_HOAT(); // ADR-0207 Đ7: kích hoạt lại bằng tay không thay được «Gửi lại lời mời» — TRƯỚC mọi ghi

      const problem = checkAccountChange(admin.id, t, { active: patch.active }, await countActiveAdmins(db), await demToanQuyenKhacHoatDong(db, t.id), (await docTaiKhoanGoc(db)) === t.id);
      if (problem) return problem === CAU_TAI_KHOAN_GOC ? TAI_KHOAN_GOC() : error(409, "account_rule", problem);
      // ADR-0173 Đ3 mục 5: ngưng tài khoản của hồ sơ còn đơn Trả sau chưa trả ⇒ 409 nêu mã đơn (hàm đọc nợ ném ⇒ không ngưng).
      if (patch.active === false && t.partyId) {
        const conNo = await ctx.gopHoSo.conNoTraSau(t.partyId);
        if (conNo.length > 0) return error(409, "con_no_tra_sau", cauConNoTraSau(conNo));
      }
      const losesAdmin = t.permissions.includes("ADMIN") && t.active && patch.active === false;
      const losesSuperAdmin = t.permissions.includes("SUPER_ADMIN") && t.active && patch.active === false;

      const now = Date.now(); // MỘT mốc cho cả lần sửa: `at` (ISO) và, khi ngưng tài khoản, `credentials_changed_at` = Date.parse(at) = now
      const at = new Date(now).toISOString();
      // Kế hoạch Task 6, nhóm (b): kích hoạt lại → ân hạn 14 ngày nếu nội bộ, chưa có yếu tố, hạn đang NULL (câu ghi tự bỏ qua khi đã có hạn — còn hay đã qua).
      const anHanKhiKichHoat = patch.active === true ? mfaGraceOnReactivate(t.permissions, (await yeuToSong(db, t.id)).length > 0, now) : null;
      const built = patchStaffStatements(db, { target: t, patch, adminId: admin.id, at, losesAdmin, losesSuperAdmin, anHanKhiKichHoat });
      if (!built) return error(409, "no_party", "Tài khoản này chưa có hồ sơ (đang di trú dữ liệu). Thử lại sau ít phút.");
      let results;
      try {
        results = await db.batch(built.statements);
      } catch (e) {
        if (isUniqueViolation(e)) return PHONE_TAKEN();
        if (e instanceof Error && /goc: khong_/.test(e.message)) return TAI_KHOAN_GOC(); // ADR-0270: lưới cuối của trigger goc_khong_ngung
        throw e;
      }
      if (built.guardIndex >= 0 && (results[built.guardIndex]!.meta.changes ?? 0) === 0) return loiBaoVeCuoi(db, t.id, { quanTri: losesAdmin, toanQuyen: losesSuperAdmin });
      // BẢNG TIN (KN-2): tài khoản bị ngưng hoặc đổi SĐT đăng nhập — đóng các kết nối của NÓ (không phải của admin đang thao tác).
      if (patch.active === false || patch.phone !== undefined) ctx.dongBangTin({ staffId: t.id, tatThongBao: true });
      return json({ staff: await one(db, t.id) } satisfies StaffResponse);
    }),

    // ---- Đặt tập quyền của tài khoản (ADR-0005) ---------------------------------------------------------
    route("PUT", "/api/staff/:id/permissions", "accounts", async (ctx) => {
      const { request, env, staff: admin } = ctx;
      if (!can(admin, "account.edit")) return NOT_ACCOUNT_VIEW();
      // ADR-0083 điều 1a: đường gán quyền kiểu cũ (tài khoản chưa gán vai) chỉ Toàn quyền — Quản trị, HCNS đổi quyền bằng cách gán vai. Câu không lộ chữ
      // "Toàn quyền" (ADR-0042: vai ẩn).
      if (!can(admin, "admin.manage.superadmin")) return error(403, "forbidden", "Chỉ người phụ trách hệ thống mới đổi quyền theo cách cũ. Hãy gán vai trò cho tài khoản này.");
      const actorIsSuper = can(admin, "admin.manage.superadmin"); // luôn true sau dòng trên; LC-4 bên dưới giữ làm lưới phòng thủ
      const db = env.DB;
      const t = await target(ctx);
      if (!t) return NOT_FOUND();
      // ADR-0014 điều 8 + ADR-0071 điều 1c: Quản trị / HCNS chỉ quản lý được tài khoản cấp dưới; Toàn quyền quản lý được mọi tài khoản.
      if (!mayManage(admin, t)) return NOT_MANAGER();
      const xoa = await ctx.chanGhiTaiKhoanDaXoa(t.id); // ADR-0238 Phần 2 (Task 5 Bước 4): sau mọi cổng xem, trước trạng thái (trigger xoa_tk_stf_permission)
      if (xoa) return xoa;
      const state = await getAccountRoleState(db, t, vnToday(new Date()));
      if (state && state.roles.length > 0) return ROLE_MANAGED();
      const perms = cleanPermissions((await readJson(request))?.permissions);
      if (perms.error) return error(400, "invalid_input", perms.error);
      const next = perms.value!;
      const problem = checkAccountChange(admin.id, t, { permissions: next }, await countActiveAdmins(db), await demToanQuyenKhacHoatDong(db, t.id), (await docTaiKhoanGoc(db)) === t.id);
      if (problem) return problem === CAU_TAI_KHOAN_GOC ? TAI_KHOAN_GOC() : error(409, "account_rule", problem);
      const high = highPermissionProblem(actorIsSuper, t.permissions, next, can(admin, "admin.manage")); // LC-4 (ADR-0018 điều 5), thay luật riêng cho SUPER_ADMIN
      if (high) return problemResponse(high);
      const thieuGoc = quyenXoaThieuGocProblem(next); // ADR-0238 Đ2: luật kéo theo của «Quyền xoá»
      if (thieuGoc) return problemResponse(thieuGoc);
      // LC-1b (ADR-0048 B2.2) rồi chặn lai nội bộ + bên ngoài (ADR-0083 điều 1b), rồi ADR-0185 Đ2: đường cũ không cấp quyền bên ngoài (K7).
      const lai = taiKhoanLaiProblem(next) ?? laiNoiBoBenNgoaiProblem(next) ?? quyenNgoaiDuongCuProblem(next);
      if (lai) return problemResponse(lai);

      const at = new Date().toISOString();
      const plan = setPermissionStatements(db, { staffId: t.id, current: t.permissions, next, actorId: admin.id, at, active: t.active });
      if (!plan.changed) return json({ staff: await one(db, t.id) } satisfies StaffResponse);
      const detail = `${permissionsLabel(t.permissions)} → ${permissionsLabel(next)}`;
      // Khi bỏ ADMIN: câu đóng ADMIN có điều kiện đứng đầu; nhật ký chỉ ghi nếu nó thắng (changes() > 0); các câu còn lại mang cùng điều kiện.
      // ADR-0085 Q2 điều 7: chính sách đọc ĐẦU request; "được nhiều máy" TRƯỚC/SAU tính bằng cùng một bản. Câu phiên KHÔNG tự kiểm quyền trong SQL: có câu chốt
      // (gỡ ADMIN) thì câu phiên chạy ở lô THỨ HAI, chỉ khi lô quyền đã thắng câu chốt; không có câu chốt thì nối cuối lô duy nhất (nguyên tử).
      const nhieuMay = await docTapNhieuMay(db);
      const phien = exemptionChangeStatements(db, { staffId: t.id, at, by: admin.id, nhieuMay, before: { permissions: t.permissions, roles: [] }, after: { permissions: next, roles: [] } });
      // ADR-0074 điều 1 (kế hoạch Task 6, nhóm (a)) + điều 7 (Phần C Task 3): kết thúc yếu tố email khi quyền sau có Quản trị / Toàn quyền / Kế toán; ân hạn / kết
      // thúc phiên khi sau lô không còn yếu tố (haiLopSauDoiQuyen). Đứng TRƯỚC câu phiên (ketQua đọc vị trí cuối lô). Lô có câu chốt (gỡ ADMIN): đi cùng câu phiên ở
      // lô THỨ HAI, chỉ khi câu chốt thắng (chỉ dữ liệu lệch mới có yếu tố email ở đây — trước đó đã giữ ADMIN).
      const haiLop = await haiLopSauDoiQuyen(db, t, next, at, admin.id);
      const sauChot = [...haiLop.statements, ...phien.statements];
      // Gỡ SUPER_ADMIN của tài khoản đang hoạt động: câu chốt NÉM LỖI «còn Toàn quyền khác» đứng ĐẦU lô một (khuôn ADR-0240 L6 của đường đổi vai) — hỏng ⇒ cả lô lui, bắt ở catch bằng loiChotQuyenXoa.
      // Chỉ gỡ Toàn quyền (không gỡ ADMIN) ⇒ `plan.guarded` null ⇒ vẫn MỘT lô (R-WRITE-GUARD: route không có trong GHI_NHIEU_LAN). Có câu chốt thì câu đóng ADMIN lùi một chỗ (`chiSoChot`).
      const chotToanQuyen = plan.goToanQuyen ? [cauChotToanQuyenKhac(db, t.id)] : [];
      const chiSoChot = chotToanQuyen.length;
      const stmts = [
        ...chotToanQuyen, ...(plan.guarded ? [plan.guarded] : []), adminAudit(db, admin.id, "permission_changed", t.id, detail, plan.guarded ? "changes() > 0" : undefined), ...plan.rest,
        ...(plan.guarded ? [] : sauChot),
      ];
      let results: D1Result[];
      let loPhien: D1Result[] = [];
      try {
        results = await db.batch(stmts);
        if (plan.guarded && (results[chiSoChot]!.meta.changes ?? 0) === 0) return LAST_ADMIN();
        loPhien = plan.guarded ? (sauChot.length ? await db.batch(sauChot) : []) : results;
      } catch (e) {
        const chot = loiChotQuyenXoa(e); // câu chốt Toàn quyền ném lỗi ⇒ 409 (dấu riêng, TRƯỚC ruleViolation)
        if (chot) return chot;
        // Lô hai lỗi ⇒ quyền/vai đã đổi, phiên thừa sống tới lần đăng nhập sau; R-AUT-SESSION-3 thấy.
        const rule = ruleViolation(e); // lưới cuối: lỗi trigger (LC-1b…) thành 409, không 500
        if (rule) return rule;
        throw e;
      }
      const matMien = phien.ketQua(loPhien);
      // ADR-0075 điều 6: máy vừa mất phiên vì mất miễn — đóng Bảng tin của đúng các phiên đó, tắt thông báo của tài khoản trừ máy được giữ.
      if (matMien.endedSessionIds.length) ctx.dongBangTin({ staffId: t.id, sessionIds: matMien.endedSessionIds, giuPhien: matMien.keptSessionId });
      // Vòng sửa 1 Task 6 (+ Phần C Task 3): hết ân hạn mà sau lô không còn yếu tố — mọi phiên vừa kết thúc trong lô: đóng Bảng tin + tắt thông báo như thao tác bảo mật.
      if (haiLop.ketThucPhien) ctx.dongBangTin({ staffId: t.id, tatThongBao: true });
      else ctx.dongBangTin({ staffId: t.id, tatThongBao: false }); // BẢNG TIN (KN-2): quyền vừa đổi. ADR-0046: đổi quyền KHÔNG tắt thông báo điện thoại.
      return json({ staff: await one(db, t.id) } satisfies StaffResponse);
    }),

    // ---- Vai với Tour Đảo của tài khoản (ADR-0018) ---------------------------------------------------------
    route("GET", "/api/staff/:id/roles", "accounts", async (ctx) => {
      if (!can(ctx.staff, "account.view")) return NOT_ACCOUNT_VIEW();
      const t = await target(ctx);
      if (!t) return NOT_FOUND();
      if (!mayManage(ctx.staff, t)) return NOT_MANAGER(); // ADR-0042: vai + chỉnh riêng của tài khoản Toàn quyền/Quản trị khác không lộ cho Quản trị
      // ADR-0238 Phần 2 (Task 5 Bước 2): tài khoản ở Thùng rác ⇒ 410 sau mọi cổng xem; Toàn quyền (ô data.restore) mở thẳng được (ruling 8a).
      { const x = await xetMoThangDaXoa(ctx.staff, () => taiKhoanTrongThungRac(ctx.env.DB, t.id)); if ("chan" in x) return x.chan; }
      const state = await getAccountRoleState(ctx.env.DB, t, vnToday(new Date()));
      if (!state) return NO_PARTY();
      return json({ roles: state.roles, adds: state.adds, removes: state.removes, reason: state.reason } satisfies StaffRolesResponse);
    }),

    route("PUT", "/api/staff/:id/roles", "accounts", async (ctx) => {
      const { request, env, staff: admin } = ctx;
      if (!can(admin, "account.edit")) return NOT_ACCOUNT_VIEW();
      const actorIsSuper = can(admin, "admin.manage.superadmin");
      const db = env.DB;
      const t = await target(ctx);
      if (!t) return NOT_FOUND();
      if (!mayManage(admin, t)) return NOT_MANAGER();
      const xoa = await ctx.chanGhiTaiKhoanDaXoa(t.id); // ADR-0238 Phần 2 (Task 5 Bước 4): sau mọi cổng xem, trước thân (trigger 0198 chặn chèn quyền, vai của tài khoản đã xoá)
      if (xoa) return xoa;
      const parsed = parseRoleAssignment(await readJson(request));
      if (!parsed.ok) return error(400, "invalid_input", parsed.message);
      const now = new Date();
      const at = now.toISOString();
      const today = vnToday(now);
      const state = await getAccountRoleState(db, t, today);
      if (!state || !t.partyId) return NO_PARTY();
      const { chinhSach } = await docChinhSachQuyenXoa(db); // ADR-0240 L1: chính sách đọc MỘT lần, dùng cho kiểm luật, tính quyền và câu chốt đầu lô
      const problem = roleAssignmentProblem({ actorIsSuper, actorLaQuanTri: can(admin, "admin.manage"), currentRoles: state.roles, currentPermissions: t.permissions, currentAdjustments: { adds: state.adds, removes: state.removes }, next: parsed.value, chinhSach });
      if (problem) return problemResponse(problem);
      const change = roleChangeStatements(db, { account: t, partyId: t.partyId, state, next: parsed.value, actorId: admin.id, at, today, chinhSach });
      // ADR-0117 điều 4, chiều 2 — kiểm bằng hàm thuần TRƯỚC lô (câu báo rõ, không dựa vào trigger). Câu không nêu tên loại (Nhân sự gọi được route này).
      const noiBo = moNoiBoChoHoSoCoNhanProblem({ nhanDoiTac: await hoSoCoNhanDoiTac(db, t.partyId), vaiTiep: parsed.value.roles, quyenTiep: change.next });
      if (noiBo) return error(409, "account_rule", noiBo);
      const accountProblem = checkAccountChange(admin.id, t, { permissions: change.next }, await countActiveAdmins(db), await demToanQuyenKhacHoatDong(db, t.id), (await docTaiKhoanGoc(db)) === t.id);
      if (accountProblem) return accountProblem === CAU_TAI_KHOAN_GOC ? TAI_KHOAN_GOC() : error(409, "account_rule", accountProblem);
      // ADR-0191 mục 3(a): người không giữ Quản trị (Nhân sự) không làm tài khoản CÓ THÊM mã xem mọi khách (trước không, sau có) — luật ở route, không ở roleAssignmentProblem
      // (POST /api/staff cũng gọi hàm đó với currentRoles rỗng: đặt ở đó sẽ chặn Nhân sự tạo tài khoản Bán hàng, trái mục 1).
      if (!can(admin, "admin.manage") && !coXemMoiKhach(t.permissions) && coXemMoiKhach(change.next)) return error(403, "forbidden", CAU_VAI_XEM_KHACH_NHO_QUAN_TRI);
      // ADR-0185 K6 (giữ nguyên hành vi đã duyệt): nhánh gỡ Quản trị từng chạy quyền TRƯỚC vai trò (hai lô) nên mở quyền Đối tác khi hồ sơ chưa có vai trò đối tác ⇒ trigger lc1c huỷ lô; câu chỉ đường hai bước.
      // Từ ADR-0240 L6 nhánh này chạy MỘT lô (vai trước, quyền sau) nên về kỹ thuật không còn cần; chỉ chủ dự án mới gỡ được câu này.
      if (change.goQuanTri && change.next.includes("PARTNER") && !t.permissions.includes("PARTNER")) return error(409, "account_rule", CAU_GO_QUAN_TRI_SANG_DOI_TAC);
      // ADR-0173 Đ3 mục 5: bỏ quyền Đối tác của hồ sơ còn đơn Trả sau chưa trả ⇒ 409 nêu mã đơn.
      if (t.permissions.includes("PARTNER") && !change.next.includes("PARTNER")) {
        const conNo = await ctx.gopHoSo.conNoTraSau(t.partyId);
        if (conNo.length > 0) return error(409, "con_no_tra_sau", cauConNoTraSau(conNo));
      }
      if (!change.changed) return json({ staff: await one(db, t.id) } satisfies StaffResponse);
      const tenVai = await tenVaiTaiKhoan(db); // Task 3b: tên hiện hành của vai cho nhật ký mới
      const detail = [
        `vai trò: ${rolesLabelTheo(state.roles, tenVai)} → ${rolesLabelTheo(parsed.value.roles, tenVai)}`,
        `quyền: ${permissionsLabel(t.permissions)} → ${permissionsLabel(change.next)}`,
        change.dropped.length ? `luật cứng gạt: ${permissionsLabel(change.dropped)}` : "",
        parsed.value.reason ? `lý do: ${parsed.value.reason}` : "",
      ].filter(Boolean).join("; ");
      // ADR-0085 Q2 điều 7: "được nhiều máy" tính trên quyền + vai TRƯỚC và SAU, cùng MỘT bản chính sách đọc ở đây. Câu phiên đi CUỐI lô duy nhất (ADR-0240 L6).
      const nhieuMay = await docTapNhieuMay(db);
      const phien = exemptionChangeStatements(db, {
        staffId: t.id, at, by: admin.id, nhieuMay,
        before: { permissions: t.permissions, roles: state.roles }, after: { permissions: change.next, roles: parsed.value.roles },
      });
      let cuoi: D1Result[] = [];
      // ADR-0074 điều 1 (kế hoạch Task 6, nhóm (a)) + điều 7 (Phần C Task 3): xem haiLopSauDoiQuyen. TRƯỚC câu phiên (ketQua đọc vị trí cuối lô).
      const haiLop = await haiLopSauDoiQuyen(db, t, change.next, at, admin.id);
      // ADR-0181 Đ2 (b): lần đổi vai có đóng vai và hồ sơ đang có hạn mức Trả sau ⇒ câu đóng hạn mức của billing đi NGAY SAU câu vai (cùng lô với câu vai).
      // Câu tự kiểm «không còn vai được hưởng» (định nghĩa trigger 0141) nên đổi sang vai đối tác khác thì không đóng. Không đọc được ⇒ hàm NÉM (500, chưa ghi gì).
      const dongHanMuc = change.roleStatements.length > 0 && (await ctx.gopHoSo.coHanMucTraSauMo(t.partyId)) ? ctx.gopHoSo.cauDongHanMucKhiHetVai(t.partyId, at, admin.id) : [];
      try {
        // ADR-0240 L6 — MỘT LÔ cho mọi nhánh (kể cả gỡ Quản trị). Đầu lô là câu chốt NÉM LỖI (khuôn DAU_CHAN_XOA): «còn quản trị viên khác» (chỉ khi gỡ ADMIN → LAST_ADMIN) rồi «chính sách vẫn là
        // bản vừa đọc» (→ 409 chinh_sach_da_doi). Chốt hỏng ⇒ cả lô lui, không dòng nào đổi; chốt đạt ⇒ mọi câu dưới không điều kiện, và lô hỏng giữa chừng cũng lui cả (không còn quyền đổi mà vai chưa đổi).
        // Câu phiên ĐỨNG CUỐI (ketQua đọc vị trí cuối lô).
        cuoi = await db.batch([
          ...change.chot, ...change.roleStatements, ...change.adjustmentStatements, ...change.permissions.rest, adminAudit(db, admin.id, "account_roles_changed", t.id, detail),
          ...dongHanMuc, ...haiLop.statements, ...phien.statements,
        ]);
      } catch (e) {
        const chot = loiChotQuyenXoa(e); // TRƯỚC ruleViolation: dấu của câu chốt không khớp mẫu nào của ruleViolation
        if (chot) return chot;
        const rule = ruleViolation(e);
        if (rule) return rule;
        throw e;
      }
      const matMien = phien.ketQua(cuoi);
      // ADR-0075 điều 6: máy vừa mất phiên vì mất miễn — đóng Bảng tin của đúng các phiên đó, tắt thông báo của tài khoản trừ máy được giữ.
      if (matMien.endedSessionIds.length) ctx.dongBangTin({ staffId: t.id, sessionIds: matMien.endedSessionIds, giuPhien: matMien.keptSessionId });
      // Vòng sửa 1 Task 6: lên nội bộ khi hết ân hạn mà chưa bật lớp hai — mọi phiên vừa kết thúc trong lô: đóng Bảng tin + tắt thông báo như thao tác bảo mật.
      if (haiLop.ketThucPhien) ctx.dongBangTin({ staffId: t.id, tatThongBao: true });
      else ctx.dongBangTin({ staffId: t.id, tatThongBao: false }); // BẢNG TIN (KN-2): vai/quyền vừa đổi. ADR-0046: đổi vai KHÔNG tắt thông báo điện thoại.
      return json({ staff: await one(db, t.id) } satisfies StaffResponse);
    }),

    route("POST", "/api/staff/:id/reset-pin", "admin", async (ctx) => {
      if (!can(ctx.staff, "admin.manage")) return NOT_ADMIN();
      if (!can(ctx.staff, "account.access.manage")) return NOT_SUPER_ONLY(); // ADR-0038 điều 6 (sửa bởi ADR-0042: ô đăng nhập mở lại cho Quản trị, chỉ cấp dưới qua mayManage); ADR-0071 điều 1e: HCNS không
      const db = ctx.env.DB;
      const t = await target(ctx);
      if (!t) return NOT_FOUND();
      if (t.id === ctx.staff.id) return SELF_RESET_PIN(); // DK-T3-02: chặn TRƯỚC mọi ghi; tự đổi PIN chỉ qua change-pin (PIN hiện tại) hoặc pin-by-passkey (ký Face ID mới)
      if (!mayManage(ctx.staff, t)) return NOT_MANAGER();
      if (!chamTaiKhoanTienDuoc(ctx.staff, t)) return error(403, "forbidden", TIEN_CHI_TOAN_QUYEN_MESSAGE); // ADR-0090 đ1(i): QT04 — TRƯỚC mọi ghi
      // ADR-0238 Phần 2 (Task 5 Bước 4; sổ việc hoãn Task 1 việc b): đặt lại PIN của tài khoản đã xoá — CSDL không chặn câu này ⇒ cổng máy chủ, sau mọi cổng xem.
      const xoa = await ctx.chanGhiTaiKhoanDaXoa(t.id);
      if (xoa) return xoa;
      if (await ctx.chuaKichHoat(t.id)) return CHUA_KICH_HOAT(); // ADR-0207 Đ7: TRƯỚC mọi ghi
      const pin = generatePin();
      const now = Date.now();
      const at = new Date(now).toISOString();
      await db.batch([
        await setPinStatement(db, t.id, pin, now),
        adminAudit(db, ctx.staff.id, "pin_reset", t.id), // nhật ký KHÔNG chứa PIN
        revokeAllPasskeysStatement(db, t.id, at, ctx.staff.id), // ADR-0016 điều 6: đặt lại PIN gỡ mọi Face ID
        adminAudit(db, ctx.staff.id, "passkey_removed", t.id, "gỡ khi đặt lại PIN", "changes() > 0"),
        endAllSessionsStatement(db, t.id, "dat_lai_pin", at, ctx.staff.id), // ADR-0075 điều 4: mọi máy của tài khoản bị đăng xuất trong cùng lô
        trustedRevokeOnPinStatement(db, t.id, "dat_lai_pin", at, ctx.staff.id), // đặc tả hai lớp §6.3: mọi máy được tin bị thu hồi
      ]);
      await db.batch(await unlockLoginStatements(ctx.env, t)); // ADR-0259 Đ3: gỡ khoá theo số, theo email đăng nhập và lớp hai
      ctx.dongBangTin({ staffId: t.id, tatThongBao: true }); // BẢNG TIN (KN-2): PIN vừa được đặt lại.
      return json({ staff: await one(db, t.id), pin } satisfies StaffWithPinResponse);
    }),

    // ADR-0016 điều 6/8: quản trị viên gỡ mọi Face ID của một tài khoản (vd. mất máy, nghi lộ khoá) mà không cần đặt lại PIN.
    route("POST", "/api/staff/:id/passkeys/remove-all", "admin", async (ctx) => {
      if (!can(ctx.staff, "admin.manage")) return NOT_ADMIN();
      if (!can(ctx.staff, "account.access.manage")) return NOT_SUPER_ONLY(); // ADR-0038 điều 6 (sửa bởi ADR-0042: ô đăng nhập mở lại cho Quản trị, chỉ cấp dưới qua mayManage)
      if (!passkeyRp(ctx.env)) return PASSKEY_ERRORS.off();
      const db = ctx.env.DB;
      const t = await target(ctx);
      if (!t) return NOT_FOUND();
      if (!mayManage(ctx.staff, t)) return NOT_MANAGER();
      const xoa = await ctx.chanGhiTaiKhoanDaXoa(t.id); // ADR-0238 Phần 2 (Task 5 Bước 4): Face ID đã gỡ cùng lô Xoá; sửa bản ghi đã xoá ⇒ 410 (ADR-0164 Đ4)
      if (xoa) return xoa;
      const coKhoa = (await listActivePasskeys(db, t.id)).length > 0; // ruling Task 5: không còn khoá nào → không kết thúc phiên
      const now = Date.now();
      const at = new Date(now).toISOString();
      await db.batch([
        revokeAllPasskeysStatement(db, t.id, at, ctx.staff.id),
        touchCredentialsStatement(db, t.id, now, true),
        adminAudit(db, ctx.staff.id, "passkey_removed", t.id, "quản trị viên gỡ", "changes() > 0"),
        ...(coKhoa ? [endAllSessionsStatement(db, t.id, "doi_face_id", at, ctx.staff.id)] : []), // ADR-0075 điều 4 — CUỐI lô (không chen vào chuỗi changes() ở trên)
      ]);
      ctx.dongBangTin({ staffId: t.id, tatThongBao: true }); // BẢNG TIN (KN-2): credentials_changed_at vừa được "touch".
      return json({ staff: await one(db, t.id) } satisfies StaffResponse);
    }),

    route("POST", "/api/staff/:id/unlock", "admin", async (ctx) => {
      if (!can(ctx.staff, "admin.manage")) return NOT_ADMIN();
      if (!can(ctx.staff, "account.access.manage")) return NOT_SUPER_ONLY(); // ADR-0038 điều 6 (sửa bởi ADR-0042: ô đăng nhập mở lại cho Quản trị, chỉ cấp dưới qua mayManage)
      const db = ctx.env.DB;
      const t = await target(ctx);
      if (!t) return NOT_FOUND();
      if (!mayManage(ctx.staff, t)) return NOT_MANAGER();
      const xoa = await ctx.chanGhiTaiKhoanDaXoa(t.id); // ADR-0238 Phần 2 (Task 5 Bước 4): mở khoá đăng nhập của tài khoản đã xoá ⇒ 410 (ADR-0164 Đ4)
      if (xoa) return xoa;
      if (await ctx.chuaKichHoat(t.id)) return CHUA_KICH_HOAT(); // ADR-0207 Đ7: TRƯỚC mọi ghi
      // Kế hoạch Task 6, nhóm (c): gỡ CẢ khoá sai PIN lẫn khoá sai mã bước hai (`mfa:<id>`), cùng phạm vi quyền như cũ. MỘT lô, nhật ký TRƯỚC (vòng sửa 1 lát H-4, I-3):
      // nhật ký hỏng thì lô hỏng cả, không có chuyện đã mở khoá mà thiếu dòng `login_unlocked` (tầng CUA_SO_30 của lính gác ADR-0125 đ5).
      await db.batch([adminAudit(db, ctx.staff.id, "login_unlocked", t.id), ...(await unlockLoginStatements(ctx.env, t))]); // ADR-0259 Đ3: + khoá theo email
      return json({ ok: true });
    }),

    // ---- Tắt bảo mật hai lớp của người khác (ADR-0074 điều 5; đặc tả §4.5; kế hoạch Phần B Task 6) — mở rộng hộp đặt lại của ADR-0042. Cổng như đặt lại PIN:
    // admin.manage → account.access.manage (Nhân sự dừng ở đây — ADR-0071 đ1e) → không tự tắt của mình (409) → cấp dưới → người bị tắt giữ Quản trị/Toàn quyền thì
    // chỉ Toàn quyền (ADR-0074 đ5) → tài khoản có quyền tiền chỉ Toàn quyền (ADR-0090 đ1 iv). Cùng các cổng với cờ `canResetMfa` (tatHaiLopDuoc). MỘT lô:
    // yếu tố, mã dự phòng, máy tin, mọi phiên, bộ đếm bước hai (auth) → touch credentials_changed_at → cửa sổ bật lại 24 giờ (chỉ tài khoản NỘI BỘ — bên ngoài
    // không bắt buộc, ADR-G1 chưa duyệt) → nhật ký mfa_reset (không chi tiết). Không câu nào đòi câu trước đổi dòng: tài khoản chưa có yếu tố vẫn tắt được (§4.4).
    route("POST", "/api/staff/:id/mfa-reset", "admin", async (ctx) => {
      if (!can(ctx.staff, "admin.manage")) return NOT_ADMIN();
      if (!can(ctx.staff, "account.access.manage")) return NOT_SUPER_ONLY(); // ADR-0071 điều 1e: HCNS không làm hỗ trợ đăng nhập
      const db = ctx.env.DB;
      const t = await target(ctx);
      if (!t) return NOT_FOUND();
      // MỘT hàm cổng với cờ canResetMfa (chanTatHaiLop, src/shared/roles.ts) — TRƯỚC mọi ghi. Hai lý do đầu đã chặn ở trên (giữ cho bài cổng admin của router).
      const chan = chanTatHaiLop(ctx.staff, t);
      if (chan === "khong_quan_tri") return NOT_ADMIN();
      if (chan === "khong_ho_tro_dang_nhap") return NOT_SUPER_ONLY();
      if (chan === "chinh_minh") return error(409, "self_mfa_reset", "Không tự tắt bảo mật hai lớp của chính mình ở đây. Vào trang Tôi, mục “Bảo mật đăng nhập”.");
      if (chan === "khong_cap_duoi") return NOT_MANAGER();
      if (chan === "chi_toan_quyen") return error(403, "forbidden", "Chỉ Quản trị hệ thống tắt được bảo mật hai lớp của Quản trị/Quản trị hệ thống."); // ADR-0074 đ5
      if (chan === "quyen_tien") return error(403, "forbidden", TIEN_CHI_TOAN_QUYEN_MESSAGE); // ADR-0090 đ1(iv)
      // ADR-0238 Phần 2 (Task 5 Bước 4; sổ việc hoãn Task 1 việc b): mở cửa sổ bật lại lớp hai của tài khoản đã xoá — CSDL không chặn ⇒ cổng máy chủ, sau mọi cổng xem.
      const xoa = await ctx.chanGhiTaiKhoanDaXoa(t.id);
      if (xoa) return xoa;
      if (await ctx.chuaKichHoat(t.id)) return CHUA_KICH_HOAT(); // ADR-0207 Đ7: TRƯỚC mọi ghi
      const now = Date.now();
      const at = new Date(now).toISOString();
      await db.batch([
        ...tatHaiLopStatements(db, t.id, at, ctx.staff.id),
        endAllSessionsStatement(db, t.id, "tat_hai_lop", at, ctx.staff.id), // ADR-0075 điều 4: mọi máy của tài khoản bị đăng xuất trong cùng lô
        touchCredentialsStatement(db, t.id, now, false), // lưới: cookie chờ, máy tin, phiên cấp trước lúc này đều hết hiệu lực
        mfaEnrollWindowStatement(db, t.id, isInternal(t.permissions) ? new Date(now + MFA_ENROLL_WINDOW_MS).toISOString() : null),
        adminAudit(db, ctx.staff.id, "mfa_reset", t.id), // KHÔNG email, mã, chi tiết
      ]);
      ctx.dongBangTin({ staffId: t.id, tatThongBao: true }); // BẢNG TIN (KN-2): mọi phiên của người bị tắt vừa kết thúc.
      return json({ staff: await one(db, t.id) } satisfies StaffResponse);
    }),

    // ---- Toàn quyền xem như vai khác (ADR-0180 Đ1, Đ3). Ở module accounts vì việc bật/thoát ghi nhật ký trong cùng lô (auth không import audit); đường dẫn vẫn nằm dưới /api/auth
    // cạnh /me. Cổng xét quyền THẬT (`quyenThat`, hỏi ô `settings.ops` — chỉ Toàn quyền): lúc đang đóng vai `ctx.staff.permissions` chỉ còn bộ của vai nên không dùng nó — nếu không, Toàn quyền đang xem như Bán hàng
    // không thoát ra được. Thứ tự lô: cổng (ở trên) → nhật ký → trạng thái (câu đặt vai). `detail` chỉ là mã vai.
    route("POST", "/api/auth/xem-nhu-vai", "staff", async (ctx) => {
      // Quyền THẬT (không phải bộ hiệu lực), cả hai điều kiện: ô settings.ops của bảng quyền VÀ mã SUPER_ADMIN.
      if (!can({ id: ctx.staff.id, permissions: [...quyenThat(ctx.staff)] }, "settings.ops") || !laToanQuyenThat(ctx.staff)) return NOT_ACTING_ROLE();
      const vai: unknown = (await readJson(ctx.request))?.role;
      if (!laVaiChonDuoc(vai)) return error(400, "invalid_role", "Vai trò này không chọn được để xem.");
      const phien = ctx.sessionId;
      if (!phien) return error(401, "unauthorized", "Máy đang đăng nhập này không còn hiệu lực. Đăng nhập lại.");
      const db = ctx.env.DB;
      const at = new Date().toISOString();
      await db.batch([
        auditStatement(db, { staffId: ctx.staff.id, action: "acting_role_set", at, targetType: "staff", targetId: ctx.staff.id, detail: PERMISSION_LABEL[vai] }), // detail = tên tiếng Việt (trang Nhật ký in nguyên); cột audit_log.acting_role giữ mã
        setActingRoleStatement(db, phien, vai, at),
      ]);
      const that = quyenThat(ctx.staff);
      const { realPermissions: _a, actingRole: _b, ...goc } = ctx.staff;
      return dungMeResponse(ctx, { ...goc, permissions: quyenHieuLuc(that, vai, await chinhSachXoaKhiDongVai(db, vai)), actingRole: vai, realPermissions: [...that] });
    }),

    route("DELETE", "/api/auth/xem-nhu-vai", "staff", async (ctx) => {
      // Quyền THẬT (không phải bộ hiệu lực), cả hai điều kiện: ô settings.ops của bảng quyền VÀ mã SUPER_ADMIN.
      if (!can({ id: ctx.staff.id, permissions: [...quyenThat(ctx.staff)] }, "settings.ops") || !laToanQuyenThat(ctx.staff)) return NOT_ACTING_ROLE();
      const phien = ctx.sessionId;
      if (!phien) return error(401, "unauthorized", "Máy đang đăng nhập này không còn hiệu lực. Đăng nhập lại.");
      // Không đang đóng vai: thoát là việc không làm gì — không ghi nhật ký, không chạm phiên, trả hồ sơ như thường.
      if (!ctx.staff.actingRole) return dungMeResponse(ctx, ctx.staff);
      const db = ctx.env.DB;
      const at = new Date().toISOString();
      await db.batch([
        auditStatement(db, { staffId: ctx.staff.id, action: "acting_role_cleared", at, targetType: "staff", targetId: ctx.staff.id, detail: PERMISSION_LABEL[ctx.staff.actingRole] }),
        setActingRoleStatement(db, phien, null, at),
      ]);
      const { realPermissions: _a, actingRole: _b, ...goc } = ctx.staff;
      return dungMeResponse(ctx, { ...goc, permissions: [...quyenThat(ctx.staff)] });
    }),

    // ---- BẢN DÙNG THỬ (ADR-0223 Đ3.1): tài khoản dùng thử chọn vai sau PIN. Chỉ khi BẬT và chỉ đúng tài khoản dùng thử; bản khác trả 404 như route không có.
    // Ghi vai vào PHIÊN (cùng cột, cùng câu với «Xem như vai trò khác»), không đổi quyền thật. Đổi vai: gọi lại (hoặc đăng xuất rồi chọn lại).
    route("POST", "/api/account/dung-thu-vai", "staff", async (ctx) => {
      if (!laBanDungThu(ctx.env)) return error(404, "not_found", "Không tìm thấy.");
      if (!laTaiKhoanDungThu(ctx.env, ctx.staff.id)) return error(403, "forbidden", "Chỉ tài khoản dùng thử chọn vai trò được.");
      const vai: unknown = (await readJson(ctx.request))?.role;
      if (!laVaiChonDuoc(vai)) return error(400, "invalid_role", "Vai trò này không chọn được.");
      const phien = ctx.sessionId;
      if (!phien) return error(401, "unauthorized", "Máy đang đăng nhập này không còn hiệu lực. Đăng nhập lại.");
      const db = ctx.env.DB;
      const at = new Date().toISOString();
      await db.batch([
        auditStatement(db, { staffId: ctx.staff.id, action: "acting_role_set", at, targetType: "staff", targetId: ctx.staff.id, detail: PERMISSION_LABEL[vai] }),
        setActingRoleStatement(db, phien, vai, at),
      ]);
      const that = quyenThat(ctx.staff);
      const { realPermissions: _a, actingRole: _b, ...goc } = ctx.staff;
      return dungMeResponse(ctx, { ...goc, permissions: quyenHieuLuc(that, vai, await chinhSachXoaKhiDongVai(db, vai)), actingRole: vai, realPermissions: [...that] });
    }),

    // ---- Nút thanh dưới điện thoại của CHÍNH MÌNH (ADR-0187 Đ2.3; đặc tả docs/superpowers/specs/2026-11-09-ghim-nut-thanh-duoi-design.md). Ở accounts vì lô ghi kèm nhật ký
    // (staff không import audit). Thân `{ trang: string[] }` (tối đa 4, thứ tự chọn; mảng rỗng = «Về mặc định»). Thứ tự cổng: đang xem như vai trò khác → ô
    // me.favorites.write (own, Tài xế đối tác không có) → thân (kiemGhim) → từng trang ghimDuoc (CÙNG hàm với giao diện). Đọc: đi kèm GET /api/auth/me (StaffProfile.thanhDuoi).
    route("PUT", "/api/account/thanh-duoi", "staff", async ({ request, env, staff }) => {
      if (staff.actingRole) return error(403, "acting_role", "Đang xem như vai trò khác nên không đổi nút thanh dưới được.");
      if (!can(staff, "me.favorites.write", { ownerId: staff.id })) return error(403, "forbidden", "Tài khoản này không đổi được nút thanh dưới.");
      const kq = kiemGhim(await readJson(request), staff);
      if ("loi" in kq) return error(kq.loi.status, kq.loi.code, kq.loi.message);
      const db = env.DB;
      const at = new Date().toISOString();
      const nhan = new Map(luaChonGhim(staff).map((m) => [m.trang as string, m.nhan]));
      // detail = nhãn các trang đã chọn (không dữ liệu cá nhân); rỗng ghi «Về mặc định». Thứ tự lô: nhật ký → trạng thái.
      await db.batch([
        auditStatement(db, { staffId: staff.id, action: "bottom_tabs_changed", at, targetType: "staff", targetId: staff.id, detail: kq.trang.length ? kq.trang.map((k) => nhan.get(k) ?? k).join(", ") : "Để Nền tảng tự xếp" }),
        datThanhDuoiStatement(db, staff.id, kq.trang, at),
      ]);
      return json({ trang: kq.trang } satisfies ThanhDuoiResponse);
    }),

    // ---- Sổ phiên đăng nhập (ADR-0075 điều 7–8). Ở module accounts vì gỡ phiên ghi nhật ký trong cùng lô (auth không import audit). ----
    // Tự phục vụ: 30 phiên gần nhất của CHÍNH MÌNH (id lấy từ phiên, không nhận tham số) — IP của chính mình được xem (từ điển dữ liệu aut_session).
    route("GET", "/api/account/sessions", "staff", async ({ env, staff, sessionId }) => {
      const nowIso = new Date().toISOString();
      const [rows, owners] = await Promise.all([listMySessions(env.DB, staff.id), chuPhienTheoId(env.DB, [staff.id])]);
      const cred = owners.get(staff.id)?.credentialsChangedAt ?? null;
      return json({ sessions: rows.map((r) => toSessionDto(r, cred, nowIso, sessionId)) } satisfies SessionListResponse);
    }),

    // ---- Bảo mật hai lớp của CHÍNH MÌNH (ADR-0074 điều 5; đặc tả §4.3). Ở module accounts vì lô ghi kèm nhật ký (auth không import audit). Tự phục vụ: id lấy
    // từ phiên, không nhận tham số người. Khoá TOTP thô chỉ trả MỘT lần ở bước bắt đầu; mã dự phòng thô chỉ trả một lần lúc tạo; nhật ký chỉ ghi loại yếu tố.
    route("GET", "/api/account/mfa", "staff", async ({ env, staff, sessionId }) => {
      const nowIso = new Date().toISOString();
      const [factors, recoveryLeft, devices, han, phien] = await Promise.all([
        yeuToSong(env.DB, staff.id), recoveryCountLeft(env.DB, staff.id), mayTinSong(env.DB, staff.id, nowIso), mfaDeadlinesOf(env.DB, staff.id),
        sessionId ? getSession(env.DB, sessionId) : Promise.resolve(null),
      ]);
      // Dòng EMAIL lệch của vai lớn không tính là có yếu tố (daBatHaiLop — như cổng đăng nhập; vòng sửa 2 Minor 3); vẫn liệt kê ở `factors` để tự gỡ.
      const quyenTk = quyenThat(staff); // ADR-0180 Đ3: chính sách hai lớp theo quyền THẬT, không theo vai đang "xem như"
      const coYeuTo = daBatHaiLop(quyenTk, factors.map((f) => f.kind));
      const banner = mfaBanner({ perms: quyenTk, hasFactor: coYeuTo, trusted: false, graceUntil: han.graceUntil, enrollUntil: han.enrollUntil, nowIso });
      const mayNay = phien?.staff_id === staff.id ? phien.trusted_device_id : null;
      return json({
        required: banner.required, graceUntil: banner.graceUntil,
        factors: factors.map((f) => ({ kind: f.kind, createdAt: f.createdAt, emailMask: f.emailMask })), // email chỉ dạng che (ADR-0074 điều 8)
        allowed: allowedFactors(quyenTk), recoveryLeft,
        trustedDevices: devices.map((d) => ({ id: d.id, label: d.label, createdAt: d.createdAt, lastUsedAt: d.lastUsedAt, thisDevice: mayNay !== null && d.id === mayNay })),
      } satisfies AccountMfaResponse);
    }),

    // Bước 1 bật ứng dụng xác thực: KHÔNG ghi CSDL — khoá mới đi trong phiếu bật (đã mã hoá, ký, 10 phút). Thiếu khoá máy chủ → 503 + log mfa_key_missing.
    route("POST", "/api/account/mfa/totp/start", "staff", async ({ env, staff }) => {
      const r = await moiKhoaTotp(env, staff.id, staff.fullName.trim() || "Tài khoản", Date.now()); // nhãn là TÊN, không SĐT
      return r ? json(r satisfies MfaTotpStartResponse) : MFA_UNAVAILABLE();
    }),

    // Bước 2: mã của khoá mới đúng → [đã có yếu tố: mã của yếu tố hiện có (TOTP hoặc mã dự phòng), có hạn mức] → MỘT lô: kết thúc TOTP cũ (nếu thay) → chèn
    // TOTP mới (tiêu bước vừa khớp) → (yếu tố đầu tiên) thu hồi mã cũ + 10 mã mới → nhật ký mfa_enabled.
    route("POST", "/api/account/mfa/totp/confirm", "staff", async ({ request, env, staff }) => {
      const body = await readJson(request);
      const code = typeof body?.code === "string" ? body.code.trim().slice(0, 32) : "";
      const now = Date.now();
      const at = new Date(now).toISOString();
      const moi = await khopKhoaMoi(env, staff.id, body?.setupToken, code, now);
      if (moi.kq === "unavailable") return MFA_UNAVAILABLE();
      if (moi.kq === "expired") return error(400, "setup_expired", "Lượt bật đã hết hạn (10 phút). Bấm “Bật ứng dụng xác thực” lại để lấy khoá mới.");
      if (moi.kq !== "ok") return error(401, "invalid_code", "Mã không đúng. Nhập mã 6 số mới nhất trên ứng dụng xác thực (kiểm giờ tự động trên điện thoại nếu sai nhiều lần).");
      const song = await yeuToSong(env.DB, staff.id);
      if (song.length > 0) {
        if (typeof body?.currentCode !== "string" || !body.currentCode.trim()) {
          return error(400, "current_code_required", "Bảo mật hai lớp đang bật: nhập mã hiện tại từ ứng dụng xác thực (hoặc một mã dự phòng) để đổi sang khoá mới.");
        }
        const chan = await kiemMaHienCo(env, staff.id, body.currentCode, now, "TOTP_HOAC_DU_PHONG");
        if (chan) return chan;
      }
      const ma = song.length === 0 ? await boMaDuPhongMoi(env.DB, staff.id, at) : null;
      try {
        await env.DB.batch([
          ...batTotpStatements(env.DB, { staffId: staff.id, thayId: song.find((f) => f.kind === "TOTP")?.id ?? null, id: crypto.randomUUID(), secretEnc: moi.secretEnc, step: moi.step, at }),
          ...(ma ? ma.statements : []),
          auditStatement(env.DB, { staffId: staff.id, action: "mfa_enabled", at, targetType: "staff", targetId: staff.id, detail: "TOTP" }),
        ]);
      } catch (e) {
        if (isMfaRace(e)) return MFA_CHANGED();
        throw e;
      }
      return json((ma ? { recoveryCodes: ma.codes } : {}) satisfies MfaTotpConfirmResponse);
    }),

    // ---- Tự bật / đổi yếu tố email (ADR-0074 điều 4, 7; đặc tả §4.3; kế hoạch Phần C Task 3). Địa chỉ thuộc module auth (KHÔNG đọc liên hệ hồ sơ), xác nhận bằng
    // mã gửi tới CHÍNH địa chỉ đó; chưa xác nhận thì không lưu. Quản trị / Toàn quyền / Kế toán → 409 (máy chủ trả `allowed`, giao diện không tự suy). Địa chỉ đầy
    // đủ không vào phản hồi, nhật ký, log — chỉ dạng che.
    // Bước 1: 409 vai lớn (TRƯỚC mọi ghi) → địa chỉ đúng khuôn → [đã có yếu tố: mã của yếu tố hiện có (ứng dụng xác thực hoặc mã dự phòng), có hạn mức] → hạn
    // mức gửi 3 thư / 15 phút (chung với bước đăng nhập) → ghi dòng mã → gửi thư → (mã dự phòng) mới tiêu mã. Không lô ghi mang vé (guiMaBatEmail — ngoài vé có tên).
    route("POST", "/api/account/mfa/email/start", "staff", async ({ request, env, staff }) => {
      if (!allowedFactors(quyenThat(staff)).includes("EMAIL")) return EMAIL_VAI_LON(); // ADR-0180 Đ3: theo quyền THẬT
      const body = await readJson(request);
      const email = normalizeEmail(body?.email);
      if (!email) return error(400, "invalid_input", "Địa chỉ email chưa đúng (dạng ten@vidu.com).");
      const now = Date.now();
      const daCoYeuTo = (await yeuToSong(env.DB, staff.id)).length > 0;
      if (daCoYeuTo && (typeof body?.currentCode !== "string" || !body.currentCode.trim())) {
        return error(400, "current_code_required", "Bảo mật hai lớp đang bật: nhập mã 6 số từ ứng dụng xác thực hoặc một mã dự phòng để thêm hoặc đổi email.");
      }
      // Đã có yếu tố: guiMaBatEmail kiểm mã hiện có TRƯỚC khi gửi; mã dự phòng chỉ bị tiêu SAU khi thư đã đi (vòng sửa 2 — 429 / 502 không làm mất mã).
      const gui = await guiMaBatEmail(env, staff.id, email, now, daCoYeuTo ? body?.currentCode : undefined);
      if ("response" in gui) return gui.response;
      return json({ sent: true, emailMask: gui.emailMask } satisfies MfaEmailStartResponse);
    }),

    // Bước 2: 409 vai lớn (lại — có thể vừa được cấp quyền giữa hai bước) → mã bật gửi tới ĐÚNG địa chỉ này, phát SAU yếu tố sống mới nhất (đã có yếu tố thì mã chỉ
    // phát được sau khi đưa mã hiện có), hạn mức chung `mfa:<id>` → MỘT lô: kết thúc EMAIL cũ (nếu đổi địa chỉ) → chèn EMAIL mới → (yếu tố đầu tiên) thu hồi mã cũ
    // + 10 mã dự phòng mới → nhật ký mfa_enabled (chi tiết chỉ "EMAIL").
    route("POST", "/api/account/mfa/email/confirm", "staff", async ({ request, env, staff }) => {
      if (!allowedFactors(quyenThat(staff)).includes("EMAIL")) return EMAIL_VAI_LON(); // ADR-0180 Đ3: theo quyền THẬT
      const body = await readJson(request);
      const email = normalizeEmail(body?.email);
      const code = typeof body?.code === "string" ? body.code.trim().slice(0, 32) : "";
      if (!email || !code) return error(400, "invalid_input", "Cần địa chỉ email và mã 6 số trong thư.");
      const now = Date.now();
      const at = new Date(now).toISOString();
      const song = await yeuToSong(env.DB, staff.id);
      const moiNhat = song.reduce<string | null>((m, f) => (m === null || f.createdAt > m ? f.createdAt : m), null);
      const chan = await kiemMaBatEmail(env, staff.id, email, code, now, moiNhat);
      if (chan) return chan;
      const ma = song.length === 0 ? await boMaDuPhongMoi(env.DB, staff.id, at) : null;
      try {
        await env.DB.batch([
          ...batEmailStatements(env.DB, { staffId: staff.id, thayId: song.find((f) => f.kind === "EMAIL")?.id ?? null, id: crypto.randomUUID(), email, at }),
          ...(ma ? ma.statements : []),
          auditStatement(env.DB, { staffId: staff.id, action: "mfa_enabled", at, targetType: "staff", targetId: staff.id, detail: "EMAIL" }),
        ]);
      } catch (e) {
        if (isMfaRace(e)) return MFA_CHANGED();
        throw e;
      }
      return json((ma ? { recoveryCodes: ma.codes } : {}) satisfies MfaTotpConfirmResponse);
    }),

    // Tạo bộ mã dự phòng mới: cần mã TOTP hiện tại (có hạn mức). Lô: thu hồi bộ cũ → 10 mã mới → nhật ký.
    route("POST", "/api/account/mfa/recovery/regenerate", "staff", async ({ request, env, staff }) => {
      if (!(await yeuToSong(env.DB, staff.id)).some((f) => f.kind === "TOTP")) return error(409, "mfa_off", "Chưa bật ứng dụng xác thực nên chưa có mã dự phòng để tạo lại.");
      const now = Date.now();
      const at = new Date(now).toISOString();
      const chan = await kiemMaHienCo(env, staff.id, (await readJson(request))?.code, now, "TOTP");
      if (chan) return chan;
      const ma = await boMaDuPhongMoi(env.DB, staff.id, at);
      await env.DB.batch([
        ...ma.statements,
        auditStatement(env.DB, { staffId: staff.id, action: "mfa_recovery_regenerated", at, targetType: "staff", targetId: staff.id, detail: "TOTP" }),
      ]);
      return json({ recoveryCodes: ma.codes } satisfies MfaRecoveryCodesResponse);
    }),

    // Gỡ một yếu tố: tài khoản nội bộ không gỡ được yếu tố cuối (kiểm TRƯỚC khi kiểm mã — không tiêu lượt thử; câu SQL giữ một làm lưới khi chạy đua). Cần mã
    // của yếu tố hiện có. Gỡ yếu tố cuối (chỉ tài khoản bên ngoài) thì thu hồi luôn mã dự phòng và máy được tin.
    route("POST", "/api/account/mfa/remove", "staff", async ({ request, env, staff }) => {
      const body = await readJson(request);
      const kind = body?.kind;
      if (kind !== "TOTP" && kind !== "EMAIL") return error(400, "invalid_input", "Cần chọn cách xác thực cần gỡ.");
      const song = await yeuToSong(env.DB, staff.id);
      const f = song.find((x) => x.kind === kind);
      if (!f) return error(404, "not_found", "Chưa bật cách xác thực này.");
      const quyenTk = quyenThat(staff); // ADR-0180 Đ3: theo quyền THẬT
      const noiBo = isInternal(quyenTk);
      // "Yếu tố cuối" tính theo yếu tố CÒN LẠI mà quyền hiện tại cho dùng (daBatHaiLop — như cổng đăng nhập): Quản trị có TOTP + dòng EMAIL lệch gỡ TOTP thì
      // không còn gì dùng được ở bước hai → 409 (trước vòng sửa 3: 200 rồi tự khoá 403 ở lần đăng nhập sau). Lưới SQL giuMot vẫn đếm mọi loại khi chạy đua.
      const conLai = song.filter((x) => x.id !== f.id).map((x) => x.kind);
      if (noiBo && !daBatHaiLop(quyenTk, conLai)) return MFA_LAST_FACTOR();
      const now = Date.now();
      const at = new Date(now).toISOString();
      const chan = await kiemMaHienCo(env, staff.id, body?.code, now, "TOTP_HOAC_DU_PHONG");
      if (chan) return chan;
      const go = goYeuToStatements(env.DB, { staffId: staff.id, id: f.id, giuMot: noiBo, cuoi: !noiBo && song.length === 1, at });
      const [r] = await env.DB.batch([
        go.goStatement,
        auditStatement(env.DB, { staffId: staff.id, action: "mfa_removed", at, targetType: "staff", targetId: staff.id, detail: kind }, "changes() > 0"),
        ...go.sauKhiGoCuoi,
      ]);
      if ((r!.meta.changes ?? 0) === 0) return noiBo ? MFA_LAST_FACTOR() : MFA_CHANGED();
      return json({ ok: true });
    }),

    // Quên máy được tin của CHÍNH MÌNH (một máy / mọi máy): lần đăng nhập PIN sau trên máy đó bị hỏi mã. Máy không phải của mình / đã quên → 404.
    route("POST", "/api/account/mfa/trusted/:id/forget", "staff", async ({ env, staff, params }) => {
      const id = params.id!;
      if (!UUID_RE.test(id)) return error(404, "not_found", "Không tìm thấy máy này.");
      const r = await quenMayStatement(env.DB, id, staff.id, new Date().toISOString()).run();
      if ((r.meta.changes ?? 0) === 0) return error(404, "not_found", "Không tìm thấy máy này.");
      return json({ ok: true });
    }),

    route("POST", "/api/account/mfa/trusted/forget-all", "staff", async ({ env, staff }) => {
      const r = await quenMoiMayStatement(env.DB, staff.id, new Date().toISOString()).run();
      return json({ revoked: r.meta.changes ?? 0 });
    }),

    // IT/Toàn quyền: sổ phiên của mọi tài khoản (tối đa 200 dòng mới nhất), lọc `staffId` và `live=1` (đang hiệu lực — kể cả lưới credentials_changed_at).
    route("GET", "/api/sessions", "admin", async ({ env, url, staff, sessionId }) => {
      if (!can(staff, "auth.session.viewAll")) return NOT_SESSION_ADMIN();
      const staffId = url.searchParams.get("staffId") || null;
      if (staffId !== null && !UUID_RE.test(staffId)) return error(400, "invalid_input", "Mã tài khoản không hợp lệ.");
      const liveOnly = url.searchParams.get("live") === "1";
      const nowIso = new Date().toISOString();
      // ADR-0238 Phần 2 (Task 5 Bước 2 — N4; vòng sửa 1 sau soát, m5): phiên của tài khoản ở Thùng rác (đã đóng cùng lô Xoá) không hiện ở sổ phiên — lọc TRONG câu listSessions, trước LIMIT 200.
      // Mở thẳng một tài khoản (`staffId`) theo luật đường dẫn mở thẳng như GET /api/staff/:id/roles: tài khoản ở Thùng rác ⇒ 410 cho ghế xem được sổ phiên mà không giữ ô data.restore;
      // Toàn quyền mở thẳng được (ruling 8a). Hôm nay auth.session.viewAll và data.restore cùng chỉ Toàn quyền ⇒ nhánh 410 là lưới cho ngày ô xem sổ phiên mở rộng.
      if (staffId !== null) { const x = await xetMoThangDaXoa(staff, () => taiKhoanTrongThungRac(env.DB, staffId)); if ("chan" in x) return x.chan; }
      const rows = await listSessions(env.DB, staffId, liveOnly, nowIso);
      const owners = await chuPhienTheoId(env.DB, [...new Set(rows.map((r) => r.staff_id))]);
      // Nút "Gỡ phiên + đặt lại PIN" chỉ hiện khi route reset-pin sẽ nhận: MỘT hàm datLaiPinDuoc (src/shared/roles.ts) — hai ô, không phải chính mình,
      // cấp dưới, luật quyền tiền (ADR-0090 đ2). Máy chủ tính để giao diện không chép luật cấp bậc.
      const sessions = rows.map((r) => {
        const o = owners.get(r.staff_id);
        const datLaiPinDuoc = !!o && datLaiPinDuocTheoDong(staff, { id: r.staff_id, permissions: o.permissions });
        return { ...toSessionDto(r, o?.credentialsChangedAt ?? null, nowIso, sessionId), staffId: r.staff_id, staffName: o?.label ?? "", datLaiPinDuoc };
      });
      return json({ sessions: liveOnly ? sessions.filter((s) => s.live) : sessions } satisfies StaffSessionListResponse);
    }),

    // IT/Toàn quyền gỡ MỘT phiên (máy đó bị đăng xuất ngay). Gỡ được phiên của Toàn quyền khác (cùng cấp — ADR-0075 điều 7); phiên của chính mình → dùng
    // Đăng xuất. Nút "Gỡ phiên + đặt lại PIN" của giao diện gọi tuần tự route này rồi POST /api/staff/:id/reset-pin — không có route gộp; thân yêu cầu
    // (`alsoResetPin`) không được đọc ở đây.
    route("POST", "/api/sessions/:id/revoke", "admin", async (ctx) => {
      if (!can(ctx.staff, "auth.session.revoke")) return NOT_SESSION_ADMIN();
      const db = ctx.env.DB;
      const row = await getSession(db, ctx.params.id!);
      if (!row) return error(404, "not_found", "Không tìm thấy máy đăng nhập này.");
      if (row.id === ctx.sessionId) return error(409, "self_session", "Đây là máy bạn đang dùng — dùng nút Đăng xuất.");
      const at = new Date().toISOString(); // MỘT mốc giờ cho dòng phiên, dòng nhật ký và phép tính "còn sống"
      // Phiên đã chết mà dòng chưa kết thúc (hết hạn; chết theo lưới credentials_changed_at) → 409 như phiên đã kết thúc: không ghi đè lịch sử bằng 'bi_go',
      // không nhật ký, không tắt thông báo mọi máy của tài khoản. Cùng phép tính với màn sổ phiên (toSessionDto: dòng → hạn → lưới của CHỦ phiên).
      const chu = (await chuPhienTheoId(db, [row.staff_id])).get(row.staff_id);
      if (!toSessionDto(row, chu?.credentialsChangedAt ?? null, at, null).live) return error(409, "already_ended", "Máy này đã đăng xuất.");
      const res = await db.batch([
        endOneSessionStatement(db, row.id, "bi_go", at, ctx.staff.id),
        // ADR-0075 điều 8: ai gỡ (staff_id), tài khoản bị gỡ (target), mã phiên (detail) — KHÔNG IP/User-Agent. Chỉ ghi khi câu trên thật sự kết thúc phiên.
        auditStatement(db, { staffId: ctx.staff.id, action: "session_revoked", at, targetType: "staff", targetId: row.staff_id, detail: `máy đăng nhập ${row.id}` }, "changes() > 0"),
        // ADR-0075 điều 6c: bỏ máy được tin gắn với phiên này (lần sau phải nhập mã) — chỉ khi câu đầu lô thật sự kết thúc phiên; nhật ký không mang mã máy.
        trustedRevokeOfSessionStatement(db, row.id, at, ctx.staff.id),
      ]);
      if ((res[0]?.meta.changes ?? 0) === 0) return error(409, "already_ended", "Máy này đã đăng xuất.");
      // ADR-0075 điều 6(a)(b): đóng Bảng tin và tắt thông báo màn hình khoá CHỈ của đúng máy bị gỡ (đăng ký mang mã phiên này, lý do bi-go) — máy khác của
      // tài khoản (Toàn quyền nhiều máy) không đụng. Đăng ký cũ session_id NULL (trước phát hành) không biết thuộc máy nào → không tắt ở đây (lần đăng nhập
      // sau của tài khoản một máy tắt nó — tat_may_tru_phien).
      ctx.dongBangTin({ staffId: row.staff_id, sessionIds: [row.id], chiPhien: true });
      return json({ ok: true });
    }),

    // ---- Ẩn danh IP / User-Agent của phiên ĐÃ KẾT THÚC quá hạn (ADR-0126 đ8). Thời hạn = số ngày giữ phiên của chính sách riêng tư HIỆN HÀNH (gốc lắp ráp tiêm `hanGiuPhienNgay`);
    // chưa có số thì GET trả null và POST trả 409 — mã không tự đặt con số, không Cron. Ô chỉ Toàn quyền (auth.session.policy). Câu ghi do auth cấp; ghi nhật ký trong CÙNG lô. ----
    route("GET", "/api/sessions/an-danh-cu", "admin", async ({ env, staff, hanGiuPhienNgay }) => {
      if (!can(staff, "auth.session.policy")) return NOT_SESSION_POLICY();
      const han = await hanGiuPhienNgay();
      if (han === null) return json({ hanNgay: null, soPhien: 0 } satisfies PhienCuAnDanhResponse);
      const soPhien = await demPhienCanAnDanh(env.DB, new Date(Date.now() - han * MOT_NGAY_MS).toISOString());
      return json({ hanNgay: han, soPhien } satisfies PhienCuAnDanhResponse);
    }),

    route("POST", "/api/sessions/an-danh-cu", "admin", async ({ env, staff, hanGiuPhienNgay }) => {
      if (!can(staff, "auth.session.policy")) return NOT_SESSION_POLICY();
      const han = await hanGiuPhienNgay();
      if (han === null) return error(409, "chua_co_thoi_han", "Chính sách riêng tư chưa có thời hạn giữ thông tin máy đã đăng xuất — chưa ẩn danh được.");
      const db = env.DB;
      const at = new Date().toISOString();
      const ketThucTruoc = new Date(Date.parse(at) - han * MOT_NGAY_MS).toISOString(); // MỘT mốc cho câu đếm, câu ghi và nhật ký
      const soDuKien = await demPhienCanAnDanh(db, ketThucTruoc);
      if (soDuKien === 0) return json({ daAnDanh: 0 } satisfies PhienCuAnDanhKetQua); // không có việc ⇒ không ghi nhật ký
      const kq = await db.batch([
        anDanhPhienCuStatement(db, ketThucTruoc, at, staff.id),
        // Chỉ số đếm + mốc (giờ VN) — KHÔNG IP, User-Agent, tên.
        auditStatement(db, { staffId: staff.id, action: "sessions_anonymized", at, targetType: "system", targetId: "phien", detail: `${soDuKien} máy đã đăng xuất trước ${vnDateTimeText(ketThucTruoc)}` }, "changes() > 0"),
      ]);
      const daAnDanh = kq[0]?.meta.changes ?? 0;
      if (daAnDanh !== soDuKien) console.warn(JSON.stringify({ level: "warn", event: "session_anonymize_count_drift", estimated: soDuKien, actual: daAnDanh }));
      return json({ daAnDanh } satisfies PhienCuAnDanhKetQua);
    }),

    // ---- Chính sách đăng nhập (ADR-0085). Ở module accounts vì lưu ghi nhật ký session_policy_changed trong CÙNG lô (auth không import audit). ----
    route("GET", "/api/sessions/policy", "admin", async ({ env, staff }) => {
      if (!can(staff, "auth.session.policy")) return NOT_SESSION_POLICY();
      return json({ rows: chinhSachDto(await docChinhSachPhien(env.DB)) } satisfies SessionPolicyResponse);
    }),

    // Xem trước: số phiên sẽ kết thúc + số người nếu tập "Nhiều máy" thành đúng `nhieuMay` (cùng mẩu điều kiện SQL với lô siết thật).
    route("GET", "/api/sessions/policy/preview", "admin", async ({ env, url, staff }) => {
      if (!can(staff, "auth.session.policy")) return NOT_SESSION_POLICY();
      const tap = docTapNhieuMayThamSo(url.searchParams.get("nhieuMay"));
      if (!tap.ok) return error(400, "invalid_input", tap.message);
      return json((await demSietTheoTap(env.DB, tap.value, new Date().toISOString())) satisfies SessionPolicyPreviewResponse);
    }),

    route("PUT", "/api/sessions/policy", "admin", async (ctx) => {
      if (!can(ctx.staff, "auth.session.policy")) return NOT_SESSION_POLICY();
      const parsed = kiemThayDoiChinhSach((await readJson(ctx.request))?.thayDoi);
      if (!parsed.ok) return error(400, "invalid_input", parsed.message);
      const db = ctx.env.DB;
      const at = new Date().toISOString(); // MỘT mốc cho dòng chính sách, nhật ký, phiên bị kết thúc
      const hienHanh = await docChinhSachPhien(db);
      // Siết khi có quyền chuyển sang Một máy. Số đếm cho nhật ký lấy bằng CÙNG câu với xem trước, ngay trước lô (auditStatement nhận chuỗi cố định); lệch với số
      // RETURNING thật (chỉ khi có đăng nhập chen giữa) → một dòng log cảnh báo không dữ liệu cá nhân. Ghi là lựa chọn bề mặt ở sổ thi công.
      const siet = parsed.value.some((t) => !t.multi);
      const dem = siet ? await demSietTheoTap(db, tapNhieuMaySau(hienHanh, parsed.value), at) : { soPhien: 0, soNguoi: 0 };
      const lo = siet ? sietTheoTapStatements(db, at, ctx.staff.id) : null;
      let kq: D1Result[];
      try {
        kq = await db.batch([
          ...luuChinhSachStatements(db, { thayDoi: parsed.value, at, by: ctx.staff.id }),
          auditStatement(db, { staffId: ctx.staff.id, action: "session_policy_changed", at, targetType: "staff", detail: moTaThayDoiChinhSach(parsed.value, dem) }),
          ...(lo?.statements ?? []),
        ]);
      } catch (e) {
        if (laLoiChinhSachCu(e)) return POLICY_STALE();
        throw e;
      }
      const ketThuc = lo ? lo.ketQua(kq) : { sessionIds: [], staffIds: [] };
      if (ketThuc.sessionIds.length !== dem.soPhien) {
        console.warn(JSON.stringify({ level: "warn", event: "session_policy_count_drift", estimated: dem.soPhien, actual: ketThuc.sessionIds.length }));
      }
      // ADR-0085 Q3: MỘT lời gọi cho cả danh sách — đóng Bảng tin + tắt thông báo CHỈ của các máy vừa bị kết thúc (máy giữ lại, đăng ký chưa gắn phiên không đụng).
      if (ketThuc.sessionIds.length) ctx.dongBangTin({ phienKetThuc: ketThuc.sessionIds });
      return json({ rows: chinhSachDto(await docChinhSachPhien(db)), soPhien: ketThuc.sessionIds.length, soNguoi: ketThuc.staffIds.length } satisfies SessionPolicySaveResponse);
    }),
  ],
};
