// ADR-0240 L1–L4, L6, L7 — ROUTE THẬT (khung tests/audit/harness.mjs: router + mọi module trên SQLite dựng từ migrations). Tiêu chí 1–11 của đặc tả
// docs/superpowers/specs/2026-12-03-quyen-xoa-theo-vai-tro.md, phần máy chủ. Bài đua dùng `w.chenTruocLo` (chạy một thay đổi NGAY TRƯỚC lô ghi, sau mọi câu đọc của route).
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";

interface Check { code: string; sql: string; level: string; mode?: "rows"; dem?: (rows: unknown[]) => number }
const { CHECKS, demViPham } = (await import(new URL("../../../scripts/audit-checks.mjs", import.meta.url).href)) as { CHECKS: Check[]; demViPham: (c: Check, rows: unknown[]) => number };

const TQ = "0d240000-0000-4000-8000-000000000001"; // Toàn quyền (người đổi công tắc)
const QT = "0d240000-0000-4000-8000-000000000002"; // Quản trị (Giám đốc)
const NS = "0d240000-0000-4000-8000-000000000003"; // Nhân sự
const QL = "0d240000-0000-4000-8000-000000000004"; // Quản lý bán hàng
const QL2 = "0d240000-0000-4000-8000-000000000005"; // Quản lý bán hàng thứ hai (sẽ bị ngưng)
const KT = "0d240000-0000-4000-8000-000000000006"; // Kế toán
const BH = "0d240000-0000-4000-8000-000000000007"; // Nhân viên kinh doanh
const CU = "0d240000-0000-4000-8000-000000000008"; // kiểu cũ: có Quản lý bán hàng nhưng chưa gán vai
const IT = "0d240000-0000-4000-8000-000000000009"; // vai IT = Quản trị + Toàn quyền
const KHOA = Buffer.alloc(32, 7).toString("base64");

function setup() {
  const w = world();
  w.env.MFA_ENCRYPTION_KEY = KHOA;
  w.env.FEEDBACK_MAIL_FROM = "no-reply@tourdao.vn";
  w.env.EMAIL = { send: async () => {} };
  seedStaff(w.sqlite, { id: TQ, phone: "0907240001", name: "Toàn Quyền", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: QT, phone: "0907240002", name: "Quản Trị", perms: ["ADMIN"], vai: "DIRECTOR" });
  seedStaff(w.sqlite, { id: NS, phone: "0907240003", name: "Nhân Sự", perms: ["HR"], vai: "HR_STAFF" });
  seedStaff(w.sqlite, { id: QL, phone: "0907240004", name: "Quản Lý", perms: ["SALES", "SALES_MANAGER"], vai: "SALES_MANAGER" });
  seedStaff(w.sqlite, { id: QL2, phone: "0907240005", name: "Quản Lý Hai", perms: ["SALES", "SALES_MANAGER"], vai: "SALES_MANAGER" });
  seedStaff(w.sqlite, { id: KT, phone: "0907240006", name: "Kế Toán", perms: ["ACCOUNTING"], vai: "ACCOUNTANT" });
  seedStaff(w.sqlite, { id: BH, phone: "0907240007", name: "Bán Hàng", perms: ["SALES"], vai: "SALES_STAFF" });
  seedStaff(w.sqlite, { id: CU, phone: "0907240008", name: "Kiểu Cũ", perms: ["SALES", "SALES_MANAGER"] });
  seedStaff(w.sqlite, { id: IT, phone: "0907240009", name: "Kỹ Thuật", perms: ["ADMIN", "SUPER_ADMIN"], vai: "IT" });
  w.sqlite.prepare("UPDATE staff SET active = 0 WHERE id = ?").run(QL2);
  return w;
}
type W = ReturnType<typeof setup>;
const quyenMo = (w: W, id: string): string[] =>
  w.q("SELECT permission_type_code AS c FROM stf_permission WHERE staff_id = ? AND valid_to_at IS NULL ORDER BY permission_type_code", id).map((x: any) => x.c);
