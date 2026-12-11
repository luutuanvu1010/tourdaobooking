import { test } from "node:test";
import assert from "node:assert/strict";
import { EXTERNAL_PERMISSIONS, PERMISSION_CODES, type PermissionCode } from "./permissions.ts";
import {
  CAU_DUONG_CU_QUYEN_NGOAI, CAU_QUYEN_XOA_CHI_TOAN_QUYEN, CAU_QUYEN_XOA_THIEU_GOC, GOC_CUA_QUYEN_XOA, QUAN_TRI_GRANTED, TOAN_QUYEN_GRANTED, quyenXoaThieuGocProblem, ROLES, ROLE_CODES, SUPER_ADMIN_GRANTED, TIEN_CHI_TOAN_QUYEN_MESSAGE, canManageAccount, chamTaiKhoanTienDuoc, chanTatHaiLop, datLaiPinDuoc, tatHaiLopDuoc, defaultPermissions, effectivePermissions as effectivePermissionsGoc, groupOf, highPermissionProblem, isRoleCode, laiNoiBoBenNgoaiProblem, parseRoleAssignment,
  CHINH_SACH_QUYEN_XOA_TAT, dauVanChinhSach, type ChinhSachQuyenXoa, permissionsLabel, quyenNgoaiDuongCuProblem, roleAssignmentProblem as roleAssignmentProblemGoc, rolesLabel, rolesLabelTheo, taiKhoanLaiProblem, tuDoiQuyenCuaMinh as tuDoiQuyenCuaMinhGoc, vaiTaiXeDoiTacXungDot, type RoleAssignment, type RoleCode,
} from "./roles.ts";

// ADR-0240 L1: chính sách là tham số BẮT BUỘC của ba hàm gốc. Bài cũ chạy với «mọi công tắc tắt» (= bản phát hành đầu: không đổi quyền ai); bài mới của ADR-0240 truyền chính sách tường minh (cuối tệp).
const effectivePermissions = (roles: Parameters<typeof effectivePermissionsGoc>[0], adj: Parameters<typeof effectivePermissionsGoc>[1], cs: ChinhSachQuyenXoa = CHINH_SACH_QUYEN_XOA_TAT) => effectivePermissionsGoc(roles, adj, cs);
const roleAssignmentProblem = (a: Omit<Parameters<typeof roleAssignmentProblemGoc>[0], "chinhSach"> & { chinhSach?: ChinhSachQuyenXoa }) => roleAssignmentProblemGoc({ chinhSach: CHINH_SACH_QUYEN_XOA_TAT, ...a });
const tuDoiQuyenCuaMinh = (cur: Parameters<typeof tuDoiQuyenCuaMinhGoc>[0], next: Parameters<typeof tuDoiQuyenCuaMinhGoc>[1], cs: ChinhSachQuyenXoa = CHINH_SACH_QUYEN_XOA_TAT) => tuDoiQuyenCuaMinhGoc(cur, next, cs);

const VAI_QUAN_LY = "Chỉ người phụ trách hệ thống mới gán hoặc gỡ vai trò Giám đốc, Điều hành chung, Kế toán, IT, Hành chính nhân sự.";
const TIEN = "Tài khoản giữ tiền — chỉ người phụ trách hệ thống (Quản trị hệ thống) làm việc này."; // ADR-0090 đ1, nguyên văn
const assignment = (roles: RoleAssignment["roles"], extra: Partial<RoleAssignment> = {}): RoleAssignment => ({ roles, adds: [], removes: [], reason: null, ...extra });

test("danh mục: đủ 16 vai, 10 nội bộ + 6 bên ngoài (ADR-0044 thêm vai IT; ADR-0040 D3 thêm vai Tài xế công ty; ADR-0048 D2 thêm vai Tài xế đối tác; ADR-0071 thêm vai Hành chính nhân sự; ADR-0169 thêm vai Quản lý bán hàng), bộ mặc định là mã quyền hợp lệ", () => {
  assert.equal(ROLE_CODES.length, 16);
  assert.deepEqual(Object.keys(ROLES).sort(), [...ROLE_CODES].sort());
  assert.equal(ROLE_CODES.filter((r) => ROLES[r].group === "INTERNAL").length, 10);
  assert.equal(ROLE_CODES.filter((r) => ROLES[r].group === "EXTERNAL").length, 6);
  for (const r of ROLE_CODES) for (const p of ROLES[r].defaults) assert.ok((PERMISSION_CODES as readonly string[]).includes(p), `${r} → ${p}`);
  // Mọi vai bên ngoài sinh ĐÚNG MỘT quyền bên ngoài: Đối tác, trừ ngoại lệ có tên "Tài xế đối tác" sinh Tài xế đối tác (ADR-0048 D2 — người lái chuyến,
  // không phải bên đặt; ADR-0018 điều 9 sửa bởi ADR-0048).
  for (const r of ROLE_CODES.filter((x) => ROLES[x].group === "EXTERNAL")) {
    assert.deepEqual([...ROLES[r].defaults], r === "DRIVER_EXTERNAL" ? ["DRIVER_PARTNER"] : ["PARTNER"], r);
    for (const p of ROLES[r].defaults) assert.ok((EXTERNAL_PERMISSIONS as readonly string[]).includes(p), `${r}: mặc định ${p} phải là quyền bên ngoài (LC-1)`);
  }
  assert.deepEqual(ROLE_CODES.filter((r) => ROLES[r].superAdminOnly), ["DIRECTOR", "OPERATIONS_MANAGER", "ACCOUNTANT", "IT", "HR_STAFF"]); // ADR-0090 đ1(ii): + Kế toán
  assert.equal(isRoleCode("SALES_STAFF"), true);
  assert.equal(isRoleCode("STAFF"), false, "vai cũ mơ hồ không thuộc mô hình mới");
  assert.equal(isRoleCode("DRIVER"), false, "mã vai hồ sơ cũ DRIVER (nhóm OTHER, đã ngưng) không thuộc mô hình vai tài khoản — vai tài xế công ty là DRIVER_INTERNAL");
});

test("ADR-0040 D3 (Ruling R1, R12): vai 'Tài xế công ty' — nội bộ, bộ quyền mặc định chỉ Tài xế (DRIVER), không nhận đơn, Quản trị gán được", () => {
  assert.deepEqual(defaultPermissions(["DRIVER_INTERNAL"]), ["DRIVER"]);
  assert.equal(ROLES.DRIVER_INTERNAL.name, "Tài xế công ty");
  assert.equal(ROLES.DRIVER_INTERNAL.group, "INTERNAL");
  assert.equal(ROLES.DRIVER_INTERNAL.handles, "never", "vai này không nhận đơn (không phải người phụ trách đơn)");
  assert.equal(ROLES.DRIVER_INTERNAL.superAdminOnly, false);
  assert.equal(ROLE_CODES.indexOf("DRIVER_INTERNAL"), ROLE_CODES.indexOf("IT") + 1, "đứng ngay sau IT — không xê dịch vai nội bộ nào đang có");
});

test("ADR-0071 điều 1a, 1d: vai 'Hành chính nhân sự' — nội bộ, bộ quyền mặc định chỉ Nhân sự (HR), không nhận đơn, CHỈ Toàn quyền gán; HR thuộc nhóm quyền chỉ Toàn quyền cấp/gỡ", () => {
  assert.deepEqual(defaultPermissions(["HR_STAFF"]), ["HR"]);
  assert.equal(ROLES.HR_STAFF.name, "Hành chính nhân sự");
  assert.equal(ROLES.HR_STAFF.group, "INTERNAL");
  assert.equal(ROLES.HR_STAFF.handles, "never");
  assert.equal(ROLES.HR_STAFF.superAdminOnly, true);
  assert.equal(ROLE_CODES.indexOf("HR_STAFF"), ROLE_CODES.indexOf("DRIVER_INTERNAL") + 1, "đứng ngay sau Tài xế công ty, cuối nhóm nội bộ");
  assert.deepEqual([...SUPER_ADMIN_GRANTED], ["ADMIN", "SUPER_ADMIN", "HR"]);
  // Không phải Toàn quyền: cấp HR (đường cũ) / gỡ HR → 403; Toàn quyền → được.
  assert.deepEqual(highPermissionProblem(false, ["SALES"], ["SALES", "HR"]), { forbidden: true, message: "Chỉ người phụ trách hệ thống mới cấp hoặc gỡ quyền Nhân sự." });
  assert.equal(highPermissionProblem(false, ["HR"], ["SALES"])?.forbidden, true);
  assert.equal(highPermissionProblem(true, ["SALES"], ["SALES", "HR"]), null);
  // Gán vai HCNS / Giám đốc / Điều hành chung khi không phải Toàn quyền → 403 (người gán là Quản trị hay HCNS đều vậy — luật không xét quyền người gán ngoài "là Toàn quyền").
  const base = { actorIsSuper: false, currentRoles: [], currentPermissions: [], currentAdjustments: { adds: [], removes: [] } } as const;
  for (const r of ["HR_STAFF", "DIRECTOR", "OPERATIONS_MANAGER", "IT"] as const) {
    assert.deepEqual(roleAssignmentProblem({ ...base, next: assignment([r]) }), { forbidden: true, message: VAI_QUAN_LY }, r);
  }
  assert.equal(roleAssignmentProblem({ ...base, next: assignment(["SALES_STAFF"], { adds: ["HR"], reason: "x" }) })?.forbidden, true, "cộng tay Nhân sự");
  assert.equal(roleAssignmentProblem({ ...base, next: assignment(["SALES_STAFF"]) }), null, "vai thường: được");
  assert.equal(roleAssignmentProblem({ ...base, actorIsSuper: true, next: assignment(["HR_STAFF"]) }), null, "Toàn quyền gán vai HCNS được");
});

