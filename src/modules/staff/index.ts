// API công khai của module staff — module khác CHỈ import từ file này. Không có route: API quản trị ở module `accounts`.
// staff sở hữu bảng `staff`, `stf_*` và luật tài khoản; các hàm ghi trả về CÂU LỆNH D1 chưa chạy để module gọi (accounts) gộp cùng nhật ký
// audit vào một db.batch() — đổi tài khoản và ghi dấu vết thành công/thất bại cùng nhau. Tên người thuộc hồ sơ (module parties):
// tạo/đổi tên tài khoản gọi hàm của parties (cạnh staff → parties, ADR-0002); staff.full_name/role là cột chết (ADR-0005).
import {
  accountRolesOf, closeAccountRoleStatement, dauXacMinhTheoHoSo, hoSoCaNhanKhop, hoSoMangNhanDoiTac, newPersonStatements, openAccountRoleStatement, openRoleCodesByParty, partySummary, renamePersonStatements,
  reopenAccountRoleStatement, splitPersonName, tenLoaiVai, validatePersonFullName, type AccountRole,
} from "../parties";
import { hashPin, verifyDummy, verifyPin } from "./password";
import { isValidPin, normalizePhone } from "./phone";
import {
  accountIdOfParty, trangThaiEmailDangNhapRow, cauChotChinhSach, cauChotDoiCongTac, cauChotQuanTriKhac, cauChotToanQuyenKhac, chenChinhSachStatement, demTaiKhoanKieuCuGiuQuyen, docDauVanChinhSach, docHangChinhSach, docHangTaiKhoanCongTac, docNguoiCapRiengQuyenXoa, DAU_VAN_NGAN_CACH_DONG, DAU_VAN_NGAN_CACH_PHAN, closeAdjustmentStatement, closePermissionStatement, countActiveAdmins, findById, findByLoginEmail, findByPhone, insertAdjustmentStatement, insertPermissionStatement,
  insertStaffInactiveStatement, insertStaffStatement, labelsByIds, listAll, mfaDeadlinesRow, mfaEnrollSetRow, mfaGraceAll, mfaGraceIfNullRow, openAdjustments, parsePermissions, partiesWithAccount, partiesWithOrgLink, phonesByParty, recordLoginRow, sessionOwnersByIds, setPinActivateStatement, setLoginEmailActivateStatement, setPinStatement as setPinRow, taiKhoanChoXacMinhRows, touchCredentialsStatement, updateStaffStatement, upsertThanhDuoiStatement,
  demToanQuyenConLai as demToanQuyenConLaiRow, dinhDanhDangNhapDaDungRow, datEmailDangNhapRow, goEmailDangNhapRow,
  type AdjustmentRow, type StaffRow,
} from "./repository";
import {
  CAU_TAI_KHOAN_GOC, CAU_TOAN_QUYEN_CUOI, KHONG_NHAN_VAI_NOI_BO, canManageAccount, checkAccountChange, coQuyenNoiBo, generatePin, isWeakPin, MFA_ENROLL_WINDOW_MS, mfaGraceOnCreate, mfaGraceOnReactivate, mfaKhiThanhNoiBo, mfaSauDoiQuyen, moNoiBoChoHoSoCoNhanProblem, partyAccountVerdict,
  validateFreshPin,
} from "./rules";
import type { PartyMatchResponse, StaffAccount, StaffProfile } from "../../shared/contracts";
import { PERMISSION_CODES, type PermissionCode } from "../../shared/permissions";
import { CHINH_SACH_QUYEN_XOA_TAT, GOC_QUYEN_XOA_THU_TU, ROLES, ROLE_CODES, dauVanChinhSach, effectivePermissions, rolesLabelTheo, groupOf, isRoleCode, type ChinhSachQuyenXoa, type GocQuyenXoa, type RoleAssignment, type RoleCode } from "../../shared/roles";
import { docGhim } from "../../shared/muc-giao-dien";
import { docDinhDanh } from "../../shared/dinh-danh-dang-nhap";
import { taiKhoanTuHang } from "../../shared/quyen-xoa-theo-vai";
import { addDays, vnToday } from "../../shared/vn-date";

export type { StaffAccount, StaffProfile };
/** Số Toàn quyền đang hoạt động KHÁC tài khoản `id` — đầu vào của `checkAccountChange` ở các route ngưng / đổi quyền / đổi vai (CÙNG biểu thức với câu bảo vệ trong lô ghi và lệnh Xoá tài khoản). */
export const demToanQuyenKhacHoatDong = (db: D1Database, id: string): Promise<number> => demToanQuyenConLaiRow(db, id);
export {
  CAU_TAI_KHOAN_GOC, CAU_TOAN_QUYEN_CUOI, KHONG_NHAN_VAI_NOI_BO, MFA_ENROLL_WINDOW_MS, canManageAccount, checkAccountChange, countActiveAdmins, generatePin, hashPin, isValidPin, isWeakPin, mfaKhiThanhNoiBo,
  mfaGraceOnReactivate, mfaSauDoiQuyen, moNoiBoChoHoSoCoNhanProblem, normalizePhone, touchCredentialsStatement, updateStaffStatement, validateFreshPin,
};

/**
 * ADR-0117 điều 4, chiều 2 — hồ sơ `partyId` có đang mang loại đối tác được hưởng không (hàm công bố của parties). `accounts` hỏi qua đây (không có cạnh
 * accounts → parties) rồi gọi hàm thuần moNoiBoChoHoSoCoNhanProblem TRƯỚC mọi lô ghi.
 */
export async function hoSoCoNhanDoiTac(db: D1Database, partyId: string): Promise<boolean> {
  return (await hoSoMangNhanDoiTac(db, [partyId])).has(partyId);
}

/**
 * HÀM CÔNG BỐ (ADR-0125 đ3, đ5) — CHỈ gốc lắp ráp gọi (tiêm `ctx.taiKhoanXacMinh`): mọi tài khoản (id, quyền ĐANG HIỆU LỰC, đang hoạt động, hồ sơ gắn) cho route xác minh phiếu
 * tự khai của `parties` (cấp bậc, "còn ai xác minh được"). Không SĐT, email, tên. MỘT truy vấn D1.
 */
export const taiKhoanChoXacMinh = (db: D1Database): Promise<{ id: string; permissions: PermissionCode[]; active: boolean; partyId: string | null }[]> => taiKhoanChoXacMinhRows(db);

/**
 * HÀM CÔNG BỐ (ruling R-P20 của điều phối — ADR-0049 kế hoạch mục 1.8 / R-P11): TÊN HIỂN THỊ của các tài khoản theo id — nhãn "người bấm" trên nhật ký chuyến
 * của van-chuyen. CHỈ gốc lắp ráp gọi (tiêm `ctx.nhanNhanVien`) — van-chuyen không import staff. Chỉ tên (view `v_stf_staff_label`): không SĐT, email, quyền.
 */
export const nhanNhanVienTheoId = (db: D1Database, ids: readonly string[]): Promise<Map<string, string>> => labelsByIds(db, ids);

/**
 * HÀM CÔNG BỐ (ADR-0075 điều 7) — `accounts` gọi cho route xem sổ phiên: tên hiển thị + mốc `credentials_changed_at` (mili-giây) của các tài khoản theo id,
 * để trạng thái phiên tính cả theo lưới (phiên cấp trước lần đổi PIN/gỡ Face ID không hiện "Đang hiệu lực"), và mã quyền đang mở — để route tính
 * "đặt lại PIN được không" bằng CÙNG luật cấp bậc với route reset-pin (canManageAccount). Không SĐT.
 */
export const chuPhienTheoId = (
  db: D1Database,
  ids: readonly string[],
): Promise<Map<string, { label: string; credentialsChangedAt: number | null; permissions: PermissionCode[] }>> =>
  sessionOwnersByIds(db, ids);