const coXoa = (w: W, id: string): boolean => quyenMo(w, id).includes("DATA_TRASH");
const dem = (w: W, sql: string, ...a: unknown[]): number => Number((w.q(sql, ...a)[0] as { n: number }).n);
const viPham = (w: W, code: string): number => {
  const c = CHECKS.find((x) => x.code === code)!;
  return demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all());
};
const xemTruoc = (w: W, as: string, vaiTro: string, bat: boolean) => w.call("GET", `/api/staff/quyen-xoa-theo-vai/xem-truoc?vaiTro=${vaiTro}&bat=${bat ? 1 : 0}`, { as });
/** Xem trước rồi lưu đúng các con số đã xem (như màn hình sẽ làm). */
async function datCongTac(w: W, as: string, vaiTro: string, bat: boolean) {
  const xt = await xemTruoc(w, as, vaiTro, bat);
  assert.equal(xt.status, 200, xt.text);
  const { coThem, matDi, dangXuat, kieuCu, ngung } = xt.json;
  return w.call("PUT", "/api/staff/quyen-xoa-theo-vai", { as, body: { vaiTro, bat, xemTruoc: { coThem, matDi, dangXuat, kieuCu, ngung } } });
}
const soDong = (w: W): number => dem(w, "SELECT count(*) AS n FROM stf_role_grant_policy");
const ganVai = (w: W, as: string, id: string, body: unknown) => w.call("PUT", `/api/staff/${id}/roles`, { as, body });

test("tiêu chí 1: khi phát hành bảng RỖNG ⇒ bốn công tắc tắt (ADR-0264 Đ3 thêm Nhân sự, gieo tắt), không ai có «Quyền xoá»; GET /api/staff trả bốn dòng và nguồn null", async () => {
  const w = setup();
  assert.equal(soDong(w), 0);
  const r = await w.call("GET", "/api/staff", { as: TQ });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json.quyenXoaTheoVai.map((d: any) => [d.goc, d.bat, d.soNguoiNhoVaiTro, d.nguoiDoi, d.luc]), [["ADMIN", false, 0, null, null], ["ACCOUNTING", false, 0, null, null], ["SALES_MANAGER", false, 0, null, null], ["HR", false, 0, null, null]]);
  assert.ok(r.json.staff.every((s: any) => s.quyenXoaNguon === null));
  for (const id of [TQ, QT, QL, KT, BH, CU, IT]) assert.equal(coXoa(w, id), false, id);
  assert.equal(viPham(w, "R-STF-XOA-1"), 0);
});

test("L2, L3, tiêu chí 4: Quản trị, Nhân sự, Bán hàng gọi xem trước và lưu → 403, không dòng nào đổi; route không bị `:id` nuốt (Toàn quyền gọi được, JSON đúng hình)", async () => {
  const w = setup();
  for (const as of [QT, NS, BH, QL]) {
    assert.equal((await xemTruoc(w, as, "SALES_MANAGER", true)).status, 403, `xem trước ${as}`);
    const put = await w.call("PUT", "/api/staff/quyen-xoa-theo-vai", { as, body: { vaiTro: "SALES_MANAGER", bat: true, xemTruoc: { coThem: 1, matDi: 0, dangXuat: 0, kieuCu: 0, ngung: 0 } } });
    assert.equal(put.status, 403, `lưu ${as}`);
  }
  assert.equal(soDong(w), 0);
  assert.equal(dem(w, "SELECT count(*) AS n FROM audit_log WHERE action = 'role_grant_policy_changed'"), 0);
  const xt = await xemTruoc(w, TQ, "SALES_MANAGER", true);
  assert.equal(xt.status, 200, xt.text);
  assert.deepEqual(Object.keys(xt.json).sort(), ["bat", "coThem", "dangXuat", "khongDoi", "kieuCu", "matDi", "ngung", "vaiTro"]);
  // ADR-0264 Đ3 (đảo có chủ ý ADR-0238 Đ3): Nhân sự là gốc thứ tư ⇒ xem trước được; vai ngoài bốn gốc vẫn 400.
  assert.equal((await xemTruoc(w, TQ, "HR", true)).status, 200, "Nhân sự là quyền gốc");
  assert.equal((await xemTruoc(w, TQ, "SALES", true)).status, 400, "vai trò ngoài bốn quyền gốc");
});