test("ADR-0048 D2: vai 'Tài xế đối tác' — bên ngoài, bộ quyền mặc định chỉ Tài xế đối tác (DRIVER_PARTNER), không nhận đơn, Quản trị gán được, đứng CUỐI", () => {
  assert.deepEqual(defaultPermissions(["DRIVER_EXTERNAL"]), ["DRIVER_PARTNER"]);
  assert.equal(ROLES.DRIVER_EXTERNAL.name, "Tài xế đối tác");
  assert.equal(ROLES.DRIVER_EXTERNAL.group, "EXTERNAL");
  assert.equal(ROLES.DRIVER_EXTERNAL.handles, "never");
  assert.equal(ROLES.DRIVER_EXTERNAL.superAdminOnly, false);
  assert.equal(ROLE_CODES[ROLE_CODES.length - 1], "DRIVER_EXTERNAL", "thêm CUỐI — không xê dịch vai nào đang có");
});

test("bộ mặc định đúng đặc tả §4 + ADR-0072 điều 1 (Giám đốc = Quản trị, KHÔNG Toàn quyền; Điều hành = Quản trị; IT = Quản trị + Toàn quyền)", () => {
  assert.deepEqual(defaultPermissions(["DIRECTOR"]), ["ADMIN"], "ADR-0072 điều 1: Giám đốc làm việc kinh doanh, không việc kỹ thuật");
  assert.equal(ROLES.DIRECTOR.superAdminOnly, true, "ADR-0072 điều 1: vẫn chỉ Toàn quyền gán / gỡ vai Giám đốc");
  assert.deepEqual(defaultPermissions(["OPERATIONS_MANAGER"]), ["ADMIN"]);
  assert.deepEqual(defaultPermissions(["IT"]), ["ADMIN", "SUPER_ADMIN"], "ADR-0044 + ADR-0072 điều 2: vai IT giữ nguyên Quản trị + Toàn quyền");
  assert.equal(ROLES.IT.name, "IT");
  assert.deepEqual(defaultPermissions(["GUIDE_INTERNAL"]), ["FIELD"]);
  assert.deepEqual(defaultPermissions(["SALES_STAFF"]), ["SALES"]);
  assert.deepEqual(defaultPermissions(["INTERN"]), ["INTERN"]);
  assert.deepEqual(defaultPermissions(["ACCOUNTANT"]), ["ACCOUNTING"]);
  assert.deepEqual(defaultPermissions(["TAXI_DRIVER"]), ["PARTNER"]);
  assert.deepEqual(defaultPermissions(["GUIDE_INTERNAL", "SALES_STAFF"]), ["SALES", "FIELD"], "nhiều vai = hợp, theo thứ tự chuẩn");
  assert.deepEqual(defaultPermissions([]), []);
});

test("groupOf: NONE / INTERNAL / EXTERNAL / MIXED", () => {
  assert.equal(groupOf([]), "NONE");
  assert.equal(groupOf(["SALES_STAFF", "ACCOUNTANT"]), "INTERNAL");
  assert.equal(groupOf(["COLLABORATOR"]), "EXTERNAL");
  assert.equal(groupOf(["SALES_STAFF", "COLLABORATOR"]), "MIXED");
});

test("effectivePermissions: mặc định + cộng − bớt; nhóm bên ngoài bị lọc về quyền bên ngoài (LC-1, ADR-0048 B2.1)", () => {
  assert.deepEqual(effectivePermissions(["SALES_STAFF"], { adds: ["ACCOUNTING"], removes: [] }), { permissions: ["SALES", "ACCOUNTING"], dropped: [] });
  assert.deepEqual(effectivePermissions(["IT"], { adds: [], removes: ["ADMIN"] }), { permissions: ["SUPER_ADMIN"], dropped: [] });
  assert.deepEqual(effectivePermissions(["COLLABORATOR"], { adds: ["SALES"], removes: [] }), { permissions: ["PARTNER"], dropped: ["SALES"] });
  assert.deepEqual(effectivePermissions([], { adds: ["SALES"], removes: [] }), { permissions: ["SALES"], dropped: [] });
  // ADR-0048 D2: vai Tài xế đối tác sinh DRIVER_PARTNER — quyền bên ngoài, không bị LC-1 gạt; quyền nội bộ cộng tay vẫn bị gạt (Tài xế công ty DRIVER cũng vậy).
  assert.deepEqual(effectivePermissions(["DRIVER_EXTERNAL"], { adds: [], removes: [] }), { permissions: ["DRIVER_PARTNER"], dropped: [] });
  assert.deepEqual(effectivePermissions(["DRIVER_EXTERNAL"], { adds: ["DRIVER"], removes: [] }), { permissions: ["DRIVER_PARTNER"], dropped: ["DRIVER"] });
  // MỘT hằng (ADR-0048 B2.1: "thay EXTERNAL_ALLOWED"), đứng ở permissions.ts để cả roles.ts lẫn thong-bao.ts dùng.
  assert.deepEqual([...EXTERNAL_PERMISSIONS], ["PARTNER", "DRIVER_PARTNER"]);
});

test("parseRoleAssignment: đúng dạng, thứ tự chuẩn, lý do bắt buộc khi chỉnh tay", () => {
  assert.deepEqual(parseRoleAssignment({ roles: ["ACCOUNTANT", "SALES_STAFF"] }), { ok: true, value: { roles: ["SALES_STAFF", "ACCOUNTANT"], adds: [], removes: [], reason: null } });
  assert.deepEqual(parseRoleAssignment({ roles: ["SALES_STAFF"], adds: ["ACCOUNTING"], reason: "  kiêm   nhiệm " }), {
    ok: true,
    value: { roles: ["SALES_STAFF"], adds: ["ACCOUNTING"], removes: [], reason: "kiêm nhiệm" },
  });
  for (const bad of [null, {}, { roles: [] }, { roles: ["STAFF"] }, { roles: ["SALES_STAFF", "SALES_STAFF"] }, { roles: "SALES_STAFF" }]) {
    assert.equal(parseRoleAssignment(bad).ok, false, JSON.stringify(bad));
  }
  assert.equal(parseRoleAssignment({ roles: ["SALES_STAFF"], adds: ["BOSS"] }).ok, false);
  assert.equal(parseRoleAssignment({ roles: ["SALES_STAFF"], adds: ["ACCOUNTING"], removes: ["ACCOUNTING"], reason: "x" }).ok, false, "vừa cộng vừa bớt");
  assert.equal(parseRoleAssignment({ roles: ["SALES_STAFF"], adds: ["ACCOUNTING"] }).ok, false, "thiếu lý do");
  assert.equal(parseRoleAssignment({ roles: ["SALES_STAFF"], adds: ["ACCOUNTING"], reason: "x".repeat(201) }).ok, false, "lý do quá dài");
  const ignored = parseRoleAssignment({ roles: ["SALES_STAFF"], reason: "không chỉnh gì" });
  assert.ok(ignored.ok && ignored.value.reason === null, "không chỉnh tay thì không lưu lý do");
});

test("highPermissionProblem (LC-4): chỉ Toàn quyền cấp/gỡ Quản trị, Toàn quyền", () => {
  assert.equal(highPermissionProblem(true, ["SALES"], ["SALES", "ADMIN"]), null);
  assert.deepEqual(highPermissionProblem(false, ["SALES"], ["SALES", "ADMIN"]), { forbidden: true, message: "Chỉ người phụ trách hệ thống mới cấp hoặc gỡ quyền Quản trị." });
  // ADR-0090 đ1(ii): cấp Kế toán nay cũng chỉ Toàn quyền (trước đây null).
  assert.deepEqual(highPermissionProblem(false, ["SALES"], ["SALES", "ACCOUNTING"]), { forbidden: true, message: TIEN });
});

