// VAI VỚI TOUR ĐẢO → BỘ QUYỀN MẶC ĐỊNH (ADR-0018 điều 2–5) — NGUỒN DUY NHẤT trong mã; thuần, không I/O. Server (sinh quyền hiệu lực, kiểm luật
// cứng) và web/ (xem trước quyền khi gán vai) cùng import. Mã vai là DỮ LIỆU ở pty_role_type (migration 0024); src/roles-schema.test.ts giữ hai
// nơi khớp nhau. Vai KHÔNG phải cổng cho phép (ADR-0001 điều 4): vai chỉ đi vào đây để SINH bộ quyền; cổng vẫn là can() của permissions.ts.
// Đổi bảng này = đổi quyền của mọi tài khoản mang vai đó → chỉ qua chủ dự án duyệt + phát hành (ADR-0018 điều 2).
import { MA_QUYEN_TIEN, PERMISSION_CODES, PERMISSION_LABEL, can, coQuyenTien, isExternalPermission, isPermissionCode, type PermissionCode, type PermissionHolder } from "./permissions.ts";

export const ROLE_CODES = [
  "DIRECTOR", "OPERATIONS_MANAGER", "GUIDE_INTERNAL", "SALES_STAFF", "INTERN", "ACCOUNTANT", "IT", "DRIVER_INTERNAL", "HR_STAFF", "SALES_MANAGER",
  "TRAVEL_AGENCY", "GUIDE_FREELANCE", "HOTEL_RECEPTION", "TAXI_DRIVER", "COLLABORATOR", "DRIVER_EXTERNAL",
] as const;
export type RoleCode = (typeof ROLE_CODES)[number];
export type RoleGroup = "INTERNAL" | "EXTERNAL";
/** Nhận (phụ trách) đơn — đặc tả §4: chính / thay khi cần / chỉ đơn mình lập hoặc được cấp trên giao / không bao giờ. Giai đoạn 2 dùng cho luật người nhận. */
export type HandlesOrders = "primary" | "substitute" | "ownOrGiven" | "never";

export interface RoleDef {
  readonly name: string;
  readonly group: RoleGroup;
  readonly defaults: readonly PermissionCode[];
  readonly handles: HandlesOrders;
  /** LC-4: chỉ Toàn quyền được gán hoặc gỡ vai này. */
  readonly superAdminOnly: boolean;
  /** ADR-0169 Đ3: chỉ người giữ Quản trị hoặc Toàn quyền gán, gỡ (Nhân sự không). */
  readonly chiQuanTriGan?: boolean;
}

export const ROLES: Readonly<Record<RoleCode, RoleDef>> = {
  // ADR-0072 điều 1 (sửa ADR-0018 điều 4): Giám đốc = Quản trị (việc kinh doanh), KHÔNG Toàn quyền (việc kỹ thuật); vẫn chỉ Toàn quyền gán / gỡ vai. Cần thêm thì
  // Toàn quyền cộng tay có lý do (Kế toán, hoặc Toàn quyền). Quyền tính lúc gán vai rồi lưu: đổi dòng này KHÔNG tự bớt quyền người đang giữ vai (điều 3).
  DIRECTOR: { name: "Giám đốc", group: "INTERNAL", defaults: ["ADMIN"], handles: "substitute", superAdminOnly: true },
  OPERATIONS_MANAGER: { name: "Điều hành chung", group: "INTERNAL", defaults: ["ADMIN"], handles: "substitute", superAdminOnly: true },
  GUIDE_INTERNAL: { name: "Hướng dẫn viên nội bộ", group: "INTERNAL", defaults: ["FIELD"], handles: "primary", superAdminOnly: false },
  SALES_STAFF: { name: "Nhân viên kinh doanh", group: "INTERNAL", defaults: ["SALES"], handles: "substitute", superAdminOnly: false },
  INTERN: { name: "Thực tập sinh", group: "INTERNAL", defaults: ["INTERN"], handles: "ownOrGiven", superAdminOnly: false },
  // ADR-0090 đ1(ii): vai mang quyền tiền — chỉ Toàn quyền gán / gỡ. KHÔNG thêm ACCOUNTING vào SUPER_ADMIN_GRANTED (canManageAccount đọc danh sách đó: Quản trị sẽ
  // mất cả đổi tên / ngưng Kế toán, trái đ3).
  ACCOUNTANT: { name: "Kế toán", group: "INTERNAL", defaults: ["ACCOUNTING"], handles: "ownOrGiven", superAdminOnly: true },
  // ADR-0044: vai hiện ra của tài khoản chủ (Toàn quyền là vai ẩn — người khác thấy "IT"); Quản trị + Toàn quyền (ADR-0072 điều 2: giữ nguyên), chỉ Toàn quyền gán.
  IT: { name: "IT", group: "INTERNAL", defaults: ["ADMIN", "SUPER_ADMIN"], handles: "substitute", superAdminOnly: true },
  // ADR-0040 D3 (Ruling R1, R12): tài xế là NHÂN VIÊN có tài khoản; không nhận đơn (không phải người phụ trách đơn). Mã vai hồ sơ cũ DRIVER (nhóm OTHER,
  // đã ngưng) KHÔNG phải vai này — không bao giờ sinh quyền. Quản trị gán được như "Hướng dẫn viên nội bộ".
  DRIVER_INTERNAL: { name: "Tài xế công ty", group: "INTERNAL", defaults: ["DRIVER"], handles: "never", superAdminOnly: false },
  // ADR-0071 điều 1a, 1d: Hành chính nhân sự — nhập MỌI tài khoản (nội bộ, đối tác, tài xế đối tác), không nhận đơn. CHỈ Toàn quyền gán (vai này tạo được mọi
  // tài khoản), như Giám đốc / Điều hành chung.
  HR_STAFF: { name: "Hành chính nhân sự", group: "INTERNAL", defaults: ["HR"], handles: "never", superAdminOnly: true },
  // ADR-0169 Đ1, Đ3: mọi việc của Bán hàng, thêm công tắc kiểm vé và Ngừng bán. Quản trị (kể cả Giám đốc, Điều hành chung vì giữ ADMIN) và Toàn quyền gán; Nhân sự không.
  SALES_MANAGER: { name: "Quản lý bán hàng", group: "INTERNAL", defaults: ["SALES", "SALES_MANAGER"], handles: "substitute", superAdminOnly: false, chiQuanTriGan: true },
  TRAVEL_AGENCY: { name: "Công ty lữ hành", group: "EXTERNAL", defaults: ["PARTNER"], handles: "never", superAdminOnly: false },
  GUIDE_FREELANCE: { name: "Hướng dẫn viên độc lập", group: "EXTERNAL", defaults: ["PARTNER"], handles: "never", superAdminOnly: false },
  HOTEL_RECEPTION: { name: "Lễ tân khách sạn", group: "EXTERNAL", defaults: ["PARTNER"], handles: "never", superAdminOnly: false },
  TAXI_DRIVER: { name: "Tài xế taxi (giới thiệu khách)", group: "EXTERNAL", defaults: ["PARTNER"], handles: "never", superAdminOnly: false },
  COLLABORATOR: { name: "Cộng tác viên", group: "EXTERNAL", defaults: ["PARTNER"], handles: "never", superAdminOnly: false },
  // ADR-0048 D2: tài xế của nhà xe đối tác — người lái chuyến, KHÔNG phải bên đặt (ADR-0018 điều 9 sửa bởi ADR-0048): sinh DRIVER_PARTNER, không PARTNER.
  // Không đi cùng vai bên ngoài khác (LC-1b — roleAssignmentProblem). Quản trị gán được.
  DRIVER_EXTERNAL: { name: "Tài xế đối tác", group: "EXTERNAL", defaults: ["DRIVER_PARTNER"], handles: "never", superAdminOnly: false },
};

