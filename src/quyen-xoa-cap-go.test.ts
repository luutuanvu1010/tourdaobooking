// ADR-0238 Đ2, tiêu chí 2, 3, 13: cấp / gỡ mã quyền «Quyền xoá» (DATA_TRASH) qua ROUTE THẬT (khung tests/audit/harness.mjs — router + mọi module trên SQLite dựng từ
// migrations). Ba đường ghi quyền: gán vai (PUT …/roles, kể cả dòng chỉnh tay), đường quyền cũ (PUT …/permissions), tạo tài khoản (POST /api/staff, cả hai nhánh).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../tests/audit/harness.mjs";
import { CAU_QUYEN_XOA_CHI_TOAN_QUYEN, CAU_QUYEN_XOA_THIEU_GOC } from "./shared/roles.ts";

interface Check { code: string; sql: string; level: string; mode?: "rows"; dem?: (rows: unknown[]) => number }
const { CHECKS, demViPham } = (await import(new URL("../scripts/audit-checks.mjs", import.meta.url).href)) as {
  CHECKS: Check[];
  demViPham: (c: Check, rows: unknown[]) => number;
};

const QT = "0d238000-0000-4000-8000-000000000001"; // Quản trị
const NS = "0d238000-0000-4000-8000-000000000002"; // Nhân sự
const TQ = "0d238000-0000-4000-8000-000000000003"; // Toàn quyền
const QL = "0d238000-0000-4000-8000-000000000004"; // Quản lý bán hàng (có vai)
const QL2 = "0d238000-0000-4000-8000-000000000005"; // Quản lý bán hàng thứ hai (có vai)
const CU = "0d238000-0000-4000-8000-000000000006"; // Bán hàng kiểu cũ (chưa gán vai — đường PUT …/permissions)
const KHOA = Buffer.alloc(32, 7).toString("base64");

