// HÀNG RÀO 2 — "mỗi ĐƯỜNG GHI phải hỏi bảng quyền, không được chỉ dựa cổng thô" (kế hoạch docs/superpowers/plans/2026-09-24-hang-rao-quyen-va-va-lo-hong-ho-so.md);
// từ ADR-0019 điều 6 (2026-09-26) phủ thêm MỌI ROUTE — đọc lẫn ghi — sau cổng `office`, `orders`, `admin` (luật (1b) dưới đây).
//
// Bài học 24/9: 8 route ghi của Hồ sơ, 4 của danh mục, 2 của địa điểm không có lời kiểm quyền nào ngoài `access` của router; cổng "office"
// lại được suy từ ô `order.view` (`isOffice`), nên khi ADR-0017 mở xem đơn cho FIELD thì FIELD sửa được hồ sơ quản trị viên (thí nghiệm
// docs/evidence/2026-09-24-lo-hong-ho-so/). `src/route-access.test.ts` chụp MỨC truy cập nên không thấy: mức không đổi. ADR-0019 điều 2: cổng
// chỉ lọc thô — route ĐỌC sau cổng cũng trả tiền, liên hệ khách, hồ sơ, nhật ký…, nên cũng phải hỏi ô của MATRIX trong thân handler.
//
// Luật của bài kiểm này (phân tích tĩnh trên mã đã che chuỗi/chú thích — scripts/source-mask-lib.mjs):
//   (1) Mọi `route("POST|PUT|PATCH|DELETE", path, access, async (…) => {…})` trong src/modules/*/index.ts có access ≠ "public" phải có
//       trong THÂN handler một lời gọi kiểm quyền được công nhận (GUARDS) mà KẾT QUẢ ĐƯỢC DÙNG (`if (!can(…))`, `const v = can(…)`,
//       `… && can(…)`, `=> MATRIX[…]`…); một lời gọi đứng trơ thành câu lệnh riêng (`can(staff, "x");`) KHÔNG được tính (người kiểm độc lập
//       24/9 chứng minh lời gọi chết qua được bản đầu) — HOẶC có mục "cua_ghi" trong docs/quyen-hoan.json: loại "hoãn" (lý do, kế hoạch,
//       hạn ≥ hôm nay, người chịu trách nhiệm) hay "ngoại lệ" (lý do) — "ngoại lệ" CHỈ dành cho thao tác tự phục vụ trên chính tài khoản
//       đang đăng nhập (access "staff", đường dẫn /api/account/*); route khác phải là "hoãn" có hạn (người kiểm độc lập 24/9: "ngoại lệ"
//       bản đầu né được hạn vĩnh viễn).
//   (1b) ADR-0019 điều 6: mọi route — GET lẫn ghi — có access "office", "orders" hay "admin" phải có lời gọi kiểm quyền được dùng kết quả
//       như (1). Route ĐỌC sau ba cổng đó KHÔNG có mục hoãn nào (cua_ghi chỉ nhận đường ghi); đường ghi có mục hoãn còn hạn thì (1)/(2) xét.
//       `GUARDS` KHÔNG thêm tên cho luật này (thêm tên = nới hàng rào). Vì `mayManage` có trong GUARDS, route `/api/staff/:id*` chỉ có
//       `mayManage` vẫn được tính "đã kiểm" dù thiếu `can(…, "admin.manage")` — chỗ hở đó do luật (4) bắt.
//   (2) Mục cho route ĐÃ có kiểm → đỏ ("hoãn thừa"); mục cho route không còn tồn tại → đỏ.
//   (3) Số route bóc được phải bằng số lời gọi `route(` trong tệp: route viết khác khuôn làm bài kiểm đỏ, không im lặng bỏ qua.
//   (4) HÀNG RÀO CỔNG QUẢN TRỊ (ADR-0019 B-5b, siết; cùng bộ bóc route, cơ chế riêng — dòng riêng ở docs/SO-HANG-RAO.md): mọi route access
//       "admin" phải có trong thân handler NGUYÊN VĂN (che chú thích, GIỮ chuỗi để đọc tên ô) một câu `if (… !can(<biến>, "<ô>") …) return …`
//       ở CẤP THÂN handler, với ô viết thẳng thuộc ADMIN_OPS (`admin.manage`, `admin.manage.superadmin`, `feedback.triage`, `settings.ops`).
//       `mayManage`/`canManageAccount` (luật cấp bậc) KHÔNG thay được ô. Không có mục hoãn nào. GIỚI HẠN: canh QUÊN, không canh CỐ Ý —
//       không biết ô có đúng cho route đó không (ô nào trong bốn ô cũng qua), không biết <biến> có phải người gọi không, không canh "đứng trước
//       đọc thân/ghi", `if (!can(…) && false) return` vẫn qua, `if` lồng trong `if` không ngoặc nhọn (`if (a) if (!can(…)) return`) vẫn qua.
// GIỚI HẠN (ghi ở docs/SO-HANG-RAO.md): canh QUÊN, không canh CỐ Ý — chỉ phân biệt "lời gọi đứng trơ thành câu lệnh" với "lời gọi ở vị trí
// biểu thức"; KHÔNG biết kết quả có ảnh hưởng luồng điều khiển (return/throw) hay không, KHÔNG kiểm ô có đúng không. Mọi vị trí biểu thức
// đều được coi là "đã dùng": `void can(…)`, `const u = can(…)` không dùng, `if (can(…)) {}` rỗng, đối số của hàm khác, toán tử phẩy, ngoặc thừa
// (người kiểm độc lập 24/9 chứng minh 8 biến thể). Không đi vào hàm được gọi (hàm kiểm dùng chung phải có tên trong GUARDS; thêm tên = sửa
// hàng rào), chỉ đọc src/modules/*/index.ts (route khai ở tệp khác sẽ không được thấy — `grep -rn 'route("' src` để chắc). Kiểm "đúng ô" và
// "có từ chối thật" là việc của hàng rào 1 và của người kiểm ĐỌC MÃ; "npm test xanh" không phải bằng chứng một lỗ đã vá.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { maskSource } from "../scripts/source-mask-lib.mjs";
import { isISODate, vnToday } from "./shared/vn-date.ts";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { KHONG_CHAM_DON, MIEN_CONG_DON_DA_XOA, TRAN_MIEN } from "../tests/audit/thung-rac-route-ghi-ds.mjs";
// GUARDS, GUARD_CALL_RE, isGuardedBody, bộ gom route (collectRoutes, TEP_ROUTE_PHU), bộ bắt cổng (viTriCongDaDung, caTuKiemCong) và luật thứ tự cổng (loiThuTuCong — đợt sửa cuối Task 7b
// ADR-0238 Phần 2, mục 13) nằm ở tests/audit/gom-route.mjs — tách
// nguyên văn ngày 2026-12-04 (ruling 5 của sổ điều phối ADR-0238 Phần 2) để bài quét ghi của hồ sơ / tài khoản dùng chung mà không nạp lại tệp bài này. Thêm tên vào GUARDS
// hay tệp vào TEP_ROUTE_PHU ở đó = sửa hàng rào này (người rà phải thấy).
import { GUARDS, TEP_ROUTE_PHU, WRITE_METHODS, caTuKiemCong, collectRoutes, isGuardedBody, key, loiThuTuCong, viTriCongDaDung, type RouteInfo } from "../tests/audit/gom-route.mjs";

const SRC = fileURLToPath(new URL(".", import.meta.url));
const ROOT = join(SRC, "..");
const DEFERRALS_FILE = "docs/quyen-hoan.json";
/** "Ngoại lệ" (không hạn) chỉ cho thao tác tự phục vụ trên chính tài khoản đang đăng nhập. */
const SELF_SERVICE = { access: "staff", prefix: "/api/account/" };

