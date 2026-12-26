// ADR-0238 Phần 2, Task 3 — lệnh «Xoá» và «Khôi phục» HỒ SƠ và TÀI KHOẢN qua ROUTE THẬT (khung tests/audit/harness.mjs — router + mọi module trên SQLite dựng từ migrations).
// Kế hoạch docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-2-ho-so-tai-khoan.md: tiêu chí 1, 5, 7, 8, 12 của ADR-0238 cho hồ sơ và tài khoản; năm ca «Trọng tâm soát»; lý do Xoá không bắt
// buộc (reason NULL), lý do có SĐT ⇒ 400 không dòng nào; Khôi phục bắt buộc lý do; mọi luật mức fail của scripts/audit-checks.mjs bằng 0 trước / sau xoá / sau khôi phục; bảy route công khai
// của auth với tài khoản đã xoá trả GIỐNG HỆT tài khoản ngưng; không tin nào sinh ra từ lệnh Xoá; khôi phục tính lại «Quyền xoá» theo công tắc HIỆN HÀNH (ADR-0240 L1, ruling 9).
// Khuôn: src/thung-rac-don.test.ts (Phần 1). Tên, số điện thoại, email ở đây là dữ liệu GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { SECRET, seedStaff, world } from "../tests/audit/harness.mjs";
import { A, ACC, ADM, B, PARTNER, SUP, inDays, lap, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { hashPin } from "./modules/staff/password.ts";
import { CAU_DA_XOA, CHU_KHONG_NEU_LY_DO } from "./shared/thung-rac.ts";
import { CAU_NGOAI_PHAM_VI_THEO_LOAI, CAU_TU_CHOI_XOA } from "./shared/quyen-xoa.ts";
import { CAU_CHUA_KIEM_XOA, CAU_VUONG_XOA, CHU_HO_SO_DA_XOA, MA_CON_VUONG } from "./shared/thung-rac-ho-so.ts";

interface Check { code: string; sql: string; level: string; mode?: "rows"; dem?: (rows: unknown[]) => number }
const { CHECKS, demViPham } = (await import(new URL("../scripts/audit-checks.mjs", import.meta.url).href)) as { CHECKS: Check[]; demViPham: (c: Check, rows: unknown[]) => number };

const QT = "0e238330-0000-4000-8000-000000000001"; // Quản trị + Quyền xoá
const KT = "0e238330-0000-4000-8000-000000000002"; // Kế toán + Quyền xoá
const QL = "0e238330-0000-4000-8000-000000000003"; // Quản lý bán hàng + Quyền xoá (cấp riêng)
const KHOA = Buffer.alloc(32, 7).toString("base64");
const AT = "2026-11-01T00:00:00.000Z";
const PIN = "135790";
const LY_DO_KP = "Xoá nhầm, lấy lại";

/** Thế giới thử: nhân viên mẫu của Phần 1 (src/thung-rac-don.test.ts) — không tài khoản lai kiểu cũ (vi phạm fail R-LC-1c có sẵn) — cộng ba người có «Quyền xoá». */
function setup(tuyChon: Record<string, unknown> = {}) {
  const w = world(tuyChon);
  seedStaff(w.sqlite, { id: A, phone: "0900000001", name: "An", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: B, phone: "0900000002", name: "Bình", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: ACC, phone: "0900000005", name: "Kế toán", perms: ["ACCOUNTING"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: PARTNER, phone: "0900000008", name: "Đối tác", perms: ["PARTNER"] });
  w.sqlite.exec("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZB1', 'Tour thường', 'perPax', 300000, 1, '2026-01-01', '2026-01-01')");
  w.env.MFA_ENCRYPTION_KEY = KHOA;
  w.env.FEEDBACK_MAIL_FROM = "no-reply@tourdao.vn";
  w.env.EMAIL = { send: async () => {} };
  seedStaff(w.sqlite, { id: QT, phone: "0907238331", name: "Quản Trị Xoá", perms: ["ADMIN", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: KT, phone: "0907238332", name: "Kế Toán Xoá", perms: ["ACCOUNTING", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: QL, phone: "0907238333", name: "Quản Lý Xoá", perms: ["SALES", "SALES_MANAGER", "DATA_TRASH"], vai: "SALES_MANAGER" });
  // ADR-0240 (R-STF-XOA-2): tài khoản có vai giữ «Quyền xoá» khi công tắc tắt phải có dòng «Cộng thêm» — đúng hình dữ liệu thật.
  w.sqlite.prepare("INSERT INTO stf_permission_adjustment (id, staff_id, permission_type_code, direction, reason, valid_from_at, created_at, updated_at) VALUES ('adj-ql-xoa-hs', ?, 'DATA_TRASH', 'ADD', 'cấp riêng', ?, ?, ?)").run(QL, AT, AT, AT);
  return w;
}
type W = ReturnType<typeof setup>;

const pid = (n: number): string => `0e238333-0000-4000-8000-${String(n).padStart(12, "0")}`;
const sid = (n: number): string => `0e238334-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** Hồ sơ cá nhân không tài khoản: vai Khách, một liên hệ SĐT, một email. */
function hoSo(w: W, id: string, ten = "Khách Xoá Thử"): string {
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', ?, 1, ?, ?)").run(id, ten, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, ten, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'CUSTOMER', '2026-01-01', ?, ?)").run(`r-${id}`, id, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, updated_at) VALUES (?, ?, 'PHONE', '0652 846 001', '0652846001', 1, '2026-01-01', ?, ?)").run(`c-${id}`, id, AT, AT);
  return id;
}
const than = (lyDo: unknown) => (lyDo === undefined ? {} : { lyDo });
const xoaHs = (w: W, as: string, id: string, lyDo?: unknown) => w.call("POST", `/api/parties/${id}/xoa`, { as, body: than(lyDo) });
const kpHs = (w: W, as: string, id: string, lyDo: unknown) => w.call("POST", `/api/parties/${id}/khoi-phuc`, { as, body: than(lyDo) });
const xoaTk = (w: W, as: string, id: string, lyDo?: unknown) => w.call("POST", `/api/staff/${id}/xoa`, { as, body: than(lyDo) });
const kpTk = (w: W, as: string, id: string, lyDo: unknown) => w.call("POST", `/api/staff/${id}/khoi-phuc`, { as, body: than(lyDo) });
const dem = (w: W, sql: string, ...a: unknown[]): number => Number((w.q(sql, ...a)[0] as { n: number }).n);
const ma = (r: { json: any }) => r.json?.error?.code;
const dongMoHs = (w: W, id: string) => (w.q("SELECT nguon, reason, deleted_by FROM pty_party_trash WHERE party_id = ? AND restored_at IS NULL", id) as { nguon: string; reason: string | null; deleted_by: string }[]).map((x) => ({ ...x }));
const dongMoTk = (w: W, id: string) => (w.q("SELECT reason, deleted_by FROM stf_staff_trash WHERE staff_id = ? AND restored_at IS NULL", id) as { reason: string | null; deleted_by: string }[]).map((x) => ({ ...x }));
const nhatKy = (w: W, action: string, id: string) =>
  (w.q("SELECT staff_id, target_type, target_id, detail FROM audit_log WHERE action = ? AND target_id = ?", action, id) as { staff_id: string; target_type: string; target_id: string; detail: string }[]).map((x) => ({ ...x }));
const active = (w: W, id: string): number => (w.q("SELECT active FROM staff WHERE id = ?", id)[0] as { active: number }).active;
/** Mọi luật mức fail của scripts/audit-checks.mjs: tổng vi phạm và luật nào. */
function kiemDuLieu(w: W): { fail: number; loi: string[] } {
  let fail = 0;
  const loi: string[] = [];
  for (const c of CHECKS) {
    if (c.level !== "fail") continue;
    const n = demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all());
    fail += n;
    if (n > 0) loi.push(`${c.code}: ${n}`);
  }
  return { fail, loi };
}
const viPham = (w: W, code: string): number => {
  const c = CHECKS.find((x) => x.code === code)!;
  return demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all());
};
/** Mọi dòng của các bảng nội dung hồ sơ (chụp để so «y nguyên»). */
const chupHoSo = (w: W, p: string) => ({
  party: w.q("SELECT * FROM pty_party WHERE id = ?", p),
  person: w.q("SELECT * FROM pty_person WHERE party_id = ?", p),
  lienHe: w.q("SELECT * FROM pty_contact_point WHERE party_id = ? ORDER BY id", p),
  vai: w.q("SELECT * FROM pty_party_role WHERE party_id = ? ORDER BY id", p),
});

// =================================================================================================================================================
// HỒ SƠ không gắn tài khoản
// =================================================================================================================================================

test("hồ sơ — tiêu chí 1, 5, 12: không mã → 403 khong_co_quyen_xoa; Kế toán / Quản lý bán hàng / Quản trị có mã → xoá được; reason NULL khi không nêu; nhật ký có mã, không tên; người xoá không tự khôi phục; trang Thùng rác chỉ Toàn quyền", async () => {
  const w = setup();
  const k = hoSo(w, pid(1), "Khách Zq9 Xoá");
  for (const as of [ADM, ACC, A]) {
    const r = await xoaHs(w, as, k);
    assert.equal(r.status, 403, `${as}: ${r.text}`);
    assert.equal(ma(r), "khong_co_quyen_xoa");
    assert.equal(r.json.error.message, CAU_TU_CHOI_XOA.khong_co_quyen_xoa);
  }
  assert.equal((await xoaHs(w, PARTNER, k)).status, 403, "Đối tác không qua cổng văn phòng");
  assert.equal((await xoaHs(w, KT, "khong-phai-ma")).status, 404);
  assert.equal((await xoaHs(w, KT, pid(99))).status, 404, "mã đúng dạng mà không có hồ sơ ⇒ 404 TRƯỚC câu hỏi điều kiện");
  assert.deepEqual(dongMoHs(w, k), [], "mọi lần bị từ chối không ghi dòng Thùng rác");

  const r = await xoaHs(w, KT, k); // không gửi lý do
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { ok: true });
  assert.deepEqual(dongMoHs(w, k), [{ nguon: "HO_SO", reason: null, deleted_by: KT }], "reason NULL khi không nêu lý do");
  const nk = nhatKy(w, "party_trashed", k);
  assert.deepEqual(nk, [{ staff_id: KT, target_type: "party", target_id: k, detail: CHU_KHONG_NEU_LY_DO }], "nhật ký: mã hồ sơ, «Không nêu lý do», không tên");
  assert.equal(JSON.stringify(nk).includes("Zq9"), false);
  assert.equal((w.q("SELECT active FROM v_pty_party_label WHERE id = ?", k)[0] as { active: number }).active, 0, "nhãn hồ sơ đã xoá ⇒ ngưng");

  const lan2 = await xoaHs(w, QL, k);
  assert.equal(lan2.status, 409, lan2.text);
  assert.deepEqual(lan2.json, { error: { code: "da_xoa", message: CAU_DA_XOA } });

  // Tiêu chí 12: người có mã (không phải Toàn quyền) không tự khôi phục.
  for (const as of [KT, QT]) assert.equal((await kpHs(w, as, k, LY_DO_KP)).status, 403, as);
  assert.equal(dongMoHs(w, k).length, 1);

  // Tiêu chí 5: Toàn quyền thấy ở «Thùng rác» (ai, lúc nào, lý do); router không bắt «thung-rac» làm :id; ghế khác 403.
  const tr = await w.call("GET", "/api/parties/thung-rac", { as: SUP });
  assert.equal(tr.status, 200, tr.text);
  assert.equal(tr.json.hoSo.length, 1);
  const dong = tr.json.hoSo[0];
  assert.deepEqual({ ...dong, xoaLuc: typeof dong.xoaLuc }, { id: k, tenHienThi: "Khách Zq9 Xoá", loai: "PERSON", nguoiXoa: "Kế Toán Xoá", xoaLuc: "string", lyDo: null });
  assert.equal(tr.text.includes("0652"), false, "không số điện thoại");
  for (const as of [KT, A]) assert.equal((await w.call("GET", "/api/parties/thung-rac", { as })).status, 403, as);
  for (const as of [QT, ADM]) assert.equal((await w.call("GET", "/api/parties/thung-rac", { as })).status, 200, `${as}: Quản trị xem để «Xoá hẳn» (ADR-0291)`);

  // Khôi phục: bắt buộc lý do; được thì đóng dòng, nhật ký mang lý do; lần hai 409.
  for (const lyDo of [undefined, "", "ab", "Khách gọi 0905123456 nhờ"]) {
    const loi = await kpHs(w, SUP, k, lyDo);
    assert.equal(loi.status, 400, `${JSON.stringify(lyDo)}: ${loi.text}`);
    assert.equal(ma(loi), "ly_do");
  }
  assert.equal(dongMoHs(w, k).length, 1, "khôi phục bị từ chối không đổi gì");
  const kp = await kpHs(w, SUP, k, LY_DO_KP);
  assert.equal(kp.status, 200, kp.text);
  assert.deepEqual(dongMoHs(w, k), []);
  assert.deepEqual(nhatKy(w, "party_restored", k).map((x) => x.detail), [LY_DO_KP]);
  assert.equal((w.q("SELECT active FROM v_pty_party_label WHERE id = ?", k)[0] as { active: number }).active, 1);
  const kp2 = await kpHs(w, SUP, k, LY_DO_KP);
  assert.equal(kp2.status, 409, kp2.text);
  assert.equal(ma(kp2), "khong_o_thung_rac");

  // Quản lý bán hàng và Quản trị có mã cũng xoá được hồ sơ không gắn tài khoản (bảng Đ3).
  for (const [as, n] of [[QL, 2], [QT, 3]] as const) {
    const h = hoSo(w, pid(n));
    assert.equal((await xoaHs(w, as, h, "Nhập trùng")).status, 200, as);
    assert.deepEqual(dongMoHs(w, h), [{ nguon: "HO_SO", reason: "Nhập trùng", deleted_by: as }]);
  }
});

test("hồ sơ — tiêu chí 7: không dòng nào của hồ sơ đổi khi xoá / khôi phục; mọi luật mức fail bằng 0 trước / sau xoá / sau khôi phục", async () => {
  const w = setup();
  const k = hoSo(w, pid(1));
  const truoc = chupHoSo(w, k);
  const k0 = kiemDuLieu(w);
  assert.equal(k0.fail, 0, `trước khi xoá: ${k0.loi.join("; ")}`);
  assert.equal((await xoaHs(w, QT, k, "Hồ sơ nhập trùng")).status, 200);
  assert.deepEqual(chupHoSo(w, k), truoc, "xoá không sửa dòng nào của hồ sơ");
  const k1 = kiemDuLieu(w);
  assert.equal(k1.fail, 0, `sau khi xoá: ${k1.loi.join("; ")}`);
  assert.equal((await kpHs(w, SUP, k, LY_DO_KP)).status, 200);
  assert.deepEqual(chupHoSo(w, k), truoc, "khôi phục: hồ sơ y nguyên");
  const k2 = kiemDuLieu(w);
  assert.equal(k2.fail, 0, `sau khi khôi phục: ${k2.loi.join("; ")}`);
});

test("hồ sơ — mở thẳng (đợt sửa cuối Task 7b mục 16; ADR-0238 Đ1, Đ6; khuôn DTO đơn của Phần 1): Toàn quyền mở hồ sơ đã xoá (cả hồ sơ phụ của nó) nhận PartyResponse kèm daXoa: true; hồ sơ còn sống / sau khôi phục không có khoá daXoa; ghế khác 410", async () => {
  const w = setup();
  const x = hoSo(w, pid(61), "Khách Mở Thẳng");
  const phu = hoSo(w, pid(62), "Khách Phụ Mở Thẳng");
  assert.equal((await w.call("POST", `/api/parties/${phu}/merge`, { as: ADM, body: { intoPartyId: x, xacNhan: "Khách Phụ Mở Thẳng" } })).status, 200, "gộp");
  const mo = (as: string, id: string) => w.call("GET", `/api/parties/${id}`, { as });
  const song = await mo(SUP, x);
  assert.equal(song.status, 200, song.text);
  assert.equal("daXoa" in song.json, false, "hồ sơ còn sống: không khoá daXoa");
  assert.equal((await xoaHs(w, QT, x)).status, 200);
  for (const id of [x, phu]) {
    const r = await mo(SUP, id);
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.daXoa, true, `${id}: Toàn quyền mở thẳng hồ sơ đã xoá ⇒ daXoa: true`);
    assert.equal(r.json.party.id, id);
    assert.equal((await mo(ADM, id)).status, 410, "ghế khác 410 (không đổi)");
  }
  assert.equal((await kpHs(w, SUP, x, LY_DO_KP)).status, 200, "khôi phục");
  assert.equal("daXoa" in (await mo(SUP, x)).json, false, "sau khôi phục: không khoá daXoa");
});

test("hồ sơ — tiêu chí 8 và trạng thái của chính hồ sơ: công ty chủ → 409 la_cong_ty_chu; hồ sơ gắn tài khoản → 409 dẫn sang tài khoản; hồ sơ đã gộp → 409 ho_so_da_gop; không dòng nào", async () => {
  const w = setup();
  const congTy = (w.q("SELECT party_id FROM v_pty_owner_company")[0] as { party_id: string }).party_id;
  const chinh = hoSo(w, pid(1), "Hồ Sơ Chính");
  const phu = hoSo(w, pid(2), "Hồ Sơ Phụ");
  w.sqlite.prepare("UPDATE pty_party SET active = 0, merged_into_id = ?, merged_at = ? WHERE id = ?").run(chinh, AT, phu);
  for (const [id, mong] of [[congTy, "la_cong_ty_chu"], [`pty-${B}`, "ho_so_gan_tai_khoan"], [phu, "ho_so_da_gop"]] as const) {
    const r = await xoaHs(w, SUP, id);
    assert.equal(r.status, 409, `${mong}: ${r.text}`);
    assert.equal(ma(r), mong);
    assert.equal(r.json.error.message, CAU_TU_CHOI_XOA[mong]);
  }
  assert.equal(dem(w, "SELECT count(*) AS n FROM pty_party_trash"), 0);
  assert.equal(dem(w, "SELECT count(*) AS n FROM audit_log WHERE action = 'party_trashed'"), 0);
});

test("hồ sơ — lý do: có số điện thoại / email → 400 ly_do, không dòng Thùng rác, không nhật ký; có chữ → lưu bản đã cắt trắng (cả cột reason lẫn nhật ký)", async () => {
  const w = setup();
  const k = hoSo(w, pid(1));
  for (const lyDo of ["Khách gọi 0905123456", "mail khach@example.com", 12]) {
    const r = await xoaHs(w, QT, k, lyDo);
    assert.equal(r.status, 400, `${lyDo}: ${r.text}`);
    assert.equal(ma(r), "ly_do");
  }
  assert.equal(dem(w, "SELECT count(*) AS n FROM pty_party_trash"), 0);
  assert.equal(dem(w, "SELECT count(*) AS n FROM audit_log WHERE action = 'party_trashed'"), 0);
  assert.equal((await xoaHs(w, QT, k, "  Nhập trùng hồ sơ  ")).status, 200);
  assert.equal(dongMoHs(w, k)[0]!.reason, "Nhập trùng hồ sơ");
  assert.equal(nhatKy(w, "party_trashed", k)[0]!.detail, "Nhập trùng hồ sơ");
});

test("hồ sơ — còn vướng: là bên đặt của một đơn chưa xoá → 409 con_vuong nói rõ số đơn và màn; quan hệ mở chen GIỮA lúc kiểm và lúc ghi → câu gác làm cả lô lui, 409 nói đúng điều mới", async () => {
  const w = setup();
  const k = hoSo(w, pid(1));
  await lap(w, A, [svc("ZB1", inDays(3))], { bookerPartyId: k });
  const r = await xoaHs(w, QT, k);
  assert.equal(r.status, 409, r.text);
  assert.equal(ma(r), MA_CON_VUONG);
  assert.equal(r.json.error.message, CAU_VUONG_XOA.don_chua_xoa(1));
  assert.deepEqual(r.json.vuong.map((v: { ma: string }) => v.ma), ["don_chua_xoa"]);
  assert.deepEqual(dongMoHs(w, k), []);

  const k2 = hoSo(w, pid(2));
  const khac = hoSo(w, pid(3), "Hồ Sơ Còn Sống");
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /INSERT INTO pty_party_trash/.test(x.sql)), () => {
    w.sqlite.prepare("INSERT INTO pty_party_relationship (id, from_party_id, to_party_id, relationship_type_code, valid_from_date, created_at, updated_at) VALUES ('qh-chen', ?, ?, 'CONTACT_OF', '2026-01-01', ?, ?)").run(k2, khac, AT, AT);
  });
  const dua = await xoaHs(w, QT, k2);
  assert.equal(dua.status, 409, dua.text);
  assert.equal(ma(dua), MA_CON_VUONG);
  assert.deepEqual(dua.json.vuong.map((v: { ma: string }) => v.ma), ["quan_he_mo"]);
  assert.deepEqual(dongMoHs(w, k2), [], "cả lô lui");
  assert.equal(dem(w, "SELECT count(*) AS n FROM audit_log WHERE action = 'party_trashed'"), 0);
});

test("hồ sơ — có tài khoản được tạo trên hồ sơ GIỮA lúc kiểm và lúc ghi ⇒ câu gác của staff làm cả lô lui, 409 ho_so_gan_tai_khoan (không để hồ sơ «HO_SO» của một tài khoản còn sống)", async () => {
  const w = setup();
  const k = hoSo(w, pid(1));
  const TK_MOI = sid(51);
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /INSERT INTO pty_party_trash/.test(x.sql)), () => {
    w.sqlite.prepare("INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES (?, '', '0907238451', 'x', 'sales', 1, ?, ?)").run(TK_MOI, AT, k);
  });
  const r = await xoaHs(w, QT, k);
  assert.equal(r.status, 409, r.text);
  assert.equal(ma(r), "ho_so_gan_tai_khoan");
  assert.equal(r.json.error.message, CAU_TU_CHOI_XOA.ho_so_gan_tai_khoan);
  assert.deepEqual(dongMoHs(w, k), [], "cả lô lui");
  assert.equal(dem(w, "SELECT count(*) AS n FROM audit_log WHERE action = 'party_trashed'"), 0);
  // Tài khoản đó vẫn xoá được bằng lệnh của tài khoản (không vướng dòng «HO_SO» mồ côi).
  assert.equal((await xoaTk(w, SUP, TK_MOI)).status, 200);
});

test("hồ sơ — không kiểm được điều kiện (hàm tiêm ném lỗi) → 503, không ghi gì", async () => {
  for (const ten of ["vuongXoaHoSo", "cauGacXoaHoSo", "cauGacHoSoChuaCoTaiKhoan"]) {
    const w = setup({ tiemNemLoi: ten });
    const k = hoSo(w, pid(1));
    const r = await xoaHs(w, QT, k);
    assert.equal(r.status, 503, `${ten}: ${r.text}`);
    assert.equal(r.json.error.message, CAU_CHUA_KIEM_XOA);
    assert.deepEqual(dongMoHs(w, k), []);
  }
});

// Soát Task 3 (nhỏ 5 — đóng ở Task 5 Bước 3): trang «Dữ liệu đã xoá» khối Hồ sơ đổi mã người xoá ra tên qua ctx.nhanNhanVien; hàm thiếu tiêm / lỗi (null) ⇒ 503 như nguyên tắc «hàm ctx
// thiếu thì không đoán», không để cột «người xoá» rỗng lặng lẽ. Có tiêm ⇒ 200, người xoá có tên.
test("trang Thùng rác khối Hồ sơ: không đổi được mã người xoá ra tên (nhanNhanVien thiếu tiêm) ⇒ 503; có tiêm ⇒ 200 kèm tên người xoá", async () => {
  for (const [khongTiemNhan, mong] of [[true, 503], [false, 200]] as const) {
    const w = setup(khongTiemNhan ? { khongTiemNhan } : {});
    assert.equal((await xoaHs(w, QT, hoSo(w, pid(1)))).status, 200);
    const r = await w.call("GET", "/api/parties/thung-rac", { as: SUP });
    assert.equal(r.status, mong, r.text);
    if (mong === 503) assert.equal(r.json.error.code, "unavailable");
    else assert.deepEqual(r.json.hoSo.map((x: { nguoiXoa: string }) => x.nguoiXoa), ["Quản Trị Xoá"]);
  }
});

// =================================================================================================================================================
// TÀI KHOẢN (cùng hồ sơ gắn kèm)
// =================================================================================================================================================

test("tài khoản — tiêu chí 1, 8, 12: không mã → 403; Kế toán / Quản lý bán hàng có mã → 403 ngoai_pham_vi (câu của tài khoản); quyền tiền, cấp trên → 403; chính mình → 409; quản trị viên cuối → 409", async () => {
  const w = setup();
  for (const as of [ADM, ACC, A]) {
    const r = await xoaTk(w, as, B);
    assert.equal(r.status, 403, `${as}: ${r.text}`);
    assert.equal(ma(r), "khong_co_quyen_xoa");
  }
  for (const as of [KT, QL]) {
    const r = await xoaTk(w, as, B);
    assert.equal(r.status, 403, `${as}: ${r.text}`);
    assert.equal(ma(r), "ngoai_pham_vi");
    assert.equal(r.json.error.message, CAU_NGOAI_PHAM_VI_THEO_LOAI.tai_khoan, "câu «ngoài phạm vi» của tài khoản, không phải của đơn");
  }
  const tien = await xoaTk(w, QT, ACC);
  assert.equal(tien.status, 403, tien.text);
  assert.equal(ma(tien), "tai_khoan_giu_tien");
  assert.equal(ma(await xoaTk(w, QT, SUP)), "tai_khoan_cap_tren");
  for (const as of [QT, SUP]) {
    const r = await xoaTk(w, as, as);
    assert.equal(r.status, 409, r.text);
    assert.equal(ma(r), "chinh_minh");
    assert.equal(r.json.error.message, CAU_TU_CHOI_XOA.chinh_minh);
  }
  assert.equal((await xoaTk(w, QT, "khong-phai-ma")).status, 404);
  assert.equal((await xoaTk(w, QT, sid(99))).status, 404);
  assert.equal(dem(w, "SELECT count(*) AS n FROM stf_staff_trash"), 0, "mọi lần bị từ chối không ghi dòng Thùng rác");
  // Quản trị viên cuối (R-N1-5): Toàn quyền xoá ADM (còn QT) được; xoá tiếp QT (quản trị viên hoạt động cuối) ⇒ 409 nêu câu có sẵn.
  assert.equal((await xoaTk(w, SUP, ADM)).status, 200);
  const cuoi = await xoaTk(w, SUP, QT);
  assert.equal(cuoi.status, 409, cuoi.text);
  assert.equal(ma(cuoi), MA_CON_VUONG);
  assert.equal(cuoi.json.error.message, CAU_VUONG_XOA.quan_tri_cuoi(1));
  assert.equal(active(w, QT), 1);
  assert.deepEqual(dongMoTk(w, QT), []);
});

test("tài khoản — MỘT lô: hai dòng Thùng rác (tài khoản + hồ sơ «TAI_KHOAN»), tự ngưng; nhật ký staff_trashed, KHÔNG staff_suspended; hồ sơ gắn tài khoản không xoá / khôi phục riêng; trang Thùng rác khối Tài khoản chỉ Toàn quyền", async () => {
  const w = setup();
  const r = await xoaTk(w, QT, B);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { ok: true });
  assert.deepEqual(dongMoTk(w, B), [{ reason: null, deleted_by: QT }]);
  assert.deepEqual(dongMoHs(w, `pty-${B}`), [{ nguon: "TAI_KHOAN", reason: null, deleted_by: QT }]);
  assert.equal(active(w, B), 0, "tự ngưng cùng lô");
  assert.deepEqual(nhatKy(w, "staff_trashed", B), [{ staff_id: QT, target_type: "staff", target_id: B, detail: CHU_KHONG_NEU_LY_DO }]);
  assert.equal(dem(w, "SELECT count(*) AS n FROM audit_log WHERE action IN ('staff_suspended', 'party_trashed')"), 0, "không staff_suspended (tin ngưng tài khoản giữ tiền), không party_trashed");
  const lan2 = await xoaTk(w, QT, B);
  assert.equal(lan2.status, 409, lan2.text);
  assert.equal(ma(lan2), "da_xoa");
  assert.equal(ma(await xoaHs(w, QT, `pty-${B}`)), "ho_so_gan_tai_khoan", "hồ sơ gắn tài khoản chỉ xoá qua tài khoản");
  const kpRieng = await kpHs(w, SUP, `pty-${B}`, LY_DO_KP);
  assert.equal(kpRieng.status, 409, kpRieng.text);
  assert.equal(ma(kpRieng), "khoi_phuc_qua_tai_khoan");
  assert.equal(dongMoHs(w, `pty-${B}`).length, 1);
  assert.equal((await kpTk(w, QT, B, LY_DO_KP)).status, 403, "người xoá không tự khôi phục");

  const tr = await w.call("GET", "/api/staff/thung-rac", { as: SUP });
  assert.equal(tr.status, 200, tr.text);
  // hoSoId (đợt sửa cuối Task 7b mục 17; ADR-0238 Đ6 «mở được bản ghi đầy đủ»): lối mở hồ sơ của tài khoản đã xoá từ dòng tài khoản (Toàn quyền mở thẳng — ruling 8a).
  assert.deepEqual(tr.json.taiKhoan.map((x: any) => ({ ...x, xoaLuc: typeof x.xoaLuc })), [{ id: B, tenHienThi: "Bình", hoSoId: `pty-${B}`, nguoiXoa: "Quản Trị Xoá", xoaLuc: "string", lyDo: null }]);
  const moHoSo = await w.call("GET", `/api/parties/pty-${B}`, { as: SUP });
  assert.deepEqual([moHoSo.status, moHoSo.json?.daXoa, moHoSo.json?.party?.accountLinked], [200, true, true], "mở thẳng hồ sơ của tài khoản đã xoá: dải «đã xoá», khôi phục qua tài khoản");
  assert.equal(tr.text.includes("0900000002"), false, "không SĐT đăng nhập");
  for (const as of [QT, ADM]) assert.equal((await w.call("GET", "/api/staff/thung-rac", { as })).status, 403, as);
  assert.deepEqual((await w.call("GET", "/api/parties/thung-rac", { as: SUP })).json.hoSo, [], "hồ sơ của tài khoản đã xoá chỉ ở khối Tài khoản");
});

test("tài khoản — lý do: có số điện thoại → 400, không dòng nào (kể cả không ngưng); khôi phục không lý do → 400", async () => {
  const w = setup();
  const r = await xoaTk(w, QT, B, "Nghỉ việc, liên hệ 0905123456");
  assert.equal(r.status, 400, r.text);
  assert.equal(ma(r), "ly_do");
  assert.equal(dem(w, "SELECT count(*) AS n FROM stf_staff_trash"), 0);
  assert.equal(dem(w, "SELECT count(*) AS n FROM pty_party_trash"), 0);
  assert.equal(active(w, B), 1);
  assert.equal(dem(w, "SELECT count(*) AS n FROM audit_log WHERE action = 'staff_trashed'"), 0);
  assert.equal((await xoaTk(w, QT, B, "Nghỉ việc")).status, 200);
  assert.equal(dongMoTk(w, B)[0]!.reason, "Nghỉ việc");
  for (const lyDo of [undefined, "  ", "ab"]) assert.equal(ma(await kpTk(w, SUP, B, lyDo)), "ly_do", JSON.stringify(lyDo));
  assert.equal(dongMoTk(w, B).length, 1);
});

test("Trọng tâm soát 5 + tiêu chí 7: xoá rồi khôi phục tài khoản có hồ sơ ⇒ hồ sơ y nguyên, tài khoản VẪN NGƯNG (đăng nhập bị từ chối); «Kích hoạt lại» có sẵn ⇒ đăng nhập được; mọi luật fail = 0 ở ba mốc", async () => {
  const w = setup();
  w.sqlite.prepare("UPDATE staff SET pin_hash = ? WHERE id = ?").run(await hashPin(PIN), B);
  w.sqlite.prepare("INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, updated_at) VALUES ('c-b', ?, 'EMAIL', 'binh@example.com', 'binh@example.com', 0, '2026-01-01', ?, ?)").run(`pty-${B}`, AT, AT);
  const truoc = chupHoSo(w, `pty-${B}`);
  const quyenTruoc = w.q("SELECT * FROM stf_permission WHERE staff_id = ? ORDER BY id", B);
  const k0 = kiemDuLieu(w);
  assert.equal(k0.fail, 0, `trước khi xoá: ${k0.loi.join("; ")}`);
  assert.equal((await xoaTk(w, QT, B, "Nghỉ việc")).status, 200);
  const k1 = kiemDuLieu(w);
  assert.equal(k1.fail, 0, `sau khi xoá: ${k1.loi.join("; ")}`);
  const kp = await kpTk(w, SUP, B, LY_DO_KP);
  assert.equal(kp.status, 200, kp.text);
  assert.deepEqual(dongMoTk(w, B), []);
  assert.deepEqual(dongMoHs(w, `pty-${B}`), [], "hồ sơ ra khỏi Thùng rác cùng lô");
  assert.deepEqual(chupHoSo(w, `pty-${B}`), truoc, "hồ sơ y nguyên");
  assert.deepEqual(w.q("SELECT * FROM stf_permission WHERE staff_id = ? ORDER BY id", B), quyenTruoc, "tài khoản kiểu cũ (không vai): quyền không đổi");
  assert.equal(active(w, B), 0, "khôi phục KHÔNG bật lại tài khoản (ADR-0164 Đ5)");
  assert.deepEqual(nhatKy(w, "staff_restored", B).map((x) => [x.staff_id, x.detail]), [[SUP, LY_DO_KP]]);
  const k2 = kiemDuLieu(w);
  assert.equal(k2.fail, 0, `sau khi khôi phục: ${k2.loi.join("; ")}`);
  const dangNhap = () => w.call("POST", "/api/auth/login", { body: { phone: "0900000002", pin: PIN }, headers: { "cf-connecting-ip": "10.9.9.1" } });
  assert.equal((await dangNhap()).status, 401, "vẫn ngưng ⇒ không đăng nhập được");
  const moLai = await w.call("PATCH", `/api/staff/${B}`, { as: ADM, body: { active: true } });
  assert.equal(moLai.status, 200, moLai.text);
  const ok = await dangNhap();
  assert.equal(ok.status, 200, ok.text);
});

test("Trọng tâm soát 2: hai Toàn quyền xoá lẫn nhau cùng lúc qua route ⇒ đúng một lệnh thắng, lệnh kia 409 «Toàn quyền cuối cùng», luôn còn một Toàn quyền đang hoạt động", async () => {
  const w = setup();
  const TQ2 = sid(1);
  seedStaff(w.sqlite, { id: TQ2, phone: "0907238341", name: "Toàn Quyền Hai", perms: ["SUPER_ADMIN"] });
  let trong: { status: number; text: string } | null = null;
  // Lệnh của TQ2 (xoá SUP) chạy trọn NGAY TRƯỚC lô của SUP (xoá TQ2) — cả hai đã qua bước đọc khi còn hai Toàn quyền.
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /INSERT INTO stf_staff_trash/.test(x.sql)), async () => {
    trong = await xoaTk(w, TQ2, SUP, "Đổi người phụ trách");
  });
  const ngoai = await xoaTk(w, SUP, TQ2, "Đổi người phụ trách");
  assert.equal(trong!.status, 200, trong!.text);
  assert.equal(ngoai.status, 409, ngoai.text);
  assert.equal(ma(ngoai), MA_CON_VUONG);
  assert.equal(ngoai.json.error.message, CAU_VUONG_XOA.toan_quyen_cuoi(1));
  assert.deepEqual(dongMoTk(w, TQ2), []);
  assert.equal(active(w, TQ2), 1);
  assert.equal(dem(w, `SELECT count(*) AS n FROM staff s WHERE s.active = 1 AND s.id NOT IN (SELECT staff_id FROM v_stf_staff_trash)
    AND EXISTS (SELECT 1 FROM stf_permission p WHERE p.staff_id = s.id AND p.permission_type_code = 'SUPER_ADMIN' AND p.valid_to_at IS NULL)`), 1);
  assert.equal(kiemDuLieu(w).fail, 0, kiemDuLieu(w).loi.join("; "));
});

test("Trọng tâm soát 3 + không tin nào: người đang mở màn hình bị xoá ⇒ lần gọi kế tiếp 401 (không 500); phiên đóng, máy nhận tin đẩy tắt CÙNG lô; không tin / sự kiện tài khoản nào sinh ra (kể cả xoá tài khoản giữ tiền)", async () => {
  const w = setup();
  const tok = await w.token(B);
  assert.equal((await w.call("GET", "/api/auth/me", { headers: { cookie: `td_session=${tok}` } })).status, 200);
  const sess = (w.q("SELECT id FROM aut_session WHERE staff_id = ? AND ended_at IS NULL", B)[0] as { id: string }).id;
  w.sqlite.prepare("INSERT INTO ntf_push_sub (id, staff_id, endpoint, thiet_bi, created_at, updated_at, session_id) VALUES ('ps-b', ?, 'https://push.example/b', 'iPhone', ?, ?, ?)").run(B, AT, AT, sess);
  const tin = () => ({ tin: dem(w, "SELECT count(*) AS n FROM ntf_notice"), dich: dem(w, "SELECT count(*) AS n FROM ntf_notice_target"), suKien: dem(w, "SELECT count(*) AS n FROM v_aud_account_event") });
  const truoc = tin();
  assert.equal((await xoaTk(w, QT, B)).status, 200);
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_session WHERE staff_id = ? AND ended_at IS NULL", B), 0, "phiên đóng cùng lô");
  // Soát Task 3 (nhỏ 2): tắt CÙNG lô Xoá ⇒ người sửa là người xoá (QT). Lưới sau lô (dongBangTin) cũng tắt với cùng lý do nhưng để updated_by NULL — so updated_by phân biệt hai đường.
  assert.deepEqual(w.q("SELECT revoke_reason, updated_by FROM ntf_push_sub WHERE id = 'ps-b'").map((x: object) => ({ ...x })), [{ revoke_reason: "tai-khoan-doi", updated_by: QT }], "máy nhận tin đẩy tắt cùng lô, người tắt là người xoá");
  const sau = await w.call("GET", "/api/auth/me", { headers: { cookie: `td_session=${tok}` } });
  assert.equal(sau.status, 401, sau.text);
  // Lý do «không chạm» PHIEN của bài quét ghi (ruling 10b): phiên của tài khoản đã xoá đóng cùng lô ⇒ lệnh thu hồi phiên đó trả 409 «Máy này đã đăng xuất» trước câu ghi.
  const thuHoi = await w.call("POST", `/api/sessions/${sess}/revoke`, { as: SUP, body: {} });
  assert.equal(thuHoi.status, 409, thuHoi.text);
  assert.equal(ma(thuHoi), "already_ended");
  // Tài khoản Kế toán (giữ tiền) — đường «ngưng» cũ sinh tin cho Toàn quyền; lệnh Xoá thì không.
  assert.equal((await xoaTk(w, SUP, ACC)).status, 200);
  assert.deepEqual(tin(), truoc, "không tin thủ công, không đích nhận, không sự kiện «ngưng tài khoản» nào");
});

// Soát Task 3 (nhỏ 1, 4 — đóng ở Task 5 Bước 4): lô Xoá tài khoản gỡ MỌI Face ID và thu hồi MỌI máy được tin (mỗi câu một khẳng định — bỏ một câu khỏi lô ⇒ đỏ); tài khoản KHÔNG có hồ sơ
// (`party_id` NULL — dữ liệu cũ trước B5) xoá và khôi phục được: một dòng Thùng rác tài khoản, không dòng Thùng rác hồ sơ, không câu nào của parties.
test("lô Xoá tài khoản gỡ MỌI Face ID, thu hồi MỌI máy được tin; tài khoản không có hồ sơ (partyId null) xoá và khôi phục được", async () => {
  const w = setup();
  const at = new Date().toISOString();
  const xa = new Date(Date.now() + 30 * 86_400_000).toISOString();
  for (const n of [1, 2]) {
    w.sqlite.prepare(`INSERT INTO aut_passkey (id, staff_id, credential_id, public_key, algorithm, user_handle, sign_count, label, last_used_at, valid_from_at, valid_to_at, created_at, updated_at)
      VALUES (?, ?, ?, 'pubkey-spki-der-base64url', -7, ?, 0, 'Máy thử', NULL, ?, NULL, ?, ?)`).run(`pk-b-${n}`, B, `pk-b-${n}-credential-0000000000`, `pk-b-${n}-userhandle-00000000`, at, at, at);
    w.sqlite.prepare(`INSERT INTO aut_trusted_device (id, staff_id, token_hash, label, created_at, created_by, updated_at, updated_by, last_used_at, expires_at, revoked_at, revoke_reason)
      VALUES (?, ?, ?, 'iPhone', ?, NULL, ?, NULL, ?, ?, NULL, NULL)`).run(`td-b-${n}`, B, `bam-td-b-${n}`, at, at, at, xa);
  }
  assert.equal((await xoaTk(w, QT, B)).status, 200);
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_passkey WHERE staff_id = ? AND valid_to_at IS NULL", B), 0, "mọi Face ID của tài khoản đã xoá bị gỡ cùng lô");
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_passkey WHERE staff_id = ?", B), 2, "gỡ = đóng dòng, không xoá cứng");
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_trusted_device WHERE staff_id = ? AND revoked_at IS NULL", B), 0, "mọi máy được tin bị thu hồi cùng lô");
  // Tài khoản KHÔNG có hồ sơ (dữ liệu cũ, trước B5 staff_party_required).
  const S0 = sid(21);
  w.sqlite.prepare("INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES (?, '', '0907238399', 'x', 'sales', 1, ?, NULL)").run(S0, AT);
  w.sqlite.prepare("INSERT INTO stf_permission (id, staff_id, permission_type_code, valid_from_at, created_at, updated_at) VALUES (?, ?, 'SALES', ?, ?, ?)").run(`${S0}-SALES`, S0, AT, AT, AT);
  const hoSoTruoc = dem(w, "SELECT count(*) AS n FROM pty_party_trash");
  const xoa = await xoaTk(w, SUP, S0);
  assert.equal(xoa.status, 200, xoa.text);
  assert.equal(dongMoTk(w, S0).length, 1, "một dòng Thùng rác tài khoản");
  assert.equal(dem(w, "SELECT count(*) AS n FROM pty_party_trash"), hoSoTruoc, "không dòng Thùng rác hồ sơ nào");
  assert.equal(active(w, S0), 0, "tự ngưng");
  const kp = await kpTk(w, SUP, S0, LY_DO_KP);
  assert.equal(kp.status, 200, kp.text);
  assert.equal(dongMoTk(w, S0).length, 0, "khôi phục: dòng Thùng rác đóng");
  assert.equal(dem(w, "SELECT count(*) AS n FROM pty_party_trash"), hoSoTruoc, "khôi phục: không dòng Thùng rác hồ sơ nào");
  assert.equal(active(w, S0), 0, "khôi phục không bật lại (ADR-0164 Đ5)");
});

test("Trọng tâm soát 1: tài khoản duyệt từ phiếu đăng ký, chưa kích hoạt — xoá bằng route thật được; rồi đặt PIN kích hoạt ⇒ bị từ chối, không bật lại", async () => {
  const w = setup();
  const { DK_COOKIE, khoaBam, taoPhienDangKy } = await import("./modules/dang-ky/phien.ts");
  const XM = sid(11);
  const HR = sid(12);
  seedStaff(w.sqlite, { id: XM, phone: "0900000081", name: "Quản Lý Bán Hàng", perms: ["SALES_MANAGER", "SALES"] });
  seedStaff(w.sqlite, { id: HR, phone: "0900000082", name: "Nhân Sự", perms: ["HR"] });
  w.sqlite.exec(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol', 1, 'thử', 'thử', '${AT}', '${AT}', 'x', '${AT}', 'x')`);
  const id = "DK_XOATKCHB";
  const ident = `ident-${id}`;
  const email = "khach-xoa-tk3@example.com";
  const sdt = "0912 777 003";
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', ?, ?)").run(id, AT, AT);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', ?, ?, ?, ?)").run(ident, id, email, "lien-he-xoa3@example.com", AT, AT);
  w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
      expiry_date, policy_id, consented_at, created_at, updated_at) VALUES (?, ?, 1, 'Phạm', 'Chờ Kích Hoạt', '1990-05-06', '12 Đường Thử, Nha Trang', ?, ?, 'CCCD', '079 000 777 003', '079000777003', '2021-01-02', 'Cục thử', '2040-01-02', 'pol', ?, ?, ?)`)
    .run(`sub-${id}`, id, sdt, sdt.replace(/ /g, ""), AT, AT, AT);
  w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ?, status = 'CHO_XAC_MINH' WHERE id = ?").run(AT, id);
  for (const m of ["ROLE", "CALLED", "HO_TEN", "NGAY_SINH", "CCCD"]) assert.equal((await w.call("POST", `/api/dang-ky/phieu/${id}/ket-luan`, { as: XM, body: { phienBan: 1, muc: m, dat: true } })).status, 200, m);
  assert.equal((await w.call("POST", `/api/dang-ky/phieu/${id}/dat`, { as: XM, body: { phienBan: 1, hoSo: { kieu: "MOI" } } })).status, 200);
  const duyet = await w.call("POST", `/api/dang-ky/phieu/${id}/duyet`, { as: HR, body: { roleCode: "GUIDE_FREELANCE", phienBan: 1 } });
  assert.equal(duyet.status, 200, duyet.text);
  const tk = w.q("SELECT id, active FROM staff WHERE phone = ?", sdt.replace(/ /g, ""))[0] as { id: string; active: number };
  assert.equal(tk.active, 0, "chưa kích hoạt");
  const trongHangCho = async () => ((await w.call("GET", "/api/dang-ky/hang-cho", { as: HR })).json.phieu as { id: string }[]).some((x) => x.id === id);
  assert.equal(await trongHangCho(), true, "đối chứng: phiếu đã duyệt chưa kích hoạt nằm ở hàng chờ của người duyệt");
  const xoa = await xoaTk(w, SUP, tk.id, "Phiếu đăng ký nhầm");
  assert.equal(xoa.status, 200, xoa.text);
  // Task 5 Bước 5: tài khoản sinh từ phiếu đã ở Thùng rác ⇒ phiếu không còn là việc của người duyệt (gửi lại lời mời 410, kích hoạt bị từ chối).
  assert.equal(await trongHangCho(), false, "hàng chờ bỏ phiếu của tài khoản đã xoá");
  const maId = crypto.randomUUID();
  const emailKey = await khoaBam(SECRET, "email", email);
  w.sqlite.prepare("INSERT INTO dk_email_code (id, email_key, code_hash, expires_at, attempts, created_at, updated_at) VALUES (?, ?, ?, ?, 0, ?, ?)")
    .run(maId, emailKey, await khoaBam(SECRET, "ma", `${maId}:${emailKey}:482915`), new Date(Date.now() + 600_000).toISOString(), new Date().toISOString(), new Date().toISOString());
  // Task 5 Bước 4 (sổ việc hoãn): «Gửi lại lời mời» cho tài khoản đã xoá ⇒ 410, không mở lại hạn đặt PIN, không xếp thư.
  const hanTruoc = w.q("SELECT activation_deadline_at AS h FROM dk_registration WHERE id = ?", id)[0];
  const guiLai = await w.call("POST", `/api/dang-ky/phieu/${id}/gui-lai-loi-moi`, { as: HR, body: {} });
  assert.equal(guiLai.status, 410, guiLai.text);
  assert.deepEqual(guiLai.json, { error: { code: "da_xoa", message: CAU_DA_XOA } });
  assert.deepEqual(w.q("SELECT activation_deadline_at AS h FROM dk_registration WHERE id = ?", id)[0], hanTruoc, "không mở lại hạn đặt PIN");
  const ck = `${DK_COOKIE}=${await taoPhienDangKy(SECRET, id, ident, Date.now())}`;
  const r = await w.call("POST", "/api/dang-ky/phieu/dat-pin", { body: { ma: "482915", pin: "246813" }, headers: { cookie: ck } });
  // Kế hoạch «Quyết định»: tài khoản đã xoá nhận ĐÚNG câu chung của phiếu không còn chờ kích hoạt (KHONG_CHO_KICH_HOAT), không 410, không 500. Đợt sửa cuối Task 7b mục 11 (soát Task 5,
  // nhỏ 2): route kiểm Thùng rác TRƯỚC khi tiêu mã email ⇒ câu TRƠN, GIỐNG HỆT phiếu không còn chờ ở bước kiểm trạng thái (không kèm «xin mã mới»), mã email còn nguyên.
  assert.equal(r.status, 409, r.text);
  assert.deepEqual(r.json, { error: { code: "activation_not_pending", message: "Phiếu này không còn chờ đặt mã PIN. Nếu bạn đã đặt mã PIN, hãy vào màn Đăng nhập." } });
  assert.equal((w.q("SELECT attempts FROM dk_email_code WHERE id = ?", maId)[0] as { attempts: number }).attempts, 0, "mã email không bị tiêu");
  assert.equal(active(w, tk.id), 0, "không bật lại");
});

test("bảy route công khai của auth: tài khoản ĐÃ XOÁ trả GIỐNG HỆT tài khoản NGƯNG (đăng nhập PIN, bước hai, gửi mã email, bật lại lớp hai — bắt đầu / xác nhận, Face ID — xin thách thức / đăng nhập)", async () => {
  const w = setup();
  const NG1 = sid(21), XO1 = sid(22), NG2 = sid(23), XO2 = sid(24);
  const ds = [[NG1, "0907238421"], [XO1, "0907238422"], [NG2, "0907238423"], [XO2, "0907238424"]] as const;
  for (const [id, sdt] of ds) {
    seedStaff(w.sqlite, { id, phone: sdt, name: `Đôi ${sdt.slice(-2)}`, perms: ["SALES"] });
    w.sqlite.prepare("UPDATE staff SET pin_hash = ? WHERE id = ?").run(await hashPin(PIN), id);
  }
  // Cặp 1 đã bật lớp hai bằng email (đăng nhập PIN ⇒ bước hai); cặp 2 đang trong cửa sổ bật lại (đăng nhập PIN ⇒ bước bật lại).
  for (const id of [NG1, XO1]) w.sqlite.prepare("INSERT INTO aut_mfa_factor (id, staff_id, kind, email, valid_from_at, created_at, updated_at) VALUES (?, ?, 'EMAIL', ?, ?, ?, ?)").run(`f-${id}`, id, `${id.slice(-2)}@example.com`, AT, AT, AT);
  for (const id of [NG2, XO2]) w.sqlite.prepare("UPDATE staff SET mfa_enroll_until = ? WHERE id = ?").run(new Date(Date.now() + 86_400_000).toISOString(), id);
  let ip = 0;
  const goi = (path: string, body: unknown, cookie?: string) => w.call("POST", path, { body, headers: { "cf-connecting-ip": `10.7.0.${++ip}`, ...(cookie ? { cookie } : {}) } });
  const cookieTen = (r: { headers: Headers }, ten: string): string => {
    const c = r.headers.getSetCookie().find((x) => x.startsWith(`${ten}=`) && !x.startsWith(`${ten}=;`));
    assert.ok(c, `thiếu cookie ${ten}`);
    return c!.split(";")[0]!;
  };
  // Phiếu chờ cấp TRƯỚC khi ngưng / xoá (người dùng đang ở giữa hai bước đăng nhập).
  const cho: Record<string, string> = {};
  for (const [id, sdt] of ds) {
    const r = await goi("/api/auth/login", { phone: sdt, pin: PIN });
    assert.equal(r.status, 200, r.text);
    assert.equal(r.json.next, id === NG1 || id === XO1 ? "mfa" : "mfa_enroll");
    cho[id] = cookieTen(r, "td_mfa_pending");
  }
  for (const id of [NG1, NG2]) assert.equal((await w.call("PATCH", `/api/staff/${id}`, { as: ADM, body: { active: false } })).status, 200);
  for (const id of [XO1, XO2]) assert.equal((await xoaTk(w, QT, id)).status, 200);
  const sdtCua = Object.fromEntries(ds) as Record<string, string>;
  const loiGoi: [string, (id: string) => Promise<{ status: number; text: string }>][] = [
    ["POST /api/auth/login", (id) => goi("/api/auth/login", { phone: sdtCua[id], pin: PIN })],
    ["POST /api/auth/mfa/verify", (id) => goi("/api/auth/mfa/verify", { method: "RECOVERY", code: "ABCD-EFGH" }, cho[id])],
    ["POST /api/auth/mfa/email", (id) => goi("/api/auth/mfa/email", {}, cho[id])],
    ["POST /api/auth/mfa/enroll/start", (id) => goi("/api/auth/mfa/enroll/start", {}, cho[id])],
    ["POST /api/auth/mfa/enroll/confirm", (id) => goi("/api/auth/mfa/enroll/confirm", { code: "123456", setupToken: "x" }, cho[id])],
    ["POST /api/auth/passkey/options", () => goi("/api/auth/passkey/options", {})],
    ["POST /api/auth/passkey/login", () => goi("/api/auth/passkey/login", { credential: { id: "khong-co", type: "public-key" } })],
  ];
  assert.equal(loiGoi.length, 7);
  const cap = (k: string): [string, string] => (k.includes("enroll") ? [NG2, XO2] : [NG1, XO1]);
  for (const [k, f] of loiGoi) {
    const [ng, xo] = cap(k);
    const a = await f(ng);
    const b = await f(xo);
    assert.deepEqual({ status: b.status, text: b.text }, { status: a.status, text: a.text }, `${k}: tài khoản đã xoá trả khác tài khoản ngưng`);
    assert.ok(a.status >= 400, `${k}: tài khoản ngưng không được ${a.status}`);
  }
  // Login: cả hai cặp.
  const l2a = await goi("/api/auth/login", { phone: sdtCua[NG2], pin: PIN });
  const l2b = await goi("/api/auth/login", { phone: sdtCua[XO2], pin: PIN });
  assert.deepEqual({ status: l2b.status, text: l2b.text }, { status: l2a.status, text: l2a.text });
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_session WHERE staff_id IN (?, ?, ?, ?) AND ended_at IS NULL", NG1, XO1, NG2, XO2), 0, "không phiên nào được cấp");
});

test("khôi phục tài khoản — «Quyền xoá» theo công tắc HIỆN HÀNH (ADR-0240 L1, ruling 9): công tắc BẬT lúc khôi phục ⇒ lô chạy trọn, có mã; công tắc TẮT lúc khôi phục ⇒ mất mã; R-STF-XOA-2 = 0", async () => {
  const w = setup();
  const TKA = sid(31), TKB = sid(32);
  seedStaff(w.sqlite, { id: TKA, phone: "0907238431", name: "Kế Toán A", perms: ["ACCOUNTING"], vai: "ACCOUNTANT" });
  seedStaff(w.sqlite, { id: TKB, phone: "0907238432", name: "Kế Toán B", perms: ["ACCOUNTING"], vai: "ACCOUNTANT" });
  const coXoa = (id: string) => dem(w, "SELECT count(*) AS n FROM stf_permission WHERE staff_id = ? AND permission_type_code = 'DATA_TRASH' AND valid_to_at IS NULL", id) === 1;
  // Ca 1: công tắc Kế toán TẮT lúc xoá; BẬT trong lúc ở Thùng rác (tài khoản đã xoá không được thêm mã — Bước 0); khôi phục ⇒ có mã theo công tắc hiện hành.
  assert.equal((await xoaTk(w, SUP, TKA, "Nghỉ việc")).status, 200);
  assert.equal((await datCongTac(w, "ACCOUNTING", true)).status, 200);
  assert.equal(coXoa(TKA), false, "ở Thùng rác: công tắc không chạm");
  assert.equal(coXoa(TKB), true, "người còn sống cùng vai có mã");
  const kp = await kpTk(w, SUP, TKA, LY_DO_KP);
  assert.equal(kp.status, 200, kp.text);
  assert.equal(coXoa(TKA), true, "khôi phục lúc công tắc BẬT ⇒ có «Quyền xoá» (chèn quyền chạy sau khi đóng dòng Thùng rác)");
  assert.equal(active(w, TKA), 0, "vẫn ngưng");
  // Ca 2: TKB có mã nhờ công tắc lúc xoá; TẮT trong lúc ở Thùng rác; khôi phục ⇒ mất mã.
  assert.equal((await xoaTk(w, SUP, TKB, "Nghỉ việc")).status, 200);
  assert.equal((await datCongTac(w, "ACCOUNTING", false)).status, 200);
  assert.equal(coXoa(TKB), true, "ở Thùng rác: công tắc không chạm");
  assert.equal((await kpTk(w, SUP, TKB, LY_DO_KP)).status, 200);
  assert.equal(coXoa(TKB), false, "khôi phục lúc công tắc TẮT ⇒ không giữ quyền của lúc xoá");
  assert.equal(coXoa(TKA), false, "đối chứng: người còn sống mất mã khi tắt");
  assert.equal(viPham(w, "R-STF-XOA-2"), 0);
  const k = kiemDuLieu(w);
  assert.equal(k.fail, 0, k.loi.join("; "));
});

test("khôi phục tài khoản — có thêm «Quyền xoá» thì lớp hai theo luật đổi quyền cùng lô (yếu tố email kết thúc, R-AUT-MFA-4 = 0); chính sách đổi giữa lúc đọc và lúc ghi ⇒ 409 chinh_sach_da_doi, vẫn ở Thùng rác", async () => {
  const w = setup();
  const QLB = sid(41);
  seedStaff(w.sqlite, { id: QLB, phone: "0907238441", name: "Quản Lý B", perms: ["SALES", "SALES_MANAGER"], vai: "SALES_MANAGER" });
  w.sqlite.prepare("INSERT INTO aut_mfa_factor (id, staff_id, kind, email, valid_from_at, created_at, updated_at) VALUES ('f-qlb', ?, 'EMAIL', 'qlb@example.com', ?, ?, ?)").run(QLB, AT, AT, AT);
  assert.equal((await xoaTk(w, QT, QLB, "Nghỉ việc")).status, 200);
  assert.equal((await datCongTac(w, "SALES_MANAGER", true)).status, 200);
  // Chính sách đổi NGAY TRƯỚC lô (Toàn quyền khác tắt lại công tắc) ⇒ câu chốt đầu lô ⇒ cả lô lui.
  w.chenTruocLo((stmts: { sql: string }[]) => stmts.some((x) => /UPDATE stf_staff_trash SET restored_at/.test(x.sql)), () => {
    const luc = new Date().toISOString();
    w.sqlite.prepare("INSERT INTO stf_role_grant_policy (id, root_permission_code, granted_permission_code, enabled, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('cs-chen', 'SALES_MANAGER', 'DATA_TRASH', 0, ?, ?, ?, ?, ?)").run(luc, luc, SUP, luc, SUP);
  });
  const dua = await kpTk(w, SUP, QLB, LY_DO_KP);
  assert.equal(dua.status, 409, dua.text);
  assert.equal(ma(dua), "chinh_sach_da_doi");
  assert.equal(dongMoTk(w, QLB).length, 1, "vẫn ở Thùng rác");
  assert.equal(dongMoHs(w, `pty-${QLB}`).length, 1);
  assert.equal((await datCongTac(w, "SALES_MANAGER", true)).status, 200);
  const kp = await kpTk(w, SUP, QLB, LY_DO_KP);
  assert.equal(kp.status, 200, kp.text);
  assert.equal(dem(w, "SELECT count(*) AS n FROM stf_permission WHERE staff_id = ? AND permission_type_code = 'DATA_TRASH' AND valid_to_at IS NULL", QLB), 1);
  assert.equal(dem(w, "SELECT count(*) AS n FROM aut_mfa_factor WHERE staff_id = ? AND kind = 'EMAIL' AND valid_to_at IS NULL", QLB), 0, "yếu tố email kết thúc cùng lô");
  assert.equal(viPham(w, "R-AUT-MFA-4"), 0);
  const k = kiemDuLieu(w);
  assert.equal(k.fail, 0, k.loi.join("; "));
});

test("tài khoản — không kiểm được / không dựng được câu của module khác (hàm tiêm ném lỗi) → 503, không ghi gì, tài khoản không bị ngưng", async () => {
  for (const ten of ["vuongXoaTaiKhoan", "cauGacXoaTaiKhoan", "cauHoSoTaiKhoanVaoThungRac", "cauTatThongBaoTaiKhoan"]) {
    const w = setup({ tiemNemLoi: ten });
    const r = await xoaTk(w, QT, B);
    assert.equal(r.status, 503, `${ten}: ${r.text}`);
    assert.equal(r.json.error.message, CAU_CHUA_KIEM_XOA);
    assert.deepEqual(dongMoTk(w, B), []);
    assert.equal(active(w, B), 1);
  }
  const w = setup({ tiemNemLoi: "cauHoSoTaiKhoanRaThungRac" });
  assert.equal((await xoaTk(w, QT, B)).status, 200);
  const r = await kpTk(w, SUP, B, LY_DO_KP);
  assert.equal(r.status, 503, r.text);
  assert.equal(dongMoTk(w, B).length, 1, "vẫn ở Thùng rác");
});

// ---- công tắc theo vai (khuôn src/thung-rac-tai-khoan-cong-tac.test.ts: xem trước rồi lưu với con số đã xem) ----
async function datCongTac(w: W, vaiTro: string, bat: boolean) {
  const xt = await w.call("GET", `/api/staff/quyen-xoa-theo-vai/xem-truoc?vaiTro=${vaiTro}&bat=${bat ? 1 : 0}`, { as: SUP });
  assert.equal(xt.status, 200, xt.text);
  const x = xt.json;
  return w.call("PUT", "/api/staff/quyen-xoa-theo-vai", { as: SUP, body: { vaiTro, bat, xemTruoc: { coThem: x.coThem, matDi: x.matDi, dangXuat: x.dangXuat, kieuCu: x.kieuCu, ngung: x.ngung } } });
}

// Task 5 Bước 2 (ruling 9; ADR-0240 Đ6): màn Quản lý tài khoản — danh sách, khối «Người giữ Quyền xoá» (nguồn «cấp riêng» NGUOI_CAP_RIENG) và sổ phiên bỏ tài khoản đã xoá; dòng «Cộng thêm» của
// nó để nguyên (khôi phục y nguyên). Đối chứng: trước khi xoá, tài khoản có mặt ở cả ba chỗ.
test("Quản lý tài khoản: tài khoản đã xoá không còn ở danh sách, khối «Người giữ Quyền xoá» (cấp riêng), sổ phiên; dòng «Cộng thêm» để nguyên", async () => {
  const w = setup();
  await w.token(QL); // một phiên của QL cho sổ phiên
  const xem = async () => {
    const ds = await w.call("GET", "/api/staff", { as: SUP });
    assert.equal(ds.status, 200, ds.text);
    const phien = await w.call("GET", "/api/sessions", { as: SUP });
    assert.equal(phien.status, 200, phien.text);
    const dong = (ds.json.staff as { id: string; quyenXoaNguon: string | null }[]).find((s) => s.id === QL);
    return { coTrongDs: !!dong, nguon: dong?.quyenXoaNguon ?? null, coPhien: (phien.json.sessions as { staffId: string }[]).some((s) => s.staffId === QL) };
  };
  assert.deepEqual(await xem(), { coTrongDs: true, nguon: "cap_rieng", coPhien: true }, "đối chứng: trước khi xoá");
  assert.equal((await xoaTk(w, SUP, QL)).status, 200);
  assert.deepEqual(await xem(), { coTrongDs: false, nguon: null, coPhien: false });
  assert.equal(dem(w, "SELECT count(*) AS n FROM stf_permission_adjustment WHERE staff_id = ? AND valid_to_at IS NULL", QL), 1, "dòng «Cộng thêm» để nguyên");
  const vai = await w.call("GET", `/api/staff/${QL}/roles`, { as: ADM });
  assert.equal(vai.status, 410, vai.text);
  assert.equal((await w.call("GET", `/api/staff/${QL}/roles`, { as: SUP })).status, 200, "Toàn quyền mở thẳng được (ruling 8a)");
});

// Vòng sửa 1 sau soát Task 5 (m9): khối «Quyền xoá theo vai trò» (ADR-0240 Đ6) — số người nhờ vai giữ «Quyền xoá» ở màn Quản lý tài khoản (GET /api/staff, `quyenXoaTheoVai`) và ở các dòng
// trả về sau khi lưu công tắc (PUT /api/staff/quyen-xoa-theo-vai, `rows` — dongSauKhiLuu) — KHÔNG đếm tài khoản đã xoá (ruling 9). Đối chứng: trước khi xoá, cả hai đếm đủ.
test("vòng sửa 1 (m9): khối «Quyền xoá theo vai trò» ở màn Quản lý tài khoản và các dòng trả về sau khi lưu công tắc không đếm tài khoản đã xoá", async () => {
  const w = setup();
  const K1 = sid(91);
  const K2 = sid(92);
  seedStaff(w.sqlite, { id: K1, phone: "0907238391", name: "Kế Toán Vai Một", perms: ["ACCOUNTING"], vai: "ACCOUNTANT" });
  seedStaff(w.sqlite, { id: K2, phone: "0907238392", name: "Kế Toán Vai Hai", perms: ["ACCOUNTING"], vai: "ACCOUNTANT" });
  const bat = await datCongTac(w, "ACCOUNTING", true);
  assert.equal(bat.status, 200, bat.text);
  const soNho = async () => {
    const ds = await w.call("GET", "/api/staff", { as: SUP });
    assert.equal(ds.status, 200, ds.text);
    const luu = await datCongTac(w, "ACCOUNTING", true); // đã bật: không ghi, vẫn trả các dòng đọc lại sau khi lưu (dongSauKhiLuu)
    assert.equal(luu.status, 200, luu.text);
    assert.equal(luu.json.daDoi, false);
    const dong = (rows: { goc: string; soNguoiNhoVaiTro: number }[]) => rows.find((r) => r.goc === "ACCOUNTING")!.soNguoiNhoVaiTro;
    return { manHinh: dong(ds.json.quyenXoaTheoVai), sauKhiLuu: dong(luu.json.rows) };
  };
  assert.deepEqual(await soNho(), { manHinh: 2, sauKhiLuu: 2 }, "đối chứng: hai Kế toán nhờ vai giữ «Quyền xoá»");
  assert.equal((await xoaTk(w, SUP, K1)).status, 200);
  assert.deepEqual(await soNho(), { manHinh: 1, sauKhiLuu: 1 }, "tài khoản đã xoá không còn được đếm");
});

// ---- Vòng sửa 1 sau soát Task 5 (m5): sổ phiên (GET /api/sessions, chỉ Toàn quyền — auth.session.viewAll) bỏ tài khoản đã xoá NGAY TRONG CÂU, trước LIMIT 200 (trước đây lọc sau: phiên
// của tài khoản đã xoá chiếm trang, phiên người còn sống rơi khỏi trang). `?staffId=<tài khoản đã xoá>` theo luật đường dẫn mở thẳng như GET /api/staff/:id/roles: ghế xem được mà không giữ
// ô data.restore ⇒ 410 (hôm nay không ghế nào như vậy — hai ô cùng chỉ Toàn quyền); Toàn quyền mở thẳng được (ruling 8a); ghế không xem được giữ 403 như với tài khoản còn sống.
test("vòng sửa 1 (m5): sổ phiên lọc tài khoản đã xoá trước LIMIT 200 — 201 phiên mới hơn của tài khoản đã xoá không đẩy phiên người còn sống khỏi trang; ?staffId= tài khoản đã xoá: Toàn quyền mở thẳng, ghế khác 403 như cũ", async () => {
  const w = setup();
  await w.token(A); // một phiên còn sống của A (cũ hơn mọi phiên của B dưới đây)
  const phienA = (w.q("SELECT id FROM aut_session WHERE staff_id = ?", A)[0] as { id: string }).id;
  const chen = w.sqlite.prepare(`INSERT INTO aut_session (id, staff_id, method, single, device_label, created_at, last_seen_at, expires_at, ended_at, end_reason, created_by, updated_at)
     VALUES (?, ?, 'PIN', 0, 'Máy cũ', ?, ?, ?, ?, 'dang_xuat', ?, ?)`);
  const t0 = Date.now() + 60_000;
  for (let i = 0; i < 201; i++) {
    const at = new Date(t0 + i * 1000).toISOString();
    chen.run(crypto.randomUUID(), B, at, at, at, at, B, at);
  }
  assert.equal((await xoaTk(w, SUP, B)).status, 200);
  const ds = await w.call("GET", "/api/sessions", { as: SUP });
  assert.equal(ds.status, 200, ds.text);
  const phien = ds.json.sessions as { id: string; staffId: string }[];
  assert.equal(phien.some((s) => s.staffId === B), false, "sổ phiên không còn phiên của tài khoản đã xoá");
  assert.equal(phien.some((s) => s.id === phienA), true, `phiên của tài khoản còn sống phải còn trên trang 200 dòng (có ${phien.length} dòng)`);
  // Mở thẳng một tài khoản: Toàn quyền thấy phiên của tài khoản đã xoá (ruling 8a); ghế khác 403 giống hệt tài khoản còn sống.
  const mo = await w.call("GET", `/api/sessions?staffId=${B}`, { as: SUP });
  assert.equal(mo.status, 200, mo.text);
  assert.equal((mo.json.sessions as { staffId: string }[]).length, 200, "Toàn quyền mở thẳng: đủ trang phiên của tài khoản đã xoá");
  for (const ghe of [ADM, QT]) {
    const xoa = await w.call("GET", `/api/sessions?staffId=${B}`, { as: ghe });
    const song = await w.call("GET", `/api/sessions?staffId=${A}`, { as: ghe });
    assert.equal(song.status, 403, `${ghe} (đối chứng): ${song.text}`);
    assert.deepEqual([xoa.status, xoa.json], [song.status, song.json], `${ghe}: ghế không xem sổ phiên giữ đúng 403`);
  }
});

// ---- Ruling 18 (Task 5 vòng 2): định danh của bản ghi ĐÃ XOÁ VẪN GIỮ CHỖ (số CCCD — trigger 0032 —, số đăng nhập staff.phone UNIQUE). Khi người giữ là bản ghi đã xoá, 409 có sẵn GIỐNG HỆT
// 409 khi người giữ còn sống (không câu nào lộ việc đã xoá) và thân không mang tên, mã, số điện thoại, số giấy tờ của bản ghi đã xoá. Không 500 (máy chủ không bỏ qua người giữ đã xoá).
/** Phiếu đăng ký cá nhân tới CHỜ DUYỆT (khuôn bài «Trọng tâm soát 1»): số đăng nhập `sdt`, số CCCD `cccd`; `loiMoi` = mã lời mời phiếu đã dùng (vòng 3 — màn duyệt); `dat` = thân «Đạt»
 *  (vòng sửa 1 — gắn hồ sơ có sẵn). */
async function phieuChoDuyet(w: W, id: string, sdt: string, cccd: string, nguoiXm: string, loiMoi: string | null = null, dat: Record<string, unknown> = { hoSo: { kieu: "MOI" } }) {
  await phieuChoXacMinh(w, id, sdt, cccd, nguoiXm, loiMoi);
  const r = await w.call("POST", `/api/dang-ky/phieu/${id}/dat`, { as: nguoiXm, body: { phienBan: 1, ...dat } });
  assert.equal(r.status, 200, r.text);
}
/** Phiếu đăng ký cá nhân tới CHỜ XÁC MINH, mọi mục đã kết luận «đạt» (chưa bấm «Đạt»). */
async function phieuChoXacMinh(w: W, id: string, sdt: string, cccd: string, nguoiXm: string, loiMoi: string | null = null) {
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, invite_id, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', ?, ?, ?)").run(id, loiMoi, AT, AT);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', ?, ?, ?, ?)")
    .run(`ident-${id}`, id, `${id.toLowerCase()}@example.com`, `lh-${id.toLowerCase()}@example.com`, AT, AT);
  w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
      expiry_date, policy_id, consented_at, created_at, updated_at) VALUES (?, ?, 1, 'Phạm', 'Đăng Ký Trùng', '1990-05-06', '12 Đường Thử, Nha Trang', ?, ?, 'CCCD', ?, ?, '2021-01-02', 'Cục thử', '2040-01-02', 'pol', ?, ?, ?)`)
    .run(`sub-${id}`, id, sdt, sdt, cccd, cccd, AT, AT, AT);
  w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ?, status = 'CHO_XAC_MINH' WHERE id = ?").run(AT, id);
  for (const m of ["ROLE", "CALLED", "HO_TEN", "NGAY_SINH", "CCCD"]) assert.equal((await w.call("POST", `/api/dang-ky/phieu/${id}/ket-luan`, { as: nguoiXm, body: { phienBan: 1, muc: m, dat: true } })).status, 200, m);
}

