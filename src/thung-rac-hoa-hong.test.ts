// ADR-0238 Phần 3, Task 3 — lệnh «Xoá» và «Khôi phục» VAI TRÒ (loại đối tác), CẤP ĐỘ ĐẠI LÝ, MỨC HOA HỒNG qua ROUTE THẬT (khung tests/audit/harness.mjs — router + mọi module trên SQLite
// dựng từ migrations; gốc lắp ráp thật nên điều kiện chặn ghép ở src/index.ts được chạy). Kế hoạch docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-3-cau-hinh.md Task 3: tiêu chí 1, 5, 7, 12
// của ADR-0238; «đã tắt là điều kiện bắt buộc» (ruling 11); từng thứ «đang áp» ⇒ 409 nêu đúng tên việc (ruling 5, 6, 10); câu gác đứng trước câu chèn (ruling 12); Trọng tâm 4, 5.
// Khuôn: src/thung-rac-dich-vu.test.ts (Task 2). Tên, số ở đây là dữ liệu GIẢ. Dữ liệu cấu hình con gieo qua lệnh thật hoặc bằng ĐÚNG bộ cột của câu chèn thật của module chủ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff, world } from "../tests/audit/harness.mjs";
import { A, ADM, PARTNER, SUP } from "../tests/audit/xac-nhan-khung.mjs";
import { CAU_DA_XOA, CHU_KHONG_NEU_LY_DO } from "./shared/thung-rac.ts";
import { CAU_NGOAI_PHAM_VI_THEO_LOAI, CAU_TU_CHOI_XOA } from "./shared/quyen-xoa.ts";
import { CAU_CHUA_KIEM_XOA, CAU_VUONG_XOA, MA_CON_VUONG, type MaVuongXoa } from "./shared/thung-rac-ho-so.ts";
import { CAU_CAP_CHUA_KHOA, CAU_CAP_KHONG_O_THUNG_RAC, CAU_LOAI_CHUA_TAT, CAU_LOAI_CO_SAN, CAU_LOAI_KHONG_O_THUNG_RAC, CAU_MUC_CON_AP, CAU_MUC_KHONG_O_THUNG_RAC } from "./shared/thung-rac-cau-hinh.ts";
import { mucDaNgungHoacHuy } from "./modules/pricing/rules.ts";

interface Check { code: string; sql: string; level: string; mode?: "rows"; dem?: (rows: unknown[]) => number }
const { CHECKS, demViPham } = (await import(new URL("../scripts/audit-checks.mjs", import.meta.url).href)) as { CHECKS: Check[]; demViPham: (c: Check, rows: unknown[]) => number };

const QT = "0e238361-0000-4000-8000-000000000001"; // Quản trị + Quyền xoá
const KT = "0e238361-0000-4000-8000-000000000002"; // Kế toán + Quyền xoá
const QL = "0e238361-0000-4000-8000-000000000003"; // Quản lý bán hàng + Quyền xoá (cấp riêng) — không có ô sửa bảng hoa hồng
const LAI = "0e238361-0000-4000-8000-000000000004"; // Kế toán + Đối tác + Quyền xoá (tài khoản lai, hình dạng kiểu cũ)
const AT = "2026-11-01T00:00:00.000Z";
const T0 = "2026-01-01T00:00:00.000Z";
const LY_DO_KP = "Xoá nhầm, lấy lại";

function setup(tuyChon: Record<string, unknown> = {}) {
  const w = world(tuyChon);
  seedStaff(w.sqlite, { id: A, phone: "0900000001", name: "An", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: PARTNER, phone: "0900000008", name: "Đối tác", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: QT, phone: "0907238361", name: "Quản Trị Xoá", perms: ["ADMIN", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: KT, phone: "0907238362", name: "Kế Toán Xoá", perms: ["ACCOUNTING", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: QL, phone: "0907238363", name: "Quản Lý Xoá", perms: ["SALES", "SALES_MANAGER", "DATA_TRASH"], vai: "SALES_MANAGER" });
  // ADR-0240 (R-STF-XOA-2): tài khoản có vai giữ «Quyền xoá» khi công tắc tắt phải có dòng «Cộng thêm» — đúng hình dữ liệu thật.
  w.sqlite.prepare("INSERT INTO stf_permission_adjustment (id, staff_id, permission_type_code, direction, reason, valid_from_at, created_at, updated_at) VALUES ('adj-ql-xoa-hh', ?, 'DATA_TRASH', 'ADD', 'cấp riêng', ?, ?, ?)").run(QL, AT, AT, AT);
  return w;
}
type W = ReturnType<typeof setup>;

const ngayVn = (n = 0): string => new Date(Date.now() + 7 * 3600_000 + n * 86_400_000).toISOString().slice(0, 10);
let soMa = 0;
const mid = (p: string) => `${p}-${++soMa}`;
const than = (lyDo: unknown) => (lyDo === undefined ? {} : { lyDo });
const ma = (r: { json: any }) => r.json?.error?.code;
const nhatKy = (w: W, action: string, id: string) =>
  (w.q("SELECT staff_id, target_type, target_id, detail FROM audit_log WHERE action = ? AND target_id = ?", action, id) as { staff_id: string; target_type: string; target_id: string; detail: string }[]).map((x) => ({ ...x }));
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
const cho = (ms = 5) => new Promise((r) => setTimeout(r, ms));

// ---- Vai trò (loại đối tác) ------------------------------------------------------------------------------------------------------------------------------------------
/** Thêm vai trò QUA ROUTE (Kế toán — ô partner.commission.write). Trả mã `LD_…`. */
async function themLoai(w: W, ten = mid("Vai thử")): Promise<string> {
  const r = await w.call("POST", "/api/pricing/loai-doi-tac", { as: KT, body: { ten } });
  assert.equal(r.status, 201, r.text);
  return r.json.loai.code as string;
}
async function tatLoai(w: W, code: string, bat = false) {
  const r = await w.call("POST", `/api/pricing/loai-doi-tac/${code}/${bat ? "bat" : "tat"}`, { as: KT });
  assert.equal(r.status, 200, r.text);
}
const xoaLoai = (w: W, as: string, code: string, lyDo?: unknown) => w.call("POST", `/api/pricing/loai-doi-tac/${code}/xoa`, { as, body: than(lyDo) });
const kpLoai = (w: W, as: string, code: string, lyDo: unknown) => w.call("POST", `/api/pricing/loai-doi-tac/${code}/khoi-phuc`, { as, body: than(lyDo) });
const dongMoLoai = (w: W, code: string) => (w.q("SELECT reason, deleted_by FROM pty_role_type_trash WHERE role_type_code = ? AND restored_at IS NULL", code) as { reason: string | null; deleted_by: string }[]).map((x) => ({ ...x }));
/** Hồ sơ cá nhân (khuôn gieo của bài 0199). */
function hoSo(w: W): string {
  const id = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', 'Người Thử', 1, ?, ?)").run(id, T0, T0);
  w.sqlite.prepare("INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, 'Thử', ?, ?)").run(id, T0, T0);
  return id;
}
/** Vai của hồ sơ — ĐÚNG bộ cột của câu `insert_role` (parties). */
const vai = (w: W, partyId: string, code: string, tu: string, den: string | null) =>
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, NULL, ?, ?, ?, 's', ?, 's')")
    .run(crypto.randomUUID(), partyId, code, tu, den, T0, T0);
/** Hồ sơ vào Thùng rác — ĐÚNG bộ cột của câu chèn `pty_party_trash` (parties/thung-rac-repo.ts). */
const hoSoVaoThungRac = (w: W, partyId: string) =>
  w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'HO_SO', ?, ?, NULL, ?, ?, ?, ?)")
    .run(crypto.randomUUID(), partyId, AT, SUP, AT, SUP, AT, SUP);