// `RouteInfo` (route đã bóc: module, method, path, access, guarded, thân NGUYÊN VĂN) khai MỘT lần ở tests/audit/gom-route.mjs (typedef JSDoc) — soát Task 4 Bước 2, nhỏ 4.
interface RouteDeferral {
  method: string;
  path: string;
  loai: "hoãn" | "ngoại lệ";
  ly_do?: string;
  ke_hoach?: string;
  han?: string;
  nguoi_chiu_trach_nhiem?: string;
}

/** Luật (4): ô quản trị được công nhận ở route cổng "admin" (ADR-0019 điều 2). Thêm ô = sửa hàng rào (người rà phải thấy). */
// ADR-0075 điều 7: auth.session.viewAll / auth.session.revoke — ô CHỈ Toàn quyền (hẹp hơn admin.manage), cùng khuôn notice.send (ADR-0034).
// ADR-0085: auth.session.policy — chính sách đăng nhập, ô CHỈ Toàn quyền (cùng khuôn hai ô auth.session.* ở trên).
const ADMIN_OPS = ["admin.manage", "admin.manage.superadmin", "feedback.triage", "settings.ops", "notice.send", "auth.session.viewAll", "auth.session.revoke", "auth.session.policy"];
/** Luật (4b) — ADR-0071: ô Quản lý tài khoản được công nhận ở route cổng "accounts". Thêm ô = sửa hàng rào. */
// ADR-0125 đ1: hai ô xác minh phiếu tự khai mở ở cổng accounts — nới có tên (kế hoạch H-4 sự thật 8); ba route /api/parties/xac-minh* hỏi chúng ở đầu thân.
// ADR-0207 Đ9 (đợt 1 Task 6): thêm `registration.queue.view` — hàng chờ phiếu đăng ký; tám route /api/dang-ky/* ở cổng accounts hỏi ô này hoặc `party.verify*` (cùng `party.view`).
// ADR-0219 Đ2, Đ3 (accepted 2026-11-18; Hiến pháp 9.4 — đổi theo ADR): `registration.queue.view` rời cổng accounts (hàng chờ, gửi lại thư sang cổng staff); bước duyệt hỏi `registration.approve`.
const ACCOUNTS_OPS = ["account.create", "account.view", "account.edit", "party.verify", "party.verify.attachment", "registration.approve", "registration.policy.write"];
const denialRe = (ops: readonly string[]) =>
  new RegExp(`!\\s*can\\s*\\(\\s*[A-Za-z_$][\\w$]*(?:\\s*\\.\\s*[A-Za-z_$][\\w$]*)*\\s*,\\s*"(?:${ops.map((o) => o.replace(/\./g, "\\.")).join("|")})"\\s*\\)`, "g");
const ADMIN_DENIAL_RE = denialRe(ADMIN_OPS);
const ACCOUNTS_DENIAL_RE = denialRe(ACCOUNTS_OPS);

/**
 * Luật (4): thân handler NGUYÊN VĂN có một câu `if (… !can(<biến>, "<ô quản trị>") …) return …` (cho phép `{ return`) đứng ở CẤP THÂN handler
 * (độ sâu ngoặc nhọn 1 — `return` trong hàm lồng không rời handler). Lời gọi đúng HAI đối số, ô là chuỗi viết thẳng thuộc ADMIN_OPS, có `!`
 * ngay trước (kết quả sai ⇒ return). CỐ Ý KHÔNG nhận: `mayManage` một mình, biến trung gian (`const ok = can(…); if (!ok) return`), `if (can(…))
 * return`, lời gọi trong chú thích/chuỗi/khuôn mẫu, `if (!can(…)) {}`. Che hai lần trên chính đoạn thân: giữ chuỗi để đọc tên ô, che cả
 * chuỗi để đếm ngoặc và biết lời gọi là MÃ (đoạn thân mở/đóng bằng ngoặc của mã nên che riêng cho cùng kết quả như che cả tệp).
 */