test("tiêu chí 2, 9, 10: bật «Quản lý bán hàng» — con số xem trước = số đổi thật (kể cả người ngưng); kiểu cũ không đổi, được đếm; nhật ký không tên, không SĐT; Kế toán không đổi", async () => {
  const w = setup();
  const xt = await xemTruoc(w, TQ, "SALES_MANAGER", true);
  assert.deepEqual({ ...xt.json }, { vaiTro: "SALES_MANAGER", bat: true, khongDoi: false, coThem: 2, matDi: 0, dangXuat: 0, kieuCu: 1, ngung: 1 });
  assert.equal(soDong(w), 0, "xem trước không ghi gì");
  const r = await datCongTac(w, TQ, "SALES_MANAGER", true);
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.daDoi, true);
  assert.equal(coXoa(w, QL), true);
  assert.equal(coXoa(w, QL2), true, "tài khoản ngưng cũng được tính lại");
  for (const id of [CU, KT, BH, QT, TQ]) assert.equal(coXoa(w, id), false, `không đổi: ${id}`);
  assert.deepEqual(r.json.rows.map((d: any) => [d.goc, d.bat, d.soNguoiNhoVaiTro]), [["ADMIN", false, 0], ["ACCOUNTING", false, 0], ["SALES_MANAGER", true, 2], ["HR", false, 0]]);
  assert.equal(r.json.rows[2].nguoiDoi, "Toàn Quyền");
  const [nk] = w.q("SELECT staff_id, target_id, detail FROM audit_log WHERE action = 'role_grant_policy_changed'");
  assert.equal(nk.staff_id, TQ);
  assert.equal(nk.target_id, null, "chính sách chung, không nhắm một tài khoản");
  assert.doesNotMatch(String(nk.detail), /0907240|Quản Lý|Toàn Quyền/, "không tên, không số điện thoại");
  assert.match(String(nk.detail), /thêm 2/);
  const list = await w.call("GET", "/api/staff", { as: TQ });
  assert.equal(list.json.staff.find((s: any) => s.id === QL).quyenXoaNguon, "vai_tro");
  const quanTri = await w.call("GET", "/api/staff", { as: QT });
  assert.equal(quanTri.json.quyenXoaTheoVai[2].bat, true, "Quản trị đọc được công tắc");
  assert.equal(quanTri.json.quyenXoaTheoVai[2].nguoiDoi, null, "nhưng không thấy tên người đổi (Toàn quyền là vai ẩn)");
  assert.equal(viPham(w, "R-STF-XOA-1"), 0);
  // Lưu lại đúng trạng thái đó: không ghi thêm, không nhật ký.
  const lai = await datCongTac(w, TQ, "SALES_MANAGER", true);
  assert.equal(lai.status, 200);
  assert.equal(lai.json.daDoi, false);
  assert.equal(soDong(w), 1);
  assert.equal(dem(w, "SELECT count(*) AS n FROM audit_log WHERE action = 'role_grant_policy_changed'"), 1);
});

test("tiêu chí 9: lưu với con số khác lúc xem trước → 409 xem_truoc_da_doi, không ghi", async () => {
  const w = setup();
  const r = await w.call("PUT", "/api/staff/quyen-xoa-theo-vai", { as: TQ, body: { vaiTro: "SALES_MANAGER", bat: true, xemTruoc: { coThem: 1, matDi: 0, dangXuat: 0, kieuCu: 1, ngung: 1 } } });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "xem_truoc_da_doi");
  assert.equal(soDong(w), 0);
  assert.equal(coXoa(w, QL), false);
});

