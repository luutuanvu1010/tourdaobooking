// ADR-0238 Phần 3, Task 2 — lệnh «Xoá» và «Khôi phục» DỊCH VỤ qua ROUTE THẬT (khung tests/audit/harness.mjs — router + mọi module trên SQLite dựng từ migrations; gốc lắp ráp thật nên điều kiện
// chặn ghép ở src/index.ts được chạy). Kế hoạch docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-3-cau-hinh.md Task 2: tiêu chí 1, 5, 7, 12 của ADR-0238; «đã ngừng bán là điều kiện bắt buộc»
// (ruling 11 — route và trigger cùng định nghĩa); từng thứ «đang áp» ⇒ 409 nêu đúng tên việc (ruling 3, 14); câu gác đứng trước câu chèn (ruling 12); khôi phục ⇒ vẫn ngừng bán; Trọng tâm 2
// (đơn cũ giữ bản chụp). Khuôn: src/thung-rac-ho-so.test.ts (Phần 2). Tên, số ở đây là dữ liệu GIẢ. Dữ liệu cấu hình con gieo bằng ĐÚNG bộ cột của câu chèn thật của module chủ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { seedStaff, world } from "../tests/audit/harness.mjs";
import { A, ADM, PARTNER, SUP, inDays, svc } from "../tests/audit/xac-nhan-khung.mjs";
import { CAU_DA_XOA, CHU_KHONG_NEU_LY_DO } from "./shared/thung-rac.ts";
import { CAU_NGOAI_PHAM_VI_THEO_LOAI, CAU_TU_CHOI_XOA } from "./shared/quyen-xoa.ts";
import { CAU_CHUA_KIEM_XOA, CAU_VUONG_XOA, MA_CON_VUONG, type MaVuongXoa } from "./shared/thung-rac-ho-so.ts";
import { CAU_DICH_VU_KHONG_O_THUNG_RAC } from "./shared/thung-rac-cau-hinh.ts";

interface Check { code: string; sql: string; level: string; mode?: "rows"; dem?: (rows: unknown[]) => number }
const { CHECKS, demViPham } = (await import(new URL("../scripts/audit-checks.mjs", import.meta.url).href)) as { CHECKS: Check[]; demViPham: (c: Check, rows: unknown[]) => number };

const QT = "0e238340-0000-4000-8000-000000000001"; // Quản trị + Quyền xoá
const KT = "0e238340-0000-4000-8000-000000000002"; // Kế toán + Quyền xoá (không có ô ngừng bán)
const QL = "0e238340-0000-4000-8000-000000000003"; // Quản lý bán hàng + Quyền xoá (cấp riêng)
const AT = "2026-11-01T00:00:00.000Z";
const LY_DO_KP = "Xoá nhầm, lấy lại";