/** Cấp đang mở — ĐÚNG bộ cột của câu `rate_tier_insert`. */
function capMo(w: W): string {
  const code = `MT_${String(++soMa).padStart(8, "0").replace(/\d/g, (c) => "ABCDEFGHIJ"[Number(c)]!)}`;
  w.sqlite.prepare("INSERT INTO prc_rate_tier (code, name, name_key, active, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 1, ?, 's', ?, 's')").run(code, `Cấp ${code}`, code.toLowerCase(), T0, T0);
  return code;
}
/** Mức hoa hồng của vai trò — ĐÚNG bộ cột của câu `rule_insert` (pricing). */
const mucVai = (w: W, code: string, tu: string, den: string | null) => {
  const id = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO prc_commission_rule (id, target_party_id, target_role_code, scope, catalog_code, group_code, kind, rate_bp, per_pax_amount, valid_from_date, valid_to_date, note,
    created_at, created_by, updated_at, updated_by, target_tier_code) VALUES (?, NULL, ?, 'ALL', NULL, NULL, 'RATE', 300, NULL, ?, ?, NULL, ?, 's', ?, 's', NULL)`).run(id, code, tu, den, T0, T0);
  return id;
};
/** Gắn vai trò ↔ cấp — ĐÚNG bộ cột của câu `role_tier_insert`. */
const ganCap = (w: W, code: string, tier: string, tu: string, den: string | null) =>
  w.sqlite.prepare("INSERT INTO prc_role_tier (id, role_type_code, tier_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, 's', ?, 's')")
    .run(crypto.randomUUID(), code, tier, tu, den, T0, T0);
/** Luật bán theo dịch vụ — ĐÚNG bộ cột của câu chèn luật bán (khuôn bài Task 2). */
function luatBan(w: W, code: string, tu: string, den: string | null) {
  const dv = mid("ZLB").replace("-", "");
  w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES (?, 'Tour luật bán', 'perPax', 300000, 1, '2026-01-01', '2026-01-01')").run(dv);
  w.sqlite.prepare("INSERT INTO prc_sales_block (id, role_type_code, scope, catalog_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'SERVICE', ?, ?, ?, ?, 's', ?, 's')")
    .run(crypto.randomUUID(), code, dv, tu, den, T0, T0);
}
/** «Cấp cho đối tác tự đăng ký» — ĐÚNG bộ cột của câu `signup_tier_insert`. `tier` null = «Theo cấp của vai trò». */
const capDangKy = (w: W, code: string, tier: string | null, luc: string) =>
  w.sqlite.prepare("INSERT INTO prc_signup_tier_policy (id, role_type_code, tier_code, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, 's', ?, 's')")
    .run(crypto.randomUUID(), code, tier, luc, luc, luc);
/** Phiếu đăng ký: chèn ĐANG ĐIỀN (đúng câu PHIEU_MOI), đặt loại, rồi chuyển trạng thái theo đồ thị. */
function phieu(w: W, code: string, toi: ("CHO_XAC_MINH" | "TU_CHOI")[]) {
  const id = `DK_${String(++soMa).padStart(8, "0").replace(/\d/g, (c) => "ABCDEFGHIJ"[Number(c)]!)}`;
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, expires_at, created_at, created_by, updated_at, updated_by) VALUES (?, 'PERSON', 'DANG_DIEN', '', ?, ?, NULL, ?, NULL)").run(id, "2030-01-01T00:00:00.000Z", AT, AT);
  w.sqlite.prepare("UPDATE dk_registration SET role_code = ?, updated_at = ? WHERE id = ?").run(code, AT, id);
  for (const t of toi) w.sqlite.prepare("UPDATE dk_registration SET status = ?, updated_at = ? WHERE id = ?").run(t, AT, id);
}
/** Danh sách mở đăng ký QUA ROUTE (Toàn quyền, «Nhận đăng ký mới» tắt — không cần chính sách riêng tư). */
async function moDangKy(w: W, loaiMo: string[]) {
  await cho();
  const cs = await w.call("GET", "/api/dang-ky/chinh-sach", { as: SUP });
  assert.equal(cs.status, 200, cs.text);
  const r = await w.call("POST", "/api/dang-ky/chinh-sach", { as: SUP, body: { nhanDangKy: false, loaiMo, dangHieuLuc: cs.json.id } });
  assert.equal(r.status, 200, r.text);
}

test("vai trò — tiêu chí 1, 5, 12: thiếu mã ⇒ 403; Quản lý bán hàng / tài khoản lai có mã ⇒ 403 ngoài phạm vi; vai có sẵn ⇒ 409; đang bật hoặc lệch cờ ⇒ 409 chưa tắt; Kế toán xoá được, reason NULL, nhật ký mã không tên; người xoá không tự khôi phục; Thùng rác chỉ Toàn quyền", async () => {
  const w = setup();
  seedStaff(w.sqlite, { id: LAI, phone: "0907238364", name: "Lai Kế Đối", perms: ["ACCOUNTING", "PARTNER", "DATA_TRASH"] });
  const x = await themLoai(w, "Vai Xoá Zq9");
  for (const as of [ADM, A]) {
    const r = await xoaLoai(w, as, x);
    assert.equal(r.status, 403, `${as}: ${r.text}`);
    assert.deepEqual(r.json.error, { code: "khong_co_quyen_xoa", message: CAU_TU_CHOI_XOA.khong_co_quyen_xoa });
  }
  for (const as of [QL, LAI]) {
    const r = await xoaLoai(w, as, x);
    assert.equal(r.status, 403, `${as}: ${r.text}`);
    assert.deepEqual(r.json.error, { code: "ngoai_pham_vi", message: CAU_NGOAI_PHAM_VI_THEO_LOAI.hoa_hong }, "Quản lý bán hàng không sửa được bảng hoa hồng; tài khoản lai giữ quyền Đối tác");
  }
  assert.equal((await xoaLoai(w, PARTNER, x)).status, 403, "Đối tác không qua cổng văn phòng");
  assert.equal((await xoaLoai(w, KT, "ma bad")).status, 404);
  assert.equal((await xoaLoai(w, KT, "LD_KHONGCO")).status, 404, "mã đúng dạng mà không có ⇒ 404");
  const coSan = await xoaLoai(w, KT, "TRAVEL_AGENCY");
  assert.equal(coSan.status, 409, coSan.text);
  assert.deepEqual(coSan.json.error, { code: "loai_co_san", message: CAU_LOAI_CO_SAN });
  // Đã tắt là điều kiện bắt buộc — CẢ HAI cờ (ruling 11).
  const dangBat = await xoaLoai(w, KT, x);
  assert.equal(dangBat.status, 409, dangBat.text);
  assert.deepEqual(dangBat.json.error, { code: "chua_tat", message: CAU_LOAI_CHUA_TAT });
  await tatLoai(w, x);
  w.sqlite.prepare("UPDATE prc_beneficiary_role SET active = 1 WHERE role_type_code = ?").run(x); // lệch cờ (đặt tay)
  assert.equal(ma(await xoaLoai(w, KT, x)), "chua_tat", "dòng được hưởng còn bật ⇒ chưa tắt");
  w.sqlite.prepare("UPDATE prc_beneficiary_role SET active = 0 WHERE role_type_code = ?").run(x);
  assert.equal((await xoaLoai(w, KT, x, "khách 0912345678 nhờ xoá")).status, 400, "lý do có số điện thoại");
  assert.deepEqual(dongMoLoai(w, x), [], "mọi lần bị từ chối không ghi dòng Thùng rác");

  const r = await xoaLoai(w, KT, x);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { ok: true });
  assert.deepEqual(dongMoLoai(w, x), [{ reason: null, deleted_by: KT }], "reason NULL khi không nêu lý do");
  const nk = nhatKy(w, "prc_partner_type_trashed", x);
  assert.deepEqual(nk, [{ staff_id: KT, target_type: "ledger", target_id: x, detail: CHU_KHONG_NEU_LY_DO }]);
  assert.equal(JSON.stringify(nk).includes("Zq9"), false, "nhật ký không mang tên vai trò");
  const lan2 = await xoaLoai(w, QT, x);
  assert.equal(lan2.status, 409, lan2.text);
  assert.deepEqual(lan2.json, { error: { code: "da_xoa", message: CAU_DA_XOA } });
  for (const as of [KT, QT]) assert.equal((await kpLoai(w, as, x, LY_DO_KP)).status, 403, `tiêu chí 12: ${as}`);

  const tr = await w.call("GET", "/api/pricing/thung-rac", { as: SUP });
  assert.equal(tr.status, 200, tr.text);
  assert.equal(tr.json.loaiDoiTac.length, 1);
  assert.deepEqual({ ...tr.json.loaiDoiTac[0], xoaLuc: typeof tr.json.loaiDoiTac[0].xoaLuc }, { ma: x, ten: "Vai Xoá Zq9", nguoiXoa: "Kế Toán Xoá", xoaLuc: "string", lyDo: null });
  for (const as of [KT, QL, A]) assert.equal((await w.call("GET", "/api/pricing/thung-rac", { as })).status, 403, as);
  for (const as of [QT, ADM]) assert.equal((await w.call("GET", "/api/pricing/thung-rac", { as })).status, 200, `${as}: Quản trị xem để «Xoá hẳn» (ADR-0291)`);
});

test("vai trò — tiêu chí 7 + khôi phục: chỉ Toàn quyền, bắt buộc lý do; mọi dòng của vai trò y nguyên; vẫn tắt; luật fail của audit-checks = 0 trước / sau xoá / sau khôi phục; khôi phục hai lần ⇒ 409; xoá lại được", async () => {
  const w = setup();
  const x = await themLoai(w);
  await tatLoai(w, x);
  const chup = () => ({ loai: w.q("SELECT * FROM pty_role_type WHERE code = ?", x), huong: w.q("SELECT * FROM prc_beneficiary_role WHERE role_type_code = ?", x) });
  assert.deepEqual(kiemDuLieu(w), { fail: 0, loi: [] }, "trước khi xoá");
  const truoc = chup();
  assert.equal((await xoaLoai(w, QT, x, "Không dùng nữa")).status, 200);
  assert.deepEqual(kiemDuLieu(w), { fail: 0, loi: [] }, "sau khi xoá");
  assert.deepEqual(chup(), truoc, "xoá không sửa dòng nào của vai trò");
  assert.equal((await kpLoai(w, SUP, x, "")).status, 400, "khôi phục bắt buộc lý do");
  assert.equal((await kpLoai(w, SUP, x, "khách 0912345678")).status, 400, "lý do khôi phục không mang số điện thoại");
  const kp = await kpLoai(w, SUP, x, LY_DO_KP);
  assert.equal(kp.status, 200, kp.text);
  assert.deepEqual(chup(), truoc, "khôi phục: mọi dòng y nguyên — vẫn tắt");
  assert.deepEqual(kiemDuLieu(w), { fail: 0, loi: [] }, "sau khi khôi phục");
  assert.deepEqual(nhatKy(w, "prc_partner_type_restored", x), [{ staff_id: SUP, target_type: "ledger", target_id: x, detail: LY_DO_KP }]);
  const lan2 = await kpLoai(w, SUP, x, LY_DO_KP);
  assert.equal(lan2.status, 409, lan2.text);
  assert.deepEqual(lan2.json.error, { code: "khong_o_thung_rac", message: CAU_LOAI_KHONG_O_THUNG_RAC });
  assert.equal((await kpLoai(w, SUP, "LD_KHONGCO", LY_DO_KP)).status, 404);
  assert.equal((await xoaLoai(w, KT, x)).status, 200, "khôi phục (vẫn tắt) rồi xoá lại được");
  assert.equal((w.q("SELECT count(*) AS n FROM pty_role_type_trash WHERE role_type_code = ?", x)[0] as { n: number }).n, 2, "lịch sử xoá / khôi phục giữ đủ");
});

/** Mỗi việc: gieo bản «đang áp» (hoặc sắp áp) và bản «đã hết» (không chặn) khi vai trò CÒN BẬT (trigger «đang bật» có sẵn), rồi mới tắt. */
const VIEC_LOAI: { ma: MaVuongXoa; dangAp: (w: W, code: string) => Promise<void> | void; daHet: (w: W, code: string) => Promise<void> | void; tatBangTay?: true }[] = [
  {
    ma: "ld_ho_so_mang",
    dangAp: (w, code) => { vai(w, hoSo(w), code, ngayVn(-10), null); },
    daHet: (w, code) => { vai(w, hoSo(w), code, ngayVn(-30), ngayVn(-1)); vai(w, hoSo(w), code, ngayVn(-30), ngayVn(0)); }, // kết thúc hôm nay: `conMo` = false (gộp không chép)
  },
  {
    ma: "ld_muc_hoa_hong",
    dangAp: (w, code) => { mucVai(w, code, ngayVn(-5), null); },
    daHet: (w, code) => {
      mucVai(w, code, ngayVn(-60), ngayVn(-31));
      const huy = mucVai(w, code, ngayVn(-30), ngayVn(-20));
      w.sqlite.prepare("UPDATE prc_commission_rule SET voided_at = ?, voided_by = 's', updated_at = ? WHERE id = ?").run(AT, AT, huy);
    },
  },
  { ma: "ld_gan_cap", dangAp: (w, code) => { ganCap(w, code, capMo(w), ngayVn(3), null); }, daHet: (w, code) => { ganCap(w, code, capMo(w), ngayVn(-30), ngayVn(-1)); } },
  // Luật bán chưa hết hạn chặn chính lệnh Tắt (R-PRC-8) ⇒ chỉ có ở dữ liệu lệch cờ (đặt tay): tắt bằng SQL — điều kiện này là lưới.
  { ma: "ld_luat_ban", dangAp: (w, code) => luatBan(w, code, ngayVn(3), null), daHet: (w, code) => luatBan(w, code, ngayVn(-30), ngayVn(-1)), tatBangTay: true },
  {
    ma: "ld_cap_tu_dang_ky",
    dangAp: async (w, code) => { await cho(); capDangKy(w, code, capMo(w), new Date().toISOString()); },
    daHet: async (w, code) => { await cho(); capDangKy(w, code, capMo(w), new Date().toISOString()); await cho(); capDangKy(w, code, null, new Date().toISOString()); }, // dòng hiện hành = «Theo cấp của vai trò»
  },
  { ma: "ld_phieu_dang_ky", dangAp: (w, code) => phieu(w, code, ["CHO_XAC_MINH"]), daHet: (w, code) => { phieu(w, code, []); phieu(w, code, ["TU_CHOI"]); } }, // đang điền / đã từ chối không chặn
  { ma: "ld_mo_dang_ky", dangAp: (w, code) => moDangKy(w, [code]), daHet: async (w, code) => { await moDangKy(w, [code]); await moDangKy(w, []); } },
];

test("vai trò — từng thứ «đang áp» (hồ sơ mang vai, mức, gắn cấp, luật bán, cấp tự đăng ký, phiếu chờ văn phòng, danh sách mở đăng ký) ⇒ 409 nêu đúng tên việc; bản đã hết / đã kết thúc không chặn", async () => {
  const w = setup();
  for (const v of VIEC_LOAI) {
    const x = await themLoai(w);
    await v.dangAp(w, x);
    if (v.tatBangTay) {
      w.sqlite.prepare("UPDATE pty_role_type SET active = 0 WHERE code = ?").run(x);
      w.sqlite.prepare("UPDATE prc_beneficiary_role SET active = 0 WHERE role_type_code = ?").run(x);
    } else await tatLoai(w, x);
    const r = await xoaLoai(w, KT, x);
    assert.equal(r.status, 409, `${v.ma}: ${r.text}`);
    assert.equal(r.json.error.code, MA_CON_VUONG);
    assert.deepEqual(r.json.vuong, [{ ma: v.ma, cau: CAU_VUONG_XOA[v.ma](1) }], v.ma);
    assert.equal(r.json.error.message, CAU_VUONG_XOA[v.ma](1));
    assert.deepEqual(dongMoLoai(w, x), [], `${v.ma}: không dòng Thùng rác`);
  }
  const ok = await themLoai(w);
  for (const v of VIEC_LOAI) await v.daHet(w, ok);
  await tatLoai(w, ok);
  const r = await xoaLoai(w, KT, ok);
  assert.equal(r.status, 200, r.text);
});

test("vai trò — ruling 10: hồ sơ đã xoá vẫn tính là đang mang vai, vai có ngày kết thúc ở tương lai cũng tính (vị từ conMo); câu nói «trong đó N hồ sơ đã xoá — nhờ Toàn quyền khôi phục hồ sơ, gỡ vai rồi xoá lại»", async () => {
  const w = setup();
  const x = await themLoai(w);
  const [p1, p2] = [hoSo(w), hoSo(w)];
  vai(w, p1, x, ngayVn(-10), null);
  vai(w, p2, x, ngayVn(-10), ngayVn(1)); // còn hạn tới mai: lô gộp hồ sơ vẫn chép dòng này (conMo)
  hoSoVaoThungRac(w, p2);
  await tatLoai(w, x);
  const r = await xoaLoai(w, KT, x);
  assert.equal(r.status, 409, r.text);
  assert.deepEqual(r.json.vuong, [{ ma: "ld_ho_so_mang", cau: CAU_VUONG_XOA.ld_ho_so_mang(2) }, { ma: "ld_ho_so_da_xoa", cau: CAU_VUONG_XOA.ld_ho_so_da_xoa(1) }]);
  assert.match(r.json.error.message, /Trong đó 1 hồ sơ đã xoá — hãy nhờ Quản trị hệ thống khôi phục hồ sơ, gỡ vai trò rồi xoá lại\./);
  assert.doesNotMatch(r.json.error.message, /Thùng rác/, "chữ người dùng thấy là «đã xoá»");
});

/** Câu SQL của các lô đã chạy (ghi lại trong hàm khớp của `chenTruocLo` — không đổi lô). */
const sqlCua = (s: { sql?: string; query?: string }) => String(s.sql ?? s.query ?? s);
const laCauGac = (sql: string) => /json_extract\('\{\}'/.test(sql);
test("vai trò — ruling 12: mọi câu gác đứng TRƯỚC câu chèn dòng Thùng rác; việc «đang áp» chen giữa lúc đọc và lúc ghi ⇒ cả lô lui, 409 nêu đúng việc; «Bật» chen giữa (cờ được hưởng hoặc cờ của parties) ⇒ 409 chưa tắt, không giả «đã xoá»", async () => {
  const w = setup();
  const x = await themLoai(w);
  await tatLoai(w, x);
  let cau: string[] = [];
  const loXoa = (bang: string) => (stmts: { sql?: string; query?: string }[]) => {
    const ds = stmts.map(sqlCua);
    if (!ds.some((s) => s.includes(`INSERT INTO ${bang}`))) return false;
    cau = ds;
    return true;
  };
  w.chenTruocLo(loXoa("pty_role_type_trash"), () => vai(w, hoSo(w), x, ngayVn(-1), null));
  const r = await xoaLoai(w, KT, x);
  assert.equal(r.status, 409, r.text);
  assert.deepEqual(r.json.vuong, [{ ma: "ld_ho_so_mang", cau: CAU_VUONG_XOA.ld_ho_so_mang(1) }]);
  assert.deepEqual(dongMoLoai(w, x), []);
  assert.deepEqual(nhatKy(w, "prc_partner_type_trashed", x), [], "lô lui trọn — không nhật ký");
  const viTriChen = cau.findIndex((s) => s.includes("INSERT INTO pty_role_type_trash"));
  const gac = cau.map((s, i) => (laCauGac(s) ? i : -1)).filter((i) => i >= 0);
  assert.ok(gac.length >= 8, `đủ câu gác (hồ sơ, mức, gắn cấp, cấp tự đăng ký, luật bán, phiếu, mở đăng ký, «vẫn tắt»): ${gac.length}`);
  assert.ok(gac.every((i) => i < viTriChen), "mọi câu gác đứng trước câu chèn dòng Thùng rác (ruling 12)");
  assert.ok(cau.slice(viTriChen + 1).every((s) => !/^\s*(UPDATE|DELETE)\b/i.test(s)), "sau câu chèn không có câu sửa nào");

  const y = await themLoai(w);
  await tatLoai(w, y);
  w.chenTruocLo(loXoa("pty_role_type_trash"), () => w.sqlite.prepare("UPDATE prc_beneficiary_role SET active = 1 WHERE role_type_code = ?").run(y));
  const r2 = await xoaLoai(w, KT, y);
  assert.equal(r2.status, 409, r2.text);
  assert.deepEqual(r2.json.error, { code: "chua_tat", message: CAU_LOAI_CHUA_TAT }, "câu gác «vẫn tắt» (nửa pricing — ruling 11)");
  const z = await themLoai(w);
  await tatLoai(w, z);
  w.chenTruocLo(loXoa("pty_role_type_trash"), () => w.sqlite.prepare("UPDATE pty_role_type SET active = 1 WHERE code = ?").run(z));
  const r3 = await xoaLoai(w, KT, z);
  assert.equal(r3.status, 409, r3.text);
  assert.deepEqual(r3.json.error, { code: "chua_tat", message: CAU_LOAI_CHUA_TAT }, "trigger xoa_ld_trash_chua_tat (nửa parties — ruling 11)");
  assert.deepEqual([...dongMoLoai(w, y), ...dongMoLoai(w, z)], []);
});

test("vai trò — từ chối kín: điều kiện / câu gác của module khác không có ⇒ 503, không dòng nào; trang Thùng rác thiếu nhãn người xoá ⇒ 503", async () => {
  for (const ten of ["vuongXoaCauHinh", "cauGacXoaCauHinh"]) {
    const w = setup({ tiemNemLoi: ten });
    const x = await themLoai(w);
    await tatLoai(w, x);
    const r = await xoaLoai(w, KT, x);
    assert.equal(r.status, 503, `${ten}: ${r.text}`);
    assert.equal(r.json.error.message, CAU_CHUA_KIEM_XOA);
    assert.deepEqual(dongMoLoai(w, x), []);
  }
  const w = setup({ khongTiemNhan: true });
  assert.equal((await w.call("GET", "/api/pricing/thung-rac", { as: SUP })).status, 503);
});

test("vai trò — Trọng tâm 5: thêm hoặc đổi tên trùng tên vai trò đã xoá ⇒ 409 câu có sẵn (loai_trung), không nói đó là bản ghi đã xoá", async () => {
  const w = setup();
  const song = await themLoai(w, "Vai Sống Trùng");
  const trungSong = await w.call("POST", "/api/pricing/loai-doi-tac", { as: KT, body: { ten: "Vai Sống Trùng" } });
  assert.equal(trungSong.status, 409, trungSong.text);
  const x = await themLoai(w, "Vai Đã Xoá Trùng");
  await tatLoai(w, x);
  assert.equal((await xoaLoai(w, KT, x)).status, 200);
  const them = await w.call("POST", "/api/pricing/loai-doi-tac", { as: KT, body: { ten: "Vai Đã Xoá Trùng" } });
  assert.equal(them.status, 409, them.text);
  assert.equal(them.json.error.code, "loai_trung");
  assert.equal(them.json.error.message, trungSong.json.error.message.replace("Vai Sống Trùng", "Vai Đã Xoá Trùng"), "câu có sẵn, chỉ khác tên");
  assert.doesNotMatch(them.text, /xoá|Thùng rác/i, "không lộ đó là bản ghi đã xoá");
  const ds = await w.call("GET", "/api/pricing/loai-doi-tac", { as: KT });
  const ban = ds.json.loai.find((l: { code: string }) => l.code === song);
  const doiTen = await w.call("PATCH", `/api/pricing/loai-doi-tac/${song}`, { as: KT, body: { ten: "Vai Đã Xoá Trùng", updatedAt: ban.updatedAt } });
  assert.equal(doiTen.status, 409, doiTen.text);
  assert.equal(doiTen.json.error.code, "loai_trung");
});

test("vai trò — Trọng tâm 4: còn trong danh sách mở đăng ký ⇒ 409; gỡ khỏi danh sách, xoá, khôi phục, bật lại ⇒ đăng ký công khai KHÔNG tự mở cho vai trò đó", async () => {
  const w = setup();
  const x = await themLoai(w, "Vai Mở Đăng Ký");
  await moDangKy(w, [x]);
  const coMo = async () => ((await w.call("GET", "/api/dang-ky/cau-hinh")).json.loaiMo as { ma: string }[]).some((l) => l.ma === x);
  assert.equal(await coMo(), true, "tiền đề: vai trò đang mở cho người đăng ký");
  await tatLoai(w, x);
  assert.equal(await coMo(), false, "vai trò tắt tự ẩn khỏi cấu hình công khai");
  const r = await xoaLoai(w, KT, x);
  assert.equal(r.status, 409, r.text);
  assert.deepEqual(r.json.vuong, [{ ma: "ld_mo_dang_ky", cau: CAU_VUONG_XOA.ld_mo_dang_ky(1) }]);
  await moDangKy(w, []);
  assert.equal((await xoaLoai(w, KT, x)).status, 200);
  assert.equal((await kpLoai(w, SUP, x, LY_DO_KP)).status, 200);
  await tatLoai(w, x, true);
  assert.equal(await coMo(), false, "bật lại sau khôi phục KHÔNG tự mở đăng ký cho vai trò đó");
  const moiNhat = w.q("SELECT open_role_codes FROM dk_policy ORDER BY valid_from_at DESC LIMIT 1")[0] as { open_role_codes: string };
  assert.equal(moiNhat.open_role_codes.split(",").includes(x), false, "danh sách mở của chính sách hiện hành không có mã vai trò");
});

// ---- Cấp độ đại lý -----------------------------------------------------------------------------------------------------------------------------------------------------
/** Thêm cấp QUA ROUTE (Kế toán). Trả mã `MT_…`. */
async function themCap(w: W, ten = mid("Cấp thử")): Promise<string> {
  const r = await w.call("POST", "/api/pricing/muc-ta", { as: KT, body: { ten } });
  assert.equal(r.status, 201, r.text);
  return r.json.muc.code as string;
}
async function khoaCap(w: W, code: string, mo = false) {
  const r = await w.call("POST", `/api/pricing/muc-ta/${code}/${mo ? "bat" : "tat"}`, { as: KT });
  assert.equal(r.status, 200, r.text);
}
const xoaCap = (w: W, as: string, code: string, lyDo?: unknown) => w.call("POST", `/api/pricing/muc-ta/${code}/xoa`, { as, body: than(lyDo) });
const kpCap = (w: W, as: string, code: string, lyDo: unknown) => w.call("POST", `/api/pricing/muc-ta/${code}/khoi-phuc`, { as, body: than(lyDo) });
const dongMoCap = (w: W, code: string) => (w.q("SELECT reason, deleted_by FROM prc_rate_tier_trash WHERE tier_code = ? AND restored_at IS NULL", code) as { reason: string | null; deleted_by: string }[]).map((x) => ({ ...x }));
/** Cấp riêng của một hồ sơ mang vai được hưởng — ĐÚNG bộ cột của câu `party_tier_insert`. Trả mã hồ sơ. */
async function capRieng(w: W, tier: string, tu: string, den: string | null): Promise<string> {
  const p = hoSo(w);
  vai(w, p, await themLoai(w), ngayVn(-60), null);
  w.sqlite.prepare("INSERT INTO prc_party_tier (id, party_id, tier_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, ?, 's', ?, 's')")
    .run(crypto.randomUUID(), p, tier, tu, den, T0, T0);
  return p;
}
/** Mức của cấp — ĐÚNG bộ cột của câu `rule_insert` (đích = cấp). */
const mucCap = (w: W, tier: string, tu: string, den: string | null) => {
  const id = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO prc_commission_rule (id, target_party_id, target_role_code, scope, catalog_code, group_code, kind, rate_bp, per_pax_amount, valid_from_date, valid_to_date, note,
    created_at, created_by, updated_at, updated_by, target_tier_code) VALUES (?, NULL, NULL, 'ALL', NULL, NULL, 'RATE', 300, NULL, ?, ?, NULL, ?, 's', ?, 's', ?)`).run(id, tu, den, T0, T0, tier);
  return id;
};
/** Mức giảm phí đưa đón theo cấp — câu `transfer_discount_insert` (mở), rồi `transfer_discount_close` khi cần ngày cuối. */
function giamPhi(w: W, tier: string, tu: string, den: string | null) {
  const id = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO prc_transfer_fee_tier_discount (id, tier_code, amount, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 10000, ?, NULL, ?, 's', ?, 's')").run(id, tier, tu, T0, T0);
  if (den !== null) w.sqlite.prepare("UPDATE prc_transfer_fee_tier_discount SET valid_to_date = ?, updated_at = ?, updated_by = 's' WHERE id = ? AND updated_at = ? AND valid_to_date IS NULL").run(den, AT, id, T0);
}
/** Mức phí đưa đón có điều kiện «cấp» — đúng bộ cột của hai câu chèn (khuôn bài Task 2). */
function phiTheoCap(w: W, tier: string, tu: string, den: string | null) {
  const id = crypto.randomUUID();
  w.sqlite.prepare("INSERT INTO prc_transfer_fee_rule (id, kind, amount, valid_from_date, valid_to_date, condition_sig, note, created_at, created_by, updated_at, updated_by) VALUES (?, 'PER_PAX', 50000, ?, ?, ?, NULL, ?, 's', ?, 's')").run(id, tu, den, `sig-${id}`, T0, T0);
  w.sqlite.prepare("INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, created_by, updated_at, updated_by) VALUES (?, 'TIER', ?, ?, 's', ?, 's')").run(id, tier, T0, T0);
}
const VIEC_CAP: { ma: MaVuongXoa; dangAp: (w: W, code: string) => Promise<void> | void; daHet?: (w: W, code: string) => Promise<void> | void }[] = [
  { ma: "ct_gan_loai", dangAp: async (w, code) => { ganCap(w, await themLoai(w), code, ngayVn(3), null); }, daHet: async (w, code) => { ganCap(w, await themLoai(w), code, ngayVn(-30), ngayVn(-1)); } },
  { ma: "ct_gan_doi_tac", dangAp: async (w, code) => { await capRieng(w, code, ngayVn(-3), null); }, daHet: async (w, code) => { await capRieng(w, code, ngayVn(-30), ngayVn(-1)); } },
  {
    ma: "ct_muc_hoa_hong",
    dangAp: (w, code) => { mucCap(w, code, ngayVn(-5), null); },
    daHet: (w, code) => {
      mucCap(w, code, ngayVn(-60), ngayVn(-31));
      const huy = mucCap(w, code, ngayVn(-30), null);
      w.sqlite.prepare("UPDATE prc_commission_rule SET voided_at = ?, voided_by = 's', updated_at = ? WHERE id = ?").run(AT, AT, huy);
    },
  },
  {
    ma: "ct_cap_tu_dang_ky",
    dangAp: async (w, code) => { const l = await themLoai(w); await cho(); capDangKy(w, l, code, new Date().toISOString()); },
    daHet: async (w, code) => { const l = await themLoai(w); await cho(); capDangKy(w, l, code, new Date().toISOString()); await cho(); capDangKy(w, l, null, new Date().toISOString()); },
  },
  { ma: "ct_giam_phi", dangAp: (w, code) => giamPhi(w, code, ngayVn(2), null), daHet: (w, code) => giamPhi(w, code, ngayVn(-30), ngayVn(-1)) },
  { ma: "ct_dieu_kien_phi", dangAp: (w, code) => phiTheoCap(w, code, ngayVn(-3), null), daHet: (w, code) => phiTheoCap(w, code, ngayVn(-30), ngayVn(-1)) },
  // Số gợi ý Trả sau theo cấp KHÔNG chặn (ruling 19, P3-Q2 = A) — ca riêng «cấp — ruling 19».
];