/**
 * HÀM CÔNG BỐ (ADR-0210 Đ3): dấu xác minh của hồ sơ gắn các tài khoản — CHỈ route Quản lý tài khoản (cổng `account.view`) gọi. Mọi hồ sơ ở đây CÓ tài khoản nên khách lẻ không xuất hiện.
 * Trả theo mã hồ sơ; tài khoản chưa có hồ sơ (`partyId` null) không có dấu.
 */
export async function dauXacMinhTaiKhoan(db: D1Database, partyIds: readonly (string | null)[], homNay: string): Promise<Map<string, import("../../shared/dau-xac-minh").DauXacMinh | null>> {
  const ids = partyIds.flatMap((p) => (p ? [p] : []));
  return dauXacMinhTheoHoSo(db, ids, homNay, new Set(ids));
}

/** HÀM CÔNG BỐ (ADR-0213; mốc B1 Task 14): mã hồ sơ (trong tập) đang có liên kết «Người quản lý của» / «Thành viên của» — CHỈ route Quản lý tài khoản gọi, để không báo «thiếu vai trò» cho tài khoản chỉ làm cho tổ chức. */
export const hoSoCoLienKetToChuc = (db: D1Database, partyIds: readonly (string | null)[]): Promise<Set<string>> => partiesWithOrgLink(db, partyIds.flatMap((p) => (p ? [p] : [])));

/** HÀM CÔNG BỐ (ADR-0068 Đ8) — CHỈ gốc lắp ráp gọi (ctx.gopHoSo.soDangNhap): SĐT đăng nhập theo hồ sơ, cho lý do "số đăng nhập trùng số liên hệ". */
export const soDangNhapTheoHoSo = (db: D1Database): Promise<{ partyId: string; phone: string }[]> => phonesByParty(db);

/**
 * Kiểm họ tên của tài khoản theo đúng giới hạn sẽ ghi vào hồ sơ (`pty_person`, CHECK của migration 0011) — trả thông báo lỗi hoặc null.
 * Giới hạn do module parties giữ (một nguồn duy nhất); `accounts` gọi hàm này để trả 400 thay vì để `db.batch()` vỡ thành 500.
 */
export function checkStaffName(fullName: string): string | null {
  const checked = validatePersonFullName(fullName);
  return checked.ok ? null : checked.message;
}

function toProfile(s: StaffRow): StaffProfile {
  return { id: s.id, fullName: s.label, phone: s.phone, partyId: s.party_id, permissions: parsePermissions(s.permissions) };
}

function toAccount(s: StaffRow): StaffAccount {
  return { ...toProfile(s), active: s.active === 1, createdAt: s.created_at, lastLoginAt: s.last_login_at };
}

/** Dòng tài khoản (kèm pin_hash) theo ô định danh của màn Đăng nhập (ADR-0257 Đ6.2): có «@» ⇒ email đăng nhập (chữ thường hoá), không ⇒ số. Sai dạng ⇒ null. Kể cả tài khoản ngưng. */
async function timTheoDinhDanh(db: D1Database, raw: string) {
  const dd = docDinhDanh(raw);
  if (dd === null) return null;
  return dd.kieu === "SO" ? findByPhone(db, dd.so) : findByLoginEmail(db, dd.email);
}

/**
 * Trả hồ sơ nhân viên nếu định danh (số điện thoại, hoặc email đăng nhập — ADR-0257 Đ6.2) + PIN đúng và tài khoản còn hoạt động; ngược lại null. Mọi ca sai đi cùng một đường
 * (định danh lạ vẫn băm PIN giả) để route trả cùng một thân 401.
 */
export async function authenticate(db: D1Database, dinhDanh: string, pin: string): Promise<StaffProfile | null> {
  const staff = await timTheoDinhDanh(db, dinhDanh);
  if (!staff) {
    await verifyDummy(pin);
    return null;
  }
  const ok = await verifyPin(pin, staff.pin_hash);
  if (!ok || !staff.active) return null;
  return toProfile(staff);
}

/**
 * Ghi nhận một lần đăng nhập THÀNH CÔNG (`staff.last_login_at`, ISO UTC) — `POST /api/auth/login` (PIN) VÀ `POST /api/auth/passkey/login` (Face ID, ADR-0016)
 * đều gọi. KHÔNG đặt trong `verifyPinThrottled`: hàm đó dùng chung với đổi PIN, ghi ở đó thì mỗi lần đổi PIN thành "một lần đăng nhập". Chỉ ghi thời điểm,
 * không ghi SĐT/PIN vào đâu cả.
 */
export async function recordLogin(db: D1Database, id: string, at: string): Promise<void> {
  await recordLoginRow(db, id, at);
}

/**
 * Lấy nhân viên đang hoạt động theo id (xác thực lại phiên mỗi request) — MỘT truy vấn D1 kèm tên và quyền.
 * `sessionIssuedAt` (mili-giây Unix): phiên phát hành trước lần đổi/đặt lại PIN gần nhất bị coi là hết hiệu lực.
 */
export async function getActiveStaff(db: D1Database, id: string, sessionIssuedAt?: number): Promise<StaffProfile | null> {
  const staff = await findById(db, id);
  if (!staff || !staff.active) return null;
  if (sessionIssuedAt !== undefined && staff.credentials_changed_at !== null && staff.credentials_changed_at > sessionIssuedAt) return null;
  // ADR-0187 Đ2.3: nút thanh dưới đã chọn đi kèm hồ sơ của phiên (không thêm câu đọc). Chỉ khi có; quyền mở từng trang lọc lại lúc vẽ (ghimDuoc).
  const thanhDuoi = docGhim(staff.thanh_duoi);
  // ADR-0257 Đ6.3: email đăng nhập (chỉ tài khoản do máy mở có) đi kèm hồ sơ của phiên để trang Tôi hiện «Đăng nhập bằng…» — không thêm câu đọc; vắng ⇒ không có trường.
  return { ...toProfile(staff), ...(thanhDuoi.length ? { thanhDuoi } : {}), ...(staff.login_email ? { loginEmail: staff.login_email } : {}) };
}

/**
 * Câu (CHƯA chạy) ghi nút thanh dưới của CHÍNH tài khoản `staffId` (ADR-0187 Đ2.3) — `accounts` gộp cùng nhật ký trong một lô. `trang` đã qua kiemGhim
 * (src/shared/muc-giao-dien.ts) ở route; mảng rỗng = «Về mặc định» (cột NULL, không xoá dòng).
 */
export const datThanhDuoiStatement = (db: D1Database, staffId: string, trang: readonly string[], at: string): D1PreparedStatement =>
  upsertThanhDuoiStatement(db, staffId, trang.length ? trang.join(",") : null, at);

/**
 * HÀM CÔNG BỐ (ADR-0074) — module auth gọi ở cổng lớp hai của đăng nhập PIN: hạn ân hạn 14 ngày (`mfa_grace_until`) và cửa sổ bật lại 24 giờ sau khi
 * Quản trị/Toàn quyền tắt lớp hai (`mfa_enroll_until`), ISO UTC hoặc null. Tài khoản không có → cả hai null (cổng đóng cửa an toàn với tài khoản nội bộ).
 */
export async function mfaDeadlinesOf(db: D1Database, id: string): Promise<{ graceUntil: string | null; enrollUntil: string | null }> {
  const r = await mfaDeadlinesRow(db, id);
  return { graceUntil: r?.mfa_grace_until ?? null, enrollUntil: r?.mfa_enroll_until ?? null };
}

/** HÀM CÔNG BỐ (kế hoạch Task 6) — nhãn "Hai lớp" ở danh sách Quản lý tài khoản: hạn ân hạn của mọi tài khoản theo id (ISO UTC hoặc null). */
export const mfaGraceTheoId = (db: D1Database): Promise<Map<string, string | null>> => mfaGraceAll(db);
/**
 * Câu (CHƯA chạy) đặt hạn ân hạn `until` cho tài khoản đang hoạt động CHỈ khi hạn đang NULL (ADR-0074 điều 1: trở thành nội bộ, kích hoạt lại; vòng sửa 1
 * Task 6: hạn đã qua không gia hạn tự động). `until` tính bằng mfaKhiThanhNoiBo / mfaGraceOnReactivate (null ⇒ người gọi không nối câu này).
 */