/**
 * ADR-0155 Đ1.1: vai mà hồ sơ CHƯA CÓ TÀI KHOẢN gắn được ở Danh bạ — nhóm bên ngoài VÀ có quyền mặc định PARTNER (đúng năm vai: Công ty lữ hành, Hướng dẫn viên
 * độc lập, Lễ tân khách sạn, Tài xế taxi, Cộng tác viên). `DRIVER_EXTERNAL` (mặc định DRIVER_PARTNER, ADR-0048) và vai nội bộ tự loại. Mã lạ ⇒ false.
 */
export const vaiMoChoHoSoKhongTaiKhoan = (code: string): boolean => {
  const r = (ROLES as Readonly<Record<string, RoleDef | undefined>>)[code];
  return r !== undefined && r.group === "EXTERNAL" && r.defaults.includes("PARTNER");
};

/** ADR-0250 Đ1: mã cố định của loại đối tác «Khách lẻ» cho người mua mới (nhóm OTHER, cờ loại đối tác, gieo ở migration 0225). Không thuộc ROLE_CODES (không phải vai
 * nội bộ / bên ngoài, không sinh quyền). Đổi tên được; không tắt, không vào Thùng rác, không mở đăng ký công khai. */
export const LOAI_NGUOI_MUA_MOI = "LD_MUA_MOI";
export const ROLE_GROUP_LABEL: Readonly<Record<RoleGroup, string>> = { INTERNAL: "Nội bộ", EXTERNAL: "Bên ngoài" };
export const isRoleCode = (v: unknown): v is RoleCode => typeof v === "string" && (ROLE_CODES as readonly string[]).includes(v);

/** LC-4: quyền chỉ Toàn quyền được cấp hoặc gỡ — ADR-0071 điều 1d thêm HR (Nhân sự). */
export const SUPER_ADMIN_GRANTED: readonly PermissionCode[] = ["ADMIN", "SUPER_ADMIN", "HR"];

/**
 * ADR-0014 điều 8 (đính chính trực tiếp của chủ dự án) + ADR-0071 điều 1c: người giữ `ADMIN` hoặc `HR` chỉ quản lý được tài khoản "cấp dưới" — KHÔNG giữ
 * `ADMIN`, `SUPER_ADMIN` hay `HR` (Quản trị không sửa HCNS; HCNS không sửa HCNS khác, không sửa Quản trị). `SUPER_ADMIN` quản lý được mọi tài khoản. Không
 * phải một ô của MATRIX (Scope không diễn đạt được "so cấp bậc mục tiêu"). MỘT nguồn cho máy chủ (`accounts`, `staff`) và giao diện (web/staff.ts).
 */
/** ADR-0169 Đ3: quyền chỉ Quản trị, Toàn quyền cấp hoặc gỡ. KHÔNG gộp vào SUPER_ADMIN_GRANTED: canManageAccount đọc danh sách đó, Quản trị sẽ mất quyền quản lý các tài khoản này. */
export const QUAN_TRI_GRANTED: readonly PermissionCode[] = ["SALES_MANAGER"];
const QUAN_TRI_GAN_PROBLEM: RoleProblem = { forbidden: true, message: "Chỉ Quản trị hoặc Quản trị hệ thống mới gán hoặc gỡ vai trò Quản lý bán hàng." };
/**
 * ADR-0238 Đ2: quyền CHỈ Toàn quyền cấp hoặc gỡ — kể cả với Quản trị (ngoại lệ thứ hai của ADR-0176, sau Toàn quyền). Danh sách RIÊNG: KHÔNG gộp vào SUPER_ADMIN_GRANTED
 * (canManageAccount đọc danh sách đó — Quản trị sẽ mất quyền quản lý mọi tài khoản mang mã), không gộp vào QUAN_TRI_GRANTED (Quản trị gán được mã ở đó).
 */