test("cấp — tiêu chí 1, 5, 12: thiếu mã ⇒ 403; Quản lý bán hàng / tài khoản lai ⇒ 403 ngoài phạm vi; cấp đang mở ⇒ 409 chưa khoá; Kế toán xoá được, nhật ký mã không tên; khôi phục chỉ Toàn quyền, bắt buộc lý do, cấp VẪN KHOÁ; khôi phục hai lần ⇒ 409; trang Thùng rác có khối Cấp", async () => {
  {
    // Tài khoản lai dựng ở thế giới riêng: hình dạng kiểu cũ của nó vi phạm sẵn R-LC-1c (bài dưới so luật fail = 0).
    const wl = setup();
    seedStaff(wl.sqlite, { id: LAI, phone: "0907238364", name: "Lai Kế Đối", perms: ["ACCOUNTING", "PARTNER", "DATA_TRASH"] });
    const cl = await themCap(wl);
    assert.deepEqual((await xoaCap(wl, LAI, cl)).json.error, { code: "ngoai_pham_vi", message: CAU_NGOAI_PHAM_VI_THEO_LOAI.hoa_hong });
  }
  const w = setup();
  const c = await themCap(w, "Cấp Xoá Zq8");
  for (const as of [ADM, A]) assert.equal(ma(await xoaCap(w, as, c)), "khong_co_quyen_xoa", as);
  const ql = await xoaCap(w, QL, c);
  assert.equal(ql.status, 403, ql.text);
  assert.deepEqual(ql.json.error, { code: "ngoai_pham_vi", message: CAU_NGOAI_PHAM_VI_THEO_LOAI.hoa_hong });
  assert.equal((await xoaCap(w, KT, "MT_KHONGCOX")).status, 404);
  assert.equal((await xoaCap(w, KT, "sai dạng")).status, 404);
  const dangMo = await xoaCap(w, KT, c);
  assert.equal(dangMo.status, 409, dangMo.text);
  assert.deepEqual(dangMo.json.error, { code: "chua_tat", message: CAU_CAP_CHUA_KHOA });
  await khoaCap(w, c);
  const chup = () => w.q("SELECT * FROM prc_rate_tier WHERE code = ?", c);
  const truoc = chup();
  assert.deepEqual(kiemDuLieu(w), { fail: 0, loi: [] }, "trước khi xoá");
  const r = await xoaCap(w, KT, c);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(dongMoCap(w, c), [{ reason: null, deleted_by: KT }]);
  assert.deepEqual(chup(), truoc, "xoá không sửa dòng nào của cấp");
  assert.deepEqual(kiemDuLieu(w), { fail: 0, loi: [] }, "sau khi xoá");
  const nk = nhatKy(w, "prc_rate_tier_trashed", c);
  assert.deepEqual(nk, [{ staff_id: KT, target_type: "ledger", target_id: c, detail: CHU_KHONG_NEU_LY_DO }]);
  assert.equal(JSON.stringify(nk).includes("Zq8"), false);
  assert.deepEqual((await xoaCap(w, QT, c)).json, { error: { code: "da_xoa", message: CAU_DA_XOA } });
  const tr = await w.call("GET", "/api/pricing/thung-rac", { as: SUP });
  assert.deepEqual(tr.json.cap.map((x: { ma: string; ten: string; nguoiXoa: string }) => [x.ma, x.ten, x.nguoiXoa]), [[c, "Cấp Xoá Zq8", "Kế Toán Xoá"]]);
  for (const as of [KT, QT]) assert.equal((await kpCap(w, as, c, LY_DO_KP)).status, 403, `tiêu chí 12: ${as}`);
  assert.equal((await kpCap(w, SUP, c, "")).status, 400);
  assert.equal((await kpCap(w, SUP, c, LY_DO_KP)).status, 200);
  assert.deepEqual(chup(), truoc, "khôi phục: y nguyên, vẫn khoá");
  assert.deepEqual(nhatKy(w, "prc_rate_tier_restored", c), [{ staff_id: SUP, target_type: "ledger", target_id: c, detail: LY_DO_KP }]);
  assert.deepEqual((await kpCap(w, SUP, c, LY_DO_KP)).json.error, { code: "khong_o_thung_rac", message: CAU_CAP_KHONG_O_THUNG_RAC });
  assert.deepEqual(kiemDuLieu(w), { fail: 0, loi: [] }, "sau khi khôi phục");
  assert.equal((await xoaCap(w, KT, c)).status, 200, "khôi phục (vẫn khoá) rồi xoá lại được");
});