export const mfaGraceIfNullStatement = (db: D1Database, id: string, until: string): D1PreparedStatement => mfaGraceIfNullRow(db, id, until);
/** Câu (CHƯA chạy) đặt / xoá cửa sổ bật lại lớp hai `mfa_enroll_until` (ADR-0074 điều 5). Auth gọi với null trong lô bật xong ở bước đăng nhập. */
export const mfaEnrollWindowStatement = (db: D1Database, id: string, until: string | null): D1PreparedStatement => mfaEnrollSetRow(db, id, until);

export async function getStaffAccount(db: D1Database, id: string): Promise<StaffAccount | null> {
  const s = await findById(db, id);
  return s ? toAccount(s) : null;
}

/** Tài khoản của một hồ sơ (ADR-0142: ý định mời Bán hàng nằm trên đơn dưới dạng hồ sơ, kiểm lại phải đi từ hồ sơ sang tài khoản). Hồ sơ không có tài khoản ⇒ null. */
export async function getStaffAccountOfParty(db: D1Database, partyId: string): Promise<StaffAccount | null> {
  const id = await accountIdOfParty(db, partyId);
  return id ? getStaffAccount(db, id) : null;
}

/**
 * ADR-0013 điều 4 — gốc lắp ráp tiêm vào `ctx.partyAccount` (module `parties` không import `staff`). Trả KẾT LUẬN, không trả id/quyền
 * của tài khoản. Hai lượt đọc: id theo hồ sơ, rồi tài khoản đầy đủ (có quyền) bằng hàm đã có.
 */
export async function accountOfParty(
  db: D1Database,
  actor: { id: string; permissions: readonly PermissionCode[] },
  partyId: string,
): Promise<{ linked: false } | { linked: true; manageable: boolean; vaiAn: boolean; coQuyenNoiBo: boolean }> {
  const id = await accountIdOfParty(db, partyId);
  const target = id ? await getStaffAccount(db, id) : null;
  const shown = id && !target ? { id, permissions: ["SUPER_ADMIN"] as PermissionCode[] } : target;
  const v = partyAccountVerdict(actor, shown);
  // ADR-0044: hồ sơ gắn tài khoản Toàn quyền là "vai ẩn" — parties lọc lịch sử vai khi người xem không giữ Toàn quyền.
  // ADR-0117 điều 4 (vế 3): tài khoản có quyền nội bộ — bản giả «Toàn quyền ẩn» ở trên cho true (siết).
  return v.linked ? { ...v, vaiAn: shown!.permissions.includes("SUPER_ADMIN"), coQuyenNoiBo: coQuyenNoiBo(shown!.permissions) } : v;
}

export async function listStaffAccounts(db: D1Database): Promise<StaffAccount[]> {
  return (await listAll(db)).map(toAccount);
}

/**
 * HÀM CÔNG BỐ (ADR-0257 Đ1.2 e) cho dang-ky: `phone` (đã chuẩn hoá) đã là số đăng nhập, hoặc `email` đã là email đăng nhập, của một tài khoản nào — kể cả tài khoản ngưng, ở Thùng rác.
 * Chỉ trả đúng / sai (không mã tài khoản). Không tự kiểm quyền.
 */
export const dinhDanhDangNhapDaDung = (db: D1Database, phone: string, email: string): Promise<boolean> => dinhDanhDangNhapDaDungRow(db, phone, email.trim().toLowerCase());

/**
 * HÀM CÔNG BỐ (ADR-0263 Đ3) cho dang-ky: `email` là email đăng nhập của tài khoản đang hoạt động («hoat-dong»), của tài khoản ngưng / chưa kích hoạt / ở Thùng rác («ngung»), hay không
 * của ai (null). CHỈ trạng thái, không mã tài khoản. Chỉ gọi SAU khi người đăng ký đã nhập đúng mã gửi tới chính email đó. Không tự kiểm quyền.
 */
export const trangThaiEmailDangNhap = (db: D1Database, email: string): Promise<"hoat-dong" | "ngung" | null> => trangThaiEmailDangNhapRow(db, email.trim().toLowerCase());

/** HÀM CÔNG BỐ (ADR-0257 Đ4.2) cho dang-ky: email đăng nhập của tài khoản `id` (nơi nhận thư «Cần bổ sung» của hậu kiểm) — null khi không có. Không trả gì khác; không tự kiểm quyền. */
export async function emailDangNhapCuaTaiKhoan(db: D1Database, id: string): Promise<string | null> {
  return (await findById(db, id))?.login_email ?? null;
}

/**
 * HÀM CÔNG BỐ (ADR-0259 Đ2.2) cho accounts: câu (CHƯA chạy) đặt email đăng nhập của tài khoản `id` — accounts gộp với dòng nhật ký vào MỘT lô, SAU khi auth đã tiêu mã
 * (cách (b)). `email` đã chuẩn hoá. Trùng tài khoản khác ⇒ chỉ mục staff_login_email_uq làm lô hỏng («UNIQUE constraint failed: staff.login_email»). Không tự kiểm quyền.
 */
export const datEmailDangNhapStatements = (db: D1Database, id: string, email: string): D1PreparedStatement[] => [datEmailDangNhapRow(db, id, email)];
/** HÀM CÔNG BỐ (ADR-0259 Đ6, câu 1 = a): câu (CHƯA chạy) gỡ email đăng nhập của tài khoản `id` về rỗng — lô Thực hiện phiếu xoá dữ liệu cá nhân và lô Xoá tài khoản. */
export const goEmailDangNhapStatements = (db: D1Database, id: string): D1PreparedStatement[] => [goEmailDangNhapRow(db, id)];

/** HÀM CÔNG BỐ (ADR-0257 Đ6.2) cho auth: tài khoản theo ô định danh của màn Đăng nhập (số hoặc email đăng nhập) — cổng bảo trì tra theo email như theo số. Không tự kiểm quyền. */
export async function findStaffByLogin(db: D1Database, dinhDanh: string): Promise<StaffAccount | null> {
  const s = await timTheoDinhDanh(db, dinhDanh);
  return s ? toAccount(s) : null;
}

export async function findStaffByPhone(db: D1Database, phone: string): Promise<StaffAccount | null> {
  const s = await findByPhone(db, phone);
  return s ? toAccount(s) : null;
}

/**
 * Câu lệnh tạo tài khoản: hồ sơ PERSON + vai trò hồ sơ STAFF (của parties) + tài khoản + quyền, theo thứ tự khoá ngoại; PIN ngẫu nhiên
 * (chỉ trả PIN thô ở đây để hiện một lần; DB chỉ lưu hash). `fullName` đã được người gọi kiểm không rỗng.
 * SĐT đăng nhập KHÔNG được sao chép thành liên hệ của hồ sơ (ADR-0001 mục 5).
 */
export async function createAccountStatements(
  db: D1Database,
  input: { fullName: string; phone: string; permissions: readonly PermissionCode[] },
  actorId: string | null,
): Promise<{ id: string; partyId: string; pin: string; statements: D1PreparedStatement[] }> {
  const now = new Date();
  const at = now.toISOString();
  const today = vnToday(now);
  const name = splitPersonName(input.fullName);
  if (!name) throw new Error("createAccountStatements: họ tên rỗng");
  const person = newPersonStatements(db, { name, roles: [{ roleTypeCode: "STAFF", locationId: null, from: today, to: null }], contactsFrom: today }, actorId, at);
  const id = crypto.randomUUID();
  const pin = generatePin();
  return {
    id,
    partyId: person.partyId,
    pin,
    statements: [
      ...person.statements,
      insertStaffStatement(db, { id, phone: input.phone, pinHash: await hashPin(pin), createdAt: at, partyId: person.partyId, mfaGraceUntil: mfaGraceOnCreate(input.permissions, now.getTime()) }),
      ...input.permissions.map((code) => insertPermissionStatement(db, id, code, actorId, at, false)),
    ],
  };
}