export const TOAN_QUYEN_GRANTED: readonly PermissionCode[] = ["DATA_TRASH"];
/**
 * ADR-0238 Đ2 (luật kéo theo): người giữ «Quyền xoá» phải giữ ít nhất một trong các quyền này. Bản chép ở `R-STF-XOA-1` (scripts/audit-checks.mjs) — bài canh đối chiếu.
 * ADR-0264 Đ3 thêm Nhân sự (`HR`) ở CUỐI — đảo có chủ ý câu «Nhân sự không nhận được mã xoá» của ADR-0238 Đ3.
 */
export const GOC_CUA_QUYEN_XOA: readonly PermissionCode[] = ["ADMIN", "ACCOUNTING", "SALES_MANAGER", "HR"];
/**
 * ADR-0240 Đ1–Đ2: «Quyền xoá» cấp THEO VAI TRÒ. Chính sách = với mỗi quyền gốc (Quản trị, Kế toán, Quản lý bán hàng, Nhân sự — ADR-0264 Đ3) công tắc đang BẬT hay TẮT; dữ liệu ở bảng `stf_role_grant_policy`
 * (module staff), một dòng hiệu lực mỗi quyền gốc, không có dòng = TẮT. Tham số BẮT BUỘC của `effectivePermissions`: quên truyền thì lỗi kiểu, không lặng lẽ tính như «mọi công tắc tắt».
 */
export type GocQuyenXoa = "ADMIN" | "ACCOUNTING" | "SALES_MANAGER" | "HR";
export type ChinhSachQuyenXoa = Readonly<Record<GocQuyenXoa, boolean>>;
/** Mọi công tắc tắt = bản phát hành đầu (không ai đổi quyền). Dùng ở nơi chỉ có vai bên ngoài (không bao giờ nhận «Quyền xoá») và ở bài kiểm. */
/** Thứ tự cố định của bốn quyền gốc trong dấu vân chính sách và trong bảng xem trước (cùng GOC_CUA_QUYEN_XOA; ADR-0264 Đ3: Nhân sự ở cuối). */
export const GOC_QUYEN_XOA_THU_TU = GOC_CUA_QUYEN_XOA as readonly GocQuyenXoa[]; // MỘT mảng (ADR-0264 Đ3: bản chép thứ hai từng phải sửa cùng lúc; gói trang Đơn hàng có trần byte)
/** Mọi công tắc tắt = bản phát hành đầu (không ai đổi quyền). Dựng từ GOC_QUYEN_XOA_THU_TU. */
export const CHINH_SACH_QUYEN_XOA_TAT = Object.fromEntries(GOC_QUYEN_XOA_THU_TU.map((g) => [g, false])) as ChinhSachQuyenXoa;
/** Dấu vân chính sách: chuỗi bốn ký tự 0/1 theo GOC_QUYEN_XOA_THU_TU. Câu chốt của lô ghi so cột này (IS NOT) với cùng biểu thức đọc từ CSDL. */
export const dauVanChinhSach = (p: ChinhSachQuyenXoa): string => GOC_QUYEN_XOA_THU_TU.map((g) => (p[g] ? "1" : "0")).join("");
export const CAU_QUYEN_XOA_CHI_TOAN_QUYEN = "Chỉ Quản trị hệ thống mới cấp hoặc gỡ Quyền xoá.";
export const CAU_QUYEN_XOA_THIEU_GOC = "Quyền xoá chỉ cấp cho người có quyền Quản trị, Kế toán, Quản lý bán hàng hoặc Nhân sự. Nhờ Quản trị hệ thống gỡ Quyền xoá trước khi bỏ các quyền đó.";
const XOA_CHI_TOAN_QUYEN_PROBLEM: RoleProblem = { forbidden: true, message: CAU_QUYEN_XOA_CHI_TOAN_QUYEN };
/**
 * ADR-0238 Đ2 (luật kéo theo, tiêu chí 2–3) — MỘT hàm thuần cho MỌI đường ghi quyền (gán vai, PUT …/permissions, tạo tài khoản): tập quyền SAU lần ghi giữ «Quyền xoá» mà
 * thiếu cả bốn gốc ⇒ 400. Máy chủ TỪ CHỐI, không gỡ mã ngầm (gỡ ngầm = Quản trị gỡ được mã gián tiếp). Không có trigger: lưới dữ liệu là `R-STF-XOA-1`.
 */
export function quyenXoaThieuGocProblem(perms: readonly PermissionCode[]): RoleProblem | null {
  return perms.some((p) => TOAN_QUYEN_GRANTED.includes(p)) && !perms.some((p) => GOC_CUA_QUYEN_XOA.includes(p)) ? { forbidden: false, message: CAU_QUYEN_XOA_THIEU_GOC } : null;
}

const boMaQuyenXoa = (perms: readonly PermissionCode[]): PermissionCode[] => perms.filter((p) => !TOAN_QUYEN_GRANTED.includes(p));
/** Quyền «Quyền xoá» HIỆN CÓ của tài khoản đúng bằng kết quả cách tính (L1) từ vai + dòng cộng/bớt hiện có ⇒ phần chênh sau khi đổi vai chỉ do vai trò sinh ra. */
function chenhQuyenXoaChiDoVaiTro(roles: readonly RoleCode[], adj: Adjustments, current: readonly PermissionCode[], chinhSach: ChinhSachQuyenXoa): boolean {
  if (roles.length === 0) return !current.some((p) => TOAN_QUYEN_GRANTED.includes(p)); // tài khoản chưa có vai (tạo mới / kiểu cũ): nới chỉ khi chưa mang mã (mã cấp tay kiểu cũ vẫn chỉ Toàn quyền gỡ)
  return TOAN_QUYEN_GRANTED.every((p) => effectivePermissions(roles, adj, chinhSach).permissions.includes(p) === current.includes(p));
}

export function canManageAccount(actor: readonly PermissionCode[], target: readonly PermissionCode[]): boolean {
  if (actor.includes("SUPER_ADMIN")) return true;
  if (!actor.includes("ADMIN") && !actor.includes("HR")) return false;
  return !target.some((p) => SUPER_ADMIN_GRANTED.includes(p));
}