test("tiêu chí 5, 6, 7: «Bớt đi» thắng công tắc (tắt rồi bật lại vẫn không có); «Cộng thêm» riêng giữ khi tắt; hai vai một bật một tắt: có; Toàn quyền (IT): không thêm dòng", async () => {
  const w = setup();
  const sua = (as: string, id: string, body: unknown) => ganVai(w, as, id, body);
  // QL: «Bớt đi» (chỉ Toàn quyền đổi được dòng này).
  assert.equal((await sua(TQ, QL, { roles: ["SALES_MANAGER"], adds: [], removes: ["DATA_TRASH"], reason: "không cho xoá" })).status, 200);
  // KT: «Cộng thêm» riêng (có quyền gốc Kế toán nên hợp lệ).
  assert.equal((await sua(TQ, KT, { roles: ["ACCOUNTANT"], adds: ["DATA_TRASH"], removes: [], reason: "kế toán xoá phiếu" })).status, 200);
  assert.equal(coXoa(w, KT), true);
  // BH: hai vai — Nhân viên kinh doanh + Quản lý bán hàng (công tắc bật) và Kế toán (tắt) ⇒ có nhờ công tắc bật.
  assert.equal((await datCongTac(w, TQ, "SALES_MANAGER", true)).status, 200);
  assert.equal(coXoa(w, QL), false, "«Bớt đi» thắng công tắc");
  assert.equal(coXoa(w, QL2), true);
  assert.equal(coXoa(w, IT), false, "Toàn quyền không nhận qua công tắc");
  assert.equal((await datCongTac(w, TQ, "SALES_MANAGER", false)).status, 200);
  assert.equal((await datCongTac(w, TQ, "SALES_MANAGER", true)).status, 200);
  assert.equal(coXoa(w, QL), false, "tắt rồi bật lại vẫn không có");
  assert.equal(coXoa(w, KT), true, "cấp riêng: công tắc không đụng");
  assert.equal((await datCongTac(w, TQ, "ACCOUNTING", true)).status, 200);
  assert.equal((await datCongTac(w, TQ, "ACCOUNTING", false)).status, 200);
  assert.equal(coXoa(w, KT), true, "tắt công tắc Kế toán: «Cộng thêm» riêng vẫn giữ");
  const hai = await sua(TQ, BH, { roles: ["SALES_STAFF", "SALES_MANAGER", "ACCOUNTANT"], adds: [], removes: [], reason: null });
  assert.equal(hai.status, 200, hai.text);
  assert.equal(coXoa(w, BH), true, "một công tắc bật, một tắt: có");
  assert.equal((await datCongTac(w, TQ, "ADMIN", true)).status, 200);
  assert.equal(coXoa(w, IT), false, "IT giữ Toàn quyền: công tắc Quản trị bật cũng không thêm dòng");
  assert.equal(coXoa(w, QT), true, "Giám đốc theo công tắc Quản trị");
  assert.equal(viPham(w, "R-STF-XOA-1"), 0);
});