function setup(tuyChon: Record<string, unknown> = {}) {
  const w = world(tuyChon);
  seedStaff(w.sqlite, { id: A, phone: "0900000001", name: "An", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản trị", perms: ["ADMIN"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: PARTNER, phone: "0900000008", name: "Đối tác", perms: ["PARTNER"] });
  seedStaff(w.sqlite, { id: QT, phone: "0907238341", name: "Quản Trị Xoá", perms: ["ADMIN", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: KT, phone: "0907238342", name: "Kế Toán Xoá", perms: ["ACCOUNTING", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: QL, phone: "0907238343", name: "Quản Lý Xoá", perms: ["SALES", "SALES_MANAGER", "DATA_TRASH"], vai: "SALES_MANAGER" });
  // ADR-0240 (R-STF-XOA-2): tài khoản có vai giữ «Quyền xoá» khi công tắc tắt phải có dòng «Cộng thêm» — đúng hình dữ liệu thật.
  w.sqlite.prepare("INSERT INTO stf_permission_adjustment (id, staff_id, permission_type_code, direction, reason, valid_from_at, created_at, updated_at) VALUES ('adj-ql-xoa-dv', ?, 'DATA_TRASH', 'ADD', 'cấp riêng', ?, ?, ?)").run(QL, AT, AT, AT);
  return w;
}
type W = ReturnType<typeof setup>;

const dichVu = (w: W, ma: string, ten = `Tour ${ma}`) =>
  w.sqlite.prepare("INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES (?, ?, 'perPax', 300000, 1, '2026-01-01', '2026-01-01')").run(ma, ten);
/** Ngừng bán QUA ROUTE (Quản lý bán hàng — ô catalog.hidden.write). */
async function ngungBan(w: W, ma: string, ngung = true) {
  const r = await w.call("PUT", `/api/catalog/${ma}/ngung-ban`, { as: QL, body: { ngungBan: ngung } });
  assert.equal(r.status, 200, r.text);
}
const than = (lyDo: unknown) => (lyDo === undefined ? {} : { lyDo });
const xoaDv = (w: W, as: string, ma: string, lyDo?: unknown) => w.call("POST", `/api/catalog/${ma}/xoa`, { as, body: than(lyDo) });
const kpDv = (w: W, as: string, ma: string, lyDo: unknown) => w.call("POST", `/api/catalog/${ma}/khoi-phuc`, { as, body: than(lyDo) });
const ma = (r: { json: any }) => r.json?.error?.code;
const dongMo = (w: W, code: string) => (w.q("SELECT reason, deleted_by FROM ctl_service_trash WHERE catalog_code = ? AND restored_at IS NULL", code) as { reason: string | null; deleted_by: string }[]).map((x) => ({ ...x }));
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

// =================================================================================================================================================
test("tiêu chí 1, 5, 12: thiếu mã ⇒ 403 khong_co_quyen_xoa; Kế toán có mã ⇒ 403 ngoài phạm vi; Quản lý bán hàng có mã xoá được; reason NULL, nhật ký mã dịch vụ không tên; người xoá không tự khôi phục; Thùng rác chỉ Toàn quyền", async () => {
  const w = setup();
  dichVu(w, "ZD1", "Tour Xoá Zq7");
  for (const as of [ADM, A]) {
    const r = await xoaDv(w, as, "ZD1");
    assert.equal(r.status, 403, `${as}: ${r.text}`);
    assert.deepEqual(r.json.error, { code: "khong_co_quyen_xoa", message: CAU_TU_CHOI_XOA.khong_co_quyen_xoa });
  }
  const kt = await xoaDv(w, KT, "ZD1");
  assert.equal(kt.status, 403, kt.text);
  assert.deepEqual(kt.json.error, { code: "ngoai_pham_vi", message: CAU_NGOAI_PHAM_VI_THEO_LOAI.dich_vu }, "Kế toán không ngừng bán được dịch vụ nên không xoá được");
  assert.equal((await xoaDv(w, PARTNER, "ZD1")).status, 403, "Đối tác không qua cổng văn phòng");
  assert.equal((await xoaDv(w, QL, "ma bad")).status, 404);
  assert.equal((await xoaDv(w, QL, "ZKHONGCO")).status, 404, "mã đúng dạng mà không có dịch vụ ⇒ 404");
  assert.deepEqual(dongMo(w, "ZD1"), [], "mọi lần bị từ chối không ghi dòng Thùng rác");
  // ADR-0242 Đ3: Xoá một bước — dịch vụ ĐANG BÁN xoá thẳng được; lô ghi Ngừng bán (hidden = 1) TRƯỚC câu chèn Thùng rác, nhật ký có thêm «Ngừng bán dịch vụ».
  const r = await xoaDv(w, QL, "ZD1");
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { ok: true });
  assert.deepEqual(dongMo(w, "ZD1"), [{ reason: null, deleted_by: QL }], "reason NULL khi không nêu lý do");
  const nk = nhatKy(w, "service_trashed", "ZD1");
  assert.deepEqual(nk, [{ staff_id: QL, target_type: "catalog", target_id: "ZD1", detail: CHU_KHONG_NEU_LY_DO }]);
  assert.equal((w.q("SELECT hidden FROM catalog_override WHERE code = 'ZD1'")[0] as { hidden: number }).hidden, 1, "lô Xoá ghi Ngừng bán");
  assert.deepEqual(nhatKy(w, "catalog_hidden", "ZD1").map((x) => x.staff_id), [QL], "đang bán ⇒ thêm một dòng «Ngừng bán dịch vụ» cùng lô");
  assert.equal(JSON.stringify(nk).includes("Zq7"), false, "nhật ký không mang tên dịch vụ");

  const lan2 = await xoaDv(w, QT, "ZD1");
  assert.equal(lan2.status, 409, lan2.text);
  assert.deepEqual(lan2.json, { error: { code: "da_xoa", message: CAU_DA_XOA } });
  for (const as of [QL, QT]) assert.equal((await kpDv(w, as, "ZD1", LY_DO_KP)).status, 403, `tiêu chí 12: ${as}`);

  const tr = await w.call("GET", "/api/catalog/thung-rac", { as: SUP });
  assert.equal(tr.status, 200, tr.text);
  assert.equal(tr.json.dichVu.length, 1);
  assert.deepEqual({ ...tr.json.dichVu[0], xoaLuc: typeof tr.json.dichVu[0].xoaLuc }, { ma: "ZD1", ten: "Tour Xoá Zq7", nguoiXoa: "Quản Lý Xoá", xoaLuc: "string", lyDo: null });
  for (const as of [KT, QL, A]) assert.equal((await w.call("GET", "/api/catalog/thung-rac", { as })).status, 403, as);
  for (const as of [QT, ADM]) assert.equal((await w.call("GET", "/api/catalog/thung-rac", { as })).status, 200, `${as}: Quản trị xem để «Xoá hẳn» (ADR-0291)`);

  // Lý do có số điện thoại ⇒ 400, không dòng nào; Quản trị có mã xoá được với lý do. ZD2 đã ngừng bán sẵn ⇒ lô không ghi thêm «Ngừng bán dịch vụ».
  dichVu(w, "ZD2");
  await ngungBan(w, "ZD2");
  const ghiDeTruoc = w.q("SELECT * FROM catalog_override WHERE code = 'ZD2'");
  const coSo = await xoaDv(w, QT, "ZD2", "khách 0912345678 nhờ xoá");
  assert.equal(coSo.status, 400, coSo.text);
  assert.deepEqual(dongMo(w, "ZD2"), []);
  assert.equal((await xoaDv(w, QT, "ZD2", "Dịch vụ cũ, không bán nữa")).status, 200);
  assert.deepEqual(dongMo(w, "ZD2"), [{ reason: "Dịch vụ cũ, không bán nữa", deleted_by: QT }]);
  assert.deepEqual(w.q("SELECT * FROM catalog_override WHERE code = 'ZD2'"), ghiDeTruoc, "đã ngừng bán: dòng ngừng bán không bị chạm");
  assert.deepEqual(nhatKy(w, "catalog_hidden", "ZD2").map((x) => x.staff_id), [QL], "chỉ dòng của lần ngừng bán trước, lô Xoá không ghi thêm");
});

test("ADR-0242 Đ3: dịch vụ ĐANG BÁN còn vướng (đơn chưa xong) ⇒ 409, cả lô lui — dịch vụ vẫn đang bán (hidden vẫn 0 / không có dòng), không nhật ký", async () => {
  const w = setup();
  dichVu(w, "ZD1");
  VIEC.find((v) => v.ma === "dv_ngung_ban_ngay")!.dangAp(w, "ZD1");
  const r = await xoaDv(w, QL, "ZD1");
  assert.equal(r.status, 409, r.text);
  assert.deepEqual(r.json.vuong, [{ ma: "dv_ngung_ban_ngay", cau: CAU_VUONG_XOA.dv_ngung_ban_ngay(1) }]);
  assert.deepEqual(w.q("SELECT hidden FROM catalog_override WHERE code = 'ZD1' AND hidden = 1"), [], "vẫn đang bán");
  assert.deepEqual(dongMo(w, "ZD1"), []);
  assert.deepEqual([nhatKy(w, "catalog_hidden", "ZD1"), nhatKy(w, "service_trashed", "ZD1")], [[], []]);
  // Vướng chen giữa lúc đọc và lúc ghi (câu gác): cả lô lui, kể cả câu Ngừng bán đứng trước câu chèn.
  dichVu(w, "ZD3");
  const loXoa = (stmts: { sql?: string; query?: string }[]) => stmts.some((s) => /INSERT INTO ctl_service_trash/.test(String(s.sql ?? s.query ?? s)));
  w.chenTruocLo(loXoa, () => VIEC.find((v) => v.ma === "dv_ngung_ban_ngay")!.dangAp(w, "ZD3"));
  const r3 = await xoaDv(w, QL, "ZD3");
  assert.equal(r3.status, 409, r3.text);
  assert.deepEqual(w.q("SELECT hidden FROM catalog_override WHERE code = 'ZD3' AND hidden = 1"), [], "câu gác vấp ⇒ câu Ngừng bán cùng lô cũng lui");
  assert.deepEqual(dongMo(w, "ZD3"), []);
});

test("tiêu chí 7 + khôi phục: chỉ Toàn quyền, bắt buộc lý do; mọi dòng của dịch vụ y nguyên; vẫn ngừng bán (hidden = 1); luật fail của audit-checks = 0 trước / sau xoá / sau khôi phục; khôi phục hai lần ⇒ 409; xoá lại được", async () => {
  const w = setup();
  dichVu(w, "ZD1");
  w.sqlite.prepare("INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, updated_at) VALUES ('cv-zd1', 'SERVICE', 'ZD1', 1, ?, ?, ?)").run(AT, AT, AT);
  await ngungBan(w, "ZD1");
  // M3 (đợt sửa cuối): dịch vụ từng ghi đè giá — hộp «Khôi phục» hứa «giữ nguyên tên và giá như lúc xoá» (ADR-0242); bài canh đúng lời hứa đó (dòng ghi đè còn sót vẫn y nguyên).
  w.sqlite.prepare("UPDATE catalog_override SET prices_json = '{\"adult\":450000}', base_json = '{\"adult\":500000}' WHERE code = 'ZD1'").run();
  const chup = () => ({
    item: w.q("SELECT * FROM catalog_item WHERE code = 'ZD1'"),
    ghiDe: w.q("SELECT * FROM catalog_override WHERE code = 'ZD1'"),
    coVe: w.q("SELECT * FROM ctl_service_ticket_flag WHERE code = 'ZD1'"),
  });
  assert.deepEqual(kiemDuLieu(w), { fail: 0, loi: [] }, "trước khi xoá");
  const truoc = chup();
  assert.equal((await xoaDv(w, QL, "ZD1", "Ngừng hẳn")).status, 200);
  assert.deepEqual(kiemDuLieu(w), { fail: 0, loi: [] }, "sau khi xoá");
  assert.deepEqual(chup(), truoc, "xoá không sửa dòng nào của dịch vụ");
  const thieu = await kpDv(w, SUP, "ZD1", "");
  assert.equal(thieu.status, 400, "khôi phục bắt buộc lý do");
  assert.equal((await kpDv(w, SUP, "ZD1", "khách 0912345678")).status, 400, "lý do khôi phục không mang số điện thoại");
  const kp = await kpDv(w, SUP, "ZD1", LY_DO_KP);
  assert.equal(kp.status, 200, kp.text);
  assert.deepEqual(chup(), truoc, "khôi phục: mọi dòng y nguyên — vẫn ngừng bán (dòng ghi đè hidden = 1 không đổi)");
  assert.equal((w.q("SELECT hidden FROM catalog_override WHERE code = 'ZD1'")[0] as { hidden: number }).hidden, 1);
  assert.deepEqual({ ...w.q("SELECT prices_json, base_json FROM catalog_override WHERE code = 'ZD1'")[0] }, { prices_json: '{"adult":450000}', base_json: '{"adult":500000}' }, "M3: giá ghi đè giữ nguyên qua Xoá / Khôi phục");
  assert.deepEqual(kiemDuLieu(w), { fail: 0, loi: [] }, "sau khi khôi phục");
  assert.deepEqual(nhatKy(w, "service_restored", "ZD1"), [{ staff_id: SUP, target_type: "catalog", target_id: "ZD1", detail: LY_DO_KP }]);
  const lan2 = await kpDv(w, SUP, "ZD1", LY_DO_KP);
  assert.equal(lan2.status, 409, lan2.text);
  assert.deepEqual(lan2.json.error, { code: "khong_o_thung_rac", message: CAU_DICH_VU_KHONG_O_THUNG_RAC });
  assert.equal((await kpDv(w, SUP, "ZKHONGCO", LY_DO_KP)).status, 404);
  assert.equal((await xoaDv(w, QT, "ZD1")).status, 200, "khôi phục (vẫn ngừng bán) rồi xoá lại được");
  assert.equal((w.q("SELECT count(*) AS n FROM ctl_service_trash WHERE catalog_code = 'ZD1'")[0] as { n: number }).n, 2, "lịch sử xoá / khôi phục giữ đủ");
});

// ---- Từng thứ «đang áp» ⇒ 409 nêu đúng tên việc -------------------------------------------------------------------------------------------------------------
const T0 = "2026-01-01T00:00:00.000Z";
const truocDay = new Date(Date.now() - 86_400_000).toISOString();
const sauNay = new Date(Date.now() + 86_400_000).toISOString();
let soMa = 0;
const mid = (p: string) => `${p}-${++soMa}`;
const congTyChu = (w: W) => (w.q("SELECT party_id FROM v_pty_owner_company")[0] as { party_id: string }).party_id;
/** Mỗi việc: gieo bản «đang áp» (hoặc sắp áp) và bản «đã hết / đã kết thúc» (không chặn) — đúng bộ cột của câu chèn thật của module chủ. */
const VIEC: { ma: MaVuongXoa; dangAp: (w: W, dv: string) => void; daHet: (w: W, dv: string) => void }[] = [
  {
    ma: "dv_muc_hoa_hong",
    dangAp: (w, dv) => w.sqlite.prepare("INSERT INTO prc_commission_rule (id, target_role_code, scope, catalog_code, kind, rate_bp, valid_from_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'TRAVEL_AGENCY', 'SERVICE', ?, 'RATE', 500, ?, ?, 's', ?, 's')").run(mid("mh"), dv, inDays(10), T0, T0),
    daHet: (w, dv) => w.sqlite.prepare("INSERT INTO prc_commission_rule (id, target_role_code, scope, catalog_code, kind, rate_bp, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'TRAVEL_AGENCY', 'SERVICE', ?, 'RATE', 500, ?, ?, ?, 's', ?, 's')").run(mid("mh"), dv, inDays(-30), inDays(-1), T0, T0),
  },
  {
    ma: "dv_dieu_khoan",
    dangAp: (w, dv) => w.sqlite.prepare("INSERT INTO prc_supply_term (id, scope, catalog_code, seller_party_id, valid_from_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, ?, ?, ?, 's', ?, 's')").run(mid("cu"), dv, congTyChu(w), inDays(-5), T0, T0),
    daHet: (w, dv) => w.sqlite.prepare("INSERT INTO prc_supply_term (id, scope, catalog_code, seller_party_id, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, ?, ?, ?, ?, 's', ?, 's')").run(mid("cu"), dv, congTyChu(w), inDays(-30), inDays(-1), T0, T0),
  },
  {
    ma: "dv_luat_ban",
    dangAp: (w, dv) => w.sqlite.prepare("INSERT INTO prc_sales_block (id, role_type_code, scope, catalog_code, valid_from_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'TRAVEL_AGENCY', 'SERVICE', ?, ?, ?, 's', ?, 's')").run(mid("lb"), dv, inDays(3), T0, T0),
    daHet: (w, dv) => w.sqlite.prepare("INSERT INTO prc_sales_block (id, role_type_code, scope, catalog_code, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'TRAVEL_AGENCY', 'SERVICE', ?, ?, ?, ?, 's', ?, 's')").run(mid("lb"), dv, inDays(-30), inDays(-1), T0, T0),
  },
  {
    ma: "dv_tra_sau",
    dangAp: (w, dv) => w.sqlite.prepare("INSERT INTO bil_service_credit_rule (id, target_kind, target_code, due_hours, grace_hours, valid_from, valid_to, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, 24, 0, ?, NULL, ?, 's', ?, 's')").run(mid("ts"), dv, T0, T0, T0),
    daHet: (w, dv) => w.sqlite.prepare("INSERT INTO bil_service_credit_rule (id, target_kind, target_code, due_hours, grace_hours, valid_from, valid_to, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, 24, 0, ?, ?, ?, 's', ?, 's')").run(mid("ts"), dv, T0, truocDay, T0, T0),
  },
  {
    ma: "dv_tra_checkin",
    dangAp: (w, dv) => w.sqlite.prepare("INSERT INTO ord_checkin_service_rule (id, target_kind, target_code, allowed, valid_from, valid_to, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, 1, ?, NULL, ?, 's', ?, 's')").run(mid("ck"), dv, T0, T0, T0),
    daHet: (w, dv) => w.sqlite.prepare("INSERT INTO ord_checkin_service_rule (id, target_kind, target_code, allowed, valid_from, valid_to, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, 1, ?, ?, ?, 's', ?, 's')").run(mid("ck"), dv, T0, truocDay, T0, T0),
  },
  {
    ma: "dv_gia_mua_vu",
    dangAp: (w, dv) => w.sqlite.prepare("INSERT INTO ctl_seasonal_price (id, scope, catalog_code, group_code, from_date, to_date, pct, amount, created_at, created_by, updated_at, updated_by, approved_at, approved_by) VALUES (?, 'SERVICE', ?, NULL, ?, ?, 10, 0, ?, 'nguoi-dat', ?, 'nguoi-duyet', ?, 'nguoi-duyet')").run(mid("mv"), dv, inDays(5), inDays(9), T0, T0, T0),
    daHet: (w, dv) => w.sqlite.prepare("INSERT INTO ctl_seasonal_price (id, scope, catalog_code, group_code, from_date, to_date, pct, amount, created_at, created_by, updated_at, updated_by, approved_at, approved_by) VALUES (?, 'SERVICE', ?, NULL, ?, ?, 10, 0, ?, 'nguoi-dat', ?, 'nguoi-duyet', ?, 'nguoi-duyet')").run(mid("mv"), dv, inDays(-10), inDays(-2), T0, T0, T0),
  },
  {
    ma: "dv_gia_mua_vu_cho_duyet",
    dangAp: (w, dv) => w.sqlite.prepare("INSERT INTO ctl_seasonal_price (id, scope, catalog_code, group_code, from_date, to_date, pct, amount, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, NULL, ?, ?, 10, 0, ?, 'nguoi-dat', ?, 'nguoi-dat')").run(mid("mv"), dv, inDays(20), inDays(25), T0, T0),
    daHet: (w, dv) => w.sqlite.prepare("INSERT INTO ctl_seasonal_price (id, scope, catalog_code, group_code, from_date, to_date, pct, amount, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, NULL, ?, ?, 10, 0, ?, 'nguoi-dat', ?, 'nguoi-dat')").run(mid("mv"), dv, inDays(-20), inDays(-15), T0, T0),
  },
  {
    // ADR-0266: chính sách giá đang áp / sắp áp / chờ duyệt có dòng cho dịch vụ (chưa kết thúc, ngày cuối chưa qua). Đã kết thúc hoặc đã qua ngày cuối: không vướng.
    ma: "dv_chinh_sach_gia",
    dangAp: (w, dv) => {
      const id = mid("cs");
      w.sqlite.prepare("INSERT INTO ctl_price_policy (id, group_code, from_date, to_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'TDA', ?, ?, ?, 'nguoi-dat', ?, 'nguoi-dat')").run(id, inDays(20), inDays(25), T0, T0);
      w.sqlite.prepare("INSERT INTO ctl_price_policy_line (id, policy_id, catalog_code, price_adult, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 100000, ?, 's', ?, 's')").run(mid("csd"), id, dv, T0, T0);
    },
    daHet: (w, dv) => {
      for (const [tu, den, ket] of [[inDays(20), inDays(25), T0], [inDays(-20), inDays(-15), null]] as const) {
        const id = mid("cs");
        w.sqlite.prepare("INSERT INTO ctl_price_policy (id, group_code, from_date, to_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'TDA', ?, ?, ?, 'nguoi-dat', ?, 'nguoi-dat')").run(id, tu, den, T0, T0);
        w.sqlite.prepare("INSERT INTO ctl_price_policy_line (id, policy_id, catalog_code, price_adult, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 100000, ?, 's', ?, 's')").run(mid("csd"), id, dv, T0, T0);
        if (ket) w.sqlite.prepare("UPDATE ctl_price_policy SET ended_at = ?, ended_by = 's' WHERE id = ?").run(ket, id);
      }
    },
  },
  {
    ma: "dv_ngung_ban_ngay",
    dangAp: (w, dv) => w.sqlite.prepare("INSERT INTO ctl_sales_pause (id, scope, catalog_code, group_code, from_date, to_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, NULL, ?, ?, ?, 's', ?, 's')").run(mid("np"), dv, inDays(30), inDays(31), T0, T0),
    daHet: (w, dv) => w.sqlite.prepare("INSERT INTO ctl_sales_pause (id, scope, catalog_code, group_code, from_date, to_date, created_at, created_by, updated_at, updated_by, ended_at) VALUES (?, 'SERVICE', ?, NULL, ?, ?, ?, 's', ?, 's', ?)").run(mid("np"), dv, inDays(30), inDays(31), T0, T0, T0),
  },
  {
    ma: "dv_chuong_trinh_phi",
    dangAp: (w, dv) => {
      const id = mid("ct");
      w.sqlite.prepare("INSERT INTO prc_transfer_fee_program (id, name, scope, trip_from, trip_to, include_private, created_at, updated_at) VALUES (?, 'Chương trình thử', 'SERVICES', ?, ?, 0, ?, ?)").run(id, inDays(1), inDays(60), T0, T0);
      w.sqlite.prepare("INSERT INTO prc_transfer_fee_program_scope (program_id, catalog_code, party_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, NULL, ?, 's', ?, 's')").run(id, dv, T0, T0);
    },
    daHet: (w, dv) => {
      const id = mid("ct");
      w.sqlite.prepare("INSERT INTO prc_transfer_fee_program (id, name, scope, trip_from, trip_to, include_private, created_at, updated_at, ended_at, ended_by) VALUES (?, 'Chương trình đã kết thúc', 'SERVICES', ?, ?, 0, ?, ?, ?, 's')").run(id, inDays(1), inDays(60), T0, T0, truocDay);
      w.sqlite.prepare("INSERT INTO prc_transfer_fee_program_scope (program_id, catalog_code, party_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, NULL, ?, 's', ?, 's')").run(id, dv, T0, T0);
      const cu = mid("ct");
      w.sqlite.prepare("INSERT INTO prc_transfer_fee_program (id, name, scope, trip_from, trip_to, include_private, created_at, updated_at) VALUES (?, 'Chương trình đã qua ngày', 'SERVICES', ?, ?, 0, ?, ?)").run(cu, inDays(-60), inDays(-1), T0, T0);
      w.sqlite.prepare("INSERT INTO prc_transfer_fee_program_scope (program_id, catalog_code, party_id, created_at, created_by, updated_at, updated_by) VALUES (?, ?, NULL, ?, 's', ?, 's')").run(cu, dv, T0, T0);
    },
  },
  {
    ma: "dv_phi_don",
    dangAp: (w, dv) => {
      const id = mid("mp");
      w.sqlite.prepare("INSERT INTO prc_transfer_fee_rule (id, kind, amount, valid_from_date, valid_to_date, condition_sig, note, created_at, created_by, updated_at, updated_by) VALUES (?, 'PER_PAX', 50000, ?, NULL, ?, NULL, ?, 's', ?, 's')").run(id, inDays(-3), `sig-${id}`, T0, T0);
      w.sqlite.prepare("INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, ?, 's', ?, 's')").run(id, dv, T0, T0);
    },
    daHet: (w, dv) => {
      const id = mid("mp");
      w.sqlite.prepare("INSERT INTO prc_transfer_fee_rule (id, kind, amount, valid_from_date, valid_to_date, condition_sig, note, created_at, created_by, updated_at, updated_by) VALUES (?, 'PER_PAX', 50000, ?, ?, ?, NULL, ?, 's', ?, 's')").run(id, inDays(-30), inDays(-1), `sig-${id}`, T0, T0);
      w.sqlite.prepare("INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, ?, 's', ?, 's')").run(id, dv, T0, T0);
    },
  },
  {
    ma: "dv_lo_ve",
    dangAp: (w, dv) => {
      const lo = mid("lo");
      w.sqlite.prepare("INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, source, support_phone, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'ADULT', 'Vé thử', 'ACTIVE', 'HANG_NGOAI', NULL, ?, 's', ?, 's')").run(lo, dv, T0, T0);
      w.sqlite.prepare("INSERT INTO vdt_ticket (id, batch_id, ticket_code, valid_from, valid_to, slot_time, storage_key, content_kind, byte_size, content_hash, status, created_at, created_by, updated_at, updated_by, serial) VALUES (?, ?, ?, ?, ?, NULL, ?, 'image/png', 10, ?, 'AVAILABLE', ?, 's', ?, 's', NULL)").run(mid("ve"), lo, mid("MAVE"), inDays(-1), inDays(30), mid("kho"), mid("bam"), T0, T0);
    },
    daHet: (w, dv) => {
      const lo = mid("lo");
      w.sqlite.prepare("INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, source, support_phone, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'ADULT', 'Vé hết hạn', 'ACTIVE', 'HANG_NGOAI', NULL, ?, 's', ?, 's')").run(lo, dv, T0, T0);
      w.sqlite.prepare("INSERT INTO vdt_ticket (id, batch_id, ticket_code, valid_from, valid_to, slot_time, storage_key, content_kind, byte_size, content_hash, status, created_at, created_by, updated_at, updated_by, serial) VALUES (?, ?, ?, ?, ?, NULL, ?, 'image/png', 10, ?, 'AVAILABLE', ?, 's', ?, 's', NULL)").run(mid("ve"), lo, mid("MAVE"), inDays(-30), inDays(-1), mid("kho"), mid("bam"), T0, T0);
    },
  },
];

test("từng thứ «đang áp» (mức theo dịch vụ, điều khoản, luật bán, Trả sau, Trả lúc check-in, giá mùa vụ đang áp / chờ duyệt — ruling 14, ngừng bán theo ngày, chương trình phí, phí đưa đón, lô vé còn vé) ⇒ 409 nêu đúng tên việc; bản đã hết / đã kết thúc không chặn", async () => {
  const w = setup();
  for (const [i, v] of VIEC.entries()) {
    const dv = `ZV${String(i + 1).padStart(2, "0")}`;
    dichVu(w, dv);
    await ngungBan(w, dv);
    v.dangAp(w, dv);
    const r = await xoaDv(w, QL, dv);
    assert.equal(r.status, 409, `${v.ma}: ${r.text}`);
    assert.equal(r.json.error.code, MA_CON_VUONG);
    assert.deepEqual(r.json.vuong, [{ ma: v.ma, cau: CAU_VUONG_XOA[v.ma](1) }], v.ma);
    assert.equal(r.json.error.message, CAU_VUONG_XOA[v.ma](1));
    assert.deepEqual(dongMo(w, dv), [], `${v.ma}: không dòng Thùng rác`);
  }
  // Mọi bản đã hết / đã kết thúc gom trên MỘT dịch vụ ⇒ xoá được.
  dichVu(w, "ZVOK");
  await ngungBan(w, "ZVOK");
  for (const v of VIEC) v.daHet(w, "ZVOK");
  const ok = await xoaDv(w, QL, "ZVOK");
  assert.equal(ok.status, 200, ok.text);
  // Dấu theo NHÓM, mức theo nhóm không thuộc dịch vụ — không chặn.
});

test("đơn chưa xong có mã (nháp, chờ, đã xác nhận chưa giao) ⇒ 409; đơn ở Thùng rác vẫn chặn, câu nói «trong đó N đơn ở Thùng rác — nhờ Toàn quyền» (ruling 3); đơn đã giao không chặn", async () => {
  const w = setup();
  dichVu(w, "ZD1");
  const lapDon = async (as: string) => {
    const r = await w.call("POST", "/api/orders", { as, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZD1", inDays(3))] } });
    assert.equal(r.status, 201, r.text);
    return r.json.order.id as string;
  };
  const nhap = await lapDon(QL);
  const xacNhan = await lapDon(A);
  assert.equal((await w.xacNhanDon(xacNhan, A)).status, 200);
  await ngungBan(w, "ZD1");
  const r1 = await xoaDv(w, QL, "ZD1");
  assert.equal(r1.status, 409, r1.text);
  assert.deepEqual(r1.json.vuong, [{ ma: "dv_don_chua_xong", cau: CAU_VUONG_XOA.dv_don_chua_xong(2) }]);
  // Nháp vào Thùng rác (người lập có «Quyền xoá») — vẫn chặn, kèm câu Thùng rác.
  assert.equal((await w.call("POST", `/api/orders/${nhap}/xoa`, { as: QL, body: {} })).status, 200);
  const r2 = await xoaDv(w, QL, "ZD1");
  assert.equal(r2.status, 409, r2.text);
  assert.deepEqual(r2.json.vuong, [{ ma: "dv_don_chua_xong", cau: CAU_VUONG_XOA.dv_don_chua_xong(2) }, { ma: "dv_don_o_thung_rac", cau: CAU_VUONG_XOA.dv_don_o_thung_rac(1) }]);
  assert.match(r2.json.error.message, /Trong đó 1 đơn đã xoá — hãy nhờ Quản trị hệ thống/);
  // Toàn quyền huỷ… ở đây: đơn đã xác nhận được giao (đúng bộ cột của câu `dat_giao`), nháp khôi phục rồi người lập huỷ bằng cách bỏ dịch vụ — gieo thẳng: đơn nháp đổi sang dịch vụ khác.
  w.sqlite.prepare("UPDATE orders SET delivered_at = ?, delivered_by = ?, updated_at = ? WHERE id = ?").run(AT, A, AT, xacNhan);
  const r3 = await xoaDv(w, QL, "ZD1");
  assert.deepEqual(r3.json.vuong, [{ ma: "dv_don_chua_xong", cau: CAU_VUONG_XOA.dv_don_chua_xong(1) }, { ma: "dv_don_o_thung_rac", cau: CAU_VUONG_XOA.dv_don_o_thung_rac(1) }], "đơn đã giao không chặn");
});

test("ruling 12: câu gác đứng TRƯỚC câu chèn — việc «đang áp» chen giữa lúc đọc và lúc ghi ⇒ cả lô lui, 409 nêu đúng việc; «Mở bán lại» chen giữa ⇒ 409 chưa ngừng bán (trigger ruling 11), không giả «đã xoá»", async () => {
  const w = setup();
  dichVu(w, "ZD1");
  await ngungBan(w, "ZD1");
  const loXoa = (stmts: { sql?: string; query?: string }[]) => stmts.some((s) => /INSERT INTO ctl_service_trash/.test(String(s.sql ?? s.query ?? s)));
  w.chenTruocLo(loXoa, () => VIEC.find((v) => v.ma === "dv_ngung_ban_ngay")!.dangAp(w, "ZD1"));
  const r = await xoaDv(w, QL, "ZD1");
  assert.equal(r.status, 409, r.text);
  assert.deepEqual(r.json.vuong, [{ ma: "dv_ngung_ban_ngay", cau: CAU_VUONG_XOA.dv_ngung_ban_ngay(1) }]);
  assert.deepEqual(dongMo(w, "ZD1"), []);
  assert.deepEqual(nhatKy(w, "service_trashed", "ZD1"), [], "lô lui trọn — không nhật ký");

  // ADR-0242 Đ3.2: «Mở bán lại» chen giữa lúc đọc và lúc ghi không còn làm lô thua — câu Ngừng bán của CHÍNH lô đứng trước câu chèn (trigger ruling 11 giữ nguyên, thấy hidden = 1).
  dichVu(w, "ZD2");
  await ngungBan(w, "ZD2");
  w.chenTruocLo(loXoa, () => w.sqlite.prepare("UPDATE catalog_override SET hidden = 0 WHERE code = 'ZD2'").run());
  const r2 = await xoaDv(w, QL, "ZD2");
  assert.equal(r2.status, 200, r2.text);
  assert.equal((w.q("SELECT hidden FROM catalog_override WHERE code = 'ZD2'")[0] as { hidden: number }).hidden, 1);
  assert.equal(dongMo(w, "ZD2").length, 1);
});

test("từ chối kín: điều kiện / câu gác của module khác không có ⇒ 503, không dòng nào; trang Thùng rác thiếu nhãn người xoá ⇒ 503", async () => {
  for (const ten of ["vuongXoaCauHinh", "cauGacXoaCauHinh"]) {
    const w = setup({ tiemNemLoi: ten });
    dichVu(w, "ZD1");
    await ngungBan(w, "ZD1");
    const r = await xoaDv(w, QL, "ZD1");
    assert.equal(r.status, 503, `${ten}: ${r.text}`);
    assert.equal(r.json.error.message, CAU_CHUA_KIEM_XOA);
    assert.deepEqual(dongMo(w, "ZD1"), []);
  }
  const w = setup({ khongTiemNhan: true });
  assert.equal((await w.call("GET", "/api/catalog/thung-rac", { as: SUP })).status, 503);
});

test("Trọng tâm 2: đơn cũ (đã giao) của dịch vụ đã xoá mở lại vẫn đúng bản chụp — tên, giá, tổng tiền y nguyên; lịch sử đơn không lộ dòng Xoá dịch vụ", async () => {
  const w = setup();
  dichVu(w, "ZD1", "Tour Cũ Zk4");
  const lap = await w.call("POST", "/api/orders", { as: A, body: { customerName: "Khách Thử", customerPhone: "0912345678", services: [svc("ZD1", inDays(3))] } });
  assert.equal(lap.status, 201, lap.text);
  const id = lap.json.order.id as string;
  assert.equal((await w.xacNhanDon(id, A)).status, 200);
  w.sqlite.prepare("UPDATE orders SET delivered_at = ?, delivered_by = ?, updated_at = ? WHERE id = ?").run(AT, A, AT, id);
  const xem = async () => {
    const r = await w.call("GET", `/api/orders/${id}`, { as: A });
    assert.equal(r.status, 200, r.text);
    const o = r.json.order;
    return { total: o.total, services: o.services.map((s: any) => ({ name: s.name, catalogCode: s.catalogCode, items: s.items })) };
  };
  const truoc = await xem();
  await ngungBan(w, "ZD1");
  assert.equal((await xoaDv(w, QL, "ZD1")).status, 200);
  w.sqlite.prepare("UPDATE catalog_item SET name = 'Tên Sheet mới', price_adult = 999000 WHERE code = 'ZD1'").run(); // đồng bộ Sheet vẫn sửa (P3-1)
  assert.deepEqual(await xem(), truoc, "đơn đã chụp giữ tên, giá, tổng tiền");
  assert.equal(truoc.services[0].name, "Tour Cũ Zk4");
});

test("ruling 14 + ruling 1: giá mùa vụ CHỜ DUYỆT chặn Xoá; dịch vụ đã ở Thùng rác (dựng thẳng — trạng thái đua) thì lệnh duyệt giá chờ duyệt ⇒ 410 cho mọi người, giá vẫn chưa duyệt; dịch vụ sống duyệt được", async () => {
  const w = setup();
  for (const dv of ["ZD1", "ZS1"]) dichVu(w, dv);
  const cho = (dv: string) => {
    const id = crypto.randomUUID();
    w.sqlite.prepare("INSERT INTO ctl_seasonal_price (id, scope, catalog_code, group_code, from_date, to_date, pct, amount, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, NULL, ?, ?, 10, 0, ?, ?, ?, ?)").run(id, dv, inDays(20), inDays(25), T0, A, T0, A);
    return id;
  };
  const choXoa = cho("ZD1");
  const choSong = cho("ZS1");
  await ngungBan(w, "ZD1");
  const chan = await xoaDv(w, QL, "ZD1");
  assert.deepEqual(chan.json.vuong, [{ ma: "dv_gia_mua_vu_cho_duyet", cau: CAU_VUONG_XOA.dv_gia_mua_vu_cho_duyet(1) }]);
  w.sqlite.prepare("INSERT INTO ctl_service_trash (id, catalog_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES ('tr-dua', 'ZD1', ?, ?, NULL, ?, ?, ?, ?)").run(AT, QL, AT, QL, AT, QL);
  for (const as of [SUP, ADM]) {
    const r = await w.call("POST", `/api/catalog/gia-mua-vu/${choXoa}/duyet`, { as, body: {} });
    assert.equal(r.status, 410, `${as}: ${r.text}`);
    assert.deepEqual(r.json.error, { code: "da_xoa", message: CAU_DA_XOA });
  }
  assert.equal((w.q("SELECT approved_at FROM ctl_seasonal_price WHERE id = ?", choXoa)[0] as { approved_at: string | null }).approved_at, null);
  assert.equal((await w.call("POST", `/api/catalog/gia-mua-vu/${choSong}/duyet`, { as: SUP, body: {} })).status, 200, "dịch vụ sống duyệt được");
});

// ---- Đồng bộ Google Sheet với dịch vụ đã xoá (tiêu chí 9; Trọng tâm 1; Bước 2 của brief) ------------------------------------------------------------------------
const HEADER = "Mã tour,Tên tour,Đơn vị,Giá người lớn,Giá trẻ em,Ghi chú trẻ em,Giá người cao tuổi,Ghi chú người cao tuổi,Giá em bé,Ghi chú em bé,Phí đưa đón";
const dongSheet = (ma: string, ten: string, gia: number | string, phi: number | string = 100000) =>
  `${ma},${ten},perPax,${gia},${typeof gia === "number" ? gia - 100000 : gia},,${typeof gia === "number" ? gia - 50000 : gia},,0,,${phi}`;
async function dongBo(w: W, noiDung: string, baoTin?: (t: { tieuDe: string; noiDung: string }) => Promise<void>) {
  const { app } = (await import("../tests/audit/harness.mjs")) as { app: { syncCatalog: (env: unknown, ai: unknown, o?: unknown) => Promise<any> } };
  const { tacNhan } = await import("./shared/permissions.ts");
  const goc = globalThis.fetch;
  globalThis.fetch = (async () => new Response(noiDung, { status: 200, headers: { "content-type": "text/csv; charset=utf-8" } })) as typeof fetch;
  try {
    return await app.syncCatalog(w.env, tacNhan("DONG_BO_DANH_MUC"), baoTin ? { baoTin } : {});
  } finally {
    globalThis.fetch = goc;
  }
}

test("tiêu chí 9 + Trọng tâm 1: dịch vụ đã xoá còn trên Sheet (đổi giá, đổi tên, biến mất rồi quay lại) ⇒ vẫn đã xoá, không hiện cho người lập đơn, không «thêm mới», không nhật ký mỗi lượt; dòng Sheet sai của dịch vụ đã xoá không vào «vấn đề» và không gửi tin; dịch vụ khác vẫn đồng bộ", async () => {
  const w = setup();
  w.env.SERVICES_SHEET_ID = "1XPx1g0JVTdevdX35MeCpt6Cc6Dgxdmfer6okEWleD3s";
  const r0 = await dongBo(w, [HEADER, dongSheet("ZD1", "Tour Xoá Đồng Bộ", 300000), dongSheet("ZS1", "Tour Sống", 300000)].join("\n"));
  assert.equal(r0.ok, true, JSON.stringify(r0));
  await ngungBan(w, "ZD1");
  assert.equal((await xoaDv(w, QL, "ZD1")).status, 200);
  const soNhatKy = () => (w.q("SELECT count(*) AS n FROM audit_log WHERE action = 'catalog_synced'")[0] as { n: number }).n;
  const forOrder = async () => ((await w.call("GET", "/api/catalog/for-order", { as: A })).json.items as { code: string }[]).map((i) => i.code);
  // Lượt 1: ZD1 đổi giá và tên trên Sheet; ZS1 đổi giá.
  const r1 = await dongBo(w, [HEADER, dongSheet("ZD1", "Tên Mới Đồng Bộ", 350000), dongSheet("ZS1", "Tour Sống", 320000)].join("\n"));
  assert.deepEqual([r1.ok, r1.added, r1.changed], [true, 0, 2], "dịch vụ đã xoá là «đổi», không phải «thêm mới»");
  assert.equal((w.q("SELECT price_adult FROM catalog_item WHERE code = 'ZS1'")[0] as { price_adult: number }).price_adult, 320000, "dịch vụ khác vẫn đồng bộ");
  assert.deepEqual(await forOrder(), ["ZS1"], "dịch vụ đã xoá không hiện cho người lập đơn");
  const nk = soNhatKy();
  const r2 = await dongBo(w, [HEADER, dongSheet("ZD1", "Tên Mới Đồng Bộ", 350000), dongSheet("ZS1", "Tour Sống", 320000)].join("\n"));
  assert.deepEqual([r2.ok, r2.added, r2.changed], [true, 0, 0]);
  assert.equal(soNhatKy(), nk, "lượt không đổi gì ⇒ không nhật ký (Cron 15 phút không lặp dòng)");
  // Biến mất rồi quay lại.
  const r3 = await dongBo(w, [HEADER, dongSheet("ZS1", "Tour Sống", 320000)].join("\n"));
  assert.deepEqual([r3.ok, r3.hidden], [true, 1]);
  const r4 = await dongBo(w, [HEADER, dongSheet("ZD1", "Tên Mới Đồng Bộ", 360000), dongSheet("ZS1", "Tour Sống", 320000)].join("\n"));
  assert.deepEqual([r4.ok, r4.added, r4.changed], [true, 0, 1], "quay lại là «đổi»");
  assert.equal((w.q("SELECT count(*) AS n FROM v_ctl_service_trash WHERE catalog_code = 'ZD1'")[0] as { n: number }).n, 1, "vẫn ở Thùng rác");
  assert.deepEqual(await forOrder(), ["ZS1"]);
  // Dòng Sheet SAI: của dịch vụ đã xoá ⇒ không vào «vấn đề», không gửi tin; của dịch vụ sống ⇒ vẫn báo.
  const tin: string[] = [];
  const r5 = await dongBo(w, [HEADER, dongSheet("ZD1", "Tên Mới Đồng Bộ", "abc", "xyz"), dongSheet("ZS1", "Tour Sống", "abc"), dongSheet("ZS2", "Tour Mới", 300000)].join("\n"), async (t) => { tin.push(t.noiDung); });
  assert.equal(r5.ok, true, JSON.stringify(r5));
  const maVanDe = (r5.problems as { code?: string }[]).map((p) => p.code);
  assert.ok(maVanDe.includes("ZS1"), `dịch vụ sống vẫn báo: ${JSON.stringify(r5.problems)}`);
  assert.equal(maVanDe.includes("ZD1"), false, `dịch vụ đã xoá không vào «vấn đề»: ${JSON.stringify(r5.problems)}`);
  const daLuu = JSON.parse((w.q("SELECT problems_json FROM catalog_sync WHERE id = 'default'")[0] as { problems_json: string }).problems_json) as { code?: string }[];
  assert.equal(daLuu.some((p) => p.code === "ZD1"), false, "trạng thái đồng bộ đã lưu không mang dịch vụ đã xoá");
  assert.equal(tin.length, 1, "vẫn gửi tin cho dòng sai của dịch vụ sống");
  assert.equal(/ZD1|Tên Mới Đồng Bộ/.test(tin[0]!), false, "tin không nhắc dịch vụ đã xoá");
  const admin = await w.call("GET", "/api/catalog/admin", { as: ADM });
  assert.equal(JSON.stringify(admin.json.sync.problems).includes("ZD1"), false, "màn Danh mục không hiện vấn đề của dịch vụ đã xoá");
});

// ---- Cổng ghi cấu hình đã xoá (ruling 1; việc hoãn a của Task 1) và mở thẳng (ruling 2) ---------------------------------------------------------------------------
test("ruling 1: mọi lệnh ghi nhận mã dịch vụ đã xoá ⇒ 410 «Dữ liệu này đã bị xoá» TRƯỚC lô, kể cả Toàn quyền, không dòng nào; lô gán nhóm có một mã đã xoá ⇒ 410, mã sống cùng lô không đổi (không còn 409 «có người vừa đổi»)", async () => {
  const w = setup();
  for (const dv of ["ZD1", "ZS1"]) dichVu(w, dv);
  await ngungBan(w, "ZD1");
  assert.equal((await xoaDv(w, QL, "ZD1")).status, 200);
  const tu = inDays(5), den = inDays(9);
  const LENH: [string, string, string, unknown][] = [
    [SUP, "POST", "/api/catalog/co-ve", { pham: "SERVICE", ma: "ZD1", coVe: true }],
    [SUP, "POST", "/api/catalog/nguon-ve", { ma: "ZD1", nguon: "TOUR_DAO" }],
    [SUP, "POST", "/api/catalog/so-ho-tro", { ma: "ZD1", so: null }],
    [SUP, "POST", "/api/catalog/gia-mua-vu", { phamVi: "SERVICE", ma: "ZD1", tuNgay: tu, denNgay: den, phanTram: 10, soTien: 0 }],
    [ADM, "PUT", "/api/catalog/group-assignments", { codes: ["ZS1", "ZD1"], groupCode: "TDA" }],
    [ADM, "PUT", "/api/catalog/ZD1/transfer-rule", { transferRule: "ALWAYS", expectedTransferRule: "GROUP" }],
    [ADM, "PATCH", "/api/catalog/ZD1", { hidden: false }],
    [ADM, "PUT", "/api/catalog/ZD1", { ten: "Tên mới", donVi: "perPax", gia: { adult: 1 }, expectedUpdatedAt: "x" }], // ADR-0242 Đ2.6
    [QL, "PUT", "/api/catalog/ZD1/ngung-ban", { ngungBan: false }],
    [ADM, "POST", "/api/catalog/ZD1/ack", {}],
    [ADM, "DELETE", "/api/catalog/ZD1/override", undefined],
    [ADM, "PUT", "/api/catalog/ZD1/chi-tiet", { tenHienThi: "Tên mới", moTa: null }],
    [SUP, "POST", "/api/tra-sau/dich-vu", { targetKind: "SERVICE", targetCode: "ZD1", gioTra: 24, gioAnHan: 0 }],
    [SUP, "POST", "/api/tra-luc-checkin/dich-vu", { targetKind: "SERVICE", targetCode: "ZD1", allowed: true }],
    [SUP, "POST", "/api/cai-dat/xac-nhan-don", { pham: "SERVICE", ma: "ZD1", canXacNhan: true }],
    [SUP, "POST", "/api/pricing/chuong-trinh-phi-don", { name: "Miễn phí thử", scope: "SERVICES", includePrivate: false, tripFrom: tu, tripTo: den, services: ["ZS1", "ZD1"] }],
  ];
  const dem = () => (w.q("SELECT (SELECT count(*) FROM ctl_service_ticket_flag) + (SELECT count(*) FROM ctl_service_ticket_source) + (SELECT count(*) FROM ctl_service_group) + (SELECT count(*) FROM ctl_seasonal_price) + (SELECT count(*) FROM bil_service_credit_rule) + (SELECT count(*) FROM ord_checkin_service_rule) + (SELECT count(*) FROM ord_service_confirm_flag) + (SELECT count(*) FROM prc_transfer_fee_program) + (SELECT count(*) FROM ctl_service_detail) AS n")[0] as { n: number }).n;
  const ghiDe = () => w.q("SELECT * FROM catalog_override WHERE code = 'ZD1'");
  const truoc = { n: dem(), ghiDe: ghiDe() };
  for (const [as, method, path, body] of LENH) {
    const r = await w.call(method, path, { as, body });
    assert.equal(r.status, 410, `${method} ${path}: ${r.text}`);
    assert.deepEqual(r.json.error, { code: "da_xoa", message: CAU_DA_XOA }, `${method} ${path}`);
  }
  assert.deepEqual({ n: dem(), ghiDe: ghiDe() }, truoc, "không lệnh nào ghi được dòng nào — kể cả mã sống ZS1 cùng lô gán nhóm / chương trình phí");
  assert.equal((await w.call("PUT", "/api/catalog/group-assignments", { as: ADM, body: { codes: ["ZS1"], groupCode: "TDA" } })).status, 200, "lô chỉ có mã sống vẫn gán được");
});

test("ruling 2: mở thẳng chi tiết / lịch sử nhóm / ảnh của dịch vụ đã xoá ⇒ 410 cho Quản trị, Toàn quyền mở được; mã không có vẫn 404", async () => {
  const w = setup();
  dichVu(w, "ZD1");
  await ngungBan(w, "ZD1");
  assert.equal((await xoaDv(w, QL, "ZD1")).status, 200);
  for (const path of ["/api/catalog/ZD1/chi-tiet", "/api/catalog/ZD1/group-history"]) {
    const qt = await w.call("GET", path, { as: ADM });
    assert.equal(qt.status, 410, `${path}: ${qt.text}`);
    assert.deepEqual(qt.json, { error: { code: "da_xoa", message: CAU_DA_XOA } }, "410 không mang nội dung");
    assert.equal((await w.call("GET", path, { as: SUP })).status, 200, `${path}: Toàn quyền mở thẳng được`);
  }
  assert.equal((await w.call("GET", "/api/catalog/ZD1/anh", { as: ADM })).status, 410);
  assert.equal((await w.call("GET", "/api/catalog/ZKHONGCO/chi-tiet", { as: ADM })).status, 404);
});

// ---- Đường đọc (Bước 3, 4 của brief) -------------------------------------------------------------------------------------------------------------------------------
test("Bước 3, 4: dịch vụ đã xoá rời danh mục quản trị, màn nhóm (số dịch vụ, «Chưa phân loại»), Có vé, Vé do ai phát, màn hẹp của Quản lý bán hàng, Đặc điểm, danh sách mức hoa hồng; nhóm chỉ còn dịch vụ đã xoá: luật tắt nhóm giữ nguyên (câu hỏi mở)", async () => {
  const w = setup();
  for (const dv of ["ZD1", "ZS1"]) dichVu(w, dv);
  const nhom = await w.call("POST", "/api/catalog/groups", { as: ADM, body: { name: "Nhóm thử xoá" } });
  assert.equal(nhom.status, 201, nhom.text);
  const maNhom = nhom.json.group.code as string;
  assert.equal((await w.call("PUT", "/api/catalog/group-assignments", { as: ADM, body: { codes: ["ZD1"], groupCode: maNhom } })).status, 200);
  w.sqlite.prepare("INSERT INTO prc_commission_rule (id, target_role_code, scope, catalog_code, kind, rate_bp, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by) VALUES ('mh-cu-zd1', 'TRAVEL_AGENCY', 'SERVICE', 'ZD1', 'RATE', 500, ?, ?, ?, 's', ?, 's')").run(inDays(-30), inDays(-1), T0, T0);
  await ngungBan(w, "ZD1");
  assert.equal((await xoaDv(w, QL, "ZD1")).status, 200);
  const ma = (xs: { code?: string; ma?: string }[]) => xs.map((x) => x.code ?? x.ma);
  const admin = await w.call("GET", "/api/catalog/admin", { as: ADM });
  assert.deepEqual(ma(admin.json.items), ["ZS1"]);
  const nhoms = await w.call("GET", "/api/catalog/groups", { as: ADM });
  assert.equal(nhoms.json.groups.find((g: { code: string }) => g.code === maNhom).soDichVu, 0, "số dịch vụ của nhóm không đếm dịch vụ đã xoá");
  assert.equal(nhoms.json.chuaPhanLoai, 1, "«Chưa phân loại» chỉ ZS1");
  assert.deepEqual(ma((await w.call("GET", "/api/catalog/co-ve", { as: SUP })).json.dichVu), ["ZS1"]);
  assert.deepEqual(ma((await w.call("GET", "/api/catalog/nguon-ve", { as: SUP })).json.dichVu), ["ZS1"]);
  assert.deepEqual(ma((await w.call("GET", "/api/catalog/quan-ly-ban", { as: QL })).json.dichVu), ["ZS1"]);
  assert.deepEqual(ma((await w.call("GET", "/api/catalog/dac-diem", { as: SUP })).json.dichVu), ["ZS1"]);
  const hh = await w.call("GET", "/api/pricing/hoa-hong", { as: SUP });
  assert.equal(hh.status, 200, hh.text);
  assert.equal(hh.text.includes("ZD1"), false, "danh sách mức bỏ dòng của dịch vụ đã xoá");
  // Danh mục chọn dấu Trả sau / Trả lúc check-in (`boDaXoa`) là lớp HAI sau cổng 410 — màn chỉ liệt kê dấu MỞ (điều kiện Xoá đòi không còn) nên không quan sát riêng được ở đây (phá thử B11).
  // Nhóm chỉ còn dịch vụ đã xoá: HÔM NAY vẫn chưa tắt được (409 group_not_empty) — giữ luật cũ tới khi người điều phối trả lời câu hỏi mở của báo cáo Task 2 (nới thì dịch vụ khôi phục về nhóm
  // đã tắt; cờ đưa đón và giá mùa vụ theo nhóm đọc nhóm đó).
  const g = (await w.call("GET", "/api/catalog/groups", { as: ADM })).json.groups.find((x: { code: string }) => x.code === maNhom);
  const tat = await w.call("PATCH", `/api/catalog/groups/${maNhom}`, { as: ADM, body: { active: false, expectedUpdatedAt: g.updatedAt } });
  assert.equal(tat.status, 409, tat.text);
  assert.equal(tat.json.error.code, "group_not_empty");
});

test("Trọng tâm 3: đơn Trả sau theo dịch vụ đã xác nhận (dấu theo NHÓM — không chặn Xoá dịch vụ) mà dịch vụ bị xoá sau đó ⇒ loại Trả sau, hạn trả, ân hạn, tổng tiền của đơn y nguyên; xem đơn y nguyên", async () => {
  const w = setup();
  const DT = "88888888-8888-4888-8888-888888888801";
  seedStaff(w.sqlite, { id: DT, phone: "0900000021", name: "Đối Tác Hưởng", perms: ["PARTNER"] });
  dichVu(w, "ZC1", "Tour Vé Đảo");
  w.sqlite.prepare("INSERT INTO ctl_group (code, name, sort_order, active, created_at, updated_at) VALUES ('NTD', 'Nhóm vé đảo', 1, 1, ?, ?)").run(T0, T0);
  w.sqlite.prepare("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES ('g-zc1', 'ZC1', 'NTD', 1, ?, ?, ?)").run(T0, T0, T0);
  w.sqlite.prepare("INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, updated_at) VALUES ('co-ve-zc1', 'SERVICE', 'ZC1', 1, ?, ?, ?)").run(T0, T0, T0);
  w.sqlite.prepare("INSERT INTO ctl_service_ticket_source (id, code, source, valid_from_at, created_at, updated_at) VALUES ('nv-zc1', 'ZC1', 'TOUR_DAO', ?, ?, ?)").run(T0, T0, T0);
  assert.equal((await w.call("POST", "/api/tra-sau/dich-vu", { as: SUP, body: { targetKind: "GROUP", targetCode: "NTD", gioTra: 48, gioAnHan: 6 } })).status, 200);
  const lap = await w.call("POST", "/api/orders", { as: DT, body: { customerName: "Khách Thử", customerPhone: "0912345678", paymentTerm: "CREDIT", services: [svc("ZC1", inDays(3))] } });
  assert.equal(lap.status, 201, lap.text);
  const id = lap.json.order.id as string;
  assert.equal((await w.xacNhanDon(id, DT)).status, 200);
  w.sqlite.prepare("UPDATE orders SET delivered_at = ?, delivered_by = ?, updated_at = ? WHERE id = ?").run(AT, SUP, AT, id);
  const dong = () => ({ ...(w.q("SELECT payment_term, credit_basis, credit_due_at, credit_grace_until, total FROM orders WHERE id = ?", id)[0] as object) });
  const xem = async () => {
    const o = (await w.call("GET", `/api/orders/${id}`, { as: SUP })).json.order;
    return { paymentTerm: o.paymentTerm, total: o.total, services: o.services.map((s: any) => ({ name: s.name, items: s.items })) };
  };
  const truoc = { dong: dong(), xem: await xem() };
  assert.equal((truoc.dong as { credit_basis: string }).credit_basis, "SERVICE");
  await ngungBan(w, "ZC1");
  const r = await xoaDv(w, QL, "ZC1");
  assert.equal(r.status, 200, r.text);
  assert.deepEqual({ dong: dong(), xem: await xem() }, truoc, "điều kiện Trả sau và bản chụp của đơn đã xác nhận không đổi");
});

test("Trọng tâm 3 (soát Task 2, nhỏ 3 — gọi THẬT `kiemTraSau`): đơn Trả sau theo dịch vụ ĐÃ XÁC NHẬN, chưa giao, mà dịch vụ vào Thùng rác (trạng thái đua — lệnh Xoá chặn đơn chưa xong) ⇒ sửa TĂNG số khách đi qua cổng `kiemTraSau` của gốc lắp ráp, xét danh mục ĐỦ: kết quả giống hệt thế giới dịch vụ còn sống — đạt, loại Trả sau và hạn trả y nguyên", async () => {
  const DT = "88888888-8888-4888-8888-888888888801";
  const theGioi = async (xoa: boolean) => {
    const w = setup();
    seedStaff(w.sqlite, { id: DT, phone: "0900000021", name: "Đối Tác Hưởng", perms: ["PARTNER"] });
    dichVu(w, "ZC1", "Tour Vé Đảo");
    w.sqlite.prepare("INSERT INTO ctl_group (code, name, sort_order, active, created_at, updated_at) VALUES ('NTD', 'Nhóm vé đảo', 1, 1, ?, ?)").run(T0, T0);
    w.sqlite.prepare("INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, updated_at) VALUES ('g-zc1', 'ZC1', 'NTD', 1, ?, ?, ?)").run(T0, T0, T0);
    w.sqlite.prepare("INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, updated_at) VALUES ('co-ve-zc1', 'SERVICE', 'ZC1', 1, ?, ?, ?)").run(T0, T0, T0);
    w.sqlite.prepare("INSERT INTO ctl_service_ticket_source (id, code, source, valid_from_at, created_at, updated_at) VALUES ('nv-zc1', 'ZC1', 'TOUR_DAO', ?, ?, ?)").run(T0, T0, T0);
    assert.equal((await w.call("POST", "/api/tra-sau/dich-vu", { as: SUP, body: { targetKind: "GROUP", targetCode: "NTD", gioTra: 48, gioAnHan: 6 } })).status, 200);
    const lap = await w.call("POST", "/api/orders", { as: DT, body: { customerName: "Khách Thử", customerPhone: "0912345678", paymentTerm: "CREDIT", services: [svc("ZC1", inDays(3))] } });
    assert.equal(lap.status, 201, lap.text);
    const id = lap.json.order.id as string;
    assert.equal((await w.xacNhanDon(id, DT)).status, 200);
    await ngungBan(w, "ZC1");
    // Đua: lệnh Xoá thật từ chối khi còn đơn đã xác nhận chưa giao (409 dv_don_chua_xong) ⇒ dòng Thùng rác đúng bộ cột câu chèn thật (catalog/thung-rac-repo.ts CHEN).
    if (xoa) {
      assert.equal((await xoaDv(w, QL, "ZC1")).status, 409, "đối chứng: lệnh Xoá thật chặn đơn chưa giao");
      w.sqlite.prepare("INSERT INTO ctl_service_trash (id, catalog_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES (?, 'ZC1', ?, ?, NULL, ?, ?, ?, ?)")
        .run(crypto.randomUUID(), AT, QL, AT, QL, AT, QL);
    }
    const svId = (w.q("SELECT id FROM order_service WHERE order_id = ?", id)[0] as { id: string }).id;
    const dong = () => ({ ...(w.q("SELECT payment_term, credit_basis, confirmed_at, credit_due_at, credit_grace_until FROM orders WHERE id = ?", id)[0] as Record<string, string>) });
    const truoc = dong();
    const tang = await w.call("POST", `/api/orders/${id}/money-edit`, { as: SUP, body: { lyDo: "THEM_NGUOI", services: [{ id: svId, pax: { adult: 3, child: 0, senior: 0, infant: 0 } }] } });
    const sau = dong();
    assert.deepEqual([sau.payment_term, sau.credit_basis, sau.credit_due_at, sau.credit_grace_until], [truoc.payment_term, truoc.credit_basis, truoc.credit_due_at, truoc.credit_grace_until], "sửa tăng không đổi loại Trả sau, hạn trả, ân hạn đã chụp");
    // Mốc giờ của hai thế giới khác nhau (xác nhận lúc chạy) ⇒ so khoảng: hạn trả sau xác nhận, ân hạn sau hạn trả.
    const gio = (a: string, b: string) => (Date.parse(a) - Date.parse(b)) / 3_600_000;
    return { status: tang.status, ma: tang.json?.error?.code ?? null, loai: [sau.payment_term, sau.credit_basis], hanTraGio: gio(sau.credit_due_at!, sau.confirmed_at!), anHanGio: gio(sau.credit_grace_until!, sau.credit_due_at!) };
  };
  const song = await theGioi(false);
  assert.equal(song.status, 200, `đối chứng: dịch vụ còn sống — sửa tăng đơn Trả sau theo dịch vụ đạt (${JSON.stringify(song)})`);
  assert.deepEqual([song.loai, song.hanTraGio, song.anHanGio], [["CREDIT", "SERVICE"], 48, 6]);
  const daXoa = await theGioi(true);
  assert.deepEqual(daXoa, song, "dịch vụ đã xoá: cổng kiemTraSau xét danh mục ĐỦ — đơn không mất điều kiện Trả sau theo dịch vụ (không 409 tra_sau_dich_vu_khong_dau)");
});

test("ruling 1 — từ chối kín: không đọc được Thùng rác dịch vụ (hàm tiêm hỏng) ⇒ lệnh ghi trên dịch vụ SỐNG trả 503 câu riêng của dịch vụ, không ghi dòng nào", async () => {
  const { CAU_CHUA_KIEM_CAU_HINH } = await import("./shared/thung-rac-cau-hinh.ts");
  const w = setup({ tiemNemLoi: "cauHinhTrongThungRac" });
  dichVu(w, "ZS1");
  const r = await w.call("POST", "/api/catalog/co-ve", { as: SUP, body: { pham: "SERVICE", ma: "ZS1", coVe: true } });
  assert.equal(r.status, 503, r.text);
  assert.equal(r.json.error.message, CAU_CHUA_KIEM_CAU_HINH.dich_vu);
  assert.equal((w.q("SELECT count(*) AS n FROM ctl_service_ticket_flag WHERE code = 'ZS1'")[0] as { n: number }).n, 0);
});

test("ruling 15 + soát Task 2 (quan trọng 1): số HIỂN THỊ của nhóm (danh sách VÀ phản hồi sửa nhóm) bỏ dịch vụ đã xoá; số GÁC của luật tắt nhóm đếm cả dịch vụ đã xoá, câu 409 nói «trong đó M dịch vụ đã xoá — nhờ Toàn quyền khôi phục, chuyển sang nhóm khác rồi xoá lại»", async () => {
  const w = setup();
  for (const dv of ["ZD1", "ZD2", "ZS1"]) dichVu(w, dv);
  const taoNhom = async (name: string, codes: string[]) => {
    const r = await w.call("POST", "/api/catalog/groups", { as: ADM, body: { name } });
    assert.equal(r.status, 201, r.text);
    const code = r.json.group.code as string;
    assert.equal((await w.call("PUT", "/api/catalog/group-assignments", { as: ADM, body: { codes, groupCode: code } })).status, 200);
    return code;
  };
  const chiXoa = await taoNhom("Nhóm chỉ còn dịch vụ đã xoá", ["ZD1"]);
  const lanLon = await taoNhom("Nhóm lẫn", ["ZD2", "ZS1"]);
  for (const dv of ["ZD1", "ZD2"]) {
    await ngungBan(w, dv);
    assert.equal((await xoaDv(w, QL, dv)).status, 200);
  }
  const danhSach = async () => (await w.call("GET", "/api/catalog/groups", { as: ADM })).json.groups as { code: string; soDichVu: number; updatedAt: string }[];
  for (const [code, mongDoi] of [[chiXoa, 0], [lanLon, 1]] as const) {
    const g = (await danhSach()).find((x) => x.code === code)!;
    assert.equal(g.soDichVu, mongDoi, "danh sách nhóm: số hiển thị bỏ dịch vụ đã xoá");
    const sua = await w.call("PATCH", `/api/catalog/groups/${code}`, { as: ADM, body: { name: `${code} đổi tên`, expectedUpdatedAt: g.updatedAt } });
    assert.equal(sua.status, 200, sua.text);
    assert.equal(sua.json.group.soDichVu, mongDoi, "phản hồi sửa nhóm: CÙNG số với danh sách");
  }
  const tat = async (code: string) => {
    const g = (await danhSach()).find((x) => x.code === code)!;
    return w.call("PATCH", `/api/catalog/groups/${code}`, { as: ADM, body: { active: false, expectedUpdatedAt: g.updatedAt } });
  };
  const r1 = await tat(chiXoa);
  assert.equal(r1.status, 409, r1.text);
  assert.equal(r1.json.error.code, "group_not_empty");
  assert.equal(r1.json.error.message, "Nhóm còn 1 dịch vụ, chuyển chúng sang nhóm khác trước. Trong đó 1 dịch vụ đã xoá — hãy nhờ Quản trị hệ thống khôi phục, chuyển sang nhóm khác rồi xoá lại.");
  const r2 = await tat(lanLon);
  assert.equal(r2.json.error.message, "Nhóm còn 2 dịch vụ, chuyển chúng sang nhóm khác trước. Trong đó 1 dịch vụ đã xoá — hãy nhờ Quản trị hệ thống khôi phục, chuyển sang nhóm khác rồi xoá lại.");
  assert.doesNotMatch(r2.json.error.message, /Thùng rác/);
});

// =================================================================================================================================================
// Xoá nhiều dịch vụ (đặc tả 2026-12-07-xoa-nhieu-dich-vu, chủ duyệt 07/12 «Duyệt cả hai»): cờ `nhieuDichVu` CHỈ SIẾT — đòi ô `data.trash.bulk` (chỉ Quản trị hệ thống).
test("xoá nhiều dịch vụ: cờ `nhieuDichVu` thiếu ô data.trash.bulk ⇒ 403 khong_co_quyen_xoa_nhieu, không dòng nào; cờ sai kiểu ⇒ 400; Quản trị hệ thống mang cờ xoá được; không cờ thì như xoá lẻ", async () => {
  const w = setup();
  dichVu(w, "NX1");
  dichVu(w, "NX2");
  const r1 = await w.call("POST", "/api/catalog/NX1/xoa", { as: QT, body: { nhieuDichVu: true } });
  assert.equal(r1.status, 403, r1.text);
  assert.equal(ma(r1), "khong_co_quyen_xoa_nhieu");
  assert.equal(r1.json.error.message, "Chỉ Quản trị hệ thống được xoá nhiều dịch vụ một lượt.");
  assert.deepEqual(dongMo(w, "NX1"), []);
  assert.deepEqual(nhatKy(w, "service_trashed", "NX1"), []);
  const r2 = await w.call("POST", "/api/catalog/NX1/xoa", { as: SUP, body: { nhieuDichVu: "co" } });
  assert.equal(r2.status, 400, r2.text);
  assert.deepEqual(dongMo(w, "NX1"), []);
  const r3 = await w.call("POST", "/api/catalog/NX1/xoa", { as: SUP, body: { nhieuDichVu: true, lyDo: "Dọn danh mục" } });
  assert.equal(r3.status, 200, r3.text);
  assert.equal(dongMo(w, "NX1").length, 1);
  assert.equal(nhatKy(w, "service_trashed", "NX1").length, 1);
  const r4 = await xoaDv(w, QT, "NX2"); // không cờ: người có «Quyền xoá» vẫn xoá lẻ như hôm nay
  assert.equal(r4.status, 200, r4.text);
});