/** ADR-0090 đ1: lời 403 nguyên văn khi người không phải Toàn quyền chạm cửa của tài khoản có quyền tiền. */
export const TIEN_CHI_TOAN_QUYEN_MESSAGE = "Tài khoản giữ tiền — chỉ người phụ trách hệ thống (Quản trị hệ thống) làm việc này.";

/**
 * ADR-0090 đ1(i): người làm chạm được "đăng nhập" (đặt lại PIN) của tài khoản đích không, xét RIÊNG luật quyền tiền — đích có quyền tiền (coQuyenTien) thì chỉ
 * Toàn quyền. Không thay canManageAccount (luật cấp dưới vẫn hỏi riêng). Route reset-pin hỏi hàm này; cờ theo dòng hỏi datLaiPinDuoc (gọi lại hàm này).
 */
export const chamTaiKhoanTienDuoc = (actor: PermissionHolder, target: { readonly permissions: readonly PermissionCode[] }): boolean =>
  !coQuyenTien(target.permissions) || can(actor, "admin.manage.superadmin");

/**
 * Nút "Đặt lại PIN" hiện ở dòng `target` không — CÙNG thứ tự cổng của route POST /api/staff/:id/reset-pin: hai ô (admin.manage, account.access.manage), không
 * phải chính mình (DK-T3-02), cấp dưới (canManageAccount — ADR-0042), luật quyền tiền (ADR-0090 đ1i). MỘT nguồn cho cờ `datLaiPinDuoc` của GET /api/staff và
 * GET /api/sessions (đ2: cờ máy chủ tính theo dòng); bài khung thử accounts/quyen-tien.test.ts đối chiếu cờ với mã trả của route.
 */
export function datLaiPinDuoc(actor: PermissionHolder, target: PermissionHolder): boolean {
  return can(actor, "admin.manage") && can(actor, "account.access.manage") && actor.id !== target.id
    && canManageAccount(actor.permissions, target.permissions) && chamTaiKhoanTienDuoc(actor, target);
}

/** ADR-0074 điều 5: tài khoản giữ Quản trị hoặc Toàn quyền — chỉ Toàn quyền tắt được bảo mật hai lớp của họ. */
const QUAN_TRI_TOAN_QUYEN: readonly PermissionCode[] = ["ADMIN", "SUPER_ADMIN"];
export const giuQuanTriHoacToanQuyen = (perms: readonly PermissionCode[]): boolean => perms.some((p) => QUAN_TRI_TOAN_QUYEN.includes(p));

export type ChanTatHaiLop = "khong_quan_tri" | "khong_ho_tro_dang_nhap" | "chinh_minh" | "khong_cap_duoi" | "chi_toan_quyen" | "quyen_tien";
/**
 * Lý do KHÔNG được tắt bảo mật hai lớp của `target` (null = được) — MỘT nguồn cho route POST /api/staff/:id/mfa-reset (đổi lý do thành mã trả) và cờ
 * `canResetMfa` (kế hoạch Phần B Task 6). Thứ tự cổng: hai ô (admin.manage, account.access.manage — Nhân sự không, ADR-0071 đ1e) → không phải chính mình →
 * cấp dưới (`capDuoi`, mặc định canManageAccount) → người bị tắt giữ Quản trị/Toàn quyền thì chỉ Toàn quyền (ADR-0074 đ5) → luật quyền tiền (ADR-0090 đ1 iv).
 * `capDuoi` chỉ để bài kiểm thay bằng luật nới (vòng sửa 1, M1b): cổng ADR-0074 đ5 phải tự đứng được, không dựa vào luật cấp dưới.
 */
export function chanTatHaiLop(
  actor: PermissionHolder, target: PermissionHolder, capDuoi: (a: readonly PermissionCode[], t: readonly PermissionCode[]) => boolean = canManageAccount,
): ChanTatHaiLop | null {
  if (!can(actor, "admin.manage")) return "khong_quan_tri";
  if (!can(actor, "account.access.manage")) return "khong_ho_tro_dang_nhap";
  if (actor.id === target.id) return "chinh_minh";
  if (!capDuoi(actor.permissions, target.permissions)) return "khong_cap_duoi";
  if (giuQuanTriHoacToanQuyen(target.permissions) && !can(actor, "admin.manage.superadmin")) return "chi_toan_quyen";
  if (!chamTaiKhoanTienDuoc(actor, target)) return "quyen_tien";
  return null;
}
/** Nút "Tắt bảo mật hai lớp" hiện ở dòng `target` không — cờ `canResetMfa` của GET /api/staff; bài accounts/tat-hai-lop.test.ts đối chiếu với mã trả của route. */
export const tatHaiLopDuoc = (actor: PermissionHolder, target: PermissionHolder): boolean => chanTatHaiLop(actor, target) === null;

/**
 * ADR-0090 đ1(ii) (bảng "Thay câu nào", dòng LC-4: "cấp hoặc gỡ"): mã quyền tiền mà LC-4 cũ CHƯA canh — suy từ MA_QUYEN_TIEN trừ SUPER_ADMIN_GRANTED (hôm nay
 * = ACCOUNTING). SUPER_ADMIN đã thuộc SUPER_ADMIN_GRANTED nên giữ câu cũ "cấp hoặc gỡ quyền Quản trị" (ruling R-Q1, sổ thi công luồng Q).
 */
const QUYEN_TIEN_RIENG: readonly PermissionCode[] = MA_QUYEN_TIEN.filter((p) => !SUPER_ADMIN_GRANTED.includes(p));
const TIEN_PROBLEM: RoleProblem = { forbidden: true, message: TIEN_CHI_TOAN_QUYEN_MESSAGE };