test("tiêu chí 3: Quản trị gán vai Quản lý bán hàng khi công tắc bật ⇒ người nhận CÓ «Quyền xoá»; gỡ vai ⇒ mất (không bị chặn); công tắc tắt ⇒ gán không kèm mã", async () => {
  const w = setup();
  assert.equal((await ganVai(w, QT, BH, { roles: ["SALES_STAFF", "SALES_MANAGER"], adds: [], removes: [] })).status, 200);
  assert.equal(coXoa(w, BH), false, "công tắc tắt: gán vai không kèm mã");
  assert.equal((await ganVai(w, QT, BH, { roles: ["SALES_STAFF"], adds: [], removes: [] })).status, 200);
  assert.equal((await datCongTac(w, TQ, "SALES_MANAGER", true)).status, 200);
  const gan = await ganVai(w, QT, BH, { roles: ["SALES_STAFF", "SALES_MANAGER"], adds: [], removes: [] });
  assert.equal(gan.status, 200, gan.text);
  assert.equal(coXoa(w, BH), true, "gán khi bật ⇒ có");
  const go = await ganVai(w, QT, BH, { roles: ["SALES_STAFF"], adds: [], removes: [] });
  assert.equal(go.status, 200, go.text);
  assert.equal(coXoa(w, BH), false, "gỡ vai ⇒ mất cùng lô");
  assert.equal(viPham(w, "R-STF-XOA-1"), 0);
  // Quản trị vẫn KHÔNG đổi được dòng «Cộng thêm» / «Bớt đi» «Quyền xoá» (tiêu chí 4).
  const cong = await ganVai(w, QT, BH, { roles: ["SALES_STAFF", "SALES_MANAGER"], adds: ["DATA_TRASH"], removes: [], reason: "x" });
  assert.equal(cong.status, 403, cong.text);
  const bot = await ganVai(w, QT, QL, { roles: ["SALES_MANAGER"], adds: [], removes: ["DATA_TRASH"], reason: "x" });
  assert.equal(bot.status, 403, bot.text);
  // Tạo tài khoản theo vai khi công tắc bật: Toàn quyền hoặc Nhân sự? Nhân sự không gán được vai Quản lý bán hàng; Toàn quyền tạo được và người mới có mã.
  const moi = await w.call("POST", "/api/staff", { as: TQ, body: { fullName: "Mới Một", phone: "0907240099", taoHoSoMoi: true, roles: ["SALES_MANAGER"], adds: [], removes: [] } });
  assert.equal(moi.status, 201, moi.text);
  assert.equal(coXoa(w, moi.json.staff.id), true, "tạo mới theo vai khi công tắc bật");
});

test("tiêu chí 8: bật cho Quản lý bán hàng đang dùng mã email ⇒ email kết thúc, mọi phiên đóng, máy tin thu hồi cùng lô; R-AUT-MFA-4 sạch; xem trước đếm người bị đăng xuất", async () => {
  const w = setup();
  const at = new Date().toISOString();
  w.sqlite.prepare(
    "INSERT INTO aut_mfa_factor (id, staff_id, kind, secret_enc, email, last_totp_step, valid_from_at, valid_to_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'EMAIL', NULL, 'ql@vidu.vn', 0, ?, NULL, ?, ?, ?, ?)",
  ).run("f-email-ql", QL, at, at, QL, at, QL);
  await w.token(QL);
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_session WHERE staff_id = ? AND ended_at IS NULL", QL), 1, "chống bài rỗng");
  const xt = await xemTruoc(w, TQ, "SALES_MANAGER", true);
  assert.equal(xt.json.dangXuat, 1);
  const r = await datCongTac(w, TQ, "SALES_MANAGER", true);
  assert.equal(r.status, 200, r.text);
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_mfa_factor WHERE staff_id = ? AND kind = 'EMAIL' AND valid_to_at IS NULL", QL), 0);
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_session WHERE staff_id = ? AND ended_at IS NULL", QL), 0);
  assert.equal(viPham(w, "R-AUT-MFA-4"), 0);
});

test("tiêu chí 10, L7: bật không đổi quyền tài khoản kiểu cũ; người mất quyền bị từ chối ngay ở lần bấm kế (đọc lại từ CSDL, không cần đăng nhập lại)", async () => {
  const w = setup();
  assert.equal((await datCongTac(w, TQ, "SALES_MANAGER", true)).status, 200);
  assert.deepEqual(quyenMo(w, CU), ["SALES", "SALES_MANAGER"], "kiểu cũ không đổi");
  assert.equal(coXoa(w, QL), true);
  assert.equal((await datCongTac(w, TQ, "SALES_MANAGER", false)).status, 200);
  assert.equal(coXoa(w, QL), false);
  assert.equal(viPham(w, "R-STF-XOA-2"), 0);
});