test("roleAssignmentProblem: LC-3, LC-1 (cộng tay), LC-4, còn ít nhất một quyền", () => {
  const base = { actorIsSuper: false, currentRoles: [] as const, currentPermissions: [] as const, currentAdjustments: { adds: [], removes: [] } as const };
  const mixed = roleAssignmentProblem({ ...base, next: assignment(["SALES_STAFF", "COLLABORATOR"]) });
  assert.equal(mixed?.forbidden, false);
  assert.match(mixed!.message, /cùng lúc vai trò nội bộ và vai trò bên ngoài/);
  assert.match(roleAssignmentProblem({ ...base, next: assignment(["COLLABORATOR"], { adds: ["SALES"], reason: "x" }) })!.message, /chỉ giữ quyền bên ngoài \(Đối tác hoặc Tài xế đối tác\)/);
  assert.deepEqual(roleAssignmentProblem({ ...base, next: assignment(["OPERATIONS_MANAGER"]) }), {
    forbidden: true,
    message: VAI_QUAN_LY,
  });
  assert.equal(roleAssignmentProblem({ ...base, next: assignment(["SALES_STAFF"], { adds: ["ADMIN"], reason: "x" }) })?.forbidden, true, "cộng tay Quản trị");
  assert.equal(roleAssignmentProblem({ ...base, actorIsSuper: true, next: assignment(["OPERATIONS_MANAGER"]) }), null);
  assert.match(roleAssignmentProblem({ ...base, next: assignment(["INTERN"], { removes: ["INTERN"], reason: "x" }) })!.message, /ít nhất một quyền/);
  assert.deepEqual(roleAssignmentProblem({ ...base, next: assignment(["ACCOUNTANT"]) }), { forbidden: true, message: TIEN }, "ADR-0090 đ1(ii): trước đây null");
});

test("roleAssignmentProblem (I-1, kiểm độc lập vòng 1): chặn cộng tay Toàn quyền dù vai IT đã có sẵn qua mặc định (chỉnh tay 'ngủ')", () => {
  const problem = roleAssignmentProblem({
    actorIsSuper: false,
    currentRoles: ["IT"],
    currentPermissions: ["ADMIN", "SUPER_ADMIN"],
    currentAdjustments: { adds: [], removes: [] },
    next: assignment(["IT"], { adds: ["SUPER_ADMIN"], reason: "x" }),
  });
  assert.deepEqual(problem, { forbidden: true, message: "Chỉ người phụ trách hệ thống mới cấp hoặc gỡ quyền Quản trị." });
});

test("roleAssignmentProblem (I-1, kiểm độc lập vòng 1): chặn bớt tay Quản trị dù Nhân viên kinh doanh chưa từng có quyền đó (chỉnh tay 'ngủ')", () => {
  const problem = roleAssignmentProblem({
    actorIsSuper: false,
    currentRoles: ["SALES_STAFF"],
    currentPermissions: ["SALES"],
    currentAdjustments: { adds: [], removes: [] },
    next: assignment(["SALES_STAFF"], { removes: ["ADMIN"], reason: "x" }),
  });
  assert.deepEqual(problem, { forbidden: true, message: "Chỉ người phụ trách hệ thống mới cấp hoặc gỡ quyền Quản trị." });
});

test("roleAssignmentProblem (I-1, kiểm độc lập vòng 1): giữ nguyên một dòng chỉnh tay Quản trị/Toàn quyền đã có (không đổi) vẫn được phép", () => {
  const problem = roleAssignmentProblem({
    actorIsSuper: false,
    currentRoles: ["OPERATIONS_MANAGER", "SALES_STAFF"],
    currentPermissions: ["SALES"],
    currentAdjustments: { adds: [], removes: ["ADMIN"] },
    next: assignment(["OPERATIONS_MANAGER", "SALES_STAFF"], { removes: ["ADMIN"], reason: "x" }),
  });
  assert.equal(problem, null);
});

test("roleAssignmentProblem (I-2, kiểm độc lập vòng 1): bỏ vai chỉ-Toàn-quyền-mới-được-gán bằng cách không chọn lại — vẫn phải chặn (ghim luật cũ)", () => {
  const problem = roleAssignmentProblem({
    actorIsSuper: false,
    currentRoles: ["OPERATIONS_MANAGER"],
    currentPermissions: ["ADMIN"],
    currentAdjustments: { adds: [], removes: [] },
    next: assignment(["SALES_STAFF"]),
  });
  assert.deepEqual(problem, { forbidden: true, message: VAI_QUAN_LY });
});

test("highPermissionProblem (I-2, kiểm độc lập vòng 1): chặn cả chiều gỡ Quản trị/Toàn quyền, không chỉ chiều cấp (ghim luật cũ)", () => {
  assert.deepEqual(highPermissionProblem(false, ["SALES", "ADMIN"], ["SALES"]), {
    forbidden: true,
    message: "Chỉ người phụ trách hệ thống mới cấp hoặc gỡ quyền Quản trị.",
  });
});

test("roleAssignmentProblem (I-1 vòng 2, kiểm độc lập): chặn BỎ dòng cộng tay Toàn quyền đã có dù vai IT mặc định vẫn giữ nguyên quyền đó", () => {
  const problem = roleAssignmentProblem({
    actorIsSuper: false,
    currentRoles: ["IT"],
    currentPermissions: ["ADMIN", "SUPER_ADMIN"],
    currentAdjustments: { adds: ["SUPER_ADMIN"], removes: [] },
    next: assignment(["IT"]),
  });
  assert.deepEqual(problem, { forbidden: true, message: "Chỉ người phụ trách hệ thống mới cấp hoặc gỡ quyền Quản trị." });
});

test("roleAssignmentProblem (I-1 vòng 2, kiểm độc lập): chặn BỎ dòng bớt tay Quản trị đã có dù Nhân viên kinh doanh mặc định vẫn chưa từng có quyền đó", () => {
  const problem = roleAssignmentProblem({
    actorIsSuper: false,
    currentRoles: ["SALES_STAFF"],
    currentPermissions: ["SALES"],
    currentAdjustments: { adds: [], removes: ["ADMIN"] },
    next: assignment(["SALES_STAFF"]),
  });
  assert.deepEqual(problem, { forbidden: true, message: "Chỉ người phụ trách hệ thống mới cấp hoặc gỡ quyền Quản trị." });
});

test("ADR-0072 điều 1: Giám đốc cần việc kỹ thuật → Toàn quyền cộng tay Toàn quyền (có lý do) được; Quản trị cộng thì bị chặn", () => {
  const vao = (actorIsSuper: boolean) => ({
    actorIsSuper,
    currentRoles: ["DIRECTOR"] as RoleCode[],
    currentPermissions: ["ADMIN"] as PermissionCode[],
    currentAdjustments: { adds: [], removes: [] },
    next: assignment(["DIRECTOR"], { adds: ["SUPER_ADMIN"], reason: "Giám đốc kiêm phụ trách hệ thống" }),
  });
  assert.equal(roleAssignmentProblem(vao(true)), null);
  assert.deepEqual(effectivePermissions(["DIRECTOR"], { adds: ["SUPER_ADMIN"], removes: [] }), { permissions: ["ADMIN", "SUPER_ADMIN"], dropped: [] });
  assert.deepEqual(roleAssignmentProblem(vao(false)), { forbidden: true, message: "Chỉ người phụ trách hệ thống mới cấp hoặc gỡ quyền Quản trị." });
  // Cộng Kế toán (ADR-0072 điều 1, câu hỏi 1): quyền thường — không thuộc nhóm chỉ Toàn quyền cấp.
  assert.deepEqual(effectivePermissions(["DIRECTOR"], { adds: ["ACCOUNTING"], removes: [] }), { permissions: ["ACCOUNTING", "ADMIN"], dropped: [] });
});

// ADR-0048 B2.2 (LC-1b, Q4 = (a)): MỘT hàm thuần cho mọi đường ghi quyền — tài khoản giữ DRIVER_PARTNER không giữ quyền nào khác.
test("taiKhoanLaiProblem (LC-1b): DRIVER_PARTNER đứng một mình; kèm bất kỳ quyền nào khác → 400", () => {
  assert.equal(taiKhoanLaiProblem(["DRIVER_PARTNER"]), null);
  for (const lai of [["DRIVER_PARTNER", "PARTNER"], ["DRIVER_PARTNER", "SALES"], ["DRIVER", "DRIVER_PARTNER"]] as const) {
    assert.deepEqual(taiKhoanLaiProblem(lai), { forbidden: false, message: "Tài khoản Tài xế đối tác không giữ thêm quyền nào khác." }, lai.join("+"));
  }
  assert.equal(taiKhoanLaiProblem(["PARTNER"]), null);
  assert.equal(taiKhoanLaiProblem(["SALES", "ADMIN"]), null);
  assert.equal(taiKhoanLaiProblem([]), null, "không quyền nào — việc của lời kiểm 'còn ít nhất một quyền'");
});