export function hasAdminDenial(rawBody: string, re: RegExp = ADMIN_DENIAL_RE): boolean {
  const code = maskSource(rawBody, { strings: false, comments: true });
  const masked = maskSource(rawBody);
  for (const m of code.matchAll(re)) {
    const at = m.index!;
    const end = at + m[0].length;
    if (!/^!\s*can\s*\(/.test(masked.slice(at))) continue; // chữ trong chuỗi/khuôn mẫu, không phải mã
    let ifAt = -1;
    let open = -1;
    for (const f of masked.slice(0, at).matchAll(/\bif\s*\(/g)) {
      ifAt = f.index!;
      open = f.index! + f[0].length - 1;
    }
    if (ifAt === -1) continue;
    let depth = 0;
    let close = -1;
    for (let k = open; k < masked.length; k++) {
      if (masked[k] === "(") depth++;
      else if (masked[k] === ")" && --depth === 0) {
        close = k;
        break;
      }
    }
    if (close === -1 || end > close) continue; // lời gọi không nằm trong điều kiện của `if` gần nhất
    if (!/^\s*\{?\s*return\b/.test(masked.slice(close + 1))) continue;
    let braces = 0;
    for (let k = 0; k < ifAt; k++) {
      if (masked[k] === "{") braces++;
      else if (masked[k] === "}") braces--;
    }
    if (braces === 1) return true;
  }
  return false;
}

// TEP_ROUTE_PHU (tệp route ngoài index.ts mà bộ gom cũng đọc) nằm ở tests/audit/gom-route.mjs; bài dưới đây canh nó.
test("mọi tệp route trong src/modules đều được hàng rào 2 đọc (index.ts hoặc TEP_ROUTE_PHU) — tệp route ngoài danh sách là chỗ trốn", () => {
  const la: string[] = [];
  for (const mod of readdirSync(join(SRC, "modules")).sort()) {
    const dir = join(SRC, "modules", mod);
    for (const ten of readdirSync(dir)) {
      if (!ten.endsWith(".ts") || ten.endsWith(".test.ts") || ten === "index.ts" || (TEP_ROUTE_PHU[mod] ?? []).includes(ten)) continue;
      if (/\broute\(\s*"(GET|POST|PUT|PATCH|DELETE)"/.test(maskSource(readFileSync(join(dir, ten), "utf8"), { strings: false, comments: true }))) la.push(`${mod}/${ten}`);
    }
  }
  assert.deepEqual(la, [], `tệp khai route ngoài index.ts mà chưa vào TEP_ROUTE_PHU: ${la.join(", ")}`);
});

function loadDeferrals(): RouteDeferral[] {
  const raw = JSON.parse(readFileSync(join(ROOT, DEFERRALS_FILE), "utf8")) as { cua_ghi?: unknown };
  assert.ok(Array.isArray(raw.cua_ghi), `${DEFERRALS_FILE}: thiếu mảng "cua_ghi"`);
  return raw.cua_ghi as RouteDeferral[];
}

const routes: RouteInfo[] = collectRoutes();
const deferrals = loadDeferrals();
const deferredKeys = new Set(deferrals.map((d) => key(d.method, d.path)));
const today = vnToday(new Date());

test("hàng rào 2: mọi đường ghi (access ≠ public) hỏi bảng quyền, trừ mục đã khai trong docs/quyen-hoan.json", () => {
  const unguarded = routes
    .filter((r) => WRITE_METHODS.has(r.method) && r.access !== "public" && !r.guarded && !deferredKeys.has(key(r.method, r.path)))
    .map((r) => `${r.method} ${r.path} (${r.module}, access "${r.access}")`);
  assert.deepEqual(
    unguarded,
    [],
    `Đường ghi chỉ dựa cổng thô, không hỏi bảng quyền và không có trong ${DEFERRALS_FILE} (cua_ghi): ${unguarded.join("; ")}. ` +
      `Gọi can(staff, "<ô>") (hay một hàm trong GUARDS) trong thân handler và DÙNG kết quả, hoặc thêm mục hoãn có hạn.`,
  );
});

/** Cổng chỉ lọc thô (ADR-0019 điều 1–2): sau ba cổng này, route đọc lẫn ghi phải tự hỏi ô của MATRIX. Cổng "staff" (tự phục vụ) và "public" ngoài phạm vi. */
const GATED = new Set(["office", "orders", "admin", "accounts"]); // "accounts" — ADR-0071 (Quản lý tài khoản)

test("hàng rào 2 (ADR-0019): mọi route — đọc lẫn ghi — sau cổng office/orders/admin hỏi bảng quyền trong thân handler; route đọc không có mục hoãn", () => {
  const unguarded = routes
    .filter((r) => GATED.has(r.access) && !r.guarded && !(WRITE_METHODS.has(r.method) && deferredKeys.has(key(r.method, r.path))))
    .map((r) => `${r.method} ${r.path} (${r.module}, access "${r.access}")`);
  assert.deepEqual(
    unguarded,
    [],
    `Route sau cổng ${[...GATED].join("/")} chỉ dựa cổng thô: ${unguarded.join("; ")}. Gọi can(staff, "<ô>") trong thân handler và DÙNG kết quả.`,
  );
});

test("hàng rào 2: danh sách hoãn/ngoại lệ (cua_ghi) không thừa, không cũ, đủ trường, còn hạn; ngoại lệ chỉ cho tự phục vụ", () => {
  const byKey = new Map(routes.map((r) => [key(r.method, r.path), r]));
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const d of deferrals) {
    const k = key(d.method, d.path);
    const tag = `cua_ghi "${k}"`;
    if (seen.has(k)) problems.push(`${tag}: trùng mục`);
    seen.add(k);
    const r = byKey.get(k);
    if (!r) {
      problems.push(`${tag}: route không còn tồn tại — gỡ mục`);
      continue;
    }
    if (!WRITE_METHODS.has(r.method) || r.access === "public") problems.push(`${tag}: không phải đường ghi cần kiểm (public hoặc GET) — gỡ mục`);
    if (r.guarded) problems.push(`${tag}: HOÃN THỪA — handler đã hỏi bảng quyền; gỡ mục để danh sách co lại`);
    if (typeof d.ly_do !== "string" || d.ly_do.trim() === "") problems.push(`${tag}: thiếu "ly_do"`);
    if (d.loai === "ngoại lệ") {
      if (r.access !== SELF_SERVICE.access || !r.path.startsWith(SELF_SERVICE.prefix)) {
        problems.push(`${tag}: "ngoại lệ" chỉ dành cho thao tác tự phục vụ (access "${SELF_SERVICE.access}", đường dẫn ${SELF_SERVICE.prefix}*) — route này phải là "hoãn" có hạn`);
      }
    } else if (d.loai === "hoãn") {
      for (const f of ["ke_hoach", "han", "nguoi_chiu_trach_nhiem"] as const) {
        if (typeof d[f] !== "string" || d[f]!.trim() === "") problems.push(`${tag}: thiếu "${f}"`);
      }
      if (typeof d.han === "string" && !isISODate(d.han)) problems.push(`${tag}: "han" phải là ngày YYYY-MM-DD`);
      else if (typeof d.han === "string" && d.han < today) problems.push(`${tag}: HẾT HẠN HOÃN (${d.han} < ${today}) — vá hoặc chủ dự án gia hạn có ghi lý do`);
    } else problems.push(`${tag}: "loai" phải là "hoãn" hoặc "ngoại lệ"`);
  }
  assert.deepEqual(problems, []);
});

test("hàng rào 2: các hàm kiểm quyền được công nhận có thật, và hàm 'hỏi bảng' thật sự gọi can()/MATRIX", () => {
  for (const g of GUARDS) {
    const file = join(ROOT, g.file);
    assert.ok(existsSync(file), `GUARDS: ${g.file} không tồn tại (${g.name})`);
    const masked = maskSource(readFileSync(file, "utf8"));
    const defined = new RegExp(`\\b(function\\s+${g.name}\\s*\\(|(const|let)\\s+${g.name}\\s*=)`).test(masked);
    assert.ok(defined, `GUARDS: không thấy định nghĩa ${g.name} trong ${g.file}`);
    if (g.hoiBang && g.name !== "can") assert.ok(/\bcan\s*\(|\bMATRIX\[/.test(masked), `GUARDS: ${g.file} không gọi can()/MATRIX — ${g.name} không còn hỏi bảng?`);
  }
});

test("hàng rào 2: lời gọi kiểm quyền phải được DÙNG — lời gọi trơ không tính (tự kiểm trên đoạn mã mẫu)", () => {
  assert.equal(isGuardedBody(`{ can(staff, "x"); return json({}); }`), false, "lời gọi trơ thành câu lệnh riêng không được tính");
  assert.equal(isGuardedBody(`{\n  can(staff, "x")\n  return json({}); }`), false, "lời gọi trơ không dấu chấm phẩy cũng không tính");
  assert.equal(isGuardedBody(`{ if (!can(staff, "x")) return FORBIDDEN(); }`), true);
  assert.equal(isGuardedBody(`{ const ok = can(staff, "x"); if (!ok) return FORBIDDEN(); }`), true);
  assert.equal(isGuardedBody(`{ const v = a && mayManage(admin, t); }`), true);
  assert.equal(isGuardedBody(`{ const n = staff.permissions.some((p) => MATRIX["x"][p] === "assigned"); }`), true);
  assert.equal(isGuardedBody(`{ return handlerChangeVerdict(staff, o, c, id); }`), true);
  assert.equal(isGuardedBody(`{ if (!checkAssignee(t)) return; }`), false, "checkAssignee kiểm người được giao, không phải người gọi — không trong GUARDS");
});

test("hàng rào 2: bộ bóc route nhìn thấy các route đã biết (chống bài kiểm rỗng)", () => {
  const known = ["POST /api/orders", "PUT /api/parties/:id", "PATCH /api/staff/:id", "POST /api/auth/login", "GET /api/orders/dashboard", "GET /api/audit"];
  const have = new Set(routes.map((r) => key(r.method, r.path)));
  for (const k of known) assert.ok(have.has(k), `không bóc được ${k} — bộ bóc route hỏng?`);
  assert.ok(routes.find((r) => key(r.method, r.path) === "POST /api/orders")!.guarded, "POST /api/orders phải được nhận là có kiểm (can(order.create))");
  assert.ok(routes.find((r) => key(r.method, r.path) === "PUT /api/orders/:id/handler")!.guarded, "PUT …/handler phải được nhận là có kiểm (handlerChangeVerdict)");
});

// ---- Luật (4) — hàng rào cổng quản trị (ADR-0019, B-5b). Không có mục hoãn nào: không đọc docs/quyen-hoan.json. ----

test("hàng rào cổng quản trị (ADR-0019): mọi route cổng admin có `if (!can(<người gọi>, \"<ô quản trị>\")) return …` ở cấp thân handler", () => {
  const missing = routes
    .filter((r) => r.access === "admin" && !hasAdminDenial(r.body))
    .map((r) => `${r.method} ${r.path} (${r.module})`);
  assert.deepEqual(
    missing,
    [],
    `Route cổng admin không hỏi ô quản trị bằng chữ viết thẳng: ${missing.join("; ")}. Đầu thân handler phải có ` +
      `if (!can(staff, "<ô>")) return <từ chối>; với ô thuộc ${ADMIN_OPS.join(", ")} — mayManage/canManageAccount (luật cấp bậc) KHÔNG thay được ô.`,
  );
});

test("hàng rào cổng quản trị: bộ đánh giá nhận đúng khuôn, từ chối các khuôn lách (tự kiểm trên đoạn mã mẫu)", () => {
  assert.equal(hasAdminDenial(`{ if (!can(admin, "admin.manage")) return NOT_ADMIN(); }`), true);
  assert.equal(hasAdminDenial(`{ if (!can(ctx.staff, "admin.manage")) return NOT_ADMIN(); }`), true, "biến dạng thành viên (ctx.staff) được nhận");
  assert.equal(hasAdminDenial(`{\n  if (!can(staff, "feedback.triage")) {\n    return error(403);\n  }\n}`), true, "khối `{ return … }` được nhận");
  assert.equal(hasAdminDenial(`{ const db = env.DB; if (!can(staff, "settings.ops")) return F(); }`), true);
  assert.equal(hasAdminDenial(`{ if (!can(staff, "order.view") || !can(staff, "admin.manage.superadmin")) return F(); }`), true, "ô quản trị trong điều kiện ghép");
  assert.equal(hasAdminDenial(`{ const t = await target(ctx); if (!mayManage(admin, t)) return NOT_MANAGER(); }`), false, "chỉ luật cấp bậc (mayManage) — không có ô quản trị");
  assert.equal(hasAdminDenial(`{ if (!can(staff, "order.view")) return F(); }`), false, "ô không phải ô quản trị");
  assert.equal(hasAdminDenial(`{ const ok = can(staff, "admin.manage"); if (!ok) return F(); }`), false, "biến trung gian: CỐ Ý không nhận (viết thẳng trong điều kiện)");
  assert.equal(hasAdminDenial(`{ if (can(staff, "admin.manage")) return F(); }`), false, "không có `!`: kết quả đúng mới return — ngược chiều");
  assert.equal(hasAdminDenial(`{ if (!can(staff, "admin.manage")) {} return F(); }`), false, "khối rỗng");
  assert.equal(hasAdminDenial(`{ if (!can(staff, "admin.manage")) log(); return F(); }`), false, "sau điều kiện không phải return");
  assert.equal(hasAdminDenial(`{ if (!can(staff, "admin.manage", { ownerId: x })) return F(); }`), false, "đúng hai đối số — ô quản trị không có ngữ cảnh");
  assert.equal(hasAdminDenial(`{ xs.map((x) => { if (!can(staff, "admin.manage")) return null; }); return F(); }`), false, "return trong hàm lồng không rời handler");
  assert.equal(hasAdminDenial(`{ if (a) { if (!can(staff, "admin.manage")) return F(); } return G(); }`), false, "không ở cấp thân handler");
  assert.equal(hasAdminDenial(`{ // if (!can(staff, "admin.manage")) return F();\n return G(); }`), false, "trong chú thích");
  assert.equal(hasAdminDenial("{ const s = `if (!can(staff, \"admin.manage\")) return F();`; return G(); }"), false, "trong khuôn mẫu");
  assert.equal(hasAdminDenial(`{ if (x) return y; const v = !can(staff, "admin.manage"); return v; }`), false, "lời gọi sau câu if, không nằm trong điều kiện");
});

/** ADR-0207 Đ4, Đ7, Đ9 (đợt 1 Task 8): bốn route DUYỆT phiếu đăng ký — danh sách có tên, mỗi route hỏi đúng `registration.approve` (ADR-0219 Đ2; trước là account.create). */
/** Rà soát cuối (ADR-0207 Đ5, I-3): thêm «Trả về xác minh» — cùng ô với bước duyệt. */
const DK_DUYET = ["GET /api/dang-ky/phieu/:id/xem-duyet", "POST /api/dang-ky/phieu/:id/duyet", "POST /api/dang-ky/phieu/:id/tu-choi-duyet", "POST /api/dang-ky/phieu/:id/gui-lai-loi-moi",
  "POST /api/dang-ky/phieu/:id/tra-ve-xac-minh"];
/** ADR-0219 Đ1–Đ3: bảy route XÁC MINH phiếu đăng ký ở cổng office — mỗi route hỏi `registration.verify` VÀ `party.view`; hai route xem số / mở ảnh thêm `registration.verify.attachment`.
 *  Hàng chờ và gửi lại thư (ADR-0206 Đ13) ở cổng staff — đầu thân ĐÚNG ô registration.queue.view; ô theo bước (registration.verify + party.view, hay registration.approve) kiểm tiếp trong thân (thu-bao.ts). */
const DK_XAC_MINH = ["GET /api/dang-ky/phieu/:id", "POST /api/dang-ky/phieu/:id/ket-luan", "POST /api/dang-ky/phieu/:id/xem-so", "GET /api/dang-ky/phieu/:id/tep/:tid",
  "POST /api/dang-ky/phieu/:id/dat", "POST /api/dang-ky/phieu/:id/bo-sung", "POST /api/dang-ky/phieu/:id/tu-choi",
  "POST /api/dang-ky/phieu/:id/sua-thay"]; // ADR-0264 Đ1: sửa thay — cùng hai ô của bước xác minh (thứ tám)
const DK_XAC_MINH_TEP = ["POST /api/dang-ky/phieu/:id/xem-so", "GET /api/dang-ky/phieu/:id/tep/:tid"];
const DK_STAFF = ["GET /api/dang-ky/hang-cho", "POST /api/dang-ky/phieu/:id/gui-lai-thu"];
/** ADR-0257 Đ4.2 (Task 6): ba kết luận HẬU KIỂM tài khoản do máy mở ở cổng office — CÙNG hai ô của bước xác minh (registration.verify VÀ party.view), không ô xem tệp. */
const DK_HAU_KIEM = ["POST /api/dang-ky/hau-kiem/:id/dat", "POST /api/dang-ky/hau-kiem/:id/bo-sung", "POST /api/dang-ky/hau-kiem/:id/ngung"];
/** ADR-0257 Đ4.2: thẻ «Cần bổ sung» của CHÍNH đối tác ở cổng staff — đầu thân hỏi ô của «Hồ sơ của tôi» (party.self.view), không ô hàng chờ. */
const DK_STAFF_CUA_TOI = ["GET /api/dang-ky/hau-kiem/cua-toi"];
/** ADR-0264 Đ2: Thùng rác của phiếu ở cổng staff (như hàng chờ — người xác minh cổng office, người duyệt cổng accounts). Xoá: hàm quyenXoaPhieuDangKy (ROUTE_XOA canh); danh sách và
 * Khôi phục: data.restore ở đầu thân (chỉ Quản trị hệ thống). */
const DK_THUNG_RAC_XOA = ["POST /api/dang-ky/phieu/:id/xoa"];
const DK_THUNG_RAC_KHOI_PHUC = ["GET /api/dang-ky/thung-rac", "POST /api/dang-ky/phieu/:id/khoi-phuc"];
/** ADR-0206 Đ9 (đợt 1 Task 12 vòng sửa 1): hai route chỗ mở, đóng đăng ký — danh sách có tên, mỗi route hỏi ĐÚNG `registration.policy.write` (chỉ Toàn quyền). */
// ADR-0262 (chủ duyệt 10/12: «cho nới rào ghi cài đặt đăng ký thêm một đường lưu»): + POST /api/dang-ky/noi-dung-gioi-thieu (lưu «Nội dung trang giới thiệu»), cùng ô. Bản đọc đi kèm GET …/chinh-sach.
const DK_CHINH_SACH = ["GET /api/dang-ky/chinh-sach", "POST /api/dang-ky/chinh-sach", "POST /api/dang-ky/noi-dung-gioi-thieu"];

// ---- Luật (4b) — ADR-0071: hàng rào cổng Quản lý tài khoản, cùng khuôn luật (4) với ba ô account.*. Không có mục hoãn nào. ----
test("hàng rào cổng accounts (ADR-0071): mọi route cổng accounts có `if (!can(<người gọi>, \"account.*\")) return …` ở cấp thân handler", () => {
  const thuoc = routes.filter((r) => r.access === "accounts");
  const known = ["GET /api/staff", "POST /api/staff", "GET /api/staff/ho-so-khop", "PATCH /api/staff/:id", "PUT /api/staff/:id/permissions", "GET /api/staff/:id/roles", "PUT /api/staff/:id/roles",
    "GET /api/parties/xac-minh", "GET /api/parties/xac-minh/:pid", "POST /api/parties/xac-minh/:pid/xem-so",
    "POST /api/parties/xac-minh/:pid/chap-nhan", "POST /api/parties/xac-minh/:pid/tu-choi",
    // ADR-0207 Đ4, Đ7, Đ9 + ADR-0219 Đ2: bước DUYỆT mở tài khoản — chỉ `registration.approve` (Nhân sự không có party.view). Bước xác minh, hàng chờ, gửi lại thư rời cổng này (ADR-0219 Đ3).
    ...DK_DUYET,
    // ADR-0206 Đ9 (Task 12 vòng sửa 1): chỗ mở, đóng đăng ký — chỉ `registration.policy.write`
    ...DK_CHINH_SACH];
  assert.deepEqual(thuoc.map((r) => key(r.method, r.path)).sort(), [...known].sort(), "đúng bảy route Quản lý tài khoản + năm route xác minh phiếu tự khai (ADR-0125) + năm route duyệt phiếu đăng ký (ADR-0207, có «Trả về xác minh») + hai route chỗ mở, đóng đăng ký (ADR-0206 Đ9) + đường lưu nội dung trang giới thiệu (ADR-0262) ở cổng accounts");
  const missing = thuoc.filter((r) => !hasAdminDenial(r.body, ACCOUNTS_DENIAL_RE)).map((r) => `${r.method} ${r.path} (${r.module})`);
  assert.deepEqual(missing, [], `Route cổng accounts không hỏi ô tài khoản: ${missing.join("; ")}. Đầu thân: if (!can(staff, "<ô>")) return …; ô thuộc ${ACCOUNTS_OPS.join(", ")}.`);
  // Vòng sửa 1 (m-2): ô theo NHÓM đường dẫn — một route xác minh không được "mượn" ô account.* và ngược lại (ACCOUNTS_OPS dùng chung 12 route sẽ cho qua cả hai).
  const NHOM_XAC_MINH = denialRe(["party.verify", "party.verify.attachment"]);
  const NHOM_TAI_KHOAN = denialRe(["account.create", "account.view", "account.edit"]);
  const NHOM_DK_DUYET = denialRe(["registration.approve"]);
  const NHOM_DK_CHINH_SACH = denialRe(["registration.policy.write"]);
  for (const r of thuoc) {
    // Chỗ mở, đóng đăng ký (danh sách CÓ TÊN): ĐÚNG ô registration.policy.write; ô này không được dùng ở route nào khác của cổng.
    if (DK_CHINH_SACH.includes(key(r.method, r.path))) {
      assert.ok(hasAdminDenial(r.body, NHOM_DK_CHINH_SACH), `${r.method} ${r.path}: chỗ mở, đóng đăng ký phải hỏi registration.policy.write`);
      continue;
    }
    assert.equal(/"registration\.policy\.write"/.test(r.body), false, `${r.method} ${r.path}: ô registration.policy.write chỉ dành cho chỗ mở, đóng đăng ký`);
    // Bước duyệt (danh sách CÓ TÊN, không theo tiền tố): ĐÚNG ô registration.approve, không party.view (Nhân sự duyệt dù không xem Danh bạ — ADR-0207 Đ4); không mượn ô xác minh,
    // không mượn account.create (ADR-0219 Đ2: Quản trị duyệt mà không có account.create).
    if (DK_DUYET.includes(key(r.method, r.path))) {
      assert.ok(hasAdminDenial(r.body, NHOM_DK_DUYET), `${r.method} ${r.path}: bước duyệt phiếu đăng ký phải hỏi registration.approve`);
      assert.equal(/"(party\.verify|registration\.verify|account\.create)/.test(r.body), false, `${r.method} ${r.path}: bước duyệt không hỏi ô xác minh hay account.create`);
      continue;
    }
    assert.equal(/"registration\.approve"/.test(r.body), false, `${r.method} ${r.path}: ô registration.approve chỉ dành cho bước duyệt phiếu đăng ký`);
    const xm = r.path.startsWith("/api/parties/xac-minh");
    assert.ok(xm || r.path.startsWith("/api/staff"), `${r.method} ${r.path}: route cổng accounts ngoài các nhóm đã biết — thêm nhóm có chủ đích`);
    assert.ok(hasAdminDenial(r.body, xm ? NHOM_XAC_MINH : NHOM_TAI_KHOAN), `${r.method} ${r.path}: phải hỏi ${xm ? "party.verify*" : "account.*"}`);
  }
  assert.equal(thuoc.filter((r) => r.path.startsWith("/api/parties/xac-minh")).length, 5, "chống bài rỗng: năm route xác minh");
  assert.equal(hasAdminDenial(`{ if (!can(actor, "account.view")) return F(); }`, denialRe(["party.verify", "party.verify.attachment"])), false, "ô tài khoản không thay ô xác minh");
  assert.equal(hasAdminDenial(`{ if (!can(actor, "account.create")) return F(); }`, ACCOUNTS_DENIAL_RE), true);
  assert.equal(hasAdminDenial(`{ if (!can(actor, "admin.manage")) return F(); }`, ACCOUNTS_DENIAL_RE), false, "ô quản trị không thay ô tài khoản");
  assert.equal(hasAdminDenial(`{ if (!can(actor, "account.create")) return F(); }`), false, "ô tài khoản không thay ô quản trị ở cổng admin");
});

// ---- ADR-0219 Đ1–Đ3 (accepted 2026-11-18): cổng của bước xác minh phiếu đăng ký, hàng chờ và gửi lại thư. Danh sách CÓ TÊN; đổi danh sách = sửa hàng rào (người rà phải thấy). ----
// Phá thử (P16, quan sát đỏ 18/11): bỏ `|| !can(ctx.staff, "party.view")` ở một route xác minh → đỏ; đổi ô hàng chờ thành "party.view" → đỏ; trả route xác minh về cổng accounts → đỏ.
test("ADR-0219: bảy route xác minh phiếu đăng ký ở cổng office hỏi registration.verify VÀ party.view (+ registration.verify.attachment cho số, ảnh); hàng chờ và gửi lại thư ở cổng staff hỏi registration.queue.view", () => {
  const dk = routes.filter((r) => r.path.startsWith("/api/dang-ky/") && r.access !== "public");
  const tenCua = (access: string) => dk.filter((r) => r.access === access).map((r) => key(r.method, r.path)).sort();
  assert.deepEqual(tenCua("office"), [...DK_XAC_MINH, ...DK_HAU_KIEM].sort(), "đúng bảy route xác minh + ba kết luận hậu kiểm ở cổng office");
  assert.deepEqual(tenCua("staff"), [...DK_STAFF, ...DK_STAFF_CUA_TOI, ...DK_THUNG_RAC_XOA, ...DK_THUNG_RAC_KHOI_PHUC].sort(), "đúng hàng chờ, gửi lại thư, thẻ hậu kiểm của chính mình và Thùng rác của phiếu ở cổng staff");
  assert.deepEqual(tenCua("accounts"), [...DK_DUYET, ...DK_CHINH_SACH].sort(), "cổng accounts chỉ còn bước duyệt và chỗ mở, đóng đăng ký");
  const XAC_MINH = denialRe(["registration.verify"]);
  const XEM_DANH_BA = denialRe(["party.view"]);
  const XEM_TEP = denialRe(["registration.verify.attachment"]);
  const HANG_CHO = denialRe(["registration.queue.view"]);
  for (const r of dk) {
    const k = key(r.method, r.path);
    if (DK_XAC_MINH.includes(k) || DK_HAU_KIEM.includes(k)) {
      assert.ok(hasAdminDenial(r.body, XAC_MINH), `${k}: phải hỏi registration.verify ở đầu thân`);
      assert.ok(hasAdminDenial(r.body, XEM_DANH_BA), `${k}: phải hỏi thêm party.view (Hiến chương 5.29 — người xác minh xem được Danh bạ)`);
      assert.equal(hasAdminDenial(r.body, XEM_TEP), DK_XAC_MINH_TEP.includes(k), `${k}: registration.verify.attachment chỉ ở xem số và mở ảnh, và bắt buộc ở đó`);
      assert.equal(/"(party\.verify|account\.create|registration\.approve)/.test(r.body), false, `${k}: bước xác minh không dùng ô của phiếu tự khai, tạo tài khoản hay bước duyệt`);
    }
    if (DK_STAFF.includes(k)) assert.ok(hasAdminDenial(r.body, HANG_CHO), `${k}: cổng staff mở cho mọi tài khoản đăng nhập — phải chặn bằng registration.queue.view ở đầu thân`);
    if (DK_THUNG_RAC_KHOI_PHUC.includes(k)) assert.ok(hasAdminDenial(r.body, denialRe(["data.restore"])), `${k}: cổng staff — phải chặn bằng data.restore ở đầu thân`);
    if (DK_THUNG_RAC_XOA.includes(k)) assert.ok(hoiQuyenXoa(maskSource(r.body)), `${k}: cổng staff — phải hỏi quyenXoaPhieuDangKy ở đầu thân`);
    if (DK_STAFF_CUA_TOI.includes(k)) assert.match(r.body, /if \(!can\(ctx\.staff, "party\.self\.view", \{ ownerId: ctx\.staff\.id \}\)\) return /, `${k}: thẻ của chính mình phải hỏi party.self.view (phạm vi chính mình) ở đầu thân`);
  }
  assert.equal(hasAdminDenial(`{ if (!can(ctx.staff, "party.view")) return F(); }`, XAC_MINH), false, "party.view một mình không thay registration.verify");
});

// ADR-0126 đ2 (lát H-5 việc 5): năm route xử lý phiếu xoá ở cổng admin hỏi admin.manage RỒI party.erasure.process (khuôn route đăng chính sách) — ô thứ hai đứng ngay sau ô thứ nhất,
// cùng cấp thân handler. Phá thử: bỏ câu hỏi party.erasure.process ở một route → đỏ.
test("năm route /api/parties/phieu-xoa… hỏi admin.manage rồi party.erasure.process ở đầu thân", () => {
  const thuoc = routes.filter((r) => r.path.startsWith("/api/parties/phieu-xoa"));
  const known = ["GET /api/parties/phieu-xoa", "GET /api/parties/phieu-xoa/:pid", "POST /api/parties/phieu-xoa/:pid/thuc-hien", "POST /api/parties/phieu-xoa/:pid/tu-choi", "POST /api/parties/phieu-xoa/chay-lai"];
  assert.deepEqual(thuoc.map((r) => key(r.method, r.path)).sort(), [...known].sort(), "chống bài rỗng: đúng năm route xử lý phiếu xoá");
  for (const r of thuoc) {
    assert.equal(r.access, "admin", `${r.method} ${r.path}`);
    assert.ok(hasAdminDenial(r.body), `${r.method} ${r.path}: thiếu !can(staff, "admin.manage")`);
    assert.ok(hasAdminDenial(r.body, denialRe(["party.erasure.process"])), `${r.method} ${r.path}: thiếu !can(staff, "party.erasure.process")`);
    const i = r.body.indexOf('"admin.manage"');
    const j = r.body.indexOf('"party.erasure.process"');
    assert.ok(i >= 0 && j > i, `${r.method} ${r.path}: admin.manage phải đứng trước party.erasure.process`);
  }
});

test("hàng rào cổng quản trị: bộ bóc thấy các route cổng admin đã biết và nhận chúng là có ô quản trị (chống bài kiểm rỗng)", () => {
  const known = ["POST /api/staff/:id/reset-pin", "POST /api/staff/:id/unlock", "GET /api/maintenance", "PUT /api/maintenance", "PATCH /api/feedback/:id", "POST /api/parties/:id/roles", "GET /api/audit"];
  for (const k of known) {
    const r = routes.find((x) => key(x.method, x.path) === k);
    assert.ok(r, `không bóc được ${k} — bộ bóc route hỏng?`);
    assert.equal(r.access, "admin", `${k} phải ở cổng admin`);
    assert.ok(hasAdminDenial(r.body), `${k} phải được nhận là có if (!can(…, "<ô quản trị>")) return …`);
  }
});

// ---- Luật (1c) — hàng rào 2 SIẾT cho cổng "staff" (ADR-0049 D3; kế hoạch Task A16, TC-37; ADR-0019 điều 6 câu thay) ------------------------------------------
// Cổng "staff" chỉ đòi ĐĂNG NHẬP. Route nghiệp vụ ở cổng này (vd route tài xế `…/cuoc-cua-toi*`) PHẢI hỏi bảng quyền trong thân (can() / hàm trong GUARDS, dùng
// kết quả) — đúng như ba cổng office / orders / admin. Ngoại lệ DUY NHẤT: route TỰ PHỤC VỤ đã có hôm nay (ảnh chụp 2026-09-30), mỗi mục một lý do ở
// TU_PHUC_VU_STAFF. THÊM MỤC = NỚI hàng rào (Hiến pháp Điều 9.4) — đổi tệp này, người kiểm soi; route `/api/account/*` (SELF_SERVICE) luôn là tự phục vụ.
const TU_PHUC_VU_STAFF: Record<string, string> = {
  "GET /api/auth/me": "phiên đăng nhập của CHÍNH MÌNH (tên, quyền để màn chọn trang) — không dữ liệu người khác",
  "GET /api/bang-tin": "bắt tay Bảng tin — chỉ nhận tin gửi cho CHÍNH MÌNH; nhãn nhận tin tính bằng can() trong hàm dựng nhãn (tat-ca / cho-nhan / nguoi:<mình>)",
  "GET /api/feedback/mine": "góp ý / báo lỗi CỦA CHÍNH MÌNH (ADR-0038) — không đọc góp ý người khác",
  "GET /api/locations": "tên địa điểm danh mục — không nhạy cảm, mọi tài khoản đăng nhập (kể cả người làm hiện trường) cần đọc",
  "GET /api/diem-den": "ADR-0253 Đ1.6 (chủ duyệt 9/12/2026): danh sách điểm đến (mã, tên, đang bật, mặc định) — không nhạy cảm, mọi tài khoản nhân viên đọc để ẩn hiện ô «Điểm đến»",
  "GET /api/thong-bao": "hộp thông báo gửi cho CHÍNH MÌNH (ADR-0034) — lọc theo người nhận ở câu SQL",
  "GET /api/thong-bao/tom-tat": "số tin chưa đọc của CHÍNH MÌNH (ADR-0034)",
  "GET /api/thong-bao/moi-nhat": "tin mới nhất gửi cho CHÍNH MÌNH — Web Push (ADR-0036)",
};

test("hàng rào 2 (1c — ADR-0049 D3): mọi route cổng staff KHÔNG thuộc TU_PHUC_VU_STAFF / tự phục vụ /api/account/* hỏi bảng quyền trong thân handler", () => {
  const staff = routes.filter((r) => r.access === "staff");
  assert.ok(staff.length >= 30, `chống bài rỗng: ${staff.length} route cổng staff`);
  const thieu = staff
    .filter((r) => !r.path.startsWith(SELF_SERVICE.prefix) && TU_PHUC_VU_STAFF[key(r.method, r.path)] === undefined && !r.guarded)
    .map((r) => `${r.method} ${r.path} (${r.module})`);
  assert.deepEqual(thieu, [], `Route nghiệp vụ cổng staff chỉ dựa "đã đăng nhập": ${thieu.join("; ")}. Gọi can(staff, "<ô>") trong thân và DÙNG kết quả.`);
});

test("hàng rào 2 (1c): TU_PHUC_VU_STAFF không thừa — mỗi mục là route cổng staff CÓ THẬT, KHÔNG gọi can() (đã hỏi bảng thì bỏ khỏi danh sách), có lý do", () => {
  for (const [k, lyDo] of Object.entries(TU_PHUC_VU_STAFF)) {
    const r = routes.find((x) => key(x.method, x.path) === k);
    assert.ok(r, `TU_PHUC_VU_STAFF: ${k} không còn là route`);
    assert.equal(r!.access, "staff", `${k}: không phải cổng staff`);
    assert.equal(r!.guarded, false, `${k}: đã hỏi bảng quyền — bỏ khỏi danh sách ngoại lệ (siết)`);
    assert.ok(lyDo.trim().length >= 20, `${k}: thiếu lý do`);
  }
});

// ---- Luật ROUTE_XOA (ADR-0238 Đ3, tiêu chí 11; kế hoạch 2026-12-01 Task 3 — SIẾT, Hiến pháp Điều 9.4) ---------------------------------------------------------------
// Mọi route «Xoá» (đường dẫn kết thúc `/xoa`) phải hỏi MỘT hàm quyền xoá `quyenXoa<Loại>(…)` trong thân handler và DÙNG kết quả (cùng nghĩa «dùng» của `isGuardedBody`: lời gọi
// đứng trơ thành câu lệnh riêng không tính). `can(staff, "data.trash")` một mình KHÔNG đủ: thiếu ô thứ hai (phạm vi loại bản ghi) và luật đơn có tiền. Che chú thích / chuỗi trước
// khi tìm (chữ `quyenXoa…(` trong chú thích hay chuỗi không tính). GIỚI HẠN như hàng rào 2: canh QUÊN, không canh CỐ Ý; không biết hàm có đúng loại bản ghi không.
// Ngoại lệ CÓ TÊN, chỉ co lại: route đường `/xoa` có từ trước, là XOÁ THẬT (gỡ kho tệp), không phải đưa vào Thùng rác — mỗi mục phải là route có thật, KHÔNG gọi `quyenXoa…`.
const XOA_THAT_KHONG_QUA_THUNG_RAC: Record<string, string> = {
  "POST /api/anh-ban-giao/anh/:anhId/xoa": "ADR-0232 Đ7, Đ8: gỡ HẲN ảnh bàn giao (xoá kho tệp) — ô order.photo.purge, chỉ Toàn quyền; không phải Thùng rác của ADR-0238",
  "POST /api/parties/anh-can-xoa/xoa": "ADR-0126 đ6: xoá HẲN ảnh giấy tờ hết lý do giữ (kho tệp) — ô admin.manage + party.erasure.process; không phải Thùng rác của ADR-0238",
};
const QUYEN_XOA_CALL_RE = /\bquyenXoa\w*\s*\(/g;
/** Thân handler (đã che chuỗi + chú thích) có lời gọi `quyenXoa…(` mà kết quả được dùng (ký tự đứng trước không phải `;`, `{`, `}`). */
export function hoiQuyenXoa(maskedBody: string): boolean {
  for (const m of maskedBody.matchAll(QUYEN_XOA_CALL_RE)) {
    let k = m.index! - 1;
    while (k >= 0 && /\s/.test(maskedBody[k]!)) k--;
    const before = k >= 0 ? maskedBody[k]! : "{";
    if (before !== ";" && before !== "{" && before !== "}") return true;
  }
  return false;
}
const laRouteXoa = (r: RouteInfo): boolean => r.path.endsWith("/xoa");

test("ROUTE_XOA (ADR-0238 Đ3, tiêu chí 11): mọi route đường kết thúc /xoa hỏi hàm quyenXoa…(…) và dùng kết quả — trừ ngoại lệ xoá thật có tên", () => {
  const xoa = routes.filter(laRouteXoa);
  assert.ok(xoa.some((r) => key(r.method, r.path) === "POST /api/orders/:id/xoa"), "chống bài rỗng: không bóc được POST /api/orders/:id/xoa");
  const thieu = xoa
    .filter((r) => XOA_THAT_KHONG_QUA_THUNG_RAC[key(r.method, r.path)] === undefined && !hoiQuyenXoa(maskSource(r.body)))
    .map((r) => `${r.method} ${r.path} (${r.module})`);
  assert.deepEqual(thieu, [], `Route xoá không hỏi hàm quyền xoá: ${thieu.join("; ")}. Gọi quyenXoa<Loại>(staff, …) trong thân và DÙNG kết quả (không chỉ can(staff, "data.trash")).`);
});

test("ROUTE_XOA: ngoại lệ xoá thật không thừa — mỗi mục là route /xoa CÓ THẬT, KHÔNG hỏi quyenXoa…, có lý do", () => {
  for (const [k, lyDo] of Object.entries(XOA_THAT_KHONG_QUA_THUNG_RAC)) {
    const r = routes.find((x) => key(x.method, x.path) === k);
    assert.ok(r, `${k}: không còn là route — gỡ mục`);
    assert.ok(laRouteXoa(r!), `${k}: không phải route /xoa — gỡ mục`);
    assert.equal(hoiQuyenXoa(maskSource(r!.body)), false, `${k}: đã hỏi quyenXoa… — gỡ khỏi ngoại lệ (siết)`);
    assert.ok(lyDo.trim().length >= 20, `${k}: thiếu lý do`);
  }
});

test("ROUTE_XOA: bộ bắt nhận đúng khuôn, từ chối các khuôn lách (tự kiểm trên đoạn mã mẫu)", () => {
  const thu = (body: string) => hoiQuyenXoa(maskSource(body));
  assert.equal(thu(`{ const q = quyenXoaDon(staff, d); if (!q.duoc) return F(q.ma); }`), true);
  assert.equal(thu(`{ if (!quyenXoaHoSo(staff, h).duoc) return F(); }`), true, "hàm quyền xoá của loại khác cũng tên quyenXoa…");
  assert.equal(thu(`{ quyenXoaDon(staff, d); return json({ ok: true }); }`), false, "lời gọi trơ thành câu lệnh riêng không tính");
  assert.equal(thu(`{ if (!can(staff, "data.trash")) return F(); return json({}); }`), false, "chỉ hỏi ô data.trash không đủ");
  assert.equal(thu(`{ // const q = quyenXoaDon(staff, d);\n return json({}); }`), false, "trong chú thích");
  assert.equal(thu("{ const s = `const q = quyenXoaDon(staff, d)`; return json({}); }"), false, "trong khuôn mẫu chuỗi");
  assert.equal(thu(`{ const s = "x = quyenXoaDon(staff, d)"; return json({}); }`), false, "trong chuỗi");
});

// ---- Luật CONG_DON_DA_XOA (ADR-0238 Đ1; ADR-0164 Đ4; Hiến chương 5.1 — đợt sửa cuối 02/12/2026, I-1 của người kiểm độc lập; SIẾT, Hiến pháp Điều 9.4) ----------------------------
// MỌI route POST / PUT / PATCH / DELETE đã đăng ký thuộc ĐÚNG MỘT nhóm (khuôn «cổng đủ danh sách» của bài quét đường đọc tests/audit/thung-rac-quet-khung.mjs):
//   «qua cổng»       — thân handler (che chuỗi + chú thích) GỌI `chanGhiDonDaXoa(` và dùng kết quả (cùng nghĩa «dùng» của isGuardedBody), lời gọi đứng SAU lời hỏi quyền đầu tiên
//                      (không trả 410 trước bước kiểm quyền của route) và TRƯỚC lô ghi (`.batch(`) lẫn thân trả về (`json(`) đầu tiên của thân;
//   «không chạm đơn» — có tên ở KHONG_CHAM_DON (tests/audit/thung-rac-route-ghi-ds.mjs), kèm lý do;
//   «miễn»           — có tên ở MIEN_CONG_DON_DA_XOA cùng tệp, kèm lý do; số mục ≤ TRAN_MIEN (chỉ co lại).
// Route chưa xếp ⇒ đỏ; route vừa gọi cổng vừa có tên ở danh sách ⇒ đỏ; đường dẫn mang mã đơn / mã dòng con không được «không chạm đơn».
// GIỚI HẠN (như hàng rào 2): canh QUÊN, không canh CỐ Ý — không biết mã đơn đưa vào cổng có đúng đơn của route không; «sau lời hỏi quyền đầu tiên» không bảo đảm sau MỌI cổng xem
// (route hỏi quyền nhiều bước — bài chạy thật src/thung-rac-route-ghi.test.ts ép vế «ghế không thấy giữ 403 / 404» cho các route đã gieo).
/**
 * Vị trí lời gọi cổng đầu tiên mà kết quả được DÙNG, hoặc -1. Thân đã che chuỗi + chú thích. Một lời gọi của bộ bắt chung `viTriCongDaDung` (tests/audit/gom-route.mjs — cùng
 * bộ bắt cho cổng hồ sơ / tài khoản của Phần 2): «dùng» = ký tự đứng trước không phải `;`, `{`, `}`, sau khi bỏ qua chuỗi thành viên (`ctx.`) và từ khoá `await` (siết
 * 2026-12-03, người kiểm độc lập ADR-0238: `await chanGhiDonDaXoa(id);` đứng trơ chạy cổng mà bỏ câu trả lời 410). Trả vị trí của tên hàm.
 */
export function viTriCongDonDaXoa(maskedBody: string): number {
  return viTriCongDaDung(maskedBody, "chanGhiDonDaXoa");
}
const MANG_MA_DON = /\/api\/orders\/:id\b|:orderId\b|:legId\b|\/api\/tra-sau\/don\/:id\b/;

test("CONG_DON_DA_XOA: mọi route ghi đã đăng ký thuộc ĐÚNG MỘT nhóm — qua cổng chanGhiDonDaXoa (sau lời hỏi quyền đầu tiên, trước lô ghi và thân trả về), không chạm đơn, hoặc miễn", () => {
  const ghi = routes.filter((r) => WRITE_METHODS.has(r.method));
  assert.ok(ghi.length >= 350, `chống bài rỗng: ${ghi.length} route ghi`);
  const loi: string[] = [];
  let quaCong = 0;
  for (const r of ghi) {
    const k = key(r.method, r.path);
    const masked = maskSource(r.body);
    const cong = viTriCongDonDaXoa(masked);
    const nhom = [cong !== -1 && "qua cổng", k in KHONG_CHAM_DON && "không chạm đơn", k in MIEN_CONG_DON_DA_XOA && "miễn"].filter(Boolean);
    if (nhom.length !== 1) {
      loi.push(`${k} (${r.module}): ${nhom.length === 0 ? "CHƯA XẾP NHÓM — gọi chanGhiDonDaXoa(<mã đơn>) sau cổng quyền, hoặc khai ở tests/audit/thung-rac-route-ghi-ds.mjs" : `ở ${nhom.join(" + ")}`}`);
      continue;
    }
    if (cong === -1) continue;
    quaCong++;
    // Luật thứ tự: MỘT bản chung với CONG_HO_SO_DA_XOA (`loiThuTuCong` của tests/audit/gom-route.mjs — soát Task 4 Bước 2 của ADR-0238 Phần 2, nhỏ 3).
    for (const l of loiThuTuCong(masked, ["chanGhiDonDaXoa"])) loi.push(`${k}: ${l}`);
  }
  assert.deepEqual(loi, []);
  assert.ok(quaCong >= 50, `chống bài rỗng: chỉ ${quaCong} route qua cổng`);
});

test("CONG_DON_DA_XOA: hai danh sách không thừa — mục là route ghi CÓ THẬT, có lý do; miễn ≤ TRAN_MIEN; đường dẫn mang mã đơn / mã dòng con không «không chạm đơn»", () => {
  const ghi = new Map(routes.filter((r) => WRITE_METHODS.has(r.method)).map((r) => [key(r.method, r.path), r]));
  const loi: string[] = [];
  for (const [ten, ds] of [["KHONG_CHAM_DON", KHONG_CHAM_DON], ["MIEN_CONG_DON_DA_XOA", MIEN_CONG_DON_DA_XOA]] as const) {
    for (const [k, lyDo] of Object.entries(ds as Record<string, string>)) {
      if (!ghi.has(k)) loi.push(`${ten}: ${k} không còn là route ghi — gỡ mục`);
      if (typeof lyDo !== "string" || lyDo.trim().length < 40) loi.push(`${ten}: ${k} thiếu lý do`);
    }
  }
  for (const k of Object.keys(KHONG_CHAM_DON)) if (MANG_MA_DON.test(k)) loi.push(`KHONG_CHAM_DON: ${k} mang mã đơn / mã dòng con trong đường dẫn — phải qua cổng hoặc vào nhóm miễn có tên`);
  assert.deepEqual(loi, []);
  assert.ok(Object.keys(MIEN_CONG_DON_DA_XOA).length <= TRAN_MIEN, `nhóm miễn ${Object.keys(MIEN_CONG_DON_DA_XOA).length} mục > TRAN_MIEN ${TRAN_MIEN} — danh sách miễn chỉ co lại`);
  assert.equal(TRAN_MIEN, 35, "TRAN_MIEN chỉ được giảm; tăng phải có quyết định của chủ (35 từ 26/12: lệnh «Xoá hẳn», ADR-0288; trước đó: 35 lúc lập 02/12; 34 khi lệnh ẩn ảnh bàn giao chuyển sang qua cổng, chủ 02/12 «theo khuyến nghị»)");
});

test("CONG_DON_DA_XOA: bộ bắt nhận đúng khuôn, từ chối các khuôn lách (tự kiểm trên đoạn mã mẫu)", () => {
  const thu = (body: string) => viTriCongDonDaXoa(maskSource(body)) !== -1;
  // Ca tự kiểm CHUNG cho mọi tên cổng (tests/audit/gom-route.mjs — mười một ca cũ của luật này giữ nguyên, cộng ca chuỗi thành viên `ctx.`); bài cổng hồ sơ / tài khoản chạy cùng bảng.
  const ca = caTuKiemCong("chanGhiDonDaXoa");
  assert.ok(ca.length >= 11, "chống bài rỗng: bảng ca tự kiểm của bộ bắt cổng");
  for (const [than, ky, loi] of ca) assert.equal(thu(than), ky, `${loi}: ${than}`);
  assert.ok(MANG_MA_DON.test("/api/orders/:id/legs/:legId/short-notice") && MANG_MA_DON.test("/api/anh-ban-giao/don/:orderId") && MANG_MA_DON.test("/api/van-chuyen/chang/:legId/da-goi-bao"));
  assert.ok(!MANG_MA_DON.test("/api/orders") && !MANG_MA_DON.test("/api/ordersx/:idx"));
});