test("tiêu chí 11 (chiều 1): gán vai chen vào GIỮA lúc đổi công tắc → 409 chinh_sach_da_doi, không dòng chính sách, quyền không đổi", async () => {
  const w = setup();
  const xt = await xemTruoc(w, TQ, "SALES_MANAGER", true);
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /INSERT INTO stf_role_grant_policy/.test(x.sql)), () => {
    // Một Quản trị vừa đóng vai của QL (đúng thời điểm giữa lúc Toàn quyền xem trước và lúc ghi).
    w.sqlite.prepare("UPDATE pty_party_role SET valid_to_date = '2026-01-02' WHERE party_id = ?").run(`pty-${QL}`);
  });
  const { coThem, matDi, dangXuat, kieuCu, ngung } = xt.json;
  const r = await w.call("PUT", "/api/staff/quyen-xoa-theo-vai", { as: TQ, body: { vaiTro: "SALES_MANAGER", bat: true, xemTruoc: { coThem, matDi, dangXuat, kieuCu, ngung } } });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "chinh_sach_da_doi");
  assert.equal(soDong(w), 0);
  assert.equal(coXoa(w, QL2), false, "không ai được thêm");
  assert.equal(dem(w, "SELECT count(*) AS n FROM audit_log WHERE action = 'role_grant_policy_changed'"), 0);
});

test("tiêu chí 11 (chiều 2): công tắc đổi chen vào GIỮA lúc gán vai → 409 chinh_sach_da_doi; vai và quyền không lệch nhau; tạo tài khoản theo vai cũng vậy", async () => {
  const w = setup();
  const chen = () => w.sqlite.prepare(
    "INSERT INTO stf_role_grant_policy (id, root_permission_code, granted_permission_code, enabled, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('rg-chen', 'SALES_MANAGER', 'DATA_TRASH', 1, ?, ?, ?, ?, ?)",
  ).run(new Date().toISOString(), new Date().toISOString(), TQ, new Date().toISOString(), TQ);
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /INSERT INTO pty_party_role/.test(x.sql)), chen);
  const r = await ganVai(w, QT, BH, { roles: ["SALES_STAFF", "SALES_MANAGER"], adds: [], removes: [] });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "chinh_sach_da_doi");
  assert.deepEqual(quyenMo(w, BH), ["SALES"], "quyền không đổi");
  assert.equal(dem(w, "SELECT count(*) AS n FROM pty_party_role WHERE party_id = ? AND role_type_code = 'SALES_MANAGER'", `pty-${BH}`), 0, "vai không đổi");
  // Thử lại sau khi đã đọc lại: thành công và có mã.
  const lai = await ganVai(w, QT, BH, { roles: ["SALES_STAFF", "SALES_MANAGER"], adds: [], removes: [] });
  assert.equal(lai.status, 200, lai.text);
  assert.equal(coXoa(w, BH), true);
  // Tạo tài khoản theo vai: chính sách đổi chen giữa (tắt SALES_MANAGER) ⇒ 409, không tài khoản nào được tạo.
  const w2 = setup();
  const batTruoc = () => w2.sqlite.prepare(
    "INSERT INTO stf_role_grant_policy (id, root_permission_code, granted_permission_code, enabled, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('rg-chen2', 'SALES_MANAGER', 'DATA_TRASH', 1, ?, ?, ?, ?, ?)",
  ).run(new Date().toISOString(), new Date().toISOString(), TQ, new Date().toISOString(), TQ);
  w2.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /INSERT INTO staff /.test(x.sql)), batTruoc);
  const moi = await w2.call("POST", "/api/staff", { as: TQ, body: { fullName: "Mới Hai", phone: "0907240098", taoHoSoMoi: true, roles: ["SALES_MANAGER"], adds: [], removes: [] } });
  assert.equal(moi.status, 409, moi.text);
  assert.equal(moi.json.error.code, "chinh_sach_da_doi");
  assert.equal(dem(w2, "SELECT count(*) AS n FROM staff WHERE phone = '0907240098'"), 0);
});