/** ADR-0176: Quản trị gán / gỡ được mọi vai trừ vai sinh Toàn quyền (hôm nay: IT). MỘT nguồn cho máy chủ (roleAssignmentProblem) và giao diện (web/role-picker.ts). */
export const vaiQuanTriGanDuoc = (r: RoleCode): boolean => !ROLES[r].defaults.includes("SUPER_ADMIN");
const TOAN_QUYEN_PROBLEM: RoleProblem = { forbidden: true, message: "Chỉ người phụ trách hệ thống mới gán vai trò IT." };

/** Lời 403 khi gán / gỡ vai chỉ Toàn quyền được gán — liệt kê đúng các vai đó (đọc từ ROLES, không chép tay). */
const VAI_QUAN_LY_MESSAGE = `Chỉ người phụ trách hệ thống mới gán hoặc gỡ vai trò ${ROLE_CODES.filter((r) => ROLES[r].superAdminOnly).map((r) => ROLES[r].name).join(", ")}.`;
/** Lời 403 khi cấp / gỡ quyền chỉ Toàn quyền được cấp: nhắc Quản trị khi đụng Quản trị/Toàn quyền, nhắc Nhân sự khi chỉ đụng Nhân sự. */
const capCaoMessage = (changed: readonly PermissionCode[]): string =>
  `Chỉ người phụ trách hệ thống mới cấp hoặc gỡ quyền ${changed.some((p) => p !== "HR") ? "Quản trị" : PERMISSION_LABEL.HR}.`;

/**
 * ADR-0048 B2.2 (Q4 = (a)): vai "Tài xế đối tác" đi cùng một vai BÊN NGOÀI khác (mọi vai bên ngoài khác sinh PARTNER) — một người chọn một. MỘT nguồn cho
 * roleAssignmentProblem (máy chủ, 400) và web/role-picker.ts (khoá chéo ô vai — Task B1). Vai nội bộ + bên ngoài là việc của LC-3 (groupOf → MIXED).
 */
export const vaiTaiXeDoiTacXungDot = (roles: readonly RoleCode[]): boolean =>
  roles.includes("DRIVER_EXTERNAL") && roles.some((r) => r !== "DRIVER_EXTERNAL" && ROLES[r].group === "EXTERNAL");

/** Nhóm của một tập vai: "NONE" khi chưa có vai mô hình mới; "MIXED" khi lẫn nội bộ và bên ngoài (LC-3 cấm). */
export function groupOf(roles: readonly RoleCode[]): RoleGroup | "NONE" | "MIXED" {
  const groups = new Set(roles.map((r) => ROLES[r].group));
  if (groups.size === 0) return "NONE";
  return groups.size > 1 ? "MIXED" : [...groups][0]!;
}

/** Hợp bộ quyền mặc định của các vai, theo thứ tự chuẩn PERMISSION_CODES. */
export function defaultPermissions(roles: readonly RoleCode[]): PermissionCode[] {
  const set = new Set<PermissionCode>(roles.flatMap((r) => ROLES[r].defaults));
  return PERMISSION_CODES.filter((p) => set.has(p));
}

export interface Adjustments {
  readonly adds: readonly PermissionCode[];
  readonly removes: readonly PermissionCode[];
}

/**
 * Quyền hiệu lực = mặc định của vai + cộng tay − bớt tay, rồi lọc LC-1 (nhóm bên ngoài chỉ giữ EXTERNAL_PERMISSIONS — ADR-0048 B2.1). `dropped` = quyền bị luật cứng gạt —
 * lưới phòng thủ: đầu vào đã qua roleAssignmentProblem thì rỗng.
 */
export function effectivePermissions(roles: readonly RoleCode[], adj: Adjustments, chinhSach: ChinhSachQuyenXoa): { permissions: PermissionCode[]; dropped: PermissionCode[] } {
  const want = new Set<PermissionCode>([...defaultPermissions(roles), ...adj.adds]);
  for (const p of adj.removes) want.delete(p);
  // ADR-0240 Đ2: «Quyền xoá» có nhờ vai trò khi tập quyền có một quyền gốc đang BẬT, không giữ Toàn quyền (đã xoá được mọi loại), và «Bớt đi» không loại nó. Vai bên ngoài không nhận.
  if (groupOf(roles) !== "EXTERNAL" && !want.has("SUPER_ADMIN") && !adj.removes.includes("DATA_TRASH") && GOC_QUYEN_XOA_THU_TU.some((g) => chinhSach[g] && want.has(g))) want.add("DATA_TRASH");
  const ordered = PERMISSION_CODES.filter((p) => want.has(p));
  if (groupOf(roles) !== "EXTERNAL") return { permissions: ordered, dropped: [] };
  return { permissions: ordered.filter(isExternalPermission), dropped: ordered.filter((p) => !isExternalPermission(p)) };
}

/**
 * Chủ dự án 2026-10-01 (giữ luật "không tự đổi quyền của chính mình" — `checkAccountChange` ở máy chủ): màn Sửa tài khoản hỏi hàm này TRƯỚC khi lưu
 * tài khoản của chính người dùng, để báo rõ và không lưu gì (trước đây tên/SĐT lưu xong rồi vai mới bị máy chủ từ chối). Đổi vai mà quyền giữ nguyên
 * (ví dụ chuyển sang vai IT — ADR-0044) vẫn được. Máy chủ vẫn là chốt chặn.
 */
export function tuDoiQuyenCuaMinh(current: readonly PermissionCode[], next: Adjustments & { readonly roles: readonly RoleCode[] }, chinhSach: ChinhSachQuyenXoa): boolean {
  const sau = effectivePermissions(next.roles, next, chinhSach).permissions;
  return sau.length !== current.length || sau.some((p) => !current.includes(p));
}

export interface RoleAssignment extends Adjustments {
  readonly roles: readonly RoleCode[];
  /** Bắt buộc khi có cộng/bớt tay (LC-6: nhật ký ghi lý do); null khi không chỉnh tay. */
  readonly reason: string | null;
}