/**
 * Tạo tài khoản TẮT trên hồ sơ CÓ SẴN (ADR-0207 Đ5; đợt 1 Task 7) cho lô duyệt phiếu đăng ký: chỉ `staff` (`active = 0`) + `stf_permission` theo quyền hiệu lực của vai.
 * Không sinh hồ sơ, không mở vai (`parties` mở vai TRƯỚC trong cùng lô — LC-1 đòi vai đã mở); không chỉnh tay. PIN ngẫu nhiên chỉ để lấp cột, được băm và KHÔNG trả ra:
 * không ai trong công ty biết PIN nào cho tới khi người đăng ký tự đặt (`datPinKichHoatStatements`). Trả câu CHƯA CHẠY, không đọc gì phụ thuộc câu khác của lô; `id` sinh sẵn.
 */
export async function createAccountOnPartyStatements(
  db: D1Database,
  /** `loginEmail` tuỳ chọn (ADR-0257 Đ6.1): lô mở của tác nhân truyền — email đăng nhập ghi NGAY ở câu tạo tài khoản (tài khoản khác tự thêm sau — ADR-0259). */
  input: { partyId: string; phone: string; roles: readonly RoleCode[]; loginEmail?: string | null },
  actorId: string,
  at: string,
): Promise<{ id: string; statements: D1PreparedStatement[]; permissions: PermissionCode[] }> {
  // Chỉ vai bên ngoài (dòng dưới ném nếu có quyền nội bộ) — không bao giờ nhận «Quyền xoá» qua công tắc, nên chính sách không đổi kết quả: dùng hằng «mọi công tắc tắt».
  const { permissions } = effectivePermissions(input.roles, { adds: [], removes: [] }, CHINH_SACH_QUYEN_XOA_TAT);
  if (permissions.length === 0) throw new Error("createAccountOnPartyStatements: vai trò không mang quyền nào"); // LC-1c không bắt được tài khoản không quyền
  // Chỉ vai bên ngoài (đợt 1: bốn loại đối tác mở): biến thể này không ghi ân hạn lớp hai nên không nhận quyền nội bộ.
  if (coQuyenNoiBo(permissions)) throw new Error("createAccountOnPartyStatements: chỉ dùng cho vai trò bên ngoài");
  const id = crypto.randomUUID();
  return {
    id,
    permissions,
    statements: [
      insertStaffInactiveStatement(db, { id, phone: input.phone, pinHash: await hashPin(generatePin()), createdAt: at, partyId: input.partyId, loginEmail: input.loginEmail ?? null }),
      ...permissions.map((code) => insertPermissionStatement(db, id, code, actorId, at, false)),
    ],
  };
}

/**
 * Tạo tài khoản TẮT cho người mang LOẠI ĐỐI TÁC do Kế toán thêm (ADR-0212 Đ3; đợt 2 Task 2). Loại đó thuộc nhóm OTHER nên KHÔNG sinh quyền theo vai: quyền Đối tác (`PARTNER`) được cấp
 * bằng một dòng quyền + MỘT dòng chỉnh tay `ADD PARTNER` (lý do do người gọi đưa, không dữ liệu cá nhân) — để lần «Lưu vai» ở Quản lý tài khoản sau này không gỡ mất quyền
 * (`roleChangeStatements` giữ dòng chỉnh tay còn khớp). Như `createAccountOnPartyStatements`: câu CHƯA CHẠY, PIN ngẫu nhiên không trả ra, hồ sơ và vai do `parties` mở TRƯỚC trong cùng lô
 * (LC-1c đòi hồ sơ mang vai loại đối tác lúc mở quyền). Dùng lại được cho người chỉ làm cho tổ chức (Task 13).
 */
export async function createPartnerAccountOnPartyStatements(
  db: D1Database,
  /** `loginEmail` tuỳ chọn (ADR-0257 Đ6.1) như `createAccountOnPartyStatements`. */
  input: { partyId: string; phone: string; reason: string; loginEmail?: string | null },
  actorId: string,
  at: string,
): Promise<{ id: string; statements: D1PreparedStatement[] }> {
  const id = crypto.randomUUID();
  return {
    id,
    statements: [
      insertStaffInactiveStatement(db, { id, phone: input.phone, pinHash: await hashPin(generatePin()), createdAt: at, partyId: input.partyId, loginEmail: input.loginEmail ?? null }),
      insertPermissionStatement(db, id, "PARTNER", actorId, at, false),
      insertAdjustmentStatement(db, { staffId: id, code: "PARTNER", direction: "ADD", reason: input.reason, at, actorId, guarded: false }),
    ],
  };
}

/** Kích hoạt (ADR-0207 Đ6): đặt PIN người đăng ký tự chọn (đã băm), bật tài khoản, đẩy `credentials_changed_at` (= `at`, mili giây). Chỉ tác động tài khoản đang TẮT. */
export const datPinKichHoatStatements = (db: D1Database, staffId: string, pinHash: string, at: number, emailDaChungMinh?: string): D1PreparedStatement[] => {
  // `emailDaChungMinh`: email người đăng ký vừa chứng minh bằng mã mới ⇒ thành email đăng nhập (câu này TRƯỚC câu đặt PIN — câu canh của lô đọc số dòng của câu đặt PIN).
  // Quá 200 ký tự (CHECK của cột login_email, migration 0228) ⇒ bỏ câu gán, không để cả lô kích hoạt hỏng.
  const email = emailDaChungMinh?.trim().toLowerCase() ?? "";
  return [...(email && email.length <= 200 ? [setLoginEmailActivateStatement(db, staffId, email)] : []), setPinActivateStatement(db, staffId, pinHash, at)];
};

/**
 * Đổi tên hiển thị của tài khoản = đổi tên hồ sơ (parties). Trả null nếu tài khoản chưa có hồ sơ (khoảng giữa hai lần triển khai N1).
 * `onlyIfPrevApplied` = true khi người gọi ghép các câu này vào một batch có CÂU CHỐT thắng/thua đứng trước: đổi tên chỉ áp dụng nếu
 * câu ngay trước đã áp dụng (`changes() > 0`), để bên thua không đổi tên nửa vời mà không có nhật ký.
 */
export function renameAccountStatements(db: D1Database, account: StaffAccount, fullName: string, actorId: string, at: string, onlyIfPrevApplied = false): D1PreparedStatement[] | null {
  const name = splitPersonName(fullName);
  return account.partyId && name ? renamePersonStatements(db, account.partyId, name, actorId, at, onlyIfPrevApplied) : null;
}

/**
 * Đặt tập quyền của tài khoản: đóng dòng quyền bị bỏ, mở dòng quyền mới (không xoá — lịch sử giữ nguyên).
 * [Đường quyền kiểu cũ PUT …/permissions — giữ như hôm nay.] Khi bỏ ADMIN, `guarded` là câu đóng ADMIN có điều kiện "còn quản trị viên hoạt động khác" và MỌI câu còn lại mang cùng điều kiện
 * (điều kiện bất biến trong giao dịch nên tất cả cùng áp dụng hoặc cùng không). Người gọi đặt `guarded` ĐẦU batch, ngay sau đó là câu nhật ký
 * `changes() > 0`, rồi đến `rest`; nếu `guarded.changes = 0` → 409 và không có gì thay đổi, không có dòng nhật ký.
 */