test("cấp — từng thứ «đang áp» (vai trò đang gắn kể cả sắp áp — ruling 5, cấp riêng của đối tác, mức của cấp, cấp tự đăng ký, giảm phí, phí đưa đón theo cấp) ⇒ 409 nêu đúng tên việc; bản đã hết không chặn", async () => {
  const w = setup();
  for (const v of VIEC_CAP) {
    const c = await themCap(w);
    await v.dangAp(w, c);
    await khoaCap(w, c);
    const r = await xoaCap(w, KT, c);
    assert.equal(r.status, 409, `${v.ma}: ${r.text}`);
    assert.deepEqual(r.json.vuong, [{ ma: v.ma, cau: CAU_VUONG_XOA[v.ma](1) }], v.ma);
    assert.deepEqual(dongMoCap(w, c), [], `${v.ma}: không dòng Thùng rác`);
  }
  const ok = await themCap(w);
  for (const v of VIEC_CAP) await v.daHet?.(w, ok);
  await khoaCap(w, ok);
  const r = await xoaCap(w, KT, ok);
  assert.equal(r.status, 200, r.text);
});

test("cấp — ruling 10: cấp riêng của hồ sơ đã xoá vẫn chặn, câu «trong đó N hồ sơ đã xoá»; ruling 12: câu gác trước câu chèn; mức phí đưa đón theo cấp (bảng không đòi cấp đang mở) chen giữa ⇒ cả lô lui; «Mở lại cấp» chen giữa ⇒ 409 chưa khoá", async () => {
  const w = setup();
  const c = await themCap(w);
  const p = await capRieng(w, c, ngayVn(-3), null);
  await capRieng(w, c, ngayVn(-3), ngayVn(1));
  hoSoVaoThungRac(w, p);
  await khoaCap(w, c);
  const r = await xoaCap(w, KT, c);
  assert.deepEqual(r.json.vuong, [{ ma: "ct_gan_doi_tac", cau: CAU_VUONG_XOA.ct_gan_doi_tac(2) }, { ma: "ct_doi_tac_da_xoa", cau: CAU_VUONG_XOA.ct_doi_tac_da_xoa(1) }]);
  assert.doesNotMatch(r.json.error.message, /Thùng rác/);

  const c2 = await themCap(w);
  await khoaCap(w, c2);
  let cau: string[] = [];
  w.chenTruocLo((stmts: { sql?: string; query?: string }[]) => {
    const ds = stmts.map(sqlCua);
    if (!ds.some((x) => x.includes("INSERT INTO prc_rate_tier_trash"))) return false;
    cau = ds;
    return true;
  }, () => phiTheoCap(w, c2, ngayVn(-3), null));
  const r2 = await xoaCap(w, KT, c2);
  assert.equal(r2.status, 409, r2.text);
  assert.deepEqual(r2.json.vuong, [{ ma: "ct_dieu_kien_phi", cau: CAU_VUONG_XOA.ct_dieu_kien_phi(1) }]);
  const viTri = cau.findIndex((x) => x.includes("INSERT INTO prc_rate_tier_trash"));
  const gac = cau.map((x, i) => (laCauGac(x) ? i : -1)).filter((i) => i >= 0);
  assert.ok(gac.length >= 6 && gac.every((i) => i < viTri), `mọi câu gác đứng trước câu chèn (ruling 12): ${gac.length}`);
  assert.deepEqual(dongMoCap(w, c2), []);

  const c3 = await themCap(w);
  await khoaCap(w, c3);
  w.chenTruocLo((stmts: { sql?: string; query?: string }[]) => stmts.map(sqlCua).some((x) => x.includes("INSERT INTO prc_rate_tier_trash")), () => w.sqlite.prepare("UPDATE prc_rate_tier SET active = 1 WHERE code = ?").run(c3));
  const r3 = await xoaCap(w, KT, c3);
  assert.deepEqual(r3.json.error, { code: "chua_tat", message: CAU_CAP_CHUA_KHOA }, "trigger xoa_cap_trash_chua_tat");
});