/** Mảng mã hợp lệ, không trùng → sắp theo thứ tự chuẩn; `undefined` → mảng rỗng; sai dạng → null. */
function listOf<T extends string>(v: unknown, ok: (x: unknown) => x is T, order: readonly T[]): T[] | null {
  if (v === undefined) return [];
  if (!Array.isArray(v) || !v.every(ok) || new Set(v).size !== v.length) return null;
  return order.filter((x) => (v as unknown[]).includes(x));
}

/** Đọc thân PUT /api/staff/:id/roles (và phần vai của POST /api/staff). Thuần — không tin thứ tự hay khoảng trắng của trình duyệt. */
export function parseRoleAssignment(body: unknown): { ok: true; value: RoleAssignment } | { ok: false; message: string } {
  const b = (body ?? {}) as Record<string, unknown>;
  const roles = listOf(b.roles, isRoleCode, ROLE_CODES);
  if (!roles || roles.length === 0) return { ok: false, message: "Chọn ít nhất một vai trò (mỗi vai trò một lần)." };
  const adds = listOf(b.adds, isPermissionCode, PERMISSION_CODES);
  const removes = listOf(b.removes, isPermissionCode, PERMISSION_CODES);
  if (!adds || !removes) return { ok: false, message: "Danh sách quyền cộng/bớt tay không hợp lệ." };
  if (adds.some((p) => removes.includes(p))) return { ok: false, message: "Một quyền không thể vừa cộng vừa bớt." };
  const adjusted = adds.length > 0 || removes.length > 0;
  const reason = typeof b.reason === "string" ? b.reason.trim().replace(/\s+/g, " ") : "";
  if (adjusted && !reason) return { ok: false, message: "Cần ghi lý do khi chỉnh quyền tay." };
  if (reason.length > 200) return { ok: false, message: "Lý do tối đa 200 ký tự." };
  return { ok: true, value: { roles, adds, removes, reason: adjusted ? reason : null } };
}

export interface RoleProblem {
  /** true → 403 (thiếu thẩm quyền); false → 400 (đầu vào vi phạm luật). */
  readonly forbidden: boolean;
  readonly message: string;
}

/** LC-4 cho MỌI đường đổi quyền (gán vai, route cũ PUT …/permissions, tạo tài khoản): chỉ Toàn quyền cấp hoặc gỡ Quản trị/Toàn quyền/Nhân sự. */
export function highPermissionProblem(actorIsSuper: boolean, current: readonly PermissionCode[], next: readonly PermissionCode[], actorLaQuanTri = false): RoleProblem | null {
  if (actorIsSuper) return null;
  // ADR-0238 Đ2: «Quyền xoá» chỉ Toàn quyền cấp / gỡ — ở CẢ nhánh Quản trị (trước dòng trả sớm của ADR-0176) lẫn nhánh còn lại.
  if (TOAN_QUYEN_GRANTED.some((p) => current.includes(p) !== next.includes(p))) return XOA_CHI_TOAN_QUYEN_PROBLEM;
  // ADR-0176: Quản trị đổi được mọi quyền trừ Toàn quyền (kể cả Quản trị, Nhân sự, quyền tiền).
  if (actorLaQuanTri) return current.includes("SUPER_ADMIN") !== next.includes("SUPER_ADMIN") ? TOAN_QUYEN_PROBLEM : null;
  const changed = SUPER_ADMIN_GRANTED.filter((p) => current.includes(p) !== next.includes(p));
  if (changed.length) return { forbidden: true, message: capCaoMessage(changed) };
  // ADR-0090 đ1(ii), (iii): cấp hoặc gỡ quyền tiền (gồm tạo tài khoản mang quyền tiền — current rỗng) chỉ Toàn quyền.
  if (MA_QUYEN_TIEN.some((p) => current.includes(p) !== next.includes(p))) return TIEN_PROBLEM;
  // ADR-0169 Đ3: mặc định `actorLaQuanTri = false` là từ chối, nơi gọi quên truyền thì chặn chứ không nới.
  return !actorLaQuanTri && QUAN_TRI_GRANTED.some((p) => current.includes(p) !== next.includes(p)) ? QUAN_TRI_GAN_PROBLEM : null;
}

/**
 * LC-3 + vai Tài xế đối tác đứng riêng (ADR-0048) + LC-1 (cộng tay) + LC-4 + LC-1b + "còn ít nhất một quyền" cho MỘT lần gán vai. LC-4 còn chặn khi THAY ĐỔI dòng chỉnh tay Quản trị/Toàn quyền dù
 * quyền hiệu lực hôm nay chưa đổi (chỉnh tay "ngủ", phát tác khi vai đổi sau này) — chỉ Toàn quyền được thêm/bớt một dòng như vậy; giữ NGUYÊN một
 * dòng đã có (không sửa) vẫn được phép (giao diện tự điền lại chỉnh tay hiện có). Máy chủ gọi TRƯỚC khi dựng câu lệnh.
 */