// ADR-0083 điều 1b: đường ghi quyền KHÔNG qua vai (PUT /api/staff/:id/permissions, POST /api/staff không vai) — tập quyền không vừa có quyền bên ngoài
// (isExternalPermission: Đối tác, Tài xế đối tác) vừa có quyền nội bộ. LC-1b (taiKhoanLaiProblem) giữ nguyên, đứng trước.
test("laiNoiBoBenNgoaiProblem (ADR-0083 1b): quyền bên ngoài + quyền nội bộ → 400 câu dễ hiểu; thuần một phía → null", () => {
  const CAU = { forbidden: false, message: "Một tài khoản không giữ cùng lúc quyền nội bộ và quyền bên ngoài (Đối tác, Tài xế đối tác) — chọn một phía." };
  for (const lai of [["PARTNER", "SALES"], ["SALES", "PARTNER"], ["FIELD", "PARTNER"], ["ADMIN", "PARTNER"], ["DRIVER", "DRIVER_PARTNER"], ["HR", "PARTNER"], ["INTERN", "PARTNER", "SALES"]] as PermissionCode[][]) {
    assert.deepEqual(laiNoiBoBenNgoaiProblem(lai), CAU, lai.join("+"));
  }
  for (const ok of [["PARTNER"], ["DRIVER_PARTNER"], ["PARTNER", "DRIVER_PARTNER"], ["SALES"], ["SALES", "ADMIN", "SUPER_ADMIN"], []] as PermissionCode[][]) {
    assert.equal(laiNoiBoBenNgoaiProblem(ok), null, ok.join("+") || "rỗng");
  }
  // Mọi quyền nội bộ (mọi mã KHÔNG thuộc EXTERNAL_PERMISSIONS) đi cùng PARTNER đều bị chặn — không danh sách chép tay.
  for (const p of PERMISSION_CODES.filter((c) => !(EXTERNAL_PERMISSIONS as readonly PermissionCode[]).includes(c))) {
    assert.ok(laiNoiBoBenNgoaiProblem(["PARTNER", p]), `PARTNER+${p}`);
  }
});

// ADR-0185 Đ2 mục 1, 4: đường ghi quyền KHÔNG qua vai trò (POST /api/staff không `roles`, PUT /api/staff/:id/permissions) không cấp quyền bên ngoài —
// tài khoản Đối tác, Tài xế đối tác tạo bằng cách chọn vai trò. Gọi SAU taiKhoanLaiProblem và laiNoiBoBenNgoaiProblem (K7: tài khoản lai giữ câu cũ).
test("quyenNgoaiDuongCuProblem (ADR-0185 Đ2): có quyền bên ngoài → 400 câu chỉ đường chọn vai trò; chỉ quyền nội bộ hoặc rỗng → null", () => {
  assert.equal(CAU_DUONG_CU_QUYEN_NGOAI, "Tài khoản Đối tác hoặc Tài xế đối tác phải tạo bằng cách chọn vai trò.");
  for (const ngoai of [["PARTNER"], ["DRIVER_PARTNER"], ["PARTNER", "DRIVER_PARTNER"]] as PermissionCode[][]) {
    assert.deepEqual(quyenNgoaiDuongCuProblem(ngoai), { forbidden: false, message: CAU_DUONG_CU_QUYEN_NGOAI }, ngoai.join("+"));
  }
  for (const ok of [["SALES"], ["SALES", "ADMIN"], ["SUPER_ADMIN"], []] as PermissionCode[][]) assert.equal(quyenNgoaiDuongCuProblem(ok), null, ok.join("+") || "rỗng");
  // Mọi mã quyền bên ngoài (EXTERNAL_PERMISSIONS) đều bị từ chối, mọi mã nội bộ đều qua — không danh sách chép tay.
  for (const c of PERMISSION_CODES) assert.equal(quyenNgoaiDuongCuProblem([c]) !== null, (EXTERNAL_PERMISSIONS as readonly PermissionCode[]).includes(c), c);
});

// ADR-0048 B2.2 — MỘT hàm thuần cho máy chủ (roleAssignmentProblem) và giao diện (web/role-picker.ts khoá chéo ô vai, Task B1).
test("vaiTaiXeDoiTacXungDot: 'Tài xế đối tác' cùng một vai bên ngoài khác → true; đứng một mình, hay chỉ vai bên ngoài khác → false", () => {
  assert.equal(vaiTaiXeDoiTacXungDot(["DRIVER_EXTERNAL"]), false);
  assert.equal(vaiTaiXeDoiTacXungDot(["TAXI_DRIVER", "COLLABORATOR"]), false, "hai vai bên ngoài sinh PARTNER không xung đột nhau");
  for (const r of ["TRAVEL_AGENCY", "GUIDE_FREELANCE", "HOTEL_RECEPTION", "TAXI_DRIVER", "COLLABORATOR"] as const) {
    assert.equal(vaiTaiXeDoiTacXungDot([r, "DRIVER_EXTERNAL"]), true, r);
  }
  assert.equal(vaiTaiXeDoiTacXungDot(["SALES_STAFF", "DRIVER_EXTERNAL"]), false, "vai nội bộ + bên ngoài là việc của LC-3 (MIXED), không phải hàm này");
  assert.equal(vaiTaiXeDoiTacXungDot([]), false);
});

test("roleAssignmentProblem (ADR-0048 B2.2): vai Tài xế đối tác không đi cùng vai bên ngoài khác; tài khoản lai qua cộng tay → 400 trước khi dựng câu", () => {
  const base = { actorIsSuper: false, currentRoles: [] as const, currentPermissions: [] as const, currentAdjustments: { adds: [], removes: [] } as const };
  const haiVai = roleAssignmentProblem({ ...base, next: assignment(["TAXI_DRIVER", "DRIVER_EXTERNAL"]) });
  assert.equal(haiVai?.forbidden, false);
  assert.equal(haiVai?.message, "Vai trò Tài xế đối tác không đi cùng vai trò bên ngoài khác — một người chọn một: đối tác đặt đơn hoặc tài xế đối tác.");
  const LAI = "Tài khoản Tài xế đối tác không giữ thêm quyền nào khác.";
  assert.deepEqual(roleAssignmentProblem({ ...base, next: assignment(["DRIVER_EXTERNAL"], { adds: ["PARTNER"], reason: "x" }) }), { forbidden: false, message: LAI });
  assert.deepEqual(roleAssignmentProblem({ ...base, next: assignment(["TAXI_DRIVER"], { adds: ["DRIVER_PARTNER"], reason: "x" }) }), { forbidden: false, message: LAI });
  assert.deepEqual(roleAssignmentProblem({ ...base, next: assignment(["SALES_STAFF"], { adds: ["DRIVER_PARTNER"], reason: "x" }) }), { forbidden: false, message: LAI });
  assert.equal(roleAssignmentProblem({ ...base, next: assignment(["DRIVER_EXTERNAL"]) }), null);
  assert.match(roleAssignmentProblem({ ...base, next: assignment(["COLLABORATOR"], { adds: ["SALES"], reason: "x" }) })!.message, /quyền bên ngoài/);
  // Nội bộ bớt HẾT quyền nội bộ rồi cộng tay DRIVER_PARTNER: đứng một mình nên LC-1b cho qua (kế hoạch mục 14.2 điểm 3 — ADR không cấm; không thêm luật).
  assert.equal(roleAssignmentProblem({ ...base, next: assignment(["SALES_STAFF"], { adds: ["DRIVER_PARTNER"], removes: ["SALES"], reason: "x" }) }), null);
});

test("nhãn lời thường", () => {
  assert.equal(rolesLabel(["SALES_STAFF", "ACCOUNTANT"]), "Nhân viên kinh doanh, Kế toán");
  assert.equal(rolesLabel([]), "chưa gán vai trò");
  assert.equal(permissionsLabel(["SUPER_ADMIN", "INTERN"]), "Quản trị hệ thống, Thực tập");
  assert.equal(permissionsLabel([]), "không có quyền");
});

test("rolesLabelTheo: có tên từ CSDL thì dùng, không có thì tên gốc ROLES (Task 3b)", () => {
  assert.equal(rolesLabelTheo(["TRAVEL_AGENCY"], {}), "Công ty lữ hành");
  assert.equal(rolesLabelTheo(["TRAVEL_AGENCY"]), "Công ty lữ hành");
  assert.equal(rolesLabelTheo(["TRAVEL_AGENCY", "COLLABORATOR"], { TRAVEL_AGENCY: "Đại lý lữ hành" }), "Đại lý lữ hành, Cộng tác viên");
  assert.equal(rolesLabelTheo([], { TRAVEL_AGENCY: "Đại lý lữ hành" }), "chưa gán vai trò");
});