export function setPermissionStatements(
  db: D1Database,
  args: {
    staffId: string; current: readonly PermissionCode[]; next: readonly PermissionCode[]; actorId: string; at: string;
    /** Lô MỘT (ADR-0240 L6): không câu nào mang điều kiện «còn quản trị viên / Toàn quyền khác» — người gọi đặt `cauChotQuanTriKhac` / `cauChotToanQuyenKhac` ĐẦU lô. */ motLo?: boolean;
    /** Tài khoản đang hoạt động? (mặc định có). Chỉ tài khoản ĐANG hoạt động mất SUPER_ADMIN mới là «mất một Toàn quyền hoạt động» (cùng định nghĩa `checkAccountChange`). */ active?: boolean;
  },
): { guarded: D1PreparedStatement | null; rest: D1PreparedStatement[]; changed: boolean; goQuanTri: boolean; goToanQuyen: boolean } {
  const { staffId, current, next, actorId, at } = args;
  const removed = current.filter((c) => !next.includes(c));
  const added = next.filter((c) => !current.includes(c));
  const revokesAdmin = removed.includes("ADMIN");
  const revokesSuper = removed.includes("SUPER_ADMIN") && (args.active ?? true);
  if (args.motLo) {
    return {
      guarded: null,
      rest: [...removed.map((c) => closePermissionStatement(db, staffId, c, actorId, at, false)), ...added.map((c) => insertPermissionStatement(db, staffId, c, actorId, at, false))],
      changed: removed.length + added.length > 0,
      goQuanTri: revokesAdmin,
      goToanQuyen: revokesSuper,
    };
  }
  // Chỉ ADMIN dùng câu đóng có điều kiện (`guarded`). Toàn quyền KHÔNG: gỡ SUPER_ADMIN đi qua câu chốt NÉM LỖI `cauChotToanQuyenKhac` do route đặt ĐẦU lô (`goToanQuyen`), nên lô vẫn MỘT lô.
  return {
    guarded: revokesAdmin ? closePermissionStatement(db, staffId, "ADMIN", actorId, at, true) : null,
    rest: [
      ...removed.filter((c) => c !== "ADMIN").map((c) => closePermissionStatement(db, staffId, c, actorId, at, revokesAdmin)),
      ...added.map((c) => insertPermissionStatement(db, staffId, c, actorId, at, revokesAdmin)),
    ],
    changed: removed.length + added.length > 0,
    goQuanTri: revokesAdmin,
    goToanQuyen: revokesSuper,
  };
}

// Lô MỘT cho đường đổi vai (`motLo: true`, ADR-0240 L6): `guarded` luôn null, mọi câu không điều kiện; câu chốt «còn quản trị viên khác» do người gọi đặt đầu lô (cauChotQuanTriKhac).

/**
 * Đặt PIN mới (hash) và thu hồi mọi phiên cũ. `at` (mili-giây) = mốc `credentials_changed_at`; phiên mới cấp ngay sau phải dùng
 * CÙNG mốc (so sánh là `>`, xem `getActiveStaff`). Trả câu lệnh D1 chưa chạy (PIN thô do người gọi tự giữ để hiện một lần).
 */
export async function setPinStatement(db: D1Database, id: string, pin: string, at = Date.now()): Promise<D1PreparedStatement> {
  return setPinRow(db, id, await hashPin(pin), at);
}

/** Đổi PIN mới: kiểm tra độ mạnh. Trả thông báo lỗi hoặc null. */
export function validateNewPin(pin: unknown, currentPin: string): string | null {
  if (!isValidPin(pin)) return "PIN mới phải gồm đúng 6 chữ số.";
  if (pin === currentPin) return "PIN mới phải khác PIN hiện tại.";
  if (isWeakPin(pin)) return "PIN mới quá dễ đoán (ví dụ 123456, 111111). Hãy chọn PIN khác.";
  return null;
}

// =================================================================================================================================================
// Vai → quyền (ADR-0018 điều 3). NƠI DUY NHẤT vai ảnh hưởng quyền: đọc vai qua hàm của parties (không nhắc bảng vai — R-N1-12), tính quyền hiệu lực
// bằng src/shared/roles.ts, trả câu lệnh CHƯA chạy để accounts gộp cùng nhật ký. Tài khoản chưa gán vai mới KHÔNG bao giờ bị tính lại quyền ở đây.
// =================================================================================================================================================

/** Mã vai cũ (migration 0011) — đóng khi tài khoản được gán vai mô hình mới (đặc tả §4, §14). */
const LEGACY_ACCOUNT_ROLES: readonly string[] = ["STAFF", "SALES", "GUIDE", "AGENT"];

export interface AccountRoleState {
  /** Vai mô hình mới đang mở. Rỗng = tài khoản chưa chuyển sang cách mới (giữ nguyên quyền cũ). */
  roles: RoleCode[];
  adds: PermissionCode[];
  removes: PermissionCode[];
  /** Lý do của lần chỉnh tay gần nhất (giao diện điền sẵn); null khi không có chỉnh tay. */
  reason: string | null;
  /** Dòng vai không gắn nơi: đang mở + đóng từ hôm nay (để dựng câu đóng/mở lại). */
  rows: AccountRole[];
  adjustments: AdjustmentRow[];
}

export async function getAccountRoleState(db: D1Database, account: StaffAccount, today: string): Promise<AccountRoleState | null> {
  if (!account.partyId) return null;
  const [rows, adjustments] = await Promise.all([accountRolesOf(db, account.partyId, today), openAdjustments(db, account.id)]);
  const open = rows.filter((r) => r.validTo === null).map((r) => r.roleTypeCode);
  const adjusted = (direction: string) => PERMISSION_CODES.filter((c) => adjustments.some((a) => a.permission_type_code === c && a.direction === direction));
  return { roles: ROLE_CODES.filter((c) => open.includes(c)), adds: adjusted("ADD"), removes: adjusted("REMOVE"), reason: adjustments[0]?.reason ?? null, rows, adjustments };
}

export interface RoleChange {
  /** Câu vai (module parties) — ĐÓNG trước, MỞ sau, để trigger LC-3 không vấp khi đổi nhóm trong một lần lưu. */
  roleStatements: D1PreparedStatement[];
  adjustmentStatements: D1PreparedStatement[];
  /**
   * ADR-0240 L6 — MỘT lô cho mọi nhánh. Câu chốt ĐẦU lô (cả lô thất bại khi hỏng, khuôn DAU_CHAN_XOA): [«còn quản trị viên khác» — chỉ khi lần đổi gỡ ADMIN, dấu `quanTriKhac`] rồi
   * [«chính sách vẫn là bản vừa đọc», dấu `chinhSach`]. Mọi câu quyền / chỉnh tay bên dưới KHÔNG mang điều kiện: câu chốt đã làm hết việc, lô hỏng thì không dòng nào đổi.
   */
  chot: D1PreparedStatement[];
  permissions: { rest: D1PreparedStatement[] };
  /** Lần đổi gỡ ADMIN (để route giữ câu chỉ đường K6 và dịch dấu `quanTriKhac` thành LAST_ADMIN). */
  goQuanTri: boolean;
  /** Lần đổi làm tài khoản ĐANG hoạt động mất SUPER_ADMIN (câu chốt `toanQuyenKhac` đứng đầu lô; accounts dịch dấu thành «còn ít nhất một Toàn quyền»). */
  goToanQuyen: boolean;
  next: PermissionCode[];
  dropped: PermissionCode[];
  changed: boolean;
}

/**
 * Câu lệnh cho MỘT lần đổi vai + chỉnh tay. Người gọi đã kiểm roleAssignmentProblem + checkAccountChange. Vai bỏ đi đóng vào HÔM QUA nếu bắt đầu trước
 * hôm nay (không còn hiệu lực từ hôm nay), vào HÔM NAY nếu mới mở hôm nay; gán lại một vai vừa đóng hôm nay thì MỞ LẠI dòng đó (không chèn dòng chồng lấn).
 */