export function roleAssignmentProblem(a: {
  actorIsSuper: boolean;
  /** ADR-0169 Đ3: người làm giữ `admin.manage`. Vắng = không (từ chối). */
  actorLaQuanTri?: boolean;
  currentRoles: readonly RoleCode[];
  currentPermissions: readonly PermissionCode[];
  currentAdjustments: Adjustments;
  next: RoleAssignment;
  /** ADR-0240 L1: chính sách «Quyền xoá» theo vai trò hiện hành — BẮT BUỘC (quên = lỗi kiểu). */
  chinhSach: ChinhSachQuyenXoa;
}): RoleProblem | null {
  // ADR-0238 Đ2: ĐỔI dòng chỉnh tay «Quyền xoá» (thêm / bớt, kể cả «ngủ» — quyền hiệu lực chưa đổi) chỉ Toàn quyền. Đứng ĐẦU hàm (403 trước mọi câu 400) và TRƯỚC chỗ tách
  // nhánh nên áp cho CẢ HAI nhánh: Quản trị (như phép so `tayToanQuyen`) và người không giữ Quản trị (như phép so QUAN_TRI_GRANTED).
  if (!a.actorIsSuper && TOAN_QUYEN_GRANTED.some((p) => a.next.adds.includes(p) !== a.currentAdjustments.adds.includes(p) || a.next.removes.includes(p) !== a.currentAdjustments.removes.includes(p))) {
    return XOA_CHI_TOAN_QUYEN_PROBLEM;
  }
  const group = groupOf(a.next.roles);
  if (group === "MIXED") return { forbidden: false, message: "Một tài khoản không giữ cùng lúc vai trò nội bộ và vai trò bên ngoài." };
  // ADR-0048 B2.2 (Q4 = (a)): vai "Tài xế đối tác" không đi cùng vai bên ngoài khác (mọi vai bên ngoài khác sinh PARTNER) — báo câu theo VAI trước khi
  // LC-1b (taiKhoanLaiProblem ở dưới) báo câu chung theo quyền.
  if (vaiTaiXeDoiTacXungDot(a.next.roles)) {
    return { forbidden: false, message: "Vai trò Tài xế đối tác không đi cùng vai trò bên ngoài khác — một người chọn một: đối tác đặt đơn hoặc tài xế đối tác." };
  }
  if (group === "EXTERNAL" && a.next.adds.some((p) => !isExternalPermission(p))) {
    return { forbidden: false, message: "Tài khoản bên ngoài chỉ giữ quyền bên ngoài (Đối tác hoặc Tài xế đối tác) — bỏ phần cộng tay quyền khác." };
  }
  if (!a.actorIsSuper) {
    const touched = [...a.next.roles.filter((r) => !a.currentRoles.includes(r)), ...a.currentRoles.filter((r) => !a.next.roles.includes(r))];
    // ADR-0090 đ1(ii): gán / gỡ vai mang quyền tiền, hoặc ĐỔI dòng chỉnh tay quyền tiền (kể cả "ngủ" — như I-1 bên dưới) — câu đ1, TRƯỚC câu vai chung.
    if (a.actorLaQuanTri) {
      // ADR-0176: Quản trị chỉ bị chặn vai sinh Toàn quyền và dòng chỉnh tay Toàn quyền (kể cả «ngủ»).
      const tayToanQuyen = a.next.adds.includes("SUPER_ADMIN") !== a.currentAdjustments.adds.includes("SUPER_ADMIN") || a.next.removes.includes("SUPER_ADMIN") !== a.currentAdjustments.removes.includes("SUPER_ADMIN");
      if (tayToanQuyen || touched.some((r) => !vaiQuanTriGanDuoc(r))) return TOAN_QUYEN_PROBLEM;
    } else {
    const vaiTien = touched.some((r) => ROLES[r].defaults.some((p) => QUYEN_TIEN_RIENG.includes(p)));
    const chinhTayTien = QUYEN_TIEN_RIENG.some(
      (p) => a.next.adds.includes(p) !== a.currentAdjustments.adds.includes(p) || a.next.removes.includes(p) !== a.currentAdjustments.removes.includes(p),
    );
    if (vaiTien || chinhTayTien) return TIEN_PROBLEM;
    if (touched.some((r) => ROLES[r].superAdminOnly)) return { forbidden: true, message: VAI_QUAN_LY_MESSAGE };
    if (!a.actorLaQuanTri) {
      // ADR-0169 Đ3: gán, gỡ vai hoặc ĐỔI dòng chỉnh tay (kể cả «ngủ», như I-1 bên dưới).
      const chinhTay = QUAN_TRI_GRANTED.some((p) => a.next.adds.includes(p) !== a.currentAdjustments.adds.includes(p) || a.next.removes.includes(p) !== a.currentAdjustments.removes.includes(p));
      if (chinhTay || touched.some((r) => ROLES[r].chiQuanTriGan)) return QUAN_TRI_GAN_PROBLEM;
    }
    // I-1 (kiểm độc lập vòng 1): chặn cả khi chỉnh tay Quản trị/Toàn quyền "ngủ" — quyền hiệu lực hôm nay không đổi (vai hiện tại đã có sẵn hoặc
    // chưa từng cần đến quyền đó) nhưng dòng chỉnh tay sẽ phát tác khi vai đổi sau này. So danh sách chỉnh tay MUỐN với danh sách chỉnh tay ĐANG CÓ,
    // không so quyền hiệu lực ròng (highPermissionProblem ở dưới lo phần đó).
    const adjustmentChanged = SUPER_ADMIN_GRANTED.filter(
      (p) => a.next.adds.includes(p) !== a.currentAdjustments.adds.includes(p) || a.next.removes.includes(p) !== a.currentAdjustments.removes.includes(p),
    );
    if (adjustmentChanged.length) return { forbidden: true, message: capCaoMessage(adjustmentChanged) };
    }
  }
  const next = effectivePermissions(a.next.roles, a.next, a.chinhSach).permissions;
  // ADR-0238 Đ2 (luật kéo theo): với mọi người làm, kể cả Toàn quyền — đổi vai làm mất gốc khi còn mã ⇒ từ chối, phải nhờ Toàn quyền gỡ mã trước.
  const thieuGoc = quyenXoaThieuGocProblem(next);
  if (thieuGoc) return thieuGoc;
  // ADR-0240 L4: Quản trị (không Toàn quyền) gán / gỡ vai đang bật thì «Quyền xoá» tới / đi THEO VAI — phép so quyền hiệu lực bỏ qua phần chênh đó. Chỉ khi quyền HIỆN CÓ khớp cách tính
  // theo luật (không có cấp tay kiểu cũ nằm ngoài dòng cộng/bớt: Quản trị không được gỡ nó bằng cách gán vai) và đã qua phép so dòng cộng/bớt ở đầu hàm.
  const boQuaVaiTro = !a.actorIsSuper && a.actorLaQuanTri === true && chenhQuyenXoaChiDoVaiTro(a.currentRoles, a.currentAdjustments, a.currentPermissions, a.chinhSach);
  const high = highPermissionProblem(a.actorIsSuper, boQuaVaiTro ? boMaQuyenXoa(a.currentPermissions) : a.currentPermissions, boQuaVaiTro ? boMaQuyenXoa(next) : next, a.actorLaQuanTri);
  if (high) return high;
  // LC-1b, rồi ADR-0083 điều 1e (chủ dự án 2026-10-01 "chặn luôn"): vai nội bộ + cộng tay quyền bên ngoài = tài khoản lai — cùng câu với đường quyền cũ.
  const lai = taiKhoanLaiProblem(next) ?? laiNoiBoBenNgoaiProblem(next);
  if (lai) return lai;
  if (next.length === 0) return { forbidden: false, message: "Tài khoản phải còn ít nhất một quyền." };
  return null;
}