test("canManageAccount (ADR-0014 điều 8 + ADR-0071 điều 1c): Quản trị và HCNS quản được cấp dưới — KHÔNG ai giữ Quản trị / Toàn quyền / Nhân sự; Toàn quyền quản được mọi tài khoản", () => {
  for (const actor of [["ADMIN"], ["HR"], ["ADMIN", "HR"]] as const) {
    for (const target of [["SALES"], ["PARTNER"], ["DRIVER_PARTNER"], ["FIELD", "SALES"], []] as const) assert.equal(canManageAccount(actor, target), true, `${actor} → ${target}`);
    for (const target of [["ADMIN"], ["SUPER_ADMIN"], ["HR"], ["SALES", "HR"], ["ADMIN", "SUPER_ADMIN"]] as const) assert.equal(canManageAccount(actor, target), false, `${actor} → ${target}`);
  }
  assert.equal(canManageAccount(["SUPER_ADMIN"], ["HR"]), true);
  assert.equal(canManageAccount(["SUPER_ADMIN"], ["ADMIN", "SUPER_ADMIN"]), true);
  for (const p of PERMISSION_CODES.filter((x) => !["ADMIN", "HR", "SUPER_ADMIN"].includes(x))) assert.equal(canManageAccount([p], ["SALES"]), false, `${p} không quản ai`);
});

test("tuDoiQuyenCuaMinh (chủ dự án 2026-10-01): tự gán vai làm đổi quyền của chính mình → true (màn hình báo trước, không lưu gì); đổi vai mà quyền giữ nguyên → false", () => {
  // Toàn quyền (vai IT: ADMIN + SUPER_ADMIN) tự thêm vai Hành chính nhân sự → thêm HR → đổi quyền.
  assert.equal(tuDoiQuyenCuaMinh(["ADMIN", "SUPER_ADMIN"], assignment(["IT", "HR_STAFF"])), true);
  // Đổi từ Giám đốc + cộng tay Toàn quyền sang IT (cùng ADMIN + SUPER_ADMIN) → quyền không đổi (ADR-0044) → được.
  assert.equal(tuDoiQuyenCuaMinh(["ADMIN", "SUPER_ADMIN"], assignment(["IT"])), false);
  // Thứ tự không quan trọng.
  assert.equal(tuDoiQuyenCuaMinh(["SUPER_ADMIN", "ADMIN"], assignment(["IT"])), false);
  // Cộng/bớt tay cũng tính.
  assert.equal(tuDoiQuyenCuaMinh(["ADMIN", "SUPER_ADMIN"], assignment(["IT"], { removes: ["ADMIN"], reason: "thử" })), true);
});

test("ADR-0083 điều 1e (chủ dự án 2026-10-01 \"chặn luôn\"): gán VAI nội bộ + cộng tay quyền bên ngoài (Đối tác) → 400 tài khoản lai; vai nội bộ thuần vẫn được", () => {
  const base = { actorIsSuper: true, currentRoles: [] as RoleCode[], currentPermissions: [] as PermissionCode[], currentAdjustments: { adds: [], removes: [] } };
  const lai = roleAssignmentProblem({ ...base, next: assignment(["SALES_STAFF"], { adds: ["PARTNER"], reason: "thử" }) });
  assert.equal(lai?.forbidden, false);
  assert.match(lai?.message ?? "", /quyền nội bộ và quyền bên ngoài/);
  assert.equal(roleAssignmentProblem({ ...base, next: assignment(["IT"], { adds: ["DRIVER_PARTNER"], reason: "thử" }) }) !== null, true);
  assert.equal(roleAssignmentProblem({ ...base, next: assignment(["SALES_STAFF"], { adds: ["ACCOUNTING"], reason: "thử" }) }), null);
});

// ADR-0090 đ1(ii), (iii) + bảng "Thay câu nào" dòng LC-4 ("cấp hoặc gỡ"): chỉ Toàn quyền gán/gỡ vai Kế toán, cộng/bớt tay quyền tiền (kể cả chỉnh tay "ngủ").
// Câu báo đ1 đứng TRƯỚC luật vai VAI_QUAN_LY; gán vai IT / Giám đốc vẫn nhận câu cũ (ruling R-Q1 ở sổ thi công).
test("ADR-0090 đ1(ii): gán/gỡ vai Kế toán, cộng/bớt tay quyền tiền — chỉ Toàn quyền; câu đ1; Quản trị vẫn sửa vai khác của tài khoản Kế toán", () => {
  const cam = { forbidden: true, message: TIEN };
  const tu = (o: Partial<Parameters<typeof roleAssignmentProblem>[0]> & { next: RoleAssignment }) =>
    roleAssignmentProblem({ actorIsSuper: false, currentRoles: [], currentPermissions: [], currentAdjustments: { adds: [], removes: [] }, ...o });
  assert.deepEqual(tu({ next: assignment(["SALES_STAFF", "ACCOUNTANT"]) }), cam, "thêm vai Kế toán cho Bán hàng (QT04 biến thể)");
  assert.deepEqual(tu({ next: assignment(["SALES_STAFF"], { adds: ["ACCOUNTING"], reason: "x" }) }), cam, "cộng tay Kế toán");
  assert.deepEqual(tu({ currentRoles: ["ACCOUNTANT"], currentPermissions: ["ACCOUNTING"], next: assignment(["SALES_STAFF"]) }), cam, "gỡ vai Kế toán");
  assert.deepEqual(tu({ currentRoles: ["ACCOUNTANT"], currentPermissions: ["ACCOUNTING"], next: assignment(["ACCOUNTANT"], { removes: ["ACCOUNTING"], adds: ["SALES"], reason: "x" }) }), cam, "bớt tay Kế toán");
  // Chỉnh tay "ngủ": vai Kế toán đã có sẵn ACCOUNTING, cộng tay thêm ACCOUNTING không đổi quyền hôm nay nhưng phát tác khi vai đổi sau này.
  assert.deepEqual(tu({ currentRoles: ["ACCOUNTANT"], currentPermissions: ["ACCOUNTING"], next: assignment(["ACCOUNTANT"], { adds: ["ACCOUNTING"], reason: "x" }) }), cam, "cộng tay ngủ");
  // Giữ NGUYÊN chỉnh tay Kế toán đã có (Toàn quyền đặt) — Quản trị sửa phần khác vẫn được.
  assert.equal(tu({ currentRoles: ["SALES_STAFF"], currentPermissions: ["SALES", "ACCOUNTING"], currentAdjustments: { adds: ["ACCOUNTING"], removes: [] },
    next: assignment(["SALES_STAFF", "GUIDE_INTERNAL"], { adds: ["ACCOUNTING"], reason: "x" }) }), null, "giữ nguyên chỉnh tay đã có");
  assert.equal(tu({ currentRoles: ["ACCOUNTANT"], currentPermissions: ["ACCOUNTING"], next: assignment(["ACCOUNTANT", "SALES_STAFF"]) }), null, "thêm vai thường cho Kế toán: không đụng quyền tiền");
  // Vai IT / Giám đốc (mang SUPER_ADMIN / ADMIN) giữ câu cũ.
  assert.deepEqual(tu({ next: assignment(["IT"]) }), { forbidden: true, message: VAI_QUAN_LY });
  // Toàn quyền làm được hết.
  assert.equal(tu({ actorIsSuper: true, next: assignment(["SALES_STAFF", "ACCOUNTANT"]) }), null);
  assert.equal(tu({ actorIsSuper: true, currentRoles: ["ACCOUNTANT"], currentPermissions: ["ACCOUNTING"], next: assignment(["SALES_STAFF"]) }), null);
  // Đường quyền cũ / tạo tài khoản đường cũ: highPermissionProblem.
  assert.deepEqual(highPermissionProblem(false, [], ["ACCOUNTING"]), cam, "tạo tài khoản mang quyền tiền (đ1iii)");
  assert.deepEqual(highPermissionProblem(false, ["SALES", "ACCOUNTING"], ["SALES"]), cam, "gỡ quyền tiền");
  assert.deepEqual(highPermissionProblem(false, ["SALES"], ["SALES", "SUPER_ADMIN"]), { forbidden: true, message: "Chỉ người phụ trách hệ thống mới cấp hoặc gỡ quyền Quản trị." }, "SUPER_ADMIN giữ câu cũ");
  assert.equal(highPermissionProblem(false, ["SALES", "ACCOUNTING"], ["SALES", "ACCOUNTING"]), null, "không đổi quyền tiền");
  assert.equal(highPermissionProblem(true, [], ["ACCOUNTING"]), null);
});