test("cấp — ruling 19 (P3-Q2 = A): cấp chỉ còn số gợi ý Trả sau ⇒ Xoá qua (số gợi ý không chặn), dòng gợi ý nằm yên; PUT số gợi ý của cấp đã xoá ⇒ 410, không ghi gì; Khôi phục ⇒ số gợi ý về y nguyên", async () => {
  const w = setup();
  const c = await themCap(w);
  const dat = await w.call("PUT", `/api/tra-sau/goi-y/${c}`, { as: SUP, body: { hanMuc: 5_000_000, gioTra: 48, gioAnHan: 6 } });
  assert.equal(dat.status, 200, dat.text);
  const goiY = () => w.q("SELECT tier_code, limit_amount, term_hours, grace_hours, created_at, created_by, updated_at, updated_by FROM bil_credit_tier_default WHERE tier_code = ?", c);
  const truoc = goiY();
  assert.equal(truoc.length, 1, "đối chứng: cấp có đúng một dòng gợi ý");
  await khoaCap(w, c);
  const r = await xoaCap(w, KT, c);
  assert.equal(r.status, 200, r.text);
  assert.equal(dongMoCap(w, c).length, 1, "cấp vào Thùng rác");
  assert.deepEqual(goiY(), truoc, "lệnh Xoá không đụng dòng gợi ý");
  const sua = await w.call("PUT", `/api/tra-sau/goi-y/${c}`, { as: SUP, body: { hanMuc: 9_000_000, gioTra: 72, gioAnHan: 12 } });
  assert.equal(sua.status, 410, sua.text);
  assert.deepEqual(sua.json, { error: { code: "da_xoa", message: CAU_DA_XOA } });
  assert.deepEqual(goiY(), truoc, "410: không ghi gì");
  const kp = await kpCap(w, SUP, c, LY_DO_KP);
  assert.equal(kp.status, 200, kp.text);
  assert.deepEqual(dongMoCap(w, c), [], "cấp rời Thùng rác");
  assert.deepEqual(goiY(), truoc, "khôi phục: số gợi ý về y nguyên (limit_amount, term_hours, grace_hours)");
});

test("cấp — Trọng tâm 5: thêm hoặc đổi tên trùng tên cấp đã xoá ⇒ 409 câu có sẵn (muc_trung), không nói đó là bản ghi đã xoá", async () => {
  const w = setup();
  const c = await themCap(w, "Cấp Trùng Đã Xoá");
  await khoaCap(w, c);
  assert.equal((await xoaCap(w, KT, c)).status, 200);
  const them = await w.call("POST", "/api/pricing/muc-ta", { as: KT, body: { ten: "Cấp Trùng Đã Xoá" } });
  assert.equal(them.status, 409, them.text);
  assert.deepEqual(them.json.error, { code: "muc_trung", message: "Đã có cấp độ đại lý với tên này." });
  const song = await themCap(w, "Cấp Sống Khác");
  const ds = await w.call("GET", "/api/pricing/muc-ta", { as: KT });
  const ban = ds.json.muc.find((m: { code: string }) => m.code === song);
  const doiTen = await w.call("PATCH", `/api/pricing/muc-ta/${song}`, { as: KT, body: { ten: "Cấp Trùng Đã Xoá", updatedAt: ban.updatedAt } });
  assert.equal(doiTen.status, 409, doiTen.text);
  assert.deepEqual(doiTen.json.error, { code: "muc_trung", message: "Đã có cấp độ đại lý với tên này." });
});