test("ruling 18: số CCCD / số đăng nhập của hồ sơ, tài khoản ĐÃ XOÁ vẫn giữ chỗ — văn phòng (thêm giấy tờ, tạo tài khoản, đổi số đăng nhập) và lô duyệt phiếu đăng ký nhận ĐÚNG 409 như khi người giữ còn sống; thân không lộ bản ghi đã xoá", async () => {
  const w = setup();
  const XM = sid(31);
  const HR = sid(32);
  seedStaff(w.sqlite, { id: XM, phone: "0900000083", name: "Quản Lý Bán Hàng", perms: ["SALES_MANAGER", "SALES"] });
  seedStaff(w.sqlite, { id: HR, phone: "0900000084", name: "Nhân Sự", perms: ["HR"] });
  w.sqlite.exec(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol', 1, 'thử', 'thử', '${AT}', '${AT}', 'x', '${AT}', 'x')`);
  const cccd = (p: string, so: string) => w.sqlite.prepare("INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_date, created_at, updated_at) VALUES (?, ?, 'CCCD', ?, ?, '2021-05-01', ?, ?)")
    .run(crypto.randomUUID(), p, so, so, AT, AT);
  // Người giữ ĐÃ XOÁ: hồ sơ D (CCCD 079655000181) và tài khoản B (số đăng nhập 0900000002 — hồ sơ của B cũng ở Thùng rác cùng lô). Người giữ CÒN SỐNG: hồ sơ L (CCCD 079655000182), tài khoản A.
  const D = hoSo(w, pid(31), "Người Giữ Số Đã Xoá");
  const L = hoSo(w, pid(32), "Người Giữ Số Còn Sống");
  cccd(D, "079655000181");
  cccd(L, "079655000182");
  assert.equal((await xoaHs(w, QT, D)).status, 200);
  assert.equal((await xoaTk(w, SUP, B)).status, 200);
  const T = hoSo(w, pid(33), "Hồ Sơ Đích");
  const lo = (r: { text: string }, viec: string) => {
    for (const dau of ["Người Giữ Số Đã Xoá", D, "079655000181", "0652 846 001", "0652846001", "Bình", B, `pty-${B}`, "0900000002"]) assert.ok(!r.text.includes(dau), `${viec}: thân lộ «${dau}» — ${r.text.slice(0, 200)}`);
  };
  const giong = (xoa: { status: number; text: string; json: any }, song: { status: number; json: any }, viec: string) => {
    assert.equal(xoa.status, 409, `${viec}: ${xoa.text}`);
    assert.equal(song.status, 409, `${viec} (đối chứng người giữ còn sống)`);
    // Câu có sẵn y hệt nhau, chỉ khác ở chỗ người giữ là ai thì không được khác (đối chứng còn sống chỉ đổi số đầu vào — số không bao giờ có trong câu).
    assert.deepEqual(xoa.json, song.json, `${viec}: thân khác giữa người giữ đã xoá và còn sống`);
    lo(xoa, viec);
  };
  // Văn phòng: thêm CCCD trùng (trigger 0032 ⇒ docProblem 409 cccd_taken).
  giong(await w.call("POST", `/api/parties/${T}/documents`, { as: ADM, body: { typeCode: "CCCD", number: "079 655 000 181", expiryDate: "2040-01-01" } }),
    await w.call("POST", `/api/parties/${T}/documents`, { as: ADM, body: { typeCode: "CCCD", number: "079 655 000 182", expiryDate: "2040-01-01" } }), "thêm giấy tờ");
  // Văn phòng: tạo tài khoản / đổi số đăng nhập trùng số của tài khoản (staff.phone UNIQUE ⇒ findStaffByPhone ⇒ 409 phone_taken).
  giong(await w.call("POST", "/api/staff", { as: SUP, body: { roles: ["SALES_STAFF"], fullName: "Người Mới Một", phone: "0900000002", taoHoSoMoi: true } }),
    await w.call("POST", "/api/staff", { as: SUP, body: { roles: ["SALES_STAFF"], fullName: "Người Mới Một", phone: "0900000001", taoHoSoMoi: true } }), "tạo tài khoản");
  giong(await w.call("PATCH", `/api/staff/${QL}`, { as: SUP, body: { phone: "0900000002" } }), await w.call("PATCH", `/api/staff/${QL}`, { as: SUP, body: { phone: "0900000001" } }), "đổi số đăng nhập");
  // Lô duyệt phiếu đăng ký: số đăng nhập trùng (phone_taken), CCCD trùng (document_other_person — canCuocThuocHoSoKhac).
  const duyet = (id: string) => w.call("POST", `/api/dang-ky/phieu/${id}/duyet`, { as: HR, body: { roleCode: "GUIDE_FREELANCE", phienBan: 1 } });
  await phieuChoDuyet(w, "DK_RBSOXOAA", "0900000002", "079655000190", XM);
  await phieuChoDuyet(w, "DK_RBSOSONG", "0900000001", "079655000191", XM);
  giong(await duyet("DK_RBSOXOAA"), await duyet("DK_RBSOSONG"), "duyệt phiếu — số đăng nhập");
  await phieuChoDuyet(w, "DK_RBCCXOAA", "0912181001", "079655000181", XM);
  await phieuChoDuyet(w, "DK_RBCCSONG", "0912181002", "079655000182", XM);
  // Vòng sửa 1 sau soát (m3): 409 CCCD của lô duyệt phải đến từ KIỂM TRƯỚC của máy chủ (canCuocThuocHoSoKhac — mã document_other_person), không từ trigger 0032 (hai lớp trả cùng thân nên
  // so thân không phân biệt được): gỡ hai trigger trong CSDL THỬ — kiểm trước bỏ qua người giữ đã xoá thì lô chạy, 200. Đường mã số thuế / GPKD: bài (46) của src/modules/dang-ky/duyet-route.test.ts.
  for (const t of ["pty_person_document_cccd_one_person_ins", "pty_person_document_cccd_one_person_upd"]) w.sqlite.exec(`DROP TRIGGER ${t}`);
  const ccXoa = await duyet("DK_RBCCXOAA");
  assert.equal(ccXoa.json?.error?.code, "document_other_person", `duyệt phiếu — số CCCD: phải là 409 của kiểm trước — ${ccXoa.text}`);
  giong(ccXoa, await duyet("DK_RBCCSONG"), "duyệt phiếu — số CCCD");
  // Ruling 22 (vòng 3): tạo tài khoản KHÔNG «tạo hồ sơ mới» — số ĐĂNG NHẬP của tài khoản đã xoá vẫn giữ chỗ: 409 phone_taken có sẵn, giống hệt người giữ còn sống (câu kiểm số đăng nhập đứng
  // TRƯỚC bước so hồ sơ khớp). Còn so khớp MỀM (SĐT liên hệ / họ tên của hồ sơ) thì không thấy hồ sơ đã xoá: trùng họ tên của D không còn 409 party_match_exists — tạo được (chấp nhận, ruling 22).
  giong(await w.call("POST", "/api/staff", { as: SUP, body: { roles: ["SALES_STAFF"], fullName: "Người Mới Hai", phone: "0900000002" } }),
    await w.call("POST", "/api/staff", { as: SUP, body: { roles: ["SALES_STAFF"], fullName: "Người Mới Hai", phone: "0900000001" } }), "tạo tài khoản (so khớp mềm)");
  const trungTen = await w.call("POST", "/api/staff", { as: SUP, body: { roles: ["SALES_STAFF"], fullName: "Người Giữ Số Đã Xoá", phone: "0912181009" } });
  assert.equal(trungTen.status, 201, `trùng họ tên hồ sơ đã xoá: ${trungTen.text}`);
  assert.ok(!trungTen.text.includes(D), "thân không mang mã hồ sơ đã xoá");
  assert.equal(dem(w, "SELECT count(*) AS n FROM staff WHERE phone = '0912181009' AND party_id = ?", D), 0, "tài khoản mới không gắn vào hồ sơ đã xoá");
});

// ---- Task 5 vòng 2 (Bước 5): màn xác minh phiếu đăng ký (GET /api/dang-ky/phieu/:id) — GỢI Ý hồ sơ khớp (theo SĐT, tên, SỐ CCCD), gợi ý TỔ CHỨC khớp (mã số thuế, GPKD, tên) và dòng
// «lời mời vào tổ chức» KHÔNG nêu hồ sơ / tổ chức ở Thùng rác. Đối chứng còn sống cùng SĐT, cùng tên tổ chức: vẫn hiện (đường gợi ý chạy thật). Màn duyệt (xem-duyet) dùng CHUNG hàm dòng lời mời.
test("Task 5 vòng 2: màn xác minh phiếu đăng ký không gợi ý hồ sơ / tổ chức đã xoá, dòng lời mời của tổ chức đã xoá không nêu tên (đối chứng còn sống vẫn hiện)", async () => {
  const w = setup();
  const XM = sid(41);
  seedStaff(w.sqlite, { id: XM, phone: "0900000085", name: "Quản Lý Bán Hàng", perms: ["SALES_MANAGER", "SALES"] });
  w.sqlite.exec(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol', 1, 'thử', 'thử', '${AT}', '${AT}', 'x', '${AT}', 'x')`);
  // Hai người cùng SĐT liên hệ 0652 846 001 (hoSo): D sẽ xoá và giữ số CCCD của phiếu; L còn sống.
  const D = hoSo(w, pid(41), "Người Gợi Ý Đã Xoá");
  const L = hoSo(w, pid(42), "Người Gợi Ý Còn Sống");
  w.sqlite.prepare("INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_date, created_at, updated_at) VALUES (?, ?, 'CCCD', ?, ?, '2021-05-01', ?, ?)")
    .run(crypto.randomUUID(), D, "079655000281", "079655000281", AT, AT);
  // Hai tổ chức CÙNG TÊN: O sẽ xoá (mã số thuế + GPKD trùng phiếu), LO còn sống (chỉ trùng tên). Mỗi tổ chức một lời mời ĐÃ HUỶ (không chặn lệnh Xoá — ruling 16 chỉ chặn lời mời đang giữ chỗ).
  const O = pid(43);
  const LO = pid(44);
  for (const [id, mst] of [[O, "4209876543"], [LO, "4209876544"]]) {
    w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Đại Lý Gợi Ý Trùng', 1, ?, ?)").run(id, AT, AT);
    w.sqlite.prepare("INSERT INTO pty_organization (party_id, legal_name, tax_code, created_at, updated_at) VALUES (?, 'Đại Lý Gợi Ý Trùng', ?, ?, ?)").run(id, mst, AT, AT);
    w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(`r-${id}`, id, AT, AT);
    w.sqlite.prepare("INSERT INTO pty_org_invite (id, org_party_id, phone_key, code_hash, status, expires_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, '0652846009', ?, 'MO', '2099-01-01T00:00:00.000Z', ?, ?, ?, ?)")
      .run(`lm-${id}`, id, `bam-${id}`, AT, SUP, AT, SUP);
    w.sqlite.prepare("UPDATE pty_org_invite SET status = 'DA_HUY', cancelled_by = ?, cancelled_at = ?, updated_at = ? WHERE id = ?").run(SUP, AT, AT, `lm-${id}`);
  }
  w.sqlite.prepare("INSERT INTO pty_organization_document (id, party_id, document_type_code, document_number, number_key, created_at, updated_at) VALUES (?, ?, 'GPKD', 'RBGPKD01', 'RBGPKD01', ?, ?)").run(crypto.randomUUID(), O, AT, AT);
  assert.equal((await xoaHs(w, QT, D)).status, 200);
  assert.equal((await xoaHs(w, QT, O)).status, 200);
  /** Phiếu CHỜ XÁC MINH: SĐT 0652 846 001, số CCCD của D, phần tổ chức trùng mã số thuế + GPKD của O và tên của cả hai, mã lời mời = lời mời đã huỷ của `org`. */
  const phieu = (id: string, org: string) => {
    w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, org_role_code, invite_id, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', 'TRAVEL_AGENCY', ?, ?, ?)").run(id, `lm-${org}`, AT, AT);
    w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', ?, ?, ?, ?)")
      .run(`ident-${id}`, id, `${id.toLowerCase()}@example.com`, `lh-${id.toLowerCase()}@example.com`, AT, AT);
    w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
        expiry_date, policy_id, consented_at, created_at, updated_at) VALUES (?, ?, 1, 'Phạm', 'Người Đăng Ký', '1990-05-06', '12 Đường Thử, Nha Trang', '0652 846 001', '0652846001', 'CCCD', '079655000281', '079655000281',
        '2021-01-02', 'Cục thử', '2040-01-02', 'pol', ?, ?, ?)`).run(`sub-${id}`, id, AT, AT, AT);
    w.sqlite.prepare(`INSERT INTO dk_submission_org (id, registration_id, version, display_name, legal_name, tax_code, tax_key, gpkd_number, gpkd_key, authority_confirmed_at, created_at, updated_at)
        VALUES (?, ?, 1, 'Đại Lý Gợi Ý Trùng', 'Đại Lý Gợi Ý Trùng', '4209876543', '4209876543', 'RBGPKD01', 'RBGPKD01', ?, ?, ?)`).run(`subo-${id}`, id, AT, AT, AT);
    w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ?, status = 'CHO_XAC_MINH' WHERE id = ?").run(AT, id);
  };
  phieu("DK_RBGOIYXA", O);
  phieu("DK_RBGOIYSO", LO);
  for (const as of [XM, SUP]) {
    const xa = await w.call("GET", "/api/dang-ky/phieu/DK_RBGOIYXA", { as });
    assert.equal(xa.status, 200, xa.text);
    // Gợi ý hồ sơ: chỉ L (theo SĐT) — D (SĐT, số CCCD) vắng; gợi ý tổ chức: chỉ LO (theo tên) — O (mã số thuế, GPKD, tên) vắng.
    assert.deepEqual(xa.json.goiY.map((g: { id: string; lyDo: string[] }) => [g.id, g.lyDo]), [[L, ["PHONE"]]], `${as}: gợi ý hồ sơ`);
    assert.deepEqual(xa.json.goiYToChuc.map((g: { id: string; lyDo: string[] }) => [g.id, g.lyDo]), [[LO, ["TEN"]]], `${as}: gợi ý tổ chức`);
    for (const dau of [D, "Người Gợi Ý Đã Xoá", O]) assert.ok(!xa.text.includes(dau), `${as}: màn xác minh lộ «${dau}»`);
    // Dòng lời mời của tổ chức đã xoá: còn câu trạng thái, không tên; đối chứng tổ chức còn sống: có tên.
    assert.equal(xa.json.loiMoiVaoToChuc.trangThai, "DA_HUY");
    assert.equal("tenToChuc" in xa.json.loiMoiVaoToChuc, false, `${as}: dòng lời mời nêu tên tổ chức đã xoá`);
    const so = await w.call("GET", "/api/dang-ky/phieu/DK_RBGOIYSO", { as });
    assert.equal(so.json.loiMoiVaoToChuc.tenToChuc, "Đại Lý Gợi Ý Trùng", `${as}: đối chứng còn sống`);
  }
});

// ---- Task 5 vòng 3: màn DUYỆT (GET /api/dang-ky/phieu/:id/xem-duyet) — dòng «lời mời vào tổ chức» của tổ chức đã xoá không nêu tên (cùng hàm với màn xác minh); đối chứng còn sống có tên.
test("Task 5 vòng 3: màn duyệt phiếu đăng ký — dòng lời mời của tổ chức đã xoá không nêu tên (đối chứng còn sống vẫn hiện)", async () => {
  const w = setup();
  const XM = sid(51);
  seedStaff(w.sqlite, { id: XM, phone: "0900000086", name: "Quản Lý Bán Hàng", perms: ["SALES_MANAGER", "SALES"] });
  w.sqlite.exec(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol', 1, 'thử', 'thử', '${AT}', '${AT}', 'x', '${AT}', 'x')`);
  const O = pid(51);
  const LO = pid(52);
  for (const [id, ten] of [[O, "Đại Lý Duyệt Đã Xoá"], [LO, "Đại Lý Duyệt Còn Sống"]]) {
    w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', ?, 1, ?, ?)").run(id, ten, AT, AT);
    w.sqlite.prepare("INSERT INTO pty_organization (party_id, legal_name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, ten, AT, AT);
    w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(`r-${id}`, id, AT, AT);
    w.sqlite.prepare("INSERT INTO pty_org_invite (id, org_party_id, phone_key, code_hash, status, expires_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, '0652846019', ?, 'MO', '2099-01-01T00:00:00.000Z', ?, ?, ?, ?)")
      .run(`lm-${id}`, id, `bam-${id}`, AT, SUP, AT, SUP);
    w.sqlite.prepare("UPDATE pty_org_invite SET status = 'DA_HUY', cancelled_by = ?, cancelled_at = ?, updated_at = ? WHERE id = ?").run(SUP, AT, AT, `lm-${id}`);
  }
  // Hai phiếu tới CHỜ DUYỆT (bước «Đạt» gắn cổng tổ chức của lời mời ⇒ chạy TRƯỚC khi xoá O), rồi xoá O (lời mời đã huỷ không chặn — ruling 16).
  await phieuChoDuyet(w, "DK_RBDUYETX", "0912181021", "079655000291", XM, `lm-${O}`);
  await phieuChoDuyet(w, "DK_RBDUYETS", "0912181022", "079655000292", XM, `lm-${LO}`);
  assert.equal((await xoaHs(w, QT, O)).status, 200);
  for (const as of [ADM, SUP]) {
    const xa = await w.call("GET", "/api/dang-ky/phieu/DK_RBDUYETX/xem-duyet", { as });
    assert.equal(xa.status, 200, xa.text);
    assert.equal(xa.json.loiMoiVaoToChuc.trangThai, "DA_HUY", `${as}: ${xa.text}`);
    assert.equal("tenToChuc" in xa.json.loiMoiVaoToChuc, false, `${as}: màn duyệt nêu tên tổ chức đã xoá`);
    for (const dau of ["Đại Lý Duyệt Đã Xoá", O]) assert.ok(!xa.text.includes(dau), `${as}: màn duyệt lộ «${dau}»`);
    const so = await w.call("GET", "/api/dang-ky/phieu/DK_RBDUYETS/xem-duyet", { as });
    assert.equal(so.json.loiMoiVaoToChuc.tenToChuc, "Đại Lý Duyệt Còn Sống", `${as}: đối chứng còn sống`);
  }
});

// ---- Vòng sửa 1 sau soát Task 5 (I1 + m4 + m8; ruling 16): cổng hồ sơ đã xoá ở «Đạt», «Duyệt», «Từ chối» (bước xác minh, bước duyệt). Tổ chức của lời mời CHỈ vào cổng khi lời mời
// ĐANG GIỮ CHỖ cho đúng phiếu này (cùng vị từ với điều kiện chặn Xoá DEM_LOI_MOI_DANG_GIU_CUA_TAP — trường hợp ruling 16 chặn Xoá, nên cổng chỉ là lưới). Lời mời đã huỷ / không còn giữ:
// phiếu đi như phiếu không có mã (màn xác minh, màn duyệt nói đúng câu đó). Cổng xét SAU kiểm trạng thái chờ — trạng thái chờ là cổng xem của hai màn (phiếu đã xử lý không còn nội dung).
const LY_DO_TC = "KHONG_THUOC_DIEN";
const tuChoiXm = (w: W, as: string, id: string) => w.call("POST", `/api/dang-ky/phieu/${id}/tu-choi`, { as, body: { phienBan: 1, lyDo: LY_DO_TC } });
const tuChoiDy = (w: W, as: string, id: string) => w.call("POST", `/api/dang-ky/phieu/${id}/tu-choi-duyet`, { as, body: { phienBan: 1, lyDo: LY_DO_TC } });
const duyetDy = (w: W, as: string, id: string) => w.call("POST", `/api/dang-ky/phieu/${id}/duyet`, { as, body: { roleCode: "GUIDE_FREELANCE", phienBan: 1 } });
/** Tổ chức đại lý `id` có một lời mời `lm-<id>` (MỞ rồi ĐÃ HUỶ; hoặc ĐANG GIỮ CHỖ cho phiếu `giuCho`). */
function toChucCoLoiMoi(w: W, id: string, ten: string, giuCho: string | null = null): string {
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', ?, 1, ?, ?)").run(id, ten, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_organization (party_id, legal_name, created_at, updated_at) VALUES (?, ?, ?, ?)").run(id, ten, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES (?, ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(`r-${id}`, id, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_org_invite (id, org_party_id, phone_key, code_hash, status, expires_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, '0652846029', ?, 'MO', '2099-01-01T00:00:00.000Z', ?, ?, ?, ?)")
    .run(`lm-${id}`, id, `bam-${id}`, AT, SUP, AT, SUP);
  if (giuCho) w.sqlite.prepare("UPDATE pty_org_invite SET status = 'GIU_CHO_PHIEU', held_registration_id = ?, updated_at = ? WHERE id = ?").run(giuCho, AT, `lm-${id}`);
  else w.sqlite.prepare("UPDATE pty_org_invite SET status = 'DA_HUY', cancelled_by = ?, cancelled_at = ?, updated_at = ? WHERE id = ?").run(SUP, AT, AT, `lm-${id}`);
  return id;
}
/** Hồ sơ vào Thùng rác bằng CHÈN TAY (lệnh Xoá thật bị điều kiện chặn — phiếu chờ trỏ hồ sơ, lời mời đang giữ chỗ): khuôn src/thung-rac-ho-so-route-ghi.test.ts. */
const thungRacTay = (w: W, p: string) =>
  w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'HO_SO', ?, ?, ?, ?, ?, ?)")
    .run(crypto.randomUUID(), p, AT, SUP, AT, SUP, AT, SUP);
function nguoiPhieu(w: W, n: number): { XM: string; HR: string } {
  const XM = sid(n);
  const HR = sid(n + 1);
  seedStaff(w.sqlite, { id: XM, phone: `09000001${n}`, name: "Quản Lý Bán Hàng", perms: ["SALES_MANAGER", "SALES"] });
  seedStaff(w.sqlite, { id: HR, phone: `09000001${n + 1}`, name: "Nhân Sự", perms: ["HR"] });
  w.sqlite.exec(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol', 1, 'thử', 'thử', '${AT}', '${AT}', 'x', '${AT}', 'x')`);
  return { XM, HR };
}
const trangThaiPhieu = (w: W, id: string): string => (w.q("SELECT status FROM dk_registration WHERE id = ?", id)[0] as { status: string }).status;

test("vòng sửa 1 (I1): phiếu dùng lời mời ĐÃ HUỶ của tổ chức đã xoá — «Từ chối» ở bước duyệt, «Duyệt», «Trả về» rồi «Từ chối» ở bước xác minh đều chạy như đối chứng tổ chức còn sống", async () => {
  const w = setup();
  const { XM, HR } = nguoiPhieu(w, 81);
  const O = toChucCoLoiMoi(w, pid(81), "Đại Lý Mời Huỷ Đã Xoá");
  const LO = toChucCoLoiMoi(w, pid(82), "Đại Lý Mời Huỷ Còn Sống");
  // Mỗi việc một cặp phiếu CHỜ DUYỆT (lời mời đã huỷ của O / của LO), tới chờ duyệt bằng route thật.
  const cap = { tcd: ["DK_VSTCDXOA", "DK_VSTCDSON"], duy: ["DK_VSDUYXOA", "DK_VSDUYSON"], tve: ["DK_VSTVEXOA", "DK_VSTVESON"] } as const;
  let n = 10;
  for (const [x, s] of Object.values(cap)) {
    await phieuChoDuyet(w, x, `09121820${n}`, `07965500${n}11`, XM, `lm-${O}`);
    await phieuChoDuyet(w, s, `09121820${n + 1}`, `07965500${n + 1}11`, XM, `lm-${LO}`);
    n += 2;
  }
  assert.equal((await xoaHs(w, QT, O)).status, 200, "lời mời đã huỷ không chặn lệnh Xoá tổ chức (ruling 16)");
  const traVeRoiTuChoi = async (as: string, id: string) => {
    const tv = await w.call("POST", `/api/dang-ky/phieu/${id}/tra-ve-xac-minh`, { as, body: { phienBan: 1 } });
    assert.equal(tv.status, 200, tv.text);
    return tuChoiXm(w, XM, id);
  };
  for (const [viec, goi, [x, s], trangThai] of [
    ["từ chối ở bước duyệt", (id: string) => tuChoiDy(w, HR, id), cap.tcd, "TU_CHOI"],
    ["duyệt", (id: string) => duyetDy(w, HR, id), cap.duy, "DA_DUYET"],
    ["trả về rồi từ chối ở bước xác minh", (id: string) => traVeRoiTuChoi(HR, id), cap.tve, "TU_CHOI"],
  ] as const) {
    const song = await goi(s);
    assert.equal(song.status, 200, `${viec} (đối chứng tổ chức còn sống): ${song.text}`);
    const xoa = await goi(x);
    assert.equal(xoa.status, 200, `${viec} — lời mời ĐÃ HUỶ của tổ chức ở Thùng rác không được chặn: ${xoa.text}`);
    assert.deepEqual(xoa.json, song.json, `${viec}: thân khác đối chứng còn sống`);
    assert.equal(trangThaiPhieu(w, x), trangThai, viec);
    for (const dau of ["Đại Lý Mời Huỷ Đã Xoá", O]) assert.ok(!xoa.text.includes(dau), `${viec}: thân lộ «${dau}»`);
  }
  // «Duyệt» đi như phiếu không có mã: không quan hệ nào tới O, lời mời giữ nguyên ĐÃ HUỶ, O vẫn ở Thùng rác.
  assert.equal(dem(w, "SELECT count(*) AS n FROM pty_party_relationship WHERE from_party_id = ?1 OR to_party_id = ?1", O), 0, "duyệt không nối gì vào tổ chức đã xoá");
  assert.equal((w.q("SELECT status FROM pty_org_invite WHERE id = ?", `lm-${O}`)[0] as { status: string }).status, "DA_HUY");
  assert.equal(dongMoHs(w, O).length, 1, "tổ chức vẫn ở Thùng rác");
});

test("vòng sửa 1 (I1, m4): lời mời ĐANG GIỮ CHỖ cho phiếu / hồ sơ khớp ở Thùng rác (chèn tay) ⇒ «Từ chối» hai bước, «Duyệt» 410; «Đạt» gắn hồ sơ có sẵn / người giới thiệu đã xoá ⇒ 410; không dòng nào đổi", async () => {
  const w = setup();
  const { XM, HR } = nguoiPhieu(w, 83);
  const DA_XOA = { error: { code: "da_xoa", message: CAU_DA_XOA } };
  // (a) Lời mời ĐANG GIỮ CHỖ cho đúng phiếu: một phiếu chờ xác minh, một phiếu chờ duyệt; tổ chức vào Thùng rác bằng chèn tay (ruling 16 chặn lệnh Xoá thật).
  const OX = toChucCoLoiMoi(w, pid(83), "Đại Lý Giữ Chỗ Một", "DK_VSGIUXMA");
  const OD = toChucCoLoiMoi(w, pid(84), "Đại Lý Giữ Chỗ Hai", "DK_VSGIUDYA");
  await phieuChoXacMinh(w, "DK_VSGIUXMA", "0912182030", "079655003011", XM, `lm-${OX}`);
  await phieuChoDuyet(w, "DK_VSGIUDYA", "0912182031", "079655003111", XM, `lm-${OD}`);
  // (b) Hồ sơ khớp của phiếu chờ duyệt (gắn hồ sơ có sẵn M) vào Thùng rác bằng chèn tay.
  const M = hoSo(w, pid(85), "Hồ Sơ Khớp Chèn Tay");
  await phieuChoDuyet(w, "DK_VSKHOPMA", "0912182032", "079655003211", XM, null, { hoSo: { kieu: "CO_SAN", partyId: M } });
  for (const p of [OX, OD, M]) thungRacTay(w, p);
  const chup = () => ({ phieu: w.q("SELECT * FROM dk_registration ORDER BY id"), loiMoi: w.q("SELECT * FROM pty_org_invite ORDER BY id"), quanHe: w.q("SELECT * FROM pty_party_relationship ORDER BY id") });
  const truoc = chup();
  for (const [viec, r] of [
    ["từ chối ở bước xác minh — lời mời đang giữ", await tuChoiXm(w, XM, "DK_VSGIUXMA")],
    ["từ chối ở bước duyệt — lời mời đang giữ", await tuChoiDy(w, HR, "DK_VSGIUDYA")],
    ["duyệt — lời mời đang giữ", await duyetDy(w, HR, "DK_VSGIUDYA")],
    ["từ chối ở bước duyệt — hồ sơ khớp", await tuChoiDy(w, HR, "DK_VSKHOPMA")],
    ["duyệt — hồ sơ khớp", await duyetDy(w, HR, "DK_VSKHOPMA")],
  ] as const) {
    assert.equal(r.status, 410, `${viec}: ${r.text}`);
    assert.deepEqual(r.json, DA_XOA, viec);
  }
  assert.deepEqual(chup(), truoc, "410 không đổi dòng nào (phiếu, lời mời, quan hệ)");
  // (c) «Đạt» với hồ sơ có sẵn / người giới thiệu là hồ sơ ĐÃ XOÁ bằng route thật ⇒ 410; đối chứng hồ sơ còn sống ⇒ 200.
  const D = hoSo(w, pid(86), "Hồ Sơ Đạt Đã Xoá");
  const L = hoSo(w, pid(87), "Hồ Sơ Đạt Còn Sống");
  assert.equal((await xoaHs(w, QT, D)).status, 200);
  await phieuChoXacMinh(w, "DK_VSDATXOA", "0912182033", "079655003311", XM);
  await phieuChoXacMinh(w, "DK_VSDATSON", "0912182034", "079655003411", XM);
  const dat = (id: string, than: Record<string, unknown>) => w.call("POST", `/api/dang-ky/phieu/${id}/dat`, { as: XM, body: { phienBan: 1, ...than } });
  for (const [viec, than] of [["gắn hồ sơ có sẵn đã xoá", { hoSo: { kieu: "CO_SAN", partyId: D } }], ["người giới thiệu đã xoá", { hoSo: { kieu: "MOI" }, nguoiGioiThieuPartyId: D }]] as const) {
    const r = await dat("DK_VSDATXOA", than);
    assert.equal(r.status, 410, `«Đạt» — ${viec}: ${r.text}`);
    assert.deepEqual(r.json, DA_XOA);
  }
  assert.equal(trangThaiPhieu(w, "DK_VSDATXOA"), "CHO_XAC_MINH", "«Đạt» bị chặn không đổi phiếu");
  const song = await dat("DK_VSDATSON", { hoSo: { kieu: "CO_SAN", partyId: L } });
  assert.equal(song.status, 200, `đối chứng hồ sơ còn sống: ${song.text}`);
});

// ---- Ruling 24 — bài ghim vế «staff_id, party_id của phiếu chỉ có sau khi duyệt» (lý do TEP_PHIEU_DANG_KY của tests/audit/thung-rac-ho-so-khung.mjs; đợt sửa cuối Task 7b mục 5) --------
// Lý do «tệp phiếu không bao giờ trả tệp của bản ghi đã xoá» dựa vào: phiếu CHỜ XÁC MINH chưa có tài khoản / hồ sơ sinh ra. Quét MÃ (mọi tệp .ts không phải bài ở src/, mọi migration):
// mọi câu ghi `dk_registration` có gán `party_id` / `staff_id` (đúng tên cột, không tính match_party_id…) chỉ được là MỘT câu — câu duyệt `registration_approve`, đổi phiếu CHỜ DUYỆT
// sang ĐÃ DUYỆT trong cùng câu. Câu mới gán hai cột đó (kể cả đặt NULL) ⇒ đỏ: xét lại lý do TEP_PHIEU_DANG_KY trước khi sửa bài.
test("ruling 24 (bài ghim TEP_PHIEU_DANG_KY): chỉ câu duyệt registration_approve gán staff_id / party_id của phiếu đăng ký — quét mọi câu ghi dk_registration ở mã và migration", () => {
  const goc = new URL("..", import.meta.url);
  const tep = [
    ...(readdirSync(new URL("src/", goc), { recursive: true }) as string[]).filter((f) => f.endsWith(".ts") && !f.endsWith(".test.ts")).map((f) => `src/${f}`),
    ...readdirSync(new URL("migrations/", goc)).filter((f) => f.endsWith(".sql")).map((f) => `migrations/${f}`),
  ];
  assert.ok(tep.length > 300, `chống bài rỗng: ${tep.length} tệp`);
  const GAN = /(?<![a-z_])(?:party_id|staff_id)\s*=/;
  const capNhat: { tep: string; set: string; where: string }[] = [];
  const chen: { tep: string; cot: string }[] = [];
  for (const f of tep) {
    const text = readFileSync(new URL(f, goc), "utf8");
    for (const m of text.matchAll(/UPDATE\s+dk_registration\s+SET\s+([\s\S]*?)\s+WHERE\s+([\s\S]*?)(?=[`";]|$)/g)) capNhat.push({ tep: f, set: m[1]!, where: m[2]! });
    for (const m of text.matchAll(/INSERT\s+(?:OR\s+\w+\s+)?INTO\s+dk_registration\s*\(([^)]*)\)/g)) chen.push({ tep: f, cot: m[1]! });
  }
  assert.ok(capNhat.length >= 8 && chen.length >= 1, `chống bài rỗng: ${capNhat.length} câu sửa, ${chen.length} câu chèn dk_registration`);
  assert.deepEqual(chen.filter((c) => /(?<![a-z_])(?:party_id|staff_id)(?![a-z_])/.test(c.cot)).map((c) => c.tep), [], "câu CHÈN phiếu không được mang sẵn tài khoản / hồ sơ sinh ra");
  const gan = capNhat.filter((c) => GAN.test(c.set) && !c.tep.endsWith("xoa-han-loai-repo.ts")); // ADR-0291: ghi rỗng phiếu xoá hẳn đặt hai cột về NULL; mọi tệp của phiếu mất cùng lô
  assert.equal(gan.length, 1, `đúng MỘT câu gán staff_id / party_id của phiếu: ${gan.map((c) => `${c.tep}: SET ${c.set.slice(0, 80)}`).join(" | ")}`);
  assert.equal(gan[0]!.tep, "src/modules/dang-ky/repository.ts");
  assert.match(gan[0]!.set, /status\s*=\s*'DA_DUYET'/, "câu gán cũng đổi phiếu sang ĐÃ DUYỆT");
  assert.match(gan[0]!.where, /status\s*=\s*'CHO_DUYET'/, "chỉ phiếu CHỜ DUYỆT (đã qua xác minh)");
});

// ---- Vòng sửa 2 sau soát Task 5 (ruling 24 a, phần màn phiếu): GET /api/dang-ky/phieu/:id của phiếu mà TÀI KHOẢN SINH RA từ nó (staff_id) hoặc hồ sơ của tài khoản đó (party_id) ở Thùng rác
// ⇒ 410 câu chung cho ghế xem được phiếu (Quản lý bán hàng — trước khi xoá nhận màn tóm tắt 200); Toàn quyền mở thẳng được (ruling 8a); ghế không xem được phiếu giữ 403. Phiếu chỉ KHỚP / khai trùng
// số với hồ sơ đã xoá (người đăng ký còn sống) vẫn hiện — bài «(ruling 23)» của src/modules/dang-ky/xac-minh-route.test.ts.
test("vòng sửa 2 (ruling 24 a): màn phiếu đăng ký mà tài khoản sinh ra từ phiếu (hoặc hồ sơ của nó) ở Thùng rác ⇒ 410 với ghế xem được phiếu, Toàn quyền mở thẳng, ghế khác 403 như cũ", async () => {
  const w = setup();
  const { XM, HR } = nguoiPhieu(w, 93);
  const ids = { tk: "DK_VSHAITKX", hs: "DK_VSHAIHSX", song: "DK_VSHAISON" };
  const tepCua = new Map<string, string>();
  let n = 50;
  for (const id of Object.values(ids)) {
    await phieuChoDuyet(w, id, `09121820${n}`, `07965500${n}11`, XM);
    // Ảnh CCCD người đăng ký đã tải (tệp chờ đã lưu) — lô duyệt sẽ chuyển sang hồ sơ (ruling 24 sửa, phần tệp).
    const tid = crypto.randomUUID();
    const khoa = `pty/${crypto.randomUUID().replace(/-/g, "")}`;
    w.sqlite.prepare(`INSERT INTO pty_registration_attachment (id, registration_id, slot, storage_key, content_kind, byte_size, content_hash, created_at, created_by, updated_at, updated_by)
       VALUES (?, ?, 'CCCD_MAT_TRUOC', ?, 'png', 16, ?, ?, 'ident', ?, 'ident')`).run(tid, id, khoa, "e".repeat(64), AT, AT);
    await w.r2.put(khoa, new TextEncoder().encode(`PNG 07965500${n}11`));
    w.sqlite.prepare("UPDATE pty_registration_attachment SET stored_at = ? WHERE id = ?").run(AT, tid);
    tepCua.set(id, tid);
    n++;
    const d = await duyetDy(w, HR, id);
    assert.equal(d.status, 200, d.text);
  }
  const cua = (id: string) => w.q("SELECT staff_id, party_id FROM dk_registration WHERE id = ?", id)[0] as { staff_id: string; party_id: string };
  // (1) tài khoản sinh ra bị xoá bằng route thật (một lô: tài khoản + hồ sơ của nó); (2) CHỈ hồ sơ của tài khoản vào Thùng rác — chèn tay (lệnh Xoá hồ sơ gắn tài khoản đi qua màn tài khoản).
  assert.equal((await xoaTk(w, SUP, cua(ids.tk).staff_id)).status, 200);
  thungRacTay(w, cua(ids.hs).party_id);
  const cha = (as: string, id: string) => w.call("GET", `/api/dang-ky/phieu/${id}`, { as });
  const DA_XOA = { error: { code: "da_xoa", message: CAU_DA_XOA } };
  const song = await cha(XM, ids.song);
  assert.equal(song.status, 200, `đối chứng: tài khoản còn sống — màn tóm tắt: ${song.text}`);
  assert.equal(song.json.daXuLy, true);
  for (const id of [ids.tk, ids.hs]) {
    const r = await cha(XM, id);
    assert.equal(r.status, 410, `${id} · Quản lý bán hàng: ${r.text}`);
    assert.deepEqual(r.json, DA_XOA);
    const tq = await cha(SUP, id);
    assert.equal(tq.status, 200, `${id} · Toàn quyền mở thẳng (ruling 8a): ${tq.text}`);
    assert.equal(tq.json.daXuLy, true);
    for (const ghe of [ADM, HR, A]) {
      const x = await cha(ghe, id);
      const s = await cha(ghe, ids.song);
      assert.equal(s.status, 403, `${ghe} (đối chứng): ${s.text}`);
      assert.deepEqual([x.status, x.json], [s.status, s.json], `${id} · ${ghe}: ghế không xem được phiếu giữ 403`);
    }
  }
  // Ruling 24 (sửa) — phần TỆP: lô duyệt đã CHUYỂN ảnh sang hồ sơ (transferred_at); route tệp của phiếu trả 403 cho MỌI ghế, phiếu của tài khoản đã xoá GIỐNG HỆT phiếu còn sống (không 410 — không
  // dò được việc xoá). Đây là sự thật mà lý do KHONG_VOI_TOI_HO_SO của route này dựa vào (tests/audit/thung-rac-ho-so-khung.mjs).
  for (const id of Object.values(ids)) {
    assert.equal((w.q("SELECT transferred_at IS NOT NULL AS c FROM pty_registration_attachment WHERE id = ?", tepCua.get(id))[0] as { c: number }).c, 1, `${id}: lô duyệt chuyển ảnh sang hồ sơ`);
  }
  const tep = (as: string, id: string) => w.call("GET", `/api/dang-ky/phieu/${id}/tep/${tepCua.get(id)}`, { as });
  for (const ghe of [XM, SUP, ADM, HR, A]) {
    const s = await tep(ghe, ids.song);
    assert.equal(s.status, 403, `tệp phiếu đã duyệt (đối chứng) · ${ghe}: ${s.text.slice(0, 120)}`);
    for (const id of [ids.tk, ids.hs]) {
      const x = await tep(ghe, id);
      assert.deepEqual([x.status, x.json], [s.status, s.json], `tệp phiếu ${id} · ${ghe}: giống hệt phiếu còn sống`);
    }
  }
});

test("vòng sửa 1 (m8 + hệ quả phụ của I1): phiếu ĐÃ KẾT THÚC mà hồ sơ khớp bị xoá về sau ⇒ «Duyệt», «Từ chối» ở bước duyệt trả 409 «không còn chờ» GIỐNG HỆT đối chứng còn sống (kể cả Nhân sự — ghế không xem Danh bạ)", async () => {
  const w = setup();
  const { XM, HR } = nguoiPhieu(w, 88);
  const P1 = hoSo(w, pid(88), "Hồ Sơ Phiếu Cũ Đã Xoá");
  const P2 = hoSo(w, pid(89), "Hồ Sơ Phiếu Cũ Còn Sống");
  await phieuChoDuyet(w, "DK_VSKTXOAA", "0912182040", "079655004011", XM, null, { hoSo: { kieu: "CO_SAN", partyId: P1 } });
  await phieuChoDuyet(w, "DK_VSKTSONG", "0912182041", "079655004111", XM, null, { hoSo: { kieu: "CO_SAN", partyId: P2 } });
  for (const id of ["DK_VSKTXOAA", "DK_VSKTSONG"]) assert.equal((await tuChoiDy(w, HR, id)).status, 200, `kết thúc phiếu ${id}`);
  assert.equal((await xoaHs(w, QT, P1)).status, 200, "phiếu đã kết thúc không chặn lệnh Xoá hồ sơ");
  for (const as of [HR, SUP]) {
    for (const [viec, goi] of [["duyệt", duyetDy], ["từ chối ở bước duyệt", tuChoiDy]] as const) {
      const xoa = await goi(w, as, "DK_VSKTXOAA");
      const song = await goi(w, as, "DK_VSKTSONG");
      assert.equal(song.status, 409, `${viec} · ${as} (đối chứng): ${song.text}`);
      assert.equal(xoa.status, 409, `${viec} · ${as}: phiếu đã kết thúc phải nói «không còn chờ», không 410 — ${xoa.text}`);
      assert.deepEqual(xoa.json, song.json, `${viec} · ${as}`);
    }
  }
});

// ---- Ruling 21 (vòng 3): hàng chờ dọn ảnh hết lý do giữ (GET /api/parties/anh-can-xoa — Quản trị + Toàn quyền) GIỮ dòng của hồ sơ đã xoá (ảnh vẫn phải dọn đúng hạn — khuôn Phần 1: ảnh
// của đơn đã xoá vẫn dọn) nhưng thay tên bằng chữ trung tính (không mã hồ sơ); lệnh dọn chạy được trên ảnh đó. Đối chứng còn sống giữ tên.
test("ruling 21: hàng chờ dọn ảnh giữ dòng của hồ sơ đã xoá, thay tên bằng chữ trung tính; dọn được (đối chứng còn sống giữ tên)", async () => {
  const w = setup();
  const D = hoSo(w, pid(61), "Người Ảnh Đã Xoá");
  const L = hoSo(w, pid(62), "Người Ảnh Còn Sống");
  const anh = (p: string, n: number): string => {
    const id = `0e238335-0000-4000-8000-${String(n).padStart(12, "0")}`;
    w.sqlite.prepare(`INSERT INTO pty_attachment (id, party_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at, updated_by)
       VALUES (?, ?, ?, 'jpg', 3, ?, ?, ?, 'x', ?, 'x')`).run(id, p, `pty/${id.replace(/-/g, "")}`, "c".repeat(64), AT, AT, AT);
    return id;
  };
  const anhD = anh(D, 61);
  const anhL = anh(L, 62);
  assert.equal((await xoaHs(w, QT, D)).status, 200);
  for (const as of [QT, SUP]) {
    const r = await w.call("GET", "/api/parties/anh-can-xoa", { as });
    assert.equal(r.status, 200, r.text);
    const ten = new Map(r.json.anh.map((x: { id: string; tenHoSo: string }) => [x.id, x.tenHoSo]));
    assert.equal(ten.get(anhD), CHU_HO_SO_DA_XOA, `${as}: dòng của hồ sơ đã xoá phải còn, tên thay bằng chữ trung tính`);
    assert.equal(ten.get(anhL), "Người Ảnh Còn Sống", `${as}: đối chứng còn sống`);
    for (const dau of ["Người Ảnh Đã Xoá", D]) assert.ok(!r.text.includes(dau), `${as}: hàng chờ dọn ảnh lộ «${dau}»`);
  }
  const don = await w.call("POST", "/api/parties/anh-can-xoa/xoa", { as: SUP, body: { ids: [anhD] } });
  assert.equal(don.status, 200, don.text);
  assert.equal(don.json.daQuyet, 1, `ảnh của hồ sơ đã xoá vẫn dọn được: ${don.text}`);
});

// ---- Ruling 20 sửa (vòng 4): TẢI tệp ảnh giấy tờ (GET /api/parties/:id/documents/:did/tep/:tid — ô party.attachment.view, chỉ Toàn quyền) của hồ sơ đã xoá ⇒ 410 «Dữ liệu này đã bị
// xoá» cho MỌI ghế tải được, KỂ CẢ Toàn quyền (như «xem đủ số» — POST …/reveal; khôi phục trước rồi xem). Không ghi nhật ký «đã xem tệp», không đọc kho. Đối chứng còn sống: 200, đủ byte.
test("ruling 20 (vòng 4): tải tệp ảnh giấy tờ của hồ sơ đã xoá ⇒ 410 cả Toàn quyền, không nhật ký, không đọc kho; đối chứng còn sống tải được", async () => {
  const w = setup();
  const D = hoSo(w, pid(71), "Người Tệp Đã Xoá");
  const L = hoSo(w, pid(72), "Người Tệp Còn Sống");
  const tep = async (p: string, n: number): Promise<string> => {
    const doc = `0e238336-0000-4000-8000-${String(n).padStart(12, "0")}`;
    const id = `0e238337-0000-4000-8000-${String(n).padStart(12, "0")}`;
    const key = `pty/${id.replace(/-/g, "")}`;
    w.sqlite.prepare("INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_date, created_at, updated_at) VALUES (?, ?, 'CCCD', ?, ?, '2021-05-01', ?, ?)")
      .run(doc, p, `07965500${String(n).padStart(4, "0")}`, `07965500${String(n).padStart(4, "0")}`, AT, AT);
    w.sqlite.prepare(`INSERT INTO pty_attachment (id, party_id, storage_key, content_kind, byte_size, content_hash, stored_at, created_at, created_by, updated_at, updated_by)
       VALUES (?, ?, ?, 'png', 3, ?, ?, ?, 'x', ?, 'x')`).run(id, p, key, "c".repeat(64), AT, AT, AT);
    w.sqlite.prepare("INSERT INTO pty_attachment_link (attachment_id, target_kind, target_id, created_at, created_by, updated_at, updated_by) VALUES (?, 'PERSON_DOCUMENT', ?, ?, 'x', ?, 'x')").run(id, doc, AT, AT);
    await w.r2.put(key, new TextEncoder().encode(`PNG ảnh của ${p}`));
    return `/api/parties/${p}/documents/${doc}/tep/${id}`;
  };
  const duongD = await tep(D, 71);
  const duongL = await tep(L, 72);
  assert.equal((await w.call("GET", duongD, { as: SUP })).status, 200, "còn sống: Toàn quyền tải được");
  assert.equal((await xoaHs(w, QT, D)).status, 200);
  const nk = () => dem(w, "SELECT count(*) AS n FROM audit_log WHERE action = 'party_attachment_viewed'");
  const truocNk = nk();
  const truocGet = w.r2.soLan.get;
  const xa = await w.call("GET", duongD, { as: SUP });
  assert.equal(xa.status, 410, `Toàn quyền tải tệp của hồ sơ đã xoá: ${xa.text}`);
  assert.equal(xa.json.error.message, CAU_DA_XOA);
  assert.equal(nk(), truocNk, "410 không ghi nhật ký «đã xem tệp»");
  assert.equal(w.r2.soLan.get, truocGet, "410 không đọc kho");
  assert.equal((await w.call("GET", duongD, { as: ADM })).status, 403, "ghế không có ô tải tệp giữ 403 cũ");
  const song = await w.call("GET", duongL, { as: SUP });
  assert.equal(song.status, 200, song.text);
  assert.ok(song.text.includes(L), "đối chứng còn sống: đủ byte");
});

// ---- Vòng sửa 1 sau soát Task 5 (I3 — kế hoạch «Trọng tâm soát 4», bài ở Task 2 VÀ Task 5): phiếu xoá dữ liệu cá nhân (HC 5.24; ADR-0164 Đ3) của hồ sơ / tài khoản ĐANG Ở THÙNG RÁC vẫn xem,
// quyết và thực hiện TRỌN LÔ bằng ROUTE THẬT, đúng ghế xử lý hôm nay (xetXuLyPhieuXoa): hồ sơ không tài khoản — chỉ Toàn quyền (ghế khác: «không tài khoản» ⇒ như không có phiếu, GIỐNG HỆT hồ sơ còn
// sống); tài khoản Bán hàng — Quản trị (cấp bậc cho phép) và Toàn quyền. Phiếu gửi TRƯỚC khi xoá (phiếu đang chờ không chặn lệnh Xoá — Task 2). Sau thực hiện: giấy tờ, liên hệ ẩn danh, IP /
// User-Agent của sổ phiên làm rỗng, bản ghi VẪN ở Thùng rác, mọi luật mức fail = 0. Task 5 không chạm đường phiếu xoá (không lọc, không cổng — MIEN_GHI_HO_SO): bài giữ chống thoái lui.
test("Trọng tâm soát 4 (vòng sửa 1, I3): phiếu xoá dữ liệu cá nhân của hồ sơ / tài khoản ở Thùng rác — xem, từ chối, thực hiện trọn lô bằng route thật, đúng ghế xử lý hôm nay", async () => {
  const w = setup();
  const cccd = (p: string, so: string) => w.sqlite.prepare("INSERT INTO pty_person_document (id, party_id, document_type_code, document_number, number_key, issued_date, created_at, updated_at) VALUES (?, ?, 'CCCD', ?, ?, '2021-05-01', ?, ?)")
    .run(crypto.randomUUID(), p, so, so, AT, AT);
  /** Phiếu xoá của hồ sơ không tài khoản (không ai tự gửi được — chèn như dữ liệu cũ, khuôn src/giay-to-khong-lo-so.test.ts); người gửi QT (không phải người xử lý ở đây). */
  const phieuXoaTay = (p: string): string => {
    const id = crypto.randomUUID();
    w.sqlite.prepare("INSERT INTO pty_erasure_request (id, party_id, status, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'CHO_XU_LY', ?, ?, ?, ?)").run(id, p, AT, QT, AT, QT);
    return id;
  };
  const D1 = hoSo(w, pid(101), "Khách Phiếu Xoá Một");
  const D2 = hoSo(w, pid(102), "Khách Phiếu Xoá Hai");
  const L = hoSo(w, pid(103), "Khách Phiếu Xoá Còn Sống");
  cccd(D1, "079655010111");
  const [pD1, pD2, pL] = [D1, D2, L].map(phieuXoaTay);
  // Tài khoản Bán hàng B (thực hiện — Quản trị) và A (từ chối — Toàn quyền) tự gửi phiếu bằng route thật; B có CCCD và một phiên cũ mang IP / User-Agent.
  cccd(`pty-${B}`, "079655010211");
  // Soát Task 5 (Trọng tâm soát 4): hồ sơ của B (dựng bằng seedStaff) vốn không có liên hệ ⇒ khẳng định «liên hệ đã ẩn danh» đúng rỗng. Gieo một liên hệ như hồ sơ dựng bằng hoSo().
  w.sqlite.prepare("INSERT INTO pty_contact_point (id, party_id, contact_kind_code, value, value_normalized, is_primary, valid_from_date, created_at, updated_at) VALUES (?, ?, 'PHONE', '0652 846 001', '0652846001', 1, '2026-01-01', ?, ?)")
    .run(`c-pty-${B}`, `pty-${B}`, AT, AT);
  w.sqlite.prepare(`INSERT INTO aut_session (id, staff_id, method, single, device_label, user_agent, ip, created_at, last_seen_at, expires_at, ended_at, end_reason, created_by, updated_at)
     VALUES ('phien-cu-b', ?, 'PIN', 0, 'Máy cũ', 'Trình duyệt thử', '203.0.113.9', ?, ?, ?, ?, 'dang_xuat', ?, ?)`).run(B, AT, AT, AT, AT, B, AT);
  for (const tk of [B, A]) {
    const r = await w.call("POST", "/api/parties/cua-toi/phieu-xoa", { as: tk, body: { xacNhan: true } });
    assert.equal(r.status, 201, `${tk} gửi phiếu xoá: ${r.text}`);
  }
  const phieuCua = (p: string): string => (w.q("SELECT id FROM pty_erasure_request WHERE party_id = ? AND status = 'CHO_XU_LY'", p)[0] as { id: string }).id;
  const [pB, pA] = [`pty-${B}`, `pty-${A}`].map(phieuCua);
  for (const p of [D1, D2]) assert.equal((await xoaHs(w, QT, p)).status, 200, "phiếu xoá đang chờ không chặn lệnh Xoá hồ sơ");
  for (const tk of [B, A]) assert.equal((await xoaTk(w, SUP, tk)).status, 200, "phiếu xoá đang chờ không chặn lệnh Xoá tài khoản");
  // XEM: hàng chờ và xem trước.
  const hangCho = async (as: string): Promise<Set<string>> => {
    const r = await w.call("GET", "/api/parties/phieu-xoa", { as });
    assert.equal(r.status, 200, r.text);
    return new Set((r.json.phieu as { id: string }[]).map((x) => x.id));
  };
  const cuaSup = await hangCho(SUP);
  for (const p of [pD1, pD2, pB, pA]) assert.ok(cuaSup.has(p), `Toàn quyền: hàng chờ có phiếu ${p} của bản ghi đã xoá`);
  const cuaAdm = await hangCho(ADM);
  assert.ok(cuaAdm.has(pB) && cuaAdm.has(pA), "Quản trị: hàng chờ có phiếu của tài khoản Bán hàng đã xoá (cấp bậc cho phép)");
  assert.deepEqual([cuaAdm.has(pD1), cuaAdm.has(pD2)], [cuaAdm.has(pL), cuaAdm.has(pL)], "Quản trị: phiếu của hồ sơ không tài khoản — như hồ sơ còn sống");
  for (const [as, p] of [[SUP, pD1], [SUP, pD2], [ADM, pB], [SUP, pA]] as const) {
    const r = await w.call("GET", `/api/parties/phieu-xoa/${p}`, { as });
    assert.equal(r.status, 200, `xem trước ${p}: ${r.text}`);
    assert.equal(r.json.xuLyDuoc, true, `xem trước ${p}: xử lý được — ${r.text}`);
  }
  const admXoa = await w.call("GET", `/api/parties/phieu-xoa/${pD1}`, { as: ADM });
  const admSong = await w.call("GET", `/api/parties/phieu-xoa/${pL}`, { as: ADM });
  assert.deepEqual([admXoa.status, admXoa.json], [admSong.status, admSong.json], "Quản trị xem phiếu của hồ sơ không tài khoản đã xoá: giống hệt hồ sơ còn sống");
  // QUYẾT: từ chối.
  for (const p of [pD2, pA]) {
    const r = await w.call("POST", `/api/parties/phieu-xoa/${p}/tu-choi`, { as: SUP, body: { lyDo: "CAN_GIU_THEO_LUAT" } });
    assert.equal(r.status, 200, `từ chối ${p}: ${r.text}`);
  }
  // THỰC HIỆN trọn lô: hồ sơ D1 (Toàn quyền), tài khoản B (Quản trị). Trước khi thực hiện, cả hai hồ sơ CÓ liên hệ mang số đó — khẳng định «đã ẩn danh» bên dưới có nghĩa.
  for (const p of [D1, `pty-${B}`]) assert.equal(dem(w, "SELECT count(*) AS n FROM pty_contact_point WHERE party_id = ? AND value IN ('0652 846 001', '0652846001')", p), 1, `${p}: có liên hệ trước khi thực hiện`);
  for (const [as, p] of [[SUP, pD1], [ADM, pB]] as const) {
    const r = await w.call("POST", `/api/parties/phieu-xoa/${p}/thuc-hien`, { as, body: { xacNhan: true } });
    assert.equal(r.status, 200, `thực hiện ${p}: ${r.text}`);
    assert.equal(r.json.ok, true);
  }
  const trangThai = (p: string) => (w.q("SELECT status FROM pty_erasure_request WHERE id = ?", p)[0] as { status: string }).status;
  assert.deepEqual([pD1, pB, pD2, pA].map(trangThai), ["DA_THUC_HIEN", "DA_THUC_HIEN", "TU_CHOI", "TU_CHOI"]);
  for (const p of [D1, `pty-${B}`]) {
    assert.equal(dem(w, "SELECT count(*) AS n FROM pty_person_document WHERE party_id = ? AND erased_at IS NULL", p), 0, `${p}: giấy tờ đã ẩn danh`);
    assert.equal(dem(w, "SELECT count(*) AS n FROM pty_contact_point WHERE party_id = ? AND value IN ('0652 846 001', '0652846001')", p), 0, `${p}: liên hệ đã ẩn danh`);
    assert.equal(dongMoHs(w, p).length, 1, `${p}: hồ sơ vẫn ở Thùng rác`);
  }
  assert.deepEqual(w.q("SELECT ip, user_agent FROM aut_session WHERE id = 'phien-cu-b'").map((x) => ({ ...(x as object) })), [{ ip: null, user_agent: null }], "IP / User-Agent của sổ phiên làm rỗng cùng lô");
  assert.equal(dongMoTk(w, B).length, 1, "tài khoản vẫn ở Thùng rác");
  assert.deepEqual(kiemDuLieu(w), { fail: 0, loi: [] }, "mọi luật mức fail = 0 sau khi thực hiện");
});