// ADR-0090 đ1(i), đ2: MỘT hàm cho cổng route POST /api/staff/:id/reset-pin VÀ cờ theo dòng (GET /api/staff, GET /api/sessions) — không hai luật.
test("ADR-0090 đ1(i): datLaiPinDuoc — Quản trị không đặt lại PIN tài khoản có quyền tiền; Toàn quyền được; vẫn giữ luật cũ (cấp dưới, không tự đặt, Nhân sự không)", () => {
  const ai = (id: string, permissions: PermissionCode[]) => ({ id, permissions });
  const QT = ai("qt", ["ADMIN"]), TQ = ai("tq", ["SUPER_ADMIN"]), NS = ai("ns", ["HR"]);
  const KT = ai("kt", ["ACCOUNTING"]), BH = ai("bh", ["SALES"]), BHKT = ai("bhkt", ["SALES", "ACCOUNTING"]), QT2 = ai("qt2", ["ADMIN"]);
  assert.equal(datLaiPinDuoc(QT, KT), false, "QT04");
  assert.equal(datLaiPinDuoc(QT, BHKT), false, "Bán hàng kiêm Kế toán");
  assert.equal(datLaiPinDuoc(QT, BH), true, "cấp dưới thường: vẫn được (ADR-0042)");
  assert.equal(datLaiPinDuoc(QT, QT2), false, "Quản trị khác: không phải cấp dưới");
  assert.equal(datLaiPinDuoc(QT, QT), false, "tự đặt lại (DK-T3-02)");
  assert.equal(datLaiPinDuoc(NS, BH), false, "Nhân sự không có ô đăng nhập (ADR-0071 1e)");
  assert.equal(datLaiPinDuoc(TQ, KT), true);
  assert.equal(datLaiPinDuoc(TQ, BHKT), true);
  assert.equal(datLaiPinDuoc(TQ, ai("tq2", ["SUPER_ADMIN"])), true, "Toàn quyền khác: như luật cũ");
  assert.equal(chamTaiKhoanTienDuoc(QT, KT), false);
  assert.equal(chamTaiKhoanTienDuoc(QT, BH), true);
  assert.equal(chamTaiKhoanTienDuoc(TQ, KT), true);
  assert.equal(TIEN_CHI_TOAN_QUYEN_MESSAGE, TIEN);
});