export function roleChangeStatements(
  db: D1Database,
  args: { account: StaffAccount; partyId: string; state: AccountRoleState; next: RoleAssignment; actorId: string; at: string; today: string; /** Chính sách «Quyền xoá» ĐÃ ĐỌC để tính quyền — câu chốt so lại đúng bản này (ADR-0240 L1, L6). */ chinhSach: ChinhSachQuyenXoa },
): RoleChange {
  const { account, partyId, state, next, actorId, at, today, chinhSach } = args;
  const { permissions: nextPermissions, dropped } = effectivePermissions(next.roles, next, chinhSach);
  const perm = setPermissionStatements(db, { staffId: account.id, current: account.permissions, next: nextPermissions, actorId, at, motLo: true, active: account.active });
  const guarded = false;
  const closing = state.rows.filter(
    (r) => r.validTo === null && ((isRoleCode(r.roleTypeCode) && !next.roles.includes(r.roleTypeCode)) || LEGACY_ACCOUNT_ROLES.includes(r.roleTypeCode)),
  );
  const opening = next.roles.filter((code) => !state.rows.some((r) => r.roleTypeCode === code && r.validTo === null));
  const roleStatements = [
    ...closing.map((r) => closeAccountRoleStatement(db, partyId, r.id, r.validFrom < today ? addDays(today, -1) : today, actorId, at)),
    ...opening.map((code) => {
      const closedToday = state.rows.find((r) => r.roleTypeCode === code && r.validTo === today);
      return closedToday ? reopenAccountRoleStatement(db, partyId, closedToday.id, actorId, at) : openAccountRoleStatement(db, partyId, code, today, actorId, at);
    }),
  ];
  const wanted = [...next.adds.map((c) => ({ c, d: "ADD" as const })), ...next.removes.map((c) => ({ c, d: "REMOVE" as const }))];
  const closeAdj = state.adjustments.filter((a) => !wanted.some((w) => w.c === a.permission_type_code && w.d === a.direction));
  const newAdj = wanted.filter((w) => !state.adjustments.some((a) => a.permission_type_code === w.c && a.direction === w.d));
  const adjustmentStatements = [
    ...closeAdj.map((a) => closeAdjustmentStatement(db, { id: a.id, staffId: account.id, at, actorId, guarded })),
    ...newAdj.map((w) => insertAdjustmentStatement(db, { staffId: account.id, code: w.c, direction: w.d, reason: next.reason ?? "", at, actorId, guarded })),
  ];
  return {
    roleStatements,
    adjustmentStatements,
    chot: [...(perm.goQuanTri ? [cauChotQuanTriKhac(db, account.id)] : []), ...(perm.goToanQuyen ? [cauChotToanQuyenKhac(db, account.id)] : []), cauChotChinhSach(db, dauVanChinhSach(chinhSach))],
    permissions: { rest: perm.rest },
    goQuanTri: perm.goQuanTri,
    goToanQuyen: perm.goToanQuyen,
    next: nextPermissions,
    dropped,
    changed: perm.changed || roleStatements.length > 0 || adjustmentStatements.length > 0,
  };
}

/**
 * Tên HIỆN HÀNH của mọi mã vai tài khoản (ROLE_CODES), đọc từ CSDL qua `tenLoaiVai` của parties (Task 3b kế hoạch 2026-10-31): đổi tên loại đối tác Có sẵn ở
 * màn Hoa hồng thì màn Quản lý tài khoản, nhật ký tài khoản mới và câu báo lỗi cũng hiện tên mới. Mã thiếu dòng trong CSDL → tên gốc ROLES[c].name.
 */
export async function tenVaiTaiKhoan(db: D1Database): Promise<Record<RoleCode, string>> {
  const ten = await tenLoaiVai(db);
  return Object.fromEntries(ROLE_CODES.map((c) => [c, ten.get(c) ?? ROLES[c].name])) as Record<RoleCode, string>;
}

export type CreateWithRoles =
  | { ok: true; id: string; partyId: string; pin: string; statements: D1PreparedStatement[]; permissions: PermissionCode[] }
  | { ok: false; message: string; code?: "party_merged" };

/**
 * ADR-0068 Đ9: hồ sơ cá nhân khớp khi Thêm tài khoản — MỘT nguồn cho 409 party_match_exists và route đọc của màn Quản lý tài khoản. Không SĐT của hồ sơ.
 * ADR-0071 điều 3b: thu hẹp theo người gọi. `xemDanhBa` (ô party.view) → như cũ. Không (Hành chính nhân sự) → chỉ hồ sơ đang mở vai tài khoản (ROLE_CODES) hoặc
 * đã có tài khoản, và trường `vai` chỉ gồm tên vai tài khoản; phần còn lại (khách, hồ sơ không vai tài khoản) gộp thành cờ `coHoSoKhacTrongDanhBa` — không id, tên, vai.
 */
export async function hoSoKhopKhiTaoTaiKhoan(db: D1Database, v: { phone: string | null; ten: string | null }, xemDanhBa: boolean): Promise<PartyMatchResponse> {
  const khop = await hoSoCaNhanKhop(db, v);
  const ids = khop.map((k) => k.id);
  const [coTaiKhoan, vai, tenVai] = await Promise.all([partiesWithAccount(db, ids), vaiTaiKhoanDangMo(db, ids), tenVaiTaiKhoan(db)]);
  const thayDuoc = (id: string) => xemDanhBa || laHoSoTaiKhoan(id, coTaiKhoan, vai);
  // Chủ dự án 2026-10-01: người không xem Danh bạ chỉ thấy tên VAI TÀI KHOẢN của hồ sơ (bỏ "Khách hàng", "Lái cano"… — vai đó là dữ liệu Danh bạ).
  const tenVaiHienThi = (k: (typeof khop)[number]) => (xemDanhBa ? k.vai : (vai.get(k.id) ?? []).map((c) => tenVai[c]));
  return {
    khop: khop.filter((k) => thayDuoc(k.id)).map((k) => ({ ...k, vai: tenVaiHienThi(k), vaiTaiKhoan: vai.get(k.id) ?? [], coTaiKhoan: coTaiKhoan.has(k.id) })),
    coHoSoKhacTrongDanhBa: khop.some((k) => !thayDuoc(k.id)),
  };
}

/** Vai tài khoản (ROLE_CODES) ĐANG MỞ của nhiều hồ sơ — cùng định nghĩa "đang mở" với nguồn sinh quyền (không gắn nơi, chưa đóng; Ruling R1, R26). */
async function vaiTaiKhoanDangMo(db: D1Database, ids: readonly string[]): Promise<Map<string, RoleCode[]>> {
  const mo = await openRoleCodesByParty(db, ids);
  return new Map([...mo].map(([id, codes]) => [id, ROLE_CODES.filter((c) => codes.includes(c))]));
}
/** ADR-0071 điều 3b — MỘT luật "hồ sơ người không xem Danh bạ được thấy khi tạo tài khoản": đã có tài khoản, hoặc đang mở vai tài khoản. */
const laHoSoTaiKhoan = (id: string, coTaiKhoan: ReadonlySet<string>, vai: ReadonlyMap<string, readonly RoleCode[]>): boolean =>
  coTaiKhoan.has(id) || (vai.get(id)?.length ?? 0) > 0;

/**
 * Tạo tài khoản THEO VAI (ADR-0018): hồ sơ mới mang đúng các vai đã chọn (không thêm vai STAFF cũ), HOẶC dùng lại hồ sơ cá nhân có sẵn (chưa có tài khoản,
 * không va chạm nhóm vai, và chọn ĐỦ các vai tài khoản hồ sơ đang giữ — Ruling R26). Quyền = quyền hiệu lực của vai + chỉnh tay. Thứ tự câu: vai → tài khoản → quyền → chỉnh tay (khoá ngoại + trigger LC-1).
 */