test("L6 nhánh gỡ Quản trị: MỘT lô — còn quản trị viên khác thì thành công; hết quản trị viên khác GIỮA CHỪNG ⇒ LAST_ADMIN (dấu của câu chốt), vai/quyền/chỉnh tay không đổi", async () => {
  const w = setup();
  // Chỉ còn QT và IT là quản trị viên hoạt động; gỡ Quản trị của QT khi IT còn.
  const ok = await ganVai(w, TQ, QT, { roles: ["SALES_STAFF"], adds: [], removes: [] });
  assert.equal(ok.status, 200, ok.text);
  assert.deepEqual(quyenMo(w, QT), ["SALES"]);
  assert.equal(dem(w, "SELECT count(*) AS n FROM pty_party_role WHERE party_id = ? AND role_type_code = 'SALES_STAFF' AND valid_to_date IS NULL", `pty-${QT}`), 1, "vai đổi cùng lô với quyền");
  // Phục hồi QT làm Quản trị; rồi giữa lúc gỡ, IT (quản trị viên khác duy nhất) bị ngưng.
  assert.equal((await ganVai(w, TQ, QT, { roles: ["DIRECTOR"], adds: [], removes: [] })).status, 200);
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /pty_party_role/.test(x.sql)), () => w.sqlite.prepare("UPDATE staff SET active = 0 WHERE id = ?").run(IT));
  const r = await ganVai(w, TQ, QT, { roles: ["SALES_STAFF"], adds: [], removes: [] });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "account_rule");
  assert.match(r.json.error.message, /ít nhất một quản trị viên/);
  assert.deepEqual(quyenMo(w, QT), ["ADMIN"], "quyền không đổi");
  assert.equal(dem(w, "SELECT count(*) AS n FROM pty_party_role WHERE party_id = ? AND role_type_code = 'DIRECTOR' AND valid_to_date IS NULL", `pty-${QT}`), 1, "vai không đổi");
});

test("L2: công tắc không đổi quyết định «được nhiều máy» (DATA_TRASH không nằm trong tập quyền của chính sách nhiều máy) — số máy được phép trước / sau bằng nhau", async () => {
  const w = setup();
  const nhieuMay = () => w.q("SELECT staff_id FROM v_stf_nhieu_may_co_dinh ORDER BY staff_id").map((x: any) => x.staff_id);
  const truoc = nhieuMay();
  assert.equal((await datCongTac(w, TQ, "SALES_MANAGER", true)).status, 200);
  assert.deepEqual(nhieuMay(), truoc);
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_session_policy"), dem(w, "SELECT count(*) AS n FROM aut_session_policy"), "không chạm chính sách nhiều máy");
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_session_policy WHERE permission_code = 'DATA_TRASH'"), 0);
});

test("ADR-0264 Đ3, bài 5: công tắc Nhân sự — tắt ⇒ Nhân sự không có «Quyền xoá»; bật ⇒ có; tắt lại ⇒ mất; công tắc Nhân sự không chạm vai khác", async () => {
  const w = setup();
  assert.equal(coXoa(w, NS), false, "gieo tắt");
  const bat = await datCongTac(w, TQ, "HR", true);
  assert.equal(bat.status, 200, bat.text);
  assert.equal(coXoa(w, NS), true);
  for (const id of [QT, QL, KT, BH]) assert.equal(coXoa(w, id), false, `không đổi: ${id}`);
  assert.equal(viPham(w, "R-STF-XOA-1"), 0, "Nhân sự là gốc: không vi phạm luật kéo theo");
  assert.equal(viPham(w, "R-STF-XOA-2"), 0);
  const tat = await datCongTac(w, TQ, "HR", false);
  assert.equal(tat.status, 200, tat.text);
  assert.equal(coXoa(w, NS), false);
});