test("ADR-0074 đ5 (Task 6, vòng sửa 1 — M1b): chanTatHaiLop theo đúng thứ tự cổng; cổng 'Quản trị/Toàn quyền chỉ Toàn quyền' đứng được MỘT MÌNH khi luật cấp dưới bị nới", () => {
  const QT = { id: "qt", permissions: ["ADMIN"] as PermissionCode[] };
  const QT2 = { id: "qt2", permissions: ["ADMIN"] as PermissionCode[] };
  const TQ = { id: "tq", permissions: ["SUPER_ADMIN"] as PermissionCode[] };
  const TQ2 = { id: "tq2", permissions: ["SUPER_ADMIN"] as PermissionCode[] };
  const NS = { id: "ns", permissions: ["HR"] as PermissionCode[] };
  const BH = { id: "bh", permissions: ["SALES"] as PermissionCode[] };
  const KT = { id: "kt", permissions: ["ACCOUNTING"] as PermissionCode[] };
  assert.equal(chanTatHaiLop(BH, QT), "khong_quan_tri");
  assert.equal(chanTatHaiLop(NS, BH), "khong_quan_tri", "Nhân sự không làm hỗ trợ đăng nhập (ADR-0071 đ1e) — không giữ cả hai ô");
  assert.equal(chanTatHaiLop(QT, QT), "chinh_minh");
  assert.equal(chanTatHaiLop(QT, QT2), "khong_cap_duoi");
  assert.equal(chanTatHaiLop(QT, KT), "quyen_tien");
  assert.equal(chanTatHaiLop(QT, BH), null);
  assert.equal(chanTatHaiLop(TQ, QT2), null);
  assert.equal(chanTatHaiLop(TQ, TQ2), null);
  // Luật cấp dưới giả (nới hết) — cổng ADR-0074 đ5 vẫn phải tự chặn Quản trị tắt của Quản trị / Toàn quyền.
  const noiHet = () => true;
  assert.equal(chanTatHaiLop(QT, QT2, noiHet), "chi_toan_quyen");
  assert.equal(chanTatHaiLop(QT, TQ, noiHet), "chi_toan_quyen");
  assert.equal(chanTatHaiLop(TQ, QT2, noiHet), null);
  assert.equal(tatHaiLopDuoc(QT, BH), true);
  assert.equal(tatHaiLopDuoc(QT, QT2), false);
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0238 Đ2, tiêu chí 2, 3: mã quyền «Quyền xoá» (DATA_TRASH) — chỉ Toàn quyền cấp hoặc gỡ, ở mọi đường đổi quyền; luật kéo theo: người giữ mã phải giữ ít nhất một
// trong Quản trị, Kế toán, Quản lý bán hàng. Câu nguyên văn ADR-0238 (chữ «Toàn quyền» chờ chủ — C4).
// ---------------------------------------------------------------------------------------------------------------------
const XOA_CHI_TQ = { forbidden: true, message: CAU_QUYEN_XOA_CHI_TOAN_QUYEN };
const XOA_THIEU_GOC = { forbidden: false, message: CAU_QUYEN_XOA_THIEU_GOC };

test("ADR-0238 Đ2: hai câu nguyên văn; danh sách chỉ-Toàn-quyền-cấp là danh sách RIÊNG (không vào SUPER_ADMIN_GRANTED, không vào QUAN_TRI_GRANTED); gốc của luật kéo theo", () => {
  assert.equal(CAU_QUYEN_XOA_CHI_TOAN_QUYEN, "Chỉ Quản trị hệ thống mới cấp hoặc gỡ Quyền xoá.");
  // ADR-0264 Đ3 (đảo có chủ ý ADR-0238 Đ3 «Nhân sự không nhận được mã xoá»): Nhân sự thành quyền gốc thứ tư.
  assert.equal(CAU_QUYEN_XOA_THIEU_GOC, "Quyền xoá chỉ cấp cho người có quyền Quản trị, Kế toán, Quản lý bán hàng hoặc Nhân sự. Nhờ Quản trị hệ thống gỡ Quyền xoá trước khi bỏ các quyền đó.");
  assert.deepEqual([...TOAN_QUYEN_GRANTED], ["DATA_TRASH"]);
  assert.deepEqual([...GOC_CUA_QUYEN_XOA], ["ADMIN", "ACCOUNTING", "SALES_MANAGER", "HR"]);
  assert.equal(SUPER_ADMIN_GRANTED.includes("DATA_TRASH"), false, "canManageAccount đọc SUPER_ADMIN_GRANTED: Quản trị sẽ mất quyền quản lý người giữ mã");
  assert.equal(QUAN_TRI_GRANTED.includes("DATA_TRASH"), false);
});

test("ADR-0238 Đ2 (luật kéo theo): quyenXoaThieuGocProblem — giữ mã mà thiếu cả bốn gốc → 400; có một gốc hoặc không giữ mã → null (ADR-0264 Đ3: Nhân sự là gốc)", () => {
  assert.equal(quyenXoaThieuGocProblem([]), null);
  assert.equal(quyenXoaThieuGocProblem(["SALES"]), null);
  for (const thieu of [["DATA_TRASH"], ["SALES", "DATA_TRASH"], ["FIELD", "INTERN", "DATA_TRASH"], ["SUPER_ADMIN", "DATA_TRASH"]] as PermissionCode[][]) {
    assert.deepEqual(quyenXoaThieuGocProblem(thieu), XOA_THIEU_GOC, thieu.join("+"));
  }
  for (const goc of ["ADMIN", "ACCOUNTING", "SALES_MANAGER", "HR"] as PermissionCode[]) assert.equal(quyenXoaThieuGocProblem(["SALES", goc, "DATA_TRASH"]), null, goc);
  assert.equal(quyenXoaThieuGocProblem(["HR", "DATA_TRASH"]), null, "ADR-0264 Đ3: Nhân sự một mình giữ được Quyền xoá");
});

test("ADR-0238 Đ2 (nhánh Quản trị của roleAssignmentProblem): cộng tay Quyền xoá → 403; dòng «ngủ» (quyền hiệu lực không đổi, vai sinh Quản trị) vẫn 403; gỡ (bỏ dòng cộng hoặc thêm dòng bớt) → 403", () => {
  const qt = { actorIsSuper: false, actorLaQuanTri: true };
  const them = roleAssignmentProblem({
    ...qt, currentRoles: ["SALES_MANAGER"], currentPermissions: ["SALES", "SALES_MANAGER"], currentAdjustments: { adds: [], removes: [] },
    next: assignment(["SALES_MANAGER"], { adds: ["DATA_TRASH"], reason: "cấp quyền xoá" }),
  });
  assert.deepEqual(them, XOA_CHI_TQ);
  // «Ngủ»: tài khoản đã giữ DATA_TRASH (dòng quyền mở từ trước), vai Điều hành chung sinh Quản trị ⇒ quyền hiệu lực trước = sau (highPermissionProblem không bắt), luật kéo theo
  // cho qua (có ADMIN) — chỉ phép so dòng chỉnh tay mới bắt.
  const ngu = roleAssignmentProblem({
    ...qt, currentRoles: ["OPERATIONS_MANAGER"], currentPermissions: ["ADMIN", "DATA_TRASH"], currentAdjustments: { adds: [], removes: [] },
    next: assignment(["OPERATIONS_MANAGER"], { adds: ["DATA_TRASH"], reason: "ngủ" }),
  });
  assert.deepEqual(effectivePermissions(["OPERATIONS_MANAGER"], { adds: ["DATA_TRASH"], removes: [] }).permissions, ["ADMIN", "DATA_TRASH"], "chống bài rỗng: quyền hiệu lực không đổi");
  assert.deepEqual(ngu, XOA_CHI_TQ);
  const dangGiu = { currentRoles: ["SALES_MANAGER"] as RoleCode[], currentPermissions: ["SALES", "SALES_MANAGER", "DATA_TRASH"] as PermissionCode[], currentAdjustments: { adds: ["DATA_TRASH"] as PermissionCode[], removes: [] } };
  assert.deepEqual(roleAssignmentProblem({ ...qt, ...dangGiu, next: assignment(["SALES_MANAGER"]) }), XOA_CHI_TQ, "bỏ dòng cộng tay");
  assert.deepEqual(roleAssignmentProblem({ ...qt, ...dangGiu, next: assignment(["SALES_MANAGER"], { removes: ["DATA_TRASH"], reason: "gỡ" }) }), XOA_CHI_TQ, "dòng bớt tay");
  // Giữ NGUYÊN dòng đã có (giao diện tự điền lại) vẫn được: Quản trị đổi tên, đổi vai khác mà không chạm mã.
  assert.equal(roleAssignmentProblem({ ...qt, ...dangGiu, next: assignment(["SALES_MANAGER"], { adds: ["DATA_TRASH"], reason: "giữ" }) }), null);
});

test("ADR-0238 Đ2 (nhánh còn lại — Nhân sự): cộng hoặc bớt tay Quyền xoá → 403 cùng câu", () => {
  const ns = { actorIsSuper: false, actorLaQuanTri: false };
  assert.deepEqual(roleAssignmentProblem({
    ...ns, currentRoles: ["SALES_STAFF"], currentPermissions: ["SALES"], currentAdjustments: { adds: [], removes: [] },
    next: assignment(["SALES_STAFF"], { adds: ["DATA_TRASH"], reason: "cấp" }),
  }), XOA_CHI_TQ);
  assert.deepEqual(roleAssignmentProblem({
    ...ns, currentRoles: ["SALES_MANAGER"], currentPermissions: ["SALES", "SALES_MANAGER", "DATA_TRASH"], currentAdjustments: { adds: ["DATA_TRASH"], removes: [] },
    next: assignment(["SALES_MANAGER"]),
  }), XOA_CHI_TQ);
  assert.deepEqual(roleAssignmentProblem({
    ...ns, currentRoles: [], currentPermissions: [], currentAdjustments: { adds: [], removes: [] },
    next: assignment(["SALES_STAFF"], { adds: ["DATA_TRASH"], reason: "tạo mới" }),
  }), XOA_CHI_TQ, "tạo tài khoản mang mã (POST /api/staff đường vai)");
  // 403 (thẩm quyền) đứng TRƯỚC 400 (đầu vào): tài khoản bên ngoài mà Quản trị / Nhân sự cộng tay Quyền xoá vẫn nhận câu «chỉ Toàn quyền», không phải câu LC-1.
  for (const actorLaQuanTri of [true, false]) {
    assert.deepEqual(roleAssignmentProblem({
      actorIsSuper: false, actorLaQuanTri, currentRoles: ["TRAVEL_AGENCY"], currentPermissions: ["PARTNER"], currentAdjustments: { adds: [], removes: [] },
      next: assignment(["TRAVEL_AGENCY"], { adds: ["DATA_TRASH"], reason: "thử" }),
    }), XOA_CHI_TQ, `bên ngoài, Quản trị = ${actorLaQuanTri}`);
  }
});

test("ADR-0238 Đ2 (highPermissionProblem — mọi đường đổi quyền): Quản trị và Nhân sự cấp hoặc gỡ Quyền xoá → 403; Toàn quyền → null", () => {
  assert.deepEqual(highPermissionProblem(false, ["SALES"], ["SALES", "DATA_TRASH"], true), XOA_CHI_TQ);
  assert.deepEqual(highPermissionProblem(false, ["SALES", "SALES_MANAGER", "DATA_TRASH"], ["SALES", "SALES_MANAGER"], true), XOA_CHI_TQ, "Quản trị gỡ");
  assert.deepEqual(highPermissionProblem(false, ["SALES"], ["SALES", "DATA_TRASH"]), XOA_CHI_TQ, "Nhân sự cấp");
  assert.deepEqual(highPermissionProblem(false, [], ["SALES", "DATA_TRASH"]), XOA_CHI_TQ, "tạo tài khoản mang mã (đường cũ)");
  assert.equal(highPermissionProblem(true, ["SALES"], ["SALES", "DATA_TRASH"]), null);
  assert.equal(highPermissionProblem(false, ["SALES", "DATA_TRASH"], ["SALES", "SALES_MANAGER", "DATA_TRASH"], true), null, "không chạm mã thì luật cũ");
});

test("ADR-0238 Đ2, tiêu chí 2–3: Toàn quyền cấp cho tài khoản thiếu gốc → 400; có gốc → được; đổi vai làm mất gốc khi còn mã → 400 (từ chối, KHÔNG gỡ ngầm)", () => {
  const tq = { actorIsSuper: true };
  const capCho = (roles: RoleCode[], perms: PermissionCode[]) => roleAssignmentProblem({
    ...tq, currentRoles: roles, currentPermissions: perms, currentAdjustments: { adds: [], removes: [] }, next: assignment(roles, { adds: ["DATA_TRASH"], reason: "cấp" }),
  });
  assert.deepEqual(capCho(["SALES_STAFF"], ["SALES"]), XOA_THIEU_GOC);
  // ADR-0264 Đ3 đảo CÓ CHỦ Ý ADR-0238 Đ3 «Nhân sự giữ account.edit nhưng không nhận được mã xoá»: Nhân sự là gốc thứ tư (chủ duyệt 10/12).
  assert.equal(capCho(["HR_STAFF"], ["HR"]), null);
  assert.equal(capCho(["ACCOUNTANT"], ["ACCOUNTING"]), null);
  assert.equal(capCho(["SALES_MANAGER"], ["SALES", "SALES_MANAGER"]), null);
  assert.equal(capCho(["DIRECTOR"], ["ADMIN"]), null);
  // Đối tác: luật nhóm bên ngoài (LC-1, cộng tay quyền nội bộ) chặn trước — vẫn 400, không gán được.
  assert.equal(capCho(["TRAVEL_AGENCY"], ["PARTNER"])?.forbidden, false);
  const matGoc = { currentRoles: ["SALES_MANAGER"] as RoleCode[], currentPermissions: ["SALES", "SALES_MANAGER", "DATA_TRASH"] as PermissionCode[], currentAdjustments: { adds: ["DATA_TRASH"] as PermissionCode[], removes: [] } };
  const haVai = assignment(["SALES_STAFF"], { adds: ["DATA_TRASH"], reason: "giữ dòng cũ" });
  assert.deepEqual(roleAssignmentProblem({ actorIsSuper: false, actorLaQuanTri: true, ...matGoc, next: haVai }), XOA_THIEU_GOC, "Quản trị hạ vai");
  assert.deepEqual(roleAssignmentProblem({ actorIsSuper: true, ...matGoc, next: haVai }), XOA_THIEU_GOC, "Toàn quyền cũng phải gỡ mã trước");
  assert.equal(roleAssignmentProblem({ actorIsSuper: true, ...matGoc, next: assignment(["SALES_STAFF"]) }), null, "Toàn quyền hạ vai và gỡ mã cùng lần: được");
});

test("ADR-0238 Đ2 (bài canh): Quản trị vẫn quản lý được tài khoản giữ Quyền xoá (canManageAccount đọc SUPER_ADMIN_GRANTED, mã không ở đó)", () => {
  assert.equal(canManageAccount(["ADMIN"], ["SALES", "SALES_MANAGER", "DATA_TRASH"]), true);
  assert.equal(canManageAccount(["HR"], ["SALES", "SALES_MANAGER", "DATA_TRASH"]), true);
});

// ===== ADR-0240 L1, L4: «Quyền xoá» theo vai trò ====================================================================================================================================
const BAT = (...g: Array<"ADMIN" | "ACCOUNTING" | "SALES_MANAGER" | "HR">): ChinhSachQuyenXoa => ({ ...CHINH_SACH_QUYEN_XOA_TAT, ...Object.fromEntries(g.map((x) => [x, true])) });
const coXoa = (roles: RoleCode[], cs: ChinhSachQuyenXoa, adj: { adds?: PermissionCode[]; removes?: PermissionCode[] } = {}) =>
  effectivePermissions(roles, { adds: adj.adds ?? [], removes: adj.removes ?? [] }, cs).permissions.includes("DATA_TRASH");

test("L1: công tắc bật + giữ quyền gốc của công tắc ⇒ có «Quyền xoá»; công tắc tắt ⇒ không; Giám đốc, Điều hành chung theo công tắc Quản trị", () => {
  assert.equal(coXoa(["SALES_MANAGER"], BAT("SALES_MANAGER")), true);
  assert.equal(coXoa(["SALES_MANAGER"], BAT("ADMIN", "ACCOUNTING")), false, "công tắc của vai khác không áp");
  assert.equal(coXoa(["SALES_MANAGER"], CHINH_SACH_QUYEN_XOA_TAT), false, "bản phát hành đầu: không ai đổi quyền");
  assert.equal(coXoa(["ACCOUNTANT"], BAT("ACCOUNTING")), true);
  for (const r of ["DIRECTOR", "OPERATIONS_MANAGER"] as RoleCode[]) assert.equal(coXoa([r], BAT("ADMIN")), true, r);
  assert.equal(coXoa(["SALES_STAFF"], BAT("ADMIN", "ACCOUNTING", "SALES_MANAGER", "HR")), false, "vai không mang quyền gốc");
});

test("ADR-0264 Đ3: Nhân sự (vai Hành chính nhân sự) có «Quyền xoá» khi công tắc của Nhân sự bật; tắt ⇒ không; công tắc vai khác không áp", () => {
  assert.equal(coXoa(["HR_STAFF"], CHINH_SACH_QUYEN_XOA_TAT), false, "công tắc gieo tắt");
  assert.equal(coXoa(["HR_STAFF"], BAT("HR")), true);
  assert.equal(coXoa(["HR_STAFF"], BAT("ADMIN", "ACCOUNTING", "SALES_MANAGER")), false);
  assert.deepEqual(Object.keys(CHINH_SACH_QUYEN_XOA_TAT).sort(), ["ACCOUNTING", "ADMIN", "HR", "SALES_MANAGER"]);
});

test("L1: nhiều vai cộng gộp; «Cộng thêm» quyền gốc cũng tính; «Cộng thêm» «Quyền xoá» giữ khi công tắc tắt", () => {
  assert.equal(coXoa(["SALES_STAFF", "SALES_MANAGER"], BAT("SALES_MANAGER")), true, "một bật một tắt: có");
  assert.equal(coXoa(["SALES_STAFF"], BAT("ACCOUNTING"), { adds: ["ACCOUNTING"] }), true, "cộng tay quyền gốc đang bật");
  assert.equal(coXoa(["SALES_MANAGER"], CHINH_SACH_QUYEN_XOA_TAT, { adds: ["DATA_TRASH"] }), true, "cấp riêng: tắt công tắc vẫn giữ");
});

test("L1: «Bớt đi» «Quyền xoá» luôn thắng công tắc; Toàn quyền và vai bên ngoài không nhận qua công tắc", () => {
  assert.equal(coXoa(["SALES_MANAGER"], BAT("SALES_MANAGER"), { removes: ["DATA_TRASH"] }), false);
  assert.equal(coXoa(["IT"], BAT("ADMIN")), false, "IT = Quản trị + Toàn quyền: Toàn quyền đã xoá được mọi loại");
  const ngoai = effectivePermissions(["TRAVEL_AGENCY"], { adds: [], removes: [] }, BAT("ADMIN", "ACCOUNTING", "SALES_MANAGER"));
  assert.deepEqual(ngoai, { permissions: ["PARTNER"], dropped: [] });
});

test("L1: dấu vân chính sách theo thứ tự cố định bốn quyền gốc (ADR-0264 Đ3: Nhân sự thêm ở CUỐI)", () => {
  assert.equal(dauVanChinhSach(CHINH_SACH_QUYEN_XOA_TAT), "0000");
  assert.equal(dauVanChinhSach(BAT("SALES_MANAGER")), "0010");
  assert.equal(dauVanChinhSach(BAT("ADMIN", "ACCOUNTING")), "1100");
  assert.equal(dauVanChinhSach(BAT("HR")), "0001");
});

test("L1: tuDoiQuyenCuaMinh tính cả công tắc — lưu không đổi gì khi quyền hiện có đã gồm «Quyền xoá» nhờ vai: không báo đổi", () => {
  const cs = BAT("SALES_MANAGER");
  const hien = effectivePermissions(["SALES_MANAGER"], { adds: [], removes: [] }, cs).permissions;
  assert.equal(tuDoiQuyenCuaMinhGoc(hien, { roles: ["SALES_MANAGER"], adds: [], removes: [] }, cs), false);
  assert.equal(tuDoiQuyenCuaMinhGoc(hien, { roles: ["SALES_MANAGER"], adds: [], removes: ["DATA_TRASH"] }, cs), true, "«Bớt đi» làm mất mã");
});

test("L4: Quản trị gán / gỡ vai đang bật ⇒ «Quyền xoá» tới / đi theo vai, không bị chặn; tạo tài khoản theo vai cũng vậy", () => {
  const cs = BAT("SALES_MANAGER");
  const sm = effectivePermissions(["SALES_MANAGER"], { adds: [], removes: [] }, cs).permissions;
  const goc = { actorIsSuper: false, actorLaQuanTri: true, chinhSach: cs } as const;
  assert.equal(roleAssignmentProblem({ ...goc, currentRoles: ["SALES_STAFF"], currentPermissions: ["SALES"], currentAdjustments: { adds: [], removes: [] }, next: assignment(["SALES_STAFF", "SALES_MANAGER"]) }), null, "gán");
  assert.equal(roleAssignmentProblem({ ...goc, currentRoles: ["SALES_STAFF", "SALES_MANAGER"], currentPermissions: sm, currentAdjustments: { adds: [], removes: [] }, next: assignment(["SALES_STAFF"]) }), null, "gỡ");
  assert.equal(roleAssignmentProblem({ ...goc, currentRoles: [], currentPermissions: [], currentAdjustments: { adds: [], removes: [] }, next: assignment(["SALES_MANAGER"]) }), null, "tạo mới");
});

test("L4: Quản trị vẫn không đổi được dòng cộng, bớt riêng «Quyền xoá»; Nhân sự không trao được qua vai (không gán được vai bật công tắc)", () => {
  const cs = BAT("SALES_MANAGER");
  const goc = { actorIsSuper: false, actorLaQuanTri: true, chinhSach: cs, currentRoles: ["SALES_MANAGER"] as RoleCode[], currentPermissions: ["SALES", "SALES_MANAGER", "DATA_TRASH"] as PermissionCode[], currentAdjustments: { adds: [], removes: [] } };
  assert.deepEqual(roleAssignmentProblem({ ...goc, next: assignment(["SALES_MANAGER"], { removes: ["DATA_TRASH"], reason: "x" }) }), { forbidden: true, message: CAU_QUYEN_XOA_CHI_TOAN_QUYEN }, "Bớt đi");
  assert.deepEqual(roleAssignmentProblem({ ...goc, next: assignment(["SALES_MANAGER"], { adds: ["DATA_TRASH"], reason: "x" }) }), { forbidden: true, message: CAU_QUYEN_XOA_CHI_TOAN_QUYEN }, "Cộng thêm");
  assert.equal(roleAssignmentProblem({ ...goc, actorLaQuanTri: false, next: assignment(["SALES_STAFF"]) })?.forbidden, true, "Nhân sự gỡ vai Quản lý bán hàng: bị chặn như hôm nay");
});

test("L4: mã «Quyền xoá» cấp tay kiểu cũ (không nằm ở vai + dòng cộng/bớt) vẫn chỉ Toàn quyền gỡ — Quản trị không lách bằng cách gán vai", () => {
  const cs = BAT("SALES_MANAGER");
  const goc = { actorIsSuper: false, actorLaQuanTri: true, chinhSach: cs } as const;
  // Tài khoản kiểu cũ có mã cấp tay (không vai, không dòng cộng): gán vai Nhân viên kinh doanh sẽ làm mất mã.
  const p = roleAssignmentProblem({ ...goc, currentRoles: [], currentPermissions: ["SALES", "SALES_MANAGER", "DATA_TRASH"], currentAdjustments: { adds: [], removes: [] }, next: assignment(["SALES_MANAGER"]) });
  assert.equal(p, null, "gán vai Quản lý bán hàng: mã vẫn còn nhờ vai ⇒ không chênh");
  const p2 = roleAssignmentProblem({ ...goc, currentRoles: [], currentPermissions: ["SALES", "SALES_MANAGER", "DATA_TRASH"], currentAdjustments: { adds: [], removes: [] }, next: assignment(["SALES_STAFF"]) });
  assert.ok(p2, "mất mã mà không do vai ⇒ chặn");
});