function setup() {
  const w = world();
  w.env.MFA_ENCRYPTION_KEY = KHOA;
  w.env.FEEDBACK_MAIL_FROM = "no-reply@tourdao.vn";
  w.env.EMAIL = { send: async () => {} };
  seedStaff(w.sqlite, { id: QT, phone: "0907238001", name: "Quản Trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: NS, phone: "0907238002", name: "Nhân Sự", perms: ["HR"] });
  seedStaff(w.sqlite, { id: TQ, phone: "0907238003", name: "Toàn Quyền", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: QL, phone: "0907238004", name: "Quản Lý", perms: ["SALES", "SALES_MANAGER"], vai: "SALES_MANAGER" });
  seedStaff(w.sqlite, { id: QL2, phone: "0907238005", name: "Quản Lý Hai", perms: ["SALES", "SALES_MANAGER"], vai: "SALES_MANAGER" });
  seedStaff(w.sqlite, { id: CU, phone: "0907238006", name: "Bán Hàng Cũ", perms: ["SALES"] });
  return w;
}
type W = ReturnType<typeof setup>;
const quyenMo = (w: W, id: string): string[] =>
  w.q("SELECT permission_type_code AS c FROM stf_permission WHERE staff_id = ? AND valid_to_at IS NULL ORDER BY permission_type_code", id).map((x: any) => x.c);
const dem = (w: W, sql: string, ...a: unknown[]): number => Number((w.q(sql, ...a)[0] as { n: number }).n);
const viPham = (w: W, code: string): number => {
  const c = CHECKS.find((x) => x.code === code)!;
  return demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all());
};
const ganVai = (w: W, as: string, id: string, body: unknown) => w.call("PUT", `/api/staff/${id}/roles`, { as, body });
const CAP = { roles: ["SALES_MANAGER"], adds: ["DATA_TRASH"], removes: [], reason: "Cho xoá đơn nháp sai" };

test("tiêu chí 2: Quản trị cộng tay Quyền xoá qua gán vai → 403 đúng câu, không ghi dòng quyền", async () => {
  const w = setup();
  const r = await ganVai(w, QT, QL2, CAP);
  assert.equal(r.status, 403, r.text);
  assert.equal(r.json.error.message, CAU_QUYEN_XOA_CHI_TOAN_QUYEN);
  assert.deepEqual(quyenMo(w, QL2), ["SALES", "SALES_MANAGER"]);
});

test("tiêu chí 2, 3: Toàn quyền cấp cho Quản lý bán hàng → 200; Quản trị gỡ (bỏ dòng cộng / thêm dòng bớt) → 403; Quản trị hạ vai làm mất gốc → 400 câu nhờ Toàn quyền, KHÔNG gỡ ngầm", async () => {
  const w = setup();
  const cap = await ganVai(w, TQ, QL, CAP);
  assert.equal(cap.status, 200, cap.text);
  assert.deepEqual(quyenMo(w, QL), ["DATA_TRASH", "SALES", "SALES_MANAGER"]);
  for (const body of [{ roles: ["SALES_MANAGER"] }, { roles: ["SALES_MANAGER"], removes: ["DATA_TRASH"], reason: "gỡ" }]) {
    const r = await ganVai(w, QT, QL, body);
    assert.equal(r.status, 403, r.text);
    assert.equal(r.json.error.message, CAU_QUYEN_XOA_CHI_TOAN_QUYEN);
  }
  const haVai = await ganVai(w, QT, QL, { roles: ["SALES_STAFF"], adds: ["DATA_TRASH"], reason: "giữ dòng cũ" });
  assert.equal(haVai.status, 400, haVai.text);
  assert.equal(haVai.json.error.message, CAU_QUYEN_XOA_THIEU_GOC);
  assert.deepEqual(quyenMo(w, QL), ["DATA_TRASH", "SALES", "SALES_MANAGER"], "không đổi gì");
  // Quản trị vẫn sửa được tài khoản này khi không chạm mã (canManageAccount không đọc mã mới): giữ nguyên dòng chỉnh tay.
  const giu = await ganVai(w, QT, QL, CAP);
  assert.equal(giu.status, 200, giu.text);
  // Nhân sự cũng không gỡ được.
  const ns = await ganVai(w, NS, QL, { roles: ["SALES_MANAGER"] });
  assert.equal(ns.status, 403, ns.text);
  assert.equal(ns.json.error.message, CAU_QUYEN_XOA_CHI_TOAN_QUYEN, "Nhân sự bị chặn ĐÚNG bởi luật «chỉ Toàn quyền cấp / gỡ Quyền xoá», không phải cổng khác");
  // Toàn quyền gỡ được.
  const go = await ganVai(w, TQ, QL, { roles: ["SALES_MANAGER"] });
  assert.equal(go.status, 200, go.text);
  assert.deepEqual(quyenMo(w, QL), ["SALES", "SALES_MANAGER"]);
  assert.equal(viPham(w, "R-STF-XOA-1"), 0);
});

test("tiêu chí 2: đường quyền cũ PUT …/permissions — Toàn quyền thêm Quyền xoá cho tài khoản chỉ có Bán hàng → 400 câu luật kéo theo", async () => {
  const w = setup();
  const r = await w.call("PUT", `/api/staff/${CU}/permissions`, { as: TQ, body: { permissions: ["SALES", "DATA_TRASH"] } });
  assert.equal(r.status, 400, r.text);
  assert.equal(r.json.error.message, CAU_QUYEN_XOA_THIEU_GOC);
  assert.deepEqual(quyenMo(w, CU), ["SALES"]);
  const duoc = await w.call("PUT", `/api/staff/${CU}/permissions`, { as: TQ, body: { permissions: ["ACCOUNTING", "DATA_TRASH"] } });
  assert.equal(duoc.status, 200, duoc.text);
  assert.deepEqual(quyenMo(w, CU), ["ACCOUNTING", "DATA_TRASH"]);
});

test("tiêu chí 2: POST /api/staff cả hai nhánh — Nhân sự tạo tài khoản mang Quyền xoá → 403; Toàn quyền tạo tài khoản chỉ Bán hàng kèm Quyền xoá → 400; có gốc → 201", async () => {
  const w = setup();
  const tao = (as: string, phone: string, than: Record<string, unknown>) => w.call("POST", "/api/staff", { as, body: { fullName: "Người Mới", phone, taoHoSoMoi: true, ...than } });
  const nsVai = await tao(NS, "0907238011", { roles: ["SALES_STAFF"], adds: ["DATA_TRASH"], reason: "thử" });
  assert.equal(nsVai.status, 403, nsVai.text);
  assert.equal(nsVai.json.error.message, CAU_QUYEN_XOA_CHI_TOAN_QUYEN);
  const nsCu = await tao(NS, "0907238012", { permissions: ["SALES", "DATA_TRASH"] });
  assert.equal(nsCu.status, 403, nsCu.text);
  assert.equal(nsCu.json.error.message, CAU_QUYEN_XOA_CHI_TOAN_QUYEN);
  const tqVai = await tao(TQ, "0907238013", { roles: ["SALES_STAFF"], adds: ["DATA_TRASH"], reason: "thử" });
  assert.equal(tqVai.status, 400, tqVai.text);
  assert.equal(tqVai.json.error.message, CAU_QUYEN_XOA_THIEU_GOC);
  const tqCu = await tao(TQ, "0907238014", { permissions: ["SALES", "DATA_TRASH"] });
  assert.equal(tqCu.status, 400, tqCu.text);
  assert.equal(tqCu.json.error.message, CAU_QUYEN_XOA_THIEU_GOC);
  assert.equal(dem(w, "SELECT count(*) AS n FROM staff WHERE phone IN ('0907238011', '0907238012', '0907238013', '0907238014')"), 0);
  const duoc = await tao(TQ, "0907238015", { roles: ["ACCOUNTANT"], adds: ["DATA_TRASH"], reason: "Kế toán xoá phiếu nhập sai" });
  assert.equal(duoc.status, 201, duoc.text);
  assert.deepEqual(quyenMo(w, duoc.json.staff.id), ["ACCOUNTING", "DATA_TRASH"]);
});

test("tiêu chí 13: cấp Quyền xoá cho Quản lý bán hàng đang có yếu tố EMAIL + máy được tin → 200; CÙNG lô: email kết thúc, máy tin thu hồi, mọi phiên đóng; bật lại email → 409; R-AUT-MFA-4, R-STF-XOA-1 sạch", async () => {
  const w = setup();
  const at = new Date().toISOString();
  w.sqlite.prepare(
    "INSERT INTO aut_mfa_factor (id, staff_id, kind, secret_enc, email, last_totp_step, valid_from_at, valid_to_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'EMAIL', NULL, 'ql@vidu.vn', 0, ?, NULL, ?, ?, ?, ?)",
  ).run("f-email-ql", QL, at, at, QL, at, QL);
  w.sqlite.prepare(
    "INSERT INTO aut_trusted_device (id, staff_id, token_hash, label, created_at, created_by, updated_at, updated_by, last_used_at, expires_at, revoked_at, revoke_reason) VALUES (?, ?, 'bam-ql', 'iPhone', ?, NULL, ?, NULL, ?, ?, NULL, NULL)",
  ).run("td-ql", QL, at, at, at, new Date(Date.now() + 30 * 86_400_000).toISOString());
  await w.token(QL); // một phiên đang sống
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_session WHERE staff_id = ? AND ended_at IS NULL", QL), 1, "chống bài rỗng");

  const r = await ganVai(w, TQ, QL, CAP);
  assert.equal(r.status, 200, r.text);
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_mfa_factor WHERE staff_id = ? AND kind = 'EMAIL' AND valid_to_at IS NULL", QL), 0, "email kết thúc");
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_trusted_device WHERE staff_id = ? AND revoked_at IS NULL", QL), 0, "máy tin thu hồi");
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_session WHERE staff_id = ? AND ended_at IS NULL", QL), 0, "mọi phiên đóng");
  assert.equal(viPham(w, "R-AUT-MFA-4"), 0);
  assert.equal(viPham(w, "R-STF-XOA-1"), 0);

  const start = await w.call("POST", "/api/account/mfa/email/start", { as: QL, body: { email: "ql@vidu.vn" } });
  assert.equal(start.status, 409, start.text);
  assert.equal(start.json.error.message, "Tài khoản Quản trị, Quản trị hệ thống, Kế toán và người giữ Quyền xoá chỉ dùng ứng dụng xác thực.");
  const confirm = await w.call("POST", "/api/account/mfa/email/confirm", { as: QL, body: { email: "ql@vidu.vn", code: "123456" } });
  assert.equal(confirm.status, 409, confirm.text);
  assert.deepEqual((await w.call("GET", "/api/account/mfa", { as: QL })).json.allowed, ["TOTP"]);
});