/**
 * LC-1b (ADR-0048 B2.2, Q4 = (a)) — MỘT hàm thuần cho MỌI đường ghi quyền (gán vai, POST /api/staff không vai, PUT /api/staff/:id/permissions): tài khoản giữ
 * "Tài xế đối tác" (DRIVER_PARTNER) không giữ quyền nào khác, cả Đối tác lẫn quyền nội bộ. Lớp CSDL: trigger lc1b_stf_permission_driver_partner_alone
 * (migration *_tai_xe_doi_tac). Máy chủ gọi TRƯỚC khi dựng câu lệnh (400 câu dễ hiểu thay vì lỗi trigger).
 */
export function taiKhoanLaiProblem(perms: readonly PermissionCode[]): RoleProblem | null {
  return perms.includes("DRIVER_PARTNER") && perms.length > 1 ? { forbidden: false, message: "Tài khoản Tài xế đối tác không giữ thêm quyền nào khác." } : null;
}

/**
 * ADR-0083 điều 1b — MỘT hàm thuần cho MỌI đường ghi quyền KHÔNG qua vai (PUT /api/staff/:id/permissions, POST /api/staff không vai): tập quyền không vừa có
 * quyền bên ngoài (isExternalPermission: Đối tác, Tài xế đối tác) vừa có quyền nội bộ. Đường gán vai đã có LC-3/LC-1 riêng (roleAssignmentProblem). Máy chủ
 * gọi SAU taiKhoanLaiProblem (LC-1b giữ câu riêng của nó). Không sửa dữ liệu đã có (điều 1c).
 */
export function laiNoiBoBenNgoaiProblem(perms: readonly PermissionCode[]): RoleProblem | null {
  return perms.some(isExternalPermission) && perms.some((p) => !isExternalPermission(p))
    ? { forbidden: false, message: "Một tài khoản không giữ cùng lúc quyền nội bộ và quyền bên ngoài (Đối tác, Tài xế đối tác) — chọn một phía." }
    : null;
}

/** ADR-0185 Đ2 (chữ chủ chọn 8/11): câu của đường ghi quyền kiểu cũ khi danh sách có quyền bên ngoài — cũng là câu khi trigger lc1c chặn. */
export const CAU_DUONG_CU_QUYEN_NGOAI = "Tài khoản Đối tác hoặc Tài xế đối tác phải tạo bằng cách chọn vai trò.";
/** ADR-0185 K6: nhánh gỡ Quản trị của PUT /api/staff/:id/roles chạy quyền TRƯỚC vai trò (hai lô), nên không mở được quyền Đối tác cùng lần — câu chỉ đường hai bước. */
export const CAU_GO_QUAN_TRI_SANG_DOI_TAC = "Tài khoản này đang giữ quyền Quản trị: đổi sang một vai trò nội bộ khác và lưu trước, rồi mới gán vai trò đối tác.";

/**
 * ADR-0185 Đ2 mục 1, 4 — MỘT hàm thuần cho MỌI đường ghi quyền KHÔNG qua vai trò (POST /api/staff không `roles`, PUT /api/staff/:id/permissions): danh sách có quyền
 * bên ngoài (isExternalPermission: Đối tác, Tài xế đối tác) ⇒ 400 — tài khoản bên ngoài tạo bằng cách chọn vai trò, để hồ sơ luôn mang vai trò đối tác (phát hiện T-01:
 * Đối tác không vai trò ⇒ đơn ra hoa hồng 0 im lặng). Gọi SAU taiKhoanLaiProblem và laiNoiBoBenNgoaiProblem (K7: tài khoản lai giữ câu cũ). Lớp CSDL: trigger lc1c.
 */
export function quyenNgoaiDuongCuProblem(perms: readonly PermissionCode[]): RoleProblem | null {
  return perms.some(isExternalPermission) ? { forbidden: false, message: CAU_DUONG_CU_QUYEN_NGOAI } : null;
}

/** Nhãn lời thường — dùng cho nhật ký và giao diện. */
export const rolesLabel = (roles: readonly RoleCode[]): string => rolesLabelTheo(roles);
/**
 * Như rolesLabel, nhưng tên lấy từ `tenVai` (tên HIỆN HÀNH của vai trong CSDL — pty_role_type, đổi được ở màn Hoa hồng cho năm loại đối tác Có sẵn; Task 3b
 * kế hoạch 2026-10-31). Mã không có trong `tenVai` dùng tên gốc ROLES[c].name (tên gieo sẵn; roles-schema.test.ts khoá CSDL mới = ROLES).
 */
export const rolesLabelTheo = (roles: readonly RoleCode[], tenVai?: Readonly<Record<string, string>>): string =>
  roles.length ? roles.map((r) => tenVai?.[r] ?? ROLES[r].name).join(", ") : "chưa gán vai trò";
export const permissionsLabel = (list: readonly PermissionCode[]): string => (list.length ? list.map((p) => PERMISSION_LABEL[p]).join(", ") : "không có quyền");