export async function createAccountWithRolesStatements(
  db: D1Database,
  input: { fullName: string | null; phone: string; assignment: RoleAssignment; existingPartyId: string | null; xemDanhBa: boolean; /** Chính sách «Quyền xoá» ĐÃ ĐỌC (ADR-0240 L1): câu chốt ĐẦU lô so lại đúng bản này. */ chinhSach: ChinhSachQuyenXoa },
  actorId: string,
): Promise<CreateWithRoles> {
  const now = new Date();
  const at = now.toISOString();
  const today = vnToday(now);
  const { assignment } = input;
  const { permissions } = effectivePermissions(assignment.roles, assignment, input.chinhSach);
  // ADR-0240 L6: câu chốt «chính sách vẫn là bản vừa đọc» ĐỨNG ĐẦU lô — chính sách đổi chen giữa lúc đọc và lúc ghi thì cả lô lui (409 chinh_sach_da_doi), không tài khoản nào được tạo lệch.
  const statements: D1PreparedStatement[] = [cauChotChinhSach(db, dauVanChinhSach(input.chinhSach))];
  let partyId: string;
  if (input.existingPartyId) {
    const party = await partySummary(db, input.existingPartyId);
    if (!party) return { ok: false, message: "Không tìm thấy hồ sơ đã chọn." };
    // ADR-0071 điều 3b: người gọi không xem được Danh bạ chỉ dùng được hồ sơ họ được thấy (đang mở vai tài khoản hoặc đã có tài khoản) — hồ sơ khác trả ĐÚNG
    // câu "không tìm thấy" như trên (không lộ hồ sơ tồn tại).
    if (!input.xemDanhBa) {
      const ids = [input.existingPartyId];
      const [coTaiKhoan, vai] = await Promise.all([partiesWithAccount(db, ids), vaiTaiKhoanDangMo(db, ids)]);
      if (!laHoSoTaiKhoan(input.existingPartyId, coTaiKhoan, vai)) return { ok: false, message: "Không tìm thấy hồ sơ đã chọn." };
    }
    if (party.kind !== "PERSON") return { ok: false, message: "Tài khoản chung cho công ty làm ở giai đoạn sau — hãy chọn hồ sơ cá nhân." };
    // ADR-0068 G16: hồ sơ đã gộp (luôn ngưng) — mã riêng để người tạo biết mở hồ sơ chính.
    if (party.mergedIntoId) return { ok: false, code: "party_merged", message: "Hồ sơ này đã gộp vào hồ sơ khác — chọn hồ sơ chính." };
    if (!party.active) return { ok: false, message: "Hồ sơ đã chọn đang ngưng hoạt động." };
    if (await accountIdOfParty(db, input.existingPartyId)) return { ok: false, message: "Hồ sơ này đã có tài khoản." };
    const open = (await accountRolesOf(db, input.existingPartyId, today)).filter((r) => r.validTo === null).map((r) => r.roleTypeCode).filter(isRoleCode);
    if (groupOf([...open, ...assignment.roles]) === "MIXED") return { ok: false, message: "Hồ sơ này đang giữ vai trò khác nhóm (nội bộ/bên ngoài) — đóng vai trò đó trước." };
    // ADR-0117 điều 4, chiều 2: hồ sơ đang mang loại đối tác được hưởng không nhận vai / quyền nội bộ. Câu không nêu tên loại (người gọi có thể là Nhân sự).
    const nhan = await hoSoMangNhanDoiTac(db, [input.existingPartyId]);
    const noiBo = moNoiBoChoHoSoCoNhanProblem({ nhanDoiTac: nhan.has(input.existingPartyId), vaiTiep: assignment.roles, quyenTiep: permissions });
    if (noiBo) return { ok: false, message: noiBo };
    // Ruling R26: quyền chỉ tính từ vai được chọn — hồ sơ còn giữ vai tài khoản nào KHÔNG được chọn thì quyền sẽ lệch vai. Chặn (an toàn), bắt chọn cả vai đó.
    const kept = ROLE_CODES.filter((c) => open.includes(c) && !assignment.roles.includes(c));
    if (kept.length) return { ok: false, message: `Hồ sơ này đang giữ vai trò ${rolesLabelTheo(kept, await tenVaiTaiKhoan(db))}: chọn cả vai trò này (hoặc đổi vai trò sau khi tạo).` };
    partyId = input.existingPartyId;
    statements.push(...assignment.roles.filter((c) => !open.includes(c)).map((c) => openAccountRoleStatement(db, partyId, c, today, actorId, at)));
  } else {
    const name = input.fullName ? splitPersonName(input.fullName) : null;
    if (!name) throw new Error("createAccountWithRolesStatements: họ tên rỗng");
    const person = newPersonStatements(db, { name, roles: assignment.roles.map((c) => ({ roleTypeCode: c, locationId: null, from: today, to: null })), contactsFrom: today }, actorId, at);
    partyId = person.partyId;
    statements.push(...person.statements);
  }
  const id = crypto.randomUUID();
  const pin = generatePin();
  const adjust = (code: PermissionCode, direction: "ADD" | "REMOVE") =>
    insertAdjustmentStatement(db, { staffId: id, code, direction, reason: assignment.reason ?? "", at, actorId, guarded: false });
  statements.push(
    insertStaffStatement(db, { id, phone: input.phone, pinHash: await hashPin(pin), createdAt: at, partyId, mfaGraceUntil: mfaGraceOnCreate(permissions, now.getTime()) }),
    ...permissions.map((code) => insertPermissionStatement(db, id, code, actorId, at, false)),
    ...assignment.adds.map((c) => adjust(c, "ADD")),
    ...assignment.removes.map((c) => adjust(c, "REMOVE")),
  );
  return { ok: true, id, partyId, pin, statements, permissions };
}

/** Vai mô hình mới đang mở của từng tài khoản — MỘT truy vấn cho cả danh sách (vai cũ STAFF… không tính). */
export async function accountRoleCodes(db: D1Database, accounts: readonly StaffAccount[]): Promise<Map<string, RoleCode[]>> {
  const byParty = await openRoleCodesByParty(db, accounts.flatMap((a) => (a.partyId ? [a.partyId] : [])));
  return new Map(accounts.map((a) => [a.id, ROLE_CODES.filter((c) => (a.partyId ? (byParty.get(a.partyId) ?? []) : []).includes(c))]));
}

/** Mã vai tài khoản còn hiệu lực của MỘT tài khoản (ADR-0075 điều 3: auth hỏi vai IT lúc cấp phiên). */
export async function accountRoleCodesOf(db: D1Database, staffId: string): Promise<RoleCode[]> {
  const acct = await getStaffAccount(db, staffId);
  if (!acct) return [];
  return (await accountRoleCodes(db, [acct])).get(staffId) ?? [];
}

// =================================================================================================================================================
// «Quyền xoá» THEO VAI TRÒ (ADR-0240). Chính sách nằm ở stf_role_grant_policy; hàm dưới trả CÂU LỆNH CHƯA CHẠY để accounts gộp MỘT db.batch() cùng nhật ký.
// =================================================================================================================================================
export { cauChotChinhSach, cauChotQuanTriKhac, cauChotToanQuyenKhac, demTaiKhoanKieuCuGiuQuyen, docNguoiCapRiengQuyenXoa };
// ADR-0238 Phần 2 (Task 2): Toàn quyền / quản trị viên cuối, hồ sơ gắn kèm không đổi — điều kiện chặn Xoá tài khoản + câu gác cùng định nghĩa. CHỈ gốc lắp ráp gọi.
export { cauGacTaiKhoan, demQuyenCuoi, demToanQuyenConLai } from "./repository";
// ADR-0270: tài khoản gốc — đọc mã tài khoản gốc; câu CHƯA CHẠY để accounts chuyển gốc trong một lô cùng nhật ký.
export { chuyenTaiKhoanGocStatement, docTaiKhoanGoc } from "./repository";
// ADR-0238 Phần 2 (Task 3): Thùng rác của tài khoản — câu chưa chạy cho lô Xoá / Khôi phục của accounts, trang «Thùng rác» (khối Tài khoản).
export {
  cauChenThungRacTaiKhoan, cauGacDangOThungRacTaiKhoan, cauGacHoSoChuaCoTaiKhoan, cauKhoiPhucThungRacTaiKhoan, danhSachThungRacTaiKhoan, laKhongOThungRacTaiKhoan, laVaDongMoThungRacTaiKhoan, taiKhoanTrongThungRac,
  taiKhoanDaXoaTatCa,
} from "./thung-rac-repo";