// ---- Mức hoa hồng -----------------------------------------------------------------------------------------------------------------------------------------------------
const DAI_LY = "pty-dai-ly-mh"; // hồ sơ tổ chức mang vai Đại lý lữ hành (được hưởng) — khuôn bài chụp bù
const xoaMuc = (w: W, as: string, id: string, lyDo?: unknown) => w.call("POST", `/api/pricing/hoa-hong/${id}/xoa`, { as, body: than(lyDo) });
const kpMuc = (w: W, as: string, id: string, lyDo: unknown) => w.call("POST", `/api/pricing/hoa-hong/${id}/khoi-phuc`, { as, body: than(lyDo) });
const dongMoMuc = (w: W, id: string) => (w.q("SELECT reason, deleted_by FROM prc_commission_rule_trash WHERE rule_id = ? AND restored_at IS NULL", id) as { reason: string | null; deleted_by: string }[]).map((x) => ({ ...x }));
/** Mức vai Đại lý lữ hành, mọi dịch vụ — QUA ROUTE THẬT của Kế toán (khuôn src/chup-bu.test.ts). Trả mã dòng. */
async function mucDaiLy(w: W, tyLeBp: number, tuNgay: string, denNgay?: string): Promise<string> {
  const r = await w.call("POST", "/api/pricing/hoa-hong", { as: KT, body: { tuNgay, ...(denNgay ? { denNgay } : {}), doiTuong: { loai: "VAI", code: "TRAVEL_AGENCY" }, phamVi: "ALL", kieu: "RATE", tyLeBp } });
  assert.equal(r.status, 201, r.text);
  return r.json.dong.id as string;
}
function daiLy(w: W) {
  w.sqlite.prepare("INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'ORGANIZATION', 'Đại lý MH', 1, ?, ?)").run(DAI_LY, AT, AT);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('r-dl-mh', ?, 'TRAVEL_AGENCY', '2026-01-01', ?, ?)").run(DAI_LY, AT, AT);
}
/** Đơn CŨ đã xác nhận mà chưa có bản chụp (xác nhận trước khi có bảng mức) — ĐÚNG bộ cột của `donCu` ở src/chup-bu.test.ts: lập bằng SQL rồi đổi sang `confirmed`. */
function donCu(w: W, xacNhanLuc: string): string {
  const id = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, subtotal, total, remaining_amount, booker_party_id, created_at, updated_at)
    VALUES (?, ?, ?, 'draft', 'Khách Giả', '0900000099', 2000000, 2000000, 2000000, ?, ?, ?)`).run(id, `TD-MH${++soMa}`, A, DAI_LY, AT, AT);
  const sv = `${id}-s0`;
  w.sqlite.prepare("INSERT INTO order_service (id, order_id, sort_order, catalog_code, name, unit, pax_adult, depart_date) VALUES (?, ?, 0, 'ZMH', 'Tour đảo', 'perPax', 1, ?)").run(sv, id, ngayVn(0));
  w.sqlite.prepare(`INSERT INTO order_item (id, order_id, service_id, catalog_code, pax_code, description, quantity, unit_price, catalog_price, line_total)
    VALUES (?, ?, ?, 'ZMH', 'adult', 'Người lớn', 1, 2000000, 2000000, 2000000)`).run(`${sv}-i`, id, sv);
  w.sqlite.prepare("UPDATE orders SET status = 'confirmed', confirmed_at = ?, updated_at = ? WHERE id = ?").run(xacNhanLuc, AT, id);
  return id;
}
function setupMuc(tuyChon: Record<string, unknown> = {}) {
  const w = setup(tuyChon);
  daiLy(w);
  w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZMH', 'Tour đảo', 'perPax', 2000000, 1, '2026-01-01', '2026-01-01')").run();
  return w;
}

test("mức — tiêu chí 1, 5, 12: thiếu mã ⇒ 403; Quản lý bán hàng ⇒ 403 ngoài phạm vi; mức còn hiệu lực / sắp áp / kết thúc hôm nay ⇒ 409; mức đã ngừng hoặc đã huỷ xoá được, dòng mức không đổi byte nào; khôi phục chỉ Toàn quyền; trang Thùng rác có khối Mức", async () => {
  const w = setupMuc();
  const conAp = await mucDaiLy(w, 400, ngayVn(-10), ngayVn(100));
  const daNgung = await mucDaiLy(w, 500, "2026-10-01", "2026-10-31");
  for (const as of [ADM, A]) assert.equal(ma(await xoaMuc(w, as, daNgung)), "khong_co_quyen_xoa", as);
  assert.deepEqual((await xoaMuc(w, QL, daNgung)).json.error, { code: "ngoai_pham_vi", message: CAU_NGOAI_PHAM_VI_THEO_LOAI.hoa_hong });
  assert.equal((await xoaMuc(w, KT, "khong-co-dong-nay")).status, 404);
  const r0 = await xoaMuc(w, KT, conAp);
  assert.equal(r0.status, 409, r0.text);
  assert.deepEqual(r0.json.error, { code: "chua_tat", message: CAU_MUC_CON_AP });
  const chup = () => w.q("SELECT * FROM prc_commission_rule WHERE id = ?", daNgung);
  const truoc = chup();
  const r = await xoaMuc(w, KT, daNgung, "Nhập nhầm thời hạn");
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(dongMoMuc(w, daNgung), [{ reason: "Nhập nhầm thời hạn", deleted_by: KT }]);
  assert.deepEqual(chup(), truoc, "«Xoá» khác «huỷ»: dòng mức không đổi byte nào (tiêu chí 7)");
  assert.deepEqual(nhatKy(w, "prc_commission_rule_trashed", daNgung), [{ staff_id: KT, target_type: "ledger", target_id: daNgung, detail: "Nhập nhầm thời hạn" }]);
  assert.deepEqual((await xoaMuc(w, QT, daNgung)).json, { error: { code: "da_xoa", message: CAU_DA_XOA } });
  const tr = await w.call("GET", "/api/pricing/thung-rac", { as: SUP });
  assert.equal(tr.status, 200, tr.text);
  assert.deepEqual(tr.json.muc.map((m: { id: string; tuNgay: string; denNgay: string; daHuy: boolean; nguoiXoa: string }) => [m.id, m.tuNgay, m.denNgay, m.daHuy, m.nguoiXoa]), [[daNgung, "2026-10-01", "2026-10-31", false, "Kế Toán Xoá"]]);
  assert.match(tr.json.muc[0].moTa, /Đại lý|lữ hành/i, "câu mô tả nêu đối tượng của mức");
  for (const as of [KT, QT]) assert.equal((await kpMuc(w, as, daNgung, LY_DO_KP)).status, 403, as);
  assert.equal((await kpMuc(w, SUP, daNgung, "")).status, 400);
  assert.equal((await kpMuc(w, SUP, daNgung, LY_DO_KP)).status, 200);
  assert.deepEqual(chup(), truoc, "khôi phục: dòng mức y nguyên (vẫn đã ngừng)");
  assert.deepEqual((await kpMuc(w, SUP, daNgung, LY_DO_KP)).json.error, { code: "khong_o_thung_rac", message: CAU_MUC_KHONG_O_THUNG_RAC });
  // Mức đã HUỶ (thay dòng nhập sai) xoá được dù ngày còn ở tương lai.
  const huy = await mucDaiLy(w, 300, ngayVn(200), ngayVn(230));
  w.sqlite.prepare("UPDATE prc_commission_rule SET voided_at = ?, voided_by = 's', updated_at = ? WHERE id = ?").run(AT, AT, huy);
  assert.equal((await xoaMuc(w, KT, huy)).status, 200, "mức đã huỷ");
});

test("mức — «đã ngừng hoặc đã huỷ» của máy chủ (mucDaNgungHoacHuy = phủ định conApHoacSap) và của trigger xoa_muc_trash_chua_tat trùng nhau trên từng dòng (hai chiều)", async () => {
  const w = setupMuc();
  const ca: [string, string | null, boolean][] = [
    [ngayVn(-30), null, false], [ngayVn(-30), ngayVn(0), false], [ngayVn(-30), ngayVn(-1), false], [ngayVn(5), ngayVn(9), false], [ngayVn(5), null, false],
    [ngayVn(50), ngayVn(60), true], [ngayVn(-90), ngayVn(-80), true], [ngayVn(-1), ngayVn(-1), false],
  ];
  for (const [tu, den, huy] of ca) {
    const id = crypto.randomUUID();
    const dv = `ZHC${++soMa}`; // mỗi dòng một dịch vụ riêng (trigger chồng ngày xét cùng đích + cùng phạm vi)
    w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES (?, 'Tour hai chiều', 'perPax', 300000, 1, '2026-01-01', '2026-01-01')").run(dv);
    w.sqlite.prepare(`INSERT INTO prc_commission_rule (id, target_party_id, target_role_code, scope, catalog_code, group_code, kind, rate_bp, per_pax_amount, valid_from_date, valid_to_date, note,
      created_at, created_by, updated_at, updated_by, target_tier_code) VALUES (?, NULL, 'TRAVEL_AGENCY', 'SERVICE', ?, NULL, 'RATE', 300, NULL, ?, ?, NULL, ?, 's', ?, 's', NULL)`).run(id, dv, tu, den, T0, T0);
    if (huy) w.sqlite.prepare("UPDATE prc_commission_rule SET voided_at = ?, voided_by = 's', updated_at = ? WHERE id = ?").run(AT, AT, id);
    const mayChu = mucDaNgungHoacHuy({ validFrom: tu, validTo: den, daHuy: huy }, ngayVn(0));
    let csdl = true;
    try {
      w.sqlite.prepare("INSERT INTO prc_commission_rule_trash (id, rule_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)")
        .run(crypto.randomUUID(), id, AT, KT, AT, KT, AT, KT);
    } catch (e) { assert.match((e as Error).message, /chua_tat:/); csdl = false; }
    assert.equal(csdl, mayChu, `${tu} → ${den ?? "không hạn"}${huy ? ", đã huỷ" : ""}: máy chủ ${mayChu}, trigger ${csdl}`);
  }
});

test("mức — ruling 6: còn đơn chờ «Chụp bù» (CÙNG DK_CHO_CHUP_BU) có ngày xác nhận trong thời hạn của mức ⇒ 409; ngoài thời hạn không chặn; đơn đã xoá cùng điều kiện cũng chặn (phía an toàn); chụp bù xong ⇒ xoá được", async () => {
  const w = setupMuc();
  const muc = await mucDaiLy(w, 500, "2026-10-01", "2026-10-31");
  const trong = donCu(w, "2026-10-10T03:00:00.000Z");
  donCu(w, "2026-09-10T03:00:00.000Z"); // ngoài thời hạn (giờ Việt Nam 10/09)
  const r = await xoaMuc(w, KT, muc);
  assert.equal(r.status, 409, r.text);
  assert.deepEqual(r.json.vuong, [{ ma: "mh_don_cho_chup_bu", cau: CAU_VUONG_XOA.mh_don_cho_chup_bu(1) }]);
  // Đơn chờ chụp bù vào Thùng rác (Toàn quyền) — vẫn chặn: khôi phục xong thì «Chụp bù» nhận lại đơn và sẽ chọn mức đã xoá.
  assert.equal((await w.call("POST", `/api/orders/${trong}/xoa`, { as: SUP, body: {} })).status, 200);
  const r2 = await xoaMuc(w, KT, muc);
  assert.deepEqual(r2.json.vuong, [{ ma: "mh_don_da_xoa_cho_chup_bu", cau: CAU_VUONG_XOA.mh_don_da_xoa_cho_chup_bu(1) }]);
  assert.equal((await w.call("POST", `/api/orders/${trong}/khoi-phuc`, { as: SUP, body: { lyDo: LY_DO_KP } })).status, 200);
  const cb = await w.call("POST", `/api/orders/${trong}/chup-bu`, { as: KT });
  assert.equal(cb.status, 200, cb.text);
  assert.equal((w.q("SELECT commission_rule_id FROM ord_service_terms WHERE order_id = ?", trong)[0] as { commission_rule_id: string }).commission_rule_id, muc, "tiền đề: chụp bù chọn đúng mức này");
  const ok = await xoaMuc(w, KT, muc);
  assert.equal(ok.status, 200, ok.text);
});

test("mức — Trọng tâm 2 (tiền): số tiền của đơn đã xác nhận tính lại bằng «Chụp bù» TRƯỚC và SAU khi mức vào Thùng rác bằng nhau từng đồng (đường tính tiền không lọc — ruling 4); đơn đã chụp mở lại y nguyên", async () => {
  const lam = async (xoaTruoc: boolean) => {
    const w = setupMuc();
    const muc = await mucDaiLy(w, 500, "2026-10-01", "2026-10-31");
    const don = donCu(w, "2026-10-10T03:00:00.000Z");
    // Thế giới B: mức đã ở Thùng rác (trạng thái đua — khuôn bài ruling 14 của Task 2: điều kiện Xoá đã chặn đường thật), ĐÚNG bộ cột của câu `thung_rac_muc_chen`.
    if (xoaTruoc) {
      w.sqlite.prepare("INSERT INTO prc_commission_rule_trash (id, rule_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, NULL, ?, ?, ?, ?)")
        .run(crypto.randomUUID(), muc, AT, KT, AT, KT, AT, KT);
    }
    const cb = await w.call("POST", `/api/orders/${don}/chup-bu`, { as: KT });
    assert.equal(cb.status, 200, cb.text);
    const tm = await w.call("GET", `/api/orders/${don}/thuong-mai`, { as: KT });
    assert.equal(tm.status, 200, tm.text);
    const banChup = (w.q("SELECT commission_status, commission_kind, commission_rate_bp, commission_per_pax, commission_rule_id FROM ord_service_terms WHERE order_id = ?", don) as Record<string, unknown>[]).map((x) => ({ ...x, commission_rule_id: x.commission_rule_id === muc ? "MUC" : x.commission_rule_id }));
    const vp = tm.json.vanPhong;
    return { banChup, tong: vp.tong, dong: (vp.dong as { hoaHong: number | null; giaDaiLy: number | null; thanhTien: number; muc: string | null }[]).map((d) => ({ hoaHong: d.hoaHong, giaDaiLy: d.giaDaiLy, thanhTien: d.thanhTien, muc: d.muc })) };
  };
  const truoc = await lam(false);
  const sau = await lam(true);
  assert.equal(truoc.tong.hoaHong, 100_000, "tiền đề: 5% của 2.000.000");
  assert.deepEqual(sau, truoc, "bản chụp và số tiền như nhau dù mức đã ở Thùng rác");
});

test("mức — ruling 12: mọi câu gác đứng TRƯỚC câu chèn dòng Thùng rác, không câu sửa prc_commission_rule nào trong lô; đơn chờ chụp bù chen giữa ⇒ cả lô lui, 409", async () => {
  const w = setupMuc();
  const muc = await mucDaiLy(w, 500, "2026-10-01", "2026-10-31");
  let cau: string[] = [];
  w.chenTruocLo((stmts: { sql?: string; query?: string }[]) => {
    const ds = stmts.map(sqlCua);
    if (!ds.some((x) => x.includes("INSERT INTO prc_commission_rule_trash"))) return false;
    cau = ds;
    return true;
  }, () => { donCu(w, "2026-10-15T03:00:00.000Z"); });
  const r = await xoaMuc(w, KT, muc);
  assert.equal(r.status, 409, r.text);
  assert.deepEqual(r.json.vuong, [{ ma: "mh_don_cho_chup_bu", cau: CAU_VUONG_XOA.mh_don_cho_chup_bu(1) }]);
  assert.deepEqual(dongMoMuc(w, muc), []);
  const viTri = cau.findIndex((x) => x.includes("INSERT INTO prc_commission_rule_trash"));
  const gac = cau.map((x, i) => (laCauGac(x) ? i : -1)).filter((i) => i >= 0);
  assert.ok(gac.length >= 2 && gac.every((i) => i < viTri), `mọi câu gác đứng trước câu chèn: ${gac.length}`);
  assert.equal(cau.some((x) => /UPDATE\s+prc_commission_rule\b/i.test(x)), false, "lô Xoá không sửa dòng mức («Xoá» khác «huỷ»)");
});

// ---- Cổng ghi cấu hình đã xoá (ruling 1) và mở thẳng (ruling 2) ------------------------------------------------------------------------------------------------------
test("ruling 1: mọi lệnh ghi nhận mã vai trò / cấp / mức đã xoá (25 lệnh) ⇒ 410 «Dữ liệu này đã bị xoá» TRƯỚC lô, kể cả Toàn quyền, không dòng nào đổi — gồm Danh bạ (gắn vai), đăng ký (danh sách mở), Trả sau (số gợi ý theo cấp: billing không trigger, cổng là lớp duy nhất)", async () => {
  const w = setup();
  const x = await themLoai(w, "Vai Cổng Xoá");
  await tatLoai(w, x);
  assert.equal((await xoaLoai(w, KT, x)).status, 200);
  const c = await themCap(w, "Cấp Cổng Xoá");
  await khoaCap(w, c);
  assert.equal((await xoaCap(w, KT, c)).status, 200);
  const m = await mucDaiLy(w, 500, "2026-10-01", "2026-10-31");
  assert.equal((await xoaMuc(w, KT, m)).status, 200);
  const y = await themLoai(w, "Vai Cổng Sống");
  const c2 = await themCap(w, "Cấp Cổng Sống");
  const p = hoSo(w);
  vai(w, p, y, ngayVn(-30), null);
  // Gắn vai trò ↔ cấp và cấp riêng SỐNG (cấp sống) — «Đổi» / «Sửa» sang cấp đã xoá phải 410.
  ganCap(w, y, c2, ngayVn(-10), null);
  const ganId = (w.q("SELECT id FROM prc_role_tier WHERE role_type_code = ? AND tier_code = ?", y, c2)[0] as { id: string }).id;
  const pRieng = await capRieng(w, c2, ngayVn(-10), null);
  const riengId = (w.q("SELECT id FROM prc_party_tier WHERE party_id = ?", pRieng)[0] as { id: string }).id;
  const cs = await w.call("GET", "/api/dang-ky/chinh-sach", { as: SUP });
  const homNay = ngayVn(0);
  const LENH: [string, string, string, unknown][] = [
    // vai trò đã xoá
    [KT, "POST", "/api/pricing/hoa-hong", { tuNgay: ngayVn(1), doiTuong: { loai: "VAI", code: x }, phamVi: "ALL", kieu: "RATE", tyLeBp: 300 }],
    [SUP, "POST", "/api/pricing/luat-ban", { loai: x, phamVi: "GROUP", groupCode: "TDA" }],
    [KT, "PATCH", `/api/pricing/loai-doi-tac/${x}`, { ten: "Tên mới", updatedAt: null }],
    [KT, "POST", `/api/pricing/loai-doi-tac/${x}/tat`, undefined],
    [SUP, "POST", `/api/pricing/loai-doi-tac/${x}/bat`, undefined],
    [KT, "POST", "/api/pricing/muc-ta/gan", { loai: x, muc: c2, tuNgay: ngayVn(1) }],
    [SUP, "POST", "/api/pricing/cap-mac-dinh", { loai: x, muc: null, dangHieuLuc: null }],
    [ADM, "POST", `/api/parties/${p}/roles`, { roleTypeCode: x }],
    [SUP, "POST", "/api/dang-ky/chinh-sach", { nhanDangKy: false, loaiMo: [x], dangHieuLuc: cs.json.id }],
    // cấp đã xoá
    [KT, "PATCH", `/api/pricing/muc-ta/${c}`, { ten: "Cấp mới", updatedAt: "2026-01-01T00:00:00.000Z" }],
    [KT, "POST", `/api/pricing/muc-ta/${c}/tat`, undefined],
    [SUP, "POST", `/api/pricing/muc-ta/${c}/bat`, undefined],
    [KT, "POST", `/api/pricing/muc-ta/${c}/dong`, { phamVi: "ALL", kieu: "RATE", tyLeBp: 300, tuNgay: ngayVn(1) }],
    [KT, "POST", "/api/pricing/muc-ta/gan", { loai: y, muc: c, tuNgay: ngayVn(1) }],
    [KT, "POST", `/api/pricing/ho-so/${p}/muc-rieng`, { muc: c, tuNgay: homNay }],
    [KT, "POST", "/api/pricing/giam-phi-don", { tierCode: c, amount: 10000, validFromDate: homNay }],
    [SUP, "POST", "/api/pricing/cap-mac-dinh", { loai: y, muc: c, dangHieuLuc: null }],
    [SUP, "PUT", `/api/tra-sau/goi-y/${c}`, { hanMuc: 5_000_000, gioTra: 48, gioAnHan: 6 }],
    [KT, "POST", `/api/pricing/muc-ta/gan/${ganId}/doi`, { muc: c, tuNgay: ngayVn(1) }],
    [KT, "POST", `/api/pricing/muc-ta/gan/${ganId}/sua`, { muc: c, tuNgay: ngayVn(-10), lyDo: "Chọn nhầm cấp" }],
    [KT, "POST", `/api/pricing/muc-rieng/${riengId}/doi`, { muc: c, tuNgay: ngayVn(1) }],
    [KT, "POST", `/api/pricing/muc-rieng/${riengId}/sua`, { muc: c, tuNgay: ngayVn(-10), lyDo: "Chọn nhầm cấp" }],
    // mức đã xoá
    [KT, "POST", `/api/pricing/hoa-hong/${m}/dong`, { denNgay: "2026-10-20" }],
    [SUP, "POST", `/api/pricing/hoa-hong/${m}/doi`, { kieu: "RATE", tyLeBp: 900, tuNgay: ngayVn(1) }],
    [SUP, "POST", `/api/pricing/hoa-hong/${m}/sua`, { kieu: "RATE", tyLeBp: 900, tuNgay: "2026-10-01", denNgay: "2026-10-31", lyDo: "Nhập sai tỷ lệ" }],
  ];
  const BANG = ["prc_commission_rule", "prc_role_tier", "prc_party_tier", "prc_sales_block", "prc_signup_tier_policy", "prc_transfer_fee_tier_discount", "bil_credit_tier_default", "pty_party_role", "dk_policy"];
  const chup = () => ({
    dem: BANG.map((b) => (w.q(`SELECT count(*) AS n FROM ${b}`)[0] as { n: number }).n),
    loai: w.q("SELECT * FROM pty_role_type WHERE code = ?", x), huong: w.q("SELECT * FROM prc_beneficiary_role WHERE role_type_code = ?", x),
    cap: w.q("SELECT * FROM prc_rate_tier WHERE code = ?", c), muc: w.q("SELECT * FROM prc_commission_rule WHERE id = ?", m),
  });
  const truoc = chup();
  for (const [as, method, path, body] of LENH) {
    const r = await w.call(method, path, { as, body });
    assert.equal(r.status, 410, `${method} ${path}: ${r.text}`);
    assert.deepEqual(r.json.error, { code: "da_xoa", message: CAU_DA_XOA }, `${method} ${path}`);
  }
  assert.deepEqual(chup(), truoc, "không lệnh nào ghi được dòng nào");
  // Mở thẳng (ruling 2): xem trước «Sửa» của mức đã xoá ⇒ 410 cho ghế xem được; Toàn quyền mở được.
  const kt = await w.call("GET", `/api/pricing/hoa-hong/${m}/sua`, { as: KT });
  assert.equal(kt.status, 410, kt.text);
  assert.deepEqual(kt.json, { error: { code: "da_xoa", message: CAU_DA_XOA } }, "410 không mang nội dung");
  assert.notEqual((await w.call("GET", `/api/pricing/hoa-hong/${m}/sua`, { as: SUP })).status, 410, "Toàn quyền mở thẳng được");
  // Đối chứng: cùng lệnh trên bản ghi sống vẫn chạy.
  assert.equal((await w.call("PUT", `/api/tra-sau/goi-y/${c2}`, { as: SUP, body: { hanMuc: 5_000_000, gioTra: 48, gioAnHan: 6 } })).status, 200);
  assert.equal((await w.call("POST", "/api/pricing/muc-ta/gan", { as: KT, body: { loai: await themLoai(w), muc: c2, tuNgay: ngayVn(1) } })).status, 201);
});

test("ruling 1 — từ chối kín: không đọc được Thùng rác của cấp (hàm tiêm hỏng) ⇒ lệnh ghi trên cấp SỐNG trả 503 câu riêng của cấp, không ghi dòng nào", async () => {
  const { CAU_CHUA_KIEM_CAU_HINH } = await import("./shared/thung-rac-cau-hinh.ts");
  const w = setup({ tiemNemLoi: "cauHinhTrongThungRac" });
  const c = await themCap(w);
  const r = await w.call("PUT", `/api/tra-sau/goi-y/${c}`, { as: SUP, body: { hanMuc: 5_000_000, gioTra: 48, gioAnHan: 6 } });
  assert.equal(r.status, 503, r.text);
  assert.equal(r.json.error.message, CAU_CHUA_KIEM_CAU_HINH.cap);
  assert.equal((w.q("SELECT count(*) AS n FROM bil_credit_tier_default WHERE tier_code = ?", c)[0] as { n: number }).n, 0);
});

// ---- Đường đọc (Bước 2 của brief) -----------------------------------------------------------------------------------------------------------------------------------
test("Bước 2: vai trò / cấp / mức đã xoá rời danh sách và ô chọn (màn Vai người dùng, Cấp cho đối tác tự đăng ký, ô vai của Danh bạ, cấu hình đăng ký công khai, màn Cấp độ đại lý, danh sách mức — kể cả mức của vai trò / cấp đã xoá); tên vai ở dòng vai ĐÃ ĐÓNG của hồ sơ vẫn giữ (lịch sử, P2-1)", async () => {
  const w = setup();
  const x = await themLoai(w, "Vai Đọc Xoá Qk3");
  const song = await themLoai(w, "Vai Đọc Sống");
  const c = await themCap(w, "Cấp Đọc Xoá Qk4");
  const cSong = await themCap(w, "Cấp Đọc Sống");
  const p = hoSo(w);
  vai(w, p, x, ngayVn(-60), ngayVn(-30)); // dòng vai đã đóng — lịch sử của hồ sơ
  const mucVaiCu = mucVai(w, x, ngayVn(-60), ngayVn(-31));
  const mucCapCu = mucCap(w, c, ngayVn(-60), ngayVn(-31));
  const m = await mucDaiLy(w, 500, "2026-10-01", "2026-10-31");
  await moDangKy(w, [x, song]);
  await moDangKy(w, [song]);
  await tatLoai(w, x);
  await khoaCap(w, c);
  for (const r of [await xoaLoai(w, KT, x), await xoaCap(w, KT, c), await xoaMuc(w, KT, m)]) assert.equal(r.status, 200, r.text);
  const ma = (xs: { code?: string; ma?: string }[]) => xs.map((t) => t.code ?? t.ma);
  const loai = (await w.call("GET", "/api/pricing/loai-doi-tac", { as: KT })).json.loai;
  assert.equal(ma(loai).includes(x), false, "màn Vai người dùng bỏ vai trò đã xoá");
  assert.ok(ma(loai).includes(song));
  const cmd = (await w.call("GET", "/api/pricing/cap-mac-dinh", { as: KT })).json;
  assert.equal(ma(cmd.loai).includes(x), false, "«Cấp cho đối tác tự đăng ký» bỏ vai trò đã xoá");
  assert.equal(ma(cmd.cap).includes(c), false);
  const meta = (await w.call("GET", "/api/parties/meta", { as: ADM })).json;
  assert.equal(ma(meta.roleTypes).includes(x), false, "ô vai và bộ lọc của Danh bạ bỏ vai trò đã xoá");
  assert.ok(ma(meta.roleTypes).includes(song));
  const cauHinh = (await w.call("GET", "/api/dang-ky/cau-hinh")).json;
  assert.equal(ma(cauHinh.loaiMo).includes(x), false, "cấu hình đăng ký công khai không có vai trò đã xoá");
  const hoSoCt = await w.call("GET", `/api/parties/${p}`, { as: ADM });
  assert.equal(hoSoCt.status, 200, hoSoCt.text);
  assert.ok(JSON.stringify(hoSoCt.json).includes("Vai Đọc Xoá Qk3"), "dòng vai đã đóng của hồ sơ giữ tên vai trò (lịch sử)");
  const mucTa = (await w.call("GET", "/api/pricing/muc-ta", { as: KT })).json;
  assert.equal(ma(mucTa.muc).includes(c), false, "màn Cấp độ đại lý bỏ cấp đã xoá");
  assert.ok(ma(mucTa.muc).includes(cSong));
  const hh = await w.call("GET", "/api/pricing/hoa-hong", { as: KT });
  assert.equal(hh.status, 200, hh.text);
  const idMuc = (hh.json.dong as { id: string }[]).map((d) => d.id);
  for (const [id, vi] of [[m, "mức đã xoá"], [mucVaiCu, "mức của vai trò đã xoá"], [mucCapCu, "mức của cấp đã xoá"]] as const) assert.equal(idMuc.includes(id), false, `danh sách mức bỏ ${vi}`);
  assert.equal(JSON.stringify(hh.json).includes("Qk3") || JSON.stringify(hh.json).includes("Qk4"), false, "không lộ tên vai trò / cấp đã xoá");
});

test("Ruling 23 — «Thử tra» mức hoa hồng chạm cấu hình đã xoá: ghế văn phòng 410 (đầu vào dịch vụ; dòng thắng ở Thùng rác; cấp dòng thắng trỏ tới; cấp riêng dùng để chọn — kể cả MISSING), Toàn quyền nhận đủ; khôi phục xong thân như trước khi xoá; chonMuc không bao giờ tính mức thay thế", async () => {
  const w = setup();
  const NGAY = "2025-03-15";
  w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZTT1', 'Tour thử tra', 'perPax', 300000, 1, '2026-01-01', '2026-01-01'), ('ZTT2', 'Tour thử tra hai', 'perPax', 300000, 1, '2026-01-01', '2026-01-01')").run();
  const tra = (as: string, q: string) => w.call("GET", `/api/pricing/thu-tra?${q}`, { as });
  const kiem410 = async (q: string, nhan: string) => {
    const r = await tra(KT, q);
    assert.equal(r.status, 410, `${nhan}: ${r.text}`);
    assert.deepEqual(r.json, { error: { code: "da_xoa", message: CAU_DA_XOA } }, nhan);
  };
  // (a) dòng thắng ở Thùng rác: mức Đại lý lữ hành (mọi dịch vụ) tháng 3/2025 — Thử tra theo vai ở ngày đó chọn đúng mức này.
  const m = await mucDaiLy(w, 700, "2025-03-01", "2025-03-31");
  const qA = `loai=TRAVEL_AGENCY&dichVu=ZTT1&ngay=${NGAY}`;
  const truocA = await tra(KT, qA);
  assert.equal(truocA.status, 200, truocA.text);
  assert.equal(truocA.json.ketQua.muc?.id, m, `đối chứng: Thử tra ngày cũ chọn mức M (${truocA.text.slice(0, 160)})`);
  const tqTruocA = await tra(SUP, qA);
  assert.equal((await xoaMuc(w, KT, m)).status, 200);
  await kiem410(qA, "(a) dòng thắng ở Thùng rác");
  assert.equal((await tra(SUP, qA)).text, tqTruocA.text, "(a) Toàn quyền nhận đủ — thân như trước khi xoá");
  assert.equal((await kpMuc(w, SUP, m, LY_DO_KP)).status, 200);
  assert.equal((await tra(KT, qA)).text, truocA.text, "(a) khôi phục: thân văn phòng giống hệt trước khi xoá");
  // (b) + (c) SET: đối tác có cấp riêng C tháng 3/2025, mức của cấp C cùng tháng — dòng thắng trỏ cấp C; cấp C vào Thùng rác.
  const c = await themCap(w, "Cấp Thử Tra");
  const q = await capRieng(w, c, "2025-03-01", "2025-03-31");
  mucCap(w, c, "2025-03-01", "2025-03-31");
  const qB = `doiTac=${q}&dichVu=ZTT1&ngay=${NGAY}`;
  const truocB = await tra(KT, qB);
  assert.equal(truocB.status, 200, truocB.text);
  assert.equal(truocB.json.ketQua.trangThai, "SET", `đối chứng: chọn mức của cấp riêng (${truocB.text.slice(0, 160)})`);
  const tqTruocB = await tra(SUP, qB);
  await khoaCap(w, c);
  assert.equal((await xoaCap(w, KT, c)).status, 200);
  await kiem410(qB, "(b)/(c) cấp của dòng thắng / cấp riêng ở Thùng rác");
  assert.equal((await tra(SUP, qB)).text, tqTruocB.text, "(b) Toàn quyền nhận đủ");
  assert.equal((await kpCap(w, SUP, c, LY_DO_KP)).status, 200);
  assert.equal((await tra(KT, qB)).text, truocB.text, "(b) khôi phục: thân văn phòng giống hệt trước khi xoá");
  // (c) MISSING: đối tác có cấp riêng C2 tháng 3/2025 mà không có mức nào cho C2 — «thiếu mức»; C2 vào Thùng rác ⇒ vẫn 410 (không chỉ SET).
  const c2 = await themCap(w, "Cấp Thử Tra Hai");
  const q2 = await capRieng(w, c2, "2025-03-01", "2025-03-31");
  const qC = `doiTac=${q2}&dichVu=ZTT1&ngay=${NGAY}`;
  const truocC = await tra(KT, qC);
  assert.equal(truocC.json?.ketQua?.trangThai, "MISSING", `đối chứng: thiếu mức (${truocC.text.slice(0, 160)})`);
  await khoaCap(w, c2);
  assert.equal((await xoaCap(w, KT, c2)).status, 200);
  await kiem410(qC, "(c) MISSING — cấp riêng dùng để chọn ở Thùng rác");
  assert.equal((await tra(SUP, qC)).text, truocC.text, "(c) Toàn quyền nhận đủ");
  // (c) theo GẮN VAI TRÒ ↔ CẤP: vai R gắn cấp C3 tháng 3/2025, không mức nào cho C3 — chỉ vế `gan` của (c) bắt được (SET đi qua `gan` thì (b) cũng bắt).
  const r = await themLoai(w, "Vai Gắn Thử Tra");
  const c3 = await themCap(w, "Cấp Gắn Thử Tra");
  ganCap(w, r, c3, "2025-03-01", "2025-03-31");
  const qG = `loai=${r}&dichVu=ZTT1&ngay=${NGAY}`;
  const truocG = await tra(KT, qG);
  assert.equal(truocG.status, 200, truocG.text);
  const tqTruocG = await tra(SUP, qG);
  await khoaCap(w, c3);
  assert.equal((await xoaCap(w, KT, c3)).status, 200);
  await kiem410(qG, "(c) cấp của gắn vai trò↔cấp dùng để chọn ở Thùng rác");
  assert.equal((await tra(SUP, qG)).text, tqTruocG.text, "(c gắn) Toàn quyền nhận đủ");
  // (2) đầu vào: dịch vụ ở Thùng rác ⇒ 410 trước khi chọn; Toàn quyền vẫn chạy chọn như cũ.
  const qD = `loai=TRAVEL_AGENCY&dichVu=ZTT2&ngay=${NGAY}`;
  const truocD = await tra(KT, qD);
  assert.equal(truocD.status, 200, truocD.text);
  assert.equal((await w.call("PUT", "/api/catalog/ZTT2/ngung-ban", { as: SUP, body: { ngungBan: true } })).status, 200);
  assert.equal((await w.call("POST", "/api/catalog/ZTT2/xoa", { as: SUP, body: {} })).status, 200);
  await kiem410(qD, "(2) dịch vụ đầu vào ở Thùng rác");
  assert.equal((await tra(SUP, qD)).text, truocD.text, "(2) Toàn quyền nhận đủ");
  // Nhánh `loai` giữ nguyên (ruling 23 (2)): vai trò đã xoá ⇒ 400 «đã tắt» như trước, không 410.
  const ld = await themLoai(w, "Vai Thử Tra");
  await tatLoai(w, ld);
  assert.equal((await xoaLoai(w, KT, ld)).status, 200);
  assert.equal((await tra(KT, `loai=${ld}&dichVu=ZTT1&ngay=${NGAY}`)).status, 400);
});

test("Đợt sửa cuối (lo ngại 3 của Task 5a): câu mô tả mức của CẤP ở trang «Dữ liệu đã xoá» không lặp «cấp Cấp …» khi tên cấp đã bắt đầu bằng chữ «Cấp»; tên cấp khác vẫn có chữ «cấp» đứng trước", async () => {
  const w = setup();
  const coChu = await themCap(w, "Cấp Vàng Mô Tả");
  const khongChu = await themCap(w, "Kim Cương Mô Tả");
  const m1 = mucCap(w, coChu, "2025-03-01", "2025-03-31");
  const m2 = mucCap(w, khongChu, "2025-03-01", "2025-03-31");
  for (const m of [m1, m2]) assert.equal((await xoaMuc(w, KT, m)).status, 200);
  const tr = await w.call("GET", "/api/pricing/thung-rac", { as: SUP });
  assert.equal(tr.status, 200, tr.text);
  const moTa = (id: string): string => tr.json.muc.find((x: { id: string }) => x.id === id).moTa;
  assert.ok(moTa(m1).startsWith("Cấp Vàng Mô Tả · "), `tên cấp đã có chữ «Cấp»: ${moTa(m1)}`);
  assert.ok(!moTa(m1).includes("cấp Cấp"), moTa(m1));
  assert.ok(moTa(m2).startsWith("cấp Kim Cương Mô Tả · "), `tên cấp chưa có chữ «Cấp»: ${moTa(m2)}`);
});

test("Đợt sửa cuối (n1 của soát Task 4 — ruling 23 (3)(c) «dùng để chọn»): «Thử tra» ở ngày cũ mà dòng thắng là mức theo vai (bậc 4–6) hay mức riêng của đối tác (bậc 1–3) ⇒ ghế văn phòng nhận kết quả, KHÔNG 410, dù cấp của gắn vai trò↔cấp / cấp riêng ở ngày đó đã xoá — chonMuc không dùng các cấp đó để chọn; thân giống hệt trước khi xoá", async () => {
  const w = setup();
  const NGAY = "2025-03-15";
  w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES ('ZTN1', 'Tour thử tra bậc', 'perPax', 300000, 1, '2026-01-01', '2026-01-01')").run();
  const tra = (q: string) => w.call("GET", `/api/pricing/thu-tra?${q}`, { as: KT });
  const xoaCapDaKhoa = async (c: string) => {
    await khoaCap(w, c);
    assert.equal((await xoaCap(w, KT, c)).status, 200);
  };
  // (1) Bậc 4–6: vai R có mức riêng của vai tháng 3/2025 VÀ gắn cấp C tháng 3/2025 — mức của vai thắng trước bậc 7–9, gắn cấp không được xét.
  const r = await themLoai(w, "Vai Thử Tra Bậc Bốn");
  const mR = mucVai(w, r, "2025-03-01", "2025-03-31");
  const c = await themCap(w, "Cấp Gắn Không Dùng");
  ganCap(w, r, c, "2025-03-01", "2025-03-31");
  const q1 = `loai=${r}&dichVu=ZTN1&ngay=${NGAY}`;
  const truoc1 = await tra(q1);
  assert.equal(truoc1.status, 200, truoc1.text);
  assert.deepEqual([truoc1.json.ketQua.trangThai, truoc1.json.ketQua.muc?.id], ["SET", mR], `đối chứng: mức của vai thắng (${truoc1.text.slice(0, 200)})`);
  await xoaCapDaKhoa(c);
  const sau1 = await tra(q1);
  assert.equal(sau1.status, 200, `(1) gắn vai trò↔cấp không dùng để chọn — không 410: ${sau1.text}`);
  assert.equal(sau1.text, truoc1.text, "(1) thân giống hệt trước khi xoá cấp");
  // (2) Bậc 1–3: đối tác P có mức riêng (đích = hồ sơ) tháng 3/2025 VÀ cấp riêng C2 tháng 3/2025 — mức riêng của đối tác thắng, cấp riêng không được xét.
  const c2 = await themCap(w, "Cấp Riêng Không Dùng");
  const p = await capRieng(w, c2, "2025-03-01", "2025-03-31");
  const mP = crypto.randomUUID();
  w.sqlite.prepare(`INSERT INTO prc_commission_rule (id, target_party_id, target_role_code, scope, catalog_code, group_code, kind, rate_bp, per_pax_amount, valid_from_date, valid_to_date, note,
    created_at, created_by, updated_at, updated_by, target_tier_code) VALUES (?, ?, NULL, 'ALL', NULL, NULL, 'RATE', 450, NULL, '2025-03-01', '2025-03-31', NULL, ?, 's', ?, 's', NULL)`).run(mP, p, T0, T0);
  const q2 = `doiTac=${p}&dichVu=ZTN1&ngay=${NGAY}`;
  const truoc2 = await tra(q2);
  assert.equal(truoc2.status, 200, truoc2.text);
  assert.deepEqual([truoc2.json.ketQua.trangThai, truoc2.json.ketQua.muc?.id], ["SET", mP], `đối chứng: mức riêng của đối tác thắng (${truoc2.text.slice(0, 200)})`);
  await xoaCapDaKhoa(c2);
  const sau2 = await tra(q2);
  assert.equal(sau2.status, 200, `(2) cấp riêng không dùng để chọn — không 410: ${sau2.text}`);
  assert.equal(sau2.text, truoc2.text, "(2) thân giống hệt trước khi xoá cấp");
  // (3) Cấp riêng C3 KHÔNG có dòng mức, vai của đối tác có mức (bậc 4–6) ⇒ mức theo vai thắng; cấp riêng không quyết kết quả (khác ca MISSING của ruling 23: không vai nào có mức).
  const c3 = await themCap(w, "Cấp Riêng Trống");
  const p3 = await capRieng(w, c3, "2025-03-01", "2025-03-31");
  const vai3 = (w.q("SELECT role_type_code AS ma FROM pty_party_role WHERE party_id = ?", p3)[0] as { ma: string }).ma;
  const m3 = mucVai(w, vai3, "2025-03-01", "2025-03-31");
  const q3 = `doiTac=${p3}&dichVu=ZTN1&ngay=${NGAY}`;
  const truoc3 = await tra(q3);
  assert.deepEqual([truoc3.status, truoc3.json?.ketQua?.trangThai, truoc3.json?.ketQua?.muc?.id], [200, "SET", m3], `đối chứng: mức theo vai thắng (${truoc3.text.slice(0, 200)})`);
  await xoaCapDaKhoa(c3);
  const sau3 = await tra(q3);
  assert.equal(sau3.status, 200, `(3) cấp riêng trống không quyết kết quả — không 410: ${sau3.text}`);
  assert.equal(sau3.text, truoc3.text, "(3) thân giống hệt trước khi xoá cấp");
});
