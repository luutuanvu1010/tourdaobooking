// Kiểm toán bất biến (scripts/audit-invariants.mjs): chạy CHÍNH các câu SQL của script — lấy từ scripts/audit-checks.mjs, cùng một nguồn với lần chạy trên D1 —
// trên SQLite thật (node:sqlite) với schema dựng từ TOÀN BỘ migrations/*.sql. Trước đây các câu này chỉ được thử tay trên D1 tạm; ở đây R-DSP-1/2a/2b/3 có ca đỏ và ca xanh.
// Ngoài phạm vi: cơ chế gọi wrangler và mã thoát (1 = vi phạm, 2 = không chạy được, vd D1 chưa có bảng dsp_*) — do e2e (bước cuối của tests/e2e/run.mjs) kiểm.
import { test } from "node:test";
import assert from "node:assert/strict";
import { copyFileSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync, type SupportedValueType } from "node:sqlite";
import { demSietTheoTap } from "./modules/auth/repository.ts";
import { allowedFactors, isInternal } from "./modules/auth/mfa-rules.ts";
import { EXTERNAL_PERMISSIONS, PERMISSION_CODES } from "./shared/permissions.ts";
import { OWNER_COMPANY_ROLE } from "./shared/cong-ty-chu.ts";
import { vnToday } from "./shared/vn-date.ts";
import { GOC_CUA_QUYEN_XOA, ROLE_CODES, ROLES, vaiMoChoHoSoKhongTaiKhoan } from "./shared/roles.ts";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts — hàm gieo DÙNG CHUNG mốc giờ hẹn (ADR-0051)
import { gieoMocXep } from "../tests/audit/gieo-vc.mjs";
import { gieoLyDoHuy } from "../tests/audit/huy-don.mjs";
import { gieoDongTienKhop } from "../tests/audit/dong-tien.mjs";
import { gieoBanChup } from "../tests/audit/gieo-ban-chup.mjs";
import { CAU_GIEO_CAP_NGUOI_MUA_MOI } from "../tests/audit/gieo-cap-mua-moi.mjs";

interface Check {
  code: string;
  what: string;
  sql: string;
  level: "fail" | "warn-unless-strict" | "warn";
  mode?: "rows";
  note?: string;
  dem?: (rows: unknown[]) => number;
}
const { CHECKS, COT_N3_NHAT_KY, demViPham } = (await import(new URL("../scripts/audit-checks.mjs", import.meta.url).href)) as {
  CHECKS: Check[];
  COT_N3_NHAT_KY: Record<string, { kiem: string; chuanHoa?: boolean }>;
  demViPham: (c: Check, rows: unknown[]) => number;
};
// ADR-0185 Đ3 mục 1: câu đọc NGUYÊN VĂN của chủ — bài R-LC-1c và bài đối chiếu ba nơi (H4) chạy chính hằng này.
const { CAU_DOC_TAI_KHOAN } = (await import(new URL("../scripts/cau-doc-doi-tac-thieu-vai-tro.mjs", import.meta.url).href)) as { CAU_DOC_TAI_KHOAN: string };

const DIR = new URL("../migrations/", import.meta.url);
const FILES = readdirSync(DIR).filter((f) => f.endsWith(".sql")).sort();
const sqlText = (f: string): string => readFileSync(new URL(f, DIR), "utf8");

const T1 = "2026-09-21T01:00:00.000Z";
const T2 = "2026-09-21T02:00:00.000Z";
const T3 = "2026-09-21T03:00:00.000Z";
const T4 = "2026-09-21T04:00:00.000Z";
const T5 = "2026-09-21T05:00:00.000Z";

const one = (code: string): Check => {
  const found = CHECKS.filter((c) => c.code === code);
  assert.equal(found.length, 1, `phải có đúng một kiểm ${code}`);
  return found[0]!;
};
/** Số vi phạm của một kiểm — CÙNG hàm `demViPham` mà scripts/audit-invariants.mjs dùng (sổ đại lý đợt 2: kiểm có hàm đếm `dem`). */
function violations(db: DatabaseSync, check: Check): number {
  return demViPham(check, db.prepare(check.sql.replace(/\s+/g, " ").trim()).all());
}

/**
 * Schema đầy đủ + dữ liệu KHOẺ: một quản trị, bốn nhân viên (An còn quyền; Bình đã ngưng nhưng còn quyền SALES; Cửu còn hoạt động nhưng chỉ còn FIELD —
 * cấp hẹp, ĐỦ điều kiện làm người phụ trách từ ADR-0014 điều 6/Phase B, không còn là ca vi phạm; Lai còn SALES nhưng THÊM quyền Đối tác (PARTNER) —
 * tài khoản LAI, không đủ điều kiện dù còn SALES, ADR-0030 S20-5), một hồ sơ không có tài khoản (Xa). Tài khoản được tạo trước 0012 để backfill sinh
 * hồ sơ/quyền như production. Chưa đơn nào, chưa người phụ trách nào.
 */
function build(): DatabaseSync {
  // Rút lượt kiểm 25/11/2026: tệp này có ~170 lần build() và mỗi lần chạy lại toàn bộ migration (344 giây trên máy GitHub). Dựng MỘT lần mỗi tiến trình
  // (dungBuild, nguyên văn như trước), chép tệp mẫu cho mỗi lần gọi ⇒ mỗi CSDL vẫn là một bản riêng, cùng nội dung (cùng khuôn tests/audit/harness.mjs openDb).
  const tep = banSao();
  const db = new DatabaseSync(tep);
  db.exec("PRAGMA journal_mode = MEMORY; PRAGMA synchronous = OFF; PRAGMA foreign_keys = ON");
  rmSync(tep, { force: true }); // kết nối giữ tệp tới khi đóng; thư mục tạm không phình theo số lần build()
  return db;
}
let thuMucMau: string | null = null;
let soBanSao = 0;
function banSao(): string {
  if (!thuMucMau) {
    const thu = mkdtempSync(join(tmpdir(), "tourdao-audit-mau-"));
    process.on("exit", () => rmSync(thu, { recursive: true, force: true }));
    const goc = dungBuild();
    goc.exec(`VACUUM INTO '${join(thu, "mau.sqlite")}'`);
    goc.close();
    thuMucMau = thu;
  }
  const dich = join(thuMucMau, `db-${++soBanSao}.sqlite`);
  copyFileSync(join(thuMucMau, "mau.sqlite"), dich);
  return dich;
}
/** Dựng THẲNG từ migration (chậm) — chỉ để tạo tệp mẫu của build(), và cho bài khoá «bản sao = dựng thẳng» dưới. */
function dungBuild(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of FILES.filter((x) => x.slice(0, 4) <= "0011")) db.exec(sqlText(f));
  db.exec(`INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at) VALUES
    ('s-admin', 'Quản Trị Viên', '0901000001', 'x', 'admin', 1, '2026-09-01T00:00:00.000Z'),
    ('s-an', 'Nguyễn Văn An', '0901000002', 'x', 'sales', 1, '2026-09-01T00:00:00.000Z'),
    ('s-binh', 'Trần Thị Bình', '0901000003', 'x', 'sales', 0, '2026-09-01T00:00:00.000Z'),
    ('s-cuu', 'Lê Cẩm Cửu', '0901000004', 'x', 'sales', 1, '2026-09-01T00:00:00.000Z'),
    ('s-lai', 'Lâm Lai Đôi', '0901000005', 'x', 'sales', 1, '2026-09-01T00:00:00.000Z')`);
  for (const f of FILES.filter((x) => x.slice(0, 4) > "0011")) db.exec(sqlText(f));
  // Cửu mất quyền Bán hàng, chỉ còn Hướng dẫn viên (FIELD): cấp hẹp, đủ điều kiện làm người phụ trách (ADR-0014 điều 6) — không còn là ca vi phạm R-DSP-2a.
  // (valid_from_at của quyền backfill là giờ chạy migration nên đóng bằng chính giá trị đó, không dùng ngày cố định.)
  db.exec(`UPDATE stf_permission SET valid_to_at = valid_from_at WHERE staff_id = 's-cuu'`);
  db.exec(`INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at)
           SELECT 'stp-cuu-field', 's-cuu', 'FIELD', valid_from_at, created_at, updated_at FROM stf_permission WHERE staff_id = 's-cuu'`);
  // Lai: còn SALES (backfill) THÊM quyền Đối tác (PARTNER) — tài khoản LAI, không đủ điều kiện làm người phụ trách dù còn SALES (ADR-0030 S20-5).
  // ADR-0185 Đ2: trigger lc1c chỉ cho mở PARTNER khi hồ sơ mang vai trò đối tác — dựng hình dạng KIỂU CŨ bằng đường hợp lệ (cùng khuôn seedStaff của khung thử):
  // mở vai Công ty lữ hành, mở PARTNER, kết thúc vai đó. Tài khoản lai chỉ còn trong dữ liệu cũ (ADR-0083 1c).
  db.exec(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-lai-cu', 'pty-s-lai', 'TRAVEL_AGENCY', '2025-01-01', '${T1}', '${T1}')`);
  db.exec(`INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at)
           SELECT 'stp-lai-partner', 's-lai', 'PARTNER', valid_from_at, created_at, updated_at FROM stf_permission WHERE staff_id = 's-lai'`);
  db.exec(`UPDATE pty_party_role SET valid_to_date = '2025-01-01' WHERE id = 'r-lai-cu'`);
  db.exec(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('pty-xa', 'PERSON', 'Lê Văn Xa', 1, '${T1}', '${T1}')`);
  db.exec(`INSERT INTO pty_person (party_id, family_name, middle_name, given_name, created_at, updated_at) VALUES ('pty-xa', 'Lê', 'Văn', 'Xa', '${T1}', '${T1}')`);
  return db;
}

function addOrder(db: DatabaseSync, id: string, staffId = "s-an"): void {
  db.exec(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at)
           VALUES ('${id}', 'TD-${id}', '${staffId}', 'draft', 'K', '0900000009', '${T1}', '${T1}')`);
}

interface Row {
  id: string;
  order: string;
  party: string;
  from: string;
  to: string | null;
  kind?: string;
}
function addRow(db: DatabaseSync, r: Row): void {
  db.prepare(
    `INSERT INTO dsp_assignment (id, order_id, order_service_id, task_kind_code, party_id, status_code, valid_from_at, valid_to_at, created_at, updated_at)
     VALUES (?, ?, NULL, ?, ?, 'PENDING', ?, ?, ?, ?)`,
  ).run(r.id, r.order, r.kind ?? "HANDLE", r.party, r.from, r.to, r.from, r.from);
}

/** Đơn `o-<n>` của An có một người phụ trách đang mở là hồ sơ `party`. */
function withHandler(db: DatabaseSync, party: string, order = "o-1"): void {
  addOrder(db, order);
  addRow(db, { id: `h-${order}`, order, party, from: T1, to: null });
}

// ---------------------------------------------------------------------------------------------------------------------
test("build(): bản sao tệp mẫu = dựng thẳng từ migration (cùng schema, cùng dữ liệu, chỉ khác giờ tạo); hai bản sao độc lập nhau", () => {
  const dump = (db: DatabaseSync) => {
    const schema = db.prepare("SELECT type, name, sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY type, name").all();
    const duLieu = schema.filter((r) => r.type === "table").map((r) => [r.name, db.prepare(`SELECT * FROM "${String(r.name)}"`).all().map((x) => JSON.stringify(x).replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z/g, "<GIO>")).sort()]);
    return { schema, duLieu, fk: db.prepare("PRAGMA foreign_keys").get() };
  };
  const a = build();
  assert.deepEqual(dump(a), dump(dungBuild()));
  a.exec("DELETE FROM pty_person WHERE party_id = 'pty-xa'");
  assert.equal(build().prepare("SELECT count(*) AS n FROM pty_person WHERE party_id = 'pty-xa'").get()?.n, 1, "ghi vào bản này không được lọt sang bản khác");
});

test("danh sách kiểm: một nguồn duy nhất (script import scripts/audit-checks.mjs); R-DSP-2 tách 2a/2b; mức đúng như đã chốt", () => {
  const script = readFileSync(new URL("../scripts/audit-invariants.mjs", import.meta.url), "utf8");
  // Sổ đại lý đợt 2: script nạp ĐỘNG (`await import("./audit-checks.mjs")`, nạp hỏng ⇒ thoát 2) — vẫn một nguồn.
  assert.match(script, /(from |import\()"\.\/audit-checks\.mjs"/, "script phải lấy danh sách kiểm từ audit-checks.mjs");
  assert.doesNotMatch(script, /FROM dsp_assignment|FROM staff/i, "không được chép câu SQL vào script (test sẽ không kiểm đúng cái script chạy)");

  assert.deepEqual(
    CHECKS.filter((c) => c.code.startsWith("R-DSP")).map((c) => [c.code, c.level]),
    [["R-DSP-1", "fail"], ["R-DSP-2a", "warn-unless-strict"], ["R-DSP-2b", "warn"], ["R-DSP-3", "fail"], ["R-DSP-4", "warn-unless-strict"], ["R-DSP-5", "fail"], ["R-DSP-6", "warn-unless-strict"], ["R-DSP-7", "fail"], ["R-DSP-8", "fail"], ["R-DSP-9", "fail"], ["R-DSP-10", "warn"], ["R-DSP-11", "warn"], ["R-DSP-12", "fail"]],
    "2a (không tài khoản/mất quyền) đỏ khi --strict; 2b (tài khoản đã ngưng) chỉ cảnh báo; R-DSP-3 (chồng lấn) là vi phạm thật; R-DSP-4 (LC-8 mới) cảnh báo trước",
  );
  for (const c of CHECKS) {
    assert.ok(c.code && c.what && c.sql.trim(), `kiểm thiếu trường: ${JSON.stringify(c.code)}`);
    assert.ok(["fail", "warn-unless-strict", "warn"].includes(c.level), `${c.code}: mức lạ ${c.level}`);
  }
});

test("dữ liệu khoẻ: MỌI kiểm (N1 và dispatch) chạy được trên schema đầy đủ và cho 0 vi phạm — kể cả khi mọi đơn có người phụ trách hợp lệ", () => {
  const db = build();
  // ADR-0185 Đ3: tài khoản lai kiểu cũ s-lai (giữ Đối tác, hồ sơ không còn vai trò đối tác) ĐÚNG là vi phạm R-LC-1c — dữ liệu khoẻ là dữ liệu đã soát: đóng dòng Đối tác.
  db.exec("UPDATE stf_permission SET valid_to_at = valid_from_at WHERE staff_id = 's-lai' AND permission_type_code = 'PARTNER'");
  // ADR-0250 Đ1 (R-PRC-MM1): dữ liệu khoẻ có cấp và mức «mọi dịch vụ» cho loại «Khách lẻ» — như runbook (Kế toán gán ngay sau khi áp 0225); cùng câu gieo với khung thử và e2e.
  db.exec(CAU_GIEO_CAP_NGUOI_MUA_MOI);
  withHandler(db, "pty-s-an", "o-1");
  withHandler(db, "pty-s-admin", "o-2");
  assert.deepEqual(CHECKS.map((c) => [c.code, c.what, violations(db, c)]).filter((r) => r[2] !== 0), []);
});

// ---------------------------------------------------------------------------------------------------------------------
// R-DSP-1
// ---------------------------------------------------------------------------------------------------------------------
test("R-DSP-1: hai HANDLE đang mở cùng một đơn là vi phạm (chỉ xảy ra khi chỉ mục duy nhất một phần bị gỡ); đơn khác/PICKUP không tính", () => {
  const db = build();
  addOrder(db, "o-1");
  addOrder(db, "o-2");
  addRow(db, { id: "a", order: "o-1", party: "pty-s-an", from: T1, to: null });
  addRow(db, { id: "p1", order: "o-1", party: "pty-s-an", from: T1, to: null, kind: "PICKUP" });
  addRow(db, { id: "p2", order: "o-1", party: "pty-s-admin", from: T1, to: null, kind: "PICKUP" });
  addRow(db, { id: "b", order: "o-2", party: "pty-s-admin", from: T1, to: null });
  assert.equal(violations(db, one("R-DSP-1")), 0);
  assert.throws(() => addRow(db, { id: "c", order: "o-1", party: "pty-s-admin", from: T2, to: null }), /UNIQUE/, "chỉ mục duy nhất chặn từ gốc");
  db.exec("DROP INDEX dsp_assignment_handler_open_uq");
  addRow(db, { id: "c", order: "o-1", party: "pty-s-admin", from: T2, to: null });
  assert.equal(violations(db, one("R-DSP-1")), 1, "bỏ chỉ mục thì kiểm này là lưới cuối");
});

// ---------------------------------------------------------------------------------------------------------------------
// R-DSP-2a / 2b (tách từ R-DSP-2 cũ)
// ---------------------------------------------------------------------------------------------------------------------
test("R-DSP-2a/2b: hồ sơ không tài khoản hoặc mất hết quyền đủ điều kiện = 2a (đỏ khi --strict); tài khoản đã ngưng = 2b (chỉ cảnh báo); mỗi dòng đúng MỘT bên", () => {
  const cases: [string, string, number, number][] = [
    // [mô tả, hồ sơ người phụ trách, R-DSP-2a, R-DSP-2b]
    ["An: đang hoạt động, còn SALES", "pty-s-an", 0, 0],
    ["quản trị đang hoạt động", "pty-s-admin", 0, 0],
    ["Xa: hồ sơ không có tài khoản", "pty-xa", 1, 0],
    ["Cửu: còn hoạt động, chỉ còn FIELD — cấp hẹp vẫn đủ điều kiện (ADR-0014 điều 6)", "pty-s-cuu", 0, 0],
    ["Bình: tài khoản đã ngưng (quyền SALES còn mở)", "pty-s-binh", 0, 1],
    ["Lai: còn SALES nhưng THÊM quyền Đối tác (tài khoản lai) — không đủ điều kiện (ADR-0030 S20-5)", "pty-s-lai", 1, 0],
  ];
  for (const [what, party, a, b] of cases) {
    const db = build();
    withHandler(db, party);
    assert.deepEqual([violations(db, one("R-DSP-2a")), violations(db, one("R-DSP-2b"))], [a, b], what);
  }
  // Cửu đã ngưng (dù vẫn còn quyền FIELD) → 2b, không phải 2a (khác ca "mất hết quyền" ở dưới).
  const suspendedButEligible = build();
  suspendedButEligible.exec("UPDATE staff SET active = 0 WHERE id = 's-cuu'");
  withHandler(suspendedButEligible, "pty-s-cuu");
  assert.deepEqual([violations(suspendedButEligible, one("R-DSP-2a")), violations(suspendedButEligible, one("R-DSP-2b"))], [0, 1], "ngưng nhưng còn FIELD: chỉ 2b");
  // Một tài khoản đã ngưng VÀ mất hết quyền đủ điều kiện → chỉ 2a (không đếm hai lần).
  const db = build();
  db.exec("UPDATE staff SET active = 0 WHERE id = 's-cuu'");
  db.exec("UPDATE stf_permission SET valid_to_at = valid_from_at WHERE staff_id = 's-cuu' AND permission_type_code = 'FIELD'");
  withHandler(db, "pty-s-cuu");
  assert.deepEqual([violations(db, one("R-DSP-2a")), violations(db, one("R-DSP-2b"))], [1, 0], "ngưng + mất hết quyền: chỉ 2a");
  // Nhiều đơn: cộng dồn theo từng nhóm; dòng đã đóng và đơn không có người phụ trách không tính.
  const many = build();
  withHandler(many, "pty-xa", "o-1");
  withHandler(many, "pty-s-cuu", "o-2"); // FIELD, đang hoạt động: hợp lệ, không cộng vào 2a/2b nào
  withHandler(many, "pty-s-binh", "o-3");
  withHandler(many, "pty-s-an", "o-4");
  addOrder(many, "o-5"); // chưa có người phụ trách: hợp lệ
  addOrder(many, "o-6");
  addRow(many, { id: "closed", order: "o-6", party: "pty-xa", from: T1, to: T2 }); // đã đóng: lịch sử
  assert.deepEqual([violations(many, one("R-DSP-2a")), violations(many, one("R-DSP-2b"))], [1, 1]);
});

// ---------------------------------------------------------------------------------------------------------------------
// R-DSP-3
// ---------------------------------------------------------------------------------------------------------------------
/** Số cặp chồng lấn R-DSP-3 tìm thấy trên một tập dòng của đơn `o-1`. `dropIndex`: gỡ chỉ mục duy nhất để dựng được hai dòng cùng mở. */
function overlapCount(rows: [string, string | null, string?][], dropIndex = false): number {
  const db = build();
  addOrder(db, "o-1");
  if (dropIndex) db.exec("DROP INDEX dsp_assignment_handler_open_uq");
  rows.forEach(([from, to, kind], i) => addRow(db, { id: `r${i}`, order: "o-1", party: i % 2 === 0 ? "pty-s-an" : "pty-s-admin", from, to, kind }));
  return violations(db, one("R-DSP-3"));
}

test("R-DSP-3: đóng dòng cũ và mở dòng mới CÙNG một thời điểm là HỢP LỆ (đầu mút chạm nhau, khoảng nửa mở không chồng); chuỗi đổi qua lại cũng vậy", () => {
  assert.equal(overlapCount([[T1, T2], [T2, null]]), 0, "đổi một lần");
  assert.equal(overlapCount([[T1, T2], [T2, T3], [T3, null]]), 0, "đổi hai lần (An → Admin → An)");
  assert.equal(overlapCount([[T1, T2], [T2, T3], [T3, T4], [T4, T5], [T5, null]]), 0, "đổi nhiều lần");
  assert.equal(overlapCount([[T1, null]]), 0, "một dòng mở");
  assert.equal(overlapCount([]), 0, "không dòng nào");
  assert.equal(overlapCount([[T1, T2], [T3, null]]), 0, "có khoảng trống giữa hai người: không phải chồng lấn (đơn tạm không người phụ trách)");
  // Đổi người hai lần trong cùng một mili-giây (T2 = T2): dòng giữa có độ dài 0 nhưng không chồng với hàng xóm.
  assert.equal(overlapCount([[T1, T2], [T2, T2], [T2, null]]), 0, "dòng độ dài 0 ở đầu mút");
});

test("R-DSP-3: chồng lấn THẬT bị bắt — đóng/đóng, đóng/mở, bao trùm, trùng khít, hai dòng cùng mở, dòng độ dài 0 nằm giữa; đếm theo số CẶP", () => {
  assert.equal(overlapCount([[T1, T3], [T2, T4]]), 1, "hai khoảng đã đóng gối lên nhau");
  assert.equal(overlapCount([[T1, T3], [T2, null]]), 1, "dòng mở bắt đầu TRƯỚC khi dòng cũ đóng");
  assert.equal(overlapCount([[T1, T4], [T2, T3]]), 1, "một khoảng nằm trọn trong khoảng kia");
  assert.equal(overlapCount([[T1, T2], [T1, T2]]), 1, "trùng khít");
  assert.equal(overlapCount([[T1, T4], [T2, T2]]), 1, "dòng độ dài 0 nằm GIỮA khoảng của người khác");
  assert.equal(overlapCount([[T1, null], [T2, null]], true), 1, "hai dòng cùng mở (chỉ mục duy nhất bị gỡ) — R-DSP-3 cũng bắt, cạnh R-DSP-1");
  assert.equal(overlapCount([[T1, T5], [T2, T5], [T3, T5]]), 3, "ba dòng gối nhau = ba cặp");
});

test("R-DSP-3: chỉ xét HANDLE cùng một đơn — việc khác (PICKUP) và đơn khác không liên quan", () => {
  assert.equal(overlapCount([[T1, null, "PICKUP"], [T1, null, "PICKUP"]]), 0, "nhiều việc đón cùng mở là hợp lệ");
  assert.equal(overlapCount([[T1, null, "HANDLE"], [T1, null, "PICKUP"]]), 0, "HANDLE không chồng với việc khác loại");

  const db = build();
  addOrder(db, "o-1");
  addOrder(db, "o-2");
  addRow(db, { id: "x", order: "o-1", party: "pty-s-an", from: T1, to: null });
  addRow(db, { id: "y", order: "o-2", party: "pty-s-admin", from: T1, to: null });
  assert.equal(violations(db, one("R-DSP-3")), 0, "hai đơn khác nhau cùng khoảng thời gian: đúng");
});

test("R-DSP-3: dữ liệu do CHÍNH luồng đổi người sinh ra (đóng + mở cùng thời điểm, nhiều lần) không bị kiểm này báo", () => {
  const db = build();
  withHandler(db, "pty-s-an");
  let party = "pty-s-admin";
  for (const at of [T2, T3, T4, T5]) {
    db.exec("BEGIN");
    db.prepare("UPDATE dsp_assignment SET valid_to_at = max(?, valid_from_at) WHERE order_id = 'o-1' AND task_kind_code = 'HANDLE' AND valid_to_at IS NULL").run(at);
    addRow(db, { id: `h-${at}`, order: "o-1", party, from: at, to: null });
    db.exec("COMMIT");
    party = party === "pty-s-admin" ? "pty-s-an" : "pty-s-admin";
  }
  assert.equal(violations(db, one("R-DSP-3")), 0);
  assert.equal(violations(db, one("R-DSP-1")), 0);
});

// ---------------------------------------------------------------------------------------------------------------------
// R-ORD-4 (ADR-0014 điều 6, Phase B — lưới thứ hai cho khoá lạc quan của insertMoneyAdjustment)
// ---------------------------------------------------------------------------------------------------------------------
function addAdjustment(db: DatabaseSync, id: string, order: string, seq: number): void {
  db.prepare(
    `INSERT INTO order_money_adjustment (id, order_id, seq, before_json, after_json, subtotal_before, subtotal_after) VALUES (?, ?, ?, '[]', '[]', 0, 0)`,
  ).run(id, order, seq);
}

test("R-ORD-4: seq liên tục từ 1 theo từng đơn là hợp lệ; nhiều đơn không ảnh hưởng nhau", () => {
  const db = build();
  addOrder(db, "o-1");
  addOrder(db, "o-2");
  addAdjustment(db, "a1", "o-1", 1);
  addAdjustment(db, "a2", "o-1", 2);
  addAdjustment(db, "a3", "o-1", 3);
  addAdjustment(db, "a4", "o-2", 1); // đơn khác, seq lại bắt đầu từ 1 — không tính chung với o-1
  assert.equal(violations(db, one("R-ORD-4")), 0);
});

test("R-ORD-4: nhảy cóc (thiếu một seq ở giữa) là vi phạm — mọi dòng SAU chỗ hụt đều bị tính (không chỉ dòng gây ra)", () => {
  const db = build();
  addOrder(db, "o-1");
  addAdjustment(db, "a1", "o-1", 1);
  addAdjustment(db, "a2", "o-1", 3); // thiếu seq=2
  assert.equal(violations(db, one("R-ORD-4")), 1, "chỉ một dòng (a2, seq=3 ≠ rn=2) lệch — a1 (seq=1=rn=1) vẫn đúng");
});

test("R-ORD-4: đơn chưa có điều chỉnh nào (không có dòng) không bị tính là vi phạm", () => {
  const db = build();
  addOrder(db, "o-1");
  assert.equal(violations(db, one("R-ORD-4")), 0);
});

// ---------------------------------------------------------------------------------------------------------------------
// R-ORD-5 (Đợt E — lưới thứ hai cho "after_json của điều chỉnh gần nhất liệt kê ĐÚNG tập dịch vụ từ danh mục của đơn", cùng tinh thần R-ORD-4:
// lớp ứng dụng (parseMoneyEditInput) đã ép bất biến này lúc GHI, đây là kiểm dữ liệu cho trường hợp một đường ghi khác lỡ bỏ qua nó).
// ---------------------------------------------------------------------------------------------------------------------
function addService(db: DatabaseSync, s: { id: string; orderId: string; catalogCode?: string | null; sortOrder?: number }): void {
  db.prepare(`INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult) VALUES (?, ?, ?, ?, 'Dịch vụ', 'perPax', 1)`)
    .run(s.id, s.orderId, s.sortOrder ?? 0, s.catalogCode ?? null);
}
function addAdjustmentAfter(db: DatabaseSync, o: { id: string; orderId: string; seq: number; after: { serviceId: string; pax?: object }[] }): void {
  db.prepare(`INSERT INTO order_money_adjustment (id, order_id, seq, before_json, after_json, subtotal_before, subtotal_after) VALUES (?, ?, ?, '[]', ?, 0, 0)`)
    .run(o.id, o.orderId, o.seq, JSON.stringify(o.after));
}

test("R-ORD-5: after_json liệt kê ĐÚNG tập dịch vụ từ danh mục của đơn → hợp lệ (dịch vụ nhập tay không cần liệt kê)", () => {
  const db = build();
  addOrder(db, "o-1");
  addService(db, { id: "sv1", orderId: "o-1", catalogCode: "ZH1" });
  addService(db, { id: "sv-manual", orderId: "o-1", catalogCode: null }); // nhập tay — KHÔNG cần có trong after_json
  addAdjustmentAfter(db, { id: "a1", orderId: "o-1", seq: 1, after: [{ serviceId: "sv1", pax: { adult: 2, child: 0, senior: 0, infant: 0 } }] });
  assert.equal(violations(db, one("R-ORD-5")), 0);
});

test("R-ORD-5: after_json THIẾU một dịch vụ từ danh mục của đơn → vi phạm (chính loại lỗi Đợt E, do dữ liệu hỏng thay vì do mã đọc sai)", () => {
  const db = build();
  addOrder(db, "o-1");
  addService(db, { id: "sv1", orderId: "o-1", catalogCode: "ZH1" });
  addService(db, { id: "sv2", orderId: "o-1", catalogCode: "ZH2" });
  addAdjustmentAfter(db, { id: "a1", orderId: "o-1", seq: 1, after: [{ serviceId: "sv1", pax: { adult: 2, child: 0, senior: 0, infant: 0 } }] }); // thiếu sv2
  assert.equal(violations(db, one("R-ORD-5")), 1);
});

test("R-ORD-5: after_json THỪA một serviceId không thuộc dịch vụ-từ-danh-mục của đơn (id lạ, hoặc trỏ nhầm dịch vụ nhập tay) → vi phạm", () => {
  const db = build();
  addOrder(db, "o-1");
  addService(db, { id: "sv1", orderId: "o-1", catalogCode: "ZH1" });
  addAdjustmentAfter(db, { id: "a1", orderId: "o-1", seq: 1, after: [{ serviceId: "sv1", pax: {} }, { serviceId: "sv-la", pax: {} }] });
  assert.equal(violations(db, one("R-ORD-5")), 1);
});

// Đợt E task 7 — SIẾT R-ORD-5: bản đếm-số-lượng-suông trước đây (chỉ so SỐ LƯỢNG phần tử với số dịch vụ danh mục của đơn) bỏ lọt ca "TRÙNG một
// serviceId, LẤP CHỖ một dịch vụ khác đang thiếu" — đúng SỐ LƯỢNG (2 phần tử, đơn có 2 dịch vụ danh mục) nên không bị bắt là THIẾU hay THỪA, dù
// sv2 hoàn toàn không được nhắc tới. Không tăng rủi ro báo oan: `parseMoneyEditInput` đã chặn trùng khi GHI (thân yêu cầu không cho liệt kê hai
// lần), nên chỉ dữ liệu hỏng NGOÀI TẦM KIỂM mới tạo ra được ca này — không có đường ghi hợp lệ nào tự nhiên trùng serviceId.
test("R-ORD-5: after_json TRÙNG một serviceId (lấp chỗ một dịch vụ khác đang THIẾU) → vi phạm — đúng SỐ LƯỢNG phần tử nhưng có trùng, không phải mỗi dịch vụ một phần tử", () => {
  const db = build();
  addOrder(db, "o-1");
  addService(db, { id: "sv1", orderId: "o-1", catalogCode: "ZH1" });
  addService(db, { id: "sv2", orderId: "o-1", catalogCode: "ZH2" });
  addAdjustmentAfter(db, { id: "a1", orderId: "o-1", seq: 1, after: [{ serviceId: "sv1", pax: {} }, { serviceId: "sv1", pax: {} }] }); // 2 phần tử = 2 dịch vụ danh mục, nhưng CẢ HAI là sv1 — sv2 vắng mặt
  assert.equal(violations(db, one("R-ORD-5")), 1);
});

test("R-ORD-5: chỉ xét dòng điều chỉnh GẦN NHẤT của mỗi đơn — dòng cũ hỏng đã bị ghi đè bởi dòng mới đúng thì KHÔNG tính", () => {
  const db = build();
  addOrder(db, "o-1");
  addService(db, { id: "sv1", orderId: "o-1", catalogCode: "ZH1" });
  addAdjustmentAfter(db, { id: "a1", orderId: "o-1", seq: 1, after: [] }); // seq=1 hỏng (thiếu sv1) — đã cũ, không còn là dòng gần nhất
  addAdjustmentAfter(db, { id: "a2", orderId: "o-1", seq: 2, after: [{ serviceId: "sv1", pax: {} }] }); // seq=2 đúng, gần nhất
  assert.equal(violations(db, one("R-ORD-5")), 0, "chỉ dòng gần nhất được xét, không cộng dồn lỗi của các dòng cũ");
});

test("R-ORD-5: đơn chưa có điều chỉnh nào không bị tính là vi phạm", () => {
  const db = build();
  addOrder(db, "o-1");
  addService(db, { id: "sv1", orderId: "o-1", catalogCode: "ZH1" });
  assert.equal(violations(db, one("R-ORD-5")), 0);
});

// ---------------------------------------------------------------------------------------------------------------------
// R-ORD-5 — Lỗi 3 (kiểm độc lập Đợt E vòng 2): after_json HỎNG NẶNG (không phải JSON hợp lệ, hoặc JSON hợp lệ nhưng không phải mảng) từng làm
// `json_each`/`json_extract` NÉM LỖI THẬT ở tầng SQL — vì audit-invariants.mjs gộp MỌI kiểm vào MỘT lệnh `wrangler d1 execute`, một dòng hỏng như
// vậy làm CẢ ĐỢT rà soát thoát mã 2 ("không chạy được"), khoảng 30 quy tắc khác KHÔNG được kiểm. Test này chứng minh bằng CHÍNH câu SQL của kiểm
// (`violations()`, giống hệt cách audit-invariants.mjs đọc kết quả) — không ném lỗi, và TRẢ ĐÚNG 1 vi phạm cho đơn có dòng hỏng.
// ---------------------------------------------------------------------------------------------------------------------
function addAdjustmentAfterRaw(db: DatabaseSync, o: { id: string; orderId: string; seq: number; afterJson: string }): void {
  db.prepare(`INSERT INTO order_money_adjustment (id, order_id, seq, before_json, after_json, subtotal_before, subtotal_after) VALUES (?, ?, ?, '[]', ?, 0, 0)`).run(
    o.id, o.orderId, o.seq, o.afterJson,
  );
}

test("R-ORD-5: after_json KHÔNG PHẢI JSON hợp lệ (cú pháp hỏng) → 1 vi phạm, KHÔNG ném lỗi SQL (Lỗi 3 độc lập — trước bản sửa này làm CẢ ĐỢT rà soát thoát mã 2)", () => {
  const db = build();
  addOrder(db, "o-1");
  addService(db, { id: "sv1", orderId: "o-1", catalogCode: "ZH1" });
  addAdjustmentAfterRaw(db, { id: "a1", orderId: "o-1", seq: 1, afterJson: "{không phải json" });
  assert.doesNotThrow(() => violations(db, one("R-ORD-5")));
  assert.equal(violations(db, one("R-ORD-5")), 1);
});

test("R-ORD-5: after_json là JSON hợp lệ nhưng KHÔNG PHẢI mảng (object) → 1 vi phạm, không ném lỗi", () => {
  const db = build();
  addOrder(db, "o-1");
  addService(db, { id: "sv1", orderId: "o-1", catalogCode: "ZH1" });
  addAdjustmentAfterRaw(db, { id: "a1", orderId: "o-1", seq: 1, afterJson: JSON.stringify({ sv1: { adult: 2 } }) });
  assert.equal(violations(db, one("R-ORD-5")), 1);
});

test("R-ORD-5: dòng KHÁC của MỘT đơn khác (khoẻ) vẫn kiểm ĐÚNG khi có một đơn có after_json hỏng nặng ở đơn kia — cô lập theo từng đơn", () => {
  const db = build();
  addOrder(db, "o-broken");
  addService(db, { id: "sv-broken", orderId: "o-broken", catalogCode: "ZH1" });
  addAdjustmentAfterRaw(db, { id: "a-broken", orderId: "o-broken", seq: 1, afterJson: "hỏng nặng không phải JSON" });

  addOrder(db, "o-healthy");
  addService(db, { id: "sv-healthy", orderId: "o-healthy", catalogCode: "ZH2" });
  addAdjustmentAfter(db, { id: "a-healthy", orderId: "o-healthy", seq: 1, after: [{ serviceId: "sv-healthy", pax: { adult: 2, child: 0, senior: 0, infant: 0 } }] });

  assert.equal(violations(db, one("R-ORD-5")), 1, "đúng MỘT vi phạm (đơn hỏng), đơn khoẻ không bị cuốn theo");
});

// ---------------------------------------------------------------------------------------------------------------------
// R-ORD-6a/6b (Đợt E task 9 — kiểm độc lập chỉ ra "còn cửa cho lần thứ NĂM": mọi khẳng định e2e D1–D6 cũ đo BỀ MẶT ĐỌC, đã ngừng tin cột
// subtotal_before/subtotal_after từ Task 7, nên một đột biến làm NƠI GHI hồi quy về đúng lỗi cũ không còn cổng dữ liệu nào bắt được). Hai kiểm
// này CHỦ Ý chỉ so hai con số ĐÃ LƯU với nhau (orders.subtotal, và chuỗi subtotal_after→subtotal_before giữa hai dòng liên tiếp) — KHÔNG tính lại
// effectiveSubtotal bằng SQL (tránh tạo bản sao thứ hai của chính hàm đó — xem chú thích đầy đủ ở scripts/audit-checks.mjs). Mức "warn" — không
// "fail" — vì tính năng sửa tiền đã sống trên production TỪ TRƯỚC bản vá Task 7 (xem lý do đầy đủ ở audit-checks.mjs): các test dưới đây kiểm
// ĐÚNG câu SQL, không kiểm mức (đã có test riêng "danh sách kiểm" ở đầu tệp này quét mọi mã bắt đầu bằng R-ORD nếu cần mở rộng).
// ---------------------------------------------------------------------------------------------------------------------
/** Đơn có `subtotal` (và `total`/`remaining_amount` khớp — trigger `orders_money_insert` ép) tự chọn, KHÔNG cọc/giảm giá (để subtotal = total = remaining_amount, đơn giản cho test). */
function addOrderWithSubtotal(db: DatabaseSync, id: string, subtotal: number, staffId = "s-an"): void {
  db.exec(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, created_at, updated_at)
           VALUES ('${id}', 'TD-${id}', '${staffId}', 'draft', 'K', '0900000009', ${subtotal}, ${subtotal}, ${subtotal}, '${T1}', '${T1}')`);
}
function addAdjustmentMoney(db: DatabaseSync, o: { id: string; orderId: string; seq: number; before: number; after: number }): void {
  db.prepare(`INSERT INTO order_money_adjustment (id, order_id, seq, before_json, after_json, subtotal_before, subtotal_after) VALUES (?, ?, ?, '[]', '[]', ?, ?)`).run(
    o.id, o.orderId, o.seq, o.before, o.after,
  );
}

test("R-ORD-6a/6b: đúng hai kiểm, mức warn (lý do đầy đủ ở scripts/audit-checks.mjs: tính năng đã sống trên production trước bản vá Task 7, bảng chỉ-thêm — không tự nâng lên fail được)", () => {
  assert.equal(one("R-ORD-6a").level, "warn");
  assert.equal(one("R-ORD-6b").level, "warn");
});

test("R-ORD-6a: dòng ĐẦU TIÊN (seq=1) có subtotal_before khớp orders.subtotal → hợp lệ", () => {
  const db = build();
  addOrderWithSubtotal(db, "o-1", 800000);
  addAdjustmentMoney(db, { id: "a1", orderId: "o-1", seq: 1, before: 800000, after: 1100000 });
  assert.equal(violations(db, one("R-ORD-6a")), 0);
});

test("R-ORD-6a: dòng ĐẦU TIÊN có subtotal_before LỆCH orders.subtotal → vi phạm — ĐÚNG ca lỗi Task 7 (nơi ghi hồi quy, bỏ sót dịch vụ nhập tay: orders.subtotal=800.000 nhưng subtotal_before lưu thiếu 600.000)", () => {
  const db = build();
  addOrderWithSubtotal(db, "o-1", 800000);
  addAdjustmentMoney(db, { id: "a1", orderId: "o-1", seq: 1, before: 600000, after: 900000 }); // đúng số nơi ghi cũ (lỗi) sẽ lưu cho D3 (Task 7)
  assert.equal(violations(db, one("R-ORD-6a")), 1);
});

test("R-ORD-6a: chỉ xét dòng seq=1 — dòng seq=2 lệch orders.subtotal KHÔNG bị 6a tính (đó là việc của 6b, so với dòng trước, không so với orders.subtotal)", () => {
  const db = build();
  addOrderWithSubtotal(db, "o-1", 800000);
  addAdjustmentMoney(db, { id: "a1", orderId: "o-1", seq: 1, before: 800000, after: 1100000 });
  addAdjustmentMoney(db, { id: "a2", orderId: "o-1", seq: 2, before: 999999, after: 1200000 }); // before của seq=2 KHÁC orders.subtotal — không phải việc của 6a
  assert.equal(violations(db, one("R-ORD-6a")), 0, "6a chỉ xét seq=1; seq=2 sai (999999 ≠ subtotal_after của seq=1 = 1100000) là việc của 6b");
});

test("R-ORD-6a: đơn CHƯA có điều chỉnh nào (không có dòng seq=1) không bị tính là vi phạm", () => {
  const db = build();
  addOrderWithSubtotal(db, "o-1", 800000);
  assert.equal(violations(db, one("R-ORD-6a")), 0);
});

test("R-ORD-6a: nhiều đơn — một đơn lệch, một đơn khoẻ → đúng 1 vi phạm, đơn khoẻ không bị cuốn theo", () => {
  const db = build();
  addOrderWithSubtotal(db, "o-broken", 800000);
  addAdjustmentMoney(db, { id: "a-broken", orderId: "o-broken", seq: 1, before: 600000, after: 900000 });
  addOrderWithSubtotal(db, "o-healthy", 200000);
  addAdjustmentMoney(db, { id: "a-healthy", orderId: "o-healthy", seq: 1, before: 200000, after: 200000 });
  assert.equal(violations(db, one("R-ORD-6a")), 1);
});

test("R-ORD-6a: đơn ĐÃ HUỶ (status cancelled) vẫn kiểm bình thường — orders.subtotal đứng yên, không phải trường hợp đặc biệt", () => {
  const db = build();
  addOrderWithSubtotal(db, "o-1", 200000);
  gieoLyDoHuy(db, "o-1");
  db.exec(`UPDATE orders SET status = 'cancelled' WHERE id = 'o-1'`); // draft → cancelled là chuyển hợp lệ (0017), không cần qua 'confirmed'
  addAdjustmentMoney(db, { id: "a1", orderId: "o-1", seq: 1, before: 200000, after: 200000 });
  assert.equal(violations(db, one("R-ORD-6a")), 0, "huỷ đơn không đụng orders.subtotal — vẫn khớp bình thường");
});

test("R-ORD-6b: dòng SAU (seq=2) có subtotal_before khớp subtotal_after của dòng NGAY TRƯỚC (seq=1) → hợp lệ", () => {
  const db = build();
  addOrderWithSubtotal(db, "o-1", 800000);
  addAdjustmentMoney(db, { id: "a1", orderId: "o-1", seq: 1, before: 800000, after: 1100000 });
  addAdjustmentMoney(db, { id: "a2", orderId: "o-1", seq: 2, before: 1100000, after: 1400000 });
  assert.equal(violations(db, one("R-ORD-6b")), 0);
});

test("R-ORD-6b: dòng SAU có subtotal_before LỆCH subtotal_after của dòng trước → vi phạm — chuỗi tiền đứt quãng", () => {
  const db = build();
  addOrderWithSubtotal(db, "o-1", 800000);
  addAdjustmentMoney(db, { id: "a1", orderId: "o-1", seq: 1, before: 800000, after: 1100000 });
  addAdjustmentMoney(db, { id: "a2", orderId: "o-1", seq: 2, before: 900000, after: 1400000 }); // 900.000 ≠ 1.100.000 (subtotal_after của seq=1)
  assert.equal(violations(db, one("R-ORD-6b")), 1);
});

test("R-ORD-6b: chuỗi BA dòng, chỉ MỘT mắt xích đứt (seq2→seq3) → đúng 1 vi phạm, mắt xích đúng (seq1→seq2) không bị tính", () => {
  const db = build();
  addOrderWithSubtotal(db, "o-1", 800000);
  addAdjustmentMoney(db, { id: "a1", orderId: "o-1", seq: 1, before: 800000, after: 1100000 });
  addAdjustmentMoney(db, { id: "a2", orderId: "o-1", seq: 2, before: 1100000, after: 1400000 }); // khớp seq=1 — mắt xích lành
  addAdjustmentMoney(db, { id: "a3", orderId: "o-1", seq: 3, before: 1500000, after: 1600000 }); // 1.500.000 ≠ 1.400.000 (subtotal_after của seq=2) — đứt
  assert.equal(violations(db, one("R-ORD-6b")), 1);
});

test("R-ORD-6b: đơn chỉ có MỘT dòng (seq=1, không có dòng trước) không bị tính là vi phạm", () => {
  const db = build();
  addOrderWithSubtotal(db, "o-1", 800000);
  addAdjustmentMoney(db, { id: "a1", orderId: "o-1", seq: 1, before: 800000, after: 1100000 });
  assert.equal(violations(db, one("R-ORD-6b")), 0);
});

test("R-ORD-6b: nhiều đơn — seq đánh số lại từ 1 ở mỗi đơn, KHÔNG bắt cặp nhầm giữa hai đơn khác nhau", () => {
  const db = build();
  addOrderWithSubtotal(db, "o-1", 800000);
  addAdjustmentMoney(db, { id: "a1", orderId: "o-1", seq: 1, before: 800000, after: 1100000 });
  addOrderWithSubtotal(db, "o-2", 500000);
  addAdjustmentMoney(db, { id: "a2", orderId: "o-2", seq: 1, before: 500000, after: 700000 }); // seq=1 của o-2, KHÔNG được ghép với seq=1 của o-1 (prev.seq = a.seq - 1 CÙNG order_id)
  assert.equal(violations(db, one("R-ORD-6b")), 0, "hai đơn khác nhau, mỗi đơn tự seq=1 riêng — không có 'dòng trước' nào để so, không phải vi phạm");
});

// ---------------------------------------------------------------------------------------------------------------------
// R-AUT-1 (ADR-0016 điều 6/8 — lưới dữ liệu cho "tài khoản đã ngưng không còn Face ID hiệu lực"). Đỏ trên D1 thật là LỖI THẬT, không nới kiểm.
// Đường API ngưng tài khoản gỡ passkey trong cùng lô ghi (8b — test ở src/modules/accounts/patch-staff.test.ts), nên chỉ dữ liệu lọt lưới mới đỏ.
// ---------------------------------------------------------------------------------------------------------------------
function addPasskey(db: DatabaseSync, o: { id: string; staffId: string; from?: string; to?: string | null }): void {
  const from = o.from ?? T1;
  db.prepare(
    `INSERT INTO aut_passkey (id, staff_id, credential_id, public_key, algorithm, user_handle, sign_count, label, last_used_at, valid_from_at, valid_to_at, created_at, updated_at)
     VALUES (?, ?, ?, 'pubkey-spki-der-base64url', -7, ?, 0, 'Máy thử', NULL, ?, ?, ?, ?)`,
  ).run(o.id, o.staffId, `${o.id}-credential-0000000000`, `${o.id}-userhandle-00000000`, from, o.to ?? null, from, from);
}

test("R-AUT-1: đúng một kiểm, mức fail (dữ liệu KHÔNG được gỡ passkey khi ngưng tài khoản — lưới, không phải đường chặn đăng nhập)", () => {
  assert.equal(one("R-AUT-1").level, "fail");
});

test("R-AUT-1: Face ID còn hiệu lực (valid_to_at NULL) của tài khoản đã ngưng (active = 0) là vi phạm", () => {
  const db = build();
  addPasskey(db, { id: "pk-binh", staffId: "s-binh" }); // s-binh: active = 0 trong build()
  assert.equal(violations(db, one("R-AUT-1")), 1);
});

test("R-AUT-1: Face ID đã gỡ (valid_to_at có giá trị) của tài khoản đã ngưng KHÔNG tính là vi phạm", () => {
  const db = build();
  addPasskey(db, { id: "pk-binh", staffId: "s-binh", to: T2 });
  assert.equal(violations(db, one("R-AUT-1")), 0);
});

test("R-AUT-1: Face ID còn hiệu lực của tài khoản ĐANG hoạt động KHÔNG tính là vi phạm", () => {
  const db = build();
  addPasskey(db, { id: "pk-an", staffId: "s-an" }); // s-an: active = 1 trong build()
  assert.equal(violations(db, one("R-AUT-1")), 0);
});

// ---------------------------------------------------------------------------------------------------------------------
// R-AUT-SESSION-1/2 (ADR-0075): lưới dữ liệu của sổ phiên. SESSION-1 không thể đỏ khi còn chỉ mục `aut_session_one_live` ⇒ ca đỏ phải bỏ chỉ mục trước.
// ---------------------------------------------------------------------------------------------------------------------
const XA = "2099-01-01T00:00:00.000Z"; // hạn còn xa (phiên còn hạn)
function addSession(db: DatabaseSync, o: { id: string; staffId: string; single?: 0 | 1; expires?: string; ended?: boolean }): void {
  db.prepare(
    `INSERT INTO aut_session (id, staff_id, method, single, device_label, created_at, last_seen_at, expires_at, ended_at, end_reason, updated_at)
     VALUES (?, ?, 'PIN', ?, 'Máy thử', ?, ?, ?, ?, ?, ?)`,
  ).run(o.id, o.staffId, o.single ?? 1, T1, T1, o.expires ?? XA, o.ended ? T2 : null, o.ended ? "dang_xuat" : null, T1);
}

test("R-AUT-SESSION-1/2: đúng một kiểm mỗi mã, mức fail", () => {
  assert.equal(one("R-AUT-SESSION-1").level, "fail");
  assert.equal(one("R-AUT-SESSION-2").level, "fail");
});

test("R-AUT-SESSION-1: hai phiên sống single = 1 cùng tài khoản (chỉ mục đã mất) là MỘT vi phạm", () => {
  const db = build();
  db.exec("DROP INDEX aut_session_one_live");
  addSession(db, { id: "ss-1", staffId: "s-an" });
  addSession(db, { id: "ss-2", staffId: "s-an" });
  addSession(db, { id: "ss-3", staffId: "s-an" });
  assert.equal(violations(db, one("R-AUT-SESSION-1")), 1, "đếm theo tài khoản, không theo dòng");
});

test("R-AUT-SESSION-1: phiên đã kết thúc, phiên quá hạn, phiên miễn (single = 0) không tính", () => {
  const db = build();
  db.exec("DROP INDEX aut_session_one_live");
  addSession(db, { id: "ss-1", staffId: "s-an" });
  addSession(db, { id: "ss-2", staffId: "s-an", ended: true });
  addSession(db, { id: "ss-3", staffId: "s-an", expires: T2 });
  addSession(db, { id: "ss-4", staffId: "s-admin", single: 0 });
  addSession(db, { id: "ss-5", staffId: "s-admin", single: 0 });
  assert.equal(violations(db, one("R-AUT-SESSION-1")), 0);
});

test("R-AUT-SESSION-2: phiên chưa kết thúc của tài khoản đã ngưng là vi phạm — kể cả phiên đã quá hạn", () => {
  const db = build();
  addSession(db, { id: "ss-binh", staffId: "s-binh" }); // s-binh: active = 0 trong build()
  assert.equal(violations(db, one("R-AUT-SESSION-2")), 1);
  db.exec("UPDATE aut_session SET expires_at = '2026-09-21T02:00:00.000Z' WHERE id = 'ss-binh'");
  assert.equal(violations(db, one("R-AUT-SESSION-2")), 1, "lô ngưng kết thúc mọi dòng chưa kết thúc, không lọc hạn");
});

test("R-AUT-SESSION-2: phiên đã kết thúc của tài khoản ngưng, phiên sống của tài khoản đang hoạt động không tính", () => {
  const db = build();
  addSession(db, { id: "ss-binh", staffId: "s-binh", ended: true });
  addSession(db, { id: "ss-an", staffId: "s-an" });
  assert.equal(violations(db, one("R-AUT-SESSION-2")), 0);
});

test("R-AUT-SESSION-3 (ADR-0085 điều 8): mức warn (không đỏ ở --strict — khe đăng nhập chạy đua đã biết)", () => {
  assert.equal(one("R-AUT-SESSION-3").level, "warn");
});

/** build() có s-admin (ADMIN), s-an (SALES), s-lai (SALES + PARTNER), s-cuu (FIELD) đang hoạt động. Chính sách: Đối tác = Nhiều máy; s-admin thêm Toàn quyền. */
function buildChinhSach(): DatabaseSync {
  const db = build();
  db.exec(`INSERT INTO aut_session_policy (id, permission_code, multi, valid_from_at, created_at, updated_at) VALUES ('pol-partner', 'PARTNER', 1, '${T1}', '${T1}', '${T1}')`);
  db.exec(`INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES ('stp-admin-sa', 's-admin', 'SUPER_ADMIN', '${T1}', '${T1}', '${T1}')`);
  addSession(db, { id: "an-1", staffId: "s-an", single: 0 }); // đăng nhập chạy đua lúc chính sách cũ → vi phạm
  addSession(db, { id: "an-2", staffId: "s-an", single: 0 });
  addSession(db, { id: "lai-1", staffId: "s-lai", single: 0 }); // một quyền (Đối tác) Nhiều máy → không
  addSession(db, { id: "lai-2", staffId: "s-lai", single: 0 });
  addSession(db, { id: "ad-1", staffId: "s-admin", single: 0 }); // Toàn quyền → không
  addSession(db, { id: "ad-2", staffId: "s-admin", single: 0 });
  addSession(db, { id: "cuu-1", staffId: "s-cuu", single: 0 }); // một phiên sống + một phiên quá hạn → không
  addSession(db, { id: "cuu-2", staffId: "s-cuu", single: 0, expires: T2 });
  return db;
}

test("R-AUT-SESSION-3: tài khoản theo chính sách HIỆN HÀNH là một máy mà có > 1 phiên sống còn hạn là MỘT vi phạm; nhiều máy (chính sách / Toàn quyền), phiên quá hạn không tính", () => {
  assert.equal(violations(buildChinhSach(), one("R-AUT-SESSION-3")), 1, "chỉ s-an; đếm theo tài khoản");
});

test("R-AUT-SESSION-3 đếm cùng tập tài khoản với xem trước khi tập Nhiều máy = chính sách hiện hành (cùng mẩu điều kiện SQL)", async () => {
  const db = buildChinhSach();
  const d1 = { prepare: (sql: string) => ({ bind: (...a: SupportedValueType[]) => ({ first: async () => ({ ...db.prepare(sql).get(...a) }) }) }) } as unknown as D1Database;
  const xemTruoc = await demSietTheoTap(d1, ["PARTNER"], new Date().toISOString());
  assert.equal(xemTruoc.soNguoi, violations(db, one("R-AUT-SESSION-3")));
});

// ---------------------------------------------------------------------------------------------------------------------
// R-AUT-MFA-1/2/3 (ADR-0074, kế hoạch Phần B Task 8): lưới dữ liệu của bảo mật hai lớp. Đường API giữ cả ba (ân hạn khi tạo/kích hoạt lại/lên nội bộ,
// cửa sổ 24 giờ khi tắt lớp hai; chỉ mục aut_mfa_factor_one_live; lô ngưng thu hồi máy tin) — chỉ dữ liệu sửa tay / chỉ mục mất mới đỏ.
// ---------------------------------------------------------------------------------------------------------------------
function addFactor(db: DatabaseSync, o: { id: string; staffId: string; kind?: "TOTP" | "EMAIL"; to?: string | null }): void {
  const kind = o.kind ?? "TOTP";
  db.prepare(
    `INSERT INTO aut_mfa_factor (id, staff_id, kind, secret_enc, email, last_totp_step, valid_from_at, valid_to_at, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?, NULL, ?, NULL)`,
  ).run(o.id, o.staffId, kind, kind === "TOTP" ? "v1.iv.ct" : null, kind === "EMAIL" ? "a@b.vn" : null, T1, o.to ?? null, T1, T1);
}
function addTrusted(db: DatabaseSync, o: { id: string; staffId: string; revoked?: boolean; expires?: string }): void {
  db.prepare(
    `INSERT INTO aut_trusted_device (id, staff_id, token_hash, label, created_at, created_by, updated_at, updated_by, last_used_at, expires_at, revoked_at, revoke_reason)
     VALUES (?, ?, ?, 'iPhone', ?, NULL, ?, NULL, ?, ?, ?, ?)`,
  ).run(o.id, o.staffId, `bam-${o.id}`, T1, T1, T1, o.expires ?? XA, o.revoked ? T2 : null, o.revoked ? "ngung" : null);
}
const boHan = (db: DatabaseSync, id: string) => db.prepare("UPDATE staff SET mfa_grace_until = NULL, mfa_enroll_until = NULL WHERE id = ?").run(id);

test("R-AUT-MFA-1/2/3/4: đúng một kiểm mỗi mã, mức fail", () => {
  for (const c of ["R-AUT-MFA-1", "R-AUT-MFA-2", "R-AUT-MFA-3", "R-AUT-MFA-4"]) assert.equal(one(c).level, "fail", c);
});

// R-AUT-MFA-4 (ADR-0074 điều 7; Phần C Task 4): tài khoản giữ Quản trị / Toàn quyền / Kế toán không có yếu tố EMAIL sống. Đường API giữ (409 khi bật; lô đổi
// quyền / vai kết thúc email) — chỉ dữ liệu sửa tay mới đỏ.
const quyenThem = (db: DatabaseSync, staffId: string, code: string) =>
  db.prepare("INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(`p-${staffId}-${code}`, staffId, code, T1, T1, T1);

test("R-AUT-MFA-4: yếu tố EMAIL sống của tài khoản giữ ADMIN / SUPER_ADMIN / ACCOUNTING là vi phạm (đếm theo tài khoản, kể cả đã ngưng); TOTP, email đã kết thúc, quyền đã đóng, quyền thường không tính", () => {
  const db = build();
  addFactor(db, { id: "e-an", staffId: "s-an", kind: "EMAIL" }); // Bán hàng có email → đúng luật
  addFactor(db, { id: "t-admin", staffId: "s-admin" }); // Quản trị có TOTP → đúng luật
  addFactor(db, { id: "e-admin-cu", staffId: "s-admin", kind: "EMAIL", to: T2 }); // email đã kết thúc (lô đổi quyền) → không tính
  assert.equal(violations(db, one("R-AUT-MFA-4")), 0);
  addFactor(db, { id: "e-admin", staffId: "s-admin", kind: "EMAIL" });
  assert.equal(violations(db, one("R-AUT-MFA-4")), 1, "Quản trị có email sống");
  quyenThem(db, "s-an", "ACCOUNTING");
  assert.equal(violations(db, one("R-AUT-MFA-4")), 2, "được cấp Kế toán bằng SQL tay mà email còn sống");
  db.prepare("UPDATE stf_permission SET valid_to_at = ? WHERE id = 'p-s-an-ACCOUNTING'").run(T2);
  assert.equal(violations(db, one("R-AUT-MFA-4")), 1, "quyền Kế toán đã đóng không tính");
  addFactor(db, { id: "e-binh", staffId: "s-binh", kind: "EMAIL" });
  quyenThem(db, "s-binh", "SUPER_ADMIN");
  assert.equal(violations(db, one("R-AUT-MFA-4")), 2, "tài khoản đã ngưng vẫn tính: kích hoạt lại sẽ mang dòng lệch về");
  quyenThem(db, "s-admin", "ACCOUNTING");
  assert.equal(violations(db, one("R-AUT-MFA-4")), 2, "đếm theo tài khoản, không theo dòng quyền");
});

test("R-AUT-MFA-4: danh sách quyền trong SQL khớp ĐÚNG các quyền mà allowedFactors không cho EMAIL (thêm quyền lớn mới mà quên kiểm này → đỏ)", () => {
  const m = one("R-AUT-MFA-4").sql.match(/permission_code IN \(([^)]*)\)/);
  assert.ok(m, "kiểm phải liệt kê quyền lớn bằng permission_code IN (…)");
  const khongEmail = PERMISSION_CODES.filter((p) => !allowedFactors([p]).includes("EMAIL"));
  assert.ok(khongEmail.length >= 3, "chống rỗng");
  assert.deepEqual(m[1]!.split(",").map((x) => x.trim().replace(/'/g, "")).sort(), [...khongEmail].sort());
});

// ADR-0238 Đ2: người giữ «Quyền xoá» chỉ dùng ứng dụng xác thực — R-AUT-MFA-4 bắt yếu tố EMAIL sống của họ (dữ liệu sửa tay; đường API kết thúc email trong lô cấp).
test("R-AUT-MFA-4 (ADR-0238 Đ2): tài khoản giữ Quyền xoá (dòng quyền mở) còn yếu tố EMAIL sống là vi phạm; mã đã đóng không tính", () => {
  const db = build();
  addFactor(db, { id: "e-an", staffId: "s-an", kind: "EMAIL" });
  assert.equal(violations(db, one("R-AUT-MFA-4")), 0, "Bán hàng có email: đúng luật");
  quyenThem(db, "s-an", "DATA_TRASH");
  assert.equal(violations(db, one("R-AUT-MFA-4")), 1, "được cấp Quyền xoá bằng SQL tay mà email còn sống");
  db.prepare("UPDATE stf_permission SET valid_to_at = ? WHERE id = 'p-s-an-DATA_TRASH'").run(T2);
  assert.equal(violations(db, one("R-AUT-MFA-4")), 0);
});

// R-STF-XOA-1 (ADR-0238 Đ2 «luật kéo theo», tiêu chí 3): tài khoản giữ Quyền xoá phải giữ ít nhất một trong Quản trị, Kế toán, Quản lý bán hàng. Máy chủ chặn lúc gán
// (quyenXoaThieuGocProblem ở mọi đường đổi quyền); không có trigger — luật này là lưới cho dữ liệu sửa tay (dựa vào kỷ luật ở lớp CSDL).
test("R-STF-XOA-1: giữ Quyền xoá mà không còn Quản trị / Kế toán / Quản lý bán hàng (dòng mở) là vi phạm; đếm theo tài khoản, kể cả đã ngưng; dòng đã đóng không tính", () => {
  const c = one("R-STF-XOA-1");
  assert.equal(c.level, "fail");
  const db = build();
  assert.equal(violations(db, c), 0, "dữ liệu khoẻ");
  quyenThem(db, "s-admin", "DATA_TRASH");
  assert.equal(violations(db, c), 0, "Quản trị giữ Quyền xoá: đúng luật");
  quyenThem(db, "s-an", "DATA_TRASH");
  assert.equal(violations(db, c), 1, "Bán hàng thuần giữ Quyền xoá");
  quyenThem(db, "s-an", "SALES_MANAGER");
  assert.equal(violations(db, c), 0, "có Quản lý bán hàng");
  db.prepare("UPDATE stf_permission SET valid_to_at = ? WHERE id = 'p-s-an-SALES_MANAGER'").run(T2);
  assert.equal(violations(db, c), 1, "gốc đã đóng không tính");
  quyenThem(db, "s-an", "ACCOUNTING");
  assert.equal(violations(db, c), 0, "có Kế toán");
  quyenThem(db, "s-binh", "DATA_TRASH");
  assert.equal(violations(db, c), 1, "tài khoản đã ngưng vẫn tính: kích hoạt lại sẽ mang dòng lệch về");
  db.prepare("UPDATE stf_permission SET valid_to_at = ? WHERE id = 'p-s-binh-DATA_TRASH'").run(T2);
  assert.equal(violations(db, c), 0, "mã đã đóng không tính");
});

// R-STF-GOC-1 (ADR-0270): tài khoản gốc đang hoạt động, giữ Quản trị hệ thống, không ở dữ liệu đã xoá. Trigger goc_* giữ sau khi có dòng gốc; kiểm này bắt dòng gốc chèn tay sai.
test("R-STF-GOC-1: bảng gốc rỗng ⇒ 0; gốc hiện tại bị gỡ quyền (trigger bị gỡ tay) ⇒ 1; có lại quyền ⇒ 0", () => {
  const c = one("R-STF-GOC-1");
  assert.equal(c.level, "fail");
  const db = build();
  assert.equal(violations(db, c), 0, "chưa có dòng gốc");
  // Trigger goc_chi_goc_chuyen không cho gieo gốc thiếu quyền: cấp quyền, gieo, rồi GỠ trigger giữ quyền (như một lần sửa tay) để dựng dữ liệu lệch.
  quyenThem(db, "s-an", "SUPER_ADMIN");
  db.prepare("INSERT INTO stf_tai_khoan_goc (id, staff_id, valid_from_at, created_at, updated_at) VALUES ('g1', 's-an', ?, ?, ?)").run(T2, T2, T2);
  assert.equal(violations(db, c), 0, "gốc đúng luật");
  db.exec("DROP TRIGGER goc_giu_toan_quyen");
  db.prepare("UPDATE stf_permission SET valid_to_at = ? WHERE id = 'p-s-an-SUPER_ADMIN'").run(T2);
  assert.equal(violations(db, c), 1, "gốc hiện tại không còn giữ Quản trị hệ thống");
  db.prepare("UPDATE stf_permission SET valid_to_at = NULL WHERE id = 'p-s-an-SUPER_ADMIN'").run();
  assert.equal(violations(db, c), 0, "có lại quyền");
});

test("R-STF-XOA-1: danh sách gốc trong SQL khớp ĐÚNG GOC_CUA_QUYEN_XOA của roles.ts (một nguồn — thêm gốc mà quên kiểm này → đỏ)", () => {
  const m = one("R-STF-XOA-1").sql.match(/permission_code IN \(([^)]*)\)/);
  assert.ok(m, "kiểm phải liệt kê gốc bằng permission_code IN (…)");
  assert.deepEqual(m[1]!.split(",").map((x) => x.trim().replace(/'/g, "")).sort(), [...GOC_CUA_QUYEN_XOA].sort());
});

// R-STF-XOA-2 (ADR-0240 L6): «Quyền xoá» đang mở của tài khoản có vai nội bộ khớp kết quả cách tính L1. Lưới cho dữ liệu sửa tay và chỗ sót; máy chủ giữ đúng bằng câu chốt cả lô.
test("R-STF-XOA-2: lệch hai chiều đều tính; công tắc tắt thì có mã là sai; bật thì thiếu mã là sai; «Bớt đi», Toàn quyền, «Cộng thêm», tài khoản ngưng, kiểu cũ", () => {
  const c = one("R-STF-XOA-2");
  assert.equal(c.level, "fail");
  const db = build();
  const vai = (staff: string, code: string) => {
    db.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, created_at, updated_at) VALUES (?, (SELECT party_id FROM staff WHERE id = ?), ?, NULL, '2026-01-01', ?, ?)").run(`r-xoa2-${staff}-${code}`, staff, code, T1, T1);
  };
  const chinhSach = (goc: string, bat: 0 | 1, luc: string) =>
    db.prepare("INSERT INTO stf_role_grant_policy (id, root_permission_code, granted_permission_code, enabled, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'DATA_TRASH', ?, ?, ?, NULL, ?, NULL)").run(`pol-${goc}-${luc}`, goc, bat, luc, luc, luc);
  const chinhTay = (staff: string, code: string, dir: "ADD" | "REMOVE", id: string) =>
    db.prepare("INSERT INTO stf_permission_adjustment (id, staff_id, permission_type_code, direction, reason, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, 'thử', ?, ?, ?)").run(id, staff, code, dir, T1, T1, T1);
  vai("s-admin", "DIRECTOR");
  assert.equal(violations(db, c), 0, "dữ liệu khoẻ: công tắc tắt, không ai có mã");
  quyenThem(db, "s-admin", "DATA_TRASH");
  assert.equal(violations(db, c), 1, "công tắc Quản trị TẮT mà có mã (sửa tay)");
  chinhSach("ADMIN", 1, "2026-12-01T00:00:00.000Z");
  assert.equal(violations(db, c), 0, "công tắc BẬT: có mã là đúng");
  chinhSach("ADMIN", 0, "2026-12-02T00:00:00.000Z");
  assert.equal(violations(db, c), 1, "dòng hiệu lực là dòng có mốc LỚN NHẤT: tắt lại thì có mã là sai");
  chinhSach("ADMIN", 1, "2026-12-03T00:00:00.000Z");
  db.prepare("UPDATE stf_permission SET valid_to_at = ? WHERE id = 'p-s-admin-DATA_TRASH'").run(T2);
  assert.equal(violations(db, c), 1, "công tắc bật mà THIẾU mã (đáng có)");
  chinhTay("s-admin", "DATA_TRASH", "REMOVE", "adj-bot");
  assert.equal(violations(db, c), 0, "«Bớt đi» thắng công tắc: không mã là đúng");
  db.prepare("UPDATE stf_permission_adjustment SET valid_to_at = ? WHERE id = 'adj-bot'").run(T2);
  assert.equal(violations(db, c), 1, "bỏ «Bớt đi» mà quên cấp lại mã");
  quyenThem(db, "s-admin", "SUPER_ADMIN");
  assert.equal(violations(db, c), 0, "giữ Toàn quyền: không mã là đúng");
  db.prepare("UPDATE stf_permission SET valid_to_at = NULL WHERE id = 'p-s-admin-DATA_TRASH'").run(); // mở lại mã đã đóng ở trên
  assert.equal(violations(db, c), 1, "Toàn quyền mà có mã (không nhờ công tắc): sai");
  chinhTay("s-admin", "DATA_TRASH", "ADD", "adj-cong");
  assert.equal(violations(db, c), 0, "«Cộng thêm» riêng: có mã là đúng, kể cả Toàn quyền");
  // Tài khoản ngưng vẫn tính; kiểu cũ (chưa vai) không nằm trong phạm vi.
  vai("s-binh", "SALES_MANAGER");
  quyenThem(db, "s-binh", "SALES_MANAGER");
  chinhSach("SALES_MANAGER", 1, "2026-12-03T00:00:00.000Z");
  assert.equal(violations(db, c), 1, "tài khoản ĐÃ NGƯNG có vai, công tắc bật mà thiếu mã: vẫn tính");
  quyenThem(db, "s-an", "DATA_TRASH");
  assert.equal(violations(db, c), 1, "s-an kiểu cũ (không vai): không tính");
});

test("R-STF-XOA-2: hai danh sách chép vào SQL (vai nội bộ, quyền gốc) khớp ROLE_CODES / GOC_CUA_QUYEN_XOA của roles.ts (một nguồn — thêm vai hay gốc mà quên kiểm này → đỏ)", () => {
  const sql = one("R-STF-XOA-2").sql;
  const vai = sql.match(/r\.role_type_code IN \(([^)]*)\)/);
  assert.ok(vai, "kiểm phải liệt kê vai bằng r.role_type_code IN (…)");
  assert.deepEqual(vai[1]!.split(",").map((x) => x.trim().replace(/'/g, "")).sort(), ROLE_CODES.filter((r) => ROLES[r].group === "INTERNAL").sort());
  const goc = sql.match(/q\.permission_code IN \(([^)]*)\)/);
  assert.ok(goc, "kiểm phải liệt kê gốc bằng q.permission_code IN (…)");
  assert.deepEqual(goc[1]!.split(",").map((x) => x.trim().replace(/'/g, "")).sort(), [...GOC_CUA_QUYEN_XOA].sort());
});

// ---------------------------------------------------------------------------------------------------------------------
// R-ORD-XOA-1..3 (ADR-0238 Đ1, phần giữ nguyên của ADR-0164 Đ2, Đ4 — chủ chọn C3 ngày 2026-12-01: hiểu HẸP): đơn ở Thùng rác không còn khách trên chuyến chưa kết thúc,
// không còn vé đã cấp chưa đóng, và mỗi đơn tối đa một dòng Thùng rác mở. Dòng phụ trách, yêu cầu xác nhận đang chờ… GIỮ NGUYÊN (khôi phục y nguyên) — không kiểm.
// Lệnh Xoá chặn ở máy chủ (đọc trước + câu gác trong lô); trigger 0196 chặn xếp khách / cấp vé SAU khi xoá; chỉ mục một phần chặn dòng mở thứ hai. Ba kiểm này là
// lưới cho dữ liệu sửa tay. Dựng thô như khối R-VC (gỡ trigger + khoá ngoại).
// ---------------------------------------------------------------------------------------------------------------------
let soThungRac = 0;
/** Một dòng Thùng rác (mở, hoặc đã khôi phục khi `khoiPhuc`) cho đơn `order` — chèn thẳng như SQL gõ tay. */
function thungRacTho(db: DatabaseSync, order: string, o: { khoiPhuc?: boolean } = {}): string {
  const id = `tr-rac-${++soThungRac}`;
  db.prepare(`INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, restored_at, restored_by, restore_reason, created_at, created_by, updated_at, updated_by)
      VALUES (?, ?, ?, 's-admin', 'Nhập nhầm', ?, ?, ?, ?, 's-admin', ?, 's-admin')`)
    .run(id, order, T2, o.khoiPhuc ? T3 : null, o.khoiPhuc ? "s-admin" : null, o.khoiPhuc ? "Lấy lại" : null, T2, T2);
  return id;
}
let soVeTho = 0;
/** Một phân bổ vé của đơn (`dong` = đã trả về kho, `daDung` = khách đã dùng / đã lộ) — chèn thẳng, trigger và khoá ngoại của vdt_allocation đã gỡ. */
function veTho(db: DatabaseSync, order: string, o: { dong?: boolean; daDung?: boolean } = {}): void {
  const n = ++soVeTho;
  db.prepare(`INSERT INTO vdt_allocation (id, ticket_id, order_id, order_service_id, pax_group, slot_no, allocated_at, revealed_at, released_at, release_reason, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'ADULT', ?, ?, ?, ?, ?, ?, ?)`)
    .run(`va-${n}`, `ve-${n}`, order, `sv-ve-${n}`, n, T1, o.daDung ? T2 : null, o.dong ? T3 : null, o.dong ? "THU_HOI" : null, T1, T1);
}
function thoVe(): DatabaseSync {
  const db = tho();
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'vdt_allocation'").all() as { name: string }[]) db.exec(`DROP TRIGGER ${t.name}`);
  return db;
}

test("R-ORD-XOA-1: đơn ở Thùng rác còn suất khách mở trên chuyến chưa kết thúc (PLANNED / RUNNING) là vi phạm, đếm theo đơn; chuyến đã kết thúc / đã huỷ, suất đã đóng, suất người đi kèm, đơn đã khôi phục không tính", () => {
  const c = one("R-ORD-XOA-1");
  assert.equal(c.level, "fail");
  const db = tho();
  const d = donTho(db, { ten: 2 });
  const t = chuyenTho(db);
  suatTho(db, { trip: t, leg: d.leg, key: d.khach[0] });
  suatTho(db, { trip: t, leg: d.leg, key: null });
  assert.equal(violations(db, c), 0, "đơn còn sống có khách trên chuyến: đúng luật");
  thungRacTho(db, d.order);
  assert.equal(violations(db, c), 1, "đơn ở Thùng rác còn hai suất trên chuyến chưa chạy — một đơn");
  // Không tính: chuyến đã kết thúc, chuyến đã huỷ, suất đã đóng, người đi kèm.
  const e = donTho(db, { ten: 1 });
  suatTho(db, { trip: chuyenTho(db, { status: "ENDED", departed: NOW_MS - 3 * H, ended: NOW_MS - H }), leg: e.leg, key: e.khach[0] });
  const huy = chuyenTho(db);
  db.prepare("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'KHAC' WHERE id = ?").run(huy);
  suatTho(db, { trip: huy, leg: e.leg, key: null });
  suatTho(db, { trip: t, leg: e.leg, key: null, den: T3 });
  suatTho(db, { trip: t, kind: "CREW" });
  thungRacTho(db, e.order);
  assert.equal(violations(db, c), 1, "chuyến đã kết thúc / đã huỷ, suất đã đóng không phải «khách trên chuyến chưa kết thúc»");
  // Chuyến đang chạy cũng tính.
  const f = donTho(db, { ten: 1 });
  suatTho(db, { trip: chuyenTho(db, { status: "RUNNING", departed: NOW_MS - H }), leg: f.leg, key: f.khach[0] });
  thungRacTho(db, f.order);
  assert.equal(violations(db, c), 2, "chuyến đang chạy");
  // Khôi phục (dòng đóng) ⇒ không còn ở Thùng rác.
  db.prepare("UPDATE ord_order_trash SET restored_at = ?, restored_by = 's-admin', restore_reason = 'Lấy lại', updated_at = ? WHERE order_id = ?").run(T3, T3, d.order);
  assert.equal(violations(db, c), 1, "đơn đã khôi phục");
});

test("R-ORD-XOA-2: đơn ở Thùng rác còn vé đã cấp chưa đóng (kể cả vé khách đã dùng) là vi phạm, đếm theo đơn; vé đã trả về kho, đơn còn sống, đơn đã khôi phục không tính", () => {
  const c = one("R-ORD-XOA-2");
  assert.equal(c.level, "fail");
  const db = thoVe();
  const d = donTho(db);
  veTho(db, d.order);
  veTho(db, d.order, { daDung: true });
  assert.equal(violations(db, c), 0, "đơn còn sống giữ vé: đúng luật");
  const tr = thungRacTho(db, d.order);
  assert.equal(violations(db, c), 1, "đơn ở Thùng rác còn hai vé chưa đóng (một vé khách đã dùng) — một đơn");
  const e = donTho(db);
  veTho(db, e.order, { dong: true });
  veTho(db, e.order, { dong: true, daDung: true });
  thungRacTho(db, e.order);
  assert.equal(violations(db, c), 1, "vé đã trả về kho không tính");
  const g = donTho(db);
  veTho(db, g.order, { daDung: true });
  thungRacTho(db, g.order);
  assert.equal(violations(db, c), 2, "chỉ còn vé đã dùng chưa thu hồi vẫn là vé chưa đóng (đọc chặt — chủ không phản đối 1/12)");
  db.prepare("UPDATE ord_order_trash SET restored_at = ?, restored_by = 's-admin', restore_reason = 'Lấy lại', updated_at = ? WHERE id = ?").run(T3, T3, tr);
  assert.equal(violations(db, c), 1, "đơn đã khôi phục");
});

// R-VDT-10 (báo cáo docs/superpowers/specs/2026-12-06-xoa-nhieu-don-no-3b-ket-qua.md): lô huỷ / rút xác nhận nuốt lỗi soạn câu trả vé thì đơn đã chết còn giữ vé —
// vé không về kho cho đơn khác. Từ bản 3.72 đường cấp vé thay không giữ THÊM vé cho đơn đó, nhưng vé đã kẹt thì chỉ kiểm dữ liệu mới thấy. Mức warn: không chặn phát hành.
test("R-VDT-10 (warn): đơn đã huỷ hoặc đơn nháp còn giữ vé (phân bổ mở) là vi phạm, đếm theo đơn; đơn đang xác nhận, vé đã trả về kho không tính", () => {
  const c = one("R-VDT-10");
  assert.equal(c.level, "warn");
  const db = thoVe();
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'orders'").all() as { name: string }[]) db.exec(`DROP TRIGGER ${t.name}`);
  const song = donTho(db);
  veTho(db, song.order);
  assert.equal(violations(db, c), 0, "đơn đang xác nhận giữ vé: đúng luật");
  const huy = donTho(db);
  veTho(db, huy.order);
  veTho(db, huy.order);
  db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(huy.order);
  assert.equal(violations(db, c), 1, "đơn đã huỷ còn hai vé giữ thừa — một đơn");
  const nhap = donTho(db);
  veTho(db, nhap.order);
  db.prepare("UPDATE orders SET status = 'draft' WHERE id = ?").run(nhap.order);
  assert.equal(violations(db, c), 2, "đơn rút xác nhận về nháp còn giữ vé");
  const traRoi = donTho(db);
  veTho(db, traRoi.order, { dong: true });
  db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(traRoi.order);
  assert.equal(violations(db, c), 2, "vé đã trả về kho không tính");
});

test("R-ORD-XOA-3: một đơn có hơn một dòng Thùng rác mở là vi phạm (đếm theo đơn); nhiều dòng đã khôi phục + một dòng mở là lịch sử hợp lệ", () => {
  const c = one("R-ORD-XOA-3");
  assert.equal(c.level, "fail");
  const db = tho();
  const d = donTho(db);
  thungRacTho(db, d.order, { khoiPhuc: true });
  thungRacTho(db, d.order, { khoiPhuc: true });
  thungRacTho(db, d.order);
  assert.equal(violations(db, c), 0, "xoá / khôi phục nhiều lần: lịch sử hợp lệ");
  assert.throws(() => thungRacTho(db, d.order), /UNIQUE constraint failed: ord_order_trash\.order_id/, "chỉ mục một phần chặn dòng mở thứ hai (lớp CSDL)");
  db.exec("DROP INDEX ord_order_trash_open_uq"); // SQL gõ tay gỡ chỉ mục
  thungRacTho(db, d.order);
  thungRacTho(db, d.order);
  assert.equal(violations(db, c), 1, "ba dòng mở của MỘT đơn — một vi phạm");
  const e = donTho(db);
  thungRacTho(db, e.order);
  thungRacTho(db, e.order);
  assert.equal(violations(db, c), 2);
});

test("R-ORD-XOA-1, R-ORD-XOA-2 dùng ĐÚNG định nghĩa của câu đọc / câu gác lệnh Xoá (DK_KHACH_TREN_CHUYEN_CHUA_XONG của van-chuyen, DK_GIU_CUA_DON của ve-dien-tu) — sửa một bên quên bên kia ⇒ đỏ", () => {
  const gon = (s: string) => s.replace(/\s+/g, " ").trim();
  const dk = (tep: string, ten: string): string => {
    const ma = readFileSync(new URL(tep, import.meta.url), "utf8");
    const m = new RegExp(`const ${ten} = (?:\`([^\`]*)\`|"([^"]*)");`).exec(ma);
    assert.ok(m, `không thấy hằng ${ten} ở ${tep} — đổi tên thì sửa bài này`);
    const cau = m[1] ?? m[2]!;
    assert.equal(cau.split("?1").length - 1, 1, `${ten}: đúng một tham số ?1 (mã đơn)`);
    return gon(cau.replace("?1", "x.order_id"));
  };
  // Khớp CẢ khung `EXISTS (SELECT 1 <điều kiện>)`: thêm vế vào cuối điều kiện (vd «… AND revealed_at IS NULL») cũng đỏ, không chỉ đổi giữa câu.
  assert.ok(gon(one("R-ORD-XOA-1").sql).includes(`EXISTS (SELECT 1 ${dk("./modules/van-chuyen/chuyen-repo.ts", "DK_KHACH_TREN_CHUYEN_CHUA_XONG")})`), "R-ORD-XOA-1 lệch định nghĩa «khách trên chuyến chưa kết thúc»");
  assert.ok(gon(one("R-ORD-XOA-2").sql).includes(`EXISTS (SELECT 1 ${dk("./modules/ve-dien-tu/repository.ts", "DK_GIU_CUA_DON")})`), "R-ORD-XOA-2 lệch định nghĩa «vé đã cấp chưa đóng»");
});

// ---------------------------------------------------------------------------------------------------------------------
// R-PTY-XOA-1..3, R-STF-DAXOA-1..3 (ADR-0238 Phần 2, Task 7 Bước 2; ADR-0164 Đ2, Đ4; kế hoạch 2026-12-03 «Quyết định»): hồ sơ và tài khoản ở Thùng rác. Lệnh Xoá chặn ở máy chủ (đọc
// trước + câu gác trong lô); trigger 0198 chặn chèn / sửa dòng trỏ bản ghi đã xoá; chỉ mục một phần chặn dòng mở thứ hai. Sáu kiểm là LƯỚI cho dữ liệu sửa tay — dựng thô: gỡ mọi trigger
// `xoa_hs_*` / `xoa_tk_*` của 0198, trigger của các bảng được gieo thẳng (đơn, bản chụp, điều khoản, mức, cấp, hạn mức) và khoá ngoại, để gieo theo mọi thứ tự như SQL gõ tay.
// ---------------------------------------------------------------------------------------------------------------------
function thoXoa(): DatabaseSync {
  const db = build();
  db.exec("PRAGMA foreign_keys = OFF");
  for (const t of db.prepare(`SELECT name FROM sqlite_master WHERE type = 'trigger' AND (name LIKE 'xoa\\_hs\\_%' ESCAPE '\\' OR name LIKE 'xoa\\_tk\\_%' ESCAPE '\\'
      OR tbl_name IN ('orders', 'ord_service_terms', 'prc_supply_term', 'prc_commission_rule', 'prc_party_tier', 'bil_credit_limit'))`).all() as { name: string }[]) {
    db.exec(`DROP TRIGGER ${t.name}`);
  }
  return db;
}
let soXoaHsTk = 0;
/** Một dòng Thùng rác của hồ sơ `party` (mở, hoặc đã khôi phục khi `khoiPhuc`) — chèn thẳng như SQL gõ tay. */
function hoSoVaoThungRac(db: DatabaseSync, party: string, o: { nguon?: "HO_SO" | "TAI_KHOAN"; khoiPhuc?: boolean } = {}): string {
  const id = `ptr-${++soXoaHsTk}`;
  db.prepare(`INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, reason, restored_at, restored_by, restore_reason, created_at, created_by, updated_at, updated_by)
      VALUES (?, ?, ?, ?, 's-admin', NULL, ?, ?, ?, ?, 's-admin', ?, 's-admin')`)
    .run(id, party, o.nguon ?? "HO_SO", T2, o.khoiPhuc ? T3 : null, o.khoiPhuc ? "s-admin" : null, o.khoiPhuc ? "Lấy lại" : null, T2, T2);
  return id;
}
/** Một dòng Thùng rác của tài khoản `staff` — chèn thẳng (KHÔNG kèm dòng hồ sơ, không ngưng: từng bài tự gieo phần đó). */
function taiKhoanVaoThungRac(db: DatabaseSync, staff: string, o: { khoiPhuc?: boolean } = {}): string {
  const id = `str-${++soXoaHsTk}`;
  db.prepare(`INSERT INTO stf_staff_trash (id, staff_id, deleted_at, deleted_by, reason, restored_at, restored_by, restore_reason, created_at, created_by, updated_at, updated_by)
      VALUES (?, ?, ?, 's-admin', 'Nghỉ việc', ?, ?, ?, ?, 's-admin', ?, 's-admin')`)
    .run(id, staff, T2, o.khoiPhuc ? T3 : null, o.khoiPhuc ? "s-admin" : null, o.khoiPhuc ? "Lấy lại" : null, T2, T2);
  return id;
}
/** Một hồ sơ cá nhân mới (không tài khoản); `gopVao` ⇒ hồ sơ phụ đã gộp vào hồ sơ đó. */
function hoSoMoi(db: DatabaseSync, id: string, gopVao: string | null = null): void {
  db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(id, `Hồ sơ ${id}`, T1, T1);
  if (gopVao) db.prepare("UPDATE pty_party SET active = 0, merged_into_id = ?, merged_at = ? WHERE id = ?").run(gopVao, T1, id); // hồ sơ mới không mang sẵn dấu gộp (trigger party_merge_insert)
}
/** Một dòng bản chụp phần đối tác của đơn `order`, hồ sơ ở đúng một cột `cot` (beneficiary_party_id | seller_party_id | supplier_party_id). */
function banChupHoSo(db: DatabaseSync, order: string, cot: "beneficiary_party_id" | "seller_party_id" | "supplier_party_id", party: string): void {
  // CHECK của bản chụp ràng buộc trạng thái ↔ cột (vd người hưởng đi với trạng thái «đã có mức»): luật này chỉ đọc cột hồ sơ, nên gieo thô qua boCheck.
  boCheck(db, () => db.prepare(`INSERT INTO ord_service_terms (id, order_id, order_service_id, ${cot}, commission_status, supply_status, source, captured_date, created_at, updated_at)
      VALUES (?, ?, ?, ?, 'NONE', 'MISSING', 'AUTO', ?, ?, ?)`).run(`bc-xoa-${++soXoaHsTk}`, order, `sv-xoa-${soXoaHsTk}`, party, vnNgay(0), T1, T1));
}
/** Ba hằng điều kiện Xoá của máy chủ, đổi tham số sang dạng bất biến: tập hồ sơ `?1` ⇒ mọi hồ sơ ở Thùng rác (view công bố, gồm hồ sơ phụ đã gộp), hôm nay `?2` ⇒ ngày Việt Nam. */
const sangBatBien = (cau: string): string =>
  cau.replaceAll("IN (SELECT value FROM json_each(?1))", "IN (SELECT tr.party_id FROM v_pty_party_trash tr)").replaceAll("?2", "date('now', '+7 hours')").replace(/\s+/g, " ").trim();

test("R-PTY-XOA-1: một hồ sơ có hơn một dòng Thùng rác mở là vi phạm (đếm theo hồ sơ, bất kể nguồn); nhiều dòng đã khôi phục + một dòng mở là lịch sử hợp lệ", () => {
  const c = one("R-PTY-XOA-1");
  assert.equal(c.level, "fail");
  const db = thoXoa();
  hoSoVaoThungRac(db, "pty-xa", { khoiPhuc: true });
  hoSoVaoThungRac(db, "pty-xa", { khoiPhuc: true });
  hoSoVaoThungRac(db, "pty-xa");
  assert.equal(violations(db, c), 0, "xoá / khôi phục nhiều lần: lịch sử hợp lệ");
  assert.throws(() => hoSoVaoThungRac(db, "pty-xa", { nguon: "TAI_KHOAN" }), /UNIQUE constraint failed: pty_party_trash\.party_id/, "chỉ mục một phần chặn dòng mở thứ hai (lớp CSDL)");
  db.exec("DROP INDEX pty_party_trash_open_uq"); // SQL gõ tay gỡ chỉ mục
  hoSoVaoThungRac(db, "pty-xa");
  hoSoVaoThungRac(db, "pty-xa", { nguon: "TAI_KHOAN" });
  assert.equal(violations(db, c), 1, "ba dòng mở của MỘT hồ sơ (hai nguồn) — một vi phạm");
  hoSoVaoThungRac(db, "pty-s-an", { nguon: "TAI_KHOAN" });
  hoSoVaoThungRac(db, "pty-s-an", { nguon: "TAI_KHOAN" });
  assert.equal(violations(db, c), 2);
});

test("R-PTY-XOA-2: đơn CHƯA XOÁ đứng tên hồ sơ ở Thùng rác (người đặt, bên thay mặt, ba cột hồ sơ của phần đối tác; kể cả hồ sơ phụ đã gộp) là vi phạm, đếm theo đơn; đơn đã xoá, người được mời Bán hàng, hồ sơ đã khôi phục không tính", () => {
  const c = one("R-PTY-XOA-2");
  assert.equal(c.level, "fail");
  const db = thoXoa();
  hoSoMoi(db, "pty-phu", "pty-xa");
  const don = (id: string, sua: string): void => {
    addOrder(db, id);
    db.exec(`UPDATE orders SET ${sua} WHERE id = '${id}'`);
  };
  don("o-dat", "booker_party_id = 'pty-xa'");
  don("o-thay", "acting_party_id = 'pty-phu'");
  don("o-moi", "sales_invitee_party_id = 'pty-xa'");
  for (const [id, cot] of [["o-ban", "beneficiary_party_id"], ["o-cung", "supplier_party_id"]] as const) {
    addOrder(db, id);
    banChupHoSo(db, id, cot, "pty-xa");
  }
  addOrder(db, "o-ban-hai");
  banChupHoSo(db, "o-ban-hai", "seller_party_id", "pty-xa");
  banChupHoSo(db, "o-ban-hai", "beneficiary_party_id", "pty-xa");
  don("o-da-xoa", "booker_party_id = 'pty-xa'");
  thungRacTho(db, "o-da-xoa");
  assert.equal(violations(db, c), 0, "hồ sơ còn sống: mọi đơn đứng tên là đúng luật");
  const tr = hoSoVaoThungRac(db, "pty-xa");
  assert.equal(violations(db, c), 5, "người đặt, bên thay mặt (hồ sơ phụ đã gộp), người hưởng, nhà cung cấp, bên bán (hai dòng một đơn) — đơn đã xoá và người được mời không tính");
  thungRacTho(db, "o-dat");
  assert.equal(violations(db, c), 4, "xoá đơn thì hết vi phạm của đơn đó");
  db.prepare("UPDATE pty_party_trash SET restored_at = ?, restored_by = 's-admin', restore_reason = 'Lấy lại', updated_at = ? WHERE id = ?").run(T3, T3, tr);
  assert.equal(violations(db, c), 0, "hồ sơ đã khôi phục");
});

test("R-PTY-XOA-3: hồ sơ ở Thùng rác còn điều khoản nhà cung cấp, mức hoa hồng riêng, cấp riêng, hạn mức Trả sau còn hiệu lực hoặc sắp áp là vi phạm (đếm theo dòng); dòng đã hết hạn, đã huỷ, hồ sơ còn sống không tính", () => {
  const c = one("R-PTY-XOA-3");
  assert.equal(c.level, "fail");
  const db = thoXoa();
  hoSoMoi(db, "pty-phu", "pty-xa");
  dieuKhoanSdl(db, { id: "dk-mo", seller: "pty-xa" });
  dieuKhoanSdl(db, { id: "dk-sap", seller: "pty-phu", tu: vnNgay(10) });
  dieuKhoanSdl(db, { id: "dk-het", seller: "pty-xa", den: vnNgay(-1) });
  db.prepare("UPDATE prc_supply_term SET supplier_party_id = 'pty-xa', cost_rate_bp = 7000 WHERE id = 'dk-mo'").run();
  mucSdl(db, { id: "muc-mo", party: "pty-xa", den: vnNgay(0) });
  mucSdl(db, { id: "muc-huy", party: "pty-xa" });
  db.prepare("UPDATE prc_commission_rule SET voided_at = ?, voided_by = 's-admin' WHERE id = 'muc-huy'").run(T2);
  const cap = (id: string, party: string, den: string | null, huy = false) =>
    db.prepare("INSERT INTO prc_party_tier (id, party_id, tier_code, valid_from_date, valid_to_date, created_at, updated_at, voided_at) VALUES (?, ?, 'VANG', '2026-01-01', ?, ?, ?, ?)").run(id, party, den, T1, T1, huy ? T2 : null);
  cap("cap-mo", "pty-xa", null);
  cap("cap-huy", "pty-xa", null, true);
  const hanMuc = (id: string, party: string, den: string | null) =>
    db.prepare("INSERT INTO bil_credit_limit (id, party_id, limit_amount, term_days, valid_from_date, valid_to_date, created_at, updated_at, grace_hours) VALUES (?, ?, 1000000, 7, '2026-01-01', ?, ?, ?, 0)").run(id, party, den, T1, T1);
  hanMuc("hm-mo", "pty-xa", null);
  hanMuc("hm-dong", "pty-xa", vnNgay(-1));
  assert.equal(violations(db, c), 0, "hồ sơ còn sống: thoả thuận còn hiệu lực là đúng luật");
  hoSoVaoThungRac(db, "pty-xa");
  assert.equal(violations(db, c), 5, "điều khoản mở (cả hai cột), điều khoản sắp áp của hồ sơ phụ đã gộp, mức riêng hết hạn HÔM NAY vẫn còn hiệu lực, cấp riêng mở, hạn mức mở");
  dongDongSdl(db, "prc_supply_term", "dk-mo");
  dongDongSdl(db, "prc_commission_rule", "muc-mo");
  assert.equal(violations(db, c), 3, "đóng điều khoản, mức riêng (ngày cuối là hôm qua) thì hết vi phạm");
});

test("R-PTY-XOA-4 (ruling 38, 39 — T2-A): dòng tiền (dòng nợ, khoản thu, yêu cầu điều chỉnh, dòng chi phí chuyến) tạo SAU lúc hồ sơ nó trỏ tới vào Thùng rác là vi phạm (đếm theo dòng, cả hồ sơ phụ đã gộp); dòng tạo TRƯỚC lúc xoá, hồ sơ đã khôi phục không tính", () => {
  const c = one("R-PTY-XOA-4");
  assert.equal(c.level, "fail");
  const db = thoXoa();
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name IN ('bil_debt_line', 'bil_payment_receipt', 'bil_adjustment_request', 'vc_trip_cost_line', 'bil_posting')").all() as { name: string }[]) {
    db.exec(`DROP TRIGGER ${t.name}`); // dòng gõ tay thô (khuôn thoXoa)
  }
  hoSoMoi(db, "pty-phu", "pty-xa"); // pty-xa có sẵn trong thế giới dựng (khuôn bài R-PTY-XOA-3)
  hoSoMoi(db, "pty-song-x4");
  let n = 0;
  const dongNo = (ben: string, luc: string) => db.prepare(`INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at)
      VALUES (?, 'ps-x4', ?, 'pty-cong-ty-x4', 1000, 'HOA_HONG', 'don-x4', ?, ?)`).run(`dn-x4-${++n}`, ben, luc, luc);
  const khoanThu = (ben: string, luc: string) => boCheck(db, () => db.prepare(`INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code, occurred_date, created_at, updated_at)
      VALUES (?, 'don-x4', 'CUSTOMER_PAYMENT', 1000, ?, 'STAFF', 'CASH', 'pty-cong-ty-x4', 'PREPAID', '2026-11-01', ?, ?)`).run(`kt-x4-${++n}`, ben, luc, luc));
  const yeuCau = (ben: string, luc: string) => boCheck(db, () => db.prepare(`INSERT INTO bil_adjustment_request (id, kind_code, order_id, debtor_party_id, creditor_party_id, amount, line_kind_code, occurred_date, created_at, created_by, updated_at)
      VALUES (?, 'REQUEST', 'don-x4', ?, 'pty-cong-ty-x4', 1000, 'HOA_HONG', '2026-11-01', ?, 's-admin', ?)`).run(`yc-x4-${++n}`, ben, luc, luc));
  const chiPhi = (ben: string, luc: string) => boCheck(db, () => db.prepare(`INSERT INTO vc_trip_cost_line (id, trip_id, carrier_party_id, kind, amount, reason_code, occurred_date, cmd_id, created_at, updated_at)
      VALUES (?, 'chuyen-x4', ?, 'ADJUSTMENT', 1000, 'CPX_CAU_DUONG', '2026-11-01', ?, ?, ?)`).run(`cp-x4-${++n}`, ben, `cmd-x4-${n}`, luc, luc));
  for (const f of [dongNo, khoanThu, yeuCau, chiPhi]) f("pty-xa", T1); // trước lúc xoá (T2)
  hoSoVaoThungRac(db, "pty-xa");
  assert.equal(violations(db, c), 0, "dòng tiền tạo TRƯỚC lúc xoá: lịch sử hợp lệ");
  for (const f of [dongNo, khoanThu, yeuCau, chiPhi]) f("pty-song-x4", T3);
  assert.equal(violations(db, c), 0, "dòng tiền của hồ sơ còn sống sau lúc xoá người khác: hợp lệ");
  dongNo("pty-xa", T3);
  assert.equal(violations(db, c), 1, "dòng nợ tạo SAU lúc xoá (gõ tay) ⇒ vi phạm");
  khoanThu("pty-phu", T3);
  yeuCau("pty-xa", T3);
  chiPhi("pty-xa", T3);
  assert.equal(violations(db, c), 4, "khoản thu (hồ sơ phụ đã gộp), yêu cầu điều chỉnh, dòng chi phí chuyến tạo sau lúc xoá ⇒ mỗi dòng một vi phạm");
  db.prepare("UPDATE pty_party_trash SET restored_at = ?, restored_by = 's-admin', restore_reason = 'Lấy lại' WHERE party_id = 'pty-xa'").run(T3);
  assert.equal(violations(db, c), 0, "hồ sơ đã khôi phục: dòng Thùng rác đóng ⇒ không tính");
});

test("R-PTY-XOA-4 (N1 — đợt sửa cuối): dòng gõ tay bằng datetime('now') (có dấu cách, không có T) cùng ngày SAU lúc xoá vẫn là vi phạm — so mốc bằng julianday, không so chữ", () => {
  const c = one("R-PTY-XOA-4");
  const db = thoXoa();
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name IN ('bil_debt_line', 'bil_posting')").all() as { name: string }[]) db.exec(`DROP TRIGGER ${t.name}`);
  hoSoVaoThungRac(db, "pty-xa"); // deleted_at = T2 = 2026-09-21T02:00:00.000Z
  const dong = (id: string, luc: string) => db.prepare(`INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, created_at, updated_at)
      VALUES (?, 'ps-n1', 'pty-xa', 'pty-cong-ty-x4', 1000, 'HOA_HONG', 'don-n1', ?, ?)`).run(id, luc, luc);
  dong("dn-n1-truoc", "2026-09-21 01:00:00");
  assert.equal(violations(db, c), 0, "dòng dạng datetime('now') TRƯỚC lúc xoá: hợp lệ");
  dong("dn-n1-sau", "2026-09-21 03:00:00");
  assert.equal(violations(db, c), 1, "dòng dạng datetime('now') cùng ngày SAU lúc xoá ⇒ vi phạm (so chữ: ' ' < 'T' nên bỏ sót)");
});

test("R-PTY-XOA-2, R-PTY-XOA-3 dùng ĐÚNG câu đếm điều kiện Xoá của máy chủ (DEM_DON_GAN_HO_SO của orders; DEM_DIEU_KHOAN / MUC_RIENG / CAP_RIENG của pricing; DEM_HAN_MUC_MO của billing), chỉ đổi tham số — sửa một bên quên bên kia ⇒ đỏ", async () => {
  const { DEM_DON_GAN_HO_SO } = await import("./modules/orders/thung-rac-repo.ts");
  const { DEM_DIEU_KHOAN_CUA_TAP, DEM_MUC_RIENG_CUA_TAP, DEM_CAP_RIENG_CUA_TAP } = await import("./modules/pricing/repository.ts");
  const { DEM_HAN_MUC_MO_CUA_TAP } = await import("./modules/billing/repository.ts");
  const gon = (s: string) => s.replace(/\s+/g, " ").trim();
  assert.equal(gon(one("R-PTY-XOA-2").sql), `SELECT ${sangBatBien(DEM_DON_GAN_HO_SO)}`, "R-PTY-XOA-2 lệch «đơn gắn với hồ sơ» (bộ cột COT_BEN_DON, đơn còn sống)");
  assert.doesNotMatch(one("R-PTY-XOA-2").sql, /sales_invitee_party_id/, "ruling 12: người được mời Bán hàng không phải bên của đơn");
  assert.equal(gon(one("R-PTY-XOA-3").sql), `SELECT ${[DEM_DIEU_KHOAN_CUA_TAP, DEM_MUC_RIENG_CUA_TAP, DEM_CAP_RIENG_CUA_TAP, DEM_HAN_MUC_MO_CUA_TAP].map(sangBatBien).join(" + ")}`, "R-PTY-XOA-3 lệch điều kiện «thoả thuận còn hiệu lực»");
});

test("R-STF-DAXOA-1: tài khoản ở Thùng rác còn đang hoạt động, còn phiên chưa kết thúc (kể cả đã quá hạn) hoặc còn Face ID là vi phạm (đếm theo tài khoản); tài khoản đã khôi phục không tính", () => {
  const c = one("R-STF-DAXOA-1");
  assert.equal(c.level, "fail");
  const db = thoXoa();
  addSession(db, { id: "ss-an", staffId: "s-an" });
  addPasskey(db, { id: "pk-cuu", staffId: "s-cuu" });
  assert.equal(violations(db, c), 0, "tài khoản còn sống: phiên, Face ID, đang hoạt động là đúng luật");
  taiKhoanVaoThungRac(db, "s-binh");
  assert.equal(violations(db, c), 0, "tài khoản đã ngưng, không phiên, không Face ID: đúng luật");
  const tr = taiKhoanVaoThungRac(db, "s-an");
  assert.equal(violations(db, c), 1, "còn đang hoạt động và còn phiên — một tài khoản");
  db.exec("UPDATE staff SET active = 0 WHERE id = 's-an'");
  assert.equal(violations(db, c), 1, "đã ngưng nhưng phiên chưa kết thúc");
  db.prepare("UPDATE aut_session SET ended_at = ?, end_reason = 'ngung', expires_at = ? WHERE id = 'ss-an'").run(T3, T1);
  addSession(db, { id: "ss-an-2", staffId: "s-an", expires: T1 });
  assert.equal(violations(db, c), 1, "phiên đã quá hạn mà chưa kết thúc vẫn tính");
  db.prepare("UPDATE aut_session SET ended_at = ?, end_reason = 'ngung' WHERE id = 'ss-an-2'").run(T3);
  assert.equal(violations(db, c), 0);
  db.exec("UPDATE staff SET active = 0 WHERE id = 's-cuu'");
  taiKhoanVaoThungRac(db, "s-cuu");
  assert.equal(violations(db, c), 1, "còn Face ID");
  db.prepare("UPDATE aut_passkey SET valid_to_at = ? WHERE id = 'pk-cuu'").run(T3);
  assert.equal(violations(db, c), 0);
  db.exec("UPDATE staff SET active = 1 WHERE id = 's-an'");
  assert.equal(violations(db, c), 1, "bật lại tài khoản còn ở Thùng rác (SQL tay)");
  db.prepare("UPDATE stf_staff_trash SET restored_at = ?, restored_by = 's-admin', restore_reason = 'Lấy lại', updated_at = ? WHERE id = ?").run(T3, T3, tr);
  assert.equal(violations(db, c), 0, "khôi phục rồi «Kích hoạt lại» là đường đúng");
});

test("R-STF-DAXOA-2: khi hệ thống có Toàn quyền, phải còn ít nhất một Toàn quyền đang hoạt động không ở Thùng rác; chưa ai từng giữ Toàn quyền (dữ liệu thử) không tính", () => {
  const c = one("R-STF-DAXOA-2");
  assert.equal(c.level, "fail");
  const db = thoXoa();
  assert.equal(violations(db, c), 0, "chưa ai giữ Toàn quyền: không xét");
  quyenThem(db, "s-admin", "SUPER_ADMIN");
  assert.equal(violations(db, c), 0, "một Toàn quyền đang hoạt động");
  quyenThem(db, "s-binh", "SUPER_ADMIN");
  taiKhoanVaoThungRac(db, "s-admin");
  assert.equal(violations(db, c), 1, "Toàn quyền duy nhất đang hoạt động ở Thùng rác; người kia đã ngưng");
  quyenThem(db, "s-cuu", "SUPER_ADMIN");
  assert.equal(violations(db, c), 0, "còn Toàn quyền khác đang hoạt động");
  db.exec("UPDATE staff SET active = 0 WHERE id = 's-cuu'");
  assert.equal(violations(db, c), 1, "Toàn quyền còn lại đã ngưng");
  db.exec("UPDATE staff SET active = 1 WHERE id = 's-cuu'");
  db.prepare("UPDATE stf_permission SET valid_to_at = ? WHERE id = 'p-s-cuu-SUPER_ADMIN'").run(T3);
  assert.equal(violations(db, c), 1, "dòng Toàn quyền đã đóng không tính");
  // Đợt sửa cuối Task 7b mục 19 (soát Task 7a, nhỏ 1): đóng TAY mọi dòng Toàn quyền — hệ thống không còn Toàn quyền nào ⇒ kiểm vẫn đỏ (điều kiện chạy: đã TỪNG có dòng SUPER_ADMIN, không
  // phải còn dòng mở — dạng cũ im lặng đúng lúc lỗi nó hứa bắt xảy ra).
  db.prepare("UPDATE stf_permission SET valid_to_at = ? WHERE permission_type_code = 'SUPER_ADMIN' AND valid_to_at IS NULL").run(T3);
  assert.equal(Number((db.prepare("SELECT count(*) AS n FROM stf_permission WHERE permission_type_code = 'SUPER_ADMIN' AND valid_to_at IS NULL").get() as { n: number }).n), 0);
  assert.equal(violations(db, c), 1, "mọi dòng Toàn quyền bị đóng tay: kiểm không im");
});

test("R-STF-DAXOA-2 dùng ĐÚNG câu «Toàn quyền còn lại» của lệnh Xoá tài khoản (DEM_TOAN_QUYEN_CON_LAI của staff, bỏ vế «khác tài khoản bị xoá») — sửa một bên quên bên kia ⇒ đỏ", async () => {
  const { DEM_TOAN_QUYEN_CON_LAI } = await import("./modules/staff/repository.ts");
  const gon = (s: string) => s.replace(/\s+/g, " ").trim();
  assert.equal(DEM_TOAN_QUYEN_CON_LAI.split(" AND s.id <> ?1").length - 1, 1, "câu của staff đổi dạng — sửa bài này");
  assert.ok(gon(one("R-STF-DAXOA-2").sql).includes(`${gon(DEM_TOAN_QUYEN_CON_LAI.replace(" AND s.id <> ?1", ""))} = 0`), "R-STF-DAXOA-2 lệch định nghĩa «Toàn quyền đang hoạt động, không ở Thùng rác»");
});

test("R-STF-DAXOA-3: tài khoản ở Thùng rác ⇔ hồ sơ của nó có dòng Thùng rác mở nguồn «tài khoản» — thiếu chiều nào cũng là vi phạm; tài khoản không hồ sơ, dòng đã khôi phục không tính", () => {
  const c = one("R-STF-DAXOA-3");
  assert.equal(c.level, "fail");
  const db = thoXoa();
  taiKhoanVaoThungRac(db, "s-an");
  hoSoVaoThungRac(db, "pty-s-an", { nguon: "TAI_KHOAN" });
  hoSoVaoThungRac(db, "pty-xa"); // hồ sơ không tài khoản, nguồn «hồ sơ»: ngoài luật này
  assert.equal(violations(db, c), 0, "một lô xoá tài khoản: hai dòng khớp");
  taiKhoanVaoThungRac(db, "s-cuu");
  assert.equal(violations(db, c), 1, "tài khoản ở Thùng rác mà hồ sơ của nó không có dòng mở");
  hoSoVaoThungRac(db, "pty-s-cuu", { nguon: "HO_SO" });
  assert.equal(violations(db, c), 1, "dòng của hồ sơ phải mang nguồn «tài khoản»");
  hoSoVaoThungRac(db, "pty-s-lai", { nguon: "TAI_KHOAN" });
  assert.equal(violations(db, c), 2, "chiều ngược: hồ sơ có dòng mở nguồn «tài khoản» mà tài khoản của nó không ở Thùng rác");
  db.prepare("UPDATE stf_staff_trash SET restored_at = ?, restored_by = 's-admin', restore_reason = 'Lấy lại', updated_at = ? WHERE staff_id = 's-an'").run(T3, T3);
  assert.equal(violations(db, c), 3, "khôi phục tài khoản mà quên dòng của hồ sơ");
  db.exec("INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at) VALUES ('s-khong-ho-so', '', '0901000099', 'x', 'sales', 0, '2026-09-01T00:00:00.000Z')");
  db.exec("UPDATE staff SET party_id = NULL WHERE id = 's-khong-ho-so'");
  taiKhoanVaoThungRac(db, "s-khong-ho-so");
  assert.equal(violations(db, c), 3, "tài khoản không hồ sơ: không xét");
});

// ---------------------------------------------------------------------------------------------------------------------
// R-CTL-XOA-1, R-PRC-XOA-1, R-BIL-XOA-1, R-CH-XOA-1 (ADR-0238 Phần 3, Task 5 Bước 3; ruling 7, 11 của sổ điều phối Phần 3): dịch vụ, vai trò, cấp, mức ở Thùng rác (dòng mở — view công bố
// `v_*_trash` của 0199). Lệnh Xoá chặn ở máy chủ (điều kiện + câu gác trong lô); trigger `xoa_*_trash_chua_tat` (ruling 11) chặn dòng Thùng rác của bản ghi chưa tắt; trigger khoá (`da_xoa:`) chặn
// bật lại / sửa bản ghi gốc và chặn chèn dòng con. Bốn kiểm là LƯỚI cho dữ liệu sửa tay — dựng thô: gỡ mọi trigger `xoa_dv_` / `xoa_ld_` / `xoa_cap_` / `xoa_muc_` của 0199, trigger của các
// bảng được gieo thẳng và khoá ngoại, để gieo theo mọi thứ tự như SQL gõ tay.
// ---------------------------------------------------------------------------------------------------------------------
const gonCau = (s: string): string => s.replace(/\s+/g, " ").trim();
const SQL_0199 = (): string => sqlText(FILES.find((f) => f.endsWith("_thung_rac_cau_hinh.sql"))!);
function boTrigger(db: DatabaseSync, bang: readonly string[]): void {
  for (const t of db.prepare(`SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name IN (${bang.map(() => "?").join(", ")})`).all(...bang) as { name: string }[]) db.exec(`DROP TRIGGER ${t.name}`);
}
function thoCauHinh(): DatabaseSync {
  const db = build();
  db.exec("PRAGMA foreign_keys = OFF");
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND (name LIKE 'xoa\\_dv\\_%' ESCAPE '\\' OR name LIKE 'xoa\\_ld\\_%' ESCAPE '\\' OR name LIKE 'xoa\\_cap\\_%' ESCAPE '\\' OR name LIKE 'xoa\\_muc\\_%' ESCAPE '\\')").all() as { name: string }[]) {
    db.exec(`DROP TRIGGER ${t.name}`);
  }
  boTrigger(db, ["catalog_override", "pty_role_type", "prc_beneficiary_role", "prc_rate_tier", "prc_commission_rule", "bil_service_credit_rule"]);
  return db;
}
const BANG_THUNG_RAC_CH = { dich_vu: ["ctl_service_trash", "catalog_code"], loai: ["pty_role_type_trash", "role_type_code"], cap: ["prc_rate_tier_trash", "tier_code"], muc: ["prc_commission_rule_trash", "rule_id"] } as const;
let soCh = 0;
/** Một dòng Thùng rác của bản ghi cấu hình `ma` (mở, lúc xoá `luc` — mặc định T2) — chèn thẳng như SQL gõ tay. */
function cauHinhVaoThungRac(db: DatabaseSync, loai: keyof typeof BANG_THUNG_RAC_CH, ma: string, luc = T2): string {
  const [bang, cot] = BANG_THUNG_RAC_CH[loai];
  const id = `trch-${++soCh}`;
  db.prepare(`INSERT INTO ${bang} (id, ${cot}, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 's-admin', NULL, ?, 's-admin', ?, 's-admin')`).run(id, ma, luc, luc, luc);
  return id;
}
function khoiPhucCauHinh(db: DatabaseSync, loai: keyof typeof BANG_THUNG_RAC_CH, id: string): void {
  db.prepare(`UPDATE ${BANG_THUNG_RAC_CH[loai][0]} SET restored_at = ?, restored_by = 's-admin', restore_reason = 'Lấy lại', updated_at = ? WHERE id = ?`).run(T4, T4, id);
}
const dichVuTho = (db: DatabaseSync, ma: string, hidden: 0 | 1 | null = null): void => {
  db.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES (?, ?, 'perPax', 300000, 1, '2026-01-01', '2026-01-01')").run(ma, `Tour ${ma}`);
  if (hidden !== null) db.prepare("INSERT INTO catalog_override (code, hidden, updated_at) VALUES (?, ?, ?)").run(ma, hidden, T1);
};
const loaiTho = (db: DatabaseSync, ma: string, o: { bat: 0 | 1; huong: 0 | 1 }): void => {
  db.prepare("INSERT INTO pty_role_type (code, name, role_group, is_partner_label, active, created_at, updated_at) VALUES (?, ?, 'OTHER', 1, ?, ?, ?)").run(ma, `Vai ${ma}`, o.bat, T1, T1);
  db.prepare("INSERT INTO prc_beneficiary_role (role_type_code, active, created_at, updated_at) VALUES (?, ?, ?, ?)").run(ma, o.huong, T1, T1);
};
const capTho = (db: DatabaseSync, ma: string, active: 0 | 1): void => {
  db.prepare("INSERT INTO prc_rate_tier (code, name, name_key, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(ma, `Cấp ${ma}`, ma.toLowerCase(), active, T1, T1);
};
const mucTho = (db: DatabaseSync, id: string, o: { tu: string; den: string | null; huy?: boolean; catalog?: string; replaces?: string; luc?: string }): void => {
  db.prepare(`INSERT INTO prc_commission_rule (id, target_role_code, scope, catalog_code, kind, rate_bp, valid_from_date, valid_to_date, voided_at, voided_by, replaces_id, created_at, updated_at)
      VALUES (?, 'TRAVEL_AGENCY', ?, ?, 'RATE', 100, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, o.catalog ? "SERVICE" : "ALL", o.catalog ?? null, o.tu, o.den, o.huy ? T1 : null, o.huy ? "s-admin" : null, o.replaces ?? null, o.luc ?? T1, o.luc ?? T1);
};

test("R-CTL-XOA-1: dịch vụ ở Thùng rác mà không còn dòng ghi đè «ngừng bán» (không có dòng ghi đè, hoặc dòng ghi đè hidden = 0) là vi phạm, đếm theo dịch vụ; dịch vụ còn sống, dịch vụ đã khôi phục không tính", () => {
  const c = one("R-CTL-XOA-1");
  assert.equal(c.level, "fail");
  const db = thoCauHinh();
  dichVuTho(db, "ZXA1", 1);
  dichVuTho(db, "ZXA2", 0); // ghi đè giá, vẫn đang bán
  dichVuTho(db, "ZXA3"); // chỉ rời Sheet / chưa từng ghi đè
  dichVuTho(db, "ZXA4", 0);
  assert.equal(violations(db, c), 0, "dịch vụ còn sống: đang bán là đúng luật");
  cauHinhVaoThungRac(db, "dich_vu", "ZXA1");
  assert.equal(violations(db, c), 0, "dịch vụ đã ngừng bán ở Thùng rác: đúng luật");
  const tr2 = cauHinhVaoThungRac(db, "dich_vu", "ZXA2");
  cauHinhVaoThungRac(db, "dich_vu", "ZXA3");
  assert.equal(violations(db, c), 2, "dòng ghi đè hidden = 0, không có dòng ghi đè — mỗi dịch vụ một vi phạm");
  db.prepare("UPDATE catalog_override SET hidden = 0 WHERE code = 'ZXA1'").run();
  assert.equal(violations(db, c), 3, "mở bán lại dịch vụ còn ở Thùng rác (SQL tay)");
  khoiPhucCauHinh(db, "dich_vu", tr2);
  assert.equal(violations(db, c), 2, "dịch vụ đã khôi phục không tính");
});

test("R-PRC-XOA-1: cấp ở Thùng rác chưa khoá; vai trò ở Thùng rác còn bật một trong hai cờ (pty_role_type, prc_beneficiary_role) hoặc là vai có sẵn; mức ở Thùng rác chưa huỷ mà ngày cuối chưa qua là vi phạm, đếm theo bản ghi; bản ghi đã tắt / đã ngừng, đã khôi phục không tính", () => {
  const c = one("R-PRC-XOA-1");
  assert.equal(c.level, "fail");
  const db = thoCauHinh();
  capTho(db, "MT_XOAKHOA", 0);
  capTho(db, "MT_XOAMO", 1);
  loaiTho(db, "LD_XOATAT", { bat: 0, huong: 0 });
  loaiTho(db, "LD_XOAHUONG", { bat: 0, huong: 1 });
  loaiTho(db, "LD_XOABAT", { bat: 1, huong: 0 });
  mucTho(db, "muc-huy", { tu: vnNgay(-30), den: null, huy: true });
  mucTho(db, "muc-ngung", { tu: vnNgay(-30), den: vnNgay(-1) });
  mucTho(db, "muc-hom-nay", { tu: vnNgay(-30), den: vnNgay(0) });
  mucTho(db, "muc-mo", { tu: vnNgay(-30), den: null });
  mucTho(db, "muc-sap", { tu: vnNgay(5), den: vnNgay(10) });
  assert.equal(violations(db, c), 0, "chưa bản ghi nào ở Thùng rác");
  const ok = [cauHinhVaoThungRac(db, "cap", "MT_XOAKHOA"), cauHinhVaoThungRac(db, "loai", "LD_XOATAT"), cauHinhVaoThungRac(db, "muc", "muc-huy"), cauHinhVaoThungRac(db, "muc", "muc-ngung")];
  assert.equal(ok.length, 4);
  assert.equal(violations(db, c), 0, "cấp đã khoá, vai trò tắt cả hai cờ, mức đã huỷ, mức ngày cuối hôm qua: đúng luật");
  const capMo = cauHinhVaoThungRac(db, "cap", "MT_XOAMO");
  assert.equal(violations(db, c), 1, "cấp chưa khoá");
  cauHinhVaoThungRac(db, "loai", "LD_XOAHUONG");
  assert.equal(violations(db, c), 2, "vai trò đã tắt mà dòng được hưởng còn bật (nửa chỉ ở máy chủ — ruling 11)");
  cauHinhVaoThungRac(db, "loai", "LD_XOABAT");
  cauHinhVaoThungRac(db, "loai", "TRAVEL_AGENCY");
  assert.equal(violations(db, c), 4, "vai trò còn bật; vai có sẵn (không phải loại do người dùng thêm)");
  cauHinhVaoThungRac(db, "muc", "muc-hom-nay");
  cauHinhVaoThungRac(db, "muc", "muc-mo");
  cauHinhVaoThungRac(db, "muc", "muc-sap");
  assert.equal(violations(db, c), 7, "mức kết thúc HÔM NAY vẫn áp hôm nay; mức không ngày cuối; mức sắp áp");
  db.prepare("UPDATE prc_rate_tier SET active = 1 WHERE code = 'MT_XOAKHOA'").run();
  db.prepare("UPDATE prc_beneficiary_role SET active = 1 WHERE role_type_code = 'LD_XOATAT'").run();
  db.prepare("UPDATE prc_commission_rule SET voided_at = NULL, voided_by = NULL WHERE id = 'muc-huy'").run();
  assert.equal(violations(db, c), 10, "bật lại cấp, dòng được hưởng, bỏ dấu huỷ khi còn ở Thùng rác (SQL tay)");
  khoiPhucCauHinh(db, "cap", capMo);
  assert.equal(violations(db, c), 9, "cấp đã khôi phục không tính");
});

test("R-PRC-XOA-1 vế mức dùng ĐÚNG vị từ «đã ngừng hoặc đã huỷ» của pricing (mucDaNgungHoacHuy — hieuLuc / conApHoacSap): mỗi dòng mức ở Thùng rác là vi phạm khi và chỉ khi hàm máy chủ nói «chưa ngừng»", async () => {
  const { mucDaNgungHoacHuy } = await import("./modules/pricing/rules.ts");
  const c = one("R-PRC-XOA-1");
  const ca: { tu: string; den: string | null; huy: boolean }[] = [];
  for (const huy of [false, true]) {
    for (const [tu, den] of [[-30, null], [-30, -1], [-30, 0], [-30, 1], [-1, -1], [0, 0], [3, null], [3, 9]] as [number, number | null][]) ca.push({ tu: vnNgay(tu), den: den === null ? null : vnNgay(den), huy });
  }
  for (const [i, m] of ca.entries()) {
    const db = thoCauHinh();
    mucTho(db, `muc-ca-${i}`, m);
    cauHinhVaoThungRac(db, "muc", `muc-ca-${i}`);
    const mayChu = mucDaNgungHoacHuy({ validFrom: m.tu, validTo: m.den, daHuy: m.huy }, vnNgay(0));
    assert.equal(violations(db, c), mayChu ? 0 : 1, `dòng ${JSON.stringify(m)}: hàm máy chủ nói ${mayChu ? "đã ngừng / đã huỷ" : "chưa ngừng"}`);
  }
});

test("R-BIL-XOA-1: dấu «Trả sau theo dịch vụ» theo DỊCH VỤ còn mở hoặc đóng ở tương lai trỏ dịch vụ ở Thùng rác là vi phạm, đếm theo dòng; dấu đã gỡ, dấu theo NHÓM, dịch vụ còn sống hay đã khôi phục không tính", () => {
  const c = one("R-BIL-XOA-1");
  assert.equal(c.level, "fail");
  const db = thoCauHinh();
  for (const ma of ["ZXB1", "ZXB2", "ZXB3"]) dichVuTho(db, ma, 1);
  const dau = (id: string, kind: "SERVICE" | "GROUP", ma: string, den: string | null) =>
    db.prepare("INSERT INTO bil_service_credit_rule (id, target_kind, target_code, due_hours, grace_hours, valid_from, valid_to, created_at, updated_at) VALUES (?, ?, ?, 24, 0, ?, ?, ?, ?)").run(id, kind, ma, T1, den, T1, T1);
  dau("ts-mo", "SERVICE", "ZXB1", null);
  dau("ts-da-go", "SERVICE", "ZXB2", T2);
  dau("ts-dong-sau", "SERVICE", "ZXB2", "2999-01-01T00:00:00.000Z");
  dau("ts-nhom", "GROUP", "ZXB3", null);
  assert.equal(violations(db, c), 0, "dịch vụ còn sống: dấu mở là đúng luật");
  const tr1 = cauHinhVaoThungRac(db, "dich_vu", "ZXB1");
  cauHinhVaoThungRac(db, "dich_vu", "ZXB2");
  cauHinhVaoThungRac(db, "dich_vu", "ZXB3");
  assert.equal(violations(db, c), 2, "dấu mở, dấu đóng ở tương lai — dấu đã gỡ và dấu theo NHÓM trùng mã không tính");
  khoiPhucCauHinh(db, "dich_vu", tr1);
  assert.equal(violations(db, c), 1, "dịch vụ đã khôi phục không tính");
});

test("R-CTL-XOA-1, R-PRC-XOA-1, R-BIL-XOA-1 dùng ĐÚNG định nghĩa của lớp chặn: điều kiện của trigger `xoa_*_trash_chua_tat` (0199, ruling 11), câu gác «dòng được hưởng vẫn tắt» của lô Xoá vai trò (pricing), câu đếm «Trả sau theo dịch vụ» của điều kiện Xoá dịch vụ (billing) — sửa một bên quên bên kia ⇒ đỏ", async () => {
  const sql = SQL_0199();
  const dieuKienTrigger = (ten: string): string => {
    const m = new RegExp(`CREATE TRIGGER ${ten} BEFORE INSERT ON \\w+\\s+WHEN NEW\\.restored_at IS NULL AND (NOT EXISTS [^;]+?)\\s+BEGIN SELECT RAISE\\(ABORT, 'chua_tat:`).exec(sql);
    assert.ok(m, `không thấy trigger ${ten} ở 0199 — đổi dạng thì sửa bài này`);
    return gonCau(m[1]!.replaceAll("NEW.", "x."));
  };
  assert.ok(gonCau(one("R-CTL-XOA-1").sql).includes(dieuKienTrigger("xoa_dv_trash_chua_tat")), "R-CTL-XOA-1 lệch trigger «dịch vụ đã ngừng bán mới vào được Thùng rác»");
  const prc = gonCau(one("R-PRC-XOA-1").sql);
  for (const t of ["xoa_cap_trash_chua_tat", "xoa_ld_trash_chua_tat", "xoa_muc_trash_chua_tat"]) assert.ok(prc.includes(dieuKienTrigger(t)), `R-PRC-XOA-1 lệch trigger ${t}`);
  const repo = readFileSync(new URL("./modules/pricing/thung-rac-repo.ts", import.meta.url), "utf8");
  const gac = /const GAC_LOAI_CON_HUONG = defineSql\("pricing", "xoa_loai_gac_con_huong",\s*`SELECT json_extract\('\{\}', '\$\{DAU_LOAI_CON_HUONG\}'\) WHERE (EXISTS \(SELECT 1 FROM prc_beneficiary_role b WHERE [^`]+\))`\);/.exec(repo);
  assert.ok(gac, "không thấy câu gác GAC_LOAI_CON_HUONG ở pricing/thung-rac-repo.ts — đổi dạng thì sửa bài này");
  assert.equal(gac[1]!.split("?1").length - 1, 1, "câu gác: đúng một tham số ?1 (mã vai trò)");
  assert.ok(prc.includes(gonCau(gac[1]!.replace("?1", "x.role_type_code"))), "R-PRC-XOA-1 lệch câu gác «dòng được hưởng vẫn tắt» (nửa chỉ ở máy chủ — ruling 11)");
  const { DEM_DAU_TRA_SAU_THEO_DICH_VU } = await import("./modules/billing/tra-sau-dich-vu-repo.ts");
  assert.equal(DEM_DAU_TRA_SAU_THEO_DICH_VU.split("r.target_code = ?1").length - 1, 1, "câu đếm của billing đổi dạng — sửa bài này");
  const bil = gonCau(DEM_DAU_TRA_SAU_THEO_DICH_VU.replace("r.target_code = ?1", "r.target_code IN (SELECT t.catalog_code FROM v_ctl_service_trash t)").replaceAll("?2", "strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"));
  assert.equal(gonCau(one("R-BIL-XOA-1").sql), `SELECT ${bil}`, "R-BIL-XOA-1 lệch câu đếm «Trả sau theo dịch vụ» của điều kiện Xoá dịch vụ (tập mã ?1 ⇒ dịch vụ ở Thùng rác, bây giờ ?2 ⇒ giờ ISO UTC)");
});

test("R-CH-XOA-1 (ruling 7): dòng cấu hình con tạo SAU lúc bản ghi nó trỏ tới vào Thùng rác là vi phạm, đếm theo dòng — dịch vụ (nhóm, dấu Có vé theo DỊCH VỤ, điều kiện phí «dịch vụ», mức theo dịch vụ), vai trò (vai của hồ sơ, phiếu đăng ký phần cá nhân và phần tổ chức, chính sách mở đăng ký theo chuỗi mã), cấp (điều kiện phí «cấp»), mức (dòng thay thế, số theo loại khách); dòng tạo TRƯỚC lúc xoá, cột phân loại khác, bản ghi đã khôi phục không tính", () => {
  const c = one("R-CH-XOA-1");
  assert.equal(c.level, "fail");
  const db = thoCauHinh();
  boTrigger(db, ["ctl_service_group", "ctl_service_ticket_flag", "prc_transfer_fee_condition", "pty_party_role", "dk_registration", "dk_policy", "prc_commission_rule_pax"]);
  dichVuTho(db, "ZXC1", 1);
  dichVuTho(db, "ZXC2", 1);
  loaiTho(db, "LD_XOALUOI", { bat: 0, huong: 0 });
  capTho(db, "MT_XOALUOI", 0);
  mucTho(db, "muc-luoi", { tu: "2025-01-01", den: "2025-06-30" });
  const cotChinhSach = (db.prepare("PRAGMA table_info(dk_policy)").all() as { name: string }[]).map((x) => x.name);
  const chinhSach = (id: string, ma: string, luc: string) => db.prepare(`INSERT INTO dk_policy (${cotChinhSach.join(", ")}) SELECT ${cotChinhSach.map((x) => (x === "id" ? "?" : x === "open_role_codes" ? "?" : x === "valid_from_at" || x === "created_at" || x === "updated_at" ? "?" : x)).join(", ")}
      FROM dk_policy ORDER BY valid_from_at LIMIT 1`).run(...cotChinhSach.flatMap((x) => (x === "id" ? [id] : x === "open_role_codes" ? [ma] : x === "valid_from_at" || x === "created_at" || x === "updated_at" ? [luc] : [])));
  /** Mỗi bảng con một dòng (một dòng cho mỗi vế của kiểm), tạo lúc `luc`; `seq` cho nhóm, hậu tố chữ cho mã phiếu. */
  const con = (luc: string, seq: number, hau: string): void => {
    db.prepare("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES (?, 'ZXC1', NULL, ?, ?, ?, ?)").run(`sg-${hau}`, seq, luc, luc, luc);
    db.prepare("INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, updated_at) VALUES (?, 'SERVICE', 'ZXC1', 1, ?, ?, ?)").run(`cv-${hau}`, luc, luc, luc);
    db.prepare("INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, updated_at) VALUES (?, 'SERVICE', 'ZXC1', ?, ?)").run(`tf-dv-${hau}`, luc, luc);
    mucTho(db, `muc-dv-${hau}`, { tu: "2027-01-01", den: null, catalog: "ZXC1", luc });
    db.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'LD_XOALUOI', '2026-01-01', ?, ?)").run(`vai-${hau}`, seq === 1 ? "pty-xa" : "pty-s-an", luc, luc); // một dòng vai mở mỗi hồ sơ (chỉ mục pty_party_role_open_uq)
    db.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'LD_XOALUOI', ?, ?)").run(`DK_CANHANX${hau}`, luc, luc);
    db.prepare("INSERT INTO dk_registration (id, kind, status, role_code, org_role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', '', 'LD_XOALUOI', ?, ?)").run(`DK_TOCHUCX${hau}`, luc, luc);
    chinhSach(`cs-${hau}`, "GUIDE_FREELANCE,LD_XOALUOI", luc);
    db.prepare("INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, updated_at) VALUES (?, 'TIER', 'MT_XOALUOI', ?, ?)").run(`tf-cap-${hau}`, luc, luc);
    mucTho(db, `muc-thay-${hau}`, { tu: "2027-01-01", den: null, replaces: "muc-luoi", luc });
  };
  con(T1, 1, "A");
  db.prepare("INSERT INTO prc_commission_rule_pax (rule_id, adult_amount, child_amount, senior_amount, created_at, updated_at) VALUES ('muc-luoi', 0, 0, 0, ?, ?)").run(T1, T1);
  const tr = [cauHinhVaoThungRac(db, "dich_vu", "ZXC1"), cauHinhVaoThungRac(db, "loai", "LD_XOALUOI"), cauHinhVaoThungRac(db, "cap", "MT_XOALUOI"), cauHinhVaoThungRac(db, "muc", "muc-luoi")] as const;
  assert.equal(violations(db, c), 0, "dòng con tạo TRƯỚC lúc xoá (T1 < T2): lịch sử hợp lệ");
  // Sau lúc xoá nhưng KHÔNG trỏ bản ghi đã xoá: cột phân loại khác (dấu Có vé theo NHÓM trùng mã, điều kiện phí «khu vực» trùng chữ), dịch vụ còn sống, chuỗi mã gần giống.
  db.prepare("INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, updated_at) VALUES ('cv-nhom', 'GROUP', 'ZXC1', 1, ?, ?, ?)").run(T3, T3, T3);
  db.prepare("INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, updated_at) VALUES ('tf-vung', 'ZONE', 'ZXC1', ?, ?)").run(T3, T3);
  db.prepare("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES ('sg-song', 'ZXC2', NULL, 1, ?, ?, ?)").run(T3, T3, T3);
  chinhSach("cs-gan-giong", "LD_XOALUOIX", T5);
  assert.equal(violations(db, c), 0, "cột phân loại khác, dịch vụ còn sống, mã chỉ gần giống: không tính");
  con(T3, 2, "B");
  assert.equal(violations(db, c), 10, "mười vế: nhóm, dấu Có vé, điều kiện phí «dịch vụ», mức theo dịch vụ; vai của hồ sơ, phiếu phần cá nhân, phần tổ chức, chính sách mở đăng ký; điều kiện phí «cấp»; dòng thay thế mức");
  db.prepare("UPDATE prc_commission_rule_pax SET created_at = ? WHERE rule_id = 'muc-luoi'").run(T3);
  assert.equal(violations(db, c), 11, "số theo loại khách của mức đã xoá tạo sau lúc xoá");
  khoiPhucCauHinh(db, "dich_vu", tr[0]);
  assert.equal(violations(db, c), 7, "dịch vụ đã khôi phục: bốn vế của dịch vụ hết tính");
  khoiPhucCauHinh(db, "loai", tr[1]);
  khoiPhucCauHinh(db, "cap", tr[2]);
  khoiPhucCauHinh(db, "muc", tr[3]);
  assert.equal(violations(db, c), 0, "mọi bản ghi đã khôi phục");
});

test("R-CH-XOA-1 (N1 — đợt sửa cuối): dòng con gõ tay bằng datetime('now') (có dấu cách, không có T) cùng ngày SAU lúc xoá vẫn là vi phạm — so mốc bằng julianday, không so chữ", () => {
  const c = one("R-CH-XOA-1");
  const db = thoCauHinh();
  boTrigger(db, ["ctl_service_ticket_flag"]);
  dichVuTho(db, "ZXN1", 1);
  cauHinhVaoThungRac(db, "dich_vu", "ZXN1"); // deleted_at = T2 = 2026-09-21T02:00:00.000Z
  const co = (id: string, luc: string) => db.prepare("INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, updated_at) VALUES (?, 'SERVICE', 'ZXN1', 1, ?, ?, ?)").run(id, luc, luc, luc);
  co("cv-n1-truoc", "2026-09-21 01:00:00");
  assert.equal(violations(db, c), 0, "dòng dạng datetime('now') TRƯỚC lúc xoá: hợp lệ");
  co("cv-n1-sau", "2026-09-21 03:00:00");
  assert.equal(violations(db, c), 1, "dòng dạng datetime('now') cùng ngày SAU lúc xoá ⇒ vi phạm (so chữ bỏ sót)");
});

test("R-CH-XOA-1 lấy ĐÚNG danh sách bảng con từ trigger chặn chèn của migration 0199 (nguồn — ruling 7): mỗi trigger `xoa_<loại>_<bảng>` BEFORE INSERT báo `da_xoa:` trên bảng có cột thời điểm tạo là MỘT vế, cùng điều kiện nối và cột phân loại — thêm trigger mà quên kiểm này ⇒ đỏ", () => {
  const db = build();
  const coLucTao = (bang: string): boolean => (db.prepare(`PRAGMA table_info(${bang})`).all() as { name: string }[]).some((x) => x.name === "created_at");
  const ve: string[] = [];
  const khongLucTao: string[] = [];
  for (const m of SQL_0199().matchAll(/CREATE TRIGGER (xoa_(?:dv|ld|cap|muc)_\w+) BEFORE INSERT ON (\w+)\s+WHEN ([^;]+?)\s+BEGIN SELECT RAISE\(ABORT, 'da_xoa:/g)) {
    const [, ten, bang, dk] = m;
    if (!coLucTao(bang!)) {
      khongLucTao.push(bang!);
      continue;
    }
    const p = /^(?:(NEW\.\w+ = '\w+') AND )?EXISTS \(SELECT 1 FROM (v_\w+_trash) t WHERE (.+)\)$/.exec(gonCau(dk!));
    assert.ok(p, `${ten}: điều kiện trigger đổi dạng — sửa bài này`);
    const [, phanLoai, view, noi] = p;
    ve.push(`(SELECT count(*) FROM ${bang} c JOIN ${view} t ON ${noi!.replaceAll("NEW.", "c.")} WHERE ${phanLoai ? `${phanLoai.replaceAll("NEW.", "c.")} AND ` : ""}julianday(c.created_at) > julianday(t.deleted_at))`);
  }
  assert.deepEqual(khongLucTao, ["catalog_override"], "chỉ bảng ghi đè dịch vụ không có cột thời điểm tạo — trạng thái «ngừng bán» của nó do R-CTL-XOA-1 canh");
  assert.ok(ve.length >= 20, `đọc được ${ve.length} trigger chặn chèn của 0199 — quá ít, bộ đọc hỏng`);
  assert.equal(gonCau(one("R-CH-XOA-1").sql), `SELECT ${ve.join(" + ")}`, "R-CH-XOA-1 lệch danh sách trigger chặn chèn của 0199 (bảng, điều kiện nối, cột phân loại, thứ tự)");
});

test("R-AUT-MFA-1: tài khoản NỘI BỘ đang hoạt động không yếu tố sống, không ân hạn, không cửa sổ bật lại là vi phạm; có một trong ba thì không", () => {
  const db = build(); // migration 0101 đặt ân hạn cho s-admin, s-an, s-cuu, s-lai (đang hoạt động, có quyền nội bộ)
  assert.equal(violations(db, one("R-AUT-MFA-1")), 0);
  boHan(db, "s-an");
  assert.equal(violations(db, one("R-AUT-MFA-1")), 1);
  db.prepare("UPDATE staff SET mfa_enroll_until = ? WHERE id = 's-an'").run(T2);
  assert.equal(violations(db, one("R-AUT-MFA-1")), 0, "cửa sổ bật lại 24 giờ");
  boHan(db, "s-an");
  addFactor(db, { id: "f-an-cu", staffId: "s-an", to: T2 });
  assert.equal(violations(db, one("R-AUT-MFA-1")), 1, "yếu tố đã kết thúc không tính");
  addFactor(db, { id: "f-an", staffId: "s-an" });
  assert.equal(violations(db, one("R-AUT-MFA-1")), 0, "yếu tố sống");
  db.prepare("UPDATE staff SET mfa_grace_until = ? WHERE id = 's-cuu'").run("2020-01-01T00:00:00.000Z");
  assert.equal(violations(db, one("R-AUT-MFA-1")), 0, "ân hạn ĐÃ QUA vẫn là 'có hạn' (cổng đăng nhập chặn 403 — đúng luật, không phải lỗi dữ liệu)");
});

test("R-AUT-MFA-1: tài khoản đã ngưng, tài khoản chỉ quyền bên ngoài, tài khoản không còn quyền nào KHÔNG tính (khớp isInternal của auth)", () => {
  const db = build();
  boHan(db, "s-binh"); // đã ngưng
  db.exec(`INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at) VALUES
           ('s-tx', '', '0901000011', 'x', 'sales', 1, '${T1}'), ('s-rong', '', '0901000010', 'x', 'sales', 1, '${T1}')`);
  // ADR-0185 Đ2 (trigger lc1c): tài khoản Đối tác phải có hồ sơ mang vai trò đối tác — gieo hồ sơ + vai Công ty lữ hành TRƯỚC quyền.
  db.exec(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('pty-s-dt', 'PERSON', 'Đối Tác', 1, '${T1}', '${T1}')`);
  db.exec(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-s-dt', 'pty-s-dt', 'TRAVEL_AGENCY', '2026-01-01', '${T1}', '${T1}')`);
  db.exec(`INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES ('s-dt', '', '0901000009', 'x', 'sales', 1, '${T1}', 'pty-s-dt')`);
  db.exec(`INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES
           ('p-dt', 's-dt', 'PARTNER', '${T1}', '${T1}', '${T1}'), ('p-tx', 's-tx', 'DRIVER_PARTNER', '${T1}', '${T1}', '${T1}')`);
  assert.equal(violations(db, one("R-AUT-MFA-1")), 0);
  // Lai (SALES + PARTNER) là nội bộ: isInternal = có một quyền KHÔNG phải bên ngoài.
  assert.equal(isInternal(["SALES", "PARTNER"]), true);
  assert.equal(isInternal(["PARTNER", "DRIVER_PARTNER"]), false);
  assert.equal(isInternal([]), false);
  boHan(db, "s-lai");
  assert.equal(violations(db, one("R-AUT-MFA-1")), 1);
});

test("R-AUT-MFA-1: danh sách quyền bên ngoài trong SQL khớp ĐÚNG EXTERNAL_PERMISSIONS (thêm quyền bên ngoài mới mà quên kiểm này → đỏ)", () => {
  const m = one("R-AUT-MFA-1").sql.match(/NOT IN \(([^)]*)\)/);
  assert.ok(m, "kiểm phải liệt kê quyền bên ngoài bằng NOT IN (…)");
  assert.deepEqual(m[1]!.split(",").map((x) => x.trim().replace(/'/g, "")).sort(), [...EXTERNAL_PERMISSIONS].sort());
});

test("R-AUT-MFA-2: hai yếu tố SỐNG cùng loại của một người (chỉ mục aut_mfa_factor_one_live đã mất) là MỘT vi phạm; khác loại / đã kết thúc không tính", () => {
  const db = build();
  addFactor(db, { id: "f1", staffId: "s-an" });
  addFactor(db, { id: "f2", staffId: "s-an", kind: "EMAIL" });
  addFactor(db, { id: "f3", staffId: "s-an", to: T2 });
  assert.equal(violations(db, one("R-AUT-MFA-2")), 0);
  db.exec("DROP INDEX aut_mfa_factor_one_live");
  addFactor(db, { id: "f4", staffId: "s-an" });
  addFactor(db, { id: "f5", staffId: "s-an" });
  assert.equal(violations(db, one("R-AUT-MFA-2")), 1, "đếm theo (người, loại), không theo dòng");
});

test("R-AUT-MFA-3: máy được tin chưa thu hồi của tài khoản đã ngưng là vi phạm (kể cả đã quá hạn); đã thu hồi / tài khoản đang hoạt động không tính", () => {
  const db = build();
  addTrusted(db, { id: "t-an", staffId: "s-an" });
  addTrusted(db, { id: "t-binh-cu", staffId: "s-binh", revoked: true });
  assert.equal(violations(db, one("R-AUT-MFA-3")), 0);
  addTrusted(db, { id: "t-binh", staffId: "s-binh", expires: T2 });
  assert.equal(violations(db, one("R-AUT-MFA-3")), 1, "lô ngưng thu hồi mọi máy chưa thu hồi, không lọc hạn");
});

// ---------------------------------------------------------------------------------------------------------------------
// R-ADR13-1 (ADR-0013 điều 5, chủ dự án chọn B 2026-09-24): tài khoản đang hoạt động ⇒ hồ sơ của nó đang hoạt động. Chiều ngược lại hợp lệ ("tạm khoá").
// ---------------------------------------------------------------------------------------------------------------------
test("R-ADR13-1: tài khoản đang hoạt động mà hồ sơ bị ngưng là vi phạm (fail); tài khoản ngưng + hồ sơ hoạt động thì không", () => {
  const c = one("R-ADR13-1");
  assert.equal(c.level, "fail");
  const db = build();
  assert.equal(violations(db, c), 0);
  db.exec("UPDATE staff SET active = 0 WHERE id = 's-an'");
  assert.equal(violations(db, c), 0, "tạm khoá: tài khoản ngưng, hồ sơ vẫn hoạt động — hợp lệ");
  db.exec("UPDATE pty_party SET active = 0 WHERE id = 'pty-s-admin'");
  assert.equal(violations(db, c), 1);
  db.exec("UPDATE pty_party SET active = 0 WHERE id = 'pty-s-binh'");
  assert.equal(violations(db, c), 1, "Bình đã ngưng tài khoản nên hồ sơ ngưng không tính");
});

// ---------------------------------------------------------------------------------------------------------------------
// R-LC-1 / R-LC-3 (ADR-0018, migration 0024 — hai trigger luật cứng LC-1/LC-3 là lưới thứ nhất, chặn lúc ghi). Các kiểm dưới đây
// là LƯỚI THỨ HAI (P21) cho dữ liệu sửa tay bằng SQL trên D1 thật (trigger có thể bị gỡ/sửa nhầm hoặc dữ liệu được ghi thẳng).
// `schemaWithoutGuards`/`guardSeed` dựng dữ liệu vi phạm bằng cách gỡ bốn trigger luật cứng trước khi chèn — mô phỏng đúng tình huống kiểm phải bắt.
// ADR-0048: LC-1 tạo lại CÙNG TÊN ở migration *_tai_xe_doi_tac (nghĩa mới: quyền bên ngoài = Đối tác hoặc Tài xế đối tác) và thêm trigger LC-1b
// (lc1b_stf_permission_driver_partner_alone — gỡ thêm để dựng được tài khoản lai).
// ---------------------------------------------------------------------------------------------------------------------
/** Schema đầy đủ NHƯNG gỡ bốn trigger luật cứng — để dựng được dữ liệu vi phạm (như dữ liệu sửa tay bằng SQL trên D1 thật) mà kiểm phải bắt. */
function schemaWithoutGuards(): DatabaseSync {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of FILES) db.exec(sqlText(f));
  db.exec("DROP TRIGGER lc1_stf_permission_external_partner_only; DROP TRIGGER pty_party_role_group_conflict_ins; DROP TRIGGER pty_party_role_group_conflict_upd;");
  db.exec("DROP TRIGGER lc1b_stf_permission_driver_partner_alone;");
  db.exec("DROP TRIGGER lc1c_stf_permission_partner_needs_role;"); // ADR-0185 Đ2: dựng được tài khoản Đối tác thiếu vai trò (R-LC-1c phải bắt)
  db.exec("DROP TRIGGER lc1d_stf_permission_link_only_partner;"); // ADR-0213 Đ9: dựng được tài khoản chỉ có liên kết mà giữ quyền khác Đối tác (R-TC-3 phải bắt)
  return db;
}
function guardSeed(db: DatabaseSync, id: string, roles: string[], perms: string[]): void {
  db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(`p-${id}`, id, T1, T1);
  db.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(`p-${id}`, id, T1, T1);
  db.prepare("INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES (?, '', ?, 'x', 'sales', 1, ?, ?)").run(id, `09${id.padStart(8, "0").slice(-8)}`, T1, `p-${id}`);
  roles.forEach((r, i) => db.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, NULL, '2026-09-20', ?, ?)").run(`r-${id}-${i}`, `p-${id}`, r, T1, T1));
  perms.forEach((p) => db.prepare("INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(`g-${id}-${p}`, id, p, T1, T1, T1));
}

test("R-LC-1 (ADR-0048 B2.1): tài khoản có vai bên ngoài mà giữ quyền KHÔNG phải quyền bên ngoài → vi phạm; Đối tác hoặc Tài xế đối tác → 0", () => {
  const db = schemaWithoutGuards();
  guardSeed(db, "11", ["COLLABORATOR"], ["PARTNER"]);
  guardSeed(db, "12", ["SALES_STAFF"], ["SALES"]);
  guardSeed(db, "14", ["DRIVER_EXTERNAL"], ["DRIVER_PARTNER"]);
  assert.equal(violations(db, one("R-LC-1")), 0, "Tài xế đối tác giữ DRIVER_PARTNER không còn là vi phạm LC-1");
  guardSeed(db, "13", ["TAXI_DRIVER"], ["PARTNER", "SALES"]);
  assert.equal(violations(db, one("R-LC-1")), 1);
  guardSeed(db, "15", ["DRIVER_EXTERNAL"], ["DRIVER"]);
  assert.equal(violations(db, one("R-LC-1")), 2, "vai bên ngoài giữ quyền tài xế CÔNG TY (DRIVER) → vi phạm");
  assert.equal(one("R-LC-1").level, "fail");
});

test("R-LC-1b (ADR-0048 B2.2, B2.3): tài khoản giữ Tài xế đối tác kèm BẤT KỲ quyền nào khác (đang mở) → vi phạm (đếm tài khoản); chỉ Tài xế đối tác → 0", () => {
  const c = one("R-LC-1b");
  assert.equal(c.level, "fail");
  const db = schemaWithoutGuards();
  guardSeed(db, "41", ["DRIVER_EXTERNAL"], ["DRIVER_PARTNER"]);
  guardSeed(db, "42", ["TAXI_DRIVER"], ["PARTNER"]);
  assert.equal(violations(db, c), 0);
  guardSeed(db, "43", ["DRIVER_EXTERNAL"], ["DRIVER_PARTNER", "PARTNER"]);
  assert.equal(violations(db, c), 1);
  guardSeed(db, "44", [], ["DRIVER_PARTNER", "SALES", "ACCOUNTING"]);
  assert.equal(violations(db, c), 2, "một tài khoản lai = MỘT vi phạm, dù kèm nhiều quyền");
  // Dòng quyền ĐÃ ĐÓNG không tính (LC-1b chỉ đếm dòng đang mở — khớp trigger).
  db.prepare("UPDATE stf_permission SET valid_to_at = ? WHERE staff_id = '43' AND permission_type_code = 'PARTNER'").run(T2);
  assert.equal(violations(db, c), 1);
});

// ---- LC-1c (ADR-0185 Đ2 (a) mục 3, Đ3 — chủ duyệt 2026-11-08). Trigger lc1c (migration 0149) chặn lúc MỞ quyền Đối tác; R-LC-1c là lưới cho dữ liệu cũ, vai trò
// bị đóng về sau, SQL gõ tay; câu đọc của chủ (scripts/cau-doc-doi-tac-thieu-vai-tro.mjs) là lối soát một lần. Ba nơi một điều kiện (kế hoạch K5) — bài H4 đối chiếu
// theo HÀNH VI. Hàng rào H4 (docs/SO-HANG-RAO.md): bỏ vế «vai trò do Kế toán thêm» khỏi R-LC-1c ⇒ hai bài dưới ĐỎ.
/** Mã tài khoản (đã xếp) mà câu đọc của chủ trả về. */
const cauDocTaiKhoan = (db: DatabaseSync): string[] => (db.prepare(CAU_DOC_TAI_KHOAN).all() as { id: string }[]).map((r) => r.id).sort();
const NHAN_THU = "NHAN_LC1C"; // vai trò do Kế toán thêm (nhóm OTHER, cờ nhãn đối tác) — chèn thẳng bảng loại vai như src/migrations-lc1c.test.ts
const themLoaiNhan = (db: DatabaseSync) =>
  db.prepare("INSERT INTO pty_role_type (code, name, sort_order, role_group, is_partner_label) VALUES (?, 'Loại thử LC-1c', 90, 'OTHER', 1)").run(NHAN_THU);

test("R-LC-1c (ADR-0185 Đ3): tài khoản đang hoạt động giữ Đối tác mà hồ sơ không mở vai nhóm bên ngoài, không mang vai trò do Kế toán thêm → vi phạm (đếm tài khoản); câu đọc của chủ trả đúng các tài khoản đó", () => {
  const c = one("R-LC-1c");
  assert.equal(c.level, "fail");
  const db = schemaWithoutGuards();
  themLoaiNhan(db);
  const thay = (n: number, ids: string[], ly: string) => {
    assert.equal(violations(db, c), n, ly);
    assert.deepEqual(cauDocTaiKhoan(db), ids, `câu đọc của chủ: ${ly}`);
  };
  guardSeed(db, "51", ["STAFF"], ["PARTNER"]);
  thay(1, ["51"], "hồ sơ chỉ vai STAFF (hình dạng tài khoản kiểu cũ)");
  guardSeed(db, "52", ["TRAVEL_AGENCY"], ["PARTNER"]);
  guardSeed(db, "53", [NHAN_THU], ["PARTNER"]);
  guardSeed(db, "54", ["DRIVER_EXTERNAL"], ["PARTNER"]);
  thay(1, ["51"], "Công ty lữ hành, vai trò do Kế toán thêm, chỉ Tài xế đối tác (ca lọt có ghi, K5) không tính");
  guardSeed(db, "55", ["STAFF"], ["PARTNER", "SALES"]);
  thay(2, ["51", "55"], "tài khoản lai kiểu cũ: MỘT vi phạm dù giữ nhiều quyền");
  db.prepare("UPDATE staff SET active = 0 WHERE id = '51'").run();
  thay(1, ["55"], "tài khoản đã ngưng không tính");
  db.prepare("UPDATE stf_permission SET valid_to_at = ? WHERE staff_id = '55' AND permission_type_code = 'PARTNER'").run(T2);
  thay(0, [], "dòng Đối tác đã đóng không tính");
  db.prepare("UPDATE pty_party_role SET valid_to_date = '2026-10-01' WHERE party_id = 'p-52'").run();
  thay(1, ["52"], "vai trò đối tác bị kết thúc SAU khi mở quyền (trigger chỉ canh lúc mở) — kiểm này bắt");
});

test("H4 (ADR-0185, kế hoạch K5): trigger lc1c, R-LC-1c và câu đọc của chủ cùng MỘT điều kiện — với mỗi hình dạng hồ sơ: kiểm đếm ⇔ câu đọc trả tài khoản ⇔ CSDL có trigger từ chối mở Đối tác", () => {
  const HINH: { ten: string; vai: string[]; dongVai?: boolean; khongHoSo?: boolean; lienKet?: "MANAGER_OF" | "MEMBER_OF"; toChucThoiVai?: boolean; dongLienKet?: boolean; viPham: boolean }[] = [
    { ten: "hồ sơ chỉ vai STAFF (kiểu cũ)", vai: ["STAFF"], viPham: true },
    { ten: "tài khoản chưa gắn hồ sơ", vai: [], khongHoSo: true, viPham: true },
    { ten: "vai trò đối tác đã kết thúc", vai: ["TRAVEL_AGENCY"], dongVai: true, viPham: true },
    { ten: "Công ty lữ hành đang mở", vai: ["TRAVEL_AGENCY"], viPham: false },
    { ten: "vai trò do Kế toán thêm (nhóm OTHER, cờ nhãn đối tác)", vai: [NHAN_THU], viPham: false },
    { ten: "chỉ Tài xế đối tác (ca lọt có ghi, K5)", vai: ["DRIVER_EXTERNAL"], viPham: false },
    // ADR-0213 Đ9 (LC-1c tạo lại ở migration *_dang_ky_quan_ly_to_chuc): vế liên kết đang mở tới tổ chức mang vai được hưởng.
    { ten: "không vai, chỉ có liên kết thành viên tới tổ chức đối tác", vai: [], lienKet: "MEMBER_OF", viPham: false },
    { ten: "không vai, chỉ có liên kết người quản lý tới tổ chức đối tác", vai: [], lienKet: "MANAGER_OF", viPham: false },
    { ten: "liên kết tới tổ chức đã thôi vai đối tác (vai đóng sau khi gắn)", vai: [], lienKet: "MEMBER_OF", toChucThoiVai: true, viPham: true },
    { ten: "liên kết đã đóng", vai: [], lienKet: "MEMBER_OF", dongLienKet: true, viPham: true },
  ];
  const khongGac = schemaWithoutGuards();
  const coGac = new DatabaseSync(":memory:"); // schema đầy đủ, GIỮ mọi trigger
  coGac.exec("PRAGMA foreign_keys = ON");
  for (const f of FILES) coGac.exec(sqlText(f));
  for (const db of [khongGac, coGac]) themLoaiNhan(db);
  /** Hồ sơ + vai theo hình dạng (đóng vai nếu cần) + tài khoản; CHƯA có quyền nào. */
  const dung = (db: DatabaseSync, id: string, h: (typeof HINH)[number]) => {
    db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(`p-${id}`, id, T1, T1);
    db.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(`p-${id}`, id, T1, T1);
    h.vai.forEach((v, i) => db.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, NULL, '2026-09-20', ?, ?)").run(`r-${id}-${i}`, `p-${id}`, v, T1, T1));
    if (h.dongVai) db.prepare("UPDATE pty_party_role SET valid_to_date = '2026-10-01' WHERE party_id = ?").run(`p-${id}`);
    if (h.lienKet) {
      // Tổ chức mang vai Công ty lữ hành LÚC GẮN (trigger hai đầu của liên kết); thôi vai / đóng liên kết thì làm SAU — đúng ca trigger chỉ canh lúc mở.
      db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', ?, 1, ?, ?)").run(`o-${id}`, `Tổ chức ${id}`, T1, T1);
      db.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TRAVEL_AGENCY', NULL, '2026-09-20', ?, ?)").run(`r-o-${id}`, `o-${id}`, T1, T1);
      db.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, ?, '2026-09-20', ?, ?)").run(`l-${id}`, `p-${id}`, `o-${id}`, h.lienKet, T1, T1);
      if (h.toChucThoiVai) db.prepare("UPDATE pty_party_role SET valid_to_date = '2026-10-01' WHERE party_id = ?").run(`o-${id}`);
      if (h.dongLienKet) db.prepare("UPDATE pty_party_relationship SET valid_to_date = '2026-10-01' WHERE id = ?").run(`l-${id}`);
    }
    db.prepare("INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES (?, '', ?, 'x', 'sales', 1, ?, ?)").run(id, `09${id.padStart(8, "0")}`, T1, h.khongHoSo ? null : `p-${id}`);
  };
  const moDoiTac = (db: DatabaseSync, id: string) =>
    db.prepare("INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES (?, ?, 'PARTNER', ?, ?, ?)").run(`g-${id}`, id, T1, T1, T1);
  let truoc = 0;
  HINH.forEach((h, i) => {
    const id = `6${i}`;
    dung(khongGac, id, h);
    moDoiTac(khongGac, id);
    const dem = violations(khongGac, one("R-LC-1c"));
    const kiemDem = dem - truoc === 1;
    truoc = dem;
    const cauDocTra = cauDocTaiKhoan(khongGac).includes(id);
    dung(coGac, id, h);
    let triggerChan = false;
    try {
      moDoiTac(coGac, id);
    } catch (e) {
      assert.match(String(e), /lc1c_partner_needs_role/, `${h.ten}: chặn phải do trigger lc1c`);
      triggerChan = true;
    }
    assert.deepEqual({ kiemDem, cauDocTra, triggerChan }, { kiemDem: h.viPham, cauDocTra: h.viPham, triggerChan: h.viPham }, h.ten);
  });
});

test("R-LC-3: một hồ sơ giữ cùng lúc vai nội bộ và vai bên ngoài đang mở → vi phạm", () => {
  const db = schemaWithoutGuards();
  guardSeed(db, "21", ["SALES_STAFF", "CUSTOMER"], ["SALES"]);
  assert.equal(violations(db, one("R-LC-3")), 0);
  guardSeed(db, "22", ["SALES_STAFF", "COLLABORATOR"], ["SALES"]);
  assert.equal(violations(db, one("R-LC-3")), 1);
  assert.equal(one("R-LC-3").level, "fail");
});

test("kiểm 'thông tin' về vai của nhân sự: vai STAFF cũ HOẶC vai nội bộ/bên ngoài đang mở đều đạt", () => {
  const db = schemaWithoutGuards();
  const check = CHECKS.find((c) => c.what.startsWith("nhân sự đã có hồ sơ nhưng"))!;
  guardSeed(db, "31", ["STAFF"], ["SALES"]);
  guardSeed(db, "32", ["ACCOUNTANT"], ["ACCOUNTING"]);
  assert.equal(violations(db, check), 0);
  guardSeed(db, "33", ["CUSTOMER"], ["SALES"]);
  assert.equal(violations(db, check), 1);
});

// ---------------------------------------------------------------------------------------------------------------------
test("R-PTY-1 (ADR-0024 điều 6): đúng một hồ sơ đang mở vai công ty chủ → 0; ĐỔI công ty chủ (trigger) vẫn 0; mất dòng mở → 1; hai dòng mở (trigger đổi bị gỡ) → 1", () => {
  const c = one("R-PTY-1");
  assert.equal(c.level, "fail");
  assert.match(c.sql, new RegExp(`'${OWNER_COMPANY_ROLE}'`), "một nguồn mã vai: câu kiểm dùng đúng mã của src/shared/cong-ty-chu.ts");
  let db = build();
  assert.equal(violations(db, c), 0);
  db.exec(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('pty-org-b', 'ORGANIZATION', 'Pháp nhân B', 1, '${T1}', '${T1}')`);
  db.exec(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at)
           VALUES ('ptr-org-b', 'pty-org-b', '${OWNER_COMPANY_ROLE}', '2026-09-21', '${T1}', '${T1}')`);
  assert.equal(violations(db, c), 0, "đổi công ty chủ (chủ trả lời 2026-09-28) vẫn đúng một");
  db = build();
  db.exec(`DELETE FROM pty_party_role WHERE role_type_code = '${OWNER_COMPANY_ROLE}'`);
  assert.equal(violations(db, c), 1, "không còn hồ sơ công ty chủ");
  db = build();
  db.exec("DROP TRIGGER pty_party_role_owner_company_switch");
  db.exec(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at)
           VALUES ('ptr-thu-hai', 'pty-xa', '${OWNER_COMPANY_ROLE}', '2026-09-21', '${T1}', '${T1}')`);
  assert.equal(violations(db, c), 1, "hai hồ sơ cùng mở vai");
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0040 (Vận chuyển 1a, Task A17): giấy tờ của người R-PTY-2..4, xe R-VC-1..2 — lưới THỨ HAI sau trigger/chỉ mục (ca đỏ gỡ trigger/chỉ mục trước rồi chèn
// dòng vi phạm, như SQL gõ tay trên D1). Mọi số ở đây là số GIẢ.
// ---------------------------------------------------------------------------------------------------------------------
let soDong = 0;
function giayToNguoi(db: DatabaseSync, o: { id?: string; party: string; type?: string; key?: string | null; truoc?: string; huy?: boolean }): string {
  const id = o.id ?? `gtn-${++soDong}`;
  const type = o.type ?? "CCCD";
  const key = o.key === undefined ? `07900000${String(soDong).padStart(4, "0")}` : o.key;
  db.prepare(
    `INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, license_class_code, expiry_date, previous_id, voided_at, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, '2030-01-01', ?, ?, ?, ?)`,
  ).run(id, o.party, type, key, key, type === "GPLX" ? "D2" : null, o.truoc ?? null, o.huy ? T1 : null, T1, T1);
  return id;
}
const congTyChu = (db: DatabaseSync): string => (db.prepare(`SELECT party_id FROM pty_party_role WHERE role_type_code = '${OWNER_COMPANY_ROLE}' AND valid_to_date IS NULL`).get() as { party_id: string }).party_id;
function xe(db: DatabaseSync, id: string, bien: string, trangThai = "active"): void {
  db.prepare(
    `INSERT INTO vc_vehicle (id, plate_number, plate_key, name, passenger_capacity, owner_party_id, status, valid_from_date, valid_to_date, created_at, updated_at)
     VALUES (?, ?, ?, 'Xe thử', 15, ?, ?, '2026-09-01', ?, ?, ?)`,
  ).run(id, bien, bien, congTyChu(db), trangThai, trangThai === "retired" ? "2026-09-20" : null, T1, T1);
}
function giayToXe(db: DatabaseSync, o: { id: string; xe: string; type?: string; truoc?: string; huy?: boolean }): void {
  db.prepare(`INSERT INTO vc_vehicle_document (id, vehicle_id, document_type_code, expiry_date, previous_id, voided_at, created_at, updated_at) VALUES (?, ?, ?, '2027-01-01', ?, ?, ?, ?)`)
    .run(o.id, o.xe, o.type ?? "INSPECTION", o.truoc ?? null, o.huy ? T1 : null, T1, T1);
}

test("R-PTY-2 (ADR-0040 D2): một số CCCD thuộc đúng một người — khoẻ (khác số; chính người đó gia hạn cùng số; dòng đã huỷ không tính) → 0; hai người cùng số (trigger bị gỡ) → 1", () => {
  const c = one("R-PTY-2");
  assert.equal(c.level, "fail");
  const db = build();
  const a1 = giayToNguoi(db, { party: "pty-s-an", key: "079888777666" });
  giayToNguoi(db, { party: "pty-s-an", key: "079888777666", truoc: a1 });
  giayToNguoi(db, { party: "pty-xa", key: "079888777111" });
  assert.equal(violations(db, c), 0);
  db.exec("DROP TRIGGER pty_person_document_cccd_one_person_ins");
  giayToNguoi(db, { party: "pty-xa", key: "079888777666", huy: true });
  assert.equal(violations(db, c), 0, "dòng đã huỷ không tính");
  giayToNguoi(db, { party: "pty-xa", key: "079888777666" });
  assert.equal(violations(db, c), 1);
});

test("R-PTY-3 (ADR-0040 D2): dòng gia hạn cùng người, cùng loại với dòng trước; mỗi dòng tối đa một dòng gia hạn chưa huỷ — khoẻ → 0; nối sai / tách nhánh (trigger, chỉ mục bị gỡ) → vi phạm", () => {
  const c = one("R-PTY-3");
  assert.equal(c.level, "fail");
  let db = build();
  const a1 = giayToNguoi(db, { party: "pty-s-an", type: "HEALTH_CHECK", key: null });
  const a2 = giayToNguoi(db, { party: "pty-s-an", type: "HEALTH_CHECK", key: null, truoc: a1 });
  giayToNguoi(db, { party: "pty-s-an", type: "HEALTH_CHECK", key: null, truoc: a2, huy: true });
  giayToNguoi(db, { party: "pty-s-an", type: "HEALTH_CHECK", key: null, truoc: a2 }); // dòng gia hạn nhầm đã huỷ → gia hạn lại hợp lệ
  assert.equal(violations(db, c), 0);
  const a3 = giayToNguoi(db, { party: "pty-s-an", type: "TRANSPORT_TRAINING", key: null }); // dòng chưa có dòng gia hạn nào (chỉ mục _next_uq vẫn còn)
  db.exec("DROP TRIGGER pty_person_document_renew_ins");
  giayToNguoi(db, { party: "pty-xa", type: "TRANSPORT_TRAINING", key: null, truoc: a3 });
  assert.ok(violations(db, c) >= 1, "nối sang người khác");
  db = build();
  const b1 = giayToNguoi(db, { party: "pty-s-an", type: "HEALTH_CHECK", key: null });
  giayToNguoi(db, { party: "pty-s-an", type: "HEALTH_CHECK", key: null, truoc: b1 });
  db.exec("DROP INDEX pty_person_document_next_uq");
  db.exec("DROP TRIGGER pty_person_document_next_ins"); // 0108 chặn cùng lỗi ở trigger; bài dựng dữ liệu vi phạm nên gỡ cả hai
  giayToNguoi(db, { party: "pty-s-an", type: "HEALTH_CHECK", key: null, truoc: b1 });
  assert.equal(violations(db, c), 1, "tách nhánh: hai dòng gia hạn chưa huỷ cùng dòng trước");
});

test("R-PTY-4 (ADR-0040 D2): nhật ký chứa số giấy tờ của người (viết cách quãng cũng bắt) → 1; chỉ số che '••••7666' → 0; mức warn-unless-strict (nhật ký chỉ-thêm)", () => {
  const c = one("R-PTY-4");
  assert.equal(c.level, "warn-unless-strict");
  assert.match(c.note ?? "", /dữ liệu cá nhân/);
  const db = build();
  giayToNguoi(db, { party: "pty-s-an", key: "079888777666" });
  giayToNguoi(db, { party: "pty-xa", type: "HEALTH_CHECK", key: "SK12" }); // số ngắn (< 8) không dò — tránh báo oan chuỗi ngắn trùng ngẫu nhiên
  const log = (id: string, detail: string) => db.prepare("INSERT INTO audit_log (id, action, target_type, target_id, detail, created_at) VALUES (?, 'party_document_added', 'party', 'pty-s-an', ?, ?)").run(id, detail, T1);
  log("l-1", "Căn cước công dân (CCCD), hết hạn 2030-01-01 · ••••7666");
  log("l-2", "Khám sức khoẻ SK12");
  assert.equal(violations(db, c), 0);
  log("l-3", "Căn cước công dân (CCCD) 079 888.777-666");
  assert.equal(violations(db, c), 1);
});

test("R-PD-1 + COT_N3_NHAT_KY (Hiến chương 5.20): tập khoá = mọi cột BẢNG hạng N3 của sổ dữ liệu; kiểm được giao có thật; cột giao R-PD-1 có trong câu SQL", () => {
  const sd = JSON.parse(readFileSync(new URL("../docs/data-dictionary.json", import.meta.url), "utf8")) as { tables: { name: string }[]; hangDuLieu: Record<string, Record<string, string>> };
  const bang = new Set(sd.tables.map((t) => t.name));
  const n3 = Object.entries(sd.hangDuLieu)
    .filter(([o]) => bang.has(o))
    .flatMap(([o, c]) => Object.entries(c).filter(([, h]) => h === "N3").map(([k]) => `${o}.${k}`))
    .sort();
  assert.deepEqual(Object.keys(COT_N3_NHAT_KY).sort(), n3, "cột N3 mới phải có dòng ở COT_N3_NHAT_KY (scripts/audit-checks.mjs)");
  const pd = one("R-PD-1");
  assert.equal(pd.level, "warn-unless-strict");
  assert.match(pd.note ?? "", /dữ liệu cá nhân/);
  for (const [cot, v] of Object.entries(COT_N3_NHAT_KY)) {
    one(v.kiem);
    if (v.kiem !== "R-PD-1") continue;
    const [b, c] = cot.split(".");
    assert.ok(pd.sql.includes(`FROM ${b} x WHERE x.${c} IS NOT NULL`), `${cot} chưa có trong câu R-PD-1`);
  }
});

test("R-PD-1: nơi cấp giấy tờ người lọt nhật ký → 1; nhật ký chỉ có tên loại, ngày → 0", () => {
  const c = one("R-PD-1");
  const db = build();
  const id = giayToNguoi(db, { party: "pty-s-an", key: "079888777666" });
  db.prepare("UPDATE pty_person_document SET issued_place = ? WHERE id = ?").run("NOI CAP DANH DAU 77", id);
  const log = (lid: string, detail: string) =>
    db.prepare("INSERT INTO audit_log (id, action, target_type, target_id, detail, created_at) VALUES (?, 'party_document_added', 'party', 'pty-s-an', ?, ?)").run(lid, detail, T1);
  log("l-1", "Căn cước công dân (CCCD), hết hạn 2030-01-01");
  assert.equal(violations(db, c), 0);
  log("l-2", "nơi cấp NOI CAP DANH DAU 77");
  assert.equal(violations(db, c), 1);
});

function toChucMoi(db: DatabaseSync, id: string): string {
  db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', ?, 1, ?, ?)").run(id, `Tổ chức ${id}`, T1, T1);
  db.prepare("INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES (?, ?, ?)").run(id, T1, T1);
  return id;
}
function giayToToChuc(db: DatabaseSync, o: { id: string; party: string; type?: string; key?: string | null; truoc?: string }): string {
  const type = o.type ?? "GPKD";
  const key = o.key === undefined ? `42000${o.id.length}0000` : o.key;
  db.prepare(
    `INSERT INTO pty_organization_document (id, party_id, document_type_code, document_number, number_key, previous_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(o.id, o.party, type, key, key, o.truoc ?? null, T1, T1);
  return o.id;
}

test("R-PD-1: số GPKD của tổ chức viết cách quãng (dấu cách, gạch, chấm) lọt nhật ký → 1; nhật ký chỉ có tên loại → 0 (chuanHoa của number_key)", () => {
  const c = one("R-PD-1");
  const db = build();
  const o = toChucMoi(db, "o-pd1");
  giayToToChuc(db, { id: "gpd-1", party: o, key: "4201234567" });
  const log = (lid: string, detail: string) =>
    db.prepare("INSERT INTO audit_log (id, action, target_type, target_id, detail, created_at) VALUES (?, 'party_document_added', 'party', 'o-pd1', ?, ?)").run(lid, detail, T1);
  log("pd1-a", "Giấy chứng nhận đăng ký kinh doanh (GPKD), hết hạn 2030-01-01");
  assert.equal(violations(db, c), 0);
  log("pd1-b", "số 420 123-4567");
  assert.equal(violations(db, c), 1);
});

test("R-PTY-7 (ADR-0122 đ2): một số GPKD thuộc đúng một tổ chức — gia hạn cùng số của chính tổ chức → 0; hai tổ chức cùng số (trigger bị gỡ) → 1", () => {
  const c = one("R-PTY-7");
  assert.equal(c.level, "fail");
  const db = build();
  const a = toChucMoi(db, "o-a");
  const b = toChucMoi(db, "o-b");
  const a1 = giayToToChuc(db, { id: "ga-1", party: a, key: "4201234567" });
  giayToToChuc(db, { id: "ga-2", party: a, key: "4201234567", truoc: a1 });
  assert.equal(violations(db, c), 0);
  db.exec("DROP TRIGGER pty_organization_document_gpkd_one_org_ins");
  giayToToChuc(db, { id: "gb-1", party: b, key: "4201234567" });
  assert.equal(violations(db, c), 1);
});

test("R-PTY-8 (ADR-0122 đ2): dòng gia hạn giấy tờ tổ chức cùng tổ chức, cùng loại; tối đa một dòng gia hạn chưa huỷ — nối lệch (trigger bị gỡ) → 1", () => {
  const c = one("R-PTY-8");
  assert.equal(c.level, "fail");
  const db = build();
  const a = toChucMoi(db, "o-a");
  const b = toChucMoi(db, "o-b");
  const a1 = giayToToChuc(db, { id: "ga-1", party: a, type: "TRANSPORT", key: null });
  assert.equal(violations(db, c), 0);
  db.exec("DROP TRIGGER pty_organization_document_renew_ins");
  giayToToChuc(db, { id: "gb-1", party: b, type: "TRANSPORT", key: null, truoc: a1 });
  assert.equal(violations(db, c), 1);
});

test("R-PTY-9 (ADR-0122 đ3): mỗi dòng xác minh trỏ đúng dòng của đúng hồ sơ — đúng → 0; trỏ giấy tờ của hồ sơ khác (trigger bị gỡ) → 1", () => {
  const c = one("R-PTY-9");
  assert.equal(c.level, "fail");
  const db = build();
  const gd = giayToNguoi(db, { party: "pty-s-an", key: "079888777666" });
  const v = (id: string, party: string) =>
    db.prepare(
      "INSERT INTO pty_verification (id, party_id, target_kind, target_id, outcome, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'PERSON_DOCUMENT', ?, 'DA_XAC_MINH', ?, 's-admin', ?, 's-admin')",
    ).run(id, party, gd, T1, T1);
  v("v-1", "pty-s-an");
  assert.equal(violations(db, c), 0);
  db.exec("DROP TRIGGER pty_verification_target_ins");
  v("v-2", "pty-xa");
  assert.equal(violations(db, c), 1);
});

test("R-PTY-10 (ADR-0122 đ1): liên hệ ADDRESS chỉ ở hồ sơ cá nhân — người → 0; tổ chức (trigger bị gỡ) → 1", () => {
  const c = one("R-PTY-10");
  assert.equal(c.level, "fail");
  const db = build();
  const o = toChucMoi(db, "o-dc");
  const lh = (id: string, party: string) =>
    db.prepare(
      "INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, updated_at) VALUES (?, ?, 'ADDRESS', '12 Trần Phú', '12 trần phú', 1, '2026-10-16', ?, ?)",
    ).run(id, party, T1, T1);
  lh("dc-1", "pty-s-an");
  assert.equal(violations(db, c), 0);
  db.exec("DROP TRIGGER pty_contact_point_address_person_ins");
  lh("dc-2", o);
  assert.equal(violations(db, c), 1);
});

const NGUOI_T = (db: DatabaseSync, id: string) => {
  db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(id, id, T1, T1);
  db.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, id, T1, T1);
};
const TEP_T = (db: DatabaseSync, id: string, party: string, k: number, createdAt = T1) =>
  db.prepare(`INSERT INTO pty_attachment (id, party_id, storage_key, content_kind, byte_size, content_hash, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 'png', 10, ?, ?, 's', ?, 's')`).run(id, party, `pty/${String(k).padStart(32, "0")}`, "c".repeat(64), createdAt, createdAt);

test("R-PTY-11 (ADR-0123 đ4): mỗi tệp hồ sơ có ít nhất một dòng nối — có nối → 0; tệp mồ côi → 1", () => {
  const c = one("R-PTY-11");
  assert.equal(c.level, "fail");
  const db = build();
  NGUOI_T(db, "p-tep");
  db.prepare(`INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, created_at, updated_at)
    VALUES ('g-tep', 'p-tep', 'HEALTH_CHECK', 'SKTEP1', 'SKTEP1', ?, ?)`).run(T1, T1);
  TEP_T(db, "t1", "p-tep", 1);
  db.prepare("INSERT INTO pty_attachment_link (attachment_id, target_kind, target_id, created_at, created_by, updated_at, updated_by) VALUES ('t1', 'PERSON_DOCUMENT', 'g-tep', ?, 's', ?, 's')").run(T1, T1);
  assert.equal(violations(db, c), 0);
  TEP_T(db, "t2", "p-tep", 2);
  assert.equal(violations(db, c), 1);
});

test("R-PTY-12 (ADR-0123 đ6, Hiến chương 5.16): tệp chờ xoá khỏi kho hoặc tải dở dang quá 1 giờ — mức warn (thấy được, không chặn phát hành)", () => {
  const c = one("R-PTY-12");
  assert.equal(c.level, "warn");
  const db = build();
  NGUOI_T(db, "p-tep");
  const xaRoi = new Date(Date.now() - 2 * 3600e3).toISOString();
  TEP_T(db, "t-moi", "p-tep", 1, new Date().toISOString()); // tải dở dang VỪA tạo — chưa tính
  assert.equal(violations(db, c), 0);
  TEP_T(db, "t-do-dang", "p-tep", 2, xaRoi);                 // tải dở dang quá 1 giờ
  assert.equal(violations(db, c), 1);
  db.prepare("UPDATE pty_attachment SET stored_at = ? WHERE id = 't-do-dang'").run(xaRoi);
  assert.equal(violations(db, c), 0);
  db.prepare("UPDATE pty_attachment SET purged_at = ?, purge_reason = 'TAI_LEN_LOI', content_hash = NULL WHERE id = 't-do-dang'").run(xaRoi);
  assert.equal(violations(db, c), 1, "chờ xoá khỏi kho");
  db.prepare("UPDATE pty_attachment SET r2_deleted_at = ? WHERE id = 't-do-dang'").run(xaRoi);
  assert.equal(violations(db, c), 0);
});

test("R-PTY-12 vòng đời 'tải lỗi': quyết xoá khi stored_at còn rỗng, rồi r2_deleted_at đã đặt → không còn cảnh báo", () => {
  const c = one("R-PTY-12");
  const db = build();
  NGUOI_T(db, "p-loi");
  const xaRoi = new Date(Date.now() - 2 * 3600e3).toISOString();
  TEP_T(db, "t-loi", "p-loi", 7, xaRoi);
  assert.equal(violations(db, c), 1, "dở dang quá 1 giờ");
  db.prepare("UPDATE pty_attachment SET purged_at = ?, purge_reason = 'TAI_LEN_LOI', content_hash = NULL WHERE id = 't-loi'").run(xaRoi);
  assert.equal(violations(db, c), 1, "chờ xoá khỏi kho (stored_at vẫn rỗng)");
  db.prepare("UPDATE pty_attachment SET r2_deleted_at = ? WHERE id = 't-loi'").run(xaRoi);
  assert.equal(violations(db, c), 0, "đã xoá khỏi kho — hết cảnh báo dù stored_at rỗng");
});

test("R-FBK-1 (ADR-0144 đ5, Hiến chương 5.16): tệp kèm vé chờ xoá khỏi kho hoặc tải dở dang quá 1 giờ — mức warn; đã lưu / đã xoá khỏi kho / vừa tạo ⇒ không tính", () => {
  const c = one("R-FBK-1");
  assert.equal(c.level, "warn");
  const db = build();
  db.prepare(`INSERT INTO fbk_ticket (id, seq, kind_code, status_code, title, context, submitter_id, client_request_id, last_activity_at, created_at, updated_at, team_id)
    VALUES ('v-tep', 1, 'QUESTION', 'NEW', 't', '{}', 's-an', '99999999-9999-4999-8999-999999999999', ?, ?, ?, 'fbk-team-ky-thuat')`).run(T1, T1, T1);
  db.prepare("INSERT INTO fbk_message (id, ticket_id, author_id, body, internal, created_at, updated_at, team_id) VALUES ('m-tep', 'v-tep', 's-an', 'x', 0, ?, ?, 'fbk-team-ky-thuat')").run(T1, T1);
  const tep = (id: string, n: number, at: string) =>
    db.prepare(`INSERT INTO fbk_attachment (id, message_id, storage_key, content_kind, byte_size, content_hash, created_at, created_by, updated_at, updated_by)
      VALUES (?, 'm-tep', ?, 'png', 3, ?, ?, 's-an', ?, 's-an')`).run(id, `fbk/${String(n).repeat(32)}`, String(n).repeat(64), at, at);
  const xaRoi = new Date(Date.now() - 2 * 3600e3).toISOString();
  tep("t-moi", 1, new Date().toISOString()); // tải dở dang VỪA tạo — chưa tính
  assert.equal(violations(db, c), 0);
  tep("t-do-dang", 2, xaRoi);
  assert.equal(violations(db, c), 1, "dở dang quá 1 giờ");
  db.prepare("UPDATE fbk_attachment SET stored_at = ? WHERE id = 't-do-dang'").run(xaRoi);
  assert.equal(violations(db, c), 0, "đã lưu");
  db.prepare("UPDATE fbk_attachment SET purged_at = ?, purge_reason = 'GO_TEP', content_hash = NULL WHERE id = 't-do-dang'").run(xaRoi);
  assert.equal(violations(db, c), 1, "đã gỡ, kho chưa xoá");
  db.prepare("UPDATE fbk_attachment SET r2_deleted_at = ? WHERE id = 't-do-dang'").run(xaRoi);
  assert.equal(violations(db, c), 0, "đã xoá khỏi kho");
});

test("R-PTY-13 (ADR-0124 đ3, Hiến chương 5.21): phiếu tự khai ĐANG CHỜ của người đã rút / chưa từng đồng ý phiên bản ghi trên phiếu — fail", () => {
  const c = one("R-PTY-13");
  assert.equal(c.level, "fail");
  const db = build();
  NGUOI_T(db, "p-tk");
  const at = "2026-10-17T03:00:00.000Z";
  db.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol-tk', 1, 'thử', 'thử', ?, ?, 's', ?, 's')").run(at, at, at);
  db.prepare("INSERT INTO pty_consent (id, party_id, policy_id, decision, created_at, created_by, updated_at, updated_by) VALUES ('c1', 'p-tk', 'pol-tk', 'DONG_Y', ?, 's', ?, 's')").run(at, at);
  db.prepare(`INSERT INTO pty_self_submission (id, party_id, subject_kind, policy_id, birth_date, status, created_at, created_by, updated_at, updated_by)
    VALUES ('ph1', 'p-tk', 'NGAY_SINH', 'pol-tk', '1990-01-01', 'CHO_XAC_MINH', ?, 's', ?, 's')`).run(at, at);
  assert.equal(violations(db, c), 0);
  db.prepare("INSERT INTO pty_consent (id, party_id, policy_id, decision, created_at, created_by, updated_at, updated_by) VALUES ('c2', 'p-tk', 'pol-tk', 'RUT', '2026-10-17T03:05:00.000Z', 's', '2026-10-17T03:05:00.000Z', 's')").run();
  assert.equal(violations(db, c), 1, "rút đồng ý mà phiếu vẫn chờ (route phải rút phiếu cùng lô)");
  db.prepare("UPDATE pty_self_submission SET status = 'RUT', decided_at = '2026-10-17T03:05:00.000Z', decided_by = 's', updated_at = '2026-10-17T03:05:00.000Z' WHERE id = 'ph1'").run();
  assert.equal(violations(db, c), 0, "phiếu đã rút không tính");
});

test("R-PTY-13 hai chính sách: đồng ý phiên bản CŨ không cứu phiếu ghi phiên bản MỚI (và ngược lại đồng ý đúng phiên bản của phiếu thì sạch)", () => {
  const c = one("R-PTY-13");
  const db = build();
  NGUOI_T(db, "p-2c");
  const at = "2026-10-17T03:00:00.000Z";
  const at2 = "2026-10-17T03:05:00.000Z";
  for (const [id, v, t] of [["pol-1", 1, at], ["pol-2", 2, at2]] as const)
    db.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'thử', 'thử', ?, ?, 's', ?, 's')").run(id, v, t, t, t);
  db.prepare("INSERT INTO pty_consent (id, party_id, policy_id, decision, created_at, created_by, updated_at, updated_by) VALUES ('c1', 'p-2c', 'pol-1', 'DONG_Y', ?, 's', ?, 's')").run(at, at);
  db.exec("DROP TRIGGER pty_self_submission_consent_ins"); // dựng trạng thái lỗi mà trigger đồng ý vẫn chặn được ở đường ghi thật
  db.prepare(`INSERT INTO pty_self_submission (id, party_id, subject_kind, policy_id, birth_date, status, created_at, created_by, updated_at, updated_by)
    VALUES ('ph2', 'p-2c', 'NGAY_SINH', 'pol-2', '1990-01-01', 'CHO_XAC_MINH', ?, 's', ?, 's')`).run(at2, at2);
  assert.equal(violations(db, c), 1, "phiếu ghi pol-2 nhưng chỉ đồng ý pol-1");
  db.prepare("INSERT INTO pty_consent (id, party_id, policy_id, decision, created_at, created_by, updated_at, updated_by) VALUES ('c2', 'p-2c', 'pol-2', 'DONG_Y', ?, 's', ?, 's')").run(at2, at2);
  assert.equal(violations(db, c), 0, "đã đồng ý đúng pol-2");
});

test("R-PTY-13 + trigger consent_ins (vòng sửa 2, M-4): hai quyết định CÙNG mili-giây — 'mới nhất' phân định bằng rowid (dòng chèn sau thắng), cả hai chiều", () => {
  const c = one("R-PTY-13");
  const db = build();
  NGUOI_T(db, "p-ms");
  // Chỉ mục pty_consent_party_ix (party_id, created_at) mang sẵn rowid và bị duyệt ngược, nên KHI CÓ nó, hoà mili-giây đã tự ra rowid giảm dần — bỏ vế rowid DESC
  // không bài nào thấy. Gỡ chỉ mục trong DB thử để thứ tự chỉ còn dựa vào ORDER BY của chính câu (đổi / bỏ chỉ mục sau này không làm lệch "mới nhất").
  db.exec("DROP INDEX pty_consent_party_ix");
  const at = "2026-10-17T03:00:00.000Z";
  db.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol-ms', 1, 'thử', 'thử', ?, ?, 's', ?, 's')").run(at, at, at);
  const quyetDinh = (id: string, d: string) => db.prepare("INSERT INTO pty_consent (id, party_id, policy_id, decision, created_at, created_by, updated_at, updated_by) VALUES (?, 'p-ms', 'pol-ms', ?, ?, 's', ?, 's')").run(id, d, at, at);
  const phieu = (id: string) => db.prepare(`INSERT INTO pty_self_submission (id, party_id, subject_kind, policy_id, birth_date, status, created_at, created_by, updated_at, updated_by)
    VALUES (?, 'p-ms', 'NGAY_SINH', 'pol-ms', '1990-01-01', 'CHO_XAC_MINH', ?, 's', ?, 's')`).run(id, at, at);
  quyetDinh("z-dong-y", "DONG_Y"); // mã chữ "z…" lớn hơn "a…" — bài không dựa vào thứ tự mã
  phieu("ph-ms");
  assert.equal(violations(db, c), 0);
  quyetDinh("a-rut", "RUT"); // CÙNG created_at với dòng đồng ý, chèn SAU ⇒ là quyết định mới nhất
  assert.equal(violations(db, c), 1, "rút cùng mili-giây, chèn sau ⇒ phiếu chờ là vi phạm");
  db.prepare("UPDATE pty_self_submission SET status = 'RUT', decided_at = ?, decided_by = 's', updated_at = ? WHERE id = 'ph-ms'").run(at, at);
  assert.throws(() => phieu("ph-ms-2"), /self_submission_no_consent/, "trigger: rút cùng mili-giây, chèn sau ⇒ chặn phiếu mới");
  quyetDinh("m-dong-y-lai", "DONG_Y"); // đồng ý lại, vẫn cùng mili-giây ⇒ đồng ý thắng
  phieu("ph-ms-3");
  assert.equal(violations(db, c), 0, "đồng ý lại cùng mili-giây, chèn sau ⇒ phiếu chờ hợp lệ");
});

// ---- R-PTY-14/15/16 (ADR-0125, lát H-4 Gói 2): xác minh hồ sơ. Người khai = tài khoản s-an; người xác minh = s-admin (hai tài khoản có thật vì audit_log.staff_id có khoá ngoại).
const XM_AT = "2026-10-17T03:00:00.000Z";
const XM_AT2 = "2026-10-17T03:05:00.000Z";
/** Hồ sơ + chính sách + đồng ý + MỘT phiếu ngày sinh đang chờ do s-an khai. */
function phieuCho(db: DatabaseSync, party: string, id: string, gui = XM_AT): void {
  NGUOI_T(db, party);
  db.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol-xm', 1, 'thử', 'thử', ?, ?, 's', ?, 's')").run(gui, gui, gui);
  db.prepare("INSERT INTO pty_consent (id, party_id, policy_id, decision, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'pol-xm', 'DONG_Y', ?, 's', ?, 's')").run(`c-${id}`, party, gui, gui);
  db.prepare(`INSERT INTO pty_self_submission (id, party_id, subject_kind, policy_id, birth_date, status, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'NGAY_SINH', 'pol-xm', '1990-01-01', 'CHO_XAC_MINH', ?, 's-an', ?, 's-an')`).run(id, party, gui, gui);
}
const chapNhan = (db: DatabaseSync, id: string, by: string, at = XM_AT2) =>
  db.prepare("UPDATE pty_self_submission SET status = 'DA_CHAP_NHAN', decided_at = ?, decided_by = ?, updated_at = ? WHERE id = ?").run(at, by, at, id);
const xacMinh = (db: DatabaseSync, id: string, party: string, by: string, cham: 0 | 1, at = XM_AT2) =>
  db.prepare(`INSERT INTO pty_verification (id, party_id, target_kind, attribute_code, outcome, verifier_touched_account, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'ATTRIBUTE', 'NGAY_SINH', 'DA_XAC_MINH', ?, ?, ?, ?, ?)`).run(id, party, cham, at, by, at, by);
const nhatKyXm = (db: DatabaseSync, id: string, actor: string, action: string, at: string) =>
  db.prepare("INSERT INTO audit_log (id, order_id, staff_id, action, target_type, target_id, detail, created_at) VALUES (?, NULL, ?, ?, 'staff', 's-an', NULL, ?)").run(id, actor, action, at);

test("R-PTY-14 (ADR-0125, ruling R3 kế hoạch H-4): phiếu ĐÃ CHẤP NHẬN thiếu dòng xác minh khớp (mã, kết quả, người, lúc) — fail", () => {
  const c = one("R-PTY-14");
  assert.equal(c.level, "fail");
  const db = build();
  phieuCho(db, "p-14", "ph-14");
  assert.equal(violations(db, c), 0, "phiếu còn chờ không tính");
  chapNhan(db, "ph-14", "s-admin");
  assert.equal(violations(db, c), 1, "chấp nhận mà không ghi dòng xác minh");
  xacMinh(db, "ph-14", "p-14", "s-admin", 0, "2026-10-17T03:06:00.000Z");
  assert.equal(violations(db, c), 1, "dòng xác minh lệch lúc");
  const db2 = build();
  phieuCho(db2, "p-14", "ph-14");
  chapNhan(db2, "ph-14", "s-admin");
  xacMinh(db2, "ph-14", "p-14", "s-admin", 0);
  assert.equal(violations(db2, c), 0, "khớp mã, người, lúc");
  const lech = (ten: string, nguoi: string, ketQua: string) => {
    const d = build();
    phieuCho(d, "p-14", "ph-14");
    chapNhan(d, "ph-14", "s-admin");
    d.prepare(`INSERT INTO pty_verification (id, party_id, target_kind, attribute_code, outcome, reason_code, verifier_touched_account, created_at, created_by, updated_at, updated_by)
      VALUES ('ph-14', 'p-14', 'ATTRIBUTE', 'NGAY_SINH', ?, ?, 0, ?, ?, ?, ?)`).run(ketQua, ketQua === "TU_CHOI" ? "KHONG_KHOP" : null, XM_AT2, nguoi, XM_AT2, nguoi);
    assert.equal(violations(d, c), 1, ten);
  };
  lech("dòng xác minh của người KHÁC người quyết", "s-binh", "DA_XAC_MINH");
  lech("dòng xác minh có kết quả TU_CHOI", "s-admin", "TU_CHOI");
  lech("dòng xác minh có kết quả CAN_XAC_MINH_LAI", "s-admin", "CAN_XAC_MINH_LAI");
});

test("R-PTY-15 (ADR-0125 đ5 vế a): phiếu chấp nhận / từ chối bởi CHÍNH người khai — fail (dựng bằng cách gỡ trigger trong DB thử)", () => {
  const c = one("R-PTY-15");
  assert.equal(c.level, "fail");
  const db = build();
  phieuCho(db, "p-15", "ph-15");
  assert.equal(violations(db, c), 0);
  assert.throws(() => chapNhan(db, "ph-15", "s-an"), /self_submission_decider_is_author/, "đường ghi thật bị trigger chặn");
  db.exec("DROP TRIGGER pty_self_submission_decider_not_author");
  chapNhan(db, "ph-15", "s-an");
  assert.equal(violations(db, c), 1);
  // TU_CHOI bởi chính người khai (phiếu thứ hai, loại khác để không vướng "một phiếu chờ")
  db.prepare(`INSERT INTO pty_self_submission (id, party_id, subject_kind, policy_id, address_value, status, created_at, created_by, updated_at, updated_by)
    VALUES ('ph-15b', 'p-15', 'DIA_CHI', 'pol-xm', '1 Đường Thử', 'CHO_XAC_MINH', ?, 's-an', ?, 's-an')`).run(XM_AT, XM_AT);
  db.prepare("UPDATE pty_self_submission SET status = 'TU_CHOI', reason_code = 'KHONG_KHOP_GIAY_TO', decided_at = ?, decided_by = 's-an', updated_at = ? WHERE id = 'ph-15b'").run(XM_AT2, XM_AT2);
  assert.equal(violations(db, c), 2, "từ chối bởi chính người khai cũng tính");
  // người KHÁC quyết thì không tính
  db.prepare(`INSERT INTO pty_self_submission (id, party_id, subject_kind, policy_id, document_type_code, status, created_at, created_by, updated_at, updated_by)
    VALUES ('ph-15c', 'p-15', 'GIAY_TO', 'pol-xm', 'HEALTH_CHECK', 'CHO_XAC_MINH', ?, 's-an', ?, 's-an')`).run(XM_AT, XM_AT);
  db.prepare("UPDATE pty_self_submission SET status = 'TU_CHOI', reason_code = 'KHONG_KHOP_GIAY_TO', decided_at = ?, decided_by = 's-admin', updated_at = ? WHERE id = 'ph-15c'").run(XM_AT2, XM_AT2);
  assert.equal(violations(db, c), 2, "người khác từ chối: không thêm vi phạm");
});

test("R-PTY-16 (ADR-0125 đ5 vế b, c): dòng xác minh KHÔNG mang cờ mà người xác minh từng tạo / chạm tài khoản người khai — fail; chạm SAU lúc xác minh thì sạch", () => {
  const c = one("R-PTY-16");
  assert.equal(c.level, "fail");
  const dung = (): DatabaseSync => { const d = build(); phieuCho(d, "p-16", "ph-16"); chapNhan(d, "ph-16", "s-admin"); return d; };
  // sạch: không có sự kiện nào
  let db = dung(); xacMinh(db, "ph-16", "p-16", "s-admin", 0);
  assert.equal(violations(db, c), 0, "không chạm tài khoản");
  // lách: đặt lại PIN TRƯỚC lúc xác minh mà cờ 0
  db = dung(); nhatKyXm(db, "n1", "s-admin", "pin_reset", XM_AT); xacMinh(db, "ph-16", "p-16", "s-admin", 0);
  assert.equal(violations(db, c), 1, "đặt lại PIN trước, cờ 0");
  // đúng cờ 1 thì sạch
  db = dung(); nhatKyXm(db, "n1", "s-admin", "pin_reset", XM_AT); xacMinh(db, "ph-16", "p-16", "s-admin", 1);
  assert.equal(violations(db, c), 0, "đã mang cờ");
  // ca bắt buộc: cùng người đặt lại PIN SAU lúc xác minh ⇒ không đỏ giả
  db = dung(); xacMinh(db, "ph-16", "p-16", "s-admin", 0); nhatKyXm(db, "n2", "s-admin", "pin_reset", "2026-10-17T04:00:00.000Z");
  assert.equal(violations(db, c), 0, "đặt lại PIN SAU khi đã xác minh không biến dòng cũ thành lách");
  // người KHÁC chạm thì không tính
  db = dung(); nhatKyXm(db, "n3", "s-binh", "pin_reset", XM_AT); xacMinh(db, "ph-16", "p-16", "s-admin", 0);
  assert.equal(violations(db, c), 0, "người khác chạm");
  // cửa sổ 30 ngày: chạm trong 30 ngày trước lúc gửi phiếu ⇒ đỏ; chạm cũ hơn 30 ngày ⇒ sạch; tạo tài khoản (vĩnh viễn) cũ vẫn đỏ
  db = dung(); nhatKyXm(db, "n4", "s-admin", "passkey_removed", "2026-10-01T00:00:00.000Z"); xacMinh(db, "ph-16", "p-16", "s-admin", 0);
  assert.equal(violations(db, c), 1, "chạm tầng 30 ngày, trong cửa sổ");
  db = dung(); nhatKyXm(db, "n5", "s-admin", "passkey_removed", "2026-08-01T00:00:00.000Z"); xacMinh(db, "ph-16", "p-16", "s-admin", 0);
  assert.equal(violations(db, c), 0, "chạm tầng 30 ngày, quá cũ");
  db = dung(); nhatKyXm(db, "n6", "s-admin", "staff_created", "2026-01-01T00:00:00.000Z"); xacMinh(db, "ph-16", "p-16", "s-admin", 0);
  assert.equal(violations(db, c), 1, "tạo tài khoản là vĩnh viễn");
  // ---- vòng sửa 1 (I-1): ghim "vĩnh viễn", biên 30 ngày, mốc là LÚC GỬI phiếu. Phiếu gửi G, xác minh V = G + 10 ngày.
  const G = "2026-10-07T03:00:00.000Z";
  const V = "2026-10-17T03:05:00.000Z";
  const ms = (iso: string, deltaMs: number) => new Date(Date.parse(iso) + deltaMs).toISOString();
  const NGAY = 86_400_000;
  const xa = (): DatabaseSync => { const d = build(); phieuCho(d, "p-16", "ph-16", G); chapNhan(d, "ph-16", "s-admin", V); return d; };
  db = xa(); nhatKyXm(db, "v1", "s-admin", "pin_reset", ms(G, -400 * NGAY)); xacMinh(db, "ph-16", "p-16", "s-admin", 0, V);
  assert.equal(violations(db, c), 1, "đặt lại PIN 400 ngày trước lúc gửi vẫn là VĨNH VIỄN");
  db = xa(); nhatKyXm(db, "v2", "s-admin", "login_unlocked", ms(G, -30 * NGAY)); xacMinh(db, "ph-16", "p-16", "s-admin", 0, V);
  assert.equal(violations(db, c), 1, "đúng biên G-30 ngày: vẫn trong cửa sổ");
  db = xa(); nhatKyXm(db, "v3", "s-admin", "login_unlocked", ms(G, -30 * NGAY - 1)); xacMinh(db, "ph-16", "p-16", "s-admin", 0, V);
  assert.equal(violations(db, c), 0, "sớm hơn biên 1 mili-giây: ngoài cửa sổ");
  db = xa(); nhatKyXm(db, "v4", "s-admin", "login_unlocked", ms(G, -25 * NGAY)); xacMinh(db, "ph-16", "p-16", "s-admin", 0, V);
  assert.equal(violations(db, c), 1, "sự kiện giữa G-30 và V-30: mốc cửa sổ là lúc GỬI (G), không phải lúc xác minh (V)");
  // vòng sửa 1, m-9 (ruling Q2): kích hoạt lại tài khoản là tầng CUA_SO_30 — xác minh cờ 0 trong cửa sổ là lách
  db = xa(); nhatKyXm(db, "v5", "s-admin", "staff_reactivated", ms(G, -5 * NGAY)); xacMinh(db, "ph-16", "p-16", "s-admin", 0, V);
  assert.equal(violations(db, c), 1, "kích hoạt lại trong 30 ngày trước lúc gửi, cờ 0");
});

// ---- R-PTY-17..20 (ADR-0126 đ3, đ7, đ8; lát H-5 Gói 2): xoá / ẩn danh hoá. Dòng vi phạm dựng bằng INSERT thẳng (trigger ẩn danh chỉ chặn UPDATE).
const XA_AT = "2026-10-17T03:00:00.000Z";
const XA_QUYET = "2026-10-17T05:00:00.000Z";
const dauXoa = (id: string) => "XOA" + id.replace(/-/g, "").toUpperCase();
function giayToXa(db: DatabaseSync, id: string, party: string, x: { so?: string | null; khoa?: string | null; noi?: string | null; erased?: string | null; at?: string } = {}): void {
  const so = x.so === undefined ? dauXoa(id) : x.so;
  const khoa = x.khoa === undefined ? so : x.khoa;
  db.exec("DROP TRIGGER IF EXISTS pty_person_document_erased_ins"); // dựng dòng VI PHẠM: 0108 chặn INSERT mang sẵn erased_at, bài cần dòng như vậy để thử bất biến
  db.prepare(`INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_place, erased_at, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 'CCCD', ?, ?, ?, ?, ?, 's', ?, 's')`).run(id, party, so, khoa, x.noi ?? null, x.erased === undefined ? XA_QUYET : x.erased, x.at ?? XA_AT, x.at ?? XA_AT);
}
function phieuXoaXong(db: DatabaseSync, id: string, party: string, offsite: string | null = null, quyet = XA_QUYET): void {
  // Phiếu mới luôn ở CHO_XU_LY (trigger), nên dựng đúng đường: gửi rồi người KHÁC thực hiện.
  db.prepare(`INSERT INTO pty_erasure_request (id, party_id, status, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'CHO_XU_LY', ?, 's-an', ?, 's-an')`).run(id, party, XA_AT, XA_AT);
  db.prepare(`UPDATE pty_erasure_request SET status = 'DA_THUC_HIEN', decided_at = ?, decided_by = 's-admin', name_kept = 0, retained_codes = 'HOA_DON', offsite_at = ?, updated_at = ? WHERE id = ?`)
    .run(quyet, offsite, quyet, id);
}
/** Chính sách + đồng ý để chèn được phiếu tự khai của hồ sơ. */
function dongYXa(db: DatabaseSync, party: string): void {
  if (!db.prepare("SELECT 1 FROM pty_privacy_policy WHERE id = 'pol-xa'").get())
    db.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol-xa', 1, 'thử', 'thử', ?, ?, 's', ?, 's')").run(XA_AT, XA_AT, XA_AT);
  db.prepare("INSERT INTO pty_consent (id, party_id, policy_id, decision, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'pol-xa', 'DONG_Y', ?, 's', ?, 's')").run(`cx-${party}`, party, XA_AT, XA_AT);
}

test("R-PTY-17 (ADR-0126 đ3, Hiến chương 5.24): dòng đã ẩn danh mà số không phải dấu hoặc còn nơi cấp / ngày sinh / địa chỉ thật — fail", () => {
  const c = one("R-PTY-17");
  assert.equal(c.level, "fail");
  const db = build();
  NGUOI_T(db, "p-17");
  assert.equal(violations(db, c), 0, "chưa có dòng");
  giayToXa(db, "0b1e5c2a-0000-4000-8000-0000000000a1", "p-17");
  giayToXa(db, "0b1e5c2a-0000-4000-8000-0000000000a2", "p-17", { so: "079000000111", erased: null }); // CHƯA ẩn danh: số thật là bình thường
  assert.equal(violations(db, c), 0, "dòng đã ẩn danh đúng dạng + dòng chưa ẩn danh");
  giayToXa(db, "0b1e5c2a-0000-4000-8000-0000000000a3", "p-17", { so: "079000000222" });
  assert.equal(violations(db, c), 1, "đã ẩn danh mà còn số thật");
  giayToXa(db, "0b1e5c2a-0000-4000-8000-0000000000a4", "p-17", { noi: "Nơi cấp thật" });
  assert.equal(violations(db, c), 2, "đã ẩn danh mà còn nơi cấp");
  giayToXa(db, "0b1e5c2a-0000-4000-8000-0000000000a5", "p-17", { so: dauXoa("0b1e5c2a-0000-4000-8000-0000000000a1") });
  assert.equal(violations(db, c), 3, "dấu của DÒNG KHÁC không phải dấu của dòng này");
  giayToXa(db, "0b1e5c2a-0000-4000-8000-0000000000a6", "p-17", { khoa: "079000000444" });
  assert.equal(violations(db, c), 4, "số đúng dấu nhưng khoá số (N3) còn thật");
  // phiếu tự khai
  const db2 = build();
  // Phiếu mới luôn ở CHO_XAC_MINH; cột erased_at đặt thẳng lúc chèn (trigger ẩn danh chỉ chặn UPDATE) — R-PTY-17 không xét trạng thái.
  // Mỗi phiếu một hồ sơ riêng (luật một phiếu chờ mỗi loại).
  const phieuXa = (id: string, cot: string, giaTri: string, kind: string) => {
    NGUOI_T(db2, `p-${id}`);
    dongYXa(db2, `p-${id}`);
    db2.exec("DROP TRIGGER IF EXISTS pty_self_submission_erased_ins"); // dựng dòng VI PHẠM (xem giayToXa)
    db2.prepare(`INSERT INTO pty_self_submission (id, party_id, subject_kind, policy_id, ${cot}, status, erased_at, created_at, created_by, updated_at, updated_by)
      VALUES (?, ?, ?, 'pol-xa', ?, 'CHO_XAC_MINH', ?, ?, 's-an', ?, 's-an')`).run(id, `p-${id}`, kind, giaTri, XA_QUYET, XA_AT, XA_AT);
  };
  phieuXa("ph-ok-1", "birth_date", "1900-01-01", "NGAY_SINH");
  phieuXa("ph-ok-2", "address_value", "Đã xoá", "DIA_CHI");
  assert.equal(violations(db2, c), 0, "phiếu đã ẩn danh đúng dạng");
  phieuXa("ph-bad-1", "birth_date", "1990-05-06", "NGAY_SINH");
  assert.equal(violations(db2, c), 1, "phiếu đã ẩn danh còn ngày sinh thật");
  phieuXa("ph-bad-2", "address_value", "1 Đường Thật", "DIA_CHI");
  assert.equal(violations(db2, c), 2, "phiếu đã ẩn danh còn địa chỉ thật");
  {
    NGUOI_T(db2, "p-gt");
    dongYXa(db2, "p-gt");
    const gt = "0b1e5c2a-0000-4000-8000-0000000000a7";
    db2.prepare(`INSERT INTO pty_self_submission (id, party_id, subject_kind, policy_id, document_type_code, document_number, number_key, status, erased_at, created_at, created_by, updated_at, updated_by)
      VALUES (?, 'p-gt', 'GIAY_TO', 'pol-xa', 'CCCD', ?, '079000000555', 'CHO_XAC_MINH', ?, ?, 's-an', ?, 's-an')`).run(gt, dauXoa(gt), XA_QUYET, XA_AT, XA_AT);
    assert.equal(violations(db2, c), 3, "phiếu giấy tờ đã ẩn danh: số đúng dấu nhưng khoá số còn thật");
  }
});

test("R-PTY-18 (ADR-0126 đ3): phiếu ĐÃ THỰC HIỆN mà hồ sơ (và hồ sơ đã gộp vào nó) còn dữ liệu tạo TRƯỚC lúc thực hiện chưa ẩn danh — fail", () => {
  const c = one("R-PTY-18");
  assert.equal(c.level, "fail");
  const sach = (): DatabaseSync => { const d = build(); NGUOI_T(d, "p-18"); phieuXoaXong(d, "e-18", "p-18"); return d; };
  let db = sach();
  assert.equal(violations(db, c), 0, "hồ sơ không còn dữ liệu nào");
  // phiếu CHƯA thực hiện không tính
  db = build(); NGUOI_T(db, "p-18");
  db.prepare("INSERT INTO pty_erasure_request (id, party_id, status, created_at, created_by, updated_at, updated_by) VALUES ('e-cho', 'p-18', 'CHO_XU_LY', ?, 's-an', ?, 's-an')").run(XA_AT, XA_AT);
  giayToXa(db, "0b1e5c2a-0000-4000-8000-0000000000b1", "p-18", { so: "079000000111", erased: null });
  assert.equal(violations(db, c), 0, "phiếu đang chờ");
  // giấy tờ chưa ẩn danh, tạo trước lúc thực hiện
  db = sach(); giayToXa(db, "0b1e5c2a-0000-4000-8000-0000000000b2", "p-18", { so: "079000000111", erased: null });
  assert.equal(violations(db, c), 1, "giấy tờ tạo trước, chưa ẩn danh");
  db = sach(); giayToXa(db, "0b1e5c2a-0000-4000-8000-0000000000b3", "p-18"); // đã ẩn danh
  assert.equal(violations(db, c), 0, "giấy tờ đã ẩn danh");
  db = sach(); giayToXa(db, "0b1e5c2a-0000-4000-8000-0000000000b4", "p-18", { so: "079000000111", erased: null, at: "2026-10-17T06:00:00.000Z" });
  assert.equal(violations(db, c), 0, "giấy tờ khai SAU lúc thực hiện: không tính");
  // giấy tờ của hồ sơ đã gộp vào hồ sơ có phiếu
  // Trigger 0108 chặn gộp vào hồ sơ đã có phiếu, nên gộp TRƯỚC khi phiếu được thực hiện (đúng thứ tự thật: phiếu chỉ đến sau khi đã gộp).
  db = build(); NGUOI_T(db, "p-18"); NGUOI_T(db, "p-phu");
  giayToXa(db, "0b1e5c2a-0000-4000-8000-0000000000b5", "p-phu", { so: "079000000111", erased: null });
  phieuXoaXong(db, "e-18", "p-18");
  assert.equal(violations(db, c), 0, "hồ sơ phụ chưa gộp: không thuộc phiếu");
  db = build(); NGUOI_T(db, "p-18"); NGUOI_T(db, "p-phu");
  giayToXa(db, "0b1e5c2a-0000-4000-8000-0000000000b5", "p-phu", { so: "079000000111", erased: null });
  db.prepare("UPDATE pty_party SET merged_into_id = 'p-18', merged_at = ?, active = 0 WHERE id = 'p-phu'").run(XA_AT);
  phieuXoaXong(db, "e-18", "p-18");
  assert.equal(violations(db, c), 1, "hồ sơ phụ đã gộp vào hồ sơ có phiếu mà giấy tờ chưa ẩn danh");
  // ngày sinh của hồ sơ phụ đã gộp vào hồ sơ có phiếu (I-3)
  db = build(); NGUOI_T(db, "p-18"); NGUOI_T(db, "p-phu");
  db.prepare("UPDATE pty_person SET birth_date = '1990-05-06', updated_at = ? WHERE party_id = 'p-phu'").run(XA_AT);
  db.prepare("UPDATE pty_party SET merged_into_id = 'p-18', merged_at = ?, active = 0 WHERE id = 'p-phu'").run(XA_AT);
  phieuXoaXong(db, "e-18", "p-18");
  assert.equal(violations(db, c), 1, "ngày sinh của hồ sơ phụ đã gộp, chưa xoá");
  // liên hệ
  db = sach();
  const lienHe = (v: string, vn: string, den: string | null) =>
    db.prepare(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
      VALUES (?, 'p-18', 'PHONE', ?, ?, '2026-01-01', ?, ?, 's', ?, 's')`).run(`lh-${++n18}`, v, vn, den, XA_AT, XA_AT);
  lienHe("Đã xoá", "XOA", "2026-10-17");
  assert.equal(violations(db, c), 0, "liên hệ đã ẩn danh đúng dạng và đã đóng");
  lienHe("0901000009", "XOA", "2026-10-17");
  assert.equal(violations(db, c), 1, "liên hệ còn giá trị thật");
  lienHe("Đã xoá", "0901000009", "2026-10-17");
  assert.equal(violations(db, c), 1, "một phiếu chỉ đếm một lần dù nhiều dòng sai");
  db = sach(); lienHe("Đã xoá", "XOA", null);
  assert.equal(violations(db, c), 1, "liên hệ ẩn danh nhưng còn mở");
  // ngày sinh
  db = sach();
  db.prepare("UPDATE pty_person SET birth_date = '1990-05-06', updated_at = ? WHERE party_id = 'p-18'").run(XA_AT);
  assert.equal(violations(db, c), 1, "ngày sinh còn, cập nhật trước lúc thực hiện");
  db.prepare("UPDATE pty_person SET updated_at = ? WHERE party_id = 'p-18'").run("2026-10-17T06:00:00.000Z");
  assert.equal(violations(db, c), 0, "ngày sinh khai SAU lúc thực hiện: không tính");
  // ảnh
  db = sach(); TEP_T(db, "t-18", "p-18", 18, XA_AT);
  assert.equal(violations(db, c), 1, "ảnh chưa quyết xoá");
  db.prepare("UPDATE pty_attachment SET purged_at = ?, purge_reason = 'YEU_CAU_XOA', content_hash = NULL, updated_at = ? WHERE id = 't-18'").run(XA_QUYET, XA_QUYET);
  assert.equal(violations(db, c), 0, "ảnh đã quyết xoá");
  // phiếu tự khai
  db = sach();
  dongYXa(db, "p-18");
  db.prepare(`INSERT INTO pty_self_submission (id, party_id, subject_kind, policy_id, birth_date, status, created_at, created_by, updated_at, updated_by)
    VALUES ('ph-18', 'p-18', 'NGAY_SINH', 'pol-xa', '1900-01-01', 'CHO_XAC_MINH', ?, 's-an', ?, 's-an')`).run(XA_AT, XA_AT);
  assert.equal(violations(db, c), 1, "phiếu tự khai chưa ẩn danh");
  db.prepare("UPDATE pty_self_submission SET status = 'RUT', decided_at = ?, decided_by = 's-an', updated_at = ? WHERE id = 'ph-18'").run(XA_QUYET, XA_QUYET);
  assert.equal(violations(db, c), 1, "rút phiếu chưa phải ẩn danh");
  db.prepare("UPDATE pty_self_submission SET erased_at = ?, updated_at = ? WHERE id = 'ph-18'").run(XA_QUYET, XA_QUYET);
  assert.equal(violations(db, c), 0, "phiếu tự khai đã ẩn danh");
});
let n18 = 0;

test("R-PTY-19 (ADR-0126 đ7; Hiến chương 5.16): phiếu đã thực hiện quá 1 giờ mà chưa chép bản ngoài D1 — cảnh báo, không chặn", () => {
  const c = one("R-PTY-19");
  assert.equal(c.level, "warn");
  const db = build();
  NGUOI_T(db, "p-19");
  const gio = (ph: number) => new Date(Date.now() - ph * 3_600_000).toISOString();
  const them = (id: string, party: string, decided: string, offsite: string | null) => { NGUOI_T(db, party); phieuXoaXong(db, id, party, offsite, decided); };
  assert.equal(violations(db, c), 0);
  them("e-moi", "p-19a", gio(0.2), null);
  assert.equal(violations(db, c), 0, "mới thực hiện, chưa quá 1 giờ");
  them("e-cu", "p-19b", gio(2), null);
  assert.equal(violations(db, c), 1, "quá 1 giờ chưa chép bản ngoài");
  them("e-da", "p-19c", gio(2), gio(1));
  assert.equal(violations(db, c), 1, "đã chép bản ngoài thì không tính");
});

test("R-PTY-20 (ADR-0126 đ8): phiên của tài khoản gắn hồ sơ có phiếu ĐÃ THỰC HIỆN, cấp trước lúc thực hiện, còn IP hoặc User-Agent — fail", () => {
  const c = one("R-PTY-20");
  assert.equal(c.level, "fail");
  const db = build();
  NGUOI_T(db, "p-20");
  db.prepare("UPDATE staff SET party_id = 'p-20' WHERE id = 's-an'").run();
  const phien = (id: string, ip: string | null, ua: string | null, at: string) =>
    db.prepare(`INSERT INTO aut_session (id, staff_id, method, single, device_label, user_agent, ip, created_at, last_seen_at, expires_at, updated_at)
      VALUES (?, 's-an', 'PIN', 0, 'Máy thử', ?, ?, ?, ?, ?, ?)`).run(id, ua, ip, at, at, "2027-01-01T00:00:00.000Z", at);
  phien("ss-1", "203.0.113.9", "UA thử", XA_AT);
  assert.equal(violations(db, c), 0, "chưa có phiếu thực hiện");
  phieuXoaXong(db, "e-20", "p-20");
  assert.equal(violations(db, c), 1, "phiên cũ còn IP và UA");
  db.prepare("UPDATE aut_session SET ip = NULL WHERE id = 'ss-1'").run();
  assert.equal(violations(db, c), 1, "còn User-Agent là đủ để đỏ");
  db.prepare("UPDATE aut_session SET user_agent = NULL WHERE id = 'ss-1'").run();
  assert.equal(violations(db, c), 0, "đã ẩn danh");
  phien("ss-2", "203.0.113.9", "UA thử", "2026-10-17T06:00:00.000Z");
  assert.equal(violations(db, c), 0, "phiên cấp SAU lúc thực hiện: không tính");
  // phiếu BỊ TỪ CHỐI cũng có decided_at nhưng không phải thực hiện: phiên của chủ phiếu đó còn IP là bình thường
  NGUOI_T(db, "p-20b");
  db.prepare("UPDATE staff SET party_id = 'p-20b' WHERE id = 's-binh'").run();
  db.prepare("INSERT INTO pty_erasure_request (id, party_id, status, created_at, created_by, updated_at, updated_by) VALUES ('e-20b', 'p-20b', 'CHO_XU_LY', ?, 's-binh', ?, 's-binh')").run(XA_AT, XA_AT);
  db.prepare("UPDATE pty_erasure_request SET status = 'TU_CHOI', decided_at = ?, decided_by = 's-admin', reason_code = 'KHONG_DU_DIEU_KIEN', updated_at = ? WHERE id = 'e-20b'").run(XA_QUYET, XA_QUYET);
  db.prepare(`INSERT INTO aut_session (id, staff_id, method, single, device_label, user_agent, ip, created_at, last_seen_at, expires_at, updated_at)
    VALUES ('ss-3', 's-binh', 'PIN', 0, 'Máy thử', 'UA', '203.0.113.9', ?, ?, '2027-01-01T00:00:00.000Z', ?)`).run(XA_AT, XA_AT, XA_AT);
  assert.equal(violations(db, c), 0, "phiếu bị từ chối: không ẩn danh phiên");
});

test("R-VC-1 (ADR-0040 D1): biển số không trùng giữa các xe CHƯA NGỪNG — xe đã ngừng giữ biển cũ không tính → 0; hai xe đang dùng cùng biển (chỉ mục bị gỡ) → 1", () => {
  const c = one("R-VC-1");
  assert.equal(c.level, "fail");
  const db = build();
  xe(db, "xe-cu", "79B01234", "retired");
  xe(db, "xe-moi", "79B01234");
  xe(db, "xe-bd", "51F11111", "maintenance");
  assert.equal(violations(db, c), 0);
  db.exec("DROP INDEX vc_vehicle_plate_open_uq");
  xe(db, "xe-trung", "51F11111");
  assert.equal(violations(db, c), 1, "xe bảo dưỡng vẫn giữ biển");
});

test("R-VC-2 (ADR-0040 D1): dòng gia hạn giấy tờ xe cùng xe, cùng loại; không tách nhánh — khoẻ → 0; nối sang xe khác / tách nhánh (trigger, chỉ mục bị gỡ) → vi phạm", () => {
  const c = one("R-VC-2");
  assert.equal(c.level, "fail");
  let db = build();
  xe(db, "xe-a", "79B00001");
  xe(db, "xe-b", "79B00002");
  giayToXe(db, { id: "g1", xe: "xe-a" });
  giayToXe(db, { id: "g2", xe: "xe-a", truoc: "g1" });
  assert.equal(violations(db, c), 0);
  db.exec("DROP TRIGGER vc_vehicle_document_renew_ins");
  giayToXe(db, { id: "g3", xe: "xe-b", truoc: "g2" });
  assert.ok(violations(db, c) >= 1, "nối sang xe khác");
  db = build();
  xe(db, "xe-a", "79B00001");
  giayToXe(db, { id: "g1", xe: "xe-a" });
  giayToXe(db, { id: "g2", xe: "xe-a", truoc: "g1" });
  db.exec("DROP INDEX vc_vehicle_document_next_uq");
  giayToXe(db, { id: "g2b", xe: "xe-a", truoc: "g1" });
  assert.equal(violations(db, c), 1, "tách nhánh");
});

test("R-PTY-5 (ADR-0048 B1.2): quan hệ 'Tài xế của' ĐANG MỞ đi từ hồ sơ TỔ CHỨC → vi phạm; từ người → 0; đầu tới đã thôi vai Nhà xe KHÔNG là vi phạm", () => {
  const c = one("R-PTY-5");
  assert.equal(c.level, "fail");
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  for (const f of FILES) db.exec(sqlText(f));
  db.exec("DROP TRIGGER pty_relationship_drives_for_person;"); // dựng được dữ liệu vi phạm như SQL gõ tay trên D1 thật
  const party = (id: string, kind: string) =>
    db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, ?, ?, 1, ?, ?)").run(id, kind, id, T1, T1);
  party("nx", "ORGANIZATION");
  db.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, created_at, updated_at) VALUES ('r-nx', 'nx', 'CARRIER', NULL, '2026-09-20', ?, ?)").run(T1, T1);
  party("nguoi", "PERSON");
  party("to-chuc", "ORGANIZATION");
  const rel = (id: string, from: string) =>
    db.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'nx', 'DRIVES_FOR', '2026-09-20', ?, ?)")
      .run(id, from, T1, T1);
  rel("q1", "nguoi");
  assert.equal(violations(db, c), 0);
  rel("q2", "to-chuc");
  assert.equal(violations(db, c), 1);
  // Nhà xe thôi hợp tác (đóng vai) — quan hệ còn mở KHÔNG tự đóng và vẫn hợp lệ (ADR-0048 D1); kiểm chỉ xét đầu "từ".
  db.exec("UPDATE pty_party_role SET valid_to_date = '2026-09-28' WHERE id = 'r-nx'");
  assert.equal(violations(db, c), 1);
  db.exec("UPDATE pty_party_relationship SET valid_to_date = '2026-09-28' WHERE id = 'q2'");
  assert.equal(violations(db, c), 0, "quan hệ đã đóng không tính");
});

// ---------------------------------------------------------------------------------------------------------------------
// K-01 / K-05 (đặc tả 2026-09-29 "Transportation Kernel và lỗ hệ thống", lỗ LH-04 / LH-06) — hai câu kiểm mức `warn`: chỉ PHÁT HIỆN trên dữ liệu thật
// (route vẫn nhận dòng song song / ngày kết thúc tương lai); chặn thật là việc của đề xuất sau (VK3-B cho LH-04).
// ---------------------------------------------------------------------------------------------------------------------
test("R-VC-11 (LH-04): 'hiện hành' của câu kiểm là NGUYÊN VĂN HIEN_HANH của src/modules/van-chuyen/repository.ts (một luật, không hai); mức warn, có ghi chú", () => {
  const c = one("R-VC-11");
  assert.equal(c.level, "warn");
  assert.match(c.note ?? "", /không chặn/);
  const repo = readFileSync(new URL("./modules/van-chuyen/repository.ts", import.meta.url), "utf8");
  const m = repo.match(/const HIEN_HANH = "([^"]+)";/);
  assert.ok(m, "không thấy `const HIEN_HANH = \"…\";` trong van-chuyen/repository.ts — đổi tên/khuôn thì sửa cả R-VC-11 và bài này");
  assert.ok(c.sql.includes(m[1]!), "R-VC-11 phải chứa NGUYÊN VĂN HIEN_HANH của van-chuyen/repository.ts (tránh hai luật 'hiện hành')");
});

test("R-VC-11 (LH-04): xe chưa ngừng có ≥ 2 dòng giấy tờ HIỆN HÀNH cùng loại → đếm theo cặp (xe, loại); khác loại / đã gia hạn / đã huỷ / xe đã ngừng → 0", () => {
  const c = one("R-VC-11");
  const db = build();
  db.exec("DROP TRIGGER vc_vehicle_document_one_current"); // dữ liệu CŨ có trước trigger ADR-0056 VK3-B — R-VC-11 là lưới cho đúng dữ liệu đó
  xe(db, "xe-a", "79B00001");
  giayToXe(db, { id: "a-kd", xe: "xe-a", type: "INSPECTION" });
  giayToXe(db, { id: "a-bh", xe: "xe-a", type: "TPL_INSURANCE" });
  assert.equal(violations(db, c), 0, "khác loại: mỗi loại một dòng hiện hành");
  giayToXe(db, { id: "a-kd2", xe: "xe-a", type: "INSPECTION", truoc: "a-kd" });
  assert.equal(violations(db, c), 0, "một dòng hiện hành + một dòng đã gia hạn");
  giayToXe(db, { id: "a-bh2", xe: "xe-a", type: "TPL_INSURANCE", truoc: "a-bh", huy: true });
  giayToXe(db, { id: "a-kd-huy", xe: "xe-a", type: "INSPECTION", huy: true });
  assert.equal(violations(db, c), 0, "dòng gia hạn đã huỷ (dòng trước hiện hành trở lại) và dòng đã huỷ không tính");
  xe(db, "xe-ngung", "79B00009", "retired");
  giayToXe(db, { id: "n-1", xe: "xe-ngung", type: "INSPECTION" });
  giayToXe(db, { id: "n-2", xe: "xe-ngung", type: "INSPECTION" });
  assert.equal(violations(db, c), 0, "xe đã ngừng không tính");
  // Chuỗi song song: bấm "Thêm" thay vì "Gia hạn" — dữ liệu cũ trước trigger VK3-B (LH-04).
  xe(db, "xe-b", "79B00002");
  giayToXe(db, { id: "b-1", xe: "xe-b", type: "INSPECTION" });
  giayToXe(db, { id: "b-2", xe: "xe-b", type: "INSPECTION" });
  assert.equal(violations(db, c), 1, "hai dòng hiện hành cùng loại cùng xe");
  giayToXe(db, { id: "b-3", xe: "xe-b", type: "INSPECTION" });
  assert.equal(violations(db, c), 1, "đếm CẶP (xe, loại), không đếm dòng");
  xe(db, "xe-bd", "79B00003", "maintenance");
  giayToXe(db, { id: "m-1", xe: "xe-bd", type: "REGISTRATION" });
  giayToXe(db, { id: "m-2", xe: "xe-bd", type: "REGISTRATION" });
  assert.equal(violations(db, c), 2, "xe bảo dưỡng là xe CHƯA ngừng");
});

test("R-PTY-6 (LH-06): 'hôm nay' là ngày giờ Việt Nam — câu kiểm dùng date('now', '+7 hours') (như migration), khớp vnToday; mức warn, có ghi chú", () => {
  const c = one("R-PTY-6");
  assert.equal(c.level, "warn");
  assert.match(c.note ?? "", /không chặn/);
  assert.ok(c.sql.includes("date('now', '+7 hours')"), "hôm nay theo giờ VN: date('now', '+7 hours') — date('now') là UTC, sai ngày 00:00–07:00 giờ VN");
  assert.doesNotMatch(c.sql.replaceAll("date('now', '+7 hours')", ""), /'now'/, "không có mốc 'now' nào khác (UTC)");
  const db = new DatabaseSync(":memory:");
  const truoc = vnToday(new Date());
  const sqlHomNay = (db.prepare("SELECT date('now', '+7 hours') AS d").get() as { d: string }).d;
  const sau = vnToday(new Date());
  assert.ok(sqlHomNay === truoc || sqlHomNay === sau, `date('now', '+7 hours') = ${sqlHomNay}, vnToday = ${truoc}/${sau}`);
});

test("R-PTY-6 (LH-06): vai / quan hệ hồ sơ có ngày kết thúc SAU hôm nay (giờ VN) → đếm dòng; còn mở / kết thúc hôm nay / hôm qua → 0", () => {
  const c = one("R-PTY-6");
  const db = build();
  db.exec(`INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, created_at, updated_at)
           VALUES ('r-xa', 'pty-xa', 'CUSTOMER', NULL, '2020-01-01', '${T1}', '${T1}')`);
  db.exec(`INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at)
           VALUES ('q-xa', 'pty-xa', 'pty-s-an', 'CONTACT_OF', '2020-01-01', '${T1}', '${T1}')`);
  assert.equal(violations(db, c), 0, "còn mở");
  const ketThuc = (bang: string, id: string, lech: string) => db.exec(`UPDATE ${bang} SET valid_to_date = date('now', '+7 hours', '${lech}') WHERE id = '${id}'`);
  ketThuc("pty_party_role", "r-xa", "-1 day");
  assert.equal(violations(db, c), 0, "vai kết thúc hôm qua");
  ketThuc("pty_party_role", "r-xa", "+0 days");
  assert.equal(violations(db, c), 0, "vai kết thúc hôm nay (route 'Kết thúc' ghi hôm nay)");
  ketThuc("pty_party_role", "r-xa", "+1 day");
  assert.equal(violations(db, c), 1, "vai kết thúc ngày mai");
  ketThuc("pty_party_relationship", "q-xa", "+0 days");
  assert.equal(violations(db, c), 1, "quan hệ kết thúc hôm nay không tính");
  ketThuc("pty_party_relationship", "q-xa", "+30 days");
  assert.equal(violations(db, c), 2, "quan hệ kết thúc sau hôm nay cũng tính (đếm dòng của cả hai bảng)");
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0047 — R-ORD-7…12 (chặng đưa đón, hành khách). Tên khách là tên GIẢ có đánh dấu.
// ---------------------------------------------------------------------------------------------------------------------
const LOC_BEN = "a941dd7d-faab-4098-9ab9-1df7fa6dd551"; // "Bến tàu du lịch Nha Trang" (0010)
const vnNgay = (n: number) => new Date(Date.now() + 7 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);
function dvDon(db: DatabaseSync, s: { id: string; orderId: string; time?: string | null; place?: string | null; date?: string | null; pax?: number }): void {
  db.prepare(`INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult, depart_date, pickup_time, pickup_place) VALUES (?, ?, 0, 'ZH1', 'Tour', 'perPax', ?, ?, ?, ?)`)
    .run(s.id, s.orderId, s.pax ?? 2, s.date ?? vnNgay(3), s.time ?? null, s.place ?? null);
}
function chang(db: DatabaseSync, l: { id: string; orderId: string; svc: string; dir?: string; date?: string | null; time?: string | null; locId?: string | null; place?: string | null; drop?: string | null; closed?: boolean }): void {
  db.prepare(
    `INSERT INTO ord_transfer_leg (id, order_id, order_service_id, direction, pickup_date, pickup_time, pickup_location_id, pickup_place, dropoff_place, closed_at, close_reason_code, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(l.id, l.orderId, l.svc, l.dir ?? "OUT", l.date === undefined ? vnNgay(3) : l.date, l.time ?? null, l.locId ?? null, l.locId ? null : (l.place ?? "Khách sạn A"), l.drop ?? null,
    l.closed ? T2 : null, l.closed ? "NOT_NEEDED" : null, T1, T1);
}
function khach(db: DatabaseSync, p: { id: string; orderId: string; prev?: string | null; key?: string; voided?: boolean; source?: string }): void {
  db.prepare(
    `INSERT INTO ord_passenger (id, order_id, full_name, birth_year, pax_code, previous_id, person_key, voided_at, source, created_at, updated_at) VALUES (?, ?, 'Khách Dò Tìm', 1911, NULL, ?, ?, ?, ?, ?, ?)`,
  ).run(p.id, p.orderId, p.prev ?? null, p.key ?? p.id, p.voided ? T2 : null, p.source ?? "OFFICE", T1, T1);
}
const xacNhan = (db: DatabaseSync, id: string) => db.prepare("UPDATE orders SET status = 'confirmed', updated_at = ? WHERE id = ?").run(T3, id);

test("R-ORD-7 (ghi kép R3): cột cũ = dẫn xuất chặng chiều đi đầu → 0; lệch giờ / lệch nơi / còn cột cũ mà không chặng → vi phạm; tên điểm và chữ tạm '(chưa ghi nơi đón)' khớp", () => {
  const c = one("R-ORD-7");
  assert.equal(c.level, "warn-unless-strict");
  const db = build();
  addOrder(db, "o-1");
  dvDon(db, { id: "s1", orderId: "o-1", time: "06:30", place: "Khách sạn A" });
  chang(db, { id: "l1", orderId: "o-1", svc: "s1", time: "06:30", place: "Khách sạn A" });
  chang(db, { id: "l0", orderId: "o-1", svc: "s1", dir: "RETURN", time: "01:00", place: "Về" }); // chiều về không dẫn xuất
  dvDon(db, { id: "s2", orderId: "o-1", time: "07:00", place: "Bến tàu du lịch Nha Trang" });
  chang(db, { id: "l2", orderId: "o-1", svc: "s2", time: "07:00", locId: LOC_BEN }); // điểm danh mục → tên điểm
  dvDon(db, { id: "s3", orderId: "o-1", time: "05:00", place: null });
  chang(db, { id: "l3", orderId: "o-1", svc: "s3", time: "05:00", place: "(chưa ghi nơi đón)" }); // Q1 (a)
  dvDon(db, { id: "s4", orderId: "o-1", place: "  Sân bay  " });
  chang(db, { id: "l4", orderId: "o-1", svc: "s4", place: "Sân bay" }); // cột cũ có khoảng trắng — câu chép cắt
  dvDon(db, { id: "s5", orderId: "o-1" }); // không dữ liệu đón, không chặng
  dvDon(db, { id: "s6", orderId: "o-1" });
  chang(db, { id: "l6", orderId: "o-1", svc: "s6", time: "08:00", closed: true }); // chặng ĐÃ ĐÓNG không dẫn xuất
  assert.equal(violations(db, c), 0);
  db.prepare("UPDATE order_service SET pickup_time = '06:45' WHERE id = 's1'").run();
  assert.equal(violations(db, c), 1, "lệch giờ");
  db.prepare("UPDATE order_service SET pickup_place = 'Chỗ khác' WHERE id = 's2'").run();
  assert.equal(violations(db, c), 2, "lệch nơi");
  db.prepare("UPDATE order_service SET pickup_time = '09:00' WHERE id = 's5'").run();
  assert.equal(violations(db, c), 3, "cột cũ có mà không có chặng");
});

test("R-ORD-8: chặng mở của đơn ĐÃ XÁC NHẬN, ngày đón từ hôm nay, chưa chốt nơi trả → đếm; có nơi trả / ngày đã qua / đơn nháp / chặng đóng → không", () => {
  const c = one("R-ORD-8");
  assert.equal(c.level, "warn");
  const db = build();
  addOrder(db, "o-1");
  dvDon(db, { id: "s1", orderId: "o-1", date: vnNgay(3) });
  chang(db, { id: "l1", orderId: "o-1", svc: "s1", date: vnNgay(3) }); // thiếu nơi trả → đếm (sau xác nhận)
  chang(db, { id: "l2", orderId: "o-1", svc: "s1", date: vnNgay(3), drop: "Bến" });
  chang(db, { id: "l3", orderId: "o-1", svc: "s1", date: vnNgay(-3) }); // ngày đã qua
  chang(db, { id: "l4", orderId: "o-1", svc: "s1", date: vnNgay(3), closed: true });
  addOrder(db, "o-2");
  dvDon(db, { id: "s2", orderId: "o-2" });
  chang(db, { id: "l5", orderId: "o-2", svc: "s2" }); // đơn nháp
  assert.equal(violations(db, c), 0, "đơn chưa xác nhận: không đếm");
  xacNhan(db, "o-1");
  assert.equal(violations(db, c), 1);
});

test("R-ORD-9 (L-A1): số người có tên > số khách hiệu lực của dịch vụ ĐÔNG NHẤT → đếm; dòng điều chỉnh gần nhất được áp; người đã huỷ không tính; JSON hỏng không ném lỗi", () => {
  const c = one("R-ORD-9");
  assert.equal(c.level, "warn");
  const db = build();
  addOrder(db, "o-1");
  dvDon(db, { id: "s1", orderId: "o-1", pax: 2 });
  dvDon(db, { id: "s2", orderId: "o-1", pax: 1 });
  khach(db, { id: "p1", orderId: "o-1" });
  khach(db, { id: "p2", orderId: "o-1" });
  assert.equal(violations(db, c), 0, "2 người, dịch vụ đông nhất 2 khách");
  khach(db, { id: "p3", orderId: "o-1" });
  assert.equal(violations(db, c), 1, "3 người > 2 khách (không cộng dồn hai dịch vụ)");
  xacNhan(db, "o-1");
  addAdjustmentAfter(db, { id: "a1", orderId: "o-1", seq: 1, after: [{ serviceId: "s1", pax: { adult: 3, child: 0, senior: 0, infant: 0 } }, { serviceId: "s2", pax: { adult: 1, child: 0, senior: 0, infant: 0 } }] });
  assert.equal(violations(db, c), 0, "số khách hiệu lực 3 (điều chỉnh gần nhất)");
  db.prepare("UPDATE ord_passenger SET voided_at = ? WHERE id = 'p3'").run(T4);
  khach(db, { id: "p4", orderId: "o-1" });
  khach(db, { id: "p5", orderId: "o-1" });
  assert.equal(violations(db, c), 1, "4 người hiện hành (p3 đã huỷ) > 3");
  // dòng điều chỉnh gần nhất HỎNG (không phải JSON — bảng chỉ-thêm nên chèn dòng mới) → không ném lỗi, lùi về số đã lưu (2) ⇒ 4 > 2 vẫn là 1 đơn
  db.prepare(`INSERT INTO order_money_adjustment (id, order_id, seq, before_json, after_json, subtotal_before, subtotal_after) VALUES ('a2', 'o-1', 2, '[]', 'không phải json', 0, 0)`).run();
  assert.doesNotThrow(() => violations(db, c));
  assert.equal(violations(db, c), 1);
});

test("R-ORD-10: nhật ký order_passenger_changed đúng khuôn đếm → 0; lọt tên / năm sinh / chữ lạ → vi phạm (fail)", () => {
  const c = one("R-ORD-10");
  assert.equal(c.level, "fail");
  const db = build();
  addOrder(db, "o-1");
  const log = (id: string, detail: string) =>
    db.prepare(`INSERT INTO audit_log (id, order_id, staff_id, action, detail, created_at) VALUES (?, 'o-1', 's-an', 'order_passenger_changed', ?, ?)`).run(id, detail, T1);
  log("g1", "thêm 2, sửa 0, huỷ 1 khách");
  log("g2", "thêm 10, sửa 12, huỷ 0 khách");
  assert.equal(violations(db, c), 0);
  log("b1", "thêm 1, sửa 0, huỷ 0 khách Khách Dò Tìm");
  log("b2", "thêm 1 (1911), sửa 0, huỷ 0 khách");
  log("b3", "thêm 1, sửa 0, huỷ 0 khách​");
  assert.equal(violations(db, c), 3);
});

test("R-ORD-11: chuỗi hành khách đúng → 0; dòng thay thế khác đơn / khác person_key, đầu chuỗi person_key ≠ id, dòng nguồn DRIVER → vi phạm (trigger bị gỡ)", () => {
  const c = one("R-ORD-11");
  assert.equal(c.level, "fail");
  const db = build();
  addOrder(db, "o-1");
  addOrder(db, "o-2");
  dvDon(db, { id: "s1", orderId: "o-1" });
  khach(db, { id: "a1", orderId: "o-1" });
  xacNhan(db, "o-1");
  khach(db, { id: "a2", orderId: "o-1", prev: "a1", key: "a1" });
  khach(db, { id: "b1", orderId: "o-1" });
  assert.equal(violations(db, c), 0);
  db.exec("DROP TRIGGER ord_passenger_chain_ins");
  khach(db, { id: "x1", orderId: "o-1", key: "khac" }); // đầu chuỗi person_key ≠ id
  khach(db, { id: "x2", orderId: "o-2", prev: "a2", key: "a1" }); // dòng thay thế khác đơn với dòng trước
  khach(db, { id: "x3", orderId: "o-1", prev: "b1", key: "sai" }); // dòng thay thế khác person_key với dòng trước
  assert.equal(violations(db, c), 3);
  khach(db, { id: "d1", orderId: "o-2", source: "DRIVER" });
  assert.equal(violations(db, c), 4, "dòng nguồn DRIVER mồ côi (không sự kiện PASSENGER_NAMED + suất mang khoá đó)");
});

test("R-ORD-11 (Đợt 5 A-1b — ADR-0052 D5b, chủ duyệt 5/10, đề xuất luật A-1b mục 3): dòng nguồn DRIVER CÓ sự kiện PASSENGER_NAMED trên suất mang khoá đó → 0; mồ côi / sự kiện trỏ suất khoá khác / dòng DRIVER là dòng thay thế → vi phạm", () => {
  const c = one("R-ORD-11");
  const db = tho();
  const d = donTho(db, { pax: 3, ten: 1 });
  const t = chuyenTho(db, { status: "RUNNING", departed: Date.parse(T1) });
  khach(db, { id: "drv-1", orderId: d.order, source: "DRIVER" });
  const a = suatTho(db, { trip: t, leg: d.leg, key: "drv-1" });
  suKienTho(db, { trip: t, kind: "PASSENGER_NAMED", alloc: a, nhatKy: "trip_passenger_named" });
  assert.equal(violations(db, c), 0, "dòng tài xế nhập có sự kiện + suất mang khoá");
  khach(db, { id: "drv-2", orderId: d.order, source: "DRIVER" });
  assert.equal(violations(db, c), 1, "dòng DRIVER mồ côi");
  const khac = suatTho(db, { trip: t, leg: d.leg, key: d.khach[0]! });
  suKienTho(db, { trip: t, kind: "PASSENGER_NAMED", alloc: khac, nhatKy: "trip_passenger_named" });
  assert.equal(violations(db, c), 1, "sự kiện trỏ suất mang khoá KHÁC không cứu dòng mồ côi");
  khach(db, { id: "drv-3", orderId: d.order, source: "DRIVER", prev: "drv-1", key: "drv-1" });
  assert.equal(violations(db, c), 2, "tài xế chỉ thêm đầu chuỗi — dòng thay thế nguồn DRIVER là vi phạm");
  // L5 (người kiểm Đợt 5, siết 5/10): sự kiện trên suất mang ĐÚNG khoá nhưng thuộc chặng của ĐƠN KHÁC không cứu dòng DRIVER (dữ liệu chép sai đơn).
  const d2 = donTho(db, { pax: 3, ten: 0 });
  khach(db, { id: "drv-4", orderId: d.order, source: "DRIVER" });
  const lac = suatTho(db, { trip: t, leg: d2.leg, key: "drv-4" });
  suKienTho(db, { trip: t, kind: "PASSENGER_NAMED", alloc: lac, nhatKy: "trip_passenger_named" });
  assert.equal(violations(db, c), 3, "sự kiện trên suất cùng khoá nhưng chặng của đơn khác — vẫn vi phạm");
});

test("R-ORD-12 (ADR-0221): chặng mở của đơn ĐÃ XÁC NHẬN còn nơi đón tạm '(chưa ghi nơi đón)' → đếm (cảnh báo); đơn nháp (kể cả đang chờ văn phòng) / đơn huỷ / chặng đóng → không", () => {
  const c = one("R-ORD-12");
  assert.equal(c.level, "warn");
  const db = build();
  addOrder(db, "o-1");
  dvDon(db, { id: "s1", orderId: "o-1" });
  chang(db, { id: "l1", orderId: "o-1", svc: "s1", place: "(chưa ghi nơi đón)" });
  chang(db, { id: "l2", orderId: "o-1", svc: "s1", place: "(chưa ghi nơi đón)", closed: true });
  // ADR-0221 Đ2: đơn NHÁP của tài khoản giữ quyền Đối tác mang chữ tạm là trạng thái hợp lệ (chờ văn phòng điền lúc Còn vé) — không đếm.
  assert.equal(violations(db, c), 0, "đơn nháp mang chữ tạm: hợp lệ, không đếm");
  xacNhan(db, "o-1");
  addOrder(db, "o-3");
  dvDon(db, { id: "s3", orderId: "o-3" });
  chang(db, { id: "l4", orderId: "o-3", svc: "s3", place: "(chưa ghi nơi đón)" });
  addOrder(db, "o-2");
  dvDon(db, { id: "s2", orderId: "o-2" });
  chang(db, { id: "l3", orderId: "o-2", svc: "s2", place: "(chưa ghi nơi đón)" });
  gieoLyDoHuy(db, "o-2");
  db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = 'o-2'").run();
  assert.equal(violations(db, c), 1);
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0051 GB1 (Task A-GB, TC-GB-10): mốc giờ hẹn R-VC-17 (suất khách mở không có mốc), R-VC-18 (chuỗi mốc hỏng) — lưới THỨ HAI: ca đỏ gỡ trigger rồi chèn thẳng
// như SQL gõ tay. Suất khách chèn qua hàm gieo DÙNG CHUNG `gieoMocXep` (tests/audit/gieo-vc.mjs) — cùng một cửa với bài migration.
// ---------------------------------------------------------------------------------------------------------------------
/** Bỏ ràng buộc chèn thẳng suất (trigger LC + khoá ngoại) — bài chỉ kiểm câu KIỂM ĐỊNH KỲ, không kiểm lớp CSDL. */
function thaTrigSuat(db: DatabaseSync, giuNeedsAppt = true): void {
  db.exec("PRAGMA foreign_keys = OFF");
  const ten = ["vc_trip_allocation_leg_open", "vc_trip_allocation_capacity_ins", "vc_trip_allocation_stop_scope", "vc_trip_allocation_person_order_ins",
    "vc_trip_running_locked_alloc_ins", "vc_trip_allocation_trip_final_ins", ...(giuNeedsAppt ? [] : ["vc_trip_allocation_needs_appt"])];
  for (const t of ten) db.exec(`DROP TRIGGER IF EXISTS ${t}`);
}
const suatThang = (db: DatabaseSync, id: string, leg: string) =>
  db.prepare(`INSERT INTO vc_trip_allocation (id, trip_id, kind, leg_id, board_stop_id, status, valid_from_at, created_at, updated_at) VALUES (?, 'tr-x', 'PASSENGER', ?, 'st-x', 'WAITING', ?, ?, ?)`)
    .run(id, leg, T1, T1, T1);
const mocThang = (db: DatabaseSync, leg: string, seq: number, kind: string, gio: string, truoc: string | null) =>
  db.prepare(`INSERT INTO vc_leg_appt_ack (id, leg_id, seq, kind, appt_date, appt_time, prev_appt_date, prev_appt_time, request_id, created_at, updated_at, bo_gio_hen_doi)
     VALUES (?, ?, ?, ?, '2026-10-05', ?, ?, ?, ?, ?, ?, ?)`).run(`m-${leg}-${seq}`, leg, seq, kind, gio, truoc === null ? null : "2026-10-05", truoc, kind === "XEP" ? null : `r0000000-0000-4000-8000-${leg.padStart(6, "0")}${String(seq).padStart(6, "0")}`, T1, T1,
    kind === "BO_DANH_DAU" ? "null" : null); // GA-59: dòng BO_DANH_DAU mang bản chụp (JSON null = lần đầu không còn mục)

test("R-VC-17 (ADR-0051): suất khách MỞ mà chặng không có mốc — có mốc (gieoMocXep) / suất đã đóng / suất người đi kèm → 0; chèn thẳng khi trigger bị gỡ → 1", () => {
  const c = one("R-VC-17");
  assert.equal(c.level, "fail");
  const db = build();
  thaTrigSuat(db);
  gieoMocXep(db, "leg-a");
  suatThang(db, "al-a", "leg-a");
  db.prepare(`INSERT INTO vc_trip_allocation (id, trip_id, kind, crew_party_id, status, valid_from_at, created_at, updated_at) VALUES ('al-crew', 'tr-x', 'CREW', 'pty-xa', 'WAITING', ?, ?, ?)`).run(T1, T1, T1);
  assert.equal(violations(db, c), 0);
  assert.throws(() => suatThang(db, "al-b", "leg-b"), /gb_needs_appt/, "lớp CSDL chặn trước");
  db.exec("DROP TRIGGER vc_trip_allocation_needs_appt");
  suatThang(db, "al-b", "leg-b");
  assert.equal(violations(db, c), 1);
  db.prepare("UPDATE vc_trip_allocation SET valid_to_at = ?, close_reason = 'REMOVED' WHERE id = 'al-b'").run(T2);
  assert.equal(violations(db, c), 0, "suất đã đóng không tính");
});

test("R-VC-18 (ADR-0051): chuỗi mốc hỏng — liền mạch (XEP → DA_GOI → BO_DANH_DAU) → 0; đứt đoạn / không bắt đầu từ 1 / seq 1 không phải XEP / giờ trước lệch (trigger bị gỡ) → vi phạm", () => {
  const c = one("R-VC-18");
  assert.equal(c.level, "fail");
  const db = build();
  mocThang(db, "1", 1, "XEP", "09:00", null);
  db.exec("DROP TRIGGER vc_leg_appt_ack_active"); // dòng người bấm đòi khách chờ trên xe — bài này không dựng chuyến
  mocThang(db, "1", 2, "DA_GOI", "09:15", "09:00");
  mocThang(db, "1", 3, "BO_DANH_DAU", "09:00", "09:15");
  assert.equal(violations(db, c), 0);
  db.exec("DROP TRIGGER vc_leg_appt_ack_chain");
  mocThang(db, "1", 5, "DA_GOI", "09:30", "09:00"); // đứt đoạn (thiếu seq 4)
  assert.equal(violations(db, c), 1);
  mocThang(db, "2", 2, "DA_GOI", "09:15", "09:00"); // không bắt đầu từ 1 (+ không có dòng trước)
  assert.equal(violations(db, c), 3);
  mocThang(db, "3", 1, "XEP", "08:00", null);
  mocThang(db, "3", 2, "DA_GOI", "08:30", "07:45"); // giờ trước lệch dòng trước
  assert.equal(violations(db, c), 4);
});

// ---------------------------------------------------------------------------------------------------------------------
// ĐIỀU PHỐI XE (ADR-0049 Task A17 — TC-40; ADR-0050 + K-02 — TC-54): R-VC-3…10, R-VC-12…16. Mỗi câu: dữ liệu KHOẺ → 0; gieo lỗi (gỡ trigger + khoá ngoại —
// như SQL gõ tay trên D1) → đúng số. Dựng thô: bỏ khoá ngoại và MỌI trigger của bảng chuyến (bài kiểm CÂU KIỂM ĐỊNH KỲ, không kiểm lớp CSDL). Mọi tên / số GIẢ.
// ---------------------------------------------------------------------------------------------------------------------
function tho(): DatabaseSync {
  const db = build();
  db.exec("PRAGMA foreign_keys = OFF");
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND (tbl_name LIKE 'vc\\_trip%' ESCAPE '\\' OR tbl_name = 'vc_leg_appt_ack')").all() as { name: string }[]) {
    db.exec(`DROP TRIGGER ${t.name}`);
  }
  return db;
}
const NOW_MS = Date.now();
const H = 3_600_000;
const isoMs = (ms: number) => new Date(ms).toISOString();
const ngayVnMs = (ms: number) => new Date(ms + 7 * H).toISOString().slice(0, 10);
let soVc = 0;
function chuyenTho(db: DatabaseSync, o: { id?: string; xe?: string; status?: string; tu?: number; den?: number; carrier?: string; nghi?: number; departed?: number | null; ended?: number | null } = {}): string {
  const id = o.id ?? `tr-${++soVc}`;
  const tu = o.tu ?? NOW_MS + 2 * H;
  db.prepare(`INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms, rest_minutes_snapshot, status,
      departed_at, departed_ms, ended_at, ended_ms, last_cmd_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, `CX-${id}`, o.xe ?? "xe-1", o.carrier ?? "p-cty", ngayVnMs(tu), tu, o.den ?? tu + 2 * H, tu, o.nghi ?? 30, o.status ?? "PLANNED",
      o.departed == null ? null : isoMs(o.departed), o.departed ?? null, o.ended == null ? null : isoMs(o.ended), o.ended ?? null, "c".repeat(36), T1, T1);
  return id;
}
const laiTho = (db: DatabaseSync, trip: string, party: string) =>
  db.prepare("INSERT INTO vc_trip_driver (id, trip_id, driver_party_id, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(`dr-${++soVc}`, trip, party, T1, T1, T1);
function suatTho(db: DatabaseSync, o: { trip: string; leg?: string | null; key?: string | null; kind?: string; status?: string; tu?: string; den?: string | null; board?: string | null; alight?: string | null; crew?: string | null }): string {
  const id = `al-${++soVc}`;
  const kind = o.kind ?? "PASSENGER";
  db.prepare(`INSERT INTO vc_trip_allocation (id, trip_id, kind, leg_id, passenger_key, crew_party_id, board_stop_id, alight_stop_id, status, valid_from_at, valid_to_at, close_reason,
      created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, o.trip, kind, kind === "PASSENGER" ? (o.leg ?? "leg-x") : null, o.key ?? null, kind === "CREW" ? (o.crew ?? "pty-xa") : null, kind === "PASSENGER" ? (o.board ?? "st-x") : null,
      o.alight ?? null, o.status ?? "WAITING", o.tu ?? T1, o.den ?? null, o.den ? "REMOVED" : null, T1, T1);
  return id;
}
function suKienTho(db: DatabaseSync, o: { id?: string; trip: string; kind: string; stop?: string | null; alloc?: string | null; xayRa?: string; ghi?: string; nguon?: string; nhatKy?: string | null }): string {
  const id = o.id ?? `e0000000-0000-4000-8000-${String(++soVc).padStart(12, "0")}`;
  const ghi = o.ghi ?? T2;
  const xayRa = o.xayRa ?? ghi;
  const nguon = o.nguon ?? (xayRa === ghi ? "MAY_CHU" : "VAN_PHONG_KHAI");
  db.prepare(`INSERT INTO vc_trip_event (id, trip_id, kind, stop_id, allocation_id, request_id, decided_mode, policy_id, occurred_at, occurred_ms, occurred_source, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, 'NGUOI', ?, ?, ?, ?, ?, ?)`).run(id, o.trip, o.kind, o.stop ?? null, o.alloc ?? null, `r${id.slice(1)}`,
    nguon === "VAN_PHONG_KHAI" ? "d53b6dd9-60e2-4644-8e63-9ca7dcff35d0" : null, xayRa, Date.parse(xayRa), nguon, ghi, ghi);
  if (o.nhatKy !== null) db.prepare("INSERT INTO audit_log (id, action, target_type, target_id, detail, created_at) VALUES (?, ?, 'trip', ?, 'x', ?)").run(id, o.nhatKy ?? "trip_edited", o.trip, ghi);
  return id;
}
function diemTho(db: DatabaseSync, o: { trip: string; seq?: number; kind?: string; loc?: string | null; status?: string; arrived?: string | null; done?: string | null }): string {
  const id = `st-${++soVc}`;
  const loc = o.loc === undefined ? "loc-1" : o.loc;
  db.prepare(`INSERT INTO vc_trip_stop (id, trip_id, seq, kind, location_id, place_text, place_key, status, arrived_at, done_at, skip_reason_code, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, o.trip, o.seq ?? 1, o.kind ?? "PICKUP", loc, loc ? null : "Nơi tự do", loc ? `L:${loc}` : `T:${"a".repeat(64)}`, o.status ?? "PENDING", o.arrived ?? null, o.done ?? null,
      o.status === "SKIPPED" ? "BO_QUA_KHAC" : null, T1, T1);
  return id;
}
/** Đơn xác nhận + dịch vụ `pax` người lớn + một chặng (đón `ngay gio` tại điểm `loc`) + hành khách `ten` người. */
function donTho(db: DatabaseSync, o: { pax?: number; ngay?: string; gio?: string; loc?: string | null; ten?: number } = {}): { order: string; svc: string; leg: string; khach: string[] } {
  const n = ++soVc;
  const order = `o-${n}`;
  db.prepare("INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at) VALUES (?, ?, 's-an', 'draft', 'K', '0900000009', ?, ?)").run(order, `TD-${n}`, T1, T1);
  db.prepare("INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult, depart_date) VALUES (?, ?, 0, 'ZH1', 'Tour', 'perPax', ?, ?)").run(`sv-${n}`, order, o.pax ?? 2, o.ngay ?? "2026-10-05");
  db.prepare(`INSERT INTO ord_transfer_leg (id, order_id, order_service_id, direction, pickup_date, pickup_time, pickup_location_id, pickup_place, dropoff_location_id, dropoff_place, created_at, updated_at)
      VALUES (?, ?, ?, 'OUT', ?, ?, ?, ?, NULL, 'Bến', ?, ?)`).run(`leg-${n}`, order, `sv-${n}`, o.ngay ?? "2026-10-05", o.gio ?? "09:00", o.loc === undefined ? "loc-1" : o.loc, o.loc === null ? "Khách sạn" : null, T1, T1);
  const khach: string[] = [];
  for (let i = 0; i < (o.ten ?? 0); i++) {
    const k = `pax-${n}-${i}`;
    db.prepare("INSERT INTO ord_passenger (id, order_id, full_name, birth_year, person_key, created_at, updated_at) VALUES (?, ?, 'Khách Thử', 1990, ?, ?, ?)").run(k, order, k, T1, T1);
    khach.push(k);
  }
  db.prepare("UPDATE orders SET status = 'confirmed' WHERE id = ?").run(order);
  return { order, svc: `sv-${n}`, leg: `leg-${n}`, khach };
}

test("R-VC-3 (L-D1): suất khách mở của chặng ≤ số khách hiệu lực → 0; nhiều hơn → 1 (warn); dùng CHUNG đoạn số khách hiệu lực với R-ORD-9", () => {
  const c = one("R-VC-3");
  assert.equal(c.level, "warn");
  assert.ok(c.sql.includes("pax_adult + s.pax_child"), "đoạn số khách hiệu lực chung");
  assert.ok(one("R-ORD-9").sql.includes("pax_adult + s.pax_child"));
  const db = tho();
  const d = donTho(db, { pax: 2 });
  const t = chuyenTho(db);
  suatTho(db, { trip: t, leg: d.leg });
  suatTho(db, { trip: t, leg: d.leg });
  suatTho(db, { trip: t, leg: d.leg, den: T2 }); // đã đóng
  assert.equal(violations(db, c), 0);
  suatTho(db, { trip: t, leg: d.leg });
  assert.equal(violations(db, c), 1);
});

test("R-VC-4 (L-B1): bản chốt đủ dòng cho suất khách CÓ TÊN + người đi kèm mở lúc xuất bến → 0; thiếu một dòng → 1 (fail)", () => {
  const c = one("R-VC-4");
  assert.equal(c.level, "fail");
  const db = tho();
  const t = chuyenTho(db, { status: "RUNNING", departed: NOW_MS - H });
  const a = suatTho(db, { trip: t, key: "pk-1" });
  const b = suatTho(db, { trip: t, kind: "CREW" });
  suatTho(db, { trip: t }); // chưa tên — không có dòng bản chốt (câu hỏi Q-A15-1)
  db.prepare(`INSERT INTO vc_trip_departure_check (id, trip_id, cmd_id, policy_id, ket_qua, vehicle_id, plate_number, passenger_capacity, owner_party_id, driver_party_id, rest_minutes_used,
      checked_at, created_at, updated_at) VALUES ('ck-1', ?, ?, 'pol', 'DAT', 'xe-1', '79B-000.01', 15, 'p-cty', 'p-tx', 30, ?, ?, ?)`).run(t, "c".repeat(36), T2, T2, T2);
  const chot = (al: string, row: string | null, crew: string | null) =>
    db.prepare(`INSERT INTO vc_trip_manifest (id, trip_id, check_id, allocation_id, passenger_row_id, crew_party_id, created_at, updated_at) VALUES (?, ?, 'ck-1', ?, ?, ?, ?, ?)`).run(`mf-${++soVc}`, t, al, row, crew, T2, T2);
  chot(b, null, "pty-xa");
  assert.equal(violations(db, c), 1, "thiếu dòng của suất có tên");
  chot(a, "row-1", null);
  assert.equal(violations(db, c), 0);
});

test("R-VC-5a / 5b (L-B2): tài xế có GPLX còn hạn, hạng đủ chở → 0; GPLX hết hạn trước giờ kết thúc → chuyến ĐANG CHẠY 1 (fail), chuyến chưa chạy trong 48 giờ 1 (warn), ngoài 48 giờ 0", () => {
  const a = one("R-VC-5a");
  const b = one("R-VC-5b");
  assert.deepEqual([a.level, b.level], ["fail", "warn"]);
  const db = tho();
  xe(db, "xe-15", "79B09999");
  const gplx = (party: string, het: string, hang = "D1") =>
    db.prepare(`INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, license_class_code, expiry_date, created_at, updated_at)
        VALUES (?, ?, 'GPLX', ?, ?, ?, ?, ?, ?)`).run(`g-${++soVc}`, party, `79${soVc}`, `79${soVc}`, hang, het, T1, T1);
  gplx("pty-s-an", "2099-12-31");
  gplx("pty-xa", "2000-01-01");
  const t1 = chuyenTho(db, { xe: "xe-15", status: "RUNNING", departed: NOW_MS - H });
  laiTho(db, t1, "pty-s-an");
  const t2 = chuyenTho(db, { xe: "xe-15", tu: NOW_MS + 5 * H });
  laiTho(db, t2, "pty-s-an");
  assert.deepEqual([violations(db, a), violations(db, b)], [0, 0]);
  xe(db, "xe-15b", "79B09998");
  const t3 = chuyenTho(db, { xe: "xe-15b", status: "RUNNING", departed: NOW_MS - H });
  laiTho(db, t3, "pty-xa");
  const t4 = chuyenTho(db, { xe: "xe-15", tu: NOW_MS + 5 * H });
  laiTho(db, t4, "pty-xa");
  const t5 = chuyenTho(db, { xe: "xe-15", tu: NOW_MS + 72 * H });
  laiTho(db, t5, "pty-xa");
  assert.deepEqual([violations(db, a), violations(db, b)], [1, 1]);
  gplx("pty-s-an", "2099-12-31", "B"); // thêm GPLX hạng B (8 chỗ) — vẫn còn D1 đạt
  assert.deepEqual([violations(db, a), violations(db, b)], [1, 1]);
});

test("R-VC-6: sự kiện ↔ nhật ký lệnh chuyến cùng id → 0; sự kiện mồ côi → 1; nhật ký trip_* của lệnh chuyến không sự kiện → 1; trip_appt_* / trip_reason_* không cần sự kiện (fail)", () => {
  const c = one("R-VC-6");
  assert.equal(c.level, "fail");
  const db = tho();
  const t = chuyenTho(db);
  suKienTho(db, { trip: t, kind: "CREATED", nhatKy: "trip_created" });
  db.prepare("INSERT INTO audit_log (id, action, target_type, target_id, detail, created_at) VALUES ('l-goi', 'trip_appt_called', 'trip', ?, 'x', ?)").run(t, T2);
  db.prepare("INSERT INTO audit_log (id, action, target_type, target_id, detail, created_at) VALUES ('l-lydo', 'trip_reason_added', NULL, NULL, 'x', ?)").run(T2);
  assert.equal(violations(db, c), 0);
  suKienTho(db, { trip: t, kind: "UPDATED", nhatKy: null });
  assert.equal(violations(db, c), 1, "sự kiện mồ côi");
  db.prepare("INSERT INTO audit_log (id, action, target_type, target_id, detail, created_at) VALUES ('l-mo-coi', 'trip_departed', 'trip', ?, 'x', ?)").run(t, T2);
  assert.equal(violations(db, c), 2, "nhật ký lệnh chuyến không sự kiện");
});

test("S10 / NT-12 (ADR-0104 Đ2.9): R-VC-6 phủ hành động mới trip_order_synced — khúc máy có sự kiện ALLOCATION_ORDER_SYNCED cùng id → 0; nhật ký không sự kiện → 1", () => {
  const c = one("R-VC-6");
  const db = tho();
  const t = chuyenTho(db);
  suKienTho(db, { trip: t, kind: "ALLOCATION_ORDER_SYNCED", nhatKy: "trip_order_synced" });
  assert.equal(violations(db, c), 0, "khúc máy đúng khuôn");
  db.prepare("INSERT INTO audit_log (id, action, target_type, target_id, detail, created_at) VALUES ('l-may-mo-coi', 'trip_order_synced', 'trip', ?, 'x', ?)").run(t, T2);
  assert.equal(violations(db, c), 1, "nhật ký máy đồng bộ không có sự kiện cùng id");
});

test("R-VC-7: chặng đã vào mốc (6 giờ) mà chưa xếp đủ → 1 (warn); xếp đủ / chưa vào mốc / đã qua giờ đón → 0", () => {
  const c = one("R-VC-7");
  assert.equal(c.level, "warn");
  const db = tho();
  const hen = (phut: number) => {
    const iso = new Date(NOW_MS + 7 * H + phut * 60_000).toISOString();
    return { ngay: iso.slice(0, 10), gio: iso.slice(11, 16) };
  };
  const trong = hen(120);
  const d = donTho(db, { pax: 2, ...trong });
  donTho(db, { pax: 2, ...hen(600) }); // chưa vào mốc
  donTho(db, { pax: 2, ...hen(-120) }); // đã qua giờ đón
  assert.equal(violations(db, c), 1);
  const t = chuyenTho(db);
  suatTho(db, { trip: t, leg: d.leg });
  suatTho(db, { trip: t, leg: d.leg });
  assert.equal(violations(db, c), 0);
});

test("R-VC-8 (B1.5): chuyến của nhà xe đang hợp tác, tài xế của nhà xe đó → 0; nhà xe thôi hợp tác → 1; tài xế không còn là tài xế của nhà xe → 1 (warn)", () => {
  const c = one("R-VC-8");
  assert.equal(c.level, "warn");
  const db = tho();
  db.exec(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('p-nx', 'ORGANIZATION', 'Nhà xe', 1, '${T1}', '${T1}')`);
  db.exec(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-nx', 'p-nx', 'CARRIER', '2026-09-01', '${T1}', '${T1}')`);
  db.exec(`INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES ('q-1', 'pty-xa', 'p-nx', 'DRIVES_FOR', '2026-09-01', '${T1}', '${T1}')`);
  const t = chuyenTho(db, { carrier: "p-nx" });
  laiTho(db, t, "pty-xa");
  assert.equal(violations(db, c), 0);
  db.exec(`UPDATE pty_party_relationship SET valid_to_date = '2026-09-20' WHERE id = 'q-1'`);
  assert.equal(violations(db, c), 1, "tài xế thôi");
  db.exec(`UPDATE pty_party_role SET valid_to_date = '2026-09-20' WHERE id = 'r-nx'`);
  assert.equal(violations(db, c), 2, "nhà xe thôi (+ tài xế không còn của nhà xe)");
  // ADR-0129 Q4: tài xế công ty (đang mở vai DRIVER_INTERNAL) lái xe nhà xe thuê không bị báo là «tài xế đã thôi».
  const db2 = tho();
  db2.exec(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('p-nx', 'ORGANIZATION', 'Nhà xe', 1, '${T1}', '${T1}')`);
  db2.exec(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-nx', 'p-nx', 'CARRIER', '2026-09-01', '${T1}', '${T1}')`);
  const t2 = chuyenTho(db2, { carrier: "p-nx" });
  laiTho(db2, t2, "pty-xa");
  assert.equal(violations(db2, c), 1, "tài xế không thuộc nhà xe, chưa có vai tài xế công ty");
  db2.exec(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-ct', 'pty-xa', 'DRIVER_INTERNAL', '2026-09-01', '${T1}', '${T1}')`);
  assert.equal(violations(db2, c), 0, "tài xế công ty lái xe nhà xe thuê: ca chéo được phép");
});

test("R-VC-9: chuyến chưa kết thúc chở đúng số chỗ, điểm khác thứ tự → 0; vượt chỗ → 1; hai điểm còn dùng trùng thứ tự → 1; điểm đã bỏ trùng thứ tự không tính (fail)", () => {
  const c = one("R-VC-9");
  assert.equal(c.level, "fail");
  const db = tho();
  db.prepare(`INSERT INTO vc_vehicle (id, plate_number, plate_key, name, passenger_capacity, owner_party_id, status, valid_from_date, created_at, updated_at)
      VALUES ('xe-2', '79B00002', '79B00002', 'Xe', 2, ?, 'active', '2026-09-01', ?, ?)`).run(congTyChu(db), T1, T1);
  const t = chuyenTho(db, { xe: "xe-2" });
  suatTho(db, { trip: t });
  suatTho(db, { trip: t, status: "NO_SHOW" });
  suatTho(db, { trip: t });
  diemTho(db, { trip: t, seq: 1 });
  diemTho(db, { trip: t, seq: 2, kind: "DROPOFF" });
  diemTho(db, { trip: t, seq: 2, status: "SKIPPED" });
  assert.equal(violations(db, c), 0);
  suatTho(db, { trip: t });
  assert.equal(violations(db, c), 1, "vượt chỗ");
  diemTho(db, { trip: t, seq: 1, kind: "DROPOFF" });
  assert.equal(violations(db, c), 2, "trùng thứ tự");
});

test("R-VC-10: bản chốt trỏ dòng hành khách đúng người, đúng đơn → 0; dòng của đơn khác / người khác / không có → vi phạm (fail)", () => {
  const c = one("R-VC-10");
  assert.equal(c.level, "fail");
  const db = tho();
  const d = donTho(db, { ten: 2 });
  const k = donTho(db, { ten: 1 });
  const t = chuyenTho(db, { status: "RUNNING", departed: NOW_MS });
  const chot = (al: string, row: string) =>
    db.prepare(`INSERT INTO vc_trip_manifest (id, trip_id, check_id, allocation_id, passenger_row_id, created_at, updated_at) VALUES (?, ?, 'ck', ?, ?, ?, ?)`).run(`mf-${++soVc}`, t, al, row, T2, T2);
  chot(suatTho(db, { trip: t, leg: d.leg, key: d.khach[0] }), d.khach[0]!);
  assert.equal(violations(db, c), 0);
  chot(suatTho(db, { trip: t, leg: d.leg, key: d.khach[1] }), k.khach[0]!);
  assert.equal(violations(db, c), 1, "dòng của đơn khác");
  chot(suatTho(db, { trip: t, leg: d.leg, key: "pk-khac" }), "khong-co");
  assert.equal(violations(db, c), 2);
  // Cùng khoá người nhưng dòng thuộc ĐƠN KHÁC (SQL gõ tay — gỡ trigger hành khách): vẫn bắt nhờ vế "cùng đơn của chặng".
  for (const tg of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'ord_passenger'").all() as { name: string }[]) db.exec(`DROP TRIGGER ${tg.name}`);
  db.prepare("INSERT INTO ord_passenger (id, order_id, full_name, birth_year, person_key, created_at, updated_at) VALUES ('row-la', ?, 'Khách Thử', 1990, ?, ?, ?)").run(k.order, d.khach[0]!, T1, T1);
  chot(suatTho(db, { trip: t, leg: d.leg, key: d.khach[0], den: T3 }), "row-la");
  assert.equal(violations(db, c), 3, "dòng của đơn khác dù cùng khoá người");
});

// N-19 (R-P19, chủ "Trả lời lần 13": "danh sách khách của xe trỏ tới người không còn" do máy chủ VÀ kiểm định kỳ bắt) — R-VC-19 phủ hai tham chiếu logic còn lại của
// suất (R-VC-10 đã phủ bản chốt): `leg_id` → `ord_transfer_leg`, `passenger_key` → `ord_passenger` cùng đơn của chặng. GA-58: tính MỌI suất (mở lẫn đã đóng — tham
// chiếu treo làm hỏng cả lịch sử); dòng hành khách đã huỷ (`voided_at`) hay đã thay (dòng mới trỏ `previous_id`) VẪN là "người còn" (khách huỷ sau khi xếp là
// tình trạng nghiệp vụ — lý do giữ / R-VC-3 lo); chỉ đếm, không trả tên. Ca đỏ phải gỡ khoá ngoại + trigger chỉ-thêm của `ord_*` (xoá dòng đơn đã xác nhận bị
// `leg_frozen` / `passenger_frozen` chặn — nhật ký thi công §10.26).
test("R-VC-19 (N-19, R-P19): tham chiếu logic từ vận chuyển sang chặng / khách bị treo — đủ (kể cả suất đã đóng, người đã huỷ dòng, dòng thay thế, mốc giờ hẹn của chặng còn) → 0; chặng bị xoá / người bị xoá / người thuộc đơn khác / mốc giờ hẹn trỏ chặng không còn → vi phạm (fail)", () => {
  const c = one("R-VC-19");
  assert.equal(c.level, "fail");
  const db = tho();
  const d = donTho(db, { ten: 3 });
  const k = donTho(db, { ten: 1 });
  const t = chuyenTho(db);
  suatTho(db, { trip: t, leg: d.leg, key: d.khach[0] });
  suatTho(db, { trip: t, leg: d.leg, key: null }); // suất xếp theo số, chưa gắn tên
  suatTho(db, { trip: t, leg: d.leg, key: d.khach[1], den: T3 }); // suất đã đóng
  suatTho(db, { trip: t, kind: "CREW" }); // người đi kèm — không chặng, không khoá người
  gieoMocXep(db, d.leg); // mốc giờ hẹn (ADR-0051) của chặng còn — tham chiếu logic thứ tư, không treo
  db.prepare("UPDATE ord_passenger SET voided_at = ? WHERE id = ?").run(T2, d.khach[1]); // khách huỷ sau khi xếp — tình trạng nghiệp vụ, không phải tham chiếu treo
  db.prepare("INSERT INTO ord_passenger (id, order_id, full_name, birth_year, previous_id, person_key, created_at, updated_at) VALUES ('thay-0', ?, 'Khách Sửa', 1990, ?, ?, ?, ?)")
    .run(d.order, d.khach[0], d.khach[0], T2, T2); // sửa tên = dòng mới cùng person_key
  assert.equal(violations(db, c), 0, "dữ liệu khoẻ");
  // Người thuộc đơn KHÁC (cùng person_key không thuộc đơn của chặng).
  suatTho(db, { trip: t, leg: d.leg, key: k.khach[0] });
  assert.equal(violations(db, c), 1, "người thuộc đơn khác");
  // Xoá dòng của đơn đã xác nhận — chỉ làm được khi GỠ khoá ngoại + trigger chỉ-thêm (SQL gõ tay).
  for (const tg of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name IN ('ord_passenger', 'ord_transfer_leg')").all() as { name: string }[]) db.exec(`DROP TRIGGER ${tg.name}`);
  db.prepare("DELETE FROM ord_passenger WHERE person_key = ?").run(d.khach[2]!);
  suatTho(db, { trip: t, leg: d.leg, key: d.khach[2], den: T3 }); // suất ĐÃ ĐÓNG trỏ người không còn — vẫn đếm (GA-58)
  assert.equal(violations(db, c), 2, "người không còn dòng nào");
  const e = donTho(db, { ten: 1 });
  suatTho(db, { trip: t, leg: e.leg, key: null });
  suatTho(db, { trip: t, leg: e.leg, key: e.khach[0] });
  db.prepare("DELETE FROM ord_transfer_leg WHERE id = ?").run(e.leg);
  assert.equal(violations(db, c), 4, "chặng không còn — cả suất chưa tên lẫn suất có tên (mỗi suất đếm MỘT lần)");
  // Vế thứ ba (vc_leg_appt_ack.leg_id — ADR-0051): mốc giờ hẹn của một chặng bị xoá (chặng không còn suất nào) — mỗi DÒNG mốc đếm một lần.
  gieoMocXep(db, k.leg);
  db.prepare("DELETE FROM ord_transfer_leg WHERE id = ?").run(k.leg);
  assert.equal(violations(db, c), 5, "mốc giờ hẹn trỏ chặng không còn");
});

test("R-VC-12: giờ trên chuyến / điểm = giờ xảy ra của sự kiện → 0; xuất bến lệch / đã tới lệch / xong điểm không khớp sự kiện nào → vi phạm (warn)", () => {
  const c = one("R-VC-12");
  assert.equal(c.level, "warn");
  const db = tho();
  const xb = NOW_MS - 2 * H;
  const t = chuyenTho(db, { status: "RUNNING", departed: xb });
  suKienTho(db, { trip: t, kind: "DEPARTED", xayRa: isoMs(xb), ghi: isoMs(xb + 60_000) });
  const s = diemTho(db, { trip: t, status: "DONE", arrived: isoMs(xb + H), done: isoMs(xb + H + 60_000) });
  suKienTho(db, { trip: t, kind: "STOP_ARRIVED", stop: s, xayRa: isoMs(xb + H), ghi: isoMs(xb + H) });
  suKienTho(db, { trip: t, kind: "PASSENGER_BOARDED", xayRa: isoMs(xb + H + 60_000), ghi: isoMs(xb + H + 60_000) });
  assert.equal(violations(db, c), 0);
  db.prepare("UPDATE vc_trip SET departed_at = ?, departed_ms = ? WHERE id = ?").run(isoMs(xb + 1000), xb + 1000, t);
  db.prepare("UPDATE vc_trip_stop SET done_at = ? WHERE id = ?").run(isoMs(xb + 3 * H), s);
  assert.equal(violations(db, c), 2);
});

test("R-VC-13: kết thúc khai lùi > 15 phút mà chuyến kế cùng xe xuất bến trong khoảng nghỉ theo GIỜ GHI NHẬN → 1 (warn); khai lùi ít / xuất bến sau khoảng nghỉ → 0", () => {
  const c = one("R-VC-13");
  assert.equal(c.level, "warn");
  const db = tho();
  const kt = NOW_MS - 3 * H;
  const a = chuyenTho(db, { xe: "xe-1", status: "ENDED", departed: kt - H, ended: kt });
  suKienTho(db, { trip: a, kind: "ENDED", xayRa: isoMs(kt), ghi: isoMs(kt + 40 * 60_000) }); // khai lùi 40 phút
  const b = chuyenTho(db, { xe: "xe-1", status: "RUNNING", departed: kt + 35 * 60_000, nghi: 30 });
  suKienTho(db, { trip: b, kind: "DEPARTED", xayRa: isoMs(kt + 35 * 60_000), ghi: isoMs(kt + 50 * 60_000) }); // ghi 10 phút sau khi ghi kết thúc < 30
  assert.equal(violations(db, c), 1);
  const db2 = tho();
  const a2 = chuyenTho(db2, { xe: "xe-1", status: "ENDED", departed: kt - H, ended: kt });
  suKienTho(db2, { trip: a2, kind: "ENDED", xayRa: isoMs(kt), ghi: isoMs(kt + 10 * 60_000) }); // lùi 10 phút — không tính
  const b2 = chuyenTho(db2, { xe: "xe-1", status: "RUNNING", departed: kt + 35 * 60_000, nghi: 30 });
  suKienTho(db2, { trip: b2, kind: "DEPARTED", xayRa: isoMs(kt + 35 * 60_000), ghi: isoMs(kt + 36 * 60_000) });
  assert.equal(violations(db2, c), 0);
});

test("R-VC-14: xe chưa ngừng có đủ Kiểm định + Bảo hiểm hiện hành (hai điều kiện gieo) → 0; thiếu Bảo hiểm → 1; xe đã ngừng không tính (warn); dùng CHUNG HIEN_HANH_GIAY_TO_XE với R-VC-11", () => {
  const c = one("R-VC-14");
  assert.equal(c.level, "warn");
  assert.ok(c.sql.includes("n.previous_id = d.id AND n.voided_at IS NULL"), "đoạn hiện hành chung với R-VC-11");
  const db = build();
  xe(db, "xe-a", "79B10001");
  giayToXe(db, { id: "gx-1", xe: "xe-a", type: "INSPECTION" });
  giayToXe(db, { id: "gx-2", xe: "xe-a", type: "TPL_INSURANCE" });
  xe(db, "xe-cu", "79B10002", "retired");
  assert.equal(violations(db, c), 0);
  xe(db, "xe-b", "79B10003");
  giayToXe(db, { id: "gx-3", xe: "xe-b", type: "INSPECTION" });
  assert.equal(violations(db, c), 1);
});

test("R-VC-15: sự kiện suất sau lúc mở suất, 'đã tới' sau lần đổi thứ tự → 0; khai sớm hơn lúc mở suất / sớm hơn lần đổi thứ tự ghi trước → vi phạm (warn)", () => {
  const c = one("R-VC-15");
  assert.equal(c.level, "warn");
  const db = tho();
  const t = chuyenTho(db, { status: "RUNNING", departed: Date.parse(T1) });
  const a = suatTho(db, { trip: t, tu: T2 });
  suKienTho(db, { trip: t, kind: "PASSENGER_BOARDED", alloc: a, xayRa: T3, ghi: T4 });
  suKienTho(db, { trip: t, kind: "STOPS_REORDERED", ghi: T3 });
  suKienTho(db, { trip: t, kind: "STOP_ARRIVED", xayRa: T3, ghi: T4 });
  assert.equal(violations(db, c), 0);
  suKienTho(db, { trip: t, kind: "PASSENGER_NO_SHOW", alloc: a, xayRa: T1, ghi: T4 });
  suKienTho(db, { trip: t, kind: "STOP_ARRIVED", xayRa: T2, ghi: T5 });
  assert.equal(violations(db, c), 2);
});

test("R-VC-16 (K-02): điểm DANH MỤC của suất khớp nơi hiện hành của chặng → 0; chặng đổi nơi đón sang điểm khác / sang chữ tự do → 1; điểm chữ tự do không phủ (warn)", () => {
  const c = one("R-VC-16");
  assert.equal(c.level, "warn");
  const db = tho();
  const d = donTho(db, { loc: "loc-1" });
  const t = chuyenTho(db);
  const s = diemTho(db, { trip: t, loc: "loc-1" });
  suatTho(db, { trip: t, leg: d.leg, board: s });
  const d2 = donTho(db, { loc: null });
  const s2 = diemTho(db, { trip: t, loc: null });
  suatTho(db, { trip: t, leg: d2.leg, board: s2 });
  assert.equal(violations(db, c), 0);
  db.prepare("UPDATE ord_transfer_leg SET pickup_location_id = 'loc-2' WHERE id = ?").run(d.leg);
  assert.equal(violations(db, c), 1);
  db.prepare("UPDATE ord_transfer_leg SET pickup_location_id = NULL, pickup_place = 'Khách sạn mới' WHERE id = ?").run(d.leg);
  assert.equal(violations(db, c), 1, "đổi sang chữ tự do vẫn bắt");
  db.prepare("UPDATE ord_transfer_leg SET pickup_place = 'Khách sạn khác' WHERE id = ?").run(d2.leg);
  assert.equal(violations(db, c), 1, "điểm chữ tự do: KHÔNG phủ (giới hạn đã ghi)");
});

// ---------------------------------------------------------------------------------------------------------------------
// Sổ tiền lượt 1 (ADR-0026 đ7 — R-BIL-*; ADR-0025 NT 8 — hai bất biến mốc; NT-S9; kế hoạch Task 9, NT-A1). Mỗi kiểm có ca xanh (dữ liệu do đúng luồng
// sinh ra) và ca đỏ; ca đỏ phải GỠ trigger tương ứng trong DB tạm (trigger là đường chặn thứ nhất — kiểm này là lưới thứ hai cho SQL chạy tay).
const BIL_AT = "2026-09-30T03:00:00.000Z";
const BIL_SAU = "2026-09-30T04:00:00.000Z";
const chuCongTy = (db: DatabaseSync): string => String((db.prepare("SELECT party_id FROM v_pty_owner_company LIMIT 1").get() as { party_id: string }).party_id);
function donBil(db: DatabaseSync, id: string): void {
  addOrder(db, id);
  db.prepare("INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult, depart_date) VALUES (?, ?, 0, 'ZH1', 'Tour', 'perPax', 1, '2026-09-30')").run(`sv-${id}`, id);
  db.prepare("UPDATE orders SET total = 300000, subtotal = 300000, remaining_amount = 300000 WHERE id = ?").run(id);
  gieoDongTienKhop(db, id); // 0081 (F-03): xác nhận cần tạm tính = Σ dòng tiền
  db.prepare("UPDATE orders SET status = 'confirmed', confirmed_at = ? WHERE id = ?").run(T1, id);
  gieoBanChup(db, id); // 0112 (sổ đại lý đợt 2): máy chủ chụp lúc xác nhận — thiếu bản chụp thì trigger bil_posting_delivered_terms chặn phiếu Đã giao
}
function lanThuBil(db: DatabaseSync, o: { id: string; order: string; amount: number; at?: string; role?: string; party?: string | null; kind?: string; reverses?: string | null; forParty?: string }): void {
  const role = o.role ?? "STAFF";
  db.prepare(
    `INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code, occurred_date,
       reverses_id, note, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, 'CASH', ?, 'PREPAID', '2026-09-30', ?, NULL, ?, 's-an', ?, 's-an')`,
  ).run(o.id, o.order, o.kind ?? "CUSTOMER_PAYMENT", o.amount, role === "UNKNOWN" ? null : (o.party ?? "pty-s-an"), role, o.forParty ?? chuCongTy(db), o.reverses ?? null, o.at ?? BIL_AT, o.at ?? BIL_AT);
}
function phieuBil(db: DatabaseSync, o: { id: string; order: string; kind: string; due?: number | null; at?: string }): void {
  db.prepare(
    `INSERT INTO bil_posting (id, kind_code, order_id, reason, reverses_posting_id, occurred_date, due_snapshot, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, ?, NULL, NULL, '2026-09-30', ?, ?, 's-an', ?, 's-an')`,
  ).run(o.id, o.kind, o.order, o.due ?? null, o.at ?? BIL_AT, o.at ?? BIL_AT);
}
function dongNoBil(db: DatabaseSync, o: { id: string; posting: string; order: string; debtor: string; creditor: string; amount: number; reverses?: string | null; receipt?: string | null }): void {
  db.prepare(
    `INSERT INTO bil_debt_line (id, posting_id, debtor_party_id, creditor_party_id, amount, kind_code, order_id, trip_id, order_service_id, receipt_id, reverses_line_id,
       created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, 'HELD', ?, NULL, NULL, ?, ?, ?, 's-an', ?, 's-an')`,
  ).run(o.id, o.posting, o.debtor, o.creditor, o.amount, o.order, o.receipt ?? null, o.reverses ?? null, BIL_AT, BIL_AT);
}
/** Đơn `o-bil` đi ĐÚNG luồng: lần thu 300.000 (An giữ) + một lần thu 50.000 đã đảo → Đã giao (phiếu chụp 300.000). Trả id công ty chủ. */
function donDaGiao(db: DatabaseSync, id = "o-bil"): string {
  const ct = chuCongTy(db);
  donBil(db, id);
  lanThuBil(db, { id: `r1-${id}`, order: id, amount: 300000 });
  phieuBil(db, { id: `pr1-${id}`, order: id, kind: "RECEIPT" });
  dongNoBil(db, { id: `l1-${id}`, posting: `pr1-${id}`, order: id, debtor: "pty-s-an", creditor: ct, amount: 300000, receipt: `r1-${id}` });
  lanThuBil(db, { id: `r2-${id}`, order: id, amount: 50000 });
  lanThuBil(db, { id: `r2d-${id}`, order: id, amount: 50000, reverses: `r2-${id}` });
  db.prepare("UPDATE orders SET delivered_at = ?, delivered_by = 's-an' WHERE id = ?").run(BIL_AT, id);
  phieuBil(db, { id: `pd-${id}`, order: id, kind: "DELIVERED", due: 300000 });
  return ct;
}
const bil = (code: string) => one(code);

// ĐẢO BÀI CÓ CHỦ ĐÍCH (sổ đại lý đợt 2, Task 10; ADR-0079 «Bất biến», đặc tả P9): R-BIL-2, R-BIL-5 nay là câu kiểm thật (bài riêng ở src/kiem-dinh-ky-so-dai-ly.test.ts),
// không còn ở danh sách «chưa áp dụng»; chỉ R-BIL-7 (= R-PTY-1) còn là ghi chú.
test("R-BIL-*: đủ kiểm lượt 1, mức fail; R-BIL-2/5 là câu kiểm thật (đợt 2); chỉ R-BIL-7 = R-PTY-1 ở danh sách ghi chú (không kiểm trùng, không in 'đạt')", async () => {
  for (const c of ["R-BIL-1", "R-BIL-3a", "R-BIL-3b", "R-BIL-4a", "R-BIL-4b", "R-BIL-6", "R-BIL-S9", "R-BIL-M1", "R-BIL-M2", "R-BIL-2", "R-BIL-5"]) assert.equal(bil(c).level, "fail", c);
  assert.equal(CHECKS.filter((c) => /^R-BIL-7\b/.test(c.code)).length, 0, "R-BIL-7 không phải câu kiểm");
  const { GHI_CHU } = (await import(new URL("../scripts/audit-checks.mjs", import.meta.url).href)) as { GHI_CHU: { code: string; text: string }[] };
  assert.deepEqual(GHI_CHU.map((g) => g.code), ["R-BIL-7"]);
  assert.doesNotMatch(GHI_CHU.map((g) => g.text).join(" "), /chưa áp dụng/);
  assert.match(GHI_CHU[0]!.text, /R-PTY-1/);
  const script = readFileSync(new URL("../scripts/audit-invariants.mjs", import.meta.url), "utf8");
  assert.match(script, /GHI_CHU/, "script in danh sách ghi chú");
});

test("R-BIL-*: đơn đi đúng luồng (lần thu, đảo, Đã giao, hoàn khách SAU Đã giao, Hoàn thành sau khi nộp) → mọi kiểm 0 vi phạm", () => {
  const db = build();
  const ct = donDaGiao(db);
  // ADR-0088 đ3, đ4 (iv) (0083): sau Đã giao không còn lần hoàn / đảo đơn lẻ (hoàn qua phân định ADR-0116; sửa sai bằng "Thay lần thu") — luồng đúng chỉ còn nộp
  // rồi Hoàn thành.
  phieuBil(db, { id: "pnop", order: "o-bil", kind: "SETTLEMENT", at: BIL_SAU });
  dongNoBil(db, { id: "l-nop", posting: "pnop", order: "o-bil", debtor: ct, creditor: "pty-s-an", amount: 300000 });
  db.prepare("UPDATE orders SET completed_at = ?, completed_by = 's-an' WHERE id = 'o-bil'").run(BIL_SAU);
  phieuBil(db, { id: "pc", order: "o-bil", kind: "COMPLETED", at: BIL_SAU });
  donBil(db, "o-chua"); // đơn chưa giao, có lần thu chưa rõ (cọc cũ) — hợp lệ
  lanThuBil(db, { id: "r-cu", order: "o-chua", amount: 100000, role: "UNKNOWN" });
  assert.deepEqual(CHECKS.filter((c) => c.code.startsWith("R-BIL")).map((c) => [c.code, violations(db, c)]).filter((r) => r[1] !== 0), []);
});

test("R-BIL-1: phiếu Đã giao chụp số KHÁC tổng lần thu còn hiệu lực tạo trước nó → vi phạm (gỡ trigger bil_posting_delivered_paid)", () => {
  const db = build();
  donDaGiao(db);
  assert.equal(violations(db, bil("R-BIL-1")), 0);
  db.exec("DROP TRIGGER bil_posting_delivered_paid");
  donBil(db, "o-sai");
  lanThuBil(db, { id: "rs", order: "o-sai", amount: 100000 });
  db.prepare("UPDATE orders SET delivered_at = ?, delivered_by = 's-an' WHERE id = 'o-sai'").run(BIL_AT);
  phieuBil(db, { id: "pds", order: "o-sai", kind: "DELIVERED", due: 300000, at: "2999-01-01T00:00:00.000Z" }); // ghi TỪ mốc 0083 ⇒ lỗi (trước mốc chỉ cảnh báo)
  assert.equal(violations(db, bil("R-BIL-1")), 1);
});

test("R-BIL-1 MỌI LÚC (ADR-0088 đ1, đ7 — bỏ 'tại mốc'): thiếu lúc Đã giao rồi bù đủ về sau → hết lệch; còn thiếu → vi phạm (từ mốc)", () => {
  const db = build();
  db.exec("DROP TRIGGER bil_posting_delivered_paid");
  db.exec("DROP TRIGGER bil_receipt_after_delivered"); // dữ liệu SQL tay: lần thu sau Đã giao ngoài lô Thay
  donBil(db, "o-x");
  lanThuBil(db, { id: "rx1", order: "o-x", amount: 200000 });
  db.prepare("UPDATE orders SET delivered_at = ?, delivered_by = 's-an' WHERE id = 'o-x'").run(BIL_AT);
  phieuBil(db, { id: "pdx", order: "o-x", kind: "DELIVERED", due: 300000, at: "2999-01-01T00:00:00.000Z" });
  assert.equal(violations(db, bil("R-BIL-1")), 1, "thiếu 100.000");
  lanThuBil(db, { id: "rx2", order: "o-x", amount: 100000, at: "2999-01-01T00:00:01.000Z" });
  assert.equal(violations(db, bil("R-BIL-1")), 0, "xét mọi lúc: đã thu nay bằng phải thu");
});

test("R-BIL-3a/3b: dòng đảo LỆCH gốc (khác số / không đổi chỗ hai bên) → vi phạm (gỡ trigger đảo)", () => {
  const db = build();
  const ct = donDaGiao(db);
  assert.equal(violations(db, bil("R-BIL-3a")), 0);
  assert.equal(violations(db, bil("R-BIL-3b")), 0);
  db.exec("DROP TRIGGER bil_payment_receipt_reversal_match");
  db.exec("DROP TRIGGER bil_debt_line_reversal_match");
  donBil(db, "o-d");
  lanThuBil(db, { id: "rg", order: "o-d", amount: 100000 });
  lanThuBil(db, { id: "rgd", order: "o-d", amount: 90000, reverses: "rg" });
  assert.equal(violations(db, bil("R-BIL-3a")), 1);
  phieuBil(db, { id: "pg", order: "o-d", kind: "RECEIPT" });
  dongNoBil(db, { id: "lg", posting: "pg", order: "o-d", debtor: "pty-s-an", creditor: ct, amount: 100000 });
  dongNoBil(db, { id: "lgd", posting: "pg", order: "o-d", debtor: "pty-s-an", creditor: ct, amount: 100000, reverses: "lg" });
  assert.equal(violations(db, bil("R-BIL-3b")), 1, "đảo không đổi chỗ hai bên");
});

test("R-BIL-4a/4b: đơn Đã giao thiếu phiếu Đã giao; phiếu Đã giao trên đơn chưa giao; Hoàn thành thiếu phiếu → vi phạm", () => {
  const db = build();
  donBil(db, "o-a");
  db.prepare("UPDATE orders SET delivered_at = ?, delivered_by = 's-an' WHERE id = 'o-a'").run(BIL_AT);
  assert.equal(violations(db, bil("R-BIL-4a")), 1, "Đã giao không phiếu");
  donBil(db, "o-b");
  phieuBil(db, { id: "pdb", order: "o-b", kind: "DELIVERED", due: 0 });
  assert.equal(violations(db, bil("R-BIL-4a")), 2, "phiếu Đã giao trên đơn chưa giao");
  db.prepare("UPDATE orders SET completed_at = ?, completed_by = 's-an' WHERE id = 'o-a'").run(BIL_SAU);
  assert.equal(violations(db, bil("R-BIL-4b")), 1, "Hoàn thành không phiếu");
  donBil(db, "o-c");
  phieuBil(db, { id: "pcc", order: "o-c", kind: "COMPLETED" });
  assert.equal(violations(db, bil("R-BIL-4b")), 2, "phiếu Hoàn thành trên đơn chưa Hoàn thành");
});

test("R-BIL-6: đơn Đã giao còn lần thu người thu chưa rõ → vi phạm; đơn chưa giao thì không", () => {
  const db = build();
  db.exec("DROP TRIGGER bil_posting_delivered_paid");
  donBil(db, "o-u");
  lanThuBil(db, { id: "ru", order: "o-u", amount: 300000, role: "UNKNOWN" });
  assert.equal(violations(db, bil("R-BIL-6")), 0, "chưa giao: hợp lệ (việc của Kế toán)");
  db.prepare("UPDATE orders SET delivered_at = ?, delivered_by = 's-an' WHERE id = 'o-u'").run(BIL_AT);
  phieuBil(db, { id: "pdu", order: "o-u", kind: "DELIVERED", due: 300000 });
  assert.equal(violations(db, bil("R-BIL-6")), 1);
});

test("R-BIL-S9 (NT-S9): lần thu ghi TRƯỚC mốc 0112 'thu cho' KHÔNG phải công ty chủ → vi phạm; lần thu ghi TỪ mốc không thuộc R-BIL-S9 nữa (đảo có chủ đích — R-BIL-12)", () => {
  const db = build();
  donBil(db, "o-s");
  lanThuBil(db, { id: "rs9", order: "o-s", amount: 1000 });
  assert.equal(violations(db, bil("R-BIL-S9")), 0);
  lanThuBil(db, { id: "rs9b", order: "o-s", amount: 1000, forParty: "pty-s-an" });
  assert.equal(violations(db, bil("R-BIL-S9")), 1);
  // Sổ đại lý đợt 2 (ADR-0078 điều 9): từ 0112 "thu cho" được là người bán của phần tiền — cùng lần thu ghi SAU mốc không còn là vi phạm R-BIL-S9; nó là vi phạm
  // R-BIL-12 vì hồ sơ này không bán dòng nào của đơn (không đếm hai mã).
  lanThuBil(db, { id: "rs9c", order: "o-s", amount: 1000, forParty: "pty-s-an", at: new Date().toISOString() });
  assert.deepEqual([violations(db, bil("R-BIL-S9")), violations(db, bil("R-BIL-12"))], [1, 1]);
});

test("R-BIL-M1/M2 (ADR-0025 NT 8): Hoàn thành mà chưa Đã giao; Đã giao mà trạng thái không phải 'confirmed' → vi phạm (gỡ trigger 0044)", () => {
  const db = build();
  donDaGiao(db);
  assert.equal(violations(db, bil("R-BIL-M1")), 0);
  assert.equal(violations(db, bil("R-BIL-M2")), 0);
  db.exec("DROP TRIGGER orders_completed_after_delivered");
  donBil(db, "o-m1");
  db.prepare("UPDATE orders SET completed_at = ?, completed_by = 's-an' WHERE id = 'o-m1'").run(BIL_SAU);
  assert.equal(violations(db, bil("R-BIL-M1")), 1);
  db.exec("DROP TRIGGER orders_delivered_lock");
  gieoLyDoHuy(db, "o-bil");
  db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = 'o-bil'").run();
  assert.equal(violations(db, bil("R-BIL-M2")), 1);
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0058 (NT-A11, Task A4): R-CTL-1 — dịch vụ ĐANG HIỆN mà chưa phân loại nhóm. Mức warn: in số, không chặn.
test("R-CTL-1 (ADR-0058 NT-A11): dịch vụ đang hiện chưa có nhóm hiện hành → 1; có nhóm → 0; dòng hiện hành group_code NULL / nhóm đã tắt → vẫn 1; ngừng bán / ở Thùng rác → không đếm; in_sheet không còn nghĩa (ADR-0242)", () => {
  const c = one("R-CTL-1");
  assert.equal(c.level, "warn");
  assert.ok(c.note, "mức warn có ghi chú");
  const db = build();
  const dv = (code: string, inSheet = 1) =>
    db.prepare(`INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES (?, 'Dịch vụ thử', 'perPax', 100000, ?, ?, ?)`).run(code, inSheet, T1, T1);
  const gan = (code: string, seq: number, nhom: string | null) =>
    db.prepare(`INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)`).run(`g-${code}-${seq}`, code, nhom, seq, T1, T1, T1);
  assert.equal(violations(db, c), 0, "danh mục trống → 0");
  dv("X1"); // đang hiện, không dòng gán
  assert.equal(violations(db, c), 1, "không dòng gán → 1");
  gan("X1", 1, "TDA");
  assert.equal(violations(db, c), 0, "có nhóm hiện hành → 0");
  gan("X1", 2, null); // đưa về "Chưa phân loại": dòng hiện hành group_code NULL
  assert.equal(violations(db, c), 1, "dòng hiện hành group_code NULL → vẫn đếm 1 (dòng cũ seq 1 không tính)");
  gan("X1", 3, "TDA");
  assert.equal(violations(db, c), 0, "gán lại → 0");
  // nhóm bị tắt SAU khi đã gán (trigger chỉ chặn GÁN vào nhóm tắt) → form đơn hiện "Chưa phân loại" → đếm
  db.prepare("UPDATE ctl_group SET active = 0 WHERE code = 'TDA'").run();
  assert.equal(violations(db, c), 1, "dòng hiện hành trỏ nhóm đang tắt → đếm 1");
  db.prepare("UPDATE ctl_group SET active = 1 WHERE code = 'TDA'").run();
  assert.equal(violations(db, c), 0);
  // ẩn / rời Sheet: không đếm
  dv("X2");
  assert.equal(violations(db, c), 1);
  db.prepare("INSERT INTO catalog_override (code, hidden, updated_at) VALUES ('X2', 1, ?)").run(T1);
  assert.equal(violations(db, c), 0, "dịch vụ bị ẩn → không đếm");
  db.prepare("UPDATE catalog_override SET hidden = 0 WHERE code = 'X2'").run();
  assert.equal(violations(db, c), 1, "override không ẩn → vẫn đếm");
  // ADR-0242 Đ1.3: «đang bán» chỉ do công tắc Ngừng bán — in_sheet không còn nghĩa; dịch vụ ở Thùng rác không đếm.
  dv("X3", 0);
  assert.equal(violations(db, c), 2, "in_sheet = 0 không còn làm dịch vụ «ngừng bán» — vẫn đếm");
  db.prepare("INSERT INTO catalog_override (code, hidden, updated_at) VALUES ('X3', 1, ?)").run(T1);
  db.prepare("INSERT INTO ctl_service_trash (id, catalog_code, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES ('tr-x3', 'X3', ?, 'he-thong', ?, 'he-thong', ?, 'he-thong')").run(T1, T1, T1);
  db.prepare("UPDATE catalog_override SET hidden = 1 WHERE code = 'X2'").run();
  dv("X4");
  db.prepare("INSERT INTO catalog_override (code, hidden, updated_at) VALUES ('X4', 1, ?)").run(T1);
  db.prepare("INSERT INTO ctl_service_trash (id, catalog_code, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES ('tr-x4', 'X4', ?, 'he-thong', ?, 'he-thong', ?, 'he-thong')").run(T1, T1, T1);
  assert.equal(violations(db, c), 0, "ngừng bán / ở Thùng rác → không đếm");
});

// ADR-0152 Đ1 + kế hoạch R-8 (T1): R-CTL-2 — dòng gắn đặc điểm ĐANG MỞ trỏ đặc điểm / giá trị đang tắt, hoặc giá trị không thuộc đặc điểm ghi trên dòng. Lưới thứ hai sau
// trigger chèn (`ctl_attribute_assignment_*`) và trigger tắt (`*_off_in_use`): ca đỏ gỡ ĐÚNG trigger đang chặn — như SQL gõ tay trên D1. Nhánh «nhóm đang tắt» KHÔNG có:
// tắt nhóm rỗng còn dòng gắn theo nhóm là đường hợp lệ của route nhóm hôm nay (view bỏ qua nhóm tắt) — ghi ở sổ thi công, chờ điều phối.
test("R-CTL-2 (ADR-0152 Đ1, R-8): dữ liệu khoẻ → 0; dòng mở trỏ giá trị tắt / đặc điểm tắt / giá trị lệch đặc điểm → đếm; dòng đã đóng không đếm", () => {
  const c = one("R-CTL-2");
  assert.equal(c.level, "fail");
  const db = build();
  db.prepare(`INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('Q1', 'Dịch vụ thử', 'perPax', 100000, 1, ?, ?)`).run(T1, T1);
  for (const a of ["aX", "aY"]) db.prepare(`INSERT INTO ctl_attribute (code, name, sort_order, active, created_at, updated_at) VALUES (?, ?, 1, 1, ?, ?)`).run(a, `Đặc điểm ${a}`, T1, T1);
  for (const [v, a] of [["x1", "aX"], ["x2", "aX"], ["y1", "aY"]]) db.prepare(`INSERT INTO ctl_attribute_value (code, attribute_code, name, sort_order, active, created_at, updated_at) VALUES (?, ?, ?, 1, 1, ?, ?)`).run(v, a, `Giá trị ${v}`, T1, T1);
  const gan = (id: string, o: { service?: string; group?: string; attr: string; value: string }) =>
    db.prepare(`INSERT INTO ctl_attribute_assignment (id, service_code, group_code, attribute_code, value_code, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, o.service ?? null, o.group ?? null, o.attr, o.value, T1, T1, T1);
  gan("k1", { service: "Q1", attr: "aX", value: "x1" });
  gan("k2", { group: "HTA", attr: "aY", value: "y1" });
  assert.equal(violations(db, c), 0, "dữ liệu khoẻ");
  db.exec("DROP TRIGGER ctl_attribute_value_off_in_use");
  db.prepare("UPDATE ctl_attribute_value SET active = 0 WHERE code = 'x1'").run();
  assert.equal(violations(db, c), 1, "dòng mở trỏ giá trị đang tắt");
  db.exec("DROP TRIGGER ctl_attribute_off_in_use");
  db.prepare("UPDATE ctl_attribute SET active = 0 WHERE code = 'aY'").run();
  assert.equal(violations(db, c), 2, "dòng mở (theo nhóm) trỏ đặc điểm đang tắt");
  db.prepare("UPDATE ctl_attribute SET active = 1 WHERE code = 'aY'").run();
  db.prepare("UPDATE ctl_attribute_value SET active = 1 WHERE code = 'x1'").run();
  assert.equal(violations(db, c), 0, "bật lại → 0");
  db.exec("DROP TRIGGER ctl_attribute_assignment_value_of_attribute");
  gan("k3", { service: "Q1", attr: "aY", value: "x2" }); // x2 thuộc aX
  assert.equal(violations(db, c), 1, "dòng mở có giá trị không thuộc đặc điểm ghi trên dòng");
  db.prepare("UPDATE ctl_attribute_assignment SET valid_to_at = ?, updated_at = ? WHERE id = 'k3'").run(T2, T2);
  db.prepare("UPDATE ctl_attribute_assignment SET valid_to_at = ?, updated_at = ? WHERE id = 'k1'").run(T2, T2);
  db.prepare("UPDATE ctl_attribute_value SET active = 0 WHERE code = 'x1'").run();
  assert.equal(violations(db, c), 0, "dòng đã đóng không đếm");
});

// ADR-0152 Đ1; chủ chọn 30/10 (câu chờ gom 2 ⇒ (b)): R-CTL-3 — dòng gắn đặc điểm THEO NHÓM đang mở mà nhóm đang TẮT. Đường hợp lệ (tắt nhóm rỗng còn dòng gắn theo
// nhóm — route nhóm chỉ chặn nhóm còn dịch vụ; view bỏ qua nhóm tắt) ⇒ mức `warn`: in số cho người rà soát, không bao giờ đỏ. Tách mã riêng để R-CTL-2 (`fail`) giữ nguyên.
test("R-CTL-3 (ADR-0152 Đ1, chủ chọn (b) 30/10): dữ liệu khoẻ → 0; dòng gắn theo nhóm mở trỏ nhóm đang tắt → đếm, mức warn; dòng đã đóng / gắn theo dịch vụ không đếm", () => {
  const c = one("R-CTL-3");
  assert.equal(c.level, "warn");
  assert.ok(c.note, "mức warn có ghi chú");
  const db = build();
  db.prepare(`INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('Q1', 'Dịch vụ thử', 'perPax', 100000, 1, ?, ?)`).run(T1, T1);
  db.prepare(`INSERT INTO ctl_attribute (code, name, sort_order, active, created_at, updated_at) VALUES ('aX', 'Đặc điểm aX', 1, 1, ?, ?)`).run(T1, T1);
  db.prepare(`INSERT INTO ctl_attribute_value (code, attribute_code, name, sort_order, active, created_at, updated_at) VALUES ('x1', 'aX', 'Giá trị x1', 1, 1, ?, ?)`).run(T1, T1);
  const gan = (id: string, o: { service?: string; group?: string }) =>
    db.prepare(`INSERT INTO ctl_attribute_assignment (id, service_code, group_code, attribute_code, value_code, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, 'aX', 'x1', ?, ?, ?)`)
      .run(id, o.service ?? null, o.group ?? null, T1, T1, T1);
  gan("k1", { service: "Q1" });
  gan("k2", { group: "HTA" });
  assert.equal(violations(db, c), 0, "dữ liệu khoẻ (nhóm đang dùng)");
  db.prepare("UPDATE ctl_group SET active = 0 WHERE code = 'HTA'").run();
  assert.equal(violations(db, c), 1, "dòng gắn theo nhóm mở trỏ nhóm đang tắt → 1");
  assert.equal(violations(db, one("R-CTL-2")), 0, "R-CTL-2 (fail) không đổi vì nhóm tắt");
  db.prepare("UPDATE ctl_attribute_assignment SET valid_to_at = ?, updated_at = ? WHERE id = 'k2'").run(T2, T2);
  assert.equal(violations(db, c), 0, "dòng đã đóng không đếm");
});

// ---------------------------------------------------------------------------------------------------------------------
// R-ORD-NT1 (ADR-0061 điều 8, A-9 — lớp bù cho lệch 5.1 thu hẹp): đơn có dịch vụ nhập tay (order_service.catalog_code NULL) mà người lập (orders.staff_id)
// đang giữ quyền PARTNER còn hiệu lực, và đơn tạo SAU mốc phát hành ADR-0061 (= created_at của dòng đầu bảng ord_manual_service_policy — dòng gieo 0052).
// Mức "warn": máy chủ đã chặn (duocNhapTay — Đối tác trước); đây là lưới cho SQL chạy tay / đường ghi quên priceGuard. Đơn cũ trước mốc không bị xét.
// ---------------------------------------------------------------------------------------------------------------------
test("R-ORD-NT1: đơn có dịch vụ nhập tay do tài khoản có quyền Đối tác lập SAU mốc phát hành ADR-0061 → cảnh báo; trước mốc / nội bộ lập → không", () => {
  const nt1 = one("R-ORD-NT1");
  assert.equal(nt1.level, "warn");
  const db = build();
  const moc = (db.prepare("SELECT MIN(created_at) AS m FROM ord_manual_service_policy").get() as { m: string }).m;
  assert.ok(moc, "dòng gieo 0052 có mặt");
  const sau = new Date(Date.parse(moc) + 60_000).toISOString();
  const don = (id: string, staffId: string, at: string, manual: boolean) => {
    db.exec(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at)
             VALUES ('${id}', 'TD-${id}', '${staffId}', 'draft', 'K', '0900000009', '${at}', '${at}')`);
    db.exec(`INSERT INTO order_service (id, order_id, catalog_code, name, unit, pax_adult, depart_date)
             VALUES ('sv-${id}', '${id}', ${manual ? "NULL" : "'TD101'"}, 'Xe', ${manual ? "'manual'" : "'perPax'"}, 1, '2026-10-01')`);
  };
  assert.equal(violations(db, nt1), 0, "chưa có đơn");
  don("nt-cu", "s-lai", T1, true);
  assert.equal(violations(db, nt1), 0, "đơn nhập tay của tài khoản lai Đối tác TRƯỚC mốc — không xét");
  don("nt-noibo", "s-an", sau, true);
  assert.equal(violations(db, nt1), 0, "nội bộ (SALES) lập đơn nhập tay sau mốc — hợp lệ khi công tắc bật");
  don("nt-danhmuc", "s-lai", sau, false);
  assert.equal(violations(db, nt1), 0, "tài khoản lai Đối tác lập đơn DANH MỤC — không xét");
  don("nt-lai", "s-lai", sau, true);
  assert.equal(violations(db, nt1), 1, "tài khoản lai SALES+PARTNER lập đơn nhập tay sau mốc → cảnh báo");
  db.exec(`UPDATE stf_permission SET valid_to_at = '${sau}' WHERE staff_id = 's-lai' AND permission_type_code = 'PARTNER'`);
  assert.equal(violations(db, nt1), 0, "quyền PARTNER đã đóng → không còn 'đang giữ'");
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0068 G15: R-PTY-MERGE-1..5 (gộp hồ sơ). Trigger của migration *_gop_ho_so là đường chặn thứ nhất; các kiểm này là lưới cho SQL chạy tay và cho khe
// giữa lúc kiểm và lúc ghi (việc điều phối / vận chuyển giao cho hồ sơ phụ ngay trước khi gộp).
function nguoiGop(db: DatabaseSync, id: string): void {
  db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(id, id, T1, T1);
}
/** Gộp `a` vào `b` bằng SQL (mốc T2 → ngày gộp giờ VN 2026-09-21). */
const gopThang = (db: DatabaseSync, a: string, b: string) =>
  db.prepare("UPDATE pty_party SET active = 0, merged_into_id = ?, merged_at = ? WHERE id = ?").run(b, T2, a);
const MERGE = ["R-PTY-MERGE-1", "R-PTY-MERGE-2", "R-PTY-MERGE-3", "R-PTY-MERGE-4", "R-PTY-MERGE-5"];

test("R-PTY-MERGE: đúng năm kiểm mức fail; gộp khoẻ (liên hệ, vai, quan hệ đóng ĐÚNG ngày gộp) → 0 vi phạm", () => {
  assert.deepEqual(CHECKS.filter((c) => c.code.startsWith("R-PTY-MERGE")).map((c) => [c.code, c.level]), MERGE.map((c) => [c, "fail"]));
  const db = build();
  nguoiGop(db, "pa"); nguoiGop(db, "pb");
  db.prepare(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, valid_to_date, created_at, updated_at)
    VALUES ('c1', 'pa', 'PHONE', '0912', '0912', 1, '2026-09-01', '2026-09-21', ?, ?)`).run(T1, T1);
  db.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, valid_to_date, created_at, updated_at) VALUES ('r1', 'pa', 'GUIDE', '2026-09-01', '2026-09-21', ?, ?)").run(T1, T1);
  gopThang(db, "pa", "pb");
  for (const code of MERGE) assert.equal(violations(db, one(code)), 0, code);
});

test("R-PTY-MERGE-2: hồ sơ đã gộp còn liên hệ / công việc / quan hệ mở → mỗi hồ sơ một vi phạm", () => {
  const db = build();
  for (const id of ["pa", "pb", "pc", "pd", "pe", "pf"]) nguoiGop(db, id);
  db.prepare(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, updated_at)
    VALUES ('c1', 'pa', 'PHONE', '0912', '0912', 1, '2026-09-01', ?, ?)`).run(T1, T1);
  db.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r1', 'pc', 'GUIDE', '2026-09-01', ?, ?)").run(T1, T1);
  db.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES ('q1', 'pe', 'pd', 'CONTACT_OF', '2026-09-01', ?, ?)").run(T1, T1);
  gopThang(db, "pa", "pb");
  gopThang(db, "pc", "pb");
  gopThang(db, "pe", "pf");
  assert.equal(violations(db, one("R-PTY-MERGE-2")), 3);
});

test("R-PTY-MERGE-3: hồ sơ đã gộp gắn tài khoản → 1", () => {
  const db = build();
  nguoiGop(db, "pb");
  const cuaAn = (db.prepare("SELECT party_id p FROM staff WHERE id = 's-an'").get() as { p: string }).p;
  gopThang(db, cuaAn, "pb");
  assert.equal(violations(db, one("R-PTY-MERGE-3")), 1);
});

test("R-PTY-MERGE-1: chuỗi gộp (chỉ tạo được khi gỡ trigger pty_party_merge_target) → 1", () => {
  const db = build();
  for (const id of ["pa", "pb", "pc"]) nguoiGop(db, id);
  db.exec("DROP TRIGGER pty_party_merge_target");
  gopThang(db, "pa", "pb");
  gopThang(db, "pb", "pc");
  assert.equal(violations(db, one("R-PTY-MERGE-1")), 1);
});

test("R-PTY-MERGE-4 + 5: hồ sơ đã gộp còn phụ trách đơn chưa xong / còn là người đặt của đơn nháp → mỗi kiểm 1; đơn đã huỷ không tính", () => {
  const db = build();
  nguoiGop(db, "pa"); nguoiGop(db, "pb");
  withHandler(db, "pa", "o-1");
  db.prepare("UPDATE orders SET booker_party_id = 'pa' WHERE id = 'o-1'").run();
  addOrder(db, "o-2");
  db.prepare("UPDATE orders SET booker_party_id = 'pa' WHERE id = 'o-2'").run();
  gieoLyDoHuy(db, "o-2");
  db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = 'o-2'").run();
  gopThang(db, "pa", "pb");
  assert.equal(violations(db, one("R-PTY-MERGE-4")), 1);
  assert.equal(violations(db, one("R-PTY-MERGE-5")), 1);
});

test("R-PTY-MERGE-4: hồ sơ đã gộp còn đứng tên xe chưa ngừng → 1; xe đã ngừng không tính (cùng luật viecXeCuaNguoi ở van-chuyen/chuyen-repo.ts)", () => {
  const db = build();
  nguoiGop(db, "pa"); nguoiGop(db, "pb");
  db.exec("DROP TRIGGER IF EXISTS vc_vehicle_owner_ins"); // gieo nhanh: bài này chỉ canh luật đếm xe, không canh luật chủ xe
  const xe = (id: string, status: string, to: string | null) =>
    db.prepare(
      `INSERT INTO vc_vehicle (id, plate_number, plate_key, name, passenger_capacity, owner_party_id, status, valid_from_date, valid_to_date, created_at, updated_at)
       VALUES (?, ?, ?, 'Xe', 16, 'pa', ?, '2026-09-01', ?, ?, ?)`,
    ).run(id, id.toUpperCase(), id.toUpperCase(), status, to, T1, T1);
  xe("xe-ngung", "retired", "2026-09-10");
  gopThang(db, "pa", "pb");
  assert.equal(violations(db, one("R-PTY-MERGE-4")), 0, "xe đã ngừng: không tính");
  xe("xe-chay", "active", null);
  assert.equal(violations(db, one("R-PTY-MERGE-4")), 1);
});

// ---------------------------------------------------------------------------------------------------------------------
// Ô MỚI CỦA CHẶNG (kế hoạch 2026-10-01-may-chu-o-moi-chang Task 5.2; ADR-0054 D10.3): R-ORD-13 (fail), R-ORD-14 (warn, L-R1); R-VC-3 / R-VC-7 dùng số
// người CỦA CHẶNG (`soNguoiChangSql` — cùng nghĩa `soNguoiChang`).
// ---------------------------------------------------------------------------------------------------------------------
/** Đổi chặng của `donTho` thành chiều VỀ có số người riêng `so` (gỡ trigger danh tính — bài kiểm CÂU KIỂM ĐỊNH KỲ, không kiểm lớp CSDL). */
function thanhChangVe(db: DatabaseSync, leg: string, so: number | null) {
  db.exec("DROP TRIGGER IF EXISTS ord_transfer_leg_identity");
  db.prepare("UPDATE ord_transfer_leg SET direction = 'RETURN', pax_override = ? WHERE id = ?").run(so, leg);
}

test("R-ORD-13: chặng ĐI mang pax_override → 1 (fail); chặng về mang số / chặng đi không số → 0", () => {
  const c = one("R-ORD-13");
  assert.equal(c.level, "fail");
  const db = tho();
  const d = donTho(db, { pax: 4 });
  const v = donTho(db, { pax: 4 });
  thanhChangVe(db, v.leg, 2);
  assert.equal(violations(db, c), 0);
  // Lưới thứ hai: CHECK của 0057 chặn ghi thẳng — dựng lại bảng không CHECK là việc của SQL tay; ở đây gỡ CHECK bằng cách tắt kiểm ràng buộc.
  db.exec("PRAGMA ignore_check_constraints = ON");
  db.prepare("UPDATE ord_transfer_leg SET pax_override = 2 WHERE id = ?").run(d.leg);
  assert.equal(violations(db, c), 1);
});

test("R-ORD-14 (L-R1): chặng về có số người ≤ số khách hiệu lực → 0; vượt → 1 (warn); đơn huỷ / chặng đóng → không đếm; điều chỉnh số khách (after_json) được tính", () => {
  const c = one("R-ORD-14");
  assert.equal(c.level, "warn");
  assert.ok(c.sql.includes("pax_adult + s.pax_child"), "dùng CHUNG đoạn số khách hiệu lực");
  const db = tho();
  const a = donTho(db, { pax: 2 });
  thanhChangVe(db, a.leg, 2);
  assert.equal(violations(db, c), 0);
  db.prepare("UPDATE ord_transfer_leg SET pax_override = 3 WHERE id = ?").run(a.leg);
  assert.equal(violations(db, c), 1);
  db.prepare(`INSERT INTO order_money_adjustment (id, order_id, seq, before_json, after_json, subtotal_before, subtotal_after) VALUES ('adj-1', ?, 1, '[]', ?, 0, 0)`)
    .run(a.order, JSON.stringify([{ serviceId: a.svc, pax: { adult: 3, child: 0, senior: 0, infant: 0 } }]));
  assert.equal(violations(db, c), 0, "số khách hiệu lực 3 (sau điều chỉnh) — không vượt");
  const b = donTho(db, { pax: 1 });
  thanhChangVe(db, b.leg, 2);
  assert.equal(violations(db, c), 1);
  gieoLyDoHuy(db, b.order);
  db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(b.order);
  assert.equal(violations(db, c), 0, "đơn huỷ không đếm");
});

// R-ORD-16w (ADR-0114 D3, điều khoản 3): đơn ĐÃ XÁC NHẬN không còn người đi kèm (người lớn + người cao tuổi, mọi dịch vụ, số khách HIỆU LỰC) — chỉ cảnh báo, thoát 0.
// Khung thử: đơn nháp + dịch vụ rồi mới chuyển trạng thái (trigger `orders_confirm_requires_trip` chỉ đòi tổng khách ≥ 1 nên đơn chỉ-trẻ-em xác nhận được như đơn cũ trên production).
type KhachDv = { adult?: number; child?: number; senior?: number; infant?: number; nhapTay?: boolean };
function donKhach(db: DatabaseSync, dichVu: KhachDv[], status: "draft" | "confirmed" | "cancelled" = "confirmed"): { order: string; dv: string[] } {
  const n = ++soVc;
  const order = `o16-${n}`;
  db.prepare("INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at) VALUES (?, ?, 's-an', 'draft', 'K', '0900000009', ?, ?)").run(order, `TD16-${n}`, T1, T1);
  const dv = dichVu.map((d, i) => {
    const id = `sv16-${n}-${i}`;
    db.prepare("INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult, pax_child, pax_senior, pax_infant, depart_date) VALUES (?, ?, ?, ?, 'Tour', ?, ?, ?, ?, ?, '2026-10-05')")
      .run(id, order, i, d.nhapTay ? null : "ZH1", d.nhapTay ? "manual" : "perPax", d.adult ?? 0, d.child ?? 0, d.senior ?? 0, d.infant ?? 0);
    return id;
  });
  if (status !== "draft") db.prepare("UPDATE orders SET status = 'confirmed' WHERE id = ?").run(order);
  if (status === "cancelled") {
    gieoLyDoHuy(db, order);
    db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(order);
  }
  return { order, dv };
}
const dieuChinhKhach = (db: DatabaseSync, order: string, seq: number, pax: { serviceId: string; pax: { adult: number; child: number; senior: number; infant: number } }[]) =>
  db.prepare("INSERT INTO order_money_adjustment (id, order_id, seq, before_json, after_json, subtotal_before, subtotal_after) VALUES (?, ?, ?, '[]', ?, 0, 0)").run(`adj16-${order}-${seq}`, order, seq, JSON.stringify(pax));

test("R-ORD-16w (ADR-0114 D3): đơn xác nhận chỉ còn trẻ em / em bé → 1 (warn, thoát 0); có người lớn, chỉ người cao tuổi, hay nhập tay mang ô số khách → 0; đơn nháp / huỷ không đếm; đếm theo số khách HIỆU LỰC (sau dòng điều chỉnh)", () => {
  const c = one("R-ORD-16w");
  assert.equal(c.level, "warn", "mức cảnh báo vĩnh viễn: thoát 1 sẽ dừng trien-khai (ADR-0114 D3 điều khoản 3), và e2e chạy --strict");
  assert.ok(c.sql.includes("pax_adult + s.pax_senior") && !c.sql.includes("pax_child"), "chỉ cộng người lớn + người cao tuổi, dùng CHUNG đoạn số khách hiệu lực");
  const db = tho();
  assert.equal(violations(db, c), 0, "chưa đơn nào");
  donKhach(db, [{ adult: 2, child: 1 }]);
  donKhach(db, [{ senior: 2 }]); // đơn toàn người cao tuổi: có người đi kèm (điều khoản 1)
  donKhach(db, [{ child: 2 }, { adult: 1 }]); // tổng tính trên cả đơn: dịch vụ khác có người lớn
  donKhach(db, [{ child: 1 }, { nhapTay: true, adult: 2 }]); // nhập tay: ô số khách nằm ở `adult` (điều khoản 2)
  assert.equal(violations(db, c), 0, "các đơn có người đi kèm → 0");
  donKhach(db, [{ child: 2, infant: 1 }], "draft");
  const huy = donKhach(db, [{ child: 1 }], "cancelled");
  assert.equal(db.prepare("SELECT status FROM orders WHERE id = ?").get(huy.order)?.status, "cancelled");
  assert.equal(violations(db, c), 0, "đơn nháp và đơn huỷ chỉ-trẻ-em không đếm");
  const a = donKhach(db, [{ child: 2, infant: 1 }]);
  assert.equal(violations(db, c), 1, "đơn xác nhận chỉ trẻ em + em bé → 1");
  donKhach(db, [{ infant: 1 }]);
  assert.equal(violations(db, c), 2, "đơn xác nhận chỉ em bé → thêm 1");
  // Số HIỆU LỰC: dòng điều chỉnh gần nhất thắng số đã lưu — sửa xuống 0 người lớn từ trước ADR (đếm số đã lưu thì sót), rồi sửa lại có người lớn (đơn hết bị đếm).
  const b = donKhach(db, [{ adult: 1, child: 1 }]);
  assert.equal(violations(db, c), 2);
  dieuChinhKhach(db, b.order, 1, [{ serviceId: b.dv[0]!, pax: { adult: 0, child: 1, senior: 0, infant: 0 } }]);
  assert.equal(violations(db, c), 3, "đã lưu 1 người lớn nhưng dòng điều chỉnh gần nhất còn 0 → đếm");
  dieuChinhKhach(db, b.order, 2, [{ serviceId: b.dv[0]!, pax: { adult: 1, child: 1, senior: 0, infant: 0 } }]);
  assert.equal(violations(db, c), 2, "lần sửa sau cùng trả lại người lớn → hết đếm (dòng seq lớn nhất thắng)");
  dieuChinhKhach(db, a.order, 1, [{ serviceId: a.dv[0]!, pax: { adult: 1, child: 2, senior: 0, infant: 1 } }]);
  assert.equal(violations(db, c), 1, "đơn chỉ-trẻ-em được sửa thêm người lớn → hết đếm");
  // Đơn xác nhận không dịch vụ nào (chèn thẳng bằng SQL) cũng không có người đi kèm → đếm (nghĩa "tổng = 0").
  const rong = ++soVc;
  db.prepare("INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at) VALUES (?, ?, 's-an', 'draft', 'K', '0900000009', ?, ?)").run(`o16-${rong}`, `TD16-${rong}`, T1, T1);
  db.exec("DROP TRIGGER IF EXISTS orders_confirm_requires_trip");
  db.prepare("UPDATE orders SET status = 'confirmed' WHERE id = ?").run(`o16-${rong}`);
  assert.equal(violations(db, c), 2, "đơn xác nhận không dịch vụ → đếm");
});

test("R-ORD-16w: sửa chung đoạn số khách hiệu lực KHÔNG đổi chữ của các kiểm cũ (mặc định bốn loại khách, từng byte): R-ORD-9, R-ORD-14, R-VC-3, R-VC-7 vẫn có đoạn bốn loại", () => {
  for (const code of ["R-ORD-9", "R-ORD-14", "R-VC-3", "R-VC-7"]) {
    const sql = one(code).sql;
    assert.ok(sql.includes("json_extract(je.value, '$.pax.adult') + json_extract(je.value, '$.pax.child') + json_extract(je.value, '$.pax.senior') + json_extract(je.value, '$.pax.infant')"), `${code}: đoạn JSON bốn loại`);
    assert.ok(sql.includes("pax_adult + s.pax_child + s.pax_senior + s.pax_infant"), `${code}: đoạn cột bốn loại`);
  }
});

test("R-VC-3 / R-VC-7 dùng số người CỦA CHẶNG: chặng về 1 người của dịch vụ 2 khách — 1 suất là đủ (R-VC-7 = 0), 2 suất là thừa (R-VC-3 = 1)", () => {
  const c3 = one("R-VC-3");
  const c7 = one("R-VC-7");
  const db = tho();
  const iso = new Date(NOW_MS + 7 * H + 120 * 60_000).toISOString();
  const d = donTho(db, { pax: 2, ngay: iso.slice(0, 10), gio: iso.slice(11, 16) });
  thanhChangVe(db, d.leg, 1);
  assert.equal(violations(db, c7), 1, "chưa xếp ai — thiếu");
  const t = chuyenTho(db);
  suatTho(db, { trip: t, leg: d.leg });
  assert.equal(violations(db, c7), 0, "1/1 người của chặng về — đủ");
  assert.equal(violations(db, c3), 0);
  suatTho(db, { trip: t, leg: d.leg });
  assert.equal(violations(db, c3), 1, "2 suất > 1 người của chặng về");
});

// ---------------------------------------------------------------------------------------------------------------------
// NT-D4 (ADR nháp nơi trả mặc định, đã duyệt 1/10 — kế hoạch ô mới Task 7.5): R-VC-20 — mẫu đưa đón HIỆN HÀNH trỏ điểm đã ngưng (warn).
// ---------------------------------------------------------------------------------------------------------------------
test("R-VC-20 (NT-D4): mẫu hiện hành trỏ điểm đang dùng → 0; điểm đã ngưng → 1 (warn); bản CŨ trỏ điểm ngưng (đã có bản mới) → không đếm; không điểm → 0", () => {
  const c = one("R-VC-20");
  assert.equal(c.level, "warn");
  const db = build();
  const BEN = "a941dd7d-faab-4098-9ab9-1df7fa6dd551";
  const VIN = "ec67ff94-bb00-4546-842a-aedb5f916b0a";
  const mau = (id: string, code: string, loc: string | null, at: string) =>
    db.prepare(`INSERT INTO vc_leg_template (id, code, mode, return_time_hint, default_dropoff_location_id, valid_from_at, created_at, updated_at) VALUES (?, ?, 'ONE_WAY', NULL, ?, ?, ?, ?)`)
      .run(id, code, loc, at, at, at);
  mau("m1", "TD101", BEN, T1);
  mau("m2", "TD102", null, T1);
  mau("m3", "TD103", VIN, T1);
  mau("m4", "TD103", BEN, T2);
  assert.equal(violations(db, c), 0);
  db.prepare("UPDATE loc_location SET active = 0 WHERE id = ?").run(VIN);
  assert.equal(violations(db, c), 0, "TD103 bản hiện hành đã đổi sang điểm khác");
  db.prepare("UPDATE loc_location SET active = 0 WHERE id = ?").run(BEN);
  assert.equal(violations(db, c), 2, "TD101 + TD103 (bản hiện hành) trỏ điểm đã ngưng");
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0057 T1 B4 (kế hoạch Đợt 4 Task 5): R-VC-RATE-1 — dòng giá còn hiệu lực của hồ sơ đã thôi vai nhà xe (warn).
// ---------------------------------------------------------------------------------------------------------------------
test("R-VC-RATE-1 (ADR-0057 B4): nhà xe đang hợp tác có giá mở → 0; thôi vai → 1 (warn); kết thúc dòng giá → 0; dòng đã hết hạn trước hôm nay không đếm", () => {
  const c = one("R-VC-RATE-1");
  assert.equal(c.level, "warn");
  const db = build();
  db.exec(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('p-nx', 'ORGANIZATION', 'Nhà xe', 1, '${T1}', '${T1}')`);
  db.exec(`INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, created_at, updated_at) VALUES ('r-nx', 'p-nx', 'CARRIER', NULL, '2026-09-01', '${T1}', '${T1}')`);
  db.exec(`INSERT INTO vc_route (code, name, created_at, updated_at) VALUES ('T001', 'Tuyến', '${T1}', '${T1}')`);
  db.exec(`INSERT INTO vc_vehicle_size (code, label, min_passengers, max_passengers, created_at, updated_at) VALUES ('S001', '10–16 khách', 10, 16, '${T1}', '${T1}')`);
  const gia = (id: string, tu: string, den: string | null) =>
    db.prepare(`INSERT INTO vc_rental_rate (id, carrier_party_id, route_code, vehicle_size_code, amount, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, 'p-nx', 'T001', 'S001', 1000000, ?, ?, ?, ?)`)
      .run(id, tu, den, T1, T1);
  gia("g-cu", "2020-01-01", "2020-12-31");
  gia("g-mo", "2026-09-01", null);
  assert.equal(violations(db, c), 0);
  db.exec("UPDATE pty_party_role SET valid_to_date = '2026-09-30' WHERE id = 'r-nx'");
  assert.equal(violations(db, c), 1, "dòng mở của nhà xe đã thôi");
  db.exec("UPDATE vc_rental_rate SET valid_to_date = '2026-09-15' WHERE id = 'g-mo'");
  assert.equal(violations(db, c), 0, "đã kết thúc (ngày đã qua)");
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0057 T2 C8 (kế hoạch Đợt 4 Task 11): R-VC-COST-1 … 6 — lưới thứ hai của chi phí chuyến xe thuê. Dựng thô (`tho()` gỡ mọi trigger vc_trip%, kể cả của
// vc_trip_cost_line) để gieo vi phạm như SQL gõ tay trên D1.
// ---------------------------------------------------------------------------------------------------------------------
let soCp = 0;
function cpTho(db: DatabaseSync, o: { trip: string; kind: string; amount: number; reverses?: string | null; reason?: string | null; at?: string; carrier?: string; cmd?: string; tay?: boolean }): string {
  // `tay`: dòng do Kế toán ghi tay — id = dấu lệnh (khuôn route chi phí; R-VC-COST-8 phân biệt đảo tay / đảo do lô lệnh).
  const id = o.tay ? crypto.randomUUID() : `cp-${++soCp}`;
  const snap = o.kind === "SNAPSHOT";
  db.prepare(`INSERT INTO vc_trip_cost_line (id, trip_id, carrier_party_id, kind, amount, rate_id, passenger_capacity_snapshot, unit_amount_snapshot, reason_code, reverses_id,
      occurred_date, cmd_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '2026-09-21', ?, ?, ?)`)
    .run(id, o.trip, o.carrier ?? "p-nx", o.kind, o.amount, snap ? "rate-1" : null, snap ? 16 : null, snap ? o.amount : null,
      o.reason === undefined ? (snap ? null : o.kind === "AGREED" ? "CPX_GIA_THOA_THUAN" : "CPX_KHAC") : o.reason, o.reverses ?? null, o.tay ? id : (o.cmd ?? "c".repeat(36)), o.at ?? T2, o.at ?? T2);
  return id;
}
const thue = (db: DatabaseSync, trip: string) => db.prepare("UPDATE vc_trip SET rented = 1 WHERE id = ?").run(trip);

test("R-VC-COST-1 / 1b (ADR-0057 C8): chuyến xe thuê hai nguồn giá chưa đảo → 1 (fail); đảo một → 0; thiếu giá khi PLANNED → 1b (warn)", () => {
  const c1 = one("R-VC-COST-1");
  const c1b = one("R-VC-COST-1b");
  assert.deepEqual([c1.level, c1b.level], ["fail", "warn"]);
  const db = tho();
  const t = chuyenTho(db, { carrier: "p-nx" });
  thue(db, t);
  assert.deepEqual([violations(db, c1), violations(db, c1b)], [0, 1], "thiếu giá");
  const s = cpTho(db, { trip: t, kind: "SNAPSHOT", amount: 1_200_000 });
  assert.deepEqual([violations(db, c1), violations(db, c1b)], [0, 0]);
  cpTho(db, { trip: t, kind: "AGREED", amount: 1_350_000 });
  assert.equal(violations(db, c1), 1, "hai nguồn giá");
  cpTho(db, { trip: t, kind: "REVERSAL", amount: -1_200_000, reverses: s });
  assert.equal(violations(db, c1), 0);
});

test("R-VC-COST-2: dòng đảo sai số / trỏ dòng không có / đảo dòng đảo → vi phạm (fail)", () => {
  const c = one("R-VC-COST-2");
  assert.equal(c.level, "fail");
  const db = tho();
  const t = chuyenTho(db, { carrier: "p-nx" });
  const a = cpTho(db, { trip: t, kind: "ADJUSTMENT", amount: 150_000 });
  const r = cpTho(db, { trip: t, kind: "REVERSAL", amount: -150_000, reverses: a });
  assert.equal(violations(db, c), 0);
  cpTho(db, { trip: t, kind: "REVERSAL", amount: 150_000, reverses: r });
  assert.equal(violations(db, c), 1, "đảo dòng đảo");
  const b = cpTho(db, { trip: t, kind: "ADJUSTMENT", amount: 70_000 });
  cpTho(db, { trip: t, kind: "REVERSAL", amount: -70_001, reverses: b });
  cpTho(db, { trip: t, kind: "REVERSAL", amount: -5, reverses: "khong-co" });
  assert.equal(violations(db, c), 3);
});

test("R-VC-COST-3 (TC-10; ADR-0095 Q5): chuyến rented = 0 còn nguồn giá chưa đảo HOẶC tổng ≠ 0 ngoài 'Phí huỷ muộn' cho nhà xe cũ → vi phạm; đổi sang xe công ty với dòng đã đảo (tổng 0) → không; chuyến huỷ → không xét", () => {
  const c = one("R-VC-COST-3");
  assert.equal(c.level, "fail");
  const db = tho();
  const t = chuyenTho(db, { carrier: "p-cty" });
  const s = cpTho(db, { trip: t, kind: "SNAPSHOT", amount: 1_200_000 });
  assert.equal(violations(db, c), 1, "nguồn giá trên chuyến không thuê");
  cpTho(db, { trip: t, kind: "REVERSAL", amount: -1_200_000, reverses: s });
  assert.equal(violations(db, c), 0, "V13: dòng đã đảo, tổng 0");
  const ph = cpTho(db, { trip: t, kind: "ADJUSTMENT", amount: 300_000, reason: "CPX_HUY_MUON" });
  assert.equal(violations(db, c), 0, "4.7: tổng ≠ 0 CHỈ gồm phí huỷ muộn cho nhà xe cũ (p-nx ≠ p-cty) → hợp lệ");
  const kh = cpTho(db, { trip: t, kind: "ADJUSTMENT", amount: 50_000, reason: "CPX_KHAC" });
  assert.equal(violations(db, c), 1, "lý do khác trên chuyến không thuê → vi phạm");
  cpTho(db, { trip: t, kind: "REVERSAL", amount: -50_000, reverses: kh, reason: "CPX_NHAP_SAI" });
  assert.equal(violations(db, c), 0, "dòng lý do khác đã đảo → tổng phần còn lại = phí huỷ");
  cpTho(db, { trip: t, kind: "REVERSAL", amount: -300_000, reverses: ph, reason: "CPX_NHAP_SAI" });
  assert.equal(violations(db, c), 0, "đảo luôn phí huỷ → tổng 0");
  const t3 = chuyenTho(db, { carrier: "p-cty" });
  const s3 = cpTho(db, { trip: t3, kind: "SNAPSHOT", amount: 1_000_000 });
  cpTho(db, { trip: t3, kind: "REVERSAL", amount: -1_000_000, reverses: s3 });
  cpTho(db, { trip: t3, kind: "ADJUSTMENT", amount: 300_000, reason: "CPX_HUY_MUON", carrier: "p-khac" });
  assert.equal(violations(db, c), 1, "vòng sửa 3: phí huỷ mang nhà xe CHƯA TỪNG có nguồn giá trên chuyến này → vi phạm");
  db.prepare("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC' WHERE id = ?").run(t3);
  const t2 = chuyenTho(db, { carrier: "p-cty" });
  cpTho(db, { trip: t2, kind: "ADJUSTMENT", amount: 300_000, reason: "CPX_HUY_MUON", carrier: "p-cty" });
  assert.equal(violations(db, c), 1, "phí huỷ muộn mang CHÍNH công ty chủ (không phải nhà xe cũ) → vi phạm");
  db.prepare("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC' WHERE id = ?").run(t2);
  cpTho(db, { trip: t, kind: "ADJUSTMENT", amount: 70_000, reason: "CPX_KHAC" });
  assert.equal(violations(db, c), 1, "tổng ≠ 0 vì lý do khác");
  db.prepare("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC' WHERE id = ?").run(t);
  assert.equal(violations(db, c), 0, "chuyến huỷ do R-VC-COST-4 xét");
});

test("R-VC-COST-4 (vòng sửa 1 — phương án a): chuyến huỷ — tổng = cộng MỌI dòng ghi SAU lúc huỷ (ngoài lô huỷ) → 0; giá chưa đảo trong lô huỷ / dòng ghi TRƯỚC lúc huỷ còn treo → vi phạm (fail)", () => {
  const c = one("R-VC-COST-4");
  assert.equal(c.level, "fail");
  const db = tho();
  const t = chuyenTho(db, { carrier: "p-nx" });
  thue(db, t);
  const s = cpTho(db, { trip: t, kind: "SNAPSHOT", amount: 1_200_000, at: T1 });
  const a = cpTho(db, { trip: t, kind: "ADJUSTMENT", amount: -200_000, reason: "CPX_NHAP_SAI", at: T1 });
  db.prepare("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC' WHERE id = ?").run(t);
  const ev = suKienTho(db, { trip: t, kind: "CANCELLED", ghi: T2, nhatKy: null });
  assert.equal(violations(db, c), 1, "huỷ mà giá chưa đảo");
  // Lô huỷ: dòng đảo CÙNG mốc giờ + CÙNG dấu lệnh với sự kiện huỷ — thuộc "trước / trong lúc huỷ".
  cpTho(db, { trip: t, kind: "REVERSAL", amount: 200_000, reverses: a, reason: "CPX_HUY_CHUYEN", at: T2, cmd: ev });
  assert.equal(violations(db, c), 1, "mới đảo một nửa");
  cpTho(db, { trip: t, kind: "REVERSAL", amount: -1_200_000, reverses: s, reason: "CPX_HUY_CHUYEN", at: T2, cmd: ev });
  assert.equal(violations(db, c), 0);
  cpTho(db, { trip: t, kind: "ADJUSTMENT", amount: 300_000, reason: "CPX_HUY_MUON", at: T3 });
  assert.equal(violations(db, c), 0, "V8b: phí huỷ ghi sau lúc huỷ");
  cpTho(db, { trip: t, kind: "ADJUSTMENT", amount: -100_000, reason: "CPX_NHAP_SAI", at: T3 });
  assert.equal(violations(db, c), 0, "luồng hợp lệ: phí huỷ rồi sửa sai (Nhập sai) — không báo nhầm (người kiểm V-1)");
  cpTho(db, { trip: t, kind: "ADJUSTMENT", amount: 50_000, reason: "CPX_KHAC", at: T1 }); // dòng ghi TRƯỚC lúc huỷ (như gõ tay) còn treo
  assert.equal(violations(db, c), 1, "dòng trước lúc huỷ chưa đảo");
});

test("R-VC-COST-5 (ADR tiêu chí 4c): GỠ TẠM trigger thieu_gia + insert_planned, đưa chuyến xe thuê không nguồn giá sang RUNNING → 1 (fail); khôi phục trigger trong cùng bài", () => {
  const c = one("R-VC-COST-5");
  assert.equal(c.level, "fail");
  const db = build();
  const sqlTrigger = (ten: string) => (db.prepare("SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = ?").get(ten) as { sql: string }).sql;
  const goc = { thieuGia: sqlTrigger("vc_trip_thieu_gia"), insertPlanned: sqlTrigger("vc_trip_insert_planned") };
  db.exec("PRAGMA foreign_keys = OFF");
  // Chèn thẳng RUNNING (như SQL gõ tay) — trước hết thấy trigger chặn.
  const chen = (id: string) => db.prepare(`INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms,
      rest_minutes_snapshot, status, departed_at, departed_ms, rented, last_cmd_id, created_at, updated_at) VALUES (?, ?, 'xe-1', 'p-nx', '2026-09-21', ?, ?, ?, 30, 'RUNNING', ?, ?, 1, ?, ?, ?)`)
    .run(id, `CX-${id}`, Date.parse(T2), Date.parse(T3), Date.parse(T2), T2, Date.parse(T2), "c".repeat(36), T1, T1);
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'vc_trip' AND name NOT IN ('vc_trip_thieu_gia', 'vc_trip_insert_planned')").all() as { name: string }[]) {
    db.exec(`DROP TRIGGER ${t.name}`); // chỉ để chèn được dòng thô; hai trigger đang xét giữ lại tới bước gỡ tạm
  }
  assert.throws(() => chen("tr-cost5-a"), /vc_trip_insert_planned/);
  db.exec("DROP TRIGGER vc_trip_thieu_gia; DROP TRIGGER vc_trip_insert_planned"); // gỡ TẠM
  chen("tr-cost5-a");
  assert.equal(violations(db, c), 1, "chuyến xe thuê đang chạy không nguồn giá");
  db.exec(goc.thieuGia + ";" + goc.insertPlanned + ";"); // khôi phục
  assert.throws(() => chen("tr-cost5-b"), /vc_trip_insert_planned/, "trigger đã khôi phục");
  assert.ok(sqlTrigger("vc_trip_thieu_gia").includes("thieu_gia"));
});

test("R-VC-COST-6 (kẽ C2a — nợ N-T1, warn): chuyến chưa huỷ rented = 0 mà chủ xe không phải công ty chủ hiện tại → 1; xe công ty chủ → 0", () => {
  const c = one("R-VC-COST-6");
  assert.equal(c.level, "warn");
  const db = tho();
  const cty = (db.prepare("SELECT party_id FROM v_pty_owner_company").get() as { party_id: string } | undefined)?.party_id;
  assert.ok(cty, "build() có công ty chủ");
  chuyenTho(db, { carrier: cty });
  assert.equal(violations(db, c), 0);
  chuyenTho(db, { carrier: "p-nx-cu" });
  assert.equal(violations(db, c), 1);
});

test("vòng sửa 3: MỘT mốc huỷ — R-VC-COST-4 và ngày huỷ mặc định của điều chỉnh (tien-xe-repo `vc_trip_cancelled_at`) cùng đọc created_at của sự kiện CANCELLED mới nhất", () => {
  const sql4 = one("R-VC-COST-4").sql.replace(/\s+/g, " ");
  assert.match(sql4, /SELECT e\.id, e\.created_at FROM vc_trip_event e WHERE e\.trip_id = t\.id AND e\.kind = 'CANCELLED' ORDER BY e\.created_at DESC LIMIT 1/);
  const repo = readFileSync(new URL("./modules/van-chuyen/tien-xe-repo.ts", import.meta.url), "utf8");
  assert.match(repo, /"vc_trip_cancelled_at", "SELECT created_at FROM vc_trip_event WHERE trip_id = \?1 AND kind = 'CANCELLED' ORDER BY created_at DESC LIMIT 1"/);
});

test("R-VC-COST-8 (ADR-0095 Q5b, warn): phí huỷ muộn của nhà xe cũ bị lô lệnh ĐẢO TỰ ĐỘNG mà chưa ghi lại cho cùng nhà xe → 1; ghi lại sau đó → 0; đảo TAY → 0", () => {
  const c = one("R-VC-COST-8");
  assert.equal(c.level, "warn");
  const db = tho();
  const L = (h: number) => `2026-09-21T${String(h).padStart(2, "0")}:00:00.000Z`;
  const t = chuyenTho(db, { carrier: "p-cty" });
  const s = cpTho(db, { trip: t, kind: "SNAPSHOT", amount: 1_200_000, at: L(1) });
  cpTho(db, { trip: t, kind: "REVERSAL", amount: -1_200_000, reverses: s, at: L(2) });
  const ph = cpTho(db, { trip: t, kind: "ADJUSTMENT", amount: 300_000, reason: "CPX_HUY_MUON", at: L(3), tay: true });
  assert.equal(violations(db, c), 0, "phí huỷ còn hiệu lực");
  cpTho(db, { trip: t, kind: "REVERSAL", amount: -300_000, reverses: ph, reason: "CPX_DOI_CHUYEN", at: L(4) }); // dấu lệnh ≠ id dòng ⇒ đảo do lô lệnh
  assert.equal(violations(db, c), 1, "đảo tự động, chưa ghi lại");
  cpTho(db, { trip: t, kind: "ADJUSTMENT", amount: 300_000, reason: "CPX_HUY_MUON", at: L(5), tay: true });
  assert.equal(violations(db, c), 0, "Kế toán đã ghi lại phí huỷ cho cùng nhà xe");
  const t2 = chuyenTho(db, { carrier: "p-cty" });
  const s2 = cpTho(db, { trip: t2, kind: "SNAPSHOT", amount: 1_000_000, at: L(1) });
  cpTho(db, { trip: t2, kind: "REVERSAL", amount: -1_000_000, reverses: s2, at: L(2) });
  const ph2 = cpTho(db, { trip: t2, kind: "ADJUSTMENT", amount: 200_000, reason: "CPX_HUY_MUON", at: L(3), tay: true });
  cpTho(db, { trip: t2, kind: "REVERSAL", amount: -200_000, reverses: ph2, reason: "CPX_NHAP_SAI", at: L(4), tay: true }); // đảo TAY: dấu lệnh = id dòng
  assert.equal(violations(db, c), 0, "Kế toán tự đảo (nhập sai) — không cảnh báo");
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0055 VK2-A hệ quả 10 (kế hoạch Đợt 3 Task 8): R-VC-21 — chuyến chưa kết thúc chồng khung bận còn hiệu lực của xe (warn, lưới thứ hai của trigger).
// ---------------------------------------------------------------------------------------------------------------------
test("R-VC-21 (ADR-0055 hệ quả 10): chuyến chưa huỷ, CHƯA kết thúc chồng khung bận còn hiệu lực của xe → đếm (warn); chuyến đã kết thúc / khung đã rút / khung DRIVER → không đếm", () => {
  const c = one("R-VC-21");
  assert.equal(c.level, "warn");
  const db = tho(); // trigger vc_trip* đã thả — giả "lọt lưới" của vc_trip_unavailable_ins / _upd
  const goc = Math.floor(NOW_MS / 60_000) * 60_000 + 24 * H;
  const khung = (id: string, tu: number, den: number, o: { subject?: string; xe?: string | null; taiXe?: string | null; lyDo?: string } = {}) =>
    db.prepare(`INSERT INTO vc_unavailability (id, subject, vehicle_id, driver_party_id, start_ms, end_ms, start_at, end_at, reason_code, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(id, o.subject ?? "VEHICLE", o.xe === undefined ? "xe-1" : o.xe, o.taiXe ?? null, tu, den, isoMs(tu), isoMs(den), o.lyDo ?? "BAN_XE_BAO_DUONG", T1, T1);
  khung("kb-1", goc + 8 * H, goc + 17 * H);
  chuyenTho(db, { tu: goc + 18 * H, den: goc + 19 * H });
  chuyenTho(db, { tu: goc + 17 * H, den: goc + 18 * H }); // chạm mép — nửa mở
  assert.equal(violations(db, c), 0, "chuyến ngoài khung / chạm mép");
  const b = chuyenTho(db, { tu: goc + 9 * H, den: goc + 10 * H });
  assert.equal(violations(db, c), 1, "chuyến PLANNED lọt vào khung");
  chuyenTho(db, { tu: goc + 11 * H, den: goc + 12 * H, status: "ENDED", departed: goc + 11 * H, ended: goc + 12 * H });
  const huy = chuyenTho(db, { tu: goc + 13 * H, den: goc + 14 * H });
  db.prepare("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC' WHERE id = ?").run(huy);
  assert.equal(violations(db, c), 1, "chuyến đã kết thúc / đã huỷ không đếm");
  // Khung DRIVER (ADR-0053 D9 — 0092 đã mở, lý do gieo BTX_*) không khớp theo xe.
  khung("kb-tx", goc + 8 * H, goc + 17 * H, { subject: "DRIVER", xe: null, taiXe: "p-cty", lyDo: "BTX_OM" });
  assert.equal(violations(db, c), 1, "khung DRIVER không đếm");
  db.prepare("UPDATE vc_unavailability SET withdrawn_at = ?, withdrawn_by = 's', version = 2, updated_at = ?, updated_by = 's' WHERE id = 'kb-1'").run(T2, T2);
  assert.equal(violations(db, c), 0, "khung đã rút");
  assert.ok(b);
});

// ---------------------------------------------------------------------------------------------------------------------
// Vận chuyển Đợt 5 (ADR-0052 D5 — kế hoạch Task 7): lưới thứ hai cho báo huỷ (R-VC-22), điểm thêm khi chạy (R-VC-23), cập nhật điểm khi xe chạy (R-VC-24).
// ---------------------------------------------------------------------------------------------------------------------
const diemThemTho = (db: DatabaseSync, trip: string, o: { id?: string; them?: number; luc?: string } = {}): string => {
  const id = o.id ?? `st-${++soVc}`;
  db.prepare(`INSERT INTO vc_trip_stop (id, trip_id, seq, kind, location_id, place_key, added_while_running, created_at, updated_at) VALUES (?, ?, ?, 'PICKUP', 'loc-x', 'L:loc-x', ?, ?, ?)`)
    .run(id, trip, (soVc % 400) + 1, o.them ?? 0, o.luc ?? T1, o.luc ?? T1);
  return id;
};
test("R-VC-22 (Đợt 5 D5.2): cờ báo huỷ có sự kiện cùng suất, cùng lúc, đặt khi suất còn chờ → 0; cờ không sự kiện / đặt SAU khi suất đã có kết quả → vi phạm (fail)", () => {
  const c = one("R-VC-22");
  assert.equal(c.level, "fail");
  const db = tho();
  const t = chuyenTho(db, { status: "RUNNING", departed: NOW_MS });
  const datCo = (a: string, luc: string) =>
    db.prepare("UPDATE vc_trip_allocation SET office_cancel_at = ?, office_cancel_by = 's-admin', office_cancel_reason_code = 'BAO_HUY_KHONG_DI' WHERE id = ?").run(luc, a);
  const tot = suatTho(db, { trip: t });
  suKienTho(db, { trip: t, kind: "ALLOCATION_OFFICE_CANCELLED", alloc: tot, ghi: T3, nhatKy: null });
  datCo(tot, T3);
  // Báo nhầm: tài xế vẫn "Đã đón" SAU khi văn phòng báo huỷ — hợp lệ.
  suKienTho(db, { trip: t, kind: "PASSENGER_BOARDED", alloc: tot, ghi: T4, nhatKy: null });
  db.prepare("UPDATE vc_trip_allocation SET status = 'BOARDED' WHERE id = ?").run(tot);
  assert.equal(violations(db, c), 0, "báo huỷ khi còn chờ, đón sau → sạch");
  const khongSuKien = suatTho(db, { trip: t });
  datCo(khongSuKien, T3);
  assert.equal(violations(db, c), 1, "cờ không có sự kiện ALLOCATION_OFFICE_CANCELLED của đúng suất");
  const daDon = suatTho(db, { trip: t, status: "BOARDED" });
  suKienTho(db, { trip: t, kind: "PASSENGER_BOARDED", alloc: daDon, ghi: T2, nhatKy: null });
  suKienTho(db, { trip: t, kind: "ALLOCATION_OFFICE_CANCELLED", alloc: daDon, ghi: T3, nhatKy: null });
  datCo(daDon, T3);
  assert.equal(violations(db, c), 2, "cờ đặt SAU khi suất đã đón");
});
test("R-VC-23 (Đợt 5 D5.1): điểm mang cờ 'thêm khi xe chạy' trên chuyến đã xuất bến, tạo sau xuất bến → 0; chuyến chưa xuất bến / tạo trước xuất bến → vi phạm (fail)", () => {
  const c = one("R-VC-23");
  assert.equal(c.level, "fail");
  const db = tho();
  const chay = chuyenTho(db, { status: "RUNNING", departed: Date.parse(T2) });
  diemThemTho(db, chay, { them: 1, luc: T3 });
  diemThemTho(db, chay, { them: 0, luc: T1 });
  assert.equal(violations(db, c), 0);
  const chua = chuyenTho(db);
  diemThemTho(db, chua, { them: 1, luc: T3 });
  assert.equal(violations(db, c), 1, "chuyến chưa từng xuất bến");
  diemThemTho(db, chay, { them: 1, luc: T1 });
  assert.equal(violations(db, c), 2, "điểm tạo trước giờ xuất bến");
});
test("R-VC-24 (Đợt 5 D5.3a): suất đóng STOP_CHANGED sau xuất bến có suất mở lại cùng chặng, cùng người, cùng dấu lệnh → 0; không mở lại / khác người → vi phạm (fail); trước xuất bến không xét", () => {
  const c = one("R-VC-24");
  assert.equal(c.level, "fail");
  const db = tho();
  const t = chuyenTho(db, { status: "RUNNING", departed: Date.parse(T2) });
  const cmd = "d0000000-0000-4000-8000-000000000001";
  const dong = (o: { leg: string; key: string | null; den: string; cmd: string | null }) => {
    const a = suatTho(db, { trip: t, leg: o.leg, key: o.key, tu: T1, den: o.den });
    db.prepare("UPDATE vc_trip_allocation SET close_reason = 'STOP_CHANGED', closed_cmd_id = ? WHERE id = ?").run(o.cmd, a);
    return a;
  };
  const mo = (o: { leg: string; key: string | null; cmd: string }) => {
    const a = suatTho(db, { trip: t, leg: o.leg, key: o.key, tu: T3 });
    db.prepare("UPDATE vc_trip_allocation SET opened_cmd_id = ?, added_after_departure = 1 WHERE id = ?").run(o.cmd, a);
  };
  dong({ leg: "leg-1", key: "pk-1", den: T3, cmd });
  mo({ leg: "leg-1", key: "pk-1", cmd });
  dong({ leg: "leg-1", key: null, den: T3, cmd });
  mo({ leg: "leg-1", key: null, cmd });
  dong({ leg: "leg-2", key: "pk-9", den: T1, cmd: null }); // đóng TRƯỚC xuất bến (lô chuyến chưa chạy) — không xét
  assert.equal(violations(db, c), 0);
  dong({ leg: "leg-3", key: "pk-3", den: T3, cmd: "d0000000-0000-4000-8000-000000000002" });
  assert.equal(violations(db, c), 1, "đóng khi xe chạy mà không mở lại");
  dong({ leg: "leg-4", key: "pk-4", den: T3, cmd: "d0000000-0000-4000-8000-000000000003" });
  mo({ leg: "leg-4", key: "pk-khac", cmd: "d0000000-0000-4000-8000-000000000003" });
  assert.equal(violations(db, c), 2, "mở lại người khác");
});

// ---------------------------------------------------------------------------------------------------------------------
// Vận chuyển Đợt 7 (ADR-0056 VK3-A — kế hoạch Task 6): R-VC-25 — chuyến đang chạy / đã chạy trái cam kết xe riêng / số chỗ tối thiểu mà không có phá lệ (warn).
// ---------------------------------------------------------------------------------------------------------------------
test("R-VC-25 (Đợt 7 VK3-A): chuyến đã xuất bến trái cam kết xe riêng / số chỗ mà KHÔNG phá lệ → đếm (warn); có phá lệ / suất CREW / suất đã đóng trước xuất bến / chuyến chưa chạy → không đếm", () => {
  const c = one("R-VC-25");
  assert.equal(c.level, "warn");
  const db = tho();
  const batCamKet = (leg: string, xeRieng: number, choToiThieu: number | null) =>
    db.prepare("UPDATE ord_transfer_leg SET exclusive_vehicle = ?, min_vehicle_seats = ? WHERE id = ?").run(xeRieng, choToiThieu, leg);
  const chup = (trip: string, soCho: number, ketQua = "DAT") =>
    db.prepare(`INSERT INTO vc_trip_departure_check (id, trip_id, cmd_id, policy_id, ket_qua, vehicle_id, plate_number, passenger_capacity, owner_party_id, driver_party_id,
        rest_minutes_used, checked_at, created_at, updated_at) VALUES (?, ?, ?, 'pol', ?, 'xe-1', '51A-12345', ?, 'p-cty', 'p-cty', 0, ?, ?, ?)`)
      .run(`ck-${++soVc}`, trip, "c".repeat(36), ketQua, soCho, T2, T2, T2);
  const phaLe = (trip: string) =>
    db.prepare("UPDATE vc_trip SET commitment_override_reason_code = 'PHA_LE_SU_CO', commitment_override_key = 'xe:xe-1|x:XR:1:-' WHERE id = ?").run(trip);
  const dep = Date.parse(T3);

  // (a) xe riêng có suất khách của đơn KHÁC trên cùng chuyến.
  const a = donTho(db, { ten: 1 });
  const b = donTho(db, { ten: 1 });
  const t1 = chuyenTho(db, { status: "RUNNING", departed: dep });
  chup(t1, 16);
  suatTho(db, { trip: t1, leg: a.leg, key: a.khach[0]! });
  batCamKet(a.leg, 1, null);
  assert.equal(violations(db, c), 0, "xe riêng một mình trên chuyến");
  suatTho(db, { trip: t1, leg: a.leg, key: "pk-cung-don" });
  assert.equal(violations(db, c), 0, "suất khác của CHÍNH đơn đó không tính");
  suatTho(db, { trip: t1, kind: "CREW" });
  assert.equal(violations(db, c), 0, "suất CREW (tài xế / phụ xe) không tính là khách đơn khác");
  suatTho(db, { trip: t1, leg: b.leg, key: b.khach[0]!, tu: T1, den: T2 }); // đã đóng TRƯỚC xuất bến
  assert.equal(violations(db, c), 0, "suất đơn khác đã đóng trước xuất bến không tính");
  suatTho(db, { trip: t1, leg: b.leg, key: b.khach[0]! });
  assert.equal(violations(db, c), 1, "đơn khác ghép vào xe riêng, không phá lệ");
  phaLe(t1);
  assert.equal(violations(db, c), 0, "có phá lệ cam kết thì sạch");

  // (b) số chỗ tối thiểu lớn hơn số chỗ trong bản chụp xuất bến.
  const d = donTho(db, { ten: 1 });
  const t2 = chuyenTho(db, { status: "ENDED", departed: dep, ended: dep + H });
  chup(t2, 7, "KHONG_DAT"); // lần kiểm KHÔNG ĐẠT không phải bản chụp xuất bến
  chup(t2, 16);
  suatTho(db, { trip: t2, leg: d.leg, key: d.khach[0]! });
  batCamKet(d.leg, 0, 16);
  assert.equal(violations(db, c), 0, "đủ chỗ (16 ≥ 16)");
  batCamKet(d.leg, 0, 17);
  assert.equal(violations(db, c), 1, "cần 17 chỗ, xe chụp 16");
  // Chuyến chưa chạy không xét (cổng xuất bến lo).
  const e = donTho(db, { ten: 1 });
  const t3 = chuyenTho(db);
  suatTho(db, { trip: t3, leg: e.leg, key: e.khach[0]! });
  batCamKet(e.leg, 0, 100);
  assert.equal(violations(db, c), 1, "chuyến PLANNED không đếm");
});

// ADR-0096 Đ1.5 (gói A1 — 0084): R-VC-THU-TU — chuyến ĐANG CHẠY có suất mở CHỜ LÊN mà điểm trả đứng trước / bằng số điểm đón (fail; lưới thứ hai của đường đổi thứ
// tự khi đang chạy — không trigger theo dòng, Đ1.6). Chuyến kế hoạch vi phạm = "đang bị giữ" hợp lệ, không đếm.
test("R-VC-THU-TU (ADR-0096 Đ1.5): chuyến đang chạy, khách chờ lên, điểm trả ≤ điểm đón → đếm (fail); đúng thứ tự / đã lên xe / suất đóng / chuyến kế hoạch → không", () => {
  const c = one("R-VC-THU-TU");
  assert.equal(c.level, "fail");
  const db = tho();
  const diem = (trip: string, kind: string, seq: number) => {
    const id = `st-${++soVc}`;
    db.prepare("INSERT INTO vc_trip_stop (id, trip_id, seq, kind, location_id, place_key, created_at, updated_at) VALUES (?, ?, ?, ?, 'loc-x', 'L:loc-x', ?, ?)").run(id, trip, seq, kind, T1, T1);
    return id;
  };
  const chay = chuyenTho(db, { status: "RUNNING", departed: NOW_MS });
  const don = diem(chay, "PICKUP", 1);
  const tra = diem(chay, "DROPOFF", 2);
  suatTho(db, { trip: chay, board: don, alight: tra });
  assert.equal(violations(db, c), 0, "đúng thứ tự");
  const don2 = diem(chay, "PICKUP", 3);
  suatTho(db, { trip: chay, board: don2, alight: tra, status: "BOARDED" });
  suatTho(db, { trip: chay, board: don2, alight: tra, den: T2 });
  assert.equal(violations(db, c), 0, "đã lên xe / suất đã đóng: không xét");
  suatTho(db, { trip: chay, board: don2, alight: tra });
  assert.equal(violations(db, c), 1, "khách chờ lên ở điểm 3 xuống ở điểm 2");
  const bang = diem(chay, "DROPOFF", 3);
  suatTho(db, { trip: chay, board: don2, alight: bang });
  assert.equal(violations(db, c), 2, "bằng số cũng là vi phạm");
  const keHoach = chuyenTho(db);
  suatTho(db, { trip: keHoach, board: diem(keHoach, "PICKUP", 2), alight: diem(keHoach, "DROPOFF", 1) });
  assert.equal(violations(db, c), 2, "chuyến kế hoạch: đang bị giữ, không đếm");
});

// ADR-0097 "Hệ quả" (gói A1 — 0085): R-VC-SUA-1 — lưới thứ hai của lô điều chỉnh (đóng REMOVED + suất thay thế trỏ về + bản chốt) và lô thu hồi xuất bến
// (chỉ khi chưa có tiến độ sau DEPARTED cuối). Dữ liệu thô (trigger đã gỡ) để dựng được cả ca hỏng.
test("R-VC-SUA-1 (ADR-0097): điều chỉnh đủ suất thay thế + bản chốt → 0; thiếu / thừa / khác điểm / thiếu bản chốt / suất trỏ lạ / thu hồi sau tiến độ → đếm (fail)", () => {
  const c = one("R-VC-SUA-1");
  assert.equal(c.level, "fail");
  const db = tho();
  const chay = chuyenTho(db, { status: "RUNNING", departed: NOW_MS });
  const dieuChinh = (o: { key?: string | null; moSo?: number; khacDiem?: boolean; chot?: boolean } = {}) => {
    const key = o.key === undefined ? `pk-${++soVc}` : o.key;
    const cu = suatTho(db, { trip: chay, key, status: "BOARDED" });
    const cmd = suKienTho(db, { trip: chay, kind: "CORRECTION", alloc: cu, nhatKy: "trip_allocation_corrected" });
    db.prepare("UPDATE vc_trip_allocation SET valid_to_at = ?, close_reason = 'REMOVED', closed_cmd_id = ? WHERE id = ?").run(T2, cmd, cu);
    for (let i = 0; i < (o.moSo ?? 1); i++) {
      const moi = `al-${++soVc}`;
      db.prepare(`INSERT INTO vc_trip_allocation (id, trip_id, kind, leg_id, passenger_key, board_stop_id, status, valid_from_at, added_after_departure, opened_cmd_id, corrects_allocation_id,
          created_at, updated_at) SELECT ?, trip_id, kind, leg_id, passenger_key, CASE WHEN ? THEN 'st-khac' ELSE board_stop_id END, 'NO_SHOW', ?, 1, ?, id, ?, ? FROM vc_trip_allocation WHERE id = ?`)
        .run(moi, o.khacDiem ? 1 : 0, T2, cmd, T2, T2, cu);
      if (o.chot !== false && key !== null) {
        db.prepare("INSERT INTO vc_trip_manifest (id, trip_id, check_id, allocation_id, passenger_row_id, added_after_departure, created_at, updated_at) VALUES (?, ?, NULL, ?, 'row-1', 1, ?, ?)")
          .run(`mf-${++soVc}`, chay, moi, T2, T2);
      }
    }
  };
  dieuChinh();
  dieuChinh({ key: null }); // suất chưa tên: không cần bản chốt
  assert.equal(violations(db, c), 0, "lô điều chỉnh đúng hình");
  dieuChinh({ moSo: 0 });
  assert.equal(violations(db, c), 1, "đóng mà không mở suất thay thế");
  dieuChinh({ key: null, moSo: 2 });
  assert.equal(violations(db, c), 2, "hai suất thay thế");
  dieuChinh({ khacDiem: true });
  assert.equal(violations(db, c), 3, "suất thay thế khác điểm lên");
  dieuChinh({ chot: false });
  assert.equal(violations(db, c), 4, "suất có tên thiếu bản chốt thêm sau xuất bến");
  const la = suatTho(db, { trip: chay, key: "pk-9" });
  db.prepare("UPDATE vc_trip_allocation SET corrects_allocation_id = ? WHERE id = ?").run(la, suatTho(db, { trip: chay, key: "pk-8" }));
  assert.equal(violations(db, c), 5, "suất trỏ corrects mà không do lô CORRECTION mở");
  // Thu hồi xuất bến: ngay sau DEPARTED (kể cả lần thứ hai) → không đếm; có STOP_ARRIVED xen giữa → đếm; không có DEPARTED trước → đếm.
  const t2 = chuyenTho(db, { status: "PLANNED" });
  suKienTho(db, { trip: t2, kind: "ALLOCATED" });
  suKienTho(db, { trip: t2, kind: "DEPARTED", nhatKy: "trip_departed" });
  suKienTho(db, { trip: t2, kind: "DEPARTURE_REVOKED", nhatKy: "trip_departure_revoked" });
  suKienTho(db, { trip: t2, kind: "DEPARTED", nhatKy: "trip_departed" });
  suKienTho(db, { trip: t2, kind: "DEPARTURE_REVOKED", nhatKy: "trip_departure_revoked" });
  assert.equal(violations(db, c), 5, "thu hồi hai lần, mỗi lần ngay sau xuất bến: hợp lệ");
  suKienTho(db, { trip: t2, kind: "DEPARTED", nhatKy: "trip_departed" });
  suKienTho(db, { trip: t2, kind: "STOP_ARRIVED", nhatKy: "trip_stop_arrived" });
  suKienTho(db, { trip: t2, kind: "DEPARTURE_REVOKED", nhatKy: "trip_departure_revoked" });
  assert.equal(violations(db, c), 6, "thu hồi sau khi đã có tiến độ");
  suKienTho(db, { trip: chuyenTho(db), kind: "DEPARTURE_REVOKED", nhatKy: "trip_departure_revoked" });
  assert.equal(violations(db, c), 7, "thu hồi không có xuất bến trước");
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0053 D8, D9 (kế hoạch A4 T11): lưới thứ hai của trigger Từ chối (tc82_, tc83_), khung bận tài xế (B9.2, B9.3) và hạn theo cặp (D8.1) — R-VC-26…30.
// ---------------------------------------------------------------------------------------------------------------------
const dongLaiTho = (db: DatabaseSync, o: { trip: string; party: string; ly?: "REFUSED" | "REASSIGNED"; by?: string | null; luc?: string }) =>
  db.prepare(`INSERT INTO vc_trip_driver (id, trip_id, driver_party_id, valid_from_at, valid_to_at, close_reason, refuse_reason_code, closed_by_party_id, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(`dr-${++soVc}`, o.trip, o.party, T1, o.luc ?? T2, o.ly ?? "REFUSED", (o.ly ?? "REFUSED") === "REFUSED" ? "TCC_BAN_LICH_KHAC" : null,
    o.by === undefined ? o.party : o.by, T1, T2);
const hanTho = (db: DatabaseSync, trip: string, party: string, han = NOW_MS) =>
  db.prepare(`INSERT INTO vc_refuse_deadline (trip_id, driver_party_id, deadline_ms, lead_minutes, created_at, updated_at) VALUES (?, ?, ?, 720, ?, ?)`).run(trip, party, han, T1, T1);

test("R-VC-26 (ADR-0053 B8.2): dòng lái REFUSED mà người đóng ≠ chính tài xế → vi phạm (fail); REFUSED đúng người / REASSIGNED → không đếm", () => {
  const c = one("R-VC-26");
  assert.equal(c.level, "fail");
  const db = tho();
  dongLaiTho(db, { trip: chuyenTho(db), party: "p-dong" });
  dongLaiTho(db, { trip: chuyenTho(db), party: "p-dong", ly: "REASSIGNED", by: null });
  assert.equal(violations(db, c), 0);
  dongLaiTho(db, { trip: chuyenTho(db), party: "p-dong", by: "p-khac" });
  assert.equal(violations(db, c), 1, "người khác đóng thay");
  dongLaiTho(db, { trip: chuyenTho(db), party: "p-dong", by: null });
  assert.equal(violations(db, c), 2, "REFUSED không có người đóng");
});

test("R-VC-27 (ADR-0053 B8.3): REFUSED ghi lúc/sau giờ xuất bến thật của chuyến → vi phạm (fail); trước xuất bến / chuyến chưa chạy → không đếm", () => {
  const c = one("R-VC-27");
  assert.equal(c.level, "fail");
  const db = tho();
  const xb = Date.parse(T3);
  dongLaiTho(db, { trip: chuyenTho(db, { status: "RUNNING", departed: xb }), party: "p-dong", luc: T2 });
  dongLaiTho(db, { trip: chuyenTho(db), party: "p-dong", luc: T4 });
  assert.equal(violations(db, c), 0);
  dongLaiTho(db, { trip: chuyenTho(db, { status: "RUNNING", departed: xb, xe: "xe-2" }), party: "p-dong", luc: T4 }); // một xe chỉ một chuyến đang chạy
  assert.equal(violations(db, c), 1, "từ chối sau khi xe đã lăn bánh");
  dongLaiTho(db, { trip: chuyenTho(db, { status: "ENDED", departed: xb, ended: xb + H }), party: "p-dong", luc: T3 });
  assert.equal(violations(db, c), 2, "đúng giờ xuất bến cũng tính");
});

test("R-VC-28 (ADR-0053 B9.2, B9.3): khung bận DRIVER còn hiệu lực chồng chuyến chưa kết thúc đang xếp CHO NGƯỜI ĐÓ → đếm (warn); người khác / khung rút / chuyến xong → không", () => {
  const c = one("R-VC-28");
  assert.equal(c.level, "warn");
  const db = tho();
  const goc = Math.floor(NOW_MS / 60_000) * 60_000 + 24 * H;
  db.prepare(`INSERT INTO vc_unavailability (id, subject, vehicle_id, driver_party_id, start_ms, end_ms, start_at, end_at, reason_code, created_at, updated_at)
    VALUES ('kb-d', 'DRIVER', NULL, 'p-dong', ?, ?, ?, ?, 'BTX_OM', ?, ?)`).run(goc + 8 * H, goc + 12 * H, isoMs(goc + 8 * H), isoMs(goc + 12 * H), T1, T1);
  laiTho(db, chuyenTho(db, { tu: goc + 9 * H, den: goc + 10 * H }), "p-khac");
  laiTho(db, chuyenTho(db, { tu: goc + 12 * H, den: goc + 13 * H }), "p-dong"); // chạm mép — nửa mở
  laiTho(db, chuyenTho(db, { tu: goc + 9 * H, den: goc + 10 * H, status: "ENDED", departed: goc + 9 * H, ended: goc + 10 * H }), "p-dong");
  dongLaiTho(db, { trip: chuyenTho(db, { tu: goc + 10 * H, den: goc + 11 * H }), party: "p-dong" }); // đã từ chối — dòng đóng
  assert.equal(violations(db, c), 0);
  laiTho(db, chuyenTho(db, { tu: goc + 11 * H, den: goc + 13 * H }), "p-dong");
  assert.equal(violations(db, c), 1, "chuyến đang xếp cho người bận");
  db.prepare("UPDATE vc_unavailability SET withdrawn_at = ?, withdrawn_by = 's', version = 2, updated_at = ?, updated_by = 's' WHERE id = 'kb-d'").run(T2, T2);
  assert.equal(violations(db, c), 0, "khung đã rút");
});

test("R-VC-29 (ADR-0053 D8.1): dòng lái ĐANG MỞ thiếu dòng hạn của cặp (tài xế, chuyến) → vi phạm (fail); dòng đóng không xét", () => {
  const c = one("R-VC-29");
  assert.equal(c.level, "fail");
  const db = tho();
  const t = chuyenTho(db);
  laiTho(db, t, "p-dong");
  hanTho(db, t, "p-dong");
  dongLaiTho(db, { trip: chuyenTho(db), party: "p-dong", ly: "REASSIGNED", by: null });
  assert.equal(violations(db, c), 0);
  const t2 = chuyenTho(db);
  laiTho(db, t2, "p-dong");
  hanTho(db, t2, "p-khac"); // hạn của NGƯỜI KHÁC không tính
  assert.equal(violations(db, c), 1);
});

test("R-VC-30 (ADR-0053 D8, cảnh báo): chuyến chưa chạy xuất bến trong 48 giờ tới mà chưa có tài xế → đếm (warn); có tài xế / ngoài 48 giờ / đã qua giờ / đã huỷ → không", () => {
  const c = one("R-VC-30");
  assert.equal(c.level, "warn");
  const db = tho();
  laiTho(db, chuyenTho(db, { tu: NOW_MS + 3 * H }), "p-dong");
  chuyenTho(db, { tu: NOW_MS + 50 * H });
  chuyenTho(db, { tu: NOW_MS - 2 * H });
  const huy = chuyenTho(db, { tu: NOW_MS + 5 * H });
  db.prepare("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC' WHERE id = ?").run(huy);
  assert.equal(violations(db, c), 0);
  dongLaiTho(db, { trip: chuyenTho(db, { tu: NOW_MS + 20 * H }), party: "p-dong" });
  assert.equal(violations(db, c), 1, "tài xế đã từ chối, chưa xếp người khác");
});

// Chuyển khách giữa hai xe (ADR-0111, ADR-0052 D4 / D5c — gói A5 T11; mã do điều phối cấp — ĐỔI từ R-VC-26…30 thành R-VC-31…35 khi nhập nền A4, vì A4 đã dùng R-VC-26…30): lưới THỨ HAI sau trigger của 0093 (cân đóng = mở
// không có trigger theo dòng — R-VC-31 là lưới duy nhất, "phát hiện, không chặn"). Dựng thô: gỡ thêm trigger của bảng vc_transfer_*. Mọi tên / số GIẢ.
// ---------------------------------------------------------------------------------------------------------------------
function thoCk(): DatabaseSync {
  const db = tho();
  for (const t of db.prepare("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name LIKE 'vc\\_transfer%' ESCAPE '\\'").all() as { name: string }[]) {
    db.exec(`DROP TRIGGER ${t.name}`);
  }
  return db;
}
const uuidTho = (dau: string, n: number) => `${dau}0000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** Đề nghị thô đúng các CHECK của bảng: cột quyết định theo trạng thái; `cmd` = dấu lệnh quyết / đóng. */
function deNghiTho(db: DatabaseSync, o: { from: string; to: string; scope?: "STOP" | "ONBOARD"; stop?: string; status?: string; mode?: "MAY" | "NGUOI"; cmd?: string }): { id: string; cmd: string } {
  const n = ++soVc;
  const id = uuidTho("f", n);
  const cmd = o.cmd ?? uuidTho("c", n);
  const status = o.status ?? "PENDING";
  const scope = o.scope ?? "STOP";
  const quyet = ["CONFIRMED", "ESCALATED", "DECLINED", "REJECTED"].includes(status);
  const mode = status === "CONFIRMED" ? (o.mode ?? "MAY") : null;
  db.prepare(`INSERT INTO vc_transfer_request (id, from_trip_id, to_trip_id, scope, from_stop_id, meet_place_text, pax_count, proposed_by_party_id, proposed_by_staff_id, proposed_at,
      status, decided_mode, decided_by, decided_at, decided_cmd_id, decided_by_party_id, closed_cmd_id, policy_id, decline_reason_code, override_reason_code, reject_reason_code,
      request_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, 2, 'pty-xa', 's-an', ?, ?, ?, ?, ?, ?, ?, ?, 'pol', ?, ?, ?, ?, ?, ?)`)
    .run(id, o.from, o.to, scope, scope === "STOP" ? (o.stop ?? "st-x") : null, scope === "ONBOARD" ? "Cây xăng" : null, T1, status, mode, quyet ? "s-admin" : null,
      quyet ? T2 : null, quyet ? cmd : null, quyet ? "pty-xa" : null, ["PENDING", "ESCALATED"].includes(status) ? null : cmd,
      status === "DECLINED" ? "TU_CHOI_DAY_CHO" : null, mode === "NGUOI" ? "PHA_LE_SU_CO" : null, status === "REJECTED" ? "TU_CHOI_KHAC" : null, `r${id.slice(1)}`, T1, T1);
  return { id, cmd };
}
const kiemTho = (db: DatabaseSync, o: { transfer: string; cmd: string; rule: string; tier: string; ketQua: string }) =>
  db.prepare(`INSERT INTO vc_transfer_check (id, transfer_id, cmd_id, rule_code, rule_tier, ket_qua, gia_tri, gioi_han, policy_row_id, checked_at, created_at, created_by, updated_at, updated_by)
      VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, 'pol', ?, ?, 's-an', ?, 's-an')`).run(`kt-${++soVc}`, o.transfer, o.cmd, o.rule, o.tier, o.ketQua, T2, T2, T2);
/** Suất nguồn đóng vì chuyển (TRANSFERRED + closed_transfer_id — CHECK của 0093 đòi hai cột đi cùng). */
const dongChuyenTho = (db: DatabaseSync, trip: string, r: string) => {
  const a = suatTho(db, { trip });
  db.prepare("UPDATE vc_trip_allocation SET valid_to_at = ?, close_reason = 'TRANSFERRED', closed_transfer_id = ? WHERE id = ?").run(T2, r, a);
  return a;
};
const moChuyenTho = (db: DatabaseSync, trip: string, r: string, o: { status?: string; board?: string } = {}) => {
  const a = suatTho(db, { trip, status: o.status, board: o.board });
  db.prepare("UPDATE vc_trip_allocation SET transfer_id = ? WHERE id = ?").run(r, a);
  return a;
};

test("R-VC-31…35: đúng năm kiểm, mức fail", () => {
  for (const code of ["R-VC-31", "R-VC-32", "R-VC-33", "R-VC-34", "R-VC-35"]) assert.equal(one(code).level, "fail", code);
});

test("R-VC-31 (Đ3 a): đề nghị CONFIRMED đóng bao nhiêu suất thì mở bấy nhiêu → 0; lệch (đóng thừa / mở thiếu) → đếm theo đề nghị; đề nghị chưa xác nhận không xét", () => {
  const c = one("R-VC-31");
  const db = thoCk();
  const a = chuyenTho(db, { status: "RUNNING", departed: NOW_MS });
  const b = chuyenTho(db, { status: "RUNNING", departed: NOW_MS, xe: "xe-2" });
  const r = deNghiTho(db, { from: a, to: b, status: "CONFIRMED" }).id;
  for (let i = 0; i < 2; i++) {
    dongChuyenTho(db, a, r);
    moChuyenTho(db, b, r);
  }
  deNghiTho(db, { from: a, to: b, status: "VOID" });
  assert.equal(violations(db, c), 0, "đóng 2 mở 2");
  dongChuyenTho(db, a, r);
  assert.equal(violations(db, c), 1, "đóng 3 mở 2");
  const r2 = deNghiTho(db, { from: a, to: b, status: "CONFIRMED" }).id;
  moChuyenTho(db, b, r2);
  assert.equal(violations(db, c), 2, "mở mà không đóng");
});

test("R-VC-32 (Đ3 a): suất TRANSFERRED / suất mở vì chuyển trỏ đề nghị CONFIRMED → 0; trỏ đề nghị chưa xác nhận → đếm", () => {
  const c = one("R-VC-32");
  const db = thoCk();
  const a = chuyenTho(db, { status: "RUNNING", departed: NOW_MS });
  const b = chuyenTho(db, { status: "RUNNING", departed: NOW_MS, xe: "xe-2" });
  const r = deNghiTho(db, { from: a, to: b, status: "CONFIRMED" }).id;
  dongChuyenTho(db, a, r);
  moChuyenTho(db, b, r);
  assert.equal(violations(db, c), 0);
  dongChuyenTho(db, a, deNghiTho(db, { from: a, to: b, status: "ESCALATED" }).id);
  assert.equal(violations(db, c), 1, "đóng TRANSFERRED theo đề nghị đang leo thang");
  moChuyenTho(db, b, deNghiTho(db, { from: a, to: b }).id);
  assert.equal(violations(db, c), 2, "mở suất theo đề nghị đang chờ");
  // (TRANSFERRED mà thiếu closed_transfer_id: CHECK của bảng chặn ngay cả khi gỡ trigger — câu kiểm vẫn phủ, phòng lần dựng lại bảng làm mất CHECK.)
});

test("R-VC-33 (Đ1 + D4): đề nghị CONFIRMED mà dòng kiểm của LẦN QUYẾT có điều kiện tầng LOI không đạt → đếm (cả MAY lẫn NGUOI); CAU_HINH không đạt / dòng của lần bấm cũ không xét", () => {
  const c = one("R-VC-33");
  const db = thoCk();
  const a = chuyenTho(db, { status: "RUNNING", departed: NOW_MS });
  const b = chuyenTho(db);
  const n1 = deNghiTho(db, { from: a, to: b, status: "CONFIRMED", mode: "NGUOI" });
  kiemTho(db, { transfer: n1.id, cmd: n1.cmd, rule: "MOC_TOI_THIEU", tier: "CAU_HINH", ketQua: "KHONG_DAT" });
  kiemTho(db, { transfer: n1.id, cmd: n1.cmd, rule: "SUC_CHUA_DICH", tier: "LOI", ketQua: "DAT" });
  kiemTho(db, { transfer: n1.id, cmd: uuidTho("b", ++soVc), rule: "GIAY_TO_DICH", tier: "LOI", ketQua: "KHONG_DAT" }); // lần Nhận cũ (đã leo thang), sau đó giấy tờ được bổ sung
  assert.equal(violations(db, c), 0, "phá lệ được điều kiện cấu hình; dòng kiểm cũ không tính");
  kiemTho(db, { transfer: n1.id, cmd: n1.cmd, rule: "GIAY_TO_DICH", tier: "LOI", ketQua: "KHONG_DAT" });
  assert.equal(violations(db, c), 1, "người duyệt vượt điều kiện tầng LOI");
  const m = deNghiTho(db, { from: a, to: b, status: "CONFIRMED", mode: "MAY" });
  kiemTho(db, { transfer: m.id, cmd: m.cmd, rule: "SUC_CHUA_DICH", tier: "LOI", ketQua: "KHONG_DAT" });
  assert.equal(violations(db, c), 2, "máy tự xác nhận khi có điều kiện LOI không đạt");
  const bac = deNghiTho(db, { from: a, to: b, status: "REJECTED" });
  kiemTho(db, { transfer: bac.id, cmd: bac.cmd, rule: "SUC_CHUA_DICH", tier: "LOI", ketQua: "KHONG_DAT" });
  assert.equal(violations(db, c), 2, "đề nghị bị bác không xét");
});

test("R-VC-34 (Đ1): tầng của dòng kiểm khớp danh mục → 0; lệch tầng / mã ngoài danh mục → đếm", () => {
  const c = one("R-VC-34");
  const db = thoCk();
  const n = deNghiTho(db, { from: chuyenTho(db, { status: "RUNNING", departed: NOW_MS }), to: chuyenTho(db), status: "ESCALATED" });
  kiemTho(db, { transfer: n.id, cmd: n.cmd, rule: "SUC_CHUA_DICH", tier: "LOI", ketQua: "DAT" });
  kiemTho(db, { transfer: n.id, cmd: n.cmd, rule: "MOC_TOI_THIEU", tier: "CAU_HINH", ketQua: "KHONG_DAT" });
  assert.equal(violations(db, c), 0);
  kiemTho(db, { transfer: n.id, cmd: n.cmd, rule: "GIAY_TO_DICH", tier: "CAU_HINH", ketQua: "KHONG_DAT" });
  assert.equal(violations(db, c), 1, "điều kiện LOI ghi thành CAU_HINH (người duyệt sẽ phá lệ được)");
  kiemTho(db, { transfer: n.id, cmd: n.cmd, rule: "MA_LA", tier: "LOI", ketQua: "DAT" });
  assert.equal(violations(db, c), 2, "mã ngoài danh mục");
});

test("R-VC-35 (MQ-09): đề nghị đang chờ / leo thang mà điểm nguồn hết PENDING, xe nhờ hết chạy, hoặc xe nhận hết PLANNED / RUNNING → đếm; đề nghị đã đóng không xét", () => {
  const c = one("R-VC-35");
  const db = thoCk();
  const a = chuyenTho(db, { status: "RUNNING", departed: NOW_MS });
  const b = chuyenTho(db);
  const d1 = diemTho(db, { trip: a });
  const d2 = diemTho(db, { trip: a, seq: 2 });
  deNghiTho(db, { from: a, to: b, stop: d1 });
  deNghiTho(db, { from: a, to: b, stop: d1, status: "ESCALATED" });
  deNghiTho(db, { from: a, to: b, scope: "ONBOARD" });
  deNghiTho(db, { from: a, to: b, stop: d2, status: "VOID" });
  db.prepare("UPDATE vc_trip_stop SET status = 'ARRIVED', arrived_at = ? WHERE id = ?").run(T2, d2);
  assert.equal(violations(db, c), 0, "đề nghị đóng ở điểm đã tới: không xét");
  db.prepare("UPDATE vc_trip_stop SET status = 'ARRIVED', arrived_at = ? WHERE id = ?").run(T2, d1);
  assert.equal(violations(db, c), 2, "hai đề nghị chờ / leo thang của điểm đã tới");
  const a2 = chuyenTho(db, { status: "ENDED", departed: NOW_MS, ended: NOW_MS + H });
  deNghiTho(db, { from: a2, to: b, scope: "ONBOARD" });
  assert.equal(violations(db, c), 3, "xe nhờ đã kết thúc");
  const b2 = chuyenTho(db);
  db.prepare("UPDATE vc_trip SET status = 'CANCELLED', cancel_reason_code = 'HUY_KHAC' WHERE id = ?").run(b2);
  deNghiTho(db, { from: a, to: b2, scope: "ONBOARD" });
  assert.equal(violations(db, c), 4, "xe nhận đã huỷ");
});

test("R-VC-16 nới N3 (ADR-0052 :72, D5c): suất chuyển theo đề nghị ONBOARD lên ở NƠI GẶP (điểm danh mục khác nơi đón của chặng) → không báo; suất thường cùng hình → vẫn báo", () => {
  const c = one("R-VC-16");
  const db = thoCk();
  const d = donTho(db, { loc: "loc-1" });
  const a = chuyenTho(db, { status: "ENDED", departed: NOW_MS, ended: NOW_MS + H });
  const b = chuyenTho(db, { status: "RUNNING", departed: NOW_MS });
  const gap = diemTho(db, { trip: b, loc: "loc-gap" });
  const r = deNghiTho(db, { from: a, to: b, scope: "ONBOARD", status: "CONFIRMED" }).id;
  db.prepare("UPDATE vc_transfer_request SET meet_place_text = NULL, meet_location_id = 'loc-gap' WHERE id = ?").run(r);
  const s = moChuyenTho(db, b, r, { status: "BOARDED", board: gap });
  db.prepare("UPDATE vc_trip_allocation SET leg_id = ? WHERE id = ?").run(d.leg, s);
  assert.equal(violations(db, c), 0, "nơi gặp của cứu hộ không phải nơi hẹn đã đổi");
  suatTho(db, { trip: b, leg: d.leg, board: gap });
  assert.equal(violations(db, c), 1, "suất không do chuyển mà lên ở điểm khác nơi đón: vẫn báo");
});

test("R-VC-SUA-1 (c) theo trigger thu hồi mới của 0093 (ADR-0111 Đ5): đề nghị chưa thành ở chuyến không là tiến độ → không đếm; xe đã nhận khách (TRANSFER_CONFIRMED ở chuyến) hoặc đã giao khách (TRANSFER_CONFIRMED trỏ chuyến) → đếm", () => {
  const c = one("R-VC-SUA-1");
  const db = thoCk();
  const t = chuyenTho(db);
  for (const kind of ["DEPARTED", "TRANSFER_SENT", "TRANSFER_ESCALATED", "TRANSFER_REJECTED", "DEPARTURE_REVOKED"]) suKienTho(db, { trip: t, kind, nhatKy: null });
  assert.equal(violations(db, c), 0, "xe nhận thu hồi xuất bến khi chỉ có đề nghị chưa thành");
  const nhan = chuyenTho(db, { xe: "xe-2" });
  for (const kind of ["DEPARTED", "TRANSFER_CONFIRMED", "DEPARTURE_REVOKED"]) suKienTho(db, { trip: nhan, kind, nhatKy: null });
  assert.equal(violations(db, c), 1, "xe nhận đã nhận khách rồi thu hồi");
  const nho = chuyenTho(db, { xe: "xe-3" });
  suKienTho(db, { trip: nho, kind: "DEPARTED", nhatKy: null });
  const xn = suKienTho(db, { trip: chuyenTho(db, { xe: "xe-4" }), kind: "TRANSFER_CONFIRMED", nhatKy: null });
  db.prepare("UPDATE vc_trip_event SET related_trip_id = ? WHERE id = ?").run(nho, xn);
  suKienTho(db, { trip: nho, kind: "DEPARTURE_REVOKED", nhatKy: null });
  assert.equal(violations(db, c), 2, "xe nhờ đã giao khách rồi thu hồi");
});

// ---------------------------------------------------------------------------------------------------------------------
// Sổ đại lý đợt 1 (đặc tả 2026-10-08 §9, kế hoạch Task 9): R-PRC-1…5, R-ORD-T1, R-ORD-T1w, R-ORD-T2, R-KY-1, R-KY-2 — lưới THỨ HAI sau trigger / CHECK của
// migration 0090. Mỗi mã có ca xanh (dữ liệu do đúng luồng sinh ra) và ca đỏ; ca đỏ hoặc gỡ ĐÚNG trigger đang chặn việc tạo vi phạm, hoặc bật tạm
// `ignore_check_constraints` (R-ORD-T2: ràng buộc nằm ở CHECK, không ở trigger), hoặc đi đường thật (tắt vai, đổi nhóm, đổi công ty chủ) — như SQL gõ tay trên D1.
// "Hôm nay" của các kiểm có hạn ngày là giờ Việt Nam: bài dùng `vnNgay` (= date('now', '+7 hours')).
// ---------------------------------------------------------------------------------------------------------------------
const SDL_MUC: [string, string][] = [
  ["R-PRC-1", "fail"], ["R-PRC-2", "fail"], ["R-PRC-3", "fail"], ["R-PRC-4", "fail"], ["R-PRC-5", "warn"],
  ["R-ORD-T1", "fail"], ["R-ORD-T1w", "warn"], ["R-ORD-T2", "fail"], ["R-KY-1", "fail"], ["R-KY-2", "fail"],
];

test("Sổ đại lý đợt 1: đủ mười kiểm, đúng mức đã chốt (chỉ R-PRC-5 và R-ORD-T1w là cảnh báo VĨNH VIỄN — không 'warn-unless-strict'); R-ORD-T1w liệt kê dòng; kiểm nào cũng có ghi chú trỏ đặc tả", () => {
  assert.deepEqual(SDL_MUC.map(([code]) => [code, one(code).level]), SDL_MUC);
  assert.equal(one("R-ORD-T1w").mode, "rows");
  for (const [code] of SDL_MUC) {
    if (code !== "R-ORD-T1w") assert.equal(one(code).mode, undefined, `${code}: kiểm đếm, không liệt kê`);
    assert.match(one(code).note ?? "", /§9/, `${code}: note trỏ đặc tả §9`);
    assert.ok(one(code).what.length > 20, `${code}: what nói rõ hỏng gì`);
  }
  // "Hôm nay" giờ VN: cùng chữ với R-PTY-6 (date('now') trần là UTC — lệch 7 giờ quanh nửa đêm).
  for (const code of ["R-PRC-2", "R-PRC-3", "R-PRC-4", "R-PRC-5"]) assert.match(one(code).sql, /date\('now', '\+7 hours'\)/, `${code}: hôm nay theo giờ Việt Nam`);
  // MỘT hằng ân hạn cho cả lỗi và cảnh báo: hai câu không thể lệch nhau về chỗ chia vùng.
  for (const code of ["R-ORD-T1", "R-ORD-T1w"]) assert.match(one(code).sql, /'\+60 minutes'/, `${code}: ân hạn 60 phút`);
});

// ---- Dựng dữ liệu chung ----
/** Hồ sơ TỔ CHỨC `id`, tuỳ chọn mang một vai (đang mở từ 2026-01-01). */
function toChucSdl(db: DatabaseSync, id: string, vai?: string): string {
  db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', ?, 1, ?, ?)").run(id, id, T1, T1);
  db.prepare("INSERT INTO pty_organization (party_id, created_at, updated_at) VALUES (?, ?, ?)").run(id, T1, T1);
  if (vai) vaiSdl(db, id, vai);
  return id;
}
function vaiSdl(db: DatabaseSync, party: string, vai: string): void {
  db.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, '2026-01-01', ?, ?)").run(`vai-${party}-${vai}`, party, vai, T1, T1);
}
/** Đóng vai đang mở (như Quản trị bấm "Kết thúc vai") — đường THẬT làm một dòng mức / điều khoản cũ mất chỗ dựa. */
const dongVaiSdl = (db: DatabaseSync, party: string, vai: string, ngay = vnNgay(-1)) =>
  db.prepare("UPDATE pty_party_role SET valid_to_date = ?, updated_at = ? WHERE party_id = ? AND role_type_code = ? AND valid_to_date IS NULL").run(ngay, T2, party, vai);
interface MucSdl { id: string; party?: string | null; role?: string | null; scope?: "SERVICE" | "GROUP" | "ALL"; catalog?: string | null; group?: string | null; tu?: string; den?: string | null; rate?: number }
function mucSdl(db: DatabaseSync, o: MucSdl): void {
  const scope = o.scope ?? "ALL";
  db.prepare(
    `INSERT INTO prc_commission_rule (id, target_party_id, target_role_code, scope, catalog_code, group_code, kind, rate_bp, per_pax_amount, valid_from_date, valid_to_date, note,
       created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, 'RATE', ?, NULL, ?, ?, NULL, ?, NULL, ?, NULL)`,
  ).run(o.id, o.party ?? null, o.role ?? null, scope, scope === "SERVICE" ? (o.catalog ?? "S1") : null, scope === "GROUP" ? (o.group ?? "TDA") : null, o.rate ?? 1000, o.tu ?? "2026-01-01", o.den ?? null, T1, T1);
}
/** Đóng dòng mức / điều khoản (đường THẬT: chỉ đặt valid_to_date, đúng trigger close_only). */
const dongDongSdl = (db: DatabaseSync, bang: "prc_commission_rule" | "prc_supply_term", id: string, den = vnNgay(-1)) =>
  db.prepare(`UPDATE ${bang} SET valid_to_date = ?, updated_at = ? WHERE id = ?`).run(den, T2, id);
interface DieuKhoanSdl { id: string; seller: string; cost?: number | null; scope?: "SERVICE" | "GROUP" | "ALL"; catalog?: string | null; group?: string | null; tu?: string; den?: string | null }
function dieuKhoanSdl(db: DatabaseSync, o: DieuKhoanSdl): void {
  const scope = o.scope ?? "SERVICE";
  const cost = o.cost ?? null;
  db.prepare(
    `INSERT INTO prc_supply_term (id, scope, catalog_code, group_code, seller_party_id, supplier_party_id, cost_rate_bp, valid_from_date, valid_to_date, note, created_at, created_by, updated_at, updated_by)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, NULL, ?, NULL)`,
  ).run(o.id, scope, scope === "SERVICE" ? (o.catalog ?? "S1") : null, scope === "GROUP" ? (o.group ?? "TDA") : null, o.seller, cost === null ? null : o.seller, cost, o.tu ?? "2026-01-01", o.den ?? null, T1, T1);
}

// ---------------------------------------------------------------------------------------------------------------------
test("R-PRC-1: hai dòng mức cùng (đối tượng, phạm vi, mã) chồng hiệu lực → vi phạm (gỡ trigger prc_commission_rule_overlap); khác đối tượng / phạm vi / mã, hoặc nối tiếp không chồng → 0", () => {
  const c = one("R-PRC-1");
  const db = build();
  const dl = toChucSdl(db, "dl-1", "TRAVEL_AGENCY");
  toChucSdl(db, "dl-2", "TRAVEL_AGENCY");
  assert.equal(violations(db, c), 0, "chưa dòng nào");
  mucSdl(db, { id: "m-1", party: "dl-1", scope: "ALL", tu: "2026-01-01", den: "2026-03-31" });
  mucSdl(db, { id: "m-2", party: "dl-1", scope: "ALL", tu: "2026-04-01" }); // nối tiếp ngay ngày sau: không chồng
  mucSdl(db, { id: "m-3", party: "dl-2", scope: "ALL" }); // đối tượng khác
  mucSdl(db, { id: "m-4", party: dl, scope: "GROUP", group: "TDA" }); // phạm vi khác
  mucSdl(db, { id: "m-5", party: dl, scope: "SERVICE", catalog: "S1" });
  mucSdl(db, { id: "m-6", party: dl, scope: "SERVICE", catalog: "S2" }); // mã khác
  mucSdl(db, { id: "m-7", role: "TAXI_DRIVER", scope: "ALL" }); // vai, không phải hồ sơ
  assert.equal(violations(db, c), 0, "ca xanh: đủ kiểu khác nhau, không cặp nào chồng");
  assert.throws(() => mucSdl(db, { id: "m-x", party: "dl-1", scope: "ALL", tu: "2026-06-01" }), /prc_overlap/, "trigger chặn trước");
  db.exec("DROP TRIGGER prc_commission_rule_overlap");
  mucSdl(db, { id: "m-x", party: "dl-1", scope: "ALL", tu: "2026-06-01" }); // chồng m-2 (mở)
  assert.equal(violations(db, c), 1, "cùng hồ sơ, cùng phạm vi ALL, chồng");
  mucSdl(db, { id: "m-y", role: "TAXI_DRIVER", scope: "ALL", tu: "2026-02-01" }); // chồng m-7 (cùng vai)
  assert.equal(violations(db, c), 2, "cùng vai, cùng phạm vi, chồng");
  mucSdl(db, { id: "m-z", party: "dl-1", scope: "SERVICE", catalog: "S1", tu: "2026-01-01", den: "2026-01-31" }); // chồng m-5 (cùng mã)
  assert.equal(violations(db, c), 3, "cùng mã dịch vụ, chồng");
});

test("R-PRC-2: dòng mức theo vai mà vai KHÔNG còn trong danh sách đang bật → vi phạm; dòng đã hết hạn (đóng) thì không tính; vai bật lại → 0", () => {
  const c = one("R-PRC-2");
  const db = build();
  mucSdl(db, { id: "m-vai", role: "TAXI_DRIVER", scope: "ALL" });
  mucSdl(db, { id: "m-vai2", role: "COLLABORATOR", scope: "ALL" });
  mucSdl(db, { id: "m-hs", party: toChucSdl(db, "dl-1", "TRAVEL_AGENCY"), scope: "ALL" }); // theo hồ sơ — không thuộc kiểm này
  assert.equal(violations(db, c), 0, "mọi vai đang bật");
  const tat = (vai: string, active: 0 | 1) => db.prepare("UPDATE prc_beneficiary_role SET active = ?, updated_at = ? WHERE role_type_code = ?").run(active, T2, vai);
  tat("TAXI_DRIVER", 0); // đường THẬT (đặc tả: tắt vai = active 0, dòng mức cũ vẫn giữ)
  assert.equal(violations(db, c), 1, "vai bị tắt, dòng mức còn hiệu lực");
  tat("COLLABORATOR", 0);
  assert.equal(violations(db, c), 2);
  dongDongSdl(db, "prc_commission_rule", "m-vai", vnNgay(0));
  assert.equal(violations(db, c), 2, "dòng đóng với ngày kết thúc = HÔM NAY vẫn còn hiệu lực hôm nay");
  dongDongSdl(db, "prc_commission_rule", "m-vai2", vnNgay(-1));
  assert.equal(violations(db, c), 1, "Kế toán đóng dòng mức (hết hạn từ hôm qua) → hết báo — bản cũ nằm lại làm lịch sử, không báo mãi");
  tat("TAXI_DRIVER", 1);
  assert.equal(violations(db, c), 0, "bật lại vai");
});

// ---- ADR-0117 lần 2 (migration 0096 + 0097): đích thứ ba của dòng mức là MỨC TA; bảng gắn loại ↔ mức theo ngày. ----
const mucTaSdl = (db: DatabaseSync, code: string, active: 0 | 1 = 1) =>
  db.prepare("INSERT INTO prc_rate_tier (code, name, name_key, active, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").run(code, code, code.toLowerCase(), active, T1, T1);
function dongMucTaSdl(db: DatabaseSync, o: { id: string; tier: string; scope?: "SERVICE" | "ALL"; tu?: string; den?: string | null }): void {
  const scope = o.scope ?? "ALL";
  db.prepare(
    `INSERT INTO prc_commission_rule (id, target_tier_code, scope, catalog_code, kind, rate_bp, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, ?, ?, ?, 'RATE', 300, ?, ?, ?, ?)`,
  ).run(o.id, o.tier, scope, scope === "SERVICE" ? "S1" : null, o.tu ?? "2026-01-01", o.den ?? null, T1, T1);
}
const ganMucSdl = (db: DatabaseSync, o: { id: string; role: string; tier: string; tu?: string; den?: string | null }) =>
  db.prepare("INSERT INTO prc_role_tier (id, role_type_code, tier_code, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(o.id, o.role, o.tier, o.tu ?? "2026-01-01", o.den ?? null, T1, T1);

test("R-PRC-1 (ADR-0117 lần 2): khoá chồng ngày có ĐÍCH MỨC — hai mức khác nhau cùng có dòng «mọi dịch vụ» → 0; cùng mức cùng phạm vi chồng → vi phạm; bảng gắn loại ↔ mức chồng ngày cùng loại → vi phạm", () => {
  const c = one("R-PRC-1");
  const db = build();
  mucTaSdl(db, "TA1");
  mucTaSdl(db, "TA2");
  dongMucTaSdl(db, { id: "u-1", tier: "TA1" });
  dongMucTaSdl(db, { id: "u-2", tier: "TA2" }); // khác mức, cùng ALL, cùng ngày: hợp lệ
  dongMucTaSdl(db, { id: "u-3", tier: "TA1", scope: "SERVICE" }); // cùng mức, khác phạm vi
  mucSdl(db, { id: "m-vai", role: "TRAVEL_AGENCY", scope: "ALL" }); // vai cùng ALL: khác loại đích
  ganMucSdl(db, { id: "g-1", role: "TRAVEL_AGENCY", tier: "TA1", tu: "2026-01-01", den: "2026-06-30" });
  ganMucSdl(db, { id: "g-2", role: "TRAVEL_AGENCY", tier: "TA2", tu: "2026-07-01" }); // đổi mức = nối tiếp
  ganMucSdl(db, { id: "g-3", role: "TAXI_DRIVER", tier: "TA1" }); // loại khác
  assert.equal(violations(db, c), 0, "ca xanh: mọi dòng đích mức / gắn khác khoá hoặc không chồng");
  db.exec("DROP TRIGGER prc_commission_rule_overlap");
  dongMucTaSdl(db, { id: "u-x", tier: "TA1", tu: "2026-05-01" }); // chồng u-1
  assert.equal(violations(db, c), 1, "cùng mức, cùng ALL, chồng");
  db.exec("DROP TRIGGER prc_role_tier_overlap");
  ganMucSdl(db, { id: "g-x", role: "TRAVEL_AGENCY", tier: "TA1", tu: "2026-08-01" }); // chồng g-2 (mở) — cùng loại, khác cả mức
  assert.equal(violations(db, c), 2, "một loại mang hai mức cùng ngày");
});

test("R-PRC-1 (ADR-0138): bảng mức TA gắn RIÊNG — một hồ sơ hai mức riêng chồng ngày (trigger bị gỡ) → vi phạm; nối tiếp / hồ sơ khác → 0", () => {
  const c = one("R-PRC-1");
  const db = build();
  mucTaSdl(db, "TA1");
  mucTaSdl(db, "TA2");
  const P = "pty-hs-rieng";
  db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Hồ Sơ Riêng', 1, ?, ?)").run(P, T1, T1);
  db.exec("DROP TRIGGER prc_party_tier_party_ok"); // bài chỉ về chồng ngày, không về loại được hưởng
  const ganRiengSdl = (id: string, tier: string, tu: string, den: string | null = null, party = P) =>
    db.prepare("INSERT INTO prc_party_tier (id, party_id, tier_code, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(id, party, tier, tu, den, T1, T1);
  ganRiengSdl("r-1", "TA1", "2026-01-01", "2026-06-30");
  ganRiengSdl("r-2", "TA2", "2026-07-01"); // nối tiếp
  assert.equal(violations(db, c), 0, "ca xanh");
  db.exec("DROP TRIGGER prc_party_tier_overlap");
  ganRiengSdl("r-x", "TA1", "2026-08-01"); // chồng r-2
  assert.equal(violations(db, c), 1, "một hồ sơ hai mức riêng cùng ngày");
});

test("R-PRC-2 (ADR-0117 lần 2): dòng đích mức trỏ mức KHÔNG TỒN TẠI → vi phạm; mức đã TẮT mà dòng còn hiệu lực → 0 (tắt mức chỉ chặn thêm mới, dòng đang áp vẫn áp); dòng đã hết hạn → 0", () => {
  const c = one("R-PRC-2");
  const db = build();
  mucTaSdl(db, "TA1");
  mucTaSdl(db, "TA2");
  dongMucTaSdl(db, { id: "u-1", tier: "TA1" });
  dongMucTaSdl(db, { id: "u-2", tier: "TA2" });
  assert.equal(violations(db, c), 0, "mọi mức đang bật");
  db.prepare("UPDATE prc_rate_tier SET active = 0, updated_at = ? WHERE code = 'TA1'").run(T2); // đường THẬT: tắt mức
  assert.equal(violations(db, c), 0, "mức đã tắt, dòng đang áp vẫn áp — không báo (N-23)");
  // Mức không tồn tại: chỉ lọt được khi gỡ trigger + tắt khoá ngoại (SQL gõ tay).
  db.exec("DROP TRIGGER prc_commission_rule_target_tier");
  db.exec("PRAGMA foreign_keys = OFF");
  dongMucTaSdl(db, { id: "u-ma", tier: "KHONG_CO", scope: "SERVICE" });
  db.exec("PRAGMA foreign_keys = ON");
  assert.equal(violations(db, c), 1, "mức không tồn tại");
  dongDongSdl(db, "prc_commission_rule", "u-ma", vnNgay(-1));
  assert.equal(violations(db, c), 0, "Kế toán đóng dòng (hết hạn từ hôm qua) → hết báo");
});

test("R-PRC-3: điều khoản cung ứng — có tỷ lệ mà người bán là công ty chủ; người bán khác mà không mang vai Nhà cung cấp; người bán khác mà không có tỷ lệ → vi phạm (đủ ba nhánh, mỗi dòng đếm MỘT lần); chỉ xét dòng còn hiệu lực", () => {
  const c = one("R-PRC-3");
  const db = build();
  const chu = chuCongTy(db);
  const ncc = toChucSdl(db, "ncc-1", "SUPPLIER");
  assert.equal(violations(db, c), 0, "dòng gieo sẵn: công ty chủ bán mọi dịch vụ, không tỷ lệ");
  dieuKhoanSdl(db, { id: "t-ok", seller: ncc, cost: 7000, catalog: "S1" }); // nhà cung cấp mang vai + có tỷ lệ
  dieuKhoanSdl(db, { id: "t-ok2", seller: chu, catalog: "S9" }); // công ty chủ bán một dịch vụ, không tỷ lệ
  assert.equal(violations(db, c), 0, "ca xanh");

  // Nhánh 1 — công ty chủ MÀ có tỷ lệ mua lại (trigger supplier_iff chặn).
  assert.throws(() => dieuKhoanSdl(db, { id: "t-1", seller: chu, cost: 5000, catalog: "S2" }), /prc_supplier_mismatch/, "trigger chặn trước");
  db.exec("DROP TRIGGER prc_supply_term_supplier_iff");
  dieuKhoanSdl(db, { id: "t-1", seller: chu, cost: 5000, catalog: "S2" });
  assert.equal(violations(db, c), 1, "nhánh 1: công ty chủ mà ghi tỷ lệ mua lại");

  // Nhánh 2 — người bán khác, có tỷ lệ, nhưng vai Nhà cung cấp đã đóng sau đó (đường thật).
  const ncc2 = toChucSdl(db, "ncc-2", "SUPPLIER");
  dieuKhoanSdl(db, { id: "t-2", seller: ncc2, cost: 6000, catalog: "S3" });
  assert.equal(violations(db, c), 1, "đang mang vai → sạch");
  dongVaiSdl(db, ncc2, "SUPPLIER");
  assert.equal(violations(db, c), 2, "nhánh 2: nhà cung cấp thôi vai mà điều khoản còn mở");

  // Nhánh 3 — người bán khác, mang vai, nhưng không có tỷ lệ (trigger supplier_iff đã gỡ ở trên).
  dieuKhoanSdl(db, { id: "t-3", seller: ncc, catalog: "S4" });
  assert.equal(violations(db, c), 3, "nhánh 3: nhà cung cấp mà không có tỷ lệ");

  // Một dòng sai cả hai vế (không vai, không tỷ lệ) vẫn chỉ đếm MỘT.
  const ncc3 = toChucSdl(db, "ncc-3");
  db.exec("DROP TRIGGER prc_supply_term_seller_role");
  dieuKhoanSdl(db, { id: "t-23", seller: ncc3, catalog: "S5" });
  assert.equal(violations(db, c), 4, "một dòng sai hai vế đếm một lần");

  // Đóng dòng sai → hết báo (dòng cũ nằm lại làm lịch sử; đóng là cách sửa duy nhất vì bảng chỉ-thêm).
  for (const id of ["t-1", "t-2", "t-3", "t-23"]) dongDongSdl(db, "prc_supply_term", id);
  assert.equal(violations(db, c), 0, "đã đóng hết");
});

test("R-PRC-3 + đổi công ty chủ (đặc tả §13, N17): dòng ALL gieo sẵn trỏ công ty cũ → ĐỎ; đóng dòng cũ, mở dòng ALL cho công ty mới → XANH (dòng đóng không báo mãi)", () => {
  const c = one("R-PRC-3");
  const db = build();
  toChucSdl(db, "pty-org-moi");
  assert.equal(violations(db, c), 0);
  db.exec(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('ptr-org-moi', 'pty-org-moi', '${OWNER_COMPANY_ROLE}', '2026-09-21', '${T1}', '${T1}')`);
  assert.equal(congTyChu(db), "pty-org-moi", "công ty chủ đã đổi (trigger pty_party_role_owner_company_switch)");
  assert.equal(violations(db, c), 1, "dòng ALL gieo sẵn: người bán không còn là công ty chủ và không có tỷ lệ");
  dongDongSdl(db, "prc_supply_term", "prc-st-goc-all", vnNgay(-1));
  dieuKhoanSdl(db, { id: "t-moi", seller: "pty-org-moi", scope: "ALL", tu: vnNgay(0) });
  assert.equal(violations(db, c), 0, "đóng dòng cũ + mở dòng mới cho công ty mới → hết đỏ");
});

test("R-PRC-4: điều khoản có tỷ lệ mua lại cho nhóm Thuê xe (TXE) hoặc mã đang thuộc nhóm đó → vi phạm (gỡ trigger X3); mã đổi nhóm SAU khi ghi cũng bị bắt; không tỷ lệ / nhóm khác / dòng đóng → 0", () => {
  const c = one("R-PRC-4");
  const db = build();
  const chu = chuCongTy(db);
  const ncc = toChucSdl(db, "ncc-1", "SUPPLIER");
  const dv = (code: string) => db.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES (?, 'Dịch vụ thử', 'perPax', 100000, 1, ?, ?)").run(code, T1, T1);
  const gan = (code: string, seq: number, nhom: string | null) =>
    db.prepare("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)").run(`g-${code}-${seq}`, code, nhom, seq, T1, T1, T1);
  dv("ZH1"); gan("ZH1", 1, "TDA");
  dv("XE1"); gan("XE1", 1, "TXE");
  dieuKhoanSdl(db, { id: "t-ok", seller: ncc, cost: 7000, catalog: "ZH1" }); // có tỷ lệ, dịch vụ thường
  dieuKhoanSdl(db, { id: "t-ok-nhom", seller: ncc, cost: 7000, scope: "GROUP", group: "TDA" }); // có tỷ lệ, cả nhóm thường
  dieuKhoanSdl(db, { id: "t-chu-ma", seller: chu, catalog: "XE1" }); // công ty chủ bán mã Thuê xe — không tỷ lệ
  assert.equal(violations(db, c), 0, "ca xanh: tỷ lệ chỉ ở dịch vụ / nhóm thường; Thuê xe chỉ do công ty chủ bán, không tỷ lệ");

  assert.throws(() => dieuKhoanSdl(db, { id: "t-x", seller: ncc, cost: 5000, scope: "GROUP", group: "TXE" }), /prc_transfer_no_supplier/, "trigger X3 chặn trước");
  db.exec("DROP TRIGGER prc_supply_term_x3");
  dieuKhoanSdl(db, { id: "t-a", seller: ncc, cost: 5000, scope: "GROUP", group: "TXE" });
  assert.equal(violations(db, c), 1, "tỷ lệ cho CẢ nhóm TXE");
  dv("XE2"); gan("XE2", 1, "TXE");
  dieuKhoanSdl(db, { id: "t-b", seller: ncc, cost: 5000, catalog: "XE2" });
  assert.equal(violations(db, c), 2, "tỷ lệ cho mã đang thuộc nhóm TXE (qua v_ctl_service_group)");
  // Đổi nhóm SAU khi ghi (trigger X3 chỉ chạy lúc chèn điều khoản): ZH1 chuyển sang TXE → dòng t-ok trở thành sai; chuyển về → hết.
  gan("ZH1", 2, "TXE");
  assert.equal(violations(db, c), 3, "mã bị chuyển sang TXE sau khi đã ghi tỷ lệ");
  gan("ZH1", 3, "TDA");
  assert.equal(violations(db, c), 2, "nhóm hiện hành = dòng seq lớn nhất: chuyển về TDA → hết");
  dongDongSdl(db, "prc_supply_term", "t-a");
  dongDongSdl(db, "prc_supply_term", "t-b");
  assert.equal(violations(db, c), 0, "đóng hai dòng sai → hết");
});

test("R-PRC-4 (ADR-0253 Đ2.7): đọc DẤU nhóm thuê xe — nhóm mang dấu mã KHÁC TXE cũng bị bắt (theo nhóm và theo dịch vụ); bỏ dấu của TXE ⇒ TXE thôi bị bắt", () => {
  const c = one("R-PRC-4");
  const db = build();
  const ncc = toChucSdl(db, "ncc-2", "SUPPLIER");
  db.prepare("INSERT INTO ctl_group (code, name, sort_order, active, is_vehicle_rental, created_at, updated_at) VALUES ('gXE2', 'Thuê xe nơi mới', 90, 1, 1, ?, ?)").run(T1, T1);
  db.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('XEM1', 'Xe nơi mới', 'perPax', 100000, 1, ?, ?)").run(T1, T1);
  db.prepare("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES ('g-xem1', 'XEM1', 'gXE2', 1, ?, ?, ?)").run(T1, T1, T1);
  assert.throws(() => dieuKhoanSdl(db, { id: "t-y", seller: ncc, cost: 5000, scope: "GROUP", group: "gXE2" }), /prc_transfer_no_supplier/, "trigger X3 đọc dấu");
  db.exec("DROP TRIGGER prc_supply_term_x3");
  dieuKhoanSdl(db, { id: "t-g", seller: ncc, cost: 5000, scope: "GROUP", group: "gXE2" });
  dieuKhoanSdl(db, { id: "t-s", seller: ncc, cost: 5000, catalog: "XEM1" });
  dieuKhoanSdl(db, { id: "t-txe", seller: ncc, cost: 5000, scope: "GROUP", group: "TXE" });
  assert.equal(violations(db, c), 3, "nhóm mang dấu (cả nhóm và mã thuộc nhóm) + TXE");
  db.prepare("UPDATE ctl_group SET is_vehicle_rental = 0 WHERE code = 'TXE'").run();
  assert.equal(violations(db, c), 2, "bỏ dấu của TXE ⇒ TXE thôi bị bắt");
});

test("R-PRC-5: dòng mức còn hiệu lực hôm nay theo hồ sơ mà hồ sơ không còn vai được hưởng nào (đóng vai / vai bị tắt) → vi phạm; còn vai khác / dòng đã hết hạn / chưa tới ngày hiệu lực / theo vai → 0", () => {
  const c = one("R-PRC-5");
  const db = build();
  toChucSdl(db, "dl-1", "TRAVEL_AGENCY");
  mucSdl(db, { id: "m-1", party: "dl-1", scope: "ALL" });
  mucSdl(db, { id: "m-vai", role: "TAXI_DRIVER", scope: "ALL" }); // theo vai: không thuộc kiểm này (R-PRC-2 lo)
  assert.equal(violations(db, c), 0, "hồ sơ còn vai Công ty lữ hành");
  vaiSdl(db, "dl-1", "COLLABORATOR");
  dongVaiSdl(db, "dl-1", "TRAVEL_AGENCY");
  assert.equal(violations(db, c), 0, "đóng một vai nhưng còn vai được hưởng khác → vẫn được hưởng");
  dongVaiSdl(db, "dl-1", "COLLABORATOR");
  assert.equal(violations(db, c), 1, "đóng hết vai được hưởng");
  vaiSdl(db, "dl-1", "GUIDE_FREELANCE");
  assert.equal(violations(db, c), 0, "mở lại một vai được hưởng → hết");
  db.prepare("UPDATE prc_beneficiary_role SET active = 0, updated_at = ? WHERE role_type_code = 'GUIDE_FREELANCE'").run(T2);
  assert.equal(violations(db, c), 1, "vai còn mở nhưng đã bị gỡ khỏi danh sách được hưởng");
  dongDongSdl(db, "prc_commission_rule", "m-1", vnNgay(-1));
  assert.equal(violations(db, c), 0, "dòng mức đã hết hạn hôm qua → không còn hiệu lực hôm nay");
  toChucSdl(db, "dl-2", "TRAVEL_AGENCY");
  mucSdl(db, { id: "m-2", party: "dl-2", scope: "ALL", tu: vnNgay(1) }); // bắt đầu NGÀY MAI — chưa còn hiệu lực hôm nay
  mucSdl(db, { id: "m-3", party: "dl-2", scope: "SERVICE", catalog: "S1", tu: "2026-01-01", den: vnNgay(0) }); // hết hạn HÔM NAY — còn hiệu lực hôm nay
  dongVaiSdl(db, "dl-2", "TRAVEL_AGENCY"); // hồ sơ thôi hợp tác SAU khi mức đã ghi
  assert.equal(violations(db, c), 1, "ngày kết thúc = hôm nay vẫn còn hiệu lực; dòng bắt đầu ngày mai chưa tính");
});

test("R-PRC-5 (ADR-0138): mức TA gắn RIÊNG còn hiệu lực hôm nay trên hồ sơ đã thôi mọi vai được hưởng → cảnh báo; còn vai / gắn đã đóng / chưa tới ngày → 0", () => {
  const c = one("R-PRC-5");
  const db = build();
  mucTaSdl(db, "TA2");
  toChucSdl(db, "dl-r", "TRAVEL_AGENCY");
  const ganRiengSdl = (id: string, tu: string, den: string | null = null) =>
    db.prepare("INSERT INTO prc_party_tier (id, party_id, tier_code, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, 'dl-r', 'TA2', ?, ?, ?, ?)").run(id, tu, den, T1, T1);
  ganRiengSdl("g-1", "2026-01-01", vnNgay(-1)); // đã đóng hôm qua
  ganRiengSdl("g-2", vnNgay(1)); // bắt đầu ngày mai
  assert.equal(violations(db, c), 0, "hồ sơ còn vai được hưởng");
  dongVaiSdl(db, "dl-r", "TRAVEL_AGENCY");
  assert.equal(violations(db, c), 0, "gắn đã đóng / chưa tới ngày: không tính");
  db.exec("DROP TRIGGER prc_party_tier_overlap");
  db.exec("DROP TRIGGER prc_party_tier_party_ok"); // gắn mới trên hồ sơ đã thôi vai chỉ đi được bằng SQL tay — đúng thứ kiểm này bắt
  ganRiengSdl("g-3", "2026-02-01", vnNgay(0)); // hết hạn HÔM NAY — còn hiệu lực
  assert.equal(violations(db, c), 1, "hồ sơ thôi vai mà mức riêng còn hiệu lực hôm nay");
});

test("R-PRC-6 (ADR-0117 lần 1): hồ sơ mang loại đối tác còn vai/quyền nội bộ, hoặc danh sách được hưởng chứa vai nội bộ / OTHER không nhãn → vi phạm; dữ liệu đi đường thật → 0", () => {
  const c = one("R-PRC-6");
  assert.equal(c.level, "fail");
  const db = build();
  assert.equal(violations(db, c), 0, "CSDL khoẻ");
  db.prepare("INSERT INTO pty_role_type (code, name, sort_order, role_group, is_partner_label) VALUES ('NHAN_A', 'Loại nhãn A', 40, 'OTHER', 1)").run();
  db.prepare("INSERT INTO prc_beneficiary_role (role_type_code, active, created_at, updated_at) VALUES ('NHAN_A', 1, ?, ?)").run(T1, T1);
  toChucSdl(db, "dt-1", "NHAN_A");
  assert.equal(violations(db, c), 0, "hồ sơ chỉ mang loại nhãn; loại nhãn nằm trong danh sách được hưởng");
  // Nhánh (i-a): vai nội bộ lọt vào hồ sơ mang nhãn (gỡ trigger để dựng ca lậu như SQL gõ tay).
  db.exec("DROP TRIGGER pty_party_role_partner_label_conflict_ins");
  vaiSdl(db, "dt-1", "SALES_STAFF");
  assert.equal(violations(db, c), 1, "vai nhóm INTERNAL đang mở cùng loại nhãn");
  dongVaiSdl(db, "dt-1", "SALES_STAFF");
  assert.equal(violations(db, c), 0, "đóng vai nội bộ → hết");
  vaiSdl(db, "dt-1", "STAFF");
  assert.equal(violations(db, c), 1, "vai cũ STAFF (nhóm OTHER nhưng tính là nội bộ, như trigger) cùng loại nhãn");
  dongVaiSdl(db, "dt-1", "STAFF");
  // Nhánh (i-b): tài khoản của hồ sơ mang nhãn giữ quyền nội bộ.
  db.exec("DROP TRIGGER adr0117_permission_partner_label_internal");
  db.prepare("INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES ('s-dt', '', '0901000099', 'x', 'sales', 1, ?, 'dt-1')").run(T1);
  const quyen = (id: string, ma: string) => db.prepare("INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES (?, 's-dt', ?, ?, ?, ?)").run(id, ma, T1, T1, T1);
  quyen("stp-dt-p", "PARTNER");
  assert.equal(violations(db, c), 0, "tài khoản chỉ giữ quyền Đối tác");
  quyen("stp-dt-s", "SALES");
  assert.equal(violations(db, c), 1, "tài khoản của hồ sơ mang nhãn giữ quyền Bán hàng (một hồ sơ chỉ đếm MỘT lần dù nhiều dấu hiệu)");
  vaiSdl(db, "dt-1", "DIRECTOR");
  assert.equal(violations(db, c), 1, "cả vai lẫn quyền nội bộ vẫn là một hồ sơ");
  db.prepare("UPDATE stf_permission SET valid_to_at = ? WHERE id = 'stp-dt-s'").run(T2);
  dongVaiSdl(db, "dt-1", "DIRECTOR");
  assert.equal(violations(db, c), 0, "đóng quyền và vai nội bộ → hết");
  // Nhánh (ii): danh sách được hưởng chứa vai nội bộ / vai OTHER không phải loại nhãn.
  db.exec("DROP TRIGGER prc_beneficiary_role_kind");
  db.prepare("INSERT INTO prc_beneficiary_role (role_type_code, active, created_at, updated_at) VALUES ('SALES_STAFF', 0, ?, ?)").run(T1, T1);
  assert.equal(violations(db, c), 1, "vai nội bộ trong danh sách (kể cả dòng đang tắt — bật lại bằng UPDATE là xong)");
  db.prepare("INSERT INTO prc_beneficiary_role (role_type_code, active, created_at, updated_at) VALUES ('CUSTOMER', 1, ?, ?)").run(T1, T1);
  assert.equal(violations(db, c), 2, "vai nhóm OTHER không phải loại nhãn");
  db.exec("DROP TRIGGER prc_beneficiary_role_no_delete"); // dọn dòng lậu bằng SQL tay (đường thường chỉ tắt được active, và kiểm này đếm cả dòng tắt)
  db.prepare("DELETE FROM prc_beneficiary_role WHERE role_type_code IN ('SALES_STAFF', 'CUSTOMER')").run();
  assert.equal(violations(db, c), 0, "gỡ hai dòng sai → hết; năm vai EXTERNAL gieo sẵn và loại nhãn không bị tính");
});

test("R-PRC-6 (ADR-0155 Đ1.6): hồ sơ mang MỘT TRONG NĂM VAI (cờ loại đối tác = 0) mà còn vai nội bộ / vai cũ STAFF-SALES / tài khoản giữ quyền nội bộ → vi phạm; tập mã trong SQL = năm vai của roles.ts", () => {
  const c = one("R-PRC-6");
  // Ghim tập mã: SQL phải nhắc đúng năm mã mà vaiMoChoHoSoKhongTaiKhoan chấp nhận (thêm / bớt một vai ở roles.ts mà quên kiểm định kỳ ⇒ đỏ ở đây).
  assert.equal(NAM_VAI_KTK.length, 5, "roles.ts khai đúng năm vai");
  const trongSql = [...c.sql.matchAll(/'([A-Z_]+)'/g)].map((m) => m[1]!);
  for (const ma of NAM_VAI_KTK) assert.ok(trongSql.includes(ma), `SQL R-PRC-6 thiếu ${ma}`);
  const db = build();
  assert.equal(violations(db, c), 0, "CSDL khoẻ");
  for (const ma of NAM_VAI_KTK) {
    assert.equal((db.prepare("SELECT is_partner_label p FROM pty_role_type WHERE code = ?").get(ma) as { p: number }).p, 0, `${ma}: cờ loại đối tác = 0 (lý do cần nhánh riêng)`);
  }
  toChucSdl(db, "nam-1", "COLLABORATOR");
  assert.equal(violations(db, c), 0, "chỉ mang một vai trong năm");
  // vai cũ STAFF (nhóm OTHER): trigger LC-3 không chặn, trigger nhãn không canh năm vai ⇒ chỉ kiểm định kỳ bắt được
  vaiSdl(db, "nam-1", "STAFF");
  assert.equal(violations(db, c), 1, "năm vai + vai cũ STAFF");
  dongVaiSdl(db, "nam-1", "STAFF");
  vaiSdl(db, "nam-1", "SALES");
  assert.equal(violations(db, c), 1, "năm vai + vai cũ SALES");
  dongVaiSdl(db, "nam-1", "SALES");
  assert.equal(violations(db, c), 0, "đóng vai cũ → hết");
  db.exec("DROP TRIGGER pty_party_role_group_conflict_ins");
  vaiSdl(db, "nam-1", "DIRECTOR");
  assert.equal(violations(db, c), 1, "năm vai + vai nhóm INTERNAL (dựng bằng SQL tay)");
  dongVaiSdl(db, "nam-1", "DIRECTOR");
  assert.equal(violations(db, c), 0);
  db.exec("DROP TRIGGER adr0117_permission_partner_label_internal");
  db.exec("DROP TRIGGER lc1_stf_permission_external_partner_only"); // LC-1: tài khoản có vai bên ngoài chỉ giữ quyền bên ngoài — dựng ca lậu bằng SQL tay
  db.prepare("INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES ('s-nam', '', '0901000077', 'x', 'sales', 1, ?, 'nam-1')").run(T1);
  db.prepare("INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES ('stp-nam-p', 's-nam', 'PARTNER', ?, ?, ?)").run(T1, T1, T1);
  assert.equal(violations(db, c), 0, "tài khoản chỉ giữ quyền Đối tác");
  db.prepare("INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES ('stp-nam-s', 's-nam', 'SALES', ?, ?, ?)").run(T1, T1, T1);
  assert.equal(violations(db, c), 1, "tài khoản của hồ sơ mang năm vai giữ quyền Bán hàng");
});
const NAM_VAI_KTK: string[] = Object.keys(ROLES).filter(vaiMoChoHoSoKhongTaiKhoan);

// ---------------------------------------------------------------------------------------------------------------------
// R-ORD-T1 / R-ORD-T1w / R-ORD-T2 — bản chụp thương mại của đơn (đặc tả §5, §9). Mốc của R-ORD-T1 = ord_audit_cutoff 'R-ORD-T1' = LÚC ÁP MIGRATION, tức lúc
// bài chạy: bài đọc mốc từ CSDL rồi dựng giờ xác nhận tương đối (trước mốc, trong ân hạn, sát ngưỡng, sau ân hạn) — không viết cứng ngày.
// ---------------------------------------------------------------------------------------------------------------------
const PHUT_MS = 60_000;
const mocT1Ms = (db: DatabaseSync): number => Date.parse(String((db.prepare("SELECT cutoff_at FROM ord_audit_cutoff WHERE code = 'R-ORD-T1'").get() as { cutoff_at: string }).cutoff_at));
/** Đơn `id` ở trạng thái xác nhận lúc `luc` (null = không có mốc xác nhận, như đơn chèn thẳng bằng SQL) với `n` dòng dịch vụ; trả mã các dòng dịch vụ. `tao` = ngày tạo đơn. */
function donXacNhanSdl(db: DatabaseSync, id: string, luc: string | null, n = 1, tao = T1): string[] {
  db.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at) VALUES (?, ?, 's-an', 'draft', 'K', '0900000009', ?, ?)`).run(id, `TD-${id}`, tao, tao);
  const dv: string[] = [];
  for (let i = 1; i <= n; i++) {
    dv.push(`sv-${id}-${i}`);
    // ngày khởi hành + số khách: trigger `incomplete_trip` đòi hai thứ này mới cho đơn sang 'confirmed'
    db.prepare("INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult, depart_date) VALUES (?, ?, ?, 'S1', 'Tour', 'perPax', 1, '2026-09-30')").run(dv[i - 1], id, i);
  }
  db.prepare("UPDATE orders SET status = 'confirmed', confirmed_at = ? WHERE id = ?").run(luc, id);
  return dv;
}
let soBanChup = 0;
interface BanChupSdl { dv: string; supersedes?: string | null; manual?: { reason: string | null; rate?: number | null; perPax?: number | null; kind?: "RATE" | "PER_PAX" } }
/**
 * Bản chụp của dòng dịch vụ `dv` (đơn phải đã xác nhận). Không `manual` = bản AUTO gọn nhất (không hoa hồng, chưa có người bán); có `manual` = bản MANUAL ghi
 * mức hoa hồng tay (cần hồ sơ 'dl-bc' làm người hưởng). Trả mã bản chụp.
 */
function banChupSdl(db: DatabaseSync, o: BanChupSdl): string {
  const id = `bc-${++soBanChup}`;
  const order = (db.prepare("SELECT order_id FROM order_service WHERE id = ?").get(o.dv) as { order_id: string }).order_id;
  const m = o.manual;
  db.prepare(
    `INSERT INTO ord_service_terms (id, order_id, order_service_id, beneficiary_party_id, commission_status, missing_reason, commission_kind, commission_rate_bp, commission_per_pax,
       commission_rule_id, supply_status, seller_party_id, supplier_party_id, cost_rate_bp, supply_term_id, source, reason, supersedes_id, captured_date,
       created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, NULL, ?, ?, ?, NULL, 'MISSING', NULL, NULL, NULL, NULL, ?, ?, ?, ?, ?, NULL, ?, NULL)`,
  ).run(id, order, o.dv, m ? "dl-bc" : null, m ? "SET" : "NONE", m ? (m.kind ?? "RATE") : null, m?.rate ?? null, m?.perPax ?? null, m ? "MANUAL" : "AUTO", m ? m.reason : null, o.supersedes ?? null, vnNgay(0), T1, T1);
  return id;
}
/** Chạy `f` với CHECK tắt (R-ORD-T2: ràng buộc bị phá nằm ở CHECK, không ở trigger — chỉ SQL tay lách được). */
function boCheck<T>(db: DatabaseSync, f: () => T): T {
  db.exec("PRAGMA ignore_check_constraints = ON");
  try {
    return f();
  } finally {
    db.exec("PRAGMA ignore_check_constraints = OFF");
  }
}

test("R-ORD-T1 + R-ORD-T1w: đơn trước mốc / trong ân hạn thiếu chụp ⇒ chỉ CẢNH BÁO (T1w liệt kê mã đơn); sát ngưỡng vẫn là ân hạn; từ ngưỡng (mốc + 60 phút) thiếu chụp ⇒ LỖI; đủ chụp ⇒ xanh", () => {
  const t1 = one("R-ORD-T1");
  const w = one("R-ORD-T1w");
  const db = build();
  const moc = mocT1Ms(db);
  const luc = (phut: number) => isoMs(moc + phut * PHUT_MS);
  const dem = () => [violations(db, t1), violations(db, w)];
  assert.deepEqual(dem(), [0, 0], "chưa đơn nào");

  donXacNhanSdl(db, "o-truoc", luc(-24 * 60)); // xác nhận bằng bản cũ, từ trước migration
  assert.deepEqual(dem(), [0, 1], "trước mốc, thiếu chụp ⇒ không lỗi, có cảnh báo");
  donXacNhanSdl(db, "o-anha", luc(30)); // khoảng migration → deploy
  assert.deepEqual(dem(), [0, 2], "trong ân hạn, thiếu chụp ⇒ không lỗi, có cảnh báo");
  donXacNhanSdl(db, "o-sat", isoMs(moc + 60 * PHUT_MS - 1)); // 1 mili-giây trước hết ân hạn
  assert.deepEqual(dem(), [0, 3], "sát ngưỡng vẫn là ân hạn");
  donXacNhanSdl(db, "o-nguong", luc(60)); // đúng ngưỡng: "≥ mốc + 60 phút"
  assert.deepEqual(dem(), [1, 3], "đúng ngưỡng ⇒ lỗi");
  donXacNhanSdl(db, "o-sau", luc(120));
  assert.deepEqual(dem(), [2, 3], "sau ân hạn, thiếu chụp ⇒ LỖI (và không còn nằm trong danh sách cảnh báo)");
  const [dvDu1, dvDu2] = donXacNhanSdl(db, "o-du", luc(120), 2);
  banChupSdl(db, { dv: dvDu1! });
  banChupSdl(db, { dv: dvDu2! });
  assert.deepEqual(dem(), [2, 3], "sau ân hạn, ĐỦ chụp (cả hai dòng dịch vụ) ⇒ xanh");
  const [dvNua1] = donXacNhanSdl(db, "o-nua", luc(180), 2);
  banChupSdl(db, { dv: dvNua1! });
  assert.deepEqual(dem(), [3, 3], "đơn hai dịch vụ mới chụp một dòng ⇒ đếm theo DÒNG dịch vụ còn thiếu (1)");

  // Chụp bù về sau (đợt 2) làm cảnh báo hết — mỗi ca cũ hết khi dòng dịch vụ có bản chụp hiện hành.
  banChupSdl(db, { dv: "sv-o-truoc-1" });
  banChupSdl(db, { dv: "sv-o-anha-1" });
  assert.deepEqual(dem(), [3, 1], "hai đơn được chụp bù ⇒ T1w còn đúng một đơn (o-sat)");
  const hang = db.prepare(w.sql.replace(/\s+/g, " ").trim()).all() as Record<string, unknown>[];
  assert.deepEqual(hang.map((r) => Object.values(r)), [["TD-o-sat"]], "T1w liệt kê MÃ ĐƠN (order_code), mỗi đơn một dòng");
});

test("R-ORD-PD-1: dòng phí đưa đón đúng (chặng cùng đơn, thành tiền = số lượng × đơn giá, theo chuyến thì số lượng 1) → 0; mỗi vế lệch → 1; dòng dịch vụ không xét", () => {
  const c = one("R-ORD-PD-1");
  assert.equal(c.level, "fail");
  const db = build();
  for (const o of ["o-pd", "o-khac"]) addOrder(db, o);
  db.prepare("INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult) VALUES ('sv-pd', 'o-pd', 0, 'S1', 'Tour', 'perPax', 2)").run();
  db.prepare("INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult) VALUES ('sv-khac', 'o-khac', 0, 'S1', 'Tour', 'perPax', 2)").run();
  const chang = (id: string, order: string, svc: string) =>
    db.prepare(`INSERT INTO ord_transfer_leg (id, order_id, order_service_id, direction, pickup_date, pickup_place, created_at, updated_at) VALUES (?, ?, ?, 'OUT', '2026-12-10', 'KS A', ?, ?)`).run(id, order, svc, T1, T1);
  chang("l-pd", "o-pd", "sv-pd");
  chang("l-khac", "o-khac", "sv-khac");
  db.prepare(`INSERT INTO prc_transfer_fee_rule (id, kind, amount, valid_from_date, valid_to_date, condition_sig, note, created_at, created_by, updated_at, updated_by)
    VALUES ('r1', 'PER_PAX', 70000, '2026-12-01', NULL, 'ZONE=CR', NULL, ?, NULL, ?, NULL)`).run(T1, T1);
  // Dòng dịch vụ thường (không xét): quantity × unit_price khớp, không cột phí.
  db.prepare("INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total) VALUES ('i-dv', 'o-pd', 'sv-pd', 'Người lớn', 2, 300000, 600000)").run();
  const phi = (id: string, leg: string, kind: string, qty: number, price: number) =>
    db.prepare(`INSERT INTO order_item (id, order_id, description, quantity, unit_price, line_total, line_kind, transfer_leg_id, fee_rule_id, fee_kind, fee_zone_code)
      VALUES (?, 'o-pd', 'Phí đưa đón', ?, ?, ?, 'TRANSFER_FEE', ?, 'r1', ?, 'CR')`).run(id, qty, price, qty * price, leg, kind);
  phi("f-ok-pax", "l-pd", "PER_PAX", 2, 70000);
  assert.equal(violations(db, c), 0, "dòng phí đúng ⇒ 0");
  // Chặng của đơn khác: trigger không chặn (luật do máy chủ giữ) ⇒ kiểm định kỳ bắt.
  phi("f-sai-don", "l-khac", "PER_PAX", 2, 70000);
  assert.equal(violations(db, c), 1, "dòng phí trỏ chặng của đơn khác ⇒ 1");
  db.prepare("DELETE FROM order_item WHERE id = 'f-sai-don'").run();
  // Mức phí không có thật (cột không có khoá ngoại): lỗi.
  db.prepare("DELETE FROM order_item WHERE id = 'f-ok-pax'").run(); // mỗi chặng một dòng phí (chỉ mục duy nhất)
  phi("f-mat-muc", "l-pd", "PER_PAX", 2, 70000);
  db.prepare("UPDATE order_item SET fee_rule_id = 'khong-co' WHERE id = 'f-mat-muc'").run();
  assert.equal(violations(db, c), 1, "trỏ mức phí không còn ⇒ 1");
  db.prepare("DELETE FROM order_item WHERE id = 'f-mat-muc'").run();
  // Theo chuyến mà số lượng 2: lỗi.
  db.prepare("DELETE FROM order_item WHERE id = 'f-ok-pax'").run();
  phi("f-chuyen-2", "l-pd", "PER_TRIP", 2, 100000);
  assert.equal(violations(db, c), 1, "theo chuyến, số lượng 2 ⇒ 1");
  db.prepare("DELETE FROM order_item WHERE id = 'f-chuyen-2'").run();
  phi("f-chuyen-1", "l-pd", "PER_TRIP", 1, 100000);
  assert.equal(violations(db, c), 0, "theo chuyến, số lượng 1 ⇒ 0");
  // Thành tiền lệch (gỡ trigger 0007 để dựng ca, như các bài khác): lỗi.
  db.exec("DROP TRIGGER order_item_money_update");
  db.prepare("UPDATE order_item SET line_total = 1 WHERE id = 'f-chuyen-1'").run();
  assert.equal(violations(db, c), 1, "thành tiền khác số lượng × đơn giá ⇒ 1");
  // ADR-0214 (migration 0173): dòng do văn phòng chọn không có mã mức ⇒ đúng, không bị đòi fee_rule_id; nhưng thành tiền lệch vẫn bắt.
  db.prepare("DELETE FROM order_item WHERE id = 'f-chuyen-1'").run();
  db.prepare(`INSERT INTO order_item (id, order_id, description, quantity, unit_price, line_total, line_kind, transfer_leg_id, fee_kind, fee_source, fee_choice)
    VALUES ('f-chon', 'o-pd', 'Phí đưa đón', 2, 12000, 24000, 'TRANSFER_FEE', 'l-pd', 'PER_PAX', 'CHON', 'SO_KHAC')`).run();
  assert.equal(violations(db, c), 0, "dòng CHON không mã mức ⇒ 0");
  db.prepare("UPDATE order_item SET line_total = 1 WHERE id = 'f-chon'").run();
  assert.equal(violations(db, c), 1, "dòng CHON thành tiền lệch ⇒ 1");
});

test("R-ORD-T1 + R-ORD-T1w: chỉ đơn ĐÃ XÁC NHẬN; T1w bỏ đơn đã Đã giao; mốc xác nhận thiếu lấy ngày tạo (như R-ORD-15); hai bản hiện hành hoặc thiếu hẳn đều là lỗi, bản MANUAL thay AUTO vẫn đúng một", () => {
  const t1 = one("R-ORD-T1");
  const w = one("R-ORD-T1w");
  const db = build();
  toChucSdl(db, "dl-bc");
  const moc = mocT1Ms(db);
  const luc = (phut: number) => isoMs(moc + phut * PHUT_MS);
  const dem = () => [violations(db, t1), violations(db, w)];

  // đơn nháp có dịch vụ (kể cả tạo sau ân hạn) không xét
  addOrder(db, "o-nhap");
  db.prepare("INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult) VALUES ('sv-nhap', 'o-nhap', 0, 'S1', 'Tour', 'perPax', 1)").run();
  assert.deepEqual(dem(), [0, 0], "đơn nháp không phải đối tượng của kiểm này");

  // đơn Đã giao thiếu chụp trong ân hạn: không vào danh sách cảnh báo (việc chụp bù chỉ làm cho đơn chưa giao); sau ân hạn vẫn là lỗi
  donXacNhanSdl(db, "o-giao-anha", luc(10));
  db.prepare("UPDATE orders SET delivered_at = ?, delivered_by = 's-an' WHERE id = 'o-giao-anha'").run(luc(20));
  assert.deepEqual(dem(), [0, 0], "đơn đã Đã giao, trong ân hạn ⇒ không cảnh báo");
  donXacNhanSdl(db, "o-giao-sau", luc(100));
  db.prepare("UPDATE orders SET delivered_at = ?, delivered_by = 's-an' WHERE id = 'o-giao-sau'").run(luc(110));
  assert.deepEqual(dem(), [1, 0], "đơn Đã giao sau ân hạn thiếu chụp ⇒ vẫn là lỗi");

  // đơn không có mốc xác nhận (chèn thẳng): lấy ngày tạo — cũ ⇒ cảnh báo; tạo sau ân hạn ⇒ lỗi
  donXacNhanSdl(db, "o-khong-moc-cu", null);
  assert.deepEqual(dem(), [1, 1], "không mốc xác nhận, tạo từ trước ⇒ cảnh báo (đơn cũ)");
  donXacNhanSdl(db, "o-khong-moc-moi", null, 1, luc(300));
  assert.deepEqual(dem(), [2, 1], "không mốc xác nhận, tạo sau ân hạn ⇒ lỗi");

  // bản MANUAL thay bản AUTO: vẫn đúng MỘT bản hiện hành
  const [dv] = donXacNhanSdl(db, "o-chuoi", luc(120));
  const goc = banChupSdl(db, { dv: dv! });
  banChupSdl(db, { dv: dv!, supersedes: goc, manual: { reason: "Kế toán chỉnh theo hợp đồng", rate: 1000 } });
  assert.deepEqual(dem(), [2, 1], "chuỗi AUTO → MANUAL có đúng một bản hiện hành ⇒ xanh");
  // hai bản gốc cùng một dòng dịch vụ (chỉ tạo được khi gỡ trigger one_current): hai bản hiện hành ⇒ lỗi
  assert.throws(() => banChupSdl(db, { dv: dv! }), /terms_one_current/, "trigger chặn trước");
  db.exec("DROP TRIGGER ord_service_terms_one_current");
  banChupSdl(db, { dv: dv! });
  assert.deepEqual(dem(), [3, 1], "hai bản hiện hành ⇒ lỗi (không phải đúng một)");
});

test("R-ORD-T1 không tự tắt: mốc ord_audit_cutoff 'R-ORD-T1' mất (chỉ khi bỏ trigger chặn xoá) ⇒ LỖI — cách cũ 'bản chụp đầu + 15 phút' im lặng xanh khi không ai chụp (N4)", () => {
  const t1 = one("R-ORD-T1");
  const db = build();
  assert.equal(violations(db, t1), 0);
  assert.throws(() => db.exec("DELETE FROM ord_audit_cutoff WHERE code = 'R-ORD-T1'"), /terms_append_only/, "trigger chặn trước");
  db.exec("DROP TRIGGER ord_audit_cutoff_no_delete");
  db.exec("DELETE FROM ord_audit_cutoff WHERE code = 'R-ORD-T1'");
  assert.equal(violations(db, t1), 1, "không còn mốc ⇒ không thể phân vùng ⇒ báo lỗi, không im lặng");
});

test("R-ORD-T2: bản MANUAL có lý do rỗng (NULL / trống / chỉ khoảng trắng), bản SET không có ĐÚNG MỘT trong tỷ lệ / đ mỗi khách → vi phạm (CHECK bị tắt tạm); bản hợp lệ → 0; mỗi dòng đếm một lần", () => {
  const c = one("R-ORD-T2");
  const db = build();
  toChucSdl(db, "dl-bc");
  const moc = mocT1Ms(db);
  let n = 0;
  /** Một đơn có bản AUTO gốc + một bản MANUAL thay thế do `manual` mô tả (chèn dưới CHECK tắt nếu `lach`). */
  const chuoi = (manual: NonNullable<BanChupSdl["manual"]>, lach: boolean): void => {
    const [dv] = donXacNhanSdl(db, `o-t2-${++n}`, isoMs(moc - 3_600_000));
    const goc = banChupSdl(db, { dv: dv! });
    if (lach) boCheck(db, () => banChupSdl(db, { dv: dv!, supersedes: goc, manual }));
    else banChupSdl(db, { dv: dv!, supersedes: goc, manual });
  };
  chuoi({ reason: "Kế toán ghi mức tay có lý do", rate: 1250 }, false);
  chuoi({ reason: "Kế toán ghi mức tay có lý do", kind: "PER_PAX", perPax: 50000 }, false);
  assert.equal(violations(db, c), 0, "ca xanh: MANUAL có lý do, SET đúng một trong hai");

  assert.throws(() => chuoi({ reason: "", rate: 1250 }, false), /CHECK constraint/, "CHECK chặn trước");
  chuoi({ reason: "", rate: 1250 }, true);
  assert.equal(violations(db, c), 1, "lý do trống");
  chuoi({ reason: null, rate: 1250 }, true);
  assert.equal(violations(db, c), 2, "lý do NULL");
  chuoi({ reason: "     ", rate: 1250 }, true);
  assert.equal(violations(db, c), 3, "lý do chỉ có khoảng trắng");
  chuoi({ reason: "Kế toán ghi mức tay có lý do", rate: 1250, perPax: 50000 }, true);
  assert.equal(violations(db, c), 4, "SET mang CẢ tỷ lệ lẫn đ mỗi khách");
  chuoi({ reason: "Kế toán ghi mức tay có lý do" }, true);
  assert.equal(violations(db, c), 5, "SET không mang số nào");
  chuoi({ reason: "", rate: 1250, perPax: 50000 }, true);
  assert.equal(violations(db, c), 6, "một dòng sai hai vế vẫn đếm một lần");
});

// ---------------------------------------------------------------------------------------------------------------------
// R-KY-1 / R-KY-2 — khoá tháng (đặc tả §8, §9; ADR-0080 D1). Trigger `*_period_closed` chặn ghi vào tháng đã khoá; kiểm này là lưới cho dòng lọt qua (trigger bị gỡ /
// SQL tay). Mọi dòng ở đây có ngày phát sinh trong tháng 2026-09.
// ---------------------------------------------------------------------------------------------------------------------
const KHOA_08 = "2026-09-05T00:00:00.000Z";
const KHOA_09 = "2026-10-02T00:00:00.000Z";
const SAU_KHOA_09 = "2026-10-03T00:00:00.000Z";
function khoaThangSdl(db: DatabaseSync, period: string, luc: string): void {
  db.prepare("INSERT INTO ky_period_close (period, closed_at, closed_by, note, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 's-an', NULL, ?, NULL, ?, NULL)").run(period, luc, luc, luc);
}

test("R-KY-1 (sổ tiền): lần thu / phiếu sổ / hoàn ngoài ghi SAU lúc khoá tháng của ngày phát sinh → vi phạm (gỡ đúng trigger *_period_closed của bảng); ghi trước khi khoá, ghi vào tháng mở, ghi đúng lúc khoá → 0", () => {
  const c = one("R-KY-1");
  const db = build();
  donBil(db, "o-ky");
  // Ba trigger của luồng hoàn ngoài hệ thống (đơn huỷ cũ, một dòng, trong số còn giữ) không liên quan tới kiểm này — gỡ để dựng dòng thô.
  for (const t of ["bil_outside_refund_legacy", "bil_outside_refund_once", "bil_outside_refund_record_within"]) db.exec(`DROP TRIGGER ${t}`);
  const hoanNgoai = (id: string, ngay: string, luc: string) =>
    db.prepare(`INSERT INTO bil_outside_refund (id, order_id, kind_code, amount, reason, target_id, occurred_date, created_at, created_by, updated_at, updated_by)
                VALUES (?, 'o-ky', 'RECORD', 1000, 'Đã hoàn ngoài hệ thống', NULL, ?, ?, 's-an', ?, 's-an')`).run(id, ngay, luc, luc);
  assert.equal(violations(db, c), 0, "chưa tháng nào khoá");

  // Ghi TRƯỚC khi khoá (hợp lệ): tháng 2026-09, ghi lúc 2026-09-30.
  lanThuBil(db, { id: "r-ky-1", order: "o-ky", amount: 1000, at: BIL_AT });
  phieuBil(db, { id: "p-ky-1", order: "o-ky", kind: "RECEIPT", at: BIL_AT });
  hoanNgoai("ro-ky-1", "2026-09-30", BIL_AT);
  khoaThangSdl(db, "2026-08", KHOA_08); // tháng 8 khoá sớm hơn — chứng tỏ câu kiểm so ĐÚNG tháng của dòng, không so với mốc khoá nào đó
  khoaThangSdl(db, "2026-09", KHOA_09);
  assert.equal(violations(db, c), 0, "ghi lúc 2026-09-30, khoá 2026-10-02 ⇒ hợp lệ (và lúc ghi lớn hơn mốc khoá của tháng 8 vẫn không sao)");
  hoanNgoai("ro-ky-thang10", "2026-10-05", SAU_KHOA_09); // tháng 10 đang mở: ghi sau mốc khoá tháng 9 là bình thường
  assert.equal(violations(db, c), 0, "ghi vào tháng đang mở sau lúc khoá tháng trước ⇒ hợp lệ");

  // Mỗi bảng: trigger chặn trước; gỡ ĐÚNG trigger của bảng đó, chèn dòng thuộc tháng 9 mà ghi sau lúc khoá ⇒ đếm.
  assert.throws(() => lanThuBil(db, { id: "r-ky-2", order: "o-ky", amount: 1000, at: SAU_KHOA_09 }), /period_closed/, "trigger lần thu chặn trước");
  db.exec("DROP TRIGGER bil_payment_receipt_period_closed");
  lanThuBil(db, { id: "r-ky-2", order: "o-ky", amount: 1000, at: KHOA_09 }); // ghi ĐÚNG lúc khoá (không lớn hơn)
  assert.equal(violations(db, c), 0, "ghi đúng lúc khoá ⇒ chưa vi phạm (so lớn hơn hẳn)");
  lanThuBil(db, { id: "r-ky-3", order: "o-ky", amount: 1000, at: SAU_KHOA_09 });
  assert.equal(violations(db, c), 1, "lần thu ghi sau khoá");
  assert.throws(() => phieuBil(db, { id: "p-ky-2", order: "o-ky", kind: "RECEIPT", at: SAU_KHOA_09 }), /period_closed/, "trigger phiếu chặn trước");
  db.exec("DROP TRIGGER bil_posting_period_closed");
  phieuBil(db, { id: "p-ky-2", order: "o-ky", kind: "RECEIPT", at: SAU_KHOA_09 });
  assert.equal(violations(db, c), 2, "phiếu sổ ghi sau khoá");
  assert.throws(() => hoanNgoai("ro-ky-2", "2026-09-30", SAU_KHOA_09), /period_closed/, "trigger hoàn ngoài chặn trước");
  db.exec("DROP TRIGGER bil_outside_refund_period_closed");
  hoanNgoai("ro-ky-2", "2026-09-30", SAU_KHOA_09);
  assert.equal(violations(db, c), 3, "hoàn ngoài ghi sau khoá");
});

test("R-KY-1 (chi phí xe): dòng chi phí chuyến ghi SAU lúc khoá tháng của ngày phát sinh → vi phạm; ghi trước khoá / đúng lúc khoá → 0", () => {
  const c = one("R-KY-1");
  const db = tho(); // dựng thô: đã gỡ trigger của vc_trip_cost_line (kể cả vc_trip_cost_line_period_closed) — như SQL gõ tay trên D1
  const trip = chuyenTho(db);
  cpTho(db, { trip, kind: "AGREED", amount: 1_350_000, at: T2 }); // phát sinh 2026-09-21, ghi 2026-09-21
  khoaThangSdl(db, "2026-09", KHOA_09);
  assert.equal(violations(db, c), 0, "ghi trước khi khoá");
  cpTho(db, { trip, kind: "ADJUSTMENT", amount: 5000, at: KHOA_09 });
  assert.equal(violations(db, c), 0, "ghi đúng lúc khoá");
  cpTho(db, { trip, kind: "ADJUSTMENT", amount: 5000, at: SAU_KHOA_09 });
  assert.equal(violations(db, c), 1, "chi phí xe ghi sau khoá tháng của ngày phát sinh");
});

test("R-KY-2: các tháng đã khoá liền nhau (kể cả qua năm) → 0; có tháng hở (chỉ tạo được khi gỡ trigger ky_period_close_adjacent) → đếm tháng đứng sau chỗ hở", () => {
  const c = one("R-KY-2");
  const db = build();
  assert.equal(violations(db, c), 0, "chưa tháng nào khoá");
  khoaThangSdl(db, "2025-12", "2026-01-02T00:00:00.000Z");
  assert.equal(violations(db, c), 0, "một tháng");
  khoaThangSdl(db, "2026-01", "2026-02-02T00:00:00.000Z"); // qua năm: 2025-12 → 2026-01
  khoaThangSdl(db, "2026-02", "2026-03-02T00:00:00.000Z");
  assert.equal(violations(db, c), 0, "ba tháng liền nhau, qua ranh giới năm");
  assert.throws(() => khoaThangSdl(db, "2026-04", "2026-05-02T00:00:00.000Z"), /period_not_adjacent/, "trigger chặn trước");
  db.exec("DROP TRIGGER ky_period_close_adjacent");
  khoaThangSdl(db, "2026-04", "2026-05-02T00:00:00.000Z"); // hở: thiếu 2026-03
  assert.equal(violations(db, c), 1, "2026-04 đứng sau chỗ hở");
  khoaThangSdl(db, "2026-05", "2026-06-02T00:00:00.000Z"); // nối tiếp 2026-04: không thêm vi phạm
  assert.equal(violations(db, c), 1, "tháng nối tiếp tháng sau chỗ hở không bị tính thêm");
  khoaThangSdl(db, "2026-08", "2026-09-02T00:00:00.000Z"); // hở thứ hai: thiếu 06, 07
  assert.equal(violations(db, c), 2, "chỗ hở thứ hai");
});

// ---------------------------------------------------------------------------------------------------------------------
// Hàng rào «tách câu của wrangler» (Task 9, vòng sửa 1, I-1). `scripts/audit-invariants.mjs` gộp MỌI câu kiểm vào MỘT chuỗi `--command` rồi `wrangler d1 execute` tách chuỗi đó
// lại bằng `splitSqlQuery` (src/d1/splitter.ts của wrangler). Bộ tách coi ` CASE ` / ` BEGIN ` (có khoảng trắng phía trước) là chỗ MỞ một khối và chỉ nhận ` END ` /
// ` END;` (sau END là khoảng trắng hoặc dấu chấm phẩy) là chỗ ĐÓNG — `END)` KHÔNG đóng, nên mọi dấu `;` phía sau bị nuốt, số kết quả ít hơn số kiểm, script thoát mã 2
// «Kết quả không khớp số kiểm» (lỗi thật bắt được ở R-ORD-T1: `… THEN 0 ELSE 1 END)`). Bài chạy CHÍNH hàm tách đó và so với `CHECKS.length`.
// Chọn dùng hàm tách THẬT của wrangler (xuất công khai là `unstable_splitSqlQuery`, kiểm ở wrangler-dist/cli.js: `exports.unstable_splitSqlQuery = splitSqlQuery`) thay vì mô phỏng hai
// biểu thức chính quy `isCompoundStatementStart` / `isCompoundStatementEnd`: mô phỏng có thể lệch khi wrangler đổi; hàm thật thì bài luôn kiểm đúng cái wrangler sẽ làm.
// ---------------------------------------------------------------------------------------------------------------------
test("tách câu của wrangler: chuỗi `--command` mà script gửi tách ra ĐÚNG bằng số kiểm, từng câu nguyên vẹn (không ` CASE … END)` / ` BEGIN … END)` nuốt dấu ;)", async () => {
  // Dựng lại ĐÚNG cách script nối câu (từ 10/12/2026: nhiều lượt — scripts/audit-luot.mjs) — và khoá để script không đổi cách nối mà bài không hay.
  const GHEP = '"--command", ds.map((i) => cauLenh(sqls[i])).join(" ")';
  const script = readFileSync(new URL("../scripts/audit-invariants.mjs", import.meta.url), "utf8");
  assert.ok(script.includes(GHEP), "script phải nối câu đúng cách bài này dựng lại — đổi cách nối thì sửa cả bài này");
  const L = (await import(new URL("../scripts/audit-luot.mjs", import.meta.url).href)) as { cauLenh: (sql: string) => string; chiaLuot: (sqls: string[], tienTo: string[]) => number[][] };
  const sqls = CHECKS.map(({ sql }) => sql);
  const luot = L.chiaLuot(sqls, ["d1", "execute", "tourdao-sales-db", "--local", "--json", "--persist-to", "/tmp/tourdao-e2e-XXXXXX"]);

  const { unstable_splitSqlQuery: tach } = (await import("wrangler")) as unknown as { unstable_splitSqlQuery: (sql: string) => string[] };
  assert.equal(typeof tach, "function", "wrangler phải xuất hàm tách câu (unstable_splitSqlQuery) — nếu đổi tên thì cập nhật bài này");
  for (const ds of luot) {
    const cau = tach(ds.map((i) => L.cauLenh(sqls[i])).join(" "));
    if (cau.length !== ds.length) {
      // chỉ ra kiểm đầu tiên bị nuốt dấu ; : câu tách ra thứ k không còn là câu kiểm thứ ds[k]
      const lech = cau.findIndex((c, k) => c !== sqls[ds[k]!]!.replace(/\s+/g, " ").trim());
      assert.fail(`wrangler tách ${cau.length} câu, phải đúng ${ds.length} (một câu kiểm một kết quả); lệch đầu tiên ở kiểm ${CHECKS[ds[lech] ?? -1]?.code ?? "?"} — kiểm tra ' CASE ' / ' BEGIN ' mà phần đóng là 'END)' (viết 'END )' hoặc bỏ CASE)`);
    }
    ds.forEach((i, k) => assert.equal(cau[k], sqls[i]!.replace(/\s+/g, " ").trim(), `câu tách thứ ${i} (${CHECKS[i]!.code}) phải là nguyên câu kiểm`));
  }
  assert.equal(luot.flat().length, CHECKS.length);
});

// ---------------------------------------------------------------------------------------------------------------------
// R-DSP-4 (LC-8 mới, ADR-0030 điều 1 + điều 4): đơn từng có người phụ trách mà nay không có ai phải do chính người phụ trách Từ chối — dòng HANDLE đóng
// cuối cùng (theo `updated_at` = mốc lệnh, KHÔNG `valid_to_at` vì `max(at, valid_from_at)`) có dòng nhật ký `order_handler_refused` CÙNG mốc.
// ---------------------------------------------------------------------------------------------------------------------
function lc8(dung: (db: DatabaseSync) => void): number {
  const db = build();
  addOrder(db, "o-1");
  dung(db);
  return violations(db, one("R-DSP-4"));
}
const dongLuc = (db: DatabaseSync, id: string, at: string) => db.prepare("UPDATE dsp_assignment SET valid_to_at = max(?, valid_from_at), updated_at = ? WHERE id = ?").run(at, at, id);
const nhatKyTuChoi = (db: DatabaseSync, at: string, order = "o-1") =>
  db.prepare("INSERT INTO audit_log (id, order_id, staff_id, action, target_type, target_id, detail, created_at) VALUES (?, ?, 's-an', 'order_handler_refused', 'order', ?, 'Bận lịch khác', ?)").run(`l-${order}-${at}`, order, order, at);

test("R-DSP-4: (a) đơn có dòng HANDLE đã đóng, không dòng mở, không có Từ chối ở lần đóng cuối → 1 (đóng ngoài đường Từ chối)", () => {
  assert.equal(lc8((db) => { addRow(db, { id: "h1", order: "o-1", party: "pty-s-an", from: T1, to: null }); dongLuc(db, "h1", T2); }), 1);
  // Từ chối ở lần đóng TRƯỚC, rồi được giao lại và lần đóng CUỐI không phải Từ chối → vẫn 1.
  assert.equal(lc8((db) => {
    addRow(db, { id: "h1", order: "o-1", party: "pty-s-an", from: T1, to: null }); dongLuc(db, "h1", T2); nhatKyTuChoi(db, T2);
    addRow(db, { id: "h2", order: "o-1", party: "pty-s-admin", from: T3, to: null }); dongLuc(db, "h2", T4);
  }), 1);
});

test("R-DSP-4: (b) Từ chối cùng mốc lần đóng cuối → 0 (kể cả khi đồng hồ lệch làm valid_to_at = valid_from_at > mốc lệnh)", () => {
  assert.equal(lc8((db) => { addRow(db, { id: "h1", order: "o-1", party: "pty-s-an", from: T1, to: null }); dongLuc(db, "h1", T2); nhatKyTuChoi(db, T2); }), 0);
  assert.equal(lc8((db) => { addRow(db, { id: "h1", order: "o-1", party: "pty-s-an", from: T3, to: null }); dongLuc(db, "h1", T2); nhatKyTuChoi(db, T2); }), 0, "đồng hồ lệch");
});

test("R-DSP-4: (c) đơn chưa từng có HANDLE → 0; (d) đơn đang có dòng mở → 0; việc khác (PICKUP) đóng không tính", () => {
  assert.equal(lc8(() => {}), 0);
  assert.equal(lc8((db) => { addRow(db, { id: "h1", order: "o-1", party: "pty-s-an", from: T1, to: T2 }); addRow(db, { id: "h2", order: "o-1", party: "pty-s-admin", from: T2, to: null }); }), 0);
  assert.equal(lc8((db) => { addRow(db, { id: "p1", order: "o-1", party: "pty-s-an", from: T1, to: null, kind: "PICKUP" }); dongLuc(db, "p1", T2); }), 0);
});

// ---------------------------------------------------------------------------------------------------------------------
// R-DSP-5/6/7 (ADR-0032; kế hoạch 2026-10-23 mục 7): sổ sự kiện phân công. MỐC PHÁT HÀNH = created_at của dòng gieo `gieo-han-muc` (lúc áp migration —
// trong bài là lúc chạy bài). Mốc «sau phát hành» dùng năm 2099, «trước» dùng T1 (2026-09-21).
// ---------------------------------------------------------------------------------------------------------------------
const SAU = "2099-01-01T01:00:00.000Z";
const SAU2 = "2099-01-01T02:00:00.000Z";
function suKienDsp(db: DatabaseSync, x: { party: string; order: string | null; kind: string; at: string }): void {
  db.prepare(`INSERT INTO dsp_release_event (id, seq, party_id, order_id, kind_code, reason_code, occurred_at, created_at, created_by, updated_at, updated_by)
    SELECT ?, coalesce(max(seq), 0) + 1, ?, ?, ?, ?, ?, ?, NULL, ?, NULL FROM dsp_release_event`).run(crypto.randomUUID(), x.party, x.order, x.kind, x.kind === "REFUSE" ? "BAN_LICH" : null, x.at, x.at, x.at);
}
function dsp(dung: (db: DatabaseSync) => void): { r5: number; r6: number; r7: number } {
  const db = build();
  addOrder(db, "o-1");
  dung(db);
  return { r5: violations(db, one("R-DSP-5")), r6: violations(db, one("R-DSP-6")), r7: violations(db, one("R-DSP-7")) };
}

test("R-DSP-5: (a) REFUSE không có CLAIM/ASSIGN trước, dòng phụ trách mở SAU mốc → 1; (b) có CLAIM trước → 0; (c) dòng phụ trách mở TRƯỚC mốc → 0 (miễn trừ); (d) CLAIM có seq LỚN hơn REFUSE → 1", () => {
  assert.equal(dsp((db) => { addRow(db, { id: "h", order: "o-1", party: "pty-s-an", from: SAU, to: SAU2 }); suKienDsp(db, { party: "pty-s-an", order: "o-1", kind: "REFUSE", at: SAU2 }); }).r5, 1);
  assert.equal(dsp((db) => {
    addRow(db, { id: "h", order: "o-1", party: "pty-s-an", from: SAU, to: SAU2 });
    suKienDsp(db, { party: "pty-s-an", order: "o-1", kind: "CLAIM", at: SAU });
    suKienDsp(db, { party: "pty-s-an", order: "o-1", kind: "REFUSE", at: SAU2 });
  }).r5, 0);
  assert.equal(dsp((db) => { addRow(db, { id: "h", order: "o-1", party: "pty-s-an", from: T1, to: SAU2 }); suKienDsp(db, { party: "pty-s-an", order: "o-1", kind: "REFUSE", at: SAU2 }); }).r5, 0);
  assert.equal(dsp((db) => {
    addRow(db, { id: "h", order: "o-1", party: "pty-s-an", from: SAU, to: SAU2 });
    suKienDsp(db, { party: "pty-s-an", order: "o-1", kind: "REFUSE", at: SAU2 });
    suKienDsp(db, { party: "pty-s-an", order: "o-1", kind: "CLAIM", at: SAU });
  }).r5, 1);
  // CLAIM của NGƯỜI KHÁC / ĐƠN KHÁC không tính.
  assert.equal(dsp((db) => {
    addOrder(db, "o-2");
    addRow(db, { id: "h", order: "o-1", party: "pty-s-an", from: SAU, to: SAU2 });
    suKienDsp(db, { party: "pty-s-admin", order: "o-1", kind: "CLAIM", at: SAU });
    suKienDsp(db, { party: "pty-s-an", order: "o-2", kind: "CLAIM", at: SAU });
    suKienDsp(db, { party: "pty-s-an", order: "o-1", kind: "REFUSE", at: SAU2 });
  }).r5, 1);
});

test("R-DSP-6: (a) dòng phụ trách mở sau mốc không có sự kiện → 1; (b) có ASSIGN cùng người, cùng đơn, cùng mốc → 0; (c) dòng mở TRƯỚC mốc → 0; sự kiện lệch mốc / lệch người → 1", () => {
  assert.equal(dsp((db) => addRow(db, { id: "h", order: "o-1", party: "pty-s-an", from: SAU, to: null })).r6, 1);
  assert.equal(dsp((db) => { addRow(db, { id: "h", order: "o-1", party: "pty-s-an", from: SAU, to: null }); suKienDsp(db, { party: "pty-s-an", order: "o-1", kind: "ASSIGN", at: SAU }); }).r6, 0);
  assert.equal(dsp((db) => { addRow(db, { id: "h", order: "o-1", party: "pty-s-an", from: SAU, to: null }); suKienDsp(db, { party: "pty-s-an", order: "o-1", kind: "CLAIM", at: SAU }); }).r6, 0);
  assert.equal(dsp((db) => addRow(db, { id: "h", order: "o-1", party: "pty-s-an", from: T1, to: null })).r6, 0);
  assert.equal(dsp((db) => { addRow(db, { id: "h", order: "o-1", party: "pty-s-an", from: SAU, to: null }); suKienDsp(db, { party: "pty-s-an", order: "o-1", kind: "ASSIGN", at: SAU2 }); }).r6, 1);
  assert.equal(dsp((db) => { addRow(db, { id: "h", order: "o-1", party: "pty-s-an", from: SAU, to: null }); suKienDsp(db, { party: "pty-s-admin", order: "o-1", kind: "ASSIGN", at: SAU }); }).r6, 1);
  assert.equal(dsp((db) => addRow(db, { id: "p", order: "o-1", party: "pty-s-an", from: SAU, to: null, kind: "PICKUP" })).r6, 0, "việc khác HANDLE không tính");
});

test("R-DSP-7: dòng gieo `gieo-han-muc` còn → 0; mất (gỡ trigger chỉ-thêm trong bài để xoá) → 1, và R-DSP-5/6 không lặng lẽ ra 0 nhờ mốc NULL bị bỏ qua", () => {
  assert.equal(dsp(() => {}).r7, 0);
  const r = dsp((db) => {
    db.exec("DROP TRIGGER dsp_refuse_policy_no_delete");
    db.exec("DELETE FROM dsp_refuse_policy WHERE id = 'gieo-han-muc'");
  });
  assert.equal(r.r7, 1);
});

// ---------------------------------------------------------------------------------------------------------------------
// R-DSP-8…12 (ADR-0142, migration 0138): Bán hàng phụ trách đơn (`dsp_sales_owner`) và lời mời (`dsp_sales_invite`). Tên trong mã: ô này KHÔNG phải ô `HANDLE`
// (Hướng dẫn viên); R-DSP-1…7 vẫn nói về `HANDLE`.
// ---------------------------------------------------------------------------------------------------------------------
function oBanHang(db: DatabaseSync, o: { id: string; order: string; party: string; to?: string | null }): void {
  db.prepare(`INSERT INTO dsp_sales_owner (id, order_id, party_id, valid_from_at, valid_to_at, created_at, created_by, updated_at, updated_by, closed_by) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, NULL, ?)`)
    .run(o.id, o.order, o.party, T1, o.to ?? null, T1, T1, o.to ? "s-admin" : null);
}
function loiMoiBanHang(db: DatabaseSync, o: { id: string; order: string; party: string; dong?: boolean }): void {
  db.prepare(`INSERT INTO dsp_sales_invite (id, order_id, invitee_party_id, invited_by, recorded_at, priority_until_at, closed_at, closed_by, outcome, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, NULL, ?, ?, ?, ?, ?, ?, NULL, ?, NULL)`).run(o.id, o.order, o.party, T1, T2, o.dong ? T3 : null, o.dong ? "s-admin" : null, o.dong ? "NHAN" : null, T1, T1);
}

test("R-DSP-8: hai ô Bán hàng phụ trách đang mở cùng một đơn là vi phạm (chỉ khi chỉ mục duy nhất bị gỡ); ô đã đóng và đơn khác không tính", () => {
  const db = build();
  addOrder(db, "o-1");
  addOrder(db, "o-2");
  oBanHang(db, { id: "a", order: "o-1", party: "pty-s-an", to: T2 });
  oBanHang(db, { id: "b", order: "o-1", party: "pty-s-admin" });
  oBanHang(db, { id: "c", order: "o-2", party: "pty-s-admin" });
  assert.equal(violations(db, one("R-DSP-8")), 0);
  assert.throws(() => oBanHang(db, { id: "d", order: "o-1", party: "pty-s-an" }), /UNIQUE/, "chỉ mục duy nhất chặn từ gốc");
  db.exec("DROP INDEX dsp_sales_owner_open_uq");
  oBanHang(db, { id: "d", order: "o-1", party: "pty-s-an" });
  assert.equal(violations(db, one("R-DSP-8")), 1, "bỏ chỉ mục thì kiểm này là lưới cuối");
});

test("R-DSP-9: hai lời mời đang mở cùng một đơn là vi phạm (chỉ khi chỉ mục duy nhất bị gỡ); lời mời đã khép không tính", () => {
  const db = build();
  addOrder(db, "o-1");
  loiMoiBanHang(db, { id: "a", order: "o-1", party: "pty-s-an", dong: true });
  loiMoiBanHang(db, { id: "b", order: "o-1", party: "pty-s-admin" });
  assert.equal(violations(db, one("R-DSP-9")), 0);
  assert.throws(() => loiMoiBanHang(db, { id: "c", order: "o-1", party: "pty-s-an" }), /UNIQUE/);
  db.exec("DROP INDEX dsp_sales_invite_open_uq");
  loiMoiBanHang(db, { id: "c", order: "o-1", party: "pty-s-an" });
  assert.equal(violations(db, one("R-DSP-9")), 1);
});

test("R-DSP-10 (cảnh báo): lời mời còn mở trên đơn đã huỷ = 1; đơn chưa huỷ, hoặc lời mời đã khép = 0", () => {
  const db = build();
  addOrder(db, "o-1");
  addOrder(db, "o-2");
  addOrder(db, "o-3");
  loiMoiBanHang(db, { id: "a", order: "o-1", party: "pty-s-an" });
  loiMoiBanHang(db, { id: "b", order: "o-2", party: "pty-s-an", dong: true });
  loiMoiBanHang(db, { id: "c", order: "o-3", party: "pty-s-an" });
  assert.equal(violations(db, one("R-DSP-10")), 0, "chưa đơn nào huỷ");
  for (const o of ["o-2", "o-3"]) {
    db.exec(`INSERT INTO ord_cancel_reason (id, order_id, reason_code, group_code, cancelled_date, created_at, updated_at) VALUES ('cr-${o}', '${o}', 'KHACH_DOI_Y', 'KHACH_HUY', '2026-09-21', '${T1}', '${T1}')`);
    db.exec(`UPDATE orders SET status = 'cancelled' WHERE id = '${o}'`);
  }
  assert.equal(violations(db, one("R-DSP-10")), 1, "chỉ lời mời MỞ trên đơn huỷ (o-3)");
});

test("R-DSP-11 (cảnh báo): người giữ ô Bán hàng phụ trách phải còn Bán hàng / Quản trị / Toàn quyền và không giữ Đối tác; Hướng dẫn viên thuần, tài khoản lai, hồ sơ không tài khoản = vi phạm", () => {
  const cases: [string, string, number][] = [
    ["An: còn SALES", "pty-s-an", 0],
    ["Quản trị", "pty-s-admin", 0],
    ["Bình: đã ngưng nhưng còn quyền SALES (lịch sử hợp lệ)", "pty-s-binh", 0],
    ["Cửu: chỉ còn FIELD — không phải Bán hàng", "pty-s-cuu", 1],
    ["Lai: còn SALES nhưng thêm Đối tác", "pty-s-lai", 1],
    ["Xa: hồ sơ không có tài khoản", "pty-xa", 1],
  ];
  for (const [what, party, n] of cases) {
    const db = build();
    addOrder(db, "o-1");
    oBanHang(db, { id: "a", order: "o-1", party });
    assert.equal(violations(db, one("R-DSP-11")), n, what);
  }
  const dong = build();
  addOrder(dong, "o-1");
  oBanHang(dong, { id: "a", order: "o-1", party: "pty-xa", to: T2 });
  assert.equal(violations(dong, one("R-DSP-11")), 0, "ô đã đóng không xét");
});

test("R-DSP-12: dòng gieo `gieo-ban-hang` của chính sách còn → 0; mất (gỡ trigger chỉ-thêm trong bài để xoá) → 1", () => {
  assert.equal(violations(build(), one("R-DSP-12")), 0);
  const db = build();
  db.exec("DROP TRIGGER dsp_sales_policy_no_delete");
  db.exec("DELETE FROM dsp_sales_policy WHERE id = 'gieo-ban-hang'");
  assert.equal(violations(db, one("R-DSP-12")), 1);
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0148 Đ1 (migration 0126): dấu huỷ ở ba bảng mức. R-PRC-7 = mọi bản chụp AUTO trỏ dòng mức CHƯA HUỶ chứa ngày chụp; R-PRC-1/2/5 bỏ qua dòng huỷ.
// Ca đỏ của R-PRC-7 đi đường mà trigger CHO PHÉP (rút ngắn / huỷ dòng mức là quyết định của máy chủ — CSDL không biết «đã chụp»): đúng lỗ mà kiểm này canh.
// ---------------------------------------------------------------------------------------------------------------------
/** Bản chụp AUTO hoa hồng SET tỷ lệ 1000 trỏ dòng mức `rule`, người hưởng `ben`, ngày chụp `ngay`; `manual` = bản MANUAL (ghi tay chỉ đổi người bán vẫn chép mã dòng). */
function chupMucSdl(db: DatabaseSync, o: { dv: string; rule: string; ben: string; ngay: string; supersedes?: string | null; manual?: boolean }): string {
  const id = `bc-${++soBanChup}`;
  const order = (db.prepare("SELECT order_id FROM order_service WHERE id = ?").get(o.dv) as { order_id: string }).order_id;
  db.prepare(
    `INSERT INTO ord_service_terms (id, order_id, order_service_id, beneficiary_party_id, commission_status, missing_reason, commission_kind, commission_rate_bp, commission_per_pax,
       commission_rule_id, supply_status, seller_party_id, supplier_party_id, cost_rate_bp, supply_term_id, source, reason, supersedes_id, captured_date,
       created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, 'SET', NULL, 'RATE', 1000, NULL, ?, 'MISSING', NULL, NULL, NULL, NULL, ?, ?, ?, ?, ?, NULL, ?, NULL)`,
  ).run(id, order, o.dv, o.ben, o.rule, o.manual ? "MANUAL" : "AUTO", o.manual ? "Đổi người bán sang nhà cung cấp" : null, o.supersedes ?? null, o.ngay, T1, T1);
  return id;
}
const huySdl = (db: DatabaseSync, bang: string, id: string) =>
  db.prepare(`UPDATE ${bang} SET voided_at = ?, voided_by = 'kt', updated_at = ?, updated_by = 'kt' WHERE id = ?`).run(T2, T2, id);

test("R-PRC-7: bản chụp AUTO trong khoảng ngày dòng mức → 0; rút ngắn dòng qua ngày chụp → vi phạm; huỷ dòng đã chụp → vi phạm; bản đã bị thay vẫn tính; bản MANUAL không tính", () => {
  const c = one("R-PRC-7");
  assert.equal(c.level, "fail");
  const db = build();
  toChucSdl(db, "dl-7", "TRAVEL_AGENCY");
  mucSdl(db, { id: "m7-a", party: "dl-7", scope: "SERVICE", catalog: "S1", tu: vnNgay(-30) });
  mucSdl(db, { id: "m7-b", party: "dl-7", scope: "SERVICE", catalog: "S2", tu: vnNgay(-30) });
  const [dv1] = donXacNhanSdl(db, "o-r7-1", T1);
  const [dv2] = donXacNhanSdl(db, "o-r7-2", T1);
  const bc1 = chupMucSdl(db, { dv: dv1!, rule: "m7-a", ben: "dl-7", ngay: vnNgay(-5) });
  chupMucSdl(db, { dv: dv2!, rule: "m7-b", ben: "dl-7", ngay: vnNgay(-5) });
  assert.equal(violations(db, c), 0, "ca xanh: hai bản chụp nằm trong khoảng ngày");
  chupMucSdl(db, { dv: dv1!, rule: "m7-a", ben: "dl-7", ngay: vnNgay(0), supersedes: bc1, manual: true });
  dongDongSdl(db, "prc_commission_rule", "m7-a", vnNgay(-3)); // đóng lùi: bản MANUAL hôm nay nằm ngoài, bản AUTO (đã bị thay) ngày −5 vẫn trong
  assert.equal(violations(db, c), 0, "bản MANUAL không xét (ngày chụp của nó là ngày ghi tay)");
  dongDongSdl(db, "prc_commission_rule", "m7-a", vnNgay(-6)); // rút ngắn tiếp: trigger cho (rút ngắn), nhưng bản AUTO ngày −5 nay nằm ngoài
  assert.equal(violations(db, c), 1, "rút ngắn qua ngày chụp — bản đã bị thay vẫn tính");
  huySdl(db, "prc_commission_rule", "m7-b");
  assert.equal(violations(db, c), 2, "huỷ dòng đã có bản chụp");
});

test("R-PRC-1 / R-PRC-2 / R-PRC-5 bỏ qua dòng đã huỷ (ADR-0148): dòng huỷ chồng ngày, trỏ vai đã tắt, hay trỏ hồ sơ đã thôi vai đều không báo", () => {
  const db = build();
  toChucSdl(db, "dl-h", "TRAVEL_AGENCY");
  mucSdl(db, { id: "mh-1", party: "dl-h", scope: "ALL" });
  huySdl(db, "prc_commission_rule", "mh-1");
  mucSdl(db, { id: "mh-2", party: "dl-h", scope: "ALL" }); // trigger cho chồng với dòng huỷ
  assert.equal(violations(db, one("R-PRC-1")), 0, "R-PRC-1: dòng huỷ không giữ chỗ");
  mucSdl(db, { id: "mh-3", role: "TAXI_DRIVER", scope: "ALL" });
  db.prepare("UPDATE prc_beneficiary_role SET active = 0, updated_at = ? WHERE role_type_code = 'TAXI_DRIVER'").run(T2);
  assert.equal(violations(db, one("R-PRC-2")), 1, "R-PRC-2: dòng chưa huỷ theo vai đã tắt vẫn báo");
  huySdl(db, "prc_commission_rule", "mh-3");
  assert.equal(violations(db, one("R-PRC-2")), 0, "R-PRC-2: dòng huỷ theo vai đã tắt không báo");
  dongVaiSdl(db, "dl-h", "TRAVEL_AGENCY");
  assert.equal(violations(db, one("R-PRC-5")), 1, "R-PRC-5: dòng chưa huỷ theo hồ sơ đã thôi vai vẫn báo");
  huySdl(db, "prc_commission_rule", "mh-2");
  assert.equal(violations(db, one("R-PRC-5")), 0, "R-PRC-5: dòng huỷ theo hồ sơ đã thôi vai không báo");
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0146 Đ1 + kế hoạch 2026-10-30 R-8 (T3): R-PRC-8 — luật bán CHƯA HẾT HẠN (kể cả luật sắp áp dụng; cùng vị từ CHUA_HET_HAN với R-PRC-2) trỏ loại đối tác không còn
// bật trong danh sách được hưởng. Trigger `prc_sales_block_role_ok` chặn lúc THÊM; tắt loại còn luật do route trả 409 — khe đua giữa kiểm và ghi chỉ kiểm này bắt.
// ---------------------------------------------------------------------------------------------------------------------
test("R-PRC-8 (ADR-0146 Đ1): luật bán chưa hết hạn trỏ loại đang tắt → đếm; luật đã kết thúc (hôm qua) không đếm; luật sắp áp dụng vẫn đếm; dữ liệu khoẻ → 0", () => {
  const c = one("R-PRC-8");
  assert.equal(c.level, "fail");
  assert.match(c.sql, /date\('now', '\+7 hours'\)/, "hôm nay theo giờ Việt Nam");
  const db = build();
  assert.equal(violations(db, c), 0, "chưa có luật");
  const luat = (id: string, role: string, tu: string, den: string | null) =>
    db.prepare(`INSERT INTO prc_sales_block (id, role_type_code, scope, catalog_code, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, ?, 'SERVICE', 'D1', ?, ?, ?, ?)`)
      .run(id, role, tu, den, T1, T1);
  luat("sb-1", "TAXI_DRIVER", vnNgay(-10), null);
  luat("sb-2", "HOTEL_RECEPTION", vnNgay(-10), vnNgay(-1)); // đã kết thúc từ hôm nay
  luat("sb-3", "COLLABORATOR", vnNgay(5), null); // sắp áp dụng
  luat("sb-4", "COLLABORATOR", vnNgay(5), vnNgay(4)); // sắp áp dụng rồi «Kết thúc ngay» ⇒ khoảng rỗng (R-1, ruling điều phối 30/10): coi như đã kết thúc
  assert.equal(violations(db, c), 0, "mọi loại đang bật");
  const tat = (role: string) => db.prepare("UPDATE prc_beneficiary_role SET active = 0, updated_at = ? WHERE role_type_code = ?").run(T2, role);
  tat("TAXI_DRIVER");
  assert.equal(violations(db, c), 1, "luật đang áp dụng trỏ loại đã tắt");
  tat("HOTEL_RECEPTION");
  assert.equal(violations(db, c), 1, "luật đã kết thúc không đếm");
  tat("COLLABORATOR");
  assert.equal(violations(db, c), 2, "luật sắp áp dụng vẫn đếm (tắt loại sẽ làm nó mất tác dụng lúc tới ngày); luật khoảng rỗng KHÔNG đếm");
  db.prepare("UPDATE prc_sales_block SET valid_to_date = ?, updated_at = ? WHERE id = 'sb-1'").run(vnNgay(-1), T3);
  assert.equal(violations(db, c), 1, "kết thúc luật → hết báo");
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0154 Đ1.7 + kế hoạch lượt 2 Task 1.4 (câu đã áp số 4): R-ORD-17w — đơn ĐÃ XÁC NHẬN, tạo SAU mốc phát hành (mốc = `MIN(created_at)` của `ord_partner_customer_policy`), người lập TỪNG
// giữ quyền Đối tác (kể cả dòng đã đóng), mà LƯỢT ĐẦU của một dịch vụ (chiều đi trước chiều về bất kể ngày — ruling R7 → ngày, trống sau → giờ có trước trống → giờ → id) chưa có giờ đón. Mức warn: đơn của tài khoản đã
// thôi quyền Đối tác xác nhận được qua `/status` (Đ1.7 — chấp nhận, có kiểm). Đơn văn phòng hợp lệ (không giờ, người lập chưa từng là Đối tác) KHÔNG bị đếm.
// ---------------------------------------------------------------------------------------------------------------------
let so17w = 0;
interface Chang17w { direction: "OUT" | "RETURN"; ngay: string | null; gio: string | null }
/** `build()` tắt khoá ngoại (như SQL gõ tay): bài kiểm CÂU KIỂM ĐỊNH KỲ, không kiểm lớp CSDL của đơn. */
function build17w(): DatabaseSync {
  const db = build();
  db.exec("PRAGMA foreign_keys = OFF");
  return db;
}
/**
 * Đơn + các dịch vụ `dvs` (mỗi dịch vụ một mảng chặng; id `l17-<n>-<d>-<i>`); `status` đặt sau cùng (gỡ hai trigger «xác nhận cần chuyến / ngày chặng» để dựng được chặng không ngày).
 * Trả `legIds[d][i]` theo đúng thứ tự khai.
 */
function don17w(db: DatabaseSync, o: { staff: string; dvs: Chang17w[][]; taoLuc?: string; status?: "draft" | "confirmed"; xacNhanLuc?: string }): { order: string; legIds: string[][] } {
  const n = ++so17w;
  const order = `o17-${n}`;
  const luc = o.taoLuc ?? new Date(Date.now() + 60_000).toISOString();
  db.prepare("INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at) VALUES (?, ?, ?, 'draft', 'K', '0900000009', ?, ?)").run(order, `TD17-${n}`, o.staff, luc, luc);
  const legIds = o.dvs.map((legs, d) => {
    db.prepare("INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult, depart_date) VALUES (?, ?, ?, 'ZH1', 'Tour', 'perPax', 2, '2026-10-05')").run(`sv17-${n}-${d}`, order, d);
    return legs.map((l, i) => {
      const id = `l17-${n}-${d}-${i}`;
      db.prepare(`INSERT INTO ord_transfer_leg (id, order_id, order_service_id, direction, pickup_date, pickup_time, pickup_place, dropoff_place, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, 'Khách sạn', 'Bến', ?, ?)`).run(id, order, `sv17-${n}-${d}`, l.direction, l.ngay, l.gio, luc, luc);
      return id;
    });
  });
  if ((o.status ?? "confirmed") === "confirmed") {
    db.exec("DROP TRIGGER IF EXISTS orders_confirm_requires_leg_date");
    db.exec("DROP TRIGGER IF EXISTS orders_confirm_requires_trip");
    db.prepare("UPDATE orders SET status = 'confirmed', confirmed_at = ? WHERE id = ?").run(o.xacNhanLuc ?? null, order);
  }
  return { order, legIds };
}

test("R-ORD-17w (ADR-0154 Đ1.7): đơn xác nhận SAU mốc, người lập từng giữ Đối tác (kể cả đã thôi), lượt đầu Đón không giờ → đếm (warn); đơn văn phòng, đơn trước mốc, có giờ, Không đón, đơn nháp → không đếm", () => {
  const c = one("R-ORD-17w");
  assert.equal(c.level, "warn", "mức cảnh báo vĩnh viễn: thoát 1 sẽ dừng trien-khai, và đơn của tài khoản đã thôi quyền Đối tác xác nhận được (Đ1.7)");
  assert.match(c.sql, /ord_partner_customer_policy/, "mốc = MIN(created_at) của bảng chính sách mới");
  assert.doesNotMatch(c.sql, /valid_to_at/, "người lập từng giữ quyền, KỂ CẢ dòng đã đóng — không lọc valid_to_at");
  const db = build17w();
  const D = "2026-10-05";
  const dich = (legs: Chang17w[]): Chang17w[][] => [legs];
  assert.equal(violations(db, c), 0, "chưa đơn nào");
  // đơn văn phòng hợp lệ: s-an chưa từng là Đối tác, không giờ → 0
  don17w(db, { staff: "s-an", dvs: dich([{ direction: "OUT", ngay: D, gio: null }]) });
  assert.equal(violations(db, c), 0, "đơn văn phòng Đón không giờ vẫn hợp lệ (tiêu chí j)");
  // tài khoản lai còn giữ PARTNER: lượt đầu Đón không giờ → đếm
  don17w(db, { staff: "s-lai", dvs: dich([{ direction: "OUT", ngay: D, gio: null }]) });
  assert.equal(violations(db, c), 1, "người lập giữ quyền Đối tác, Đón không giờ");
  // đã THÔI quyền Đối tác (đóng dòng) vẫn đếm — kể cả dòng đã đóng — cho đơn tạo từ đây
  db.exec("UPDATE stf_permission SET valid_to_at = valid_from_at WHERE id = 'stp-lai-partner'");
  assert.equal(violations(db, c), 1, "đóng dòng PARTNER không làm đơn cũ biến mất khỏi kiểm");
  don17w(db, { staff: "s-lai", dvs: dich([{ direction: "OUT", ngay: D, gio: null }]) });
  assert.equal(violations(db, c), 2, "đơn xác nhận qua /status của tài khoản đã thôi quyền Đối tác (Đ1.7) — cảnh báo");
  // trước mốc phát hành: không đếm
  don17w(db, { staff: "s-lai", dvs: dich([{ direction: "OUT", ngay: D, gio: null }]), taoLuc: T1 });
  assert.equal(violations(db, c), 2, "đơn tạo trước mốc");
  // có giờ, Không đón, đơn nháp: không đếm
  don17w(db, { staff: "s-lai", dvs: dich([{ direction: "OUT", ngay: D, gio: "08:00" }]) });
  don17w(db, { staff: "s-lai", dvs: dich([]) });
  don17w(db, { staff: "s-lai", dvs: dich([{ direction: "OUT", ngay: D, gio: null }]), status: "draft" });
  assert.equal(violations(db, c), 2, "có giờ / Không đón / đơn nháp không đếm");
  // chiều đi trống giờ nhưng chiều về có giờ: lượt đầu là chiều đi → đếm (khác legs[0] của xepChang)
  don17w(db, { staff: "s-lai", dvs: dich([{ direction: "RETURN", ngay: D, gio: "16:00" }, { direction: "OUT", ngay: D, gio: null }]) });
  assert.equal(violations(db, c), 3, "chiều đi trống, chiều về có giờ gợi ý cùng ngày");
  don17w(db, { staff: "s-lai", dvs: dich([{ direction: "RETURN", ngay: D, gio: null }]) });
  assert.equal(violations(db, c), 4, "chỉ chiều về, không giờ (tiêu chí k)");
  // R7 (kiểm độc lập N-3): chiều về ở NGÀY SỚM HƠN có giờ gợi ý, chiều đi ngày sau không giờ ⇒ lượt đầu vẫn là chiều đi (chiều đi trước chiều về bất kể ngày) ⇒ đếm
  don17w(db, { staff: "s-lai", dvs: dich([{ direction: "RETURN", ngay: D, gio: "16:00" }, { direction: "OUT", ngay: "2026-10-09", gio: null }]) });
  assert.equal(violations(db, c), 5, "R7: chiều về ngày sớm hơn có giờ không đẩy chiều đi không giờ ra khỏi kiểm");
  // mỗi đơn chỉ đếm MỘT lần dù nhiều dịch vụ thiếu giờ
  don17w(db, { staff: "s-lai", dvs: [[{ direction: "OUT", ngay: D, gio: null }], [{ direction: "OUT", ngay: D, gio: null }]] });
  assert.equal(violations(db, c), 6, "đơn nhiều dịch vụ thiếu giờ: đếm đơn, không đếm dịch vụ");
  // hai chiều đi cùng ngày, một có giờ một trống: giờ có trước ⇒ lượt đầu có giờ ⇒ không đếm
  don17w(db, { staff: "s-lai", dvs: dich([{ direction: "OUT", ngay: D, gio: null }, { direction: "OUT", ngay: D, gio: "08:00" }]) });
  assert.equal(violations(db, c), 6, "giờ có trước giờ trống: lượt đầu đã có giờ");
  // chiều đi có giờ, chiều về ngày sớm hơn không giờ: lượt đầu = chiều đi (có giờ) ⇒ không đếm
  don17w(db, { staff: "s-lai", dvs: dich([{ direction: "RETURN", ngay: D, gio: null }, { direction: "OUT", ngay: "2026-10-09", gio: "07:00" }]) });
  assert.equal(violations(db, c), 6, "R7: chiều đi có giờ thì chiều về không giờ không cần");
});

test("R-ORD-17w và changDauCuaDichVu chọn CÙNG lượt: trên mỗi ca xếp chặng, kiểm định kỳ đếm đơn ⇔ thieuGioChangDau báo thiếu (một thứ tự cho máy chủ và kiểm định kỳ)", async () => {
  const { thieuGioChangDau } = await import("./shared/chang-dua-don.ts");
  const c = one("R-ORD-17w");
  const db = build17w();
  const D = "2026-10-05";
  const D2 = "2026-10-06";
  const ca: { ten: string; legs: Chang17w[] }[] = [
    { ten: "Đón không giờ", legs: [{ direction: "OUT", ngay: D, gio: null }] },
    { ten: "Có giờ", legs: [{ direction: "OUT", ngay: D, gio: "08:00" }] },
    { ten: "chiều đi trống + chiều về có giờ cùng ngày", legs: [{ direction: "OUT", ngay: D, gio: null }, { direction: "RETURN", ngay: D, gio: "16:00" }] },
    { ten: "chỉ chiều về không giờ", legs: [{ direction: "RETURN", ngay: D, gio: null }] },
    { ten: "chiều về ngày sớm hơn có giờ, chiều đi ngày sau trống", legs: [{ direction: "RETURN", ngay: D, gio: "16:00" }, { direction: "OUT", ngay: D2, gio: null }] },
    { ten: "hai chiều đi cùng ngày: 09:30 và trống", legs: [{ direction: "OUT", ngay: D, gio: "09:30" }, { direction: "OUT", ngay: D, gio: null }] },
    { ten: "hai chiều đi cùng ngày: trống và 09:30", legs: [{ direction: "OUT", ngay: D, gio: null }, { direction: "OUT", ngay: D, gio: "09:30" }] },
    { ten: "ngày trống xếp sau", legs: [{ direction: "OUT", ngay: null, gio: null }, { direction: "OUT", ngay: D, gio: "08:00" }] },
    { ten: "ngày sớm hơn thắng dù trống giờ", legs: [{ direction: "OUT", ngay: D, gio: null }, { direction: "OUT", ngay: D2, gio: "08:00" }] },
    { ten: "chiều về và chiều đi cùng ngày đều có giờ", legs: [{ direction: "RETURN", ngay: D, gio: "07:00" }, { direction: "OUT", ngay: D, gio: "16:00" }] },
    { ten: "chiều về có giờ, chiều đi trống, ngày chiều về TRỐNG", legs: [{ direction: "RETURN", ngay: null, gio: "07:00" }, { direction: "OUT", ngay: D, gio: null }] },
  ];
  let mong = 0;
  for (const k of ca) {
    const { order, legIds } = don17w(db, { staff: "s-lai", dvs: [k.legs] });
    const phuMay = thieuGioChangDau([{ id: "dv", legs: k.legs.map((l, i) => ({ id: legIds[0]![i]!, direction: l.direction, pickupDate: l.ngay, pickupTime: l.gio })) }]).length > 0;
    if (phuMay) mong++;
    assert.equal(violations(db, c), mong, `${k.ten} (${order}): máy chủ ${phuMay ? "báo thiếu" : "không báo"} nên kiểm định kỳ phải ${phuMay ? "đếm thêm" : "giữ nguyên"}`);
  }
  assert.ok(mong >= 5 && mong < ca.length, "chống bài rỗng: có ca đếm và có ca không đếm");
});

test("R-ORD-17w (ADR-0193 mục 6): chỉ đếm đơn xác nhận khi công tắc «Bắt buộc giờ đón» BẬT — dòng chính sách hiệu lực tại confirmed_at; Tắt ⇒ không đếm; không có dòng (xác nhận trước ngày gieo) ⇒ coi là Bật", () => {
  const c = one("R-ORD-17w");
  assert.equal(c.level, "warn", "giữ mức cảnh báo");
  assert.match(c.sql, /ord_pickup_time_policy/, "đọc dòng chính sách hiệu lực tại giờ xác nhận");
  const db = build17w();
  const D = "2026-10-05";
  const sau = (phut: number) => new Date(Date.now() + phut * 60_000).toISOString();
  const thieuGio = (xacNhanLuc: string) => don17w(db, { staff: "s-lai", dvs: [[{ direction: "OUT", ngay: D, gio: null }]], xacNhanLuc });
  db.prepare("INSERT INTO ord_pickup_time_policy (id, required, valid_from_at, created_at, updated_at) VALUES ('tat', 0, ?1, ?1, ?1)").run(sau(10));
  db.prepare("INSERT INTO ord_pickup_time_policy (id, required, valid_from_at, created_at, updated_at) VALUES ('bat-lai', 1, ?1, ?1, ?1)").run(sau(30));
  assert.equal(violations(db, c), 0);
  thieuGio(sau(5));
  assert.equal(violations(db, c), 1, "xác nhận khi còn dòng gieo Bật ⇒ đếm như hôm nay");
  thieuGio(sau(20));
  assert.equal(violations(db, c), 1, "xác nhận khi Tắt ⇒ hợp lệ, không đếm");
  thieuGio(sau(40));
  assert.equal(violations(db, c), 2, "Bật lại ⇒ đếm");
  thieuGio("2000-01-01T00:00:00.000Z");
  assert.equal(violations(db, c), 3, "xác nhận trước ngày gieo (không dòng nào hiệu lực) ⇒ coi là Bật, vẫn đếm (khớp docBatBuocGioDon)");
});

test("R-ORD-17w (ADR-0228 Đ3): KHÔNG đếm đơn xác nhận lúc công tắc «Đơn đối tác không cần giờ đón» BẬT — dòng hiệu lực tại confirmed_at; Tắt lại ⇒ đếm; không có dòng ⇒ coi là Tắt", () => {
  const c = one("R-ORD-17w");
  assert.match(c.sql, /ord_partner_pickup_time_optional_policy/);
  const db = build17w();
  const D = "2026-10-05";
  const sau = (phut: number) => new Date(Date.now() + phut * 60_000).toISOString();
  const thieuGio = (xacNhanLuc: string) => don17w(db, { staff: "s-lai", dvs: [[{ direction: "OUT", ngay: D, gio: null }]], xacNhanLuc });
  db.prepare("INSERT INTO ord_partner_pickup_time_optional_policy (id, khong_can, valid_from_at, created_at, updated_at) VALUES ('bat', 1, ?1, ?1, ?1)").run(sau(10));
  db.prepare("INSERT INTO ord_partner_pickup_time_optional_policy (id, khong_can, valid_from_at, created_at, updated_at) VALUES ('tat-lai', 0, ?1, ?1, ?1)").run(sau(30));
  thieuGio(sau(5));
  assert.equal(violations(db, c), 1, "xác nhận khi còn dòng gieo Tắt ⇒ đếm như hôm nay");
  thieuGio(sau(20));
  assert.equal(violations(db, c), 1, "xác nhận khi Bật ⇒ cố ý, không đếm");
  thieuGio(sau(40));
  assert.equal(violations(db, c), 2, "Tắt lại ⇒ đếm");
  thieuGio("2000-01-01T00:00:00.000Z");
  assert.equal(violations(db, c), 3, "không dòng nào hiệu lực ⇒ coi là Tắt (khớp docKhongCanGioDon)");
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// R-CRD-1, R-CRD-2 (ADR-0168 Đ2 mục 1, 7; migration 0141): hình thức thanh toán và hạn trả đi cùng nhau.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("R-CRD-1 / R-CRD-2: Trả sau đã xác nhận thiếu hạn trả, hoặc Trả trước có hạn trả → vi phạm; đủ cặp / còn nháp → 0", () => {
  const db = build();
  const c1 = one("R-CRD-1");
  const c2 = one("R-CRD-2");
  assert.deepEqual([c1.level, c2.level], ["fail", "fail"]);
  /** Đơn nháp có hình thức `term`; `xacNhan` đưa lên «Đã xác nhận» (hình thức chỉ đổi được lúc nháp); `han` gán sau cùng (cột hạn trả không bị khoá). */
  const don = (term: string, xacNhan: boolean, han: string | null): string => {
    const { order } = donKhach(db, [{ adult: 1 }], "draft");
    db.prepare("UPDATE orders SET payment_term = ? WHERE id = ?").run(term, order);
    if (xacNhan) db.prepare("UPDATE orders SET status = 'confirmed', confirmed_at = ? WHERE id = ?").run(T1, order);
    if (han !== null) db.prepare("UPDATE orders SET credit_due_date = ? WHERE id = ?").run(han, order);
    return order;
  };
  don("CREDIT", true, "2026-11-20");
  don("CREDIT", false, null);
  assert.deepEqual([violations(db, c1), violations(db, c2)], [0, 0], "đơn Trả sau nháp chưa cần hạn; đơn xác nhận có đủ hạn");
  don("CREDIT", true, null);
  assert.equal(violations(db, c1), 1, "đơn Trả sau đã xác nhận mà thiếu hạn trả");
  don("PREPAID", false, "2026-11-20");
  assert.equal(violations(db, c2), 1, "đơn Trả trước mà có hạn trả");
});

test("R-CRD-4: đơn Trả sau đã xác nhận phải đủ hai mốc giờ, hết ân hạn không trước hạn trả; đơn Trả trước không có mốc giờ", () => {
  const db = build();
  const c = one("R-CRD-4");
  assert.equal(c.level, "fail");
  const don = (term: string, xacNhan: boolean, han: string | null, het: string | null): string => {
    const { order } = donKhach(db, [{ adult: 1 }], "draft");
    db.prepare("UPDATE orders SET payment_term = ? WHERE id = ?").run(term, order);
    if (xacNhan) db.prepare("UPDATE orders SET status = 'confirmed', confirmed_at = ? WHERE id = ?").run(T1, order);
    db.prepare("UPDATE orders SET credit_due_at = ?, credit_grace_until = ? WHERE id = ?").run(han, het, order);
    return order;
  };
  don("CREDIT", true, "2026-11-20T03:00:00.000Z", "2026-11-20T15:00:00.000Z");
  don("CREDIT", false, null, null);
  assert.equal(violations(db, c), 0, "đủ cặp; nháp chưa cần mốc");
  don("CREDIT", true, "2026-11-20T03:00:00.000Z", null);
  assert.equal(violations(db, c), 1, "thiếu hết ân hạn");
  don("CREDIT", true, "2026-11-20T03:00:00.000Z", "2026-11-19T03:00:00.000Z");
  assert.equal(violations(db, c), 2, "hết ân hạn trước hạn trả");
  don("PREPAID", false, "2026-11-20T03:00:00.000Z", "2026-11-20T03:00:00.000Z");
  assert.equal(violations(db, c), 3, "đơn Trả trước có mốc giờ");
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// R-CRD-5 (ADR-0181 Đ2 (c)): hạn mức Trả sau còn mở trên hồ sơ không còn vai được hưởng.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("R-CRD-5: hạn mức còn mở trên hồ sơ đã hết vai được hưởng → cảnh báo, nêu hồ sơ; còn vai được hưởng (kể cả vai khác), hạn mức đã đóng, vai nội bộ không có hạn mức → 0", () => {
  const db = build();
  const c = one("R-CRD-5");
  assert.deepEqual([c.level, c.mode], ["warn", "rows"]);
  const hoSo = (id: string, vai: string[]): void => {
    db.exec(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('${id}', 'ORGANIZATION', 'Đại lý ${id}', 1, '${T1}', '${T1}')`);
    vai.forEach((v, i) => db.exec(`INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('${id}-r${i}', '${id}', '${v}', '2026-01-01', '${T1}', '${T1}')`));
    // Thêm hạn mức lúc vai còn mở (trigger 0141 đòi vai được hưởng).
    db.exec(`INSERT INTO bil_credit_limit (id, party_id, limit_amount, term_days, term_hours, grace_hours, valid_from_date, valid_to_date, reason, created_at, created_by, updated_at, updated_by)
             VALUES ('hm-${id}', '${id}', 1000000, 2, 36, 0, '2026-09-01', NULL, NULL, '${T1}', NULL, '${T1}', NULL)`);
  };
  const thoiVai = (rid: string): void => { db.exec(`UPDATE pty_party_role SET valid_to_date = '2026-09-20', updated_at = '${T2}' WHERE id = '${rid}'`); };
  hoSo("pty-a", ["TRAVEL_AGENCY"]);
  hoSo("pty-b", ["TRAVEL_AGENCY", "COLLABORATOR"]);
  hoSo("pty-c", ["TRAVEL_AGENCY"]);
  assert.equal(violations(db, c), 0, "mọi hồ sơ còn vai được hưởng");
  thoiVai("pty-a-r0");
  thoiVai("pty-b-r0"); // còn Cộng tác viên
  thoiVai("pty-c-r0");
  db.exec(`UPDATE bil_credit_limit SET valid_to_date = '2026-09-19', updated_at = '${T2}' WHERE id = 'hm-pty-c'`); // đã đóng đúng
  assert.deepEqual(db.prepare(c.sql).all().map((r) => (r as { party_id: string }).party_id), ["pty-a"]);
  assert.equal(violations(db, c), 1, "chỉ hồ sơ hết vai mà hạn mức còn mở");
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// R-CRD-6 (ADR-0230 Đ1 mục 3; migration 0187 phần A): đơn Trả sau đã qua nháp (không huỷ) phải mang loại Trả sau `credit_basis`.
// R-CRD-7 (ADR-0230 Đ2; migration 0187 phần B): đơn mang dòng «Trả lúc check-in» hiệu lực bật phải là Thanh toán ngay.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("R-CRD-6: đơn Trả sau đã xác nhận thiếu loại Trả sau → vi phạm; có loại / còn nháp / đã huỷ / Thanh toán ngay → 0", () => {
  const db = build();
  const c = one("R-CRD-6");
  assert.equal(c.level, "fail");
  const don = (term: string, trangThai: "draft" | "confirmed" | "cancelled", loai: string | null): string => {
    const { order } = donKhach(db, [{ adult: 1 }], "draft");
    db.prepare("UPDATE orders SET payment_term = ? WHERE id = ?").run(term, order);
    if (trangThai === "cancelled") db.exec("DROP TRIGGER IF EXISTS orders_cancel_requires_reason"); // bài chỉ cần trạng thái, không cần lý do huỷ
    if (trangThai !== "draft") db.prepare("UPDATE orders SET status = ?, confirmed_at = ? WHERE id = ?").run(trangThai, T1, order);
    if (loai !== null) {
      db.exec("DROP TRIGGER IF EXISTS orders_credit_basis_guard"); // gieo thẳng loại (bài không đi đường lô xác nhận)
      db.prepare("UPDATE orders SET credit_basis = ? WHERE id = ?").run(loai, order);
    }
    return order;
  };
  don("CREDIT", "confirmed", "LIMIT");
  don("CREDIT", "confirmed", "SERVICE");
  don("CREDIT", "draft", null);
  don("CREDIT", "cancelled", null);
  don("PREPAID", "confirmed", null);
  assert.equal(violations(db, c), 0);
  don("CREDIT", "confirmed", null);
  assert.equal(violations(db, c), 1, "Trả sau đã xác nhận mà không có loại");
});

// R-CRD-8 (ADR-0273; migration 0239): dòng duyệt trả sau và đơn đi cùng nhau; R-CRD-6 không tính đơn «Trả sau theo duyệt» (cột loại để trống, có dòng duyệt).
test("R-CRD-8 và R-CRD-6: đơn Trả sau theo duyệt (có dòng duyệt, cột loại trống) → 0 ở cả hai; dòng duyệt của đơn còn Thanh toán ngay → R-CRD-8 vi phạm", () => {
  const db = build();
  const [c6, c8] = [one("R-CRD-6"), one("R-CRD-8")];
  assert.equal(c8.level, "fail");
  const donXacNhan = (): string => {
    const { order } = donKhach(db, [{ adult: 1 }], "draft");
    db.prepare("UPDATE orders SET status = 'confirmed', confirmed_at = ? WHERE id = ?").run(T1, order);
    return order;
  };
  const dongDuyet = (order: string) => db.prepare(`INSERT INTO ord_credit_approval (order_id, reason, debt_amount, order_ceiling, party_ceiling, term_hours, grace_hours, self_approved, created_at, created_by, updated_at, updated_by)
    VALUES (?, 'đối tác quen', 100000, 5000000, 10000000, 72, 24, 0, ?, 's-thu', ?, 's-thu')`).run(order, T1, T1);
  // Đúng đường của lô duyệt: dòng duyệt trước, rồi đổi đơn sang Trả sau kèm hai mốc hạn.
  const duyet = donXacNhan();
  dongDuyet(duyet);
  db.prepare("UPDATE orders SET payment_term = 'CREDIT', credit_due_at = '2026-12-20T03:00:00.000Z', credit_grace_until = '2026-12-21T03:00:00.000Z', credit_due_date = '2026-12-20' WHERE id = ?").run(duyet);
  assert.equal(violations(db, c6), 0, "đơn theo duyệt không phải «thiếu loại»");
  assert.equal(violations(db, c8), 0);
  // Dòng duyệt mồ côi: đơn còn Thanh toán ngay.
  const moCoi = donXacNhan();
  dongDuyet(moCoi);
  assert.equal(violations(db, c8), 1, "dòng duyệt của đơn còn Thanh toán ngay");
  assert.equal(violations(db, c6), 0);
});

test("R-CRD-7: đơn mang «Trả lúc check-in» hiệu lực bật mà hình thức khác Thanh toán ngay → vi phạm; dòng đã tắt hoặc đơn Thanh toán ngay → 0", () => {
  const db = build();
  const c = one("R-CRD-7");
  assert.equal(c.level, "fail");
  let n = 0;
  const chon = (order: string, enabled: number) =>
    db.prepare("INSERT INTO ord_checkin_payment (id, order_id, enabled, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, NULL, ?, NULL)")
      .run(`ck-${++n}`, order, enabled, `2026-11-23T03:00:00.00${n}Z`, T1, T1);
  const a = donKhach(db, [{ adult: 1 }], "draft").order;
  chon(a, 1);
  const b = donKhach(db, [{ adult: 1 }], "draft").order;
  chon(b, 1);
  chon(b, 0);
  db.prepare("UPDATE orders SET payment_term = 'CREDIT' WHERE id = ?").run(b); // đã tắt rồi mới đổi sang Trả sau: hợp lệ
  assert.equal(violations(db, c), 0);
  db.prepare("UPDATE orders SET payment_term = 'CREDIT' WHERE id = ?").run(a); // nháp đổi hình thức không qua máy chủ
  assert.equal(violations(db, c), 1, "dòng bật trên đơn Trả sau");
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// R-KT-1 (ADR-0178 Đ1 mục 3; migration 0144): đơn mang dấu Tắt chỉ có khoản khách trả còn hiệu lực do hồ sơ người lập thu.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("R-KT-1: đơn dấu Tắt có khoản khách trả còn hiệu lực với người thu khác người lập → vi phạm; đơn dấu Bật / không dấu, khoản đã đảo, khoản hoàn → 0", () => {
  const db = build();
  const c = one("R-KT-1");
  assert.equal(c.level, "fail");
  assert.equal(violations(db, c), 0, "dữ liệu sạch");
  // Dựng ca vi phạm: gỡ trigger đường ghi (bất biến là lưới cho dữ liệu cũ / SQL tay) và khoá dấu (chụp NULL → 0 sau khi tạo đơn).
  db.exec("DROP TRIGGER bil_receipt_partner_channel; DROP TRIGGER orders_company_collects_locked;");
  const don = (dau: number | null): string => {
    const { order } = donKhach(db, [{ adult: 1 }]);
    if (dau !== null) db.prepare("UPDATE orders SET company_collects_snapshot = ? WHERE id = ?").run(dau, order);
    return order;
  };
  const tat = don(0);
  const bat = don(1);
  const khong = don(null);
  // Hồ sơ người lập (s-an) thu ở đơn Tắt: hợp lệ.
  lanThuBil(db, { id: "kt-ok", order: tat, amount: 100000 });
  // Công ty / người khác thu ở đơn Bật và đơn không dấu: hợp lệ.
  lanThuBil(db, { id: "kt-bat", order: bat, amount: 100000, role: "COMPANY", party: chuCongTy(db) });
  lanThuBil(db, { id: "kt-khong", order: khong, amount: 100000, role: "COMPANY", party: chuCongTy(db) });
  assert.equal(violations(db, c), 0, "người lập thu ở đơn Tắt; người khác thu ở đơn Bật / không dấu");
  // Khoản hoàn cho khách ở đơn Tắt, người thu khác: miễn (tiền ra).
  lanThuBil(db, { id: "kt-hoan", order: tat, amount: 50000, kind: "CUSTOMER_REFUND", role: "COMPANY", party: chuCongTy(db) });
  assert.equal(violations(db, c), 0, "khoản hoàn không tính");
  // Công ty thu ở đơn Tắt ⇒ vi phạm đúng đơn đó.
  lanThuBil(db, { id: "kt-sai", order: tat, amount: 70000, role: "COMPANY", party: chuCongTy(db) });
  assert.equal(violations(db, c), 1);
  const dong = db.prepare(c.sql.replace(/\s+/g, " ").trim()).all() as Record<string, unknown>[];
  assert.ok(JSON.stringify(dong).includes(tat), "kết quả nêu mã đơn vi phạm");
  // Người thu trống ở đơn Tắt cũng là vi phạm (NULL-safe).
  const tat2 = don(0);
  lanThuBil(db, { id: "kt-null", order: tat2, amount: 10000, role: "UNKNOWN" });
  assert.equal(violations(db, c), 2, "người thu trống ở một đơn Tắt khác (mỗi đơn một dòng, dù nhiều khoản sai)");
  // Khoản vi phạm bị đảo ⇒ hết báo (dòng đảo chép người thu của gốc, không tính).
  lanThuBil(db, { id: "kt-sai-dao", order: tat, amount: 70000, kind: "CUSTOMER_PAYMENT", role: "COMPANY", party: chuCongTy(db), reverses: "kt-sai" });
  lanThuBil(db, { id: "kt-null-dao", order: tat2, amount: 10000, role: "UNKNOWN", reverses: "kt-null" });
  assert.equal(violations(db, c), 0, "khoản đã đảo không còn hiệu lực");
});

test("R-VC-36 (ADR-0184): xuất bến thiếu giấy tờ phải có dòng cho phép khớp chuyến / xe / loại, Kiểm định + Bảo hiểm + không lý do chỉ do Toàn quyền ghi → sạch 0; lệch (a) và vượt quyền (b) → đếm (warn)", () => {
  const c = one("R-VC-36");
  assert.equal(c.level, "warn");
  const db = tho(); // tho() đã gỡ trigger vc_trip% (kể cả bảng cho phép và dòng con) — ca đỏ gieo thẳng
  db.exec(`INSERT INTO vc_departure_rule (id, min_capacity, subject, vehicle_document_type_code, person_document_type_code, valid_from_at, created_at, updated_at)
           VALUES ('ru-xe', 1, 'VEHICLE', 'INSPECTION', NULL, '${T1}', '${T1}', '${T1}'), ('ru-dk', 1, 'VEHICLE', 'REGISTRATION', NULL, '${T1}', '${T1}', '${T1}'), ('ru-tx', 1, 'DRIVER', NULL, 'GPLX', '${T1}', '${T1}', '${T1}')`);
  db.exec(`INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES ('stp-admin-sa36', 's-admin', 'SUPER_ADMIN', '${T1}', '${T1}', '${T1}')`);
  const t = chuyenTho(db);
  const t2 = chuyenTho(db, { xe: "xe-2" });
  const chup = (trip: string, xeId: string, ketQua = "DAT") => {
    const id = `ck36-${++soVc}`;
    db.prepare(`INSERT INTO vc_trip_departure_check (id, trip_id, cmd_id, policy_id, ket_qua, vehicle_id, plate_number, passenger_capacity, owner_party_id, driver_party_id,
        rest_minutes_used, checked_at, created_at, updated_at) VALUES (?, ?, ?, 'pol', ?, ?, '79B-000.36', 15, 'p-cty', 'p-cty', 0, ?, ?, ?)`).run(id, trip, "c".repeat(36), ketQua, xeId, T2, T2, T2);
    return id;
  };
  const dong = (ck: string, rule: string, loai: string, waiver: string | null) =>
    db.prepare(`INSERT INTO vc_trip_departure_check_item (id, check_id, item_kind, document_type_code, rule_id, waiver_id, created_at, updated_at) VALUES (?, ?, 'DIEU_KIEN', ?, ?, ?, ?, ?)`)
      .run(`it36-${++soVc}`, ck, loai, rule, waiver, T2, T2);
  const cho = (trip: string, xeId: string, o: { loai?: string; ly?: string | null; nguoi?: string | null } = {}) => {
    const id = `wv36-${++soVc}`;
    db.prepare(`INSERT INTO vc_trip_departure_waiver (id, trip_id, cmd_id, vehicle_id, document_type_code, reason_code, created_at, created_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, trip, "d".repeat(36), xeId, o.loai ?? "REGISTRATION", o.ly === undefined ? "THIEU_GIAY_GIA_HAN" : o.ly, T2, o.nguoi === undefined ? "s-an" : o.nguoi, T2);
    return id;
  };
  assert.equal(violations(db, c), 0, "chưa có gì");
  // Sạch: Quản trị (có lý do) cho Đăng ký; Toàn quyền cho Kiểm định không lý do; bản chụp KHÔNG ĐẠT có dòng điều kiện không cần dòng cho phép.
  const w1 = cho(t, "xe-1");
  dong(chup(t, "xe-1"), "ru-dk", "REGISTRATION", w1);
  cho(t, "xe-1", { loai: "INSPECTION", ly: null, nguoi: "s-admin" });
  dong(chup(t, "xe-1", "KHONG_DAT"), "ru-xe", "INSPECTION", null);
  assert.equal(violations(db, c), 0, "ca sạch");
  // (a) dòng điều kiện của bản chụp ĐẠT: không trỏ / trỏ lệch loại / lệch xe / lệch chuyến / điều kiện của tài xế.
  dong(chup(t, "xe-1"), "ru-dk", "REGISTRATION", null);
  assert.equal(violations(db, c), 1, "(a) không trỏ dòng cho phép");
  dong(chup(t, "xe-1"), "ru-xe", "INSURANCE_X", w1);
  assert.equal(violations(db, c), 2, "(a) trỏ lệch loại giấy");
  dong(chup(t, "xe-2"), "ru-dk", "REGISTRATION", w1);
  assert.equal(violations(db, c), 3, "(a) trỏ lệch xe");
  dong(chup(t2, "xe-2"), "ru-dk", "REGISTRATION", cho(t, "xe-2"));
  assert.equal(violations(db, c), 4, "(a) trỏ dòng của chuyến khác");
  dong(chup(t, "xe-1"), "ru-tx", "REGISTRATION", w1);
  assert.equal(violations(db, c), 5, "(a) điều kiện của tài xế không được dòng cho phép cho qua");
  dong(chup(t, "xe-1"), "ru-xe", "REGISTRATION", w1);
  assert.equal(violations(db, c), 6, "(a, đợt sửa 1) dòng con ghi loại giấy khác loại của điều kiện (điều kiện Kiểm định, dòng con ghi Đăng ký xe)");
  // (b) vượt quyền: Quản trị cho Kiểm định / Bảo hiểm; dòng không lý do của Quản trị; người ghi trống (hệ thống).
  cho(t, "xe-1", { loai: "TPL_INSURANCE" });
  assert.equal(violations(db, c), 7, "(b) Quản trị cho Bảo hiểm");
  cho(t, "xe-1", { ly: null });
  assert.equal(violations(db, c), 8, "(b) Quản trị không nêu lý do");
  cho(t, "xe-1", { loai: "INSPECTION", nguoi: null });
  assert.equal(violations(db, c), 9, "(b) Kiểm định do người ghi trống (hệ thống) — không phải Toàn quyền");
  cho(t, "xe-1", { nguoi: null });
  assert.equal(violations(db, c), 9, "dòng mềm có lý do, người ghi trống: trigger 0147 cho qua nên lưới này cũng không báo");
});

// ---- Phí đưa đón (ADR-0147 Đ2, ADR-0203 ĐB1; migration 0165): R-PRC-PD-1, R-PRC-PD-2 — lưới THỨ HAI sau trigger / CHECK ----
test("R-PRC-PD-1/2: dữ liệu sạch → 0; chữ ký lệch dòng con, thiếu ZONE, kiểu ↔ EXCLUSIVE lệch, vừa SERVICE vừa SERVICE_GROUP → vi phạm", () => {
  const c1 = one("R-PRC-PD-1");
  const c2 = one("R-PRC-PD-2");
  assert.equal(c1.level, "fail");
  assert.equal(c2.level, "fail");
  const db = build();
  let k = 0;
  const muc = (kind: string, sig: string, dks: [string, string][]): string => {
    const id = `pd-${++k}`;
    db.prepare("INSERT INTO prc_transfer_fee_rule (id, kind, amount, valid_from_date, valid_to_date, condition_sig, note, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 1000, '2026-12-01', NULL, ?, NULL, ?, NULL, ?, NULL)").run(id, kind, sig, T1, T1);
    for (const [key, value] of dks) db.prepare("INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, NULL, ?, NULL)").run(id, key, value, T1, T1);
    return id;
  };
  assert.deepEqual([violations(db, c1), violations(db, c2)], [0, 0], "chưa dòng nào");
  muc("PER_PAX", "TIER=C1|ZONE=CR", [["ZONE", "CR"], ["TIER", "C1"]]);
  muc("PER_TRIP", "EXCLUSIVE=1|ZONE=TT", [["ZONE", "TT"], ["EXCLUSIVE", "1"]]);
  assert.deepEqual([violations(db, c1), violations(db, c2)], [0, 0], "ca sạch");
  muc("PER_PAX", "ZONE=BAC|TIER=C9", [["ZONE", "BAC"], ["TIER", "C1"]]);
  assert.deepEqual([violations(db, c1), violations(db, c2)], [1, 0], "chữ ký lệch dòng con");
  muc("PER_PAX", "TIER=C1", [["TIER", "C1"]]);
  assert.deepEqual([violations(db, c1), violations(db, c2)], [1, 1], "thiếu ZONE");
  muc("PER_TRIP", "ZONE=TT", [["ZONE", "TT"]]);
  assert.deepEqual([violations(db, c1), violations(db, c2)], [1, 2], "PER_TRIP mà không có EXCLUSIVE");
  muc("PER_PAX", "EXCLUSIVE=1|ZONE=CR", [["ZONE", "CR"], ["EXCLUSIVE", "1"]]);
  assert.deepEqual([violations(db, c1), violations(db, c2)], [1, 3], "có EXCLUSIVE mà PER_PAX");
  muc("PER_PAX", "SERVICE=S1|SERVICE_GROUP=G1|ZONE=CR", [["ZONE", "CR"], ["SERVICE", "S1"], ["SERVICE_GROUP", "G1"]]);
  assert.deepEqual([violations(db, c1), violations(db, c2)], [1, 4], "vừa SERVICE vừa SERVICE_GROUP");
});

// ---- ADR-0218: phí trên đơn tính từ giá gốc Sheet, bảng mức theo khu vực không dùng cho đơn ⇒ khu vực thiếu mức KHÔNG phải vi phạm (luật R-PRC-PD-3 cũ báo sai, đã bỏ 2026-12-03) ----
test("Phí đưa đón đã bật, khu vực đón đang bật mà bảng mức cũ trống → không luật R-PRC-PD-* nào báo (ADR-0218)", () => {
  const db = build();
  assert.ok(Number(db.prepare("SELECT count(*) AS n FROM loc_zone WHERE active = 1").get()!.n) >= 1, "CSDL dựng sẵn có ít nhất vùng Ngoài khu vực");
  assert.equal(Number(db.prepare("SELECT count(*) AS n FROM prc_transfer_fee_rule").get()!.n), 0, "bảng mức cũ trống");
  db.prepare("INSERT INTO prc_transfer_fee_start (id, start_date, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('s1', '2026-01-01', '2026-01-01T00:00:00.000Z', ?, NULL, ?, NULL)").run(T1, T1);
  const luat = CHECKS.filter((c) => c.code.startsWith("R-PRC-PD-"));
  assert.ok(luat.length >= 2, "R-PRC-PD-1 và R-PRC-PD-2 vẫn còn");
  assert.deepEqual(luat.filter((c) => violations(db, c) !== 0).map((c) => c.code), []);
});

// ---- Đăng ký đối tác (ADR-0206 … ADR-0208; migration 0170, 0171; đợt 1 Task 13): R-DK-1 … R-DK-5 — lưới THỨ HAI sau trigger và câu tự canh của các lô ----
// Dữ liệu dựng bằng đúng các bước trigger cho phép (đồ thị trạng thái, khuôn ẩn danh); ca vi phạm là SQL «chạy tay» mà trigger không chặn.
const DK_AT = "2026-11-16T01:00:00.000Z";
const DK_AT2 = "2026-11-16T02:00:00.000Z";
let dkSo = 0;
/** Phiếu đăng ký đi tới `trangThai` qua đúng đồ thị; ĐÃ DUYỆT thì gắn tài khoản Đối tác `staffId` (đã dựng sẵn) và hồ sơ của nó, bản khai ẩn danh như lô duyệt. */
function dkPhieu(db: DatabaseSync, trangThai: string, o: { staffId?: string; partyId?: string; anDanhBanKhai?: boolean; toChuc?: boolean } = {}): string {
  const id = `DK_${"ABCDEFGHIJKLMNOPQRSTUVWXYZ".slice(dkSo % 18, (dkSo % 18) + 8)}`;
  dkSo++;
  if (!db.prepare("SELECT 1 FROM pty_privacy_policy WHERE id = 'dk-pol'").get()) {
    db.prepare("INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('dk-pol', 1, 'thử', 'thử', ?, ?, 'x', ?, 'x')").run(DK_AT, DK_AT, DK_AT);
  }
  db.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'TRAVEL_AGENCY', ?, ?)").run(id, DK_AT, DK_AT);
  db.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', ?, ?, ?, ?)").run(`dki-${id}`, id, `${id.toLowerCase()}@example.com`, "lh@example.com", DK_AT, DK_AT);
  if (trangThai === "DANG_DIEN") return id;
  db.prepare(`INSERT INTO dk_submission (id, registration_id, version, given_name, phone_value, phone_key, document_type_code, document_number, number_key, policy_id, consented_at, created_at, updated_at)
    VALUES (?, ?, 1, 'Thử', '0912000000', '0912000000', 'CCCD', '079000000999', '079000000999', 'dk-pol', ?, ?, ?)`).run(`dks-${id}`, id, DK_AT, DK_AT, DK_AT);
  if (o.toChuc) dkPhanToChuc(db, id); // phần tổ chức (ADR-0212 Đ4): chèn cùng phiên bản, TRƯỚC câu tăng current_version (trigger dk_submission_org_version)
  db.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ? WHERE id = ?").run(DK_AT, id);
  db.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH' WHERE id = ?").run(id);
  if (["TU_CHOI", "DA_RUT", "HET_HAN"].includes(trangThai)) {
    db.prepare("UPDATE dk_registration SET status = ?, decided_at = ? WHERE id = ?").run(trangThai, DK_AT2, id);
    return id;
  }
  if (trangThai === "CHO_XAC_MINH") return id;
  db.prepare("UPDATE dk_registration SET status = 'CHO_DUYET' WHERE id = ?").run(id);
  if (trangThai === "CHO_DUYET") return id;
  db.prepare("UPDATE dk_registration SET status = 'DA_DUYET', staff_id = ?, party_id = ?, decided_at = ?, activation_deadline_at = ? WHERE id = ?")
    .run(o.staffId ?? null, o.partyId ?? null, DK_AT2, "2026-11-23T02:00:00.000Z", id);
  if (o.anDanhBanKhai !== false) dkAnDanhBanKhai(db, id);
  return id;
}
/** Khuôn của câu `dang-ky:submission_erase_on_approve` (trigger dk_submission_erase_shape đòi đúng dấu). */
const dkAnDanhBanKhai = (db: DatabaseSync, id: string) =>
  db.prepare(`UPDATE dk_submission SET erased_at = ?2, given_name = '(đã ẩn)', family_name = NULL, middle_name = NULL, gender = NULL, birth_date = NULL, address_value = NULL,
    phone_value = NULL, phone_key = NULL, issued_place = NULL, referrer_text = NULL,
    document_number = CASE WHEN document_number IS NULL THEN NULL ELSE 'XOA' || upper(replace(id, '-', '')) END,
    number_key = CASE WHEN number_key IS NULL THEN NULL ELSE 'XOA' || upper(replace(id, '-', '')) END, updated_at = ?2
    WHERE registration_id = ?1 AND erased_at IS NULL`).run(id, DK_AT2);
/** Khuôn của câu `dang-ky:identity_erase`. */
const dkAnDanhDanhTinh = (db: DatabaseSync, id: string) =>
  db.prepare("UPDATE dk_identity SET erased_at = ?2, subject = 'XOA' || upper(replace(id, '-', '')), contact_email = NULL, is_open = 0, updated_at = ?2 WHERE registration_id = ?1 AND erased_at IS NULL").run(id, DK_AT2);
/** Tài khoản Đối tác TẮT (chưa kích hoạt) trên hồ sơ mang vai Công ty lữ hành — hình dạng lô duyệt tạo. */
function dkTaiKhoan(db: DatabaseSync, id: string, o: { vai?: string[]; quyen?: string[]; active?: 0 | 1 } = {}): { staffId: string; partyId: string } {
  guardSeed(db, id, o.vai ?? ["TRAVEL_AGENCY"], o.quyen ?? ["PARTNER"]);
  db.prepare("UPDATE staff SET active = ? WHERE id = ?").run(o.active ?? 0, id);
  return { staffId: id, partyId: `p-${id}` };
}
const dkKhoa = (n: number) => `pty/${n.toString(16).padStart(32, "0")}`;
const BAM = "a".repeat(64);
/** Tệp chờ của phiếu, đã lưu kho. */
function dkTep(db: DatabaseSync, id: string, phieu: string, n: number): void {
  db.prepare("INSERT INTO pty_registration_attachment (id, registration_id, slot, storage_key, content_kind, byte_size, content_hash, created_at, created_by, updated_at) VALUES (?, ?, 'CCCD_MAT_TRUOC', ?, 'png', 100, ?, ?, 'dki', ?)")
    .run(id, phieu, dkKhoa(n), BAM, DK_AT, DK_AT);
  db.prepare("UPDATE pty_registration_attachment SET stored_at = ?, updated_at = ? WHERE id = ?").run(DK_AT, DK_AT, id);
}
const dkGoTep = (db: DatabaseSync, id: string) =>
  db.prepare("UPDATE pty_registration_attachment SET purged_at = ?, purge_reason = 'PHIEU_KET_THUC', content_hash = NULL, updated_at = ? WHERE id = ?").run(DK_AT2, DK_AT2, id);
/** Lô duyệt (ADR-0208 Đ5): dòng tệp của hồ sơ DÙNG LẠI mã và khoá kho, rồi đánh dấu đã chuyển. */
function dkChuyenTep(db: DatabaseSync, id: string, party: string, o: { chenHoSo?: boolean; danhDau?: boolean } = {}): void {
  if (o.chenHoSo !== false) {
    db.prepare(`INSERT INTO pty_attachment (id, party_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at)
      SELECT id, ?, storage_key, content_kind, byte_size, content_hash, stored_at, ?, 'duyet', ? FROM pty_registration_attachment WHERE id = ?`).run(party, DK_AT2, DK_AT2, id);
  }
  if (o.danhDau !== false) db.prepare("UPDATE pty_registration_attachment SET transferred_at = ?, content_hash = NULL, updated_at = ? WHERE id = ?").run(DK_AT2, DK_AT2, id);
}

test("R-DK-1 (ADR-0207 Đ5): phiếu Đã duyệt có tài khoản thật → 0; Đã duyệt thiếu tài khoản, trỏ tài khoản không có, phiếu chưa duyệt mang tài khoản → vi phạm", () => {
  const c = one("R-DK-1");
  assert.equal(c.level, "fail");
  const db = schemaWithoutGuards();
  const tk = dkTaiKhoan(db, "dk11");
  dkPhieu(db, "DA_DUYET", tk);
  dkPhieu(db, "CHO_DUYET");
  dkPhieu(db, "TU_CHOI");
  assert.equal(violations(db, c), 0, "dữ liệu sạch");
  dkPhieu(db, "DA_DUYET", { partyId: tk.partyId });
  assert.equal(violations(db, c), 1, "Đã duyệt mà thiếu tài khoản");
  dkPhieu(db, "DA_DUYET", { staffId: "khong-co", partyId: tk.partyId });
  assert.equal(violations(db, c), 2, "tài khoản không có thật");
  const cho = dkPhieu(db, "CHO_DUYET");
  db.prepare("UPDATE dk_registration SET staff_id = ? WHERE id = ?").run(tk.staffId, cho);
  assert.equal(violations(db, c), 3, "phiếu chưa duyệt mang tài khoản");
});

test("R-DK-2 (ADR-0208 Đ5, Đ7): phiếu kết thúc chỉ còn tệp đã gỡ / đã chuyển → 0; phiếu đang điền giữ tệp sống → 0; phiếu kết thúc còn tệp sống → vi phạm (đếm phiếu)", () => {
  const c = one("R-DK-2");
  assert.equal(c.level, "fail");
  const db = schemaWithoutGuards();
  const tk = dkTaiKhoan(db, "dk21");
  const dien = dkPhieu(db, "DANG_DIEN");
  dkTep(db, "t-dien", dien, 1);
  const rut = dkPhieu(db, "DA_RUT");
  dkTep(db, "t-rut", rut, 2);
  dkGoTep(db, "t-rut");
  const duyet = dkPhieu(db, "DA_DUYET", tk);
  dkTep(db, "t-duyet", duyet, 3);
  dkChuyenTep(db, "t-duyet", tk.partyId);
  assert.equal(violations(db, c), 0, "dữ liệu sạch");
  const tuChoi = dkPhieu(db, "TU_CHOI");
  dkTep(db, "t-tc-1", tuChoi, 4);
  dkTep(db, "t-tc-2", tuChoi, 5);
  assert.equal(violations(db, c), 1, "phiếu Từ chối còn hai tệp sống = MỘT vi phạm");
  dkTep(db, "t-duyet-2", duyet, 6);
  assert.equal(violations(db, c), 2, "phiếu Đã duyệt còn tệp chưa chuyển, chưa gỡ");
});

test("R-DK-3 (ADR-0208 Đ5): khoá kho một chủ → 0; tệp chờ chưa chuyển mà hồ sơ đã có cùng khoá, tệp đã chuyển mà không có dòng hồ sơ → vi phạm", () => {
  const c = one("R-DK-3");
  assert.equal(c.level, "fail");
  const db = schemaWithoutGuards();
  const tk = dkTaiKhoan(db, "dk31");
  const duyet = dkPhieu(db, "DA_DUYET", tk);
  dkTep(db, "t31-a", duyet, 11);
  dkChuyenTep(db, "t31-a", tk.partyId);
  const dien = dkPhieu(db, "DANG_DIEN");
  dkTep(db, "t31-b", dien, 12);
  assert.equal(violations(db, c), 0, "dữ liệu sạch");
  dkTep(db, "t31-c", duyet, 13);
  dkChuyenTep(db, "t31-c", tk.partyId, { danhDau: false });
  assert.equal(violations(db, c), 1, "hai nơi cùng giữ một khoá");
  dkTep(db, "t31-d", duyet, 14);
  dkChuyenTep(db, "t31-d", tk.partyId, { chenHoSo: false });
  assert.equal(violations(db, c), 2, "đã chuyển mà mất dòng tệp của hồ sơ");
});

test("R-DK-4 (ADR-0207 Đ4, Đ5): tài khoản Đối tác thuần trên đúng hồ sơ mang vai đối tác → 0; khác hồ sơ, (chưa kích hoạt) thêm quyền nội bộ, thiếu quyền đối tác, hồ sơ mất vai → vi phạm; đã kích hoạt rồi thôi vai → 0", () => {
  const c = one("R-DK-4");
  assert.equal(c.level, "fail");
  const db = schemaWithoutGuards();
  dkPhieu(db, "DA_DUYET", dkTaiKhoan(db, "dk41"));
  dkPhieu(db, "DA_DUYET", dkTaiKhoan(db, "dk42", { vai: ["DRIVER_EXTERNAL"], quyen: ["DRIVER_PARTNER"] }));
  // Đã kích hoạt rồi thôi làm đối tác (vai đóng, tài khoản ngưng): vòng đời sau kích hoạt thuộc R-LC-*, không đếm ở đây.
  const sau = dkTaiKhoan(db, "dk43", { active: 1 });
  const pSau = dkPhieu(db, "DA_DUYET", sau);
  db.prepare("UPDATE dk_registration SET activated_at = ? WHERE id = ?").run(DK_AT2, pSau);
  db.prepare("UPDATE pty_party_role SET valid_to_date = '2026-11-16' WHERE party_id = ?").run(sau.partyId);
  db.prepare("UPDATE staff SET active = 0 WHERE id = ?").run(sau.staffId);
  assert.equal(violations(db, c), 0, "dữ liệu sạch");
  const lech = dkTaiKhoan(db, "dk44");
  dkPhieu(db, "DA_DUYET", { staffId: lech.staffId, partyId: dkTaiKhoan(db, "dk45").partyId });
  assert.equal(violations(db, c), 1, "tài khoản gắn hồ sơ khác hồ sơ của phiếu");
  dkPhieu(db, "DA_DUYET", dkTaiKhoan(db, "dk46", { quyen: ["PARTNER", "SALES"] }));
  assert.equal(violations(db, c), 2, "chưa kích hoạt mà giữ quyền nội bộ");
  dkPhieu(db, "DA_DUYET", dkTaiKhoan(db, "dk47", { quyen: [] }));
  assert.equal(violations(db, c), 3, "chưa kích hoạt mà không có quyền đối tác nào");
  dkPhieu(db, "DA_DUYET", dkTaiKhoan(db, "dk48", { vai: [] }));
  assert.equal(violations(db, c), 4, "chưa kích hoạt mà hồ sơ không mang vai đối tác");
});

test("R-DK-5 (ADR-0207 Đ5, Đ7; ADR-0208 Đ6 — Task 9 M7): Đã duyệt có bản khai ẩn danh, đã kích hoạt có danh tính ẩn danh → 0; mốc ẩn danh của phiếu trên phiếu Đã duyệt, bản khai còn, danh tính còn sau kích hoạt → vi phạm", () => {
  const c = one("R-DK-5");
  assert.equal(c.level, "fail");
  const db = schemaWithoutGuards();
  dkPhieu(db, "DA_DUYET", dkTaiKhoan(db, "dk51"));
  const kh = dkPhieu(db, "DA_DUYET", dkTaiKhoan(db, "dk52", { active: 1 }));
  db.prepare("UPDATE dk_registration SET activated_at = ? WHERE id = ?").run(DK_AT2, kh);
  dkAnDanhDanhTinh(db, kh);
  const tc = dkPhieu(db, "TU_CHOI");
  db.prepare("UPDATE dk_registration SET erased_at = ? WHERE id = ?").run(DK_AT2, tc);
  assert.equal(violations(db, c), 0, "dữ liệu sạch (mốc ẩn danh của phiếu chỉ ở phiếu kết thúc không duyệt)");
  dkPhieu(db, "DA_DUYET", { ...dkTaiKhoan(db, "dk53"), anDanhBanKhai: false });
  assert.equal(violations(db, c), 1, "Đã duyệt còn bản khai chưa ẩn danh");
  const kh2 = dkPhieu(db, "DA_DUYET", dkTaiKhoan(db, "dk54", { active: 1 }));
  db.prepare("UPDATE dk_registration SET activated_at = ? WHERE id = ?").run(DK_AT2, kh2);
  assert.equal(violations(db, c), 2, "đã kích hoạt mà danh tính chưa ẩn danh");
  const mo = dkPhieu(db, "DA_DUYET", dkTaiKhoan(db, "dk55"));
  db.prepare("UPDATE dk_registration SET erased_at = ? WHERE id = ?").run(DK_AT2, mo);
  assert.equal(violations(db, c), 3, "phiếu Đã duyệt mang mốc ẩn danh của phiếu");
  // Đợt 2 Task 7 (ADR-0212 Đ7): phần tổ chức của bản khai còn chưa ẩn danh trên phiếu Đã duyệt cũng là vi phạm.
  const tcd = dkPhieu(db, "DA_DUYET", { ...dkTaiKhoan(db, "dk56"), toChuc: true });
  assert.equal(violations(db, c), 4, "Đã duyệt còn phần tổ chức chưa ẩn danh");
  dkAnDanhToChuc(db, tcd);
  assert.equal(violations(db, c), 3, "phần tổ chức ẩn danh đúng khuôn ⇒ hết vi phạm");
});

/** Phần tổ chức của bản khai 1 (gieo thẳng lúc phiếu còn current_version = 0). */
function dkPhanToChuc(db: DatabaseSync, id: string): void {
  db.prepare(`INSERT INTO dk_submission_org (id, registration_id, version, display_name, tax_code, tax_key, gpkd_number, gpkd_key, authority_confirmed_at, created_at, updated_at)
    VALUES (?, ?, 1, 'Công ty Thử', '0123456789', '0123456789', '41-9', '419', ?, ?, ?)`).run(`dko-${id}`, id, DK_AT, DK_AT, DK_AT);
}
/** Khuôn của câu `dang-ky:submission_org_erase`. */
const dkAnDanhToChuc = (db: DatabaseSync, id: string) =>
  db.prepare(`UPDATE dk_submission_org SET erased_at = ?2, display_name = '(đã ẩn)', legal_name = NULL, address = NULL, invoice_email = NULL, phone_value = NULL, phone_key = NULL,
    gpkd_issued_place = NULL, extra_issued_place = NULL, tax_code = 'XOA' || upper(replace(id, '-', '')), tax_key = 'XOA' || upper(replace(id, '-', '')),
    gpkd_number = 'XOA' || upper(replace(id, '-', '')), gpkd_key = 'XOA' || upper(replace(id, '-', '')), updated_at = ?2 WHERE registration_id = ?1`).run(id, DK_AT2);

test("R-DK-8 (ADR-0208 Đ6, ADR-0212 Đ7; đợt 2 Task 7): phiếu kết thúc không duyệt có mốc ẩn danh, bản khai và phần tổ chức đã ẩn danh → 0; còn bản khai hay phần tổ chức chưa ẩn danh → vi phạm", () => {
  const c = one("R-DK-8");
  assert.equal(c.level, "fail");
  const db = schemaWithoutGuards();
  const sach = dkPhieu(db, "TU_CHOI", { toChuc: true });
  assert.equal(violations(db, c), 0, "chưa có mốc ẩn danh ⇒ chưa xét");
  db.prepare("UPDATE dk_registration SET erased_at = ? WHERE id = ?").run(DK_AT2, sach);
  dkAnDanhBanKhai(db, sach);
  assert.equal(violations(db, c), 1, "mốc ẩn danh mà phần tổ chức còn");
  dkAnDanhToChuc(db, sach);
  assert.equal(violations(db, c), 0, "ẩn danh đủ hai phần");
  const con = dkPhieu(db, "HET_HAN");
  db.prepare("UPDATE dk_registration SET erased_at = ? WHERE id = ?").run(DK_AT2, con);
  assert.equal(violations(db, c), 1, "mốc ẩn danh mà bản khai cá nhân còn");
});

test("R-DK-6 (ADR-0212 Đ1 mục 5 b): cờ bật / tắt của loại đối tác trùng ở pty_role_type và prc_beneficiary_role → 0; lệch hoặc thiếu dòng được hưởng → vi phạm", () => {
  const c = one("R-DK-6");
  assert.equal(c.level, "fail");
  const db = build();
  assert.equal(violations(db, c), 0, "CSDL khoẻ (vai có mã không xét)");
  db.prepare("INSERT INTO pty_role_type (code, name, sort_order, role_group, is_partner_label, active) VALUES ('LD_A', 'Loại A', 40, 'OTHER', 1, 1)").run();
  db.prepare("INSERT INTO prc_beneficiary_role (role_type_code, active, created_at, updated_at) VALUES ('LD_A', 1, ?, ?)").run(T1, T1);
  assert.equal(violations(db, c), 0, "cả hai bật");
  db.prepare("UPDATE prc_beneficiary_role SET active = 0, updated_at = ? WHERE role_type_code = 'LD_A'").run(T2);
  assert.equal(violations(db, c), 1, "pty_role_type bật, danh sách được hưởng tắt");
  db.prepare("UPDATE pty_role_type SET active = 0 WHERE code = 'LD_A'").run();
  assert.equal(violations(db, c), 0, "cả hai tắt");
  db.prepare("INSERT INTO pty_role_type (code, name, sort_order, role_group, is_partner_label, active) VALUES ('LD_B', 'Loại B', 41, 'OTHER', 1, 1)").run();
  assert.equal(violations(db, c), 1, "loại có cờ mà không có dòng được hưởng");
});

test("R-DK-7 (ADR-0212 Đ1 mục 5 c): chính sách đăng ký hiện hành chỉ mở mã có trong pty_role_type → 0; mở mã lạ → vi phạm; dòng tương lai không xét", () => {
  const c = one("R-DK-7");
  assert.equal(c.level, "fail");
  const db = build();
  assert.equal(violations(db, c), 0, "dòng gieo 0170: bốn mã có thật");
  db.exec("DROP TRIGGER dk_policy_no_update");
  db.prepare("UPDATE dk_policy SET open_role_codes = 'GUIDE_FREELANCE, MA_LA ,TAXI_DRIVER'").run();
  assert.equal(violations(db, c), 1, "một mã lạ (dấu cách quanh mã được bỏ)");
  db.prepare("UPDATE dk_policy SET open_role_codes = 'MA_LA,MA_LA_2'").run();
  assert.equal(violations(db, c), 2, "hai mã lạ");
  db.prepare("UPDATE dk_policy SET open_role_codes = ''").run();
  assert.equal(violations(db, c), 0, "chưa mở loại nào");
  db.prepare("UPDATE dk_policy SET open_role_codes = 'GUIDE_FREELANCE'").run();
  db.prepare("INSERT INTO dk_policy SELECT 'tuong-lai', registration_open, 'MA_LA', code_digits, code_ttl_minutes, code_max_attempts, ask_per_mailbox, ask_per_network, ask_window_minutes, ask_global_per_hour, session_idle_minutes, session_max_hours, draft_expire_days, supplement_expire_days, activation_days, activation_grace_days, photo_max_mb, photo_max_count, anonymize_days, files_per_network_hour, 'ROLE,CALLED', '2999-01-01T00:00:00.000Z', created_at, created_by, updated_at, updated_by, form_required_fields, auto_open FROM dk_policy LIMIT 1").run(); // auto_open: cột thêm ở 0228 (ADR-0257), nằm cuối bảng
  assert.equal(violations(db, c), 0, "dòng có mốc ở tương lai chưa hiện hành");
});

// ---- R-DK-9 (ADR-0257 Đ5.5; Task 4 của kế hoạch 2026-12-10): không đơn nào thành trả sau hoặc mang «Trả lúc check-in» vào lúc bên đặt đang chờ hậu kiểm. So MỐC đơn thành trả sau
// (lúc xác nhận; lúc đổi bên đặt ghi ở nhật ký `booker_changed` nếu sau đó) với khoảng dấu SET → CLEAR — không so lúc lập. Bên đặt còn dấu tới nay ⇒ mọi đơn như vậy đều sai.
// Dựng dữ liệu sai cần gỡ hai trigger `orders_cho_hau_kiem_*` (lưới cơ sở dữ liệu 0228).
test("R-DK-9 (ADR-0257 Đ5.5): đơn trả sau / «Trả lúc check-in» xác nhận (hoặc đổi sang bên đặt) trong khoảng chờ hậu kiểm → vi phạm; trước dấu, sau «Đạt», nháp, Thanh toán ngay → 0", () => {
  const c = one("R-DK-9");
  assert.equal(c.level, "fail");
  const db = build();
  assert.equal(violations(db, c), 0, "CSDL khoẻ");
  db.exec("DROP TRIGGER orders_cho_hau_kiem_ins; DROP TRIGGER orders_cho_hau_kiem_upd;");
  const T0 = "2026-09-21T00:30:00.000Z";
  for (const p of ["pty-hk-cho", "pty-hk-dat", "pty-hk-thuong"]) {
    db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(p, p, T0, T0);
  }
  const dau = (party: string, kind: "SET" | "CLEAR", at: string, clears: string | null = null) =>
    db.prepare("INSERT INTO pty_post_review_mark (id, party_id, kind, clears_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, 'x', ?, 'x')")
      .run(`m-${party}-${kind}`, party, kind, clears, at, at);
  dau("pty-hk-cho", "SET", T1); // còn chờ tới nay
  dau("pty-hk-dat", "SET", T1);
  dau("pty-hk-dat", "CLEAR", T3, "m-pty-hk-dat-SET"); // «Đạt» lúc T3
  let n = 0;
  const don = (ben: string, o: { kieu?: "CREDIT" | "PREPAID"; checkin?: boolean; xacNhan?: string | null }) => {
    const id = `o-hk-${++n}`;
    db.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, payment_term, booker_party_id, created_at, updated_at)
      VALUES (?, ?, 's-an', 'draft', 'K', '0900000009', 100000, 100000, 100000, ?, ?, ?, ?)`).run(id, `TD-HK-${n}`, o.kieu ?? "PREPAID", ben, T0, T0);
    db.prepare("INSERT INTO order_service (id, order_id, catalog_code, name, unit, pax_adult, depart_date) VALUES (?, ?, NULL, 'Tour', 'perPax', 1, '2026-12-20')").run(`${id}-sv`, id);
    db.prepare("INSERT INTO order_item (id, order_id, service_id, description, quantity, unit_price, line_total) VALUES (?, ?, ?, 'Người lớn', 1, 100000, 100000)").run(`${id}-it`, id, `${id}-sv`);
    if (o.checkin) db.prepare("INSERT INTO ord_checkin_payment (id, order_id, enabled, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 1, ?, ?, 's-an', ?, 's-an')").run(`ck-${id}`, id, T0, T0, T0);
    if (o.xacNhan) db.prepare("UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = ?").run(o.xacNhan, o.xacNhan, id);
    return id;
  };
  db.exec("DROP TRIGGER IF EXISTS orders_checkin_service_allowed"); // dấu «Trả lúc check-in» theo dịch vụ (ADR-0237) không phải việc của bài này
  don("pty-hk-cho", { kieu: "CREDIT" }); // nháp: không xét
  don("pty-hk-cho", { xacNhan: T2 }); // Thanh toán ngay: không xét
  don("pty-hk-dat", { kieu: "CREDIT", xacNhan: T4 }); // sau «Đạt»
  don("pty-hk-thuong", { kieu: "CREDIT", xacNhan: T2 }); // bên không dấu
  const cuaDat = don("pty-hk-dat", { kieu: "CREDIT", xacNhan: T0 }); // xác nhận TRƯỚC dấu (dời sang sau «Đạt», không nhật ký đổi bên): không xét
  assert.equal(violations(db, c), 0, "nháp, Thanh toán ngay, sau «Đạt», bên không dấu, xác nhận trước dấu");
  don("pty-hk-cho", { kieu: "CREDIT", xacNhan: T2 });
  assert.equal(violations(db, c), 1, "trả sau xác nhận lúc bên đặt đang chờ");
  don("pty-hk-dat", { checkin: true, xacNhan: T2 });
  assert.equal(violations(db, c), 2, "«Trả lúc check-in» xác nhận TRONG khoảng chờ — vẫn sai dù sau đó đã «Đạt»");
  don("pty-hk-cho", { kieu: "CREDIT", xacNhan: T0 });
  assert.equal(violations(db, c), 3, "bên đặt còn chờ tới nay: đơn trả sau đứng tên nó là sai, dù xác nhận trước dấu (dời sang bằng gộp)");
  // Đổi bên đặt (nhật ký `booker_changed`) vào trong khoảng chờ: mốc là lúc đổi, không phải lúc xác nhận.
  db.prepare("INSERT INTO audit_log (id, order_id, staff_id, action, created_at) VALUES ('a-hk-doi', ?, 's-an', 'booker_changed', ?)").run(cuaDat, T2);
  assert.equal(violations(db, c), 4, "đổi sang bên đặt lúc đang chờ (rồi «Đạt»)");
});

// ---- ADR-0213 Đ2.4, Đ2.6, Đ2.8, Đ9 (mốc B1 đợt 2, Task 9): liên kết người quản lý / thành viên của tổ chức. Lưới cho SQL gõ tay, trigger bị gỡ, và trạng thái
// đổi SAU khi gắn (tài khoản ngưng, mất quyền, hồ sơ gộp, tổ chức thôi vai) — các trigger chỉ canh lúc ghi. Dựng trên schemaWithoutGuards (gỡ chỉ mục duy nhất /
// trigger liên kết khi cần dựng dữ liệu vi phạm).
let tcN = 0;
function tcToChuc(db: DatabaseSync, vai: string[] = ["TRAVEL_AGENCY"]): string {
  const id = `o-tc-${++tcN}`;
  db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', ?, 1, ?, ?)").run(id, id, T1, T1);
  vai.forEach((v, i) => db.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, NULL, '2026-09-20', ?, ?)").run(`r-${id}-${i}`, id, v, T1, T1));
  return id;
}
function tcLienKet(db: DatabaseSync, id: string, nguoi: string, org: string, loai: "MANAGER_OF" | "MEMBER_OF", o: { tu?: string; den?: string | null; thay?: string | null } = {}): string {
  db.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, valid_to_date, replaced_by_id, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)")
    .run(id, nguoi, org, loai, o.tu ?? "2026-11-01", o.den ?? null, o.thay ?? null, T1, T1);
  return id;
}
/** Người có tài khoản Đối tác thuần, hồ sơ KHÔNG vai (chỉ làm việc cho tổ chức). */
const tcNguoi = (db: DatabaseSync, id: string, quyen: string[] = ["PARTNER"]) => (guardSeed(db, id, [], quyen), `p-${id}`);

test("R-TC-1 (ADR-0213 Đ2.4, Đ6 — CẢNH BÁO): tổ chức có thành viên đang mở mà chưa có người quản lý → liệt kê tổ chức; R-TC-1b (fail): từ hai người quản lý đang mở", () => {
  const c = one("R-TC-1");
  const c2 = one("R-TC-1b");
  assert.equal(c.level, "warn", "Đ6: văn phòng được mời thành viên cho tổ chức chưa có người quản lý — không phải lỗi dữ liệu");
  assert.equal(c2.level, "fail");
  assert.equal(c2.mode, "rows");
  assert.equal(c.mode, "rows");
  const db = schemaWithoutGuards();
  const ok = tcToChuc(db);
  tcLienKet(db, "tc1-a", tcNguoi(db, "tc1a"), ok, "MANAGER_OF");
  tcLienKet(db, "tc1-b", tcNguoi(db, "tc1b"), ok, "MEMBER_OF");
  const chiQuanLy = tcToChuc(db);
  tcLienKet(db, "tc1-c", tcNguoi(db, "tc1c"), chiQuanLy, "MANAGER_OF");
  const thanhVienDaRoi = tcToChuc(db);
  tcLienKet(db, "tc1-d", tcNguoi(db, "tc1d"), thanhVienDaRoi, "MEMBER_OF", { den: "2026-11-10" });
  assert.equal(violations(db, c), 0, "dữ liệu sạch (tổ chức chỉ có người quản lý, thành viên đã rời không tính)");
  const mo = tcToChuc(db);
  tcLienKet(db, "tc1-e", tcNguoi(db, "tc1e"), mo, "MEMBER_OF");
  assert.equal(violations(db, c), 1, "thành viên mở, không người quản lý");
  assert.equal(violations(db, c2), 0);
  db.exec("DROP INDEX pty_relationship_one_manager_uq");
  tcLienKet(db, "tc1-f", tcNguoi(db, "tc1f"), ok, "MANAGER_OF");
  assert.equal(violations(db, c), 1, "R-TC-1 không đếm ca hai người quản lý");
  assert.equal(violations(db, c2), 1, "hai người quản lý mở (chỉ mục duy nhất bị gỡ)");
  tcLienKet(db, "tc1-g", tcNguoi(db, "tc1g"), chiQuanLy, "MANAGER_OF");
  assert.equal(violations(db, c2), 2, "R-TC-1b bắt cả tổ chức KHÔNG có thành viên");
});

test("R-TC-2 (ADR-0213 Đ2.4): replaced_by_id phải trỏ dòng MANAGER_OF có thật, cùng tổ chức, mở đúng ngày dòng cũ đóng → sai thì vi phạm (liệt kê dòng)", () => {
  const c = one("R-TC-2");
  assert.equal(c.level, "fail");
  const db = schemaWithoutGuards();
  const org = tcToChuc(db);
  const [a, b] = [tcNguoi(db, "tc2a"), tcNguoi(db, "tc2b")];
  tcLienKet(db, "tc2-cu", a, org, "MANAGER_OF", { den: "2026-11-16", thay: "tc2-moi" });
  tcLienKet(db, "tc2-moi", b, org, "MANAGER_OF", { tu: "2026-11-16" });
  assert.equal(violations(db, c), 0, "lô chuyển đúng");
  const org2 = tcToChuc(db);
  tcLienKet(db, "tc2-ma", a, org2, "MANAGER_OF", { den: "2026-11-16", thay: "khong-co" });
  assert.equal(violations(db, c), 1, "trỏ dòng không có");
  const org3 = tcToChuc(db);
  tcLienKet(db, "tc2-khac-to-chuc", a, org3, "MANAGER_OF", { den: "2026-11-16", thay: "tc2-moi" });
  assert.equal(violations(db, c), 2, "trỏ người quản lý của tổ chức khác");
  const org4 = tcToChuc(db);
  tcLienKet(db, "tc2-lech-ngay", a, org4, "MANAGER_OF", { den: "2026-11-15", thay: "tc2-moi4" });
  tcLienKet(db, "tc2-moi4", b, org4, "MANAGER_OF", { tu: "2026-11-16" });
  assert.equal(violations(db, c), 3, "mở khác ngày đóng");
  const org5 = tcToChuc(db);
  tcLienKet(db, "tc2-tv", a, org5, "MEMBER_OF", { den: "2026-11-16", thay: "tc2-moi" });
  assert.equal(violations(db, c), 4, "replaced_by_id trên dòng không phải người quản lý");
});

test("R-TC-3 (ADR-0213 Đ2.6): liên kết đang mở trỏ tới tài khoản giữ quyền nội bộ hoặc Tài xế đối tác → vi phạm; tài khoản Đối tác thuần, người chưa có tài khoản, liên kết đã đóng → 0", () => {
  const c = one("R-TC-3");
  assert.equal(c.level, "fail");
  const db = schemaWithoutGuards();
  const org = tcToChuc(db);
  tcLienKet(db, "tc3-a", tcNguoi(db, "tc3a"), org, "MANAGER_OF");
  db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('p-tc3-khong-tk', 'PERSON', 'x', 1, ?, ?)").run(T1, T1);
  tcLienKet(db, "tc3-b", "p-tc3-khong-tk", org, "MEMBER_OF");
  tcLienKet(db, "tc3-c", tcNguoi(db, "tc3c", ["SALES"]), org, "MEMBER_OF", { den: "2026-11-10" });
  assert.equal(violations(db, c), 0, "dữ liệu sạch");
  tcLienKet(db, "tc3-d", tcNguoi(db, "tc3d", ["SALES"]), org, "MEMBER_OF");
  assert.equal(violations(db, c), 1, "tài khoản nội bộ");
  tcLienKet(db, "tc3-e", tcNguoi(db, "tc3e", ["DRIVER_PARTNER"]), org, "MEMBER_OF");
  assert.equal(violations(db, c), 2, "Tài xế đối tác");
  tcLienKet(db, "tc3-f", tcNguoi(db, "tc3f", ["PARTNER", "ACCOUNTING"]), org, "MEMBER_OF");
  assert.equal(violations(db, c), 3, "tài khoản lai");
});

test("R-TC-4 (ADR-0213 Đ2.8, warn): tổ chức có liên kết mà không có người quản lý có hiệu lực (tài khoản ngưng, mất Đối tác, hồ sơ gộp, tổ chức thôi vai, không ai quản lý) → liệt kê", () => {
  const c = one("R-TC-4");
  assert.equal(c.level, "warn");
  assert.equal(c.mode, "rows");
  const db = schemaWithoutGuards();
  const quanLy = (id: string, o: { org?: string; quyen?: string[] } = {}) => {
    const org = o.org ?? tcToChuc(db);
    tcLienKet(db, `tc4-${id}`, tcNguoi(db, `tc4${id}`, o.quyen), org, "MANAGER_OF");
    db.prepare("UPDATE staff SET active = 1 WHERE id = ?").run(`tc4${id}`);
    return org;
  };
  quanLy("ok");
  const coThanhVien = quanLy("ok2");
  tcLienKet(db, "tc4-tv", tcNguoi(db, "tc4tv"), coThanhVien, "MEMBER_OF");
  assert.equal(violations(db, c), 0, "người quản lý có hiệu lực");
  const ngung = quanLy("ngung");
  db.prepare("UPDATE staff SET active = 0 WHERE id = 'tc4ngung'").run();
  assert.equal(violations(db, c), 1, "tài khoản ngưng");
  quanLy("matquyen", { quyen: [] });
  assert.equal(violations(db, c), 2, "mất quyền Đối tác");
  quanLy("gop");
  db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('p-tc4-chinh', 'PERSON', 'x', 1, ?, ?)").run(T1, T1);
  db.prepare("UPDATE pty_party SET merged_into_id = 'p-tc4-chinh', merged_at = ?, active = 0 WHERE id = 'p-tc4gop'").run(T2);
  assert.equal(violations(db, c), 3, "hồ sơ người quản lý đã gộp");
  const thoiVai = quanLy("thoivai");
  db.prepare("UPDATE pty_party_role SET valid_to_date = '2026-11-10' WHERE party_id = ?").run(thoiVai);
  assert.equal(violations(db, c), 4, "tổ chức thôi vai được hưởng");
  const khongAi = tcToChuc(db);
  tcLienKet(db, "tc4-le", tcNguoi(db, "tc4le"), khongAi, "MEMBER_OF");
  assert.equal(violations(db, c), 5, "chỉ có thành viên");
  assert.ok(ngung);
});

test("R-DK-4 + ADR-0213 Đ9: tài khoản chưa kích hoạt sinh từ phiếu, hồ sơ không vai nhưng có liên kết đang mở tới tổ chức đối tác → 0; liên kết tới tổ chức đã thôi vai → vi phạm", () => {
  const c = one("R-DK-4");
  const db = schemaWithoutGuards();
  const org = tcToChuc(db);
  const tk = dkTaiKhoan(db, "dk4l1", { vai: [] });
  tcLienKet(db, "dk4-l1", tk.partyId, org, "MEMBER_OF");
  dkPhieu(db, "DA_DUYET", tk);
  assert.equal(violations(db, c), 0, "liên kết thay cho vai");
  const org2 = tcToChuc(db);
  const tk2 = dkTaiKhoan(db, "dk4l2", { vai: [] });
  tcLienKet(db, "dk4-l2", tk2.partyId, org2, "MANAGER_OF");
  dkPhieu(db, "DA_DUYET", tk2);
  db.prepare("UPDATE pty_party_role SET valid_to_date = '2026-11-10' WHERE party_id = ?").run(org2);
  assert.equal(violations(db, c), 1, "tổ chức thôi vai");
});

test("R-ORD-TV1 (ADR-0213 Đ8, CẢNH BÁO): dòng chờ người quản lý còn MO mà đơn không còn là nháp → liệt kê mã đơn; dòng đã đóng hoặc đơn còn nháp thì sạch", () => {
  const c = one("R-ORD-TV1");
  assert.equal(c.level, "warn", "dòng thừa không đổi tiền hay quyền — cảnh báo, như R-TC-1 và R-TC-4");
  assert.equal(c.mode, "rows");
  const db = build();
  // Dòng sinh ra MỞ (trigger insert_open), muốn trạng thái đóng thì đóng sau như lô thật.
  const dongCho = (id: string, order: string, status: string) => {
    db.prepare("INSERT INTO ord_member_submit (id, order_id, member_staff_id, org_party_id, status, opened_at, created_at, updated_at) VALUES (?, ?, 's-an', 'org-tv1', 'MO', ?, ?, ?)").run(id, order, T1, T1, T1);
    if (status !== "MO") db.prepare("UPDATE ord_member_submit SET status = ?, closed_at = ?, closed_by = 's-an', updated_at = ? WHERE id = ?").run(status, T2, T2, id);
  };
  // Chèn thẳng với trạng thái đích (UPDATE sang «đã xác nhận» bị trigger chặn khi thiếu chuyến — không cần cho bài này).
  const don = (id: string, status: string) => db.prepare("INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at) VALUES (?, ?, 's-an', ?, 'K', '0900000009', ?, ?)")
    .run(id, `TD-${id}`, status, T1, T1);
  don("tv1-nhap", "draft"); dongCho("tv1-m1", "tv1-nhap", "MO");
  don("tv1-gui", "confirmed"); dongCho("tv1-m2", "tv1-gui", "DA_GUI_LEN");
  don("tv1-huy-dong", "cancelled"); dongCho("tv1-m3", "tv1-huy-dong", "DON_HUY");
  assert.equal(violations(db, c), 0, "nháp đang chờ, dòng đã đóng trên đơn đã gửi / đã huỷ: sạch");
  don("tv1-xn", "confirmed"); dongCho("tv1-m4", "tv1-xn", "MO");
  assert.equal(violations(db, c), 1, "đơn đã xác nhận mà dòng còn mở");
  don("tv1-huy", "cancelled"); dongCho("tv1-m5", "tv1-huy", "MO");
  assert.equal(violations(db, c), 2, "đơn đã huỷ mà dòng còn mở");
  assert.deepEqual(db.prepare(c.sql.replace(/\s+/g, " ").trim()).all().map((r) => Object.values(r as object)[0]).sort(), ["tv1-huy", "tv1-xn"]);
});

// ---------------------------------------------------------------------------------------------------------------------
// R-VH-XOA-1…4 (ADR-0247, migration 0203): xe, giấy tờ xe, giấy tờ của hồ sơ (người, tổ chức), địa điểm ở «Dữ liệu đã xoá». Bốn kiểm là LƯỚI cho dữ liệu sửa tay — dựng thô: bỏ khoá ngoại,
// MỌI trigger của các bảng được gieo thẳng và chỉ mục «một dòng mở», để gieo theo mọi thứ tự như SQL gõ tay. Mọi tên / số GIẢ.
// ---------------------------------------------------------------------------------------------------------------------
const BANG_DAU_VH = {
  xe: ["vc_vehicle_trash", "vehicle_id"],
  giay_to_xe: ["vc_vehicle_document_trash", "vehicle_document_id"],
  giay_to_nguoi: ["pty_person_document_trash", "person_document_id"],
  giay_to_to_chuc: ["pty_organization_document_trash", "organization_document_id"],
  dia_diem: ["loc_location_trash", "location_id"],
} as const;
function thoVanHanh(): DatabaseSync {
  const db = build();
  db.exec("PRAGMA foreign_keys = OFF");
  boTrigger(db, ["vc_vehicle", "vc_vehicle_document", "pty_person_document", "pty_organization_document", "loc_location", "vc_trip_stop", "vc_leg_template", "vc_transfer_request", "ord_transfer_leg",
    ...Object.values(BANG_DAU_VH).map(([bang]) => bang)]);
  for (const [bang] of Object.values(BANG_DAU_VH)) db.exec(`DROP INDEX ${bang}_open_uq`);
  return db;
}
let soVh = 0;
/** Một dòng dấu «đã xoá» (mở, lúc xoá `luc` — mặc định T2) — chèn thẳng như SQL gõ tay. */
function dauXoaVh(db: DatabaseSync, loai: keyof typeof BANG_DAU_VH, ma: string, luc = T2): string {
  const [bang, cot] = BANG_DAU_VH[loai];
  const id = `vhx-${++soVh}`;
  db.prepare(`INSERT INTO ${bang} (id, ${cot}, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 's-admin', NULL, ?, 's-admin', ?, 's-admin')`).run(id, ma, luc, luc, luc);
  return id;
}
function khoiPhucVh(db: DatabaseSync, loai: keyof typeof BANG_DAU_VH, id: string): void {
  db.prepare(`UPDATE ${BANG_DAU_VH[loai][0]} SET restored_at = ?, restored_by = 's-admin', restore_reason = 'Lấy lại', updated_at = ? WHERE id = ?`).run(T4, T4, id);
}
const diaDiemVh = (db: DatabaseSync, id: string, active: 0 | 1): void => {
  db.prepare("INSERT INTO loc_location (id, code, name, location_type_code, sort_order, active, created_at, updated_at) VALUES (?, ?, ?, 'OFFICE', 50, ?, ?, ?)").run(id, `DDVH_${id.toUpperCase().replace(/-/g, "_")}`, `Điểm ${id}`, active, T1, T1);
};

test("R-VH-XOA-1: hai dòng «đã xoá» cùng mở cho một bản ghi (chỉ mục *_open_uq bị gỡ) là vi phạm, đếm theo bản ghi, ở cả năm bảng dấu; dòng đã khôi phục không tính", () => {
  const c = one("R-VH-XOA-1");
  assert.equal(c.level, "fail");
  const db = thoVanHanh();
  const mo = (Object.keys(BANG_DAU_VH) as (keyof typeof BANG_DAU_VH)[]).map((loai) => [loai, dauXoaVh(db, loai, `${loai}-1`)] as const);
  assert.equal(violations(db, c), 0, "mỗi bản ghi một dòng mở: sạch");
  const cu = dauXoaVh(db, "xe", "xe-2");
  khoiPhucVh(db, "xe", cu);
  dauXoaVh(db, "xe", "xe-2");
  assert.equal(violations(db, c), 0, "dòng cũ đã khôi phục + một dòng mở mới: sạch");
  for (const [loai] of mo) dauXoaVh(db, loai, `${loai}-1`);
  assert.equal(violations(db, c), 5, "mỗi bảng một bản ghi có hai dòng mở");
  khoiPhucVh(db, "dia_diem", mo[4]![1]);
  assert.equal(violations(db, c), 4, "khôi phục một trong hai dòng mở thì hết vi phạm");
});

test("R-VH-XOA-2: bản ghi ở «Dữ liệu đã xoá» mà không ở trạng thái nghỉ (xe chưa ngừng dùng, địa điểm còn dùng, dòng giấy tờ chưa huỷ) là vi phạm, đếm theo bản ghi; bản ghi nghỉ, đã khôi phục không tính", () => {
  const c = one("R-VH-XOA-2");
  assert.equal(c.level, "fail");
  const db = thoVanHanh();
  xe(db, "vh-xe-nghi", "79A90001", "retired");
  xe(db, "vh-xe-chay", "79A90002", "active");
  giayToXe(db, { id: "vh-gx-huy", xe: "vh-xe-chay", huy: true });
  giayToXe(db, { id: "vh-gx-con", xe: "vh-xe-chay", type: "INSURANCE" });
  giayToNguoi(db, { id: "vh-gn-huy", party: "pty-xa", huy: true });
  giayToNguoi(db, { id: "vh-gn-con", party: "pty-xa", type: "GPLX" });
  giayToToChuc(db, { id: "vh-gt-huy", party: "pty-xa" });
  db.prepare("UPDATE pty_organization_document SET voided_at = ? WHERE id = 'vh-gt-huy'").run(T1);
  giayToToChuc(db, { id: "vh-gt-con", party: "pty-xa", type: "GPKD2" });
  diaDiemVh(db, "vh-dd-nghi", 0);
  diaDiemVh(db, "vh-dd-dung", 1);
  dauXoaVh(db, "xe", "vh-xe-nghi");
  dauXoaVh(db, "giay_to_xe", "vh-gx-huy");
  dauXoaVh(db, "giay_to_nguoi", "vh-gn-huy");
  dauXoaVh(db, "giay_to_to_chuc", "vh-gt-huy");
  dauXoaVh(db, "dia_diem", "vh-dd-nghi");
  assert.equal(violations(db, c), 0, "năm bản ghi đã nghỉ ở «Dữ liệu đã xoá»: sạch");
  const trXe = dauXoaVh(db, "xe", "vh-xe-chay");
  dauXoaVh(db, "giay_to_xe", "vh-gx-con");
  dauXoaVh(db, "giay_to_nguoi", "vh-gn-con");
  dauXoaVh(db, "giay_to_to_chuc", "vh-gt-con");
  dauXoaVh(db, "dia_diem", "vh-dd-dung");
  assert.equal(violations(db, c), 5, "mỗi loại một bản ghi chưa nghỉ");
  db.prepare("UPDATE loc_location SET active = 1 WHERE id = 'vh-dd-nghi'").run();
  db.prepare("UPDATE pty_person_document SET voided_at = NULL WHERE id = 'vh-gn-huy'").run();
  assert.equal(violations(db, c), 7, "bật lại địa điểm, bỏ dấu huỷ giấy tờ đang ở «Dữ liệu đã xoá» (SQL tay)");
  khoiPhucVh(db, "xe", trXe);
  assert.equal(violations(db, c), 6, "xe đã khôi phục không tính");
});

test("R-VH-XOA-2 dùng ĐÚNG điều kiện của năm trigger `*_trash_chua_tat` của migration 0203 (NEW. ⇒ x.) — sửa một bên quên bên kia ⇒ đỏ", () => {
  const sql = sqlText(FILES.find((f) => f.endsWith("_thung_rac_van_hanh.sql"))!);
  const kiem = gonCau(one("R-VH-XOA-2").sql);
  for (const ten of ["vc_vehicle_trash_chua_tat", "vc_vehicle_document_trash_chua_tat", "xoa_gtn_trash_chua_tat", "xoa_gtt_trash_chua_tat", "xoa_dd_trash_chua_tat"]) {
    const m = new RegExp(`CREATE TRIGGER ${ten} BEFORE INSERT ON \\w+\\s+WHEN NEW\\.restored_at IS NULL AND (NOT EXISTS [^;]+?)\\s+BEGIN SELECT RAISE\\(ABORT, 'chua_tat:`).exec(sql);
    assert.ok(m, `không thấy trigger ${ten} ở 0203 — đổi dạng thì sửa bài này`);
    assert.ok(kiem.includes(gonCau(m[1]!.replaceAll("NEW.", "x."))), `R-VH-XOA-2 lệch trigger ${ten}`);
  }
});

test("R-VH-XOA-3: mẫu chặng, điểm dừng, đề nghị chuyển khách tạo SAU lúc địa điểm bị xoá là vi phạm, đếm theo dòng; dòng tạo trước, địa điểm đã khôi phục, dòng trỏ địa điểm khác không tính", () => {
  const c = one("R-VH-XOA-3");
  assert.equal(c.level, "fail");
  const db = thoVanHanh();
  diaDiemVh(db, "vh-ben", 0);
  diaDiemVh(db, "vh-khac", 1);
  const mau = (id: string, code: string, loc: string, at: string) =>
    db.prepare("INSERT INTO vc_leg_template (id, code, mode, return_time_hint, default_dropoff_location_id, valid_from_at, created_at, updated_at) VALUES (?, ?, 'ONE_WAY', NULL, ?, ?, ?, ?)").run(id, code, loc, at, at, at);
  mau("vh-m1", "VH1", "vh-ben", T1);
  const diem = diemTho(db, { trip: "vh-tr-1", loc: "vh-ben" }); // tạo lúc T1
  const dn = deNghiTho(db, { from: "vh-tr-1", to: "vh-tr-2", scope: "ONBOARD" });
  db.prepare("UPDATE vc_transfer_request SET meet_location_id = 'vh-ben', meet_place_text = NULL, created_at = ? WHERE id = ?").run(T1, dn.id);
  const tr = dauXoaVh(db, "dia_diem", "vh-ben", T2);
  mau("vh-m2", "VH2", "vh-khac", T3);
  diemTho(db, { trip: "vh-tr-1", seq: 2, loc: "vh-khac" });
  assert.equal(violations(db, c), 0, "dòng tạo trước lúc xoá, dòng trỏ địa điểm khác: sạch");
  mau("vh-m3", "VH1", "vh-ben", T3);
  db.prepare("UPDATE vc_trip_stop SET created_at = ? WHERE id = ?").run(T3, diem);
  db.prepare("UPDATE vc_transfer_request SET created_at = ? WHERE id = ?").run(T3, dn.id);
  assert.equal(violations(db, c), 3, "mẫu chặng, điểm dừng, đề nghị tạo sau lúc xoá — mỗi dòng một");
  khoiPhucVh(db, "dia_diem", tr);
  assert.equal(violations(db, c), 0, "địa điểm đã khôi phục");
});

test("R-VH-XOA-4 (CẢNH BÁO): chặng còn mở của đơn tạo SAU lúc địa điểm đón / trả bị xoá thì báo, đếm theo dòng; chặng tạo trước, chặng đã đóng không tính", () => {
  const c = one("R-VH-XOA-4");
  assert.equal(c.level, "warn", "dữ liệu không phân biệt chắc chặng chọn mới với chặng đơn cũ lưu lại (ADR-0247 Bổ sung 1) — chỉ cảnh báo");
  const db = thoVanHanh();
  diaDiemVh(db, "vh-dd", 0);
  const chen = (id: string, order: string, o: { dong?: boolean; luc: string }) =>
    db.prepare(`INSERT INTO ord_transfer_leg (id, order_id, order_service_id, direction, pickup_date, pickup_time, pickup_location_id, pickup_place, dropoff_place, closed_at, close_reason_code, created_at, updated_at)
        VALUES (?, ?, ?, 'OUT', '2026-10-05', '09:00', 'vh-dd', NULL, 'Bến', ?, ?, ?, ?)`).run(id, order, `${order}-sv`, o.dong ? T4 : null, o.dong ? "KHAC" : null, o.luc, o.luc);
  chen("vh-leg-cu", "vh-o-1", { luc: T1 });
  dauXoaVh(db, "dia_diem", "vh-dd", T2);
  chen("vh-leg-dong", "vh-o-2", { luc: T3, dong: true });
  assert.equal(violations(db, c), 0, "chặng tạo trước lúc xoá, chặng đã đóng: sạch");
  chen("vh-leg-moi", "vh-o-3", { luc: T3 });
  assert.equal(violations(db, c), 1, "chặng mở tạo sau lúc xoá");
});

// ---------------------------------------------------------------------------------------------------------------------
// Trần độ dài lệnh (người kiểm độc lập 08/12/2026; lần nhập 3.88 đỏ 10/12/2026): `npx` chạy `sh -c "<cả dòng lệnh>"` với mỗi dấu ' thoát thành '\'' — Linux (máy kiểm GitHub)
// giới hạn MỘT chuỗi đối số ở 131.072 byte tính cả NUL; vượt thì wrangler không chạy (E2BIG, thoát 2) mà máy của chủ (macOS, không có trần này) không báo trước.
// Bài cũ chỉ đo SQL thô nên lọt (124.669 ≤ 126.072 trong khi chuỗi sh thật là 131.533). Nay scripts/audit-invariants.mjs chia CHECKS thành nhiều lượt theo độ dài THẬT (scripts/audit-luot.mjs).
const LUOT = (await import(new URL("../scripts/audit-luot.mjs", import.meta.url).href)) as {
  TRAN_LINUX: number; NGAN_SACH_LUOT: number; thoatSh: (a: string) => string; doDaiChuoiSh: (lenh: string, args: string[]) => number;
  chiaLuot: (sqls: string[], tienTo: string[], nganSach?: number) => number[][]; cauLenh: (sql: string) => string;
};
const TIEN_TO_E2E = ["d1", "execute", "tourdao-sales-db", "--local", "--json", "--persist-to", "/tmp/tourdao-e2e-XXXXXX"];

test("lệnh kiểm dữ liệu: phép đo chuỗi sh thật — cách thoát nháy giống npm, và dạng MỘT lượt của danh sách hiện nay đã VƯỢT trần Linux", () => {
  assert.equal(LUOT.thoatSh("abc"), "abc");
  assert.equal(LUOT.thoatSh("a b"), "'a b'");
  assert.equal(LUOT.thoatSh("x = 'A'"), "'x = '\\''A'\\'");
  assert.equal(LUOT.thoatSh("'"), "\\'");
  const daiMotLuot = LUOT.doDaiChuoiSh("wrangler", [...TIEN_TO_E2E, "--command", CHECKS.map(({ sql }) => LUOT.cauLenh(sql)).join(" ")]);
  assert.ok(daiMotLuot > LUOT.TRAN_LINUX, `dạng một lượt dài ${daiMotLuot} byte: phép đo phải thấy nó vượt trần ${LUOT.TRAN_LINUX} (đo 10/12/2026: 131.533)`);
});

test("lệnh kiểm dữ liệu: mỗi lượt gọi wrangler ≤ ngân sách 65.536 byte (nửa trần Linux), đủ mọi câu, đúng thứ tự CHECKS", () => {
  const script = readFileSync(new URL("../scripts/audit-invariants.mjs", import.meta.url), "utf8");
  assert.match(script, /chiaLuot\(/, "script phải chia lượt bằng chiaLuot của scripts/audit-luot.mjs");
  assert.ok(LUOT.NGAN_SACH_LUOT <= LUOT.TRAN_LINUX / 2, "ngân sách một lượt phải chừa ít nhất một nửa trần cho câu kiểm thêm sau này");
  // Đường --persist-to dài cỡ đường tạm của macOS: lượt phải vẫn vừa.
  const tienTo = [...TIEN_TO_E2E.slice(0, -1), "/private/var/folders/xx/yyyyyyyyyyyyyyyyyyyyyyyyyyyy/T/tourdao-e2e-XXXXXX/rat/dai"];
  const sqls = CHECKS.map(({ sql }) => sql);
  const luot = LUOT.chiaLuot(sqls, tienTo);
  assert.ok(luot.length >= 2);
  assert.deepEqual(luot.flat(), sqls.map((_, i) => i), "ghép các lượt lại phải đúng thứ tự và đủ CHECKS");
  for (const ds of luot) {
    const dai = LUOT.doDaiChuoiSh("wrangler", [...tienTo, "--command", ds.map((i) => LUOT.cauLenh(sqls[i])).join(" ")]);
    assert.ok(dai <= LUOT.NGAN_SACH_LUOT, `một lượt dài ${dai} byte > ngân sách ${LUOT.NGAN_SACH_LUOT}`);
  }
  assert.throws(() => LUOT.chiaLuot(["SELECT '" + "x".repeat(70000) + "'"], tienTo), /một câu kiểm/, "một câu một mình đã vượt ngân sách thì phải báo, không gửi");
});

// ---------------------------------------------------------------------------------------------------------------------
// R-TIEN-1 (Hiến chương 5.1, migration 0202): tiền là số nguyên đồng. Ca đỏ và ca xanh của TỪNG bảng nằm ở src/tien-la-so-nguyen.test.ts (khung chèn dòng tối thiểu).
// Ở đây một ca trên dữ liệu khoẻ của tệp này: giá có từ TRƯỚC migration (dựng bằng cách gỡ rào) là vi phạm, và chỉ câu của đúng bảng đó báo.
test("R-TIEN-1: giá dịch vụ số lẻ có từ trước migration 0202 là vi phạm của đúng bảng catalog_item; giá nguyên thì sạch; mọi câu R-TIEN-1 ở mức fail", () => {
  const ks = CHECKS.filter((c) => c.code === "R-TIEN-1");
  assert.ok(ks.length > 20, "mỗi bảng có cột tiền một câu");
  assert.deepEqual([...new Set(ks.map((c) => c.level))], ["fail"]);
  const db = build();
  const dv = (ma: string, gia: number) =>
    db.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, sheet_row, in_sheet, first_seen_at, updated_at) VALUES (?, ?, 'perPax', ?, 3, 1, ?, ?)").run(ma, `Tour ${ma}`, gia, T1, T1);
  dv("TIEN-NGUYEN", 450000);
  assert.deepEqual(ks.map((c) => violations(db, c)).filter((n) => n !== 0), [], "giá nguyên: không câu nào báo");
  assert.throws(() => dv("TIEN-LE", 450000.5), /money_not_integer: catalog_item\.price_adult/, "từ 0202 cơ sở dữ liệu tự chặn lúc ghi");
  db.exec("DROP TRIGGER catalog_item_money_integer_insert"); // dựng dòng «có từ trước migration»
  dv("TIEN-LE", 450000.5);
  assert.deepEqual(ks.filter((c) => violations(db, c) !== 0).map((c) => c.what), ["tiền là số nguyên đồng: catalog_item (price_adult, price_child, price_senior, price_infant)"]);
});

// ---------------------------------------------------------------------------------------------------------------------
// ADR-0250 Đ4, Đ6, Đ1 (kế hoạch bản 3, Task 8): ba luật kiểm dữ liệu mới. R-ORD-BD1 (lỗi): đơn xác nhận TỪ mốc `ord_audit_cutoff` 'R-ORD-BD1' (gieo ở 0225) mà dấu «đơn đối tác»
// khác 1 hoặc không có bên đặt; thiếu mốc cũng tính lỗi. R-PTY-SDT1 (cảnh báo): hai hồ sơ cá nhân đang dùng, chưa gộp, không ở Thùng rác, cùng số chính đang mở (ADR-0098 Đ6).
// R-PRC-MM1 (cảnh báo): loại «Khách lẻ» chưa gán cấp hôm nay, hoặc cấp của nó không có mức phạm vi «mọi dịch vụ» đang hiệu lực (cùng điều kiện với cờ `nhacNguoiMuaMoi` của màn Cấp độ đại lý).
// ---------------------------------------------------------------------------------------------------------------------
test("R-ORD-BD1 (ADR-0250 Đ4): đơn xác nhận từ mốc mà dấu khác 1 hoặc không bên đặt → đếm; đơn trước mốc, đơn nháp, đơn đúng → không; thiếu mốc → 1", () => {
  const c = one("R-ORD-BD1");
  assert.equal(c.level, "fail");
  const db = build();
  assert.equal(violations(db, c), 0, "dữ liệu khoẻ");
  db.exec(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('pty-bd', 'PERSON', 'Bên Đặt', 1, '${T1}', '${T1}')`);
  const sau = new Date(Date.now() + 3600e3).toISOString();
  const don = (id: string, status: string, luc: string | null, ben: string | null, dau: number | null) =>
    db.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, booker_party_id, booker_partner_snapshot, confirmed_at, created_at, updated_at)
      VALUES (?, ?, 's-an', ?, 'K', '0900000009', ?, ?, ?, ?, ?)`).run(id, `TD-${id}`, status, ben, dau, luc, luc ?? T1, luc ?? T1);
  don("bd-dung", "confirmed", sau, "pty-bd", 1);
  don("bd-nhap", "draft", null, null, null);
  don("bd-cu", "confirmed", "2026-01-01T00:00:00.000Z", null, 0); // trước mốc: đơn khách lẻ kiểu cũ hợp lệ
  assert.equal(violations(db, c), 0, "đơn đúng, nháp, đơn trước mốc không đếm");
  don("bd-dau0", "confirmed", sau, "pty-bd", 0);
  don("bd-khong-ben", "cancelled", sau, null, 1);
  assert.equal(violations(db, c), 2, "dấu 0, và không bên đặt (kể cả đơn đã huỷ sau xác nhận)");
  db.exec("DROP TRIGGER ord_audit_cutoff_no_delete"); // dựng dữ liệu «mốc bị mất» (trigger chỉ-thêm chặn trước)
  db.exec("DELETE FROM ord_audit_cutoff WHERE code = 'R-ORD-BD1'");
  assert.ok(violations(db, c) >= 1, "thiếu mốc ⇒ lỗi, không im lặng xanh");
});

test("R-PTY-SDT1 (ADR-0250 Đ6): hai hồ sơ cá nhân đang dùng cùng số chính → đếm một số; đã gộp / đã ngưng / số đã đóng / số phụ → không", () => {
  const c = one("R-PTY-SDT1");
  assert.equal(c.level, "warn");
  const db = build();
  const base = violations(db, c);
  const hs = (id: string, active = 1, gop: string | null = null) => {
    db.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, merged_into_id, created_at, updated_at) VALUES (?, 'PERSON', ?, ?, ?, ?, ?)").run(id, id, active, gop, T1, T1);
  };
  const so = (id: string, partyId: string, chinh = 1, dong: string | null = null) =>
    db.prepare(`INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, valid_to_date, created_at, updated_at)
      VALUES (?, ?, 'PHONE', '0905777000', '0905777000', ?, '2026-01-01', ?, ?, ?)`).run(id, partyId, chinh, dong, T1, T1);
  hs("sdt-a"); so("c-a", "sdt-a");
  hs("sdt-b"); so("c-b", "sdt-b", 0); // số phụ
  hs("sdt-gop"); so("c-gop", "sdt-gop");
  db.prepare("UPDATE pty_party SET merged_into_id = 'sdt-a', active = 0, merged_at = ? WHERE id = 'sdt-gop'").run(T2); // gộp hợp lệ: kèm ngưng dùng và mốc gộp
  hs("sdt-ngung", 0); so("c-ngung", "sdt-ngung");
  hs("sdt-dong"); so("c-dong", "sdt-dong", 1, "2026-02-01");
  assert.equal(violations(db, c), base, "chỉ một hồ sơ đang dùng mang số chính này");
  hs("sdt-c"); so("c-c", "sdt-c");
  assert.equal(violations(db, c), base + 1, "hai hồ sơ đang dùng cùng số chính");
});

test("R-ORD-BD2 (ADR-0251 + ADR-0250 Đ4; B3-R23): đơn có phí > 0, dấu phí bên đặt trả = 1 mà dấu đơn đối tác khác 1 → đếm; hai dấu cùng 1, dấu phí 0, đơn dấu 1 không phí → không", () => {
  const c = one("R-ORD-BD2");
  assert.equal(c.level, "fail");
  const db = build();
  assert.equal(violations(db, c), 0, "dữ liệu khoẻ");
  // Dựng đơn đã xác nhận kèm dòng phí bằng SQL thẳng: gỡ hai khoá «đơn rời nháp không thêm dòng» (chỉ trong CSDL thử của bài này).
  db.exec("DROP TRIGGER order_service_frozen_insert; DROP TRIGGER order_item_frozen_insert");
  db.exec(`INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES ('pty-bd2', 'PERSON', 'Bên Đặt', 1, '${T1}', '${T1}')`);
  const don = (id: string, phi: number | null, doiTac: number | null, tienPhi: number) => {
    db.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, booker_party_id, booker_partner_snapshot, transfer_fee_on_booker, confirmed_at, created_at, updated_at)
      VALUES (?, ?, 's-an', 'confirmed', 'K', '0900000009', 'pty-bd2', ?, ?, ?, ?, ?)`).run(id, `TD-${id}`, doiTac, phi, T1, T1, T1);
    if (tienPhi === 0) return;
    db.prepare("INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult) VALUES (?, ?, 0, 'S1', 'Tour', 'perPax', 1)").run(`${id}-sv`, id);
    db.prepare(`INSERT INTO ord_transfer_leg (id, order_id, order_service_id, direction, pickup_date, pickup_place, created_at, updated_at) VALUES (?, ?, ?, 'OUT', '2026-12-10', 'KS A', ?, ?)`)
      .run(`${id}-l`, id, `${id}-sv`, T1, T1);
    db.prepare(`INSERT INTO order_item (id, order_id, description, quantity, unit_price, line_total, line_kind, transfer_leg_id, fee_kind, fee_source, fee_choice)
      VALUES (?, ?, 'Phí đưa đón', 1, ?, ?, 'TRANSFER_FEE', ?, 'PER_PAX', 'CHON', 'SO_KHAC')`).run(`${id}-f`, id, tienPhi, tienPhi, `${id}-l`);
  };
  don("bd2-dung", 1, 1, 50_000);
  don("bd2-cu", 0, 0, 50_000);
  don("bd2-phi0", 0, 1, 50_000);
  don("bd2-khong-phi", 1, 0, 0); // B4-R10: đơn dấu 1 không phí đổi sang bên đặt không phải đối tác ở bản 3.87 — không lệch tiền
  assert.equal(violations(db, c), 0, "hai dấu cùng 1; dấu phí 0; đơn dấu 1 không có phí");
  don("bd2-lech", 1, 0, 50_000);
  don("bd2-trong", 1, null, 50_000);
  assert.equal(violations(db, c), 2, "có phí, dấu phí 1 mà dấu đối tác 0 hoặc trống");
});

test("R-PRC-MM1 (ADR-0250 Đ1): «Khách lẻ» chưa gán cấp → 1; gán cấp chưa có mức «mọi dịch vụ» → 1; có mức «mọi dịch vụ» đang hiệu lực → 0; mức đã đóng → 1", () => {
  const c = one("R-PRC-MM1");
  assert.equal(c.level, "warn");
  const db = build();
  assert.equal(violations(db, c), 1, "migration không gieo cấp");
  db.exec(`INSERT INTO prc_rate_tier (code, name, name_key, created_at, updated_at) VALUES ('MT_MUAMOI', 'Cấp sáu', 'cap sau', '${T1}', '${T1}')`);
  db.exec(`INSERT INTO prc_role_tier (id, role_type_code, tier_code, valid_from_date, created_at, updated_at) VALUES ('g-mm', 'LD_MUA_MOI', 'MT_MUAMOI', '2020-01-01', '${T1}', '${T1}')`);
  assert.equal(violations(db, c), 1, "có cấp nhưng chưa có mức");
  db.exec(`INSERT INTO prc_commission_rule (id, target_tier_code, scope, catalog_code, group_code, kind, rate_bp, valid_from_date, created_at, updated_at)
    VALUES ('m-dv', 'MT_MUAMOI', 'SERVICE', 'ZH1', NULL, 'RATE', 500, '2020-01-01', '${T1}', '${T1}')`);
  assert.equal(violations(db, c), 1, "mức theo một dịch vụ không đủ");
  db.exec(`INSERT INTO prc_commission_rule (id, target_tier_code, scope, kind, rate_bp, valid_from_date, created_at, updated_at) VALUES ('m-all', 'MT_MUAMOI', 'ALL', 'RATE', 0, '2020-01-01', '${T1}', '${T1}')`);
  assert.equal(violations(db, c), 0, "mức 0 % «mọi dịch vụ» cũng là một mức");
  db.exec(`UPDATE prc_commission_rule SET valid_to_date = '2021-01-01' WHERE id = 'm-all'`);
  assert.equal(violations(db, c), 1, "mức đã đóng");
});

test("R-ORD-18w (ADR-0253 Đ2.8): đơn mở có dịch vụ danh mục mà điểm đến hiện tại của dịch vụ khác điểm đến của đơn → đếm (đúng một đơn); dòng nhập tay, đơn huỷ, đơn khớp → 0; mức warn (không đỏ kể cả --strict)", () => {
  const c = one("R-ORD-18w");
  assert.equal(c.level, "warn", "cảnh báo vĩnh viễn: lệch hợp lệ khi chuyển nhóm sang điểm đến khác — không chặn phát hành");
  assert.ok(c.sql.includes("v_ctl_service_destination") && c.sql.includes("completed_at IS NULL") && c.sql.includes("v_ord_order_trash"), "nguồn duy nhất là view; bỏ đơn đã hoàn tất, đơn ở Thùng rác");
  const db = build();
  const pq = "DD_PPPPPPPP"; // mã bất kỳ KHÁC mã gieo (mặc định tìm bằng cờ)
  db.prepare("INSERT INTO loc_destination (code, name, sort_order, active, is_default, created_at, updated_at) VALUES (?, 'Phú Quốc', 1, 1, 0, ?, ?)").run(pq, T1, T1);
  db.prepare("INSERT INTO ctl_group (code, name, sort_order, active, destination_code, created_at, updated_at) VALUES ('gPQ', 'Tour Phú Quốc', 91, 1, ?, ?, ?)").run(pq, T1, T1);
  db.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZPQ1', 'Tour PQ', 'perPax', 100000, 1, ?, ?)").run(T1, T1);
  db.prepare("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES ('g-zpq1', 'ZPQ1', 'gPQ', 1, ?, ?, ?)").run(T1, T1, T1);
  let n = 0;
  const don = (diemDen: string | null, dichVu: (string | null)[], huy = false): string => {
    const id = `o18-${++n}`;
    db.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at${diemDen ? ", destination_code" : ""}) VALUES (?, ?, 's-an', 'draft', 'K', '0900000009', ?, ?${diemDen ? ", ?" : ""})`)
      .run(id, `TD18-${n}`, T1, T1, ...(diemDen ? [diemDen] : []));
    dichVu.forEach((ma, i) => db.prepare("INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult, depart_date) VALUES (?, ?, ?, ?, 'Tour', ?, 1, '2026-10-05')")
      .run(`${id}-s${i}`, id, i, ma, ma === null ? "manual" : "perPax"));
    if (huy) {
      gieoLyDoHuy(db, id);
      db.prepare("UPDATE orders SET status = 'cancelled' WHERE id = ?").run(id);
    }
    return id;
  };
  don(pq, ["ZPQ1", null]); // khớp + nhập tay
  don(null, [null]); // mặc định, chỉ nhập tay
  don(null, ["ZPQ1"], true); // lệch nhưng đã huỷ
  assert.equal(violations(db, c), 0);
  don(null, ["ZPQ1", "ZPQ1"]); // lệch: hai dòng cùng đơn vẫn là MỘT đơn
  assert.equal(violations(db, c), 1, "đúng một đơn lệch");
  // Chuyển nhóm PQ về điểm đến mặc định: đơn PQ đang mở thành lệch, đơn mặc định hết lệch.
  db.prepare("UPDATE ctl_group SET destination_code = (SELECT code FROM loc_destination WHERE is_default = 1) WHERE code = 'gPQ'").run();
  assert.equal(violations(db, c), 1, "đơn PQ còn mở lệch sau khi chuyển nhóm; đơn mặc định hết lệch");
});

// ---------------------------------------------------------------------------------------------------------------------
// R-VH-XOA-5…8 (ADR-0267 bản một, migration 0237): chuyến xe, điểm đến, khu vực địa điểm, nhóm dịch vụ, đặc điểm dịch vụ ở «Dữ liệu đã xoá». Bốn kiểm là LƯỚI cho dữ liệu sửa tay — dựng
// thô như R-VH-XOA-1…4: bỏ khoá ngoại, MỌI trigger của các bảng được gieo thẳng và chỉ mục «một dòng mở». Mọi tên / số GIẢ.
// ---------------------------------------------------------------------------------------------------------------------
const BANG_DAU_BM = {
  chuyen_xe: ["vc_trip_trash", "trip_id"],
  diem_den: ["loc_destination_trash", "destination_code"],
  khu_vuc: ["loc_zone_trash", "zone_code"],
  nhom_dich_vu: ["ctl_group_trash", "group_code"],
  dac_diem: ["ctl_attribute_trash", "attribute_code"],
} as const;
type LoaiBm = keyof typeof BANG_DAU_BM;
function thoBanMot(): DatabaseSync {
  const db = build();
  db.exec("PRAGMA foreign_keys = OFF");
  boTrigger(db, ["vc_trip", "vc_trip_driver", "loc_destination", "loc_zone", "loc_location", "ctl_group", "ctl_attribute", "ctl_attribute_value", "orders", ...Object.values(BANG_DAU_BM).map(([bang]) => bang)]);
  for (const [bang] of Object.values(BANG_DAU_BM)) db.exec(`DROP INDEX ${bang}_open_uq`);
  return db;
}
let soBm = 0;
function dauXoaBm(db: DatabaseSync, loai: LoaiBm, ma: string, luc = T2): string {
  const [bang, cot] = BANG_DAU_BM[loai];
  const id = `bmx-${++soBm}`;
  db.prepare(`INSERT INTO ${bang} (id, ${cot}, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 's-admin', NULL, ?, 's-admin', ?, 's-admin')`).run(id, ma, luc, luc, luc);
  return id;
}
const khoiPhucBm = (db: DatabaseSync, loai: LoaiBm, id: string): void => {
  db.prepare(`UPDATE ${BANG_DAU_BM[loai][0]} SET restored_at = ?, restored_by = 's-admin', restore_reason = 'Lấy lại', updated_at = ? WHERE id = ?`).run(T4, T4, id);
};
/** Chuyến chèn thẳng ở trạng thái cho trước (trigger đã gỡ; CHECK của bảng vẫn giữ). `luc` = mốc tạo. */
function chuyenBm(db: DatabaseSync, id: string, status: "PLANNED" | "CANCELLED", diemDen: string | null = null, luc = T1): void {
  const tu = Date.UTC(2027, 0, 10, 1, 0, 0) + soBm++ * 6 * 3600e3;
  db.prepare(`INSERT INTO vc_trip (id, code, vehicle_id, carrier_party_id, service_date, planned_start_ms, planned_end_ms, earliest_start_ms, rest_minutes_snapshot, status, cancel_reason_code, last_cmd_id,
    destination_code, created_at, updated_at) VALUES (?, ?, 'xe-bm', 'pty-xa', ?, ?, ?, ?, 30, ?, ?, ?, COALESCE(?, (SELECT code FROM loc_destination WHERE is_default = 1)), ?, ?)`)
    .run(id, `CX-${id}`, new Date(tu + 7 * 3600e3).toISOString().slice(0, 10), tu, tu + 7200e3, tu, status, status === "CANCELLED" ? "HUY_KHAC" : null, "0".repeat(36), diemDen, luc, luc);
}
const traCuuBm = (db: DatabaseSync, bang: "loc_zone" | "ctl_attribute", code: string, active: 0 | 1): void => {
  db.prepare(`INSERT INTO ${bang} (code, name, sort_order, active, created_at, updated_at) VALUES (?, ?, 10, ?, ?, ?)`).run(code, `Tên ${code}`, active, T1, T1);
};
const diemDenBm = (db: DatabaseSync, code: string, active: 0 | 1): void => {
  db.prepare("INSERT INTO loc_destination (code, name, sort_order, active, is_default, created_at, updated_at) VALUES (?, ?, 10, ?, 0, ?, ?)").run(code, `Điểm đến ${code}`, active, T1, T1);
};
const nhomBm = (db: DatabaseSync, code: string, active: 0 | 1, diemDen: string | null = null, luc = T1): void => {
  db.prepare("INSERT INTO ctl_group (code, name, sort_order, active, destination_code, created_at, updated_at) VALUES (?, ?, 900, ?, COALESCE(?, (SELECT code FROM loc_destination WHERE is_default = 1)), ?, ?)")
    .run(code, `Nhóm ${code}`, active, diemDen, luc, luc);
};

test("R-VH-XOA-5: hai dòng «đã xoá» cùng mở cho một bản ghi là vi phạm, đếm theo bản ghi, ở cả năm bảng dấu của ADR-0267 bản một; dòng đã khôi phục không tính", () => {
  const c = one("R-VH-XOA-5");
  assert.equal(c.level, "fail");
  const db = thoBanMot();
  const loai = Object.keys(BANG_DAU_BM) as LoaiBm[];
  const mo = loai.map((l) => [l, dauXoaBm(db, l, `${l}-1`)] as const);
  assert.equal(violations(db, c), 0, "mỗi bản ghi một dòng mở: sạch");
  const cu = dauXoaBm(db, "khu_vuc", "kv-2");
  khoiPhucBm(db, "khu_vuc", cu);
  dauXoaBm(db, "khu_vuc", "kv-2");
  assert.equal(violations(db, c), 0, "dòng cũ đã khôi phục + một dòng mở mới: sạch");
  for (const l of loai) dauXoaBm(db, l, `${l}-1`);
  assert.equal(violations(db, c), 5, "mỗi bảng một bản ghi có hai dòng mở");
  khoiPhucBm(db, "chuyen_xe", mo[0]![1]);
  assert.equal(violations(db, c), 4, "khôi phục một trong hai dòng mở thì hết vi phạm");
});

test("R-VH-XOA-6: bản ghi ở «Dữ liệu đã xoá» mà không ở trạng thái nghỉ (chuyến chưa huỷ; điểm đến, khu vực, nhóm, đặc điểm còn bật) là vi phạm, đếm theo bản ghi; bản ghi nghỉ, đã khôi phục không tính", () => {
  const c = one("R-VH-XOA-6");
  assert.equal(c.level, "fail");
  const db = thoBanMot();
  chuyenBm(db, "bm-cx-huy", "CANCELLED");
  chuyenBm(db, "bm-cx-cho", "PLANNED");
  diemDenBm(db, "DD_BMNGHIAA", 0);
  diemDenBm(db, "DD_BMDUNGAA", 1);
  traCuuBm(db, "loc_zone", "KV_BM_NGHI", 0);
  traCuuBm(db, "loc_zone", "KV_BM_DUNG", 1);
  nhomBm(db, "NHOM_BM_NGHI", 0);
  nhomBm(db, "NHOM_BM_DUNG", 1);
  traCuuBm(db, "ctl_attribute", "DAC_BM_NGHI", 0);
  traCuuBm(db, "ctl_attribute", "DAC_BM_DUNG", 1);
  for (const [l, ma] of [["chuyen_xe", "bm-cx-huy"], ["diem_den", "DD_BMNGHIAA"], ["khu_vuc", "KV_BM_NGHI"], ["nhom_dich_vu", "NHOM_BM_NGHI"], ["dac_diem", "DAC_BM_NGHI"]] as const) dauXoaBm(db, l, ma);
  assert.equal(violations(db, c), 0, "năm bản ghi đã nghỉ ở «Dữ liệu đã xoá»: sạch");
  const dauCho = dauXoaBm(db, "chuyen_xe", "bm-cx-cho");
  for (const [l, ma] of [["diem_den", "DD_BMDUNGAA"], ["khu_vuc", "KV_BM_DUNG"], ["nhom_dich_vu", "NHOM_BM_DUNG"], ["dac_diem", "DAC_BM_DUNG"]] as const) dauXoaBm(db, l, ma);
  assert.equal(violations(db, c), 5, "mỗi loại một bản ghi chưa nghỉ");
  db.prepare("UPDATE ctl_group SET active = 1 WHERE code = 'NHOM_BM_NGHI'").run();
  assert.equal(violations(db, c), 6, "bật lại nhóm đang ở «Dữ liệu đã xoá» (SQL tay)");
  khoiPhucBm(db, "chuyen_xe", dauCho);
  assert.equal(violations(db, c), 5, "chuyến đã khôi phục không tính");
});

test("R-VH-XOA-6 dùng ĐÚNG điều kiện của năm trigger `*_trash_chua_tat` của migration 0237 (NEW. ⇒ x.) — sửa một bên quên bên kia ⇒ đỏ", () => {
  const sql = sqlText(FILES.find((f) => f.endsWith("_thung_rac_ban_mot.sql"))!);
  const kiem = gonCau(one("R-VH-XOA-6").sql);
  for (const ten of ["vc_trip_trash_chua_tat", "xoa_dden_trash_chua_tat", "xoa_kv_trash_chua_tat", "xoa_nhom_trash_chua_tat", "xoa_ddv_trash_chua_tat"]) {
    const m = new RegExp(`CREATE TRIGGER ${ten} BEFORE INSERT ON \\w+\\s+WHEN NEW\\.restored_at IS NULL AND (NOT EXISTS [^;]+?)\\s+BEGIN SELECT RAISE\\(ABORT, 'chua_tat:`).exec(sql);
    assert.ok(m, `không thấy trigger ${ten} ở 0237 — đổi dạng thì sửa bài này`);
    assert.ok(kiem.includes(gonCau(m[1]!.replaceAll("NEW.", "x."))), `R-VH-XOA-6 lệch trigger ${ten}`);
  }
});

test("R-VH-XOA-7: dòng con tạo SAU lúc bản ghi nó trỏ tới bị xoá là vi phạm, đếm theo dòng; dòng tạo trước, bản ghi đã khôi phục không tính; câu phủ MỌI bảng có trigger chặn chèn của 0237", () => {
  const c = one("R-VH-XOA-7");
  assert.equal(c.level, "fail");
  // Mọi bảng mang trigger BEFORE INSERT «không gắn dòng con» của 0237 phải có mặt trong câu soát (chống quên khi thêm trigger).
  const sql = sqlText(FILES.find((f) => f.endsWith("_thung_rac_ban_mot.sql"))!);
  const bangCoTrigger = [...sql.matchAll(/CREATE TRIGGER \w+ BEFORE INSERT ON (\w+)\s+WHEN EXISTS/g)].map((m) => m[1]!);
  assert.equal(bangCoTrigger.length, 17, "số trigger chặn chèn dòng con của 0237");
  for (const b of bangCoTrigger) assert.match(c.sql, new RegExp(`FROM ${b} c JOIN`), `R-VH-XOA-7 thiếu bảng ${b}`);
  const db = thoBanMot();
  diemDenBm(db, "DD_BMXOAAAA", 0);
  traCuuBm(db, "ctl_attribute", "DAC_BM_XOA", 0);
  chuyenBm(db, "bm-cx-xoa", "CANCELLED");
  const dauDd = dauXoaBm(db, "diem_den", "DD_BMXOAAAA");
  dauXoaBm(db, "dac_diem", "DAC_BM_XOA");
  dauXoaBm(db, "chuyen_xe", "bm-cx-xoa");
  nhomBm(db, "NHOM_BM_TRUOC", 1, "DD_BMXOAAAA", T1);
  db.prepare("INSERT INTO ctl_attribute_value (code, attribute_code, name, sort_order, active, created_at, updated_at) VALUES ('GT_BM_TRUOC', 'DAC_BM_XOA', 'Trước', 10, 0, ?, ?)").run(T1, T1);
  assert.equal(violations(db, c), 0, "dòng con tạo TRƯỚC lúc xoá: sạch");
  nhomBm(db, "NHOM_BM_SAU", 1, "DD_BMXOAAAA", T3);
  db.prepare("INSERT INTO ctl_attribute_value (code, attribute_code, name, sort_order, active, created_at, updated_at) VALUES ('GT_BM_SAU', 'DAC_BM_XOA', 'Sau', 10, 0, ?, ?)").run(T3, T3);
  db.prepare("INSERT INTO vc_trip_driver (id, trip_id, driver_party_id, valid_from_at, created_at, updated_at) VALUES ('bm-tx-sau', 'bm-cx-xoa', 'pty-xa', ?, ?, ?)").run(T3, T3, T3);
  assert.equal(violations(db, c), 3, "nhóm của điểm đến, giá trị của đặc điểm, tài xế của chuyến — tạo sau lúc xoá");
  khoiPhucBm(db, "diem_den", dauDd);
  assert.equal(violations(db, c), 2, "điểm đến đã khôi phục thì nhóm mới của nó không còn là vi phạm");
});

test("R-VH-XOA-8 (CẢNH BÁO): đơn và chuyến xe tạo SAU lúc điểm đến của nó bị xoá thì báo, đếm theo dòng; tạo trước không tính", () => {
  const c = one("R-VH-XOA-8");
  assert.equal(c.level, "warn");
  const db = thoBanMot();
  diemDenBm(db, "DD_BMCANHAA", 0);
  dauXoaBm(db, "diem_den", "DD_BMCANHAA");
  const don = (id: string, luc: string) => db.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, destination_code, created_at, updated_at)
    VALUES (?, ?, 's-admin', 'draft', 'Khách Giả', '0900000009', 'DD_BMCANHAA', ?, ?)`).run(id, `TD-${id}`, luc, luc);
  don("bm-don-truoc", T1);
  chuyenBm(db, "bm-cx-truoc", "CANCELLED", "DD_BMCANHAA", T1);
  assert.equal(violations(db, c), 0, "đơn, chuyến tạo trước lúc xoá: sạch (lịch sử giữ tên)");
  don("bm-don-sau", T3);
  chuyenBm(db, "bm-cx-sau", "PLANNED", "DD_BMCANHAA", T3);
  assert.equal(violations(db, c), 2);
});