/**
 * «Quyền xoá» của tài khoản vừa KHÔI PHỤC (ADR-0238 Phần 2, Task 3; ADR-0240 L1; ruling 9 của sổ điều phối): tính lại theo chính sách HIỆN HÀNH bằng CHÍNH đường của lô đổi vai —
 * `effectivePermissions` (L1) trên vai + chỉnh tay đang mở, rồi câu ghi quyền của lô đổi vai (`setPermissionStatements`, một lô). Không giữ quyền của lúc xoá: lúc ở Thùng rác, công tắc
 * đổi không chạm tài khoản này (câu chọn chung CHON_TAI_KHOAN_TU bỏ qua nó). CHỈ mã DATA_TRASH đổi — vai, chỉnh tay, quyền khác không đổi được khi ở Thùng rác (trigger 0198), lệch thì
 * không phải việc của lệnh Khôi phục. Tài khoản ngoài câu chọn chung (không vai tài khoản NỘI BỘ đang mở — kiểu cũ, chỉ vai bên ngoài) ⇒ không câu nào (công tắc không chạm nó — ADR-0240 Đ5).
 * Người gọi đặt `chot` («chính sách vẫn là bản vừa đọc») ĐẦU lô và đóng dòng Thùng rác TRƯỚC `statements` (trigger xoa_tk_stf_permission đọc Thùng rác lúc chèn).
 */
export async function quyenXoaSauKhoiPhuc(
  db: D1Database, account: StaffAccount, chinhSach: ChinhSachQuyenXoa, actorId: string, at: string,
): Promise<{ chot: D1PreparedStatement; statements: D1PreparedStatement[]; next: PermissionCode[]; doi: boolean }> {
  const chot = cauChotChinhSach(db, dauVanChinhSach(chinhSach));
  const state = await getAccountRoleState(db, account, vnToday(new Date(at)));
  if (!state || !state.roles.some((r) => ROLES[r].group === "INTERNAL")) return { chot, statements: [], next: [...account.permissions], doi: false };
  const { permissions: l1 } = effectivePermissions(state.roles, { adds: state.adds, removes: state.removes }, chinhSach);
  const next = PERMISSION_CODES.filter((p) => (p === "DATA_TRASH" ? l1.includes(p) : account.permissions.includes(p)));
  const perm = setPermissionStatements(db, { staffId: account.id, current: account.permissions, next, actorId, at, motLo: true });
  return { chot, statements: perm.rest, next, doi: perm.changed };
}

export interface HangChinhSachQuyenXoa { goc: GocQuyenXoa; bat: boolean; luc: string | null; nguoi: string | null }
/** Chính sách hiện hành. Quyền gốc chưa có dòng nào = TẮT, `luc`/`nguoi` null. `nguoi` = nhãn tài khoản người đổi (route CHỈ trả cho Toàn quyền — vai ẩn, ADR-0042). */
export async function docChinhSachQuyenXoa(db: D1Database): Promise<{ chinhSach: ChinhSachQuyenXoa; dau: string; hang: HangChinhSachQuyenXoa[] }> {
  const rows = await docHangChinhSach(db);
  // ADR-0264 Đ3: đọc thứ tự từ MỘT nguồn (GOC_QUYEN_XOA_THU_TU) — bản chép cứng ba gốc ở đây từng làm công tắc Nhân sự rơi khỏi chính sách.
  const hang: HangChinhSachQuyenXoa[] = GOC_QUYEN_XOA_THU_TU.map((goc) => {
    const r = rows.find((x) => x.goc === goc);
    return { goc, bat: r?.bat === 1, luc: r?.luc ?? null, nguoi: r?.nguoi ?? null };
  });
  const chinhSach = Object.fromEntries(hang.map((h) => [h.goc, h.bat])) as ChinhSachQuyenXoa;
  return { chinhSach, dau: dauVanChinhSach(chinhSach), hang };
}
/**
 * ADR-0244 Đ2: công tắc «Quyền xoá theo vai trò» cho bộ quyền hiệu lực KHI ĐANG ĐÓNG VAI (`quyenHieuLuc`). Không đóng vai ⇒ không đọc (phiên thường không thêm lượt đọc), trả `null`.
 * Đọc lỗi ⇒ `null` (từ chối kín: không cộng «Quyền xoá»). Một hàm cho mọi nơi dựng quyền hiệu lực (nạp phiên, bật xem như, bản dùng thử).
 */
export async function chinhSachXoaKhiDongVai(db: D1Database, vai: string | null): Promise<ChinhSachQuyenXoa | null> {
  if (vai === null) return null;
  try { return (await docChinhSachQuyenXoa(db)).chinhSach; } catch { return null; }
}
/** Dấu vân chính sách tính ở CSDL (cùng biểu thức câu chốt) — bài kiểm so với `dauVanChinhSach` phía TypeScript. */
export const docDauVanChinhSachTuCSDL = docDauVanChinhSach;

/**
 * Đầu vào của lệnh đổi công tắc và xem trước: chính sách + mọi tài khoản được chọn (câu chọn DÙNG CHUNG, kể cả đang ngưng) + dấu vân gộp để câu chốt so lại.
 * Dấu vân = dấu chính sách + '#' + các dòng văn bản nối ';' theo id — dựng từ ĐÚNG các cột đã đọc, nên mọi thứ kế hoạch dùng đều nằm trong dấu.
 */
export async function docDauVaoDoiCongTac(db: D1Database): Promise<{ chinhSach: ChinhSachQuyenXoa; hang: HangChinhSachQuyenXoa[]; taiKhoan: ReturnType<typeof taiKhoanTuHang>[]; dauVan: string }> {
  const [cs, rows] = await Promise.all([docChinhSachQuyenXoa(db), docHangTaiKhoanCongTac(db)]);
  return { chinhSach: cs.chinhSach, hang: cs.hang, taiKhoan: rows.map(taiKhoanTuHang), dauVan: `${cs.dau}${DAU_VAN_NGAN_CACH_PHAN}${rows.map((r) => r.t).join(DAU_VAN_NGAN_CACH_DONG)}` };
}

/**
 * Câu lệnh của MỘT lần đổi công tắc (L2), theo thứ tự: câu chốt gộp ĐẦU lô → dòng chính sách mới → quyền «Quyền xoá» của từng người đổi. Người gọi nối thêm câu của `haiLopSauDoiQuyen`
 * cho người mất mã email (module accounts, vì dùng yếu tố hai lớp của auth) và nhật ký cuối lô. `moi` = chính sách SAU lần đổi; `quyenSau` của mỗi người đã tính sẵn.
 */
export function doiCongTacStatements(
  db: D1Database,
  args: { goc: GocQuyenXoa; bat: boolean; dauVan: string; at: string; by: string; theoNguoi: readonly { id: string; permissions: readonly PermissionCode[]; them: boolean }[] },
): { chot: D1PreparedStatement; chinhSach: D1PreparedStatement; quyen: Map<string, D1PreparedStatement[]> } {
  const quyen = new Map<string, D1PreparedStatement[]>();
  for (const n of args.theoNguoi) {
    const co = n.permissions.includes("DATA_TRASH");
    if (n.them && !co) quyen.set(n.id, [insertPermissionStatement(db, n.id, "DATA_TRASH", args.by, args.at, false)]);
    else if (!n.them && co) quyen.set(n.id, [closePermissionStatement(db, n.id, "DATA_TRASH", args.by, args.at, false)]);
  }
  return { chot: cauChotDoiCongTac(db, args.dauVan), chinhSach: chenChinhSachStatement(db, { goc: args.goc, bat: args.bat, at: args.at, by: args.by }), quyen };
}
// ADR-0291: phần của staff trong «Xoá hẳn» từng loại; gốc lắp ráp ghép (`lapRapXoaHanLoai`).
export { xoaHanLoai as xoaHanLoaiStaff } from "./xoa-han-loai-repo";
