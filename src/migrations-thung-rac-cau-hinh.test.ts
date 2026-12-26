// Kiểm migration *_thung_rac_cau_hinh.sql (ADR-0238 Phần 3, Task 1 — kế hoạch docs/superpowers/plans/2026-12-03-xoa-du-lieu-phan-3-cau-hinh.md): THÙNG RÁC CỦA BỐN LOẠI
// CẤU HÌNH ở lớp CSDL — dịch vụ (catalog_item), loại đối tác (pty_role_type), cấp (prc_rate_tier), mức hoa hồng (prc_commission_rule). Bốn bảng riêng ở module chủ
// (ctl_service_trash, pty_role_type_trash, prc_rate_tier_trash, prc_commission_rule_trash), bốn view v_*_trash, trigger KHOÁ trạng thái đã tắt của bản ghi gốc, trigger
// CHẶN CHÈN dòng cấu hình con trỏ bản ghi đã xoá, và các MIỄN có tên (đồng bộ Google Sheet, bản chụp của đơn, billing không có cạnh). Dựng schema THẬT từ mọi
// migrations/*.sql, chèn / sửa THẲNG bằng SQL, bằng ĐÚNG câu của repository (qua D1 giả của khung thử), hoặc chạy chính hàm đồng bộ (`syncCatalog`) của ứng dụng.
// Mỗi ca CHẶN có ca sinh đôi ĐƯỢC (bản ghi còn sống, hàng phân loại khác, hoặc sau khôi phục). Lệnh Xoá / Khôi phục, 410 ở Task 2, 3. Tên, số ở đây là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { DatabaseSync } from "node:sqlite";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { app, fakeD1, openDb, world } from "../tests/audit/harness.mjs";
import { tacNhan } from "./shared/permissions.ts";
import { datHoatDongLoaiDoiTacStatement, reopenRoleStatement, suaLoaiDoiTacStatement } from "./modules/parties/repository.ts";
import {
  closeRuleStatement, insertBeneficiaryStatement, insertRulePaxStatement, insertRuleStatement, setBeneficiaryActiveStatement, setRateTierActiveStatement, suaMucTaStatement,
} from "./modules/pricing/repository.ts";

const DIR = new URL("../migrations/", import.meta.url);
const MATCHES = readdirSync(DIR).filter((f) => f.endsWith("_thung_rac_cau_hinh.sql"));
const SRC = fileURLToPath(new URL("./", import.meta.url));

type Db = DatabaseSync;
// biome-ignore lint/suspicious/noExplicitAny: D1 giả của khung thử
type D1 = any;
const T = "2026-12-01T03:00:00.000Z";
const XOA = "2026-12-02T03:00:00.000Z";
const KP = "2026-12-03T03:00:00.000Z";
const DA_XOA = /da_xoa:/;
const THUNG_RAC_LOI = /thung_rac:/;

let n = 0;
const nid = (p: string) => `${p}-${++n}`;
const run = (db: Db, sql: string, ...a: (string | number | null)[]) => db.prepare(sql).run(...a);
const one = <R>(db: Db, sql: string, ...a: (string | number | null)[]) => db.prepare(sql).get(...a) as R;
const all = (db: Db, sql: string, ...a: (string | number | null)[]) => db.prepare(sql).all(...a).map((r) => ({ ...(r as object) })) as Record<string, unknown>[];
const chan = (fn: () => unknown, msg: string) => assert.throws(fn, DA_XOA, msg);
const chanLo = async (p: Promise<unknown>, msg: string) => assert.rejects(p, DA_XOA, msg);
const moi = (): { d: Db; D: D1 } => {
  const d = openDb();
  return { d, D: fakeD1(d) };
};
const lo = async (D: D1, ds: unknown[]): Promise<number[]> => (await D.batch(ds)).map((r: { meta: { changes: number } }) => r.meta.changes);

// ---- bốn loại -----------------------------------------------------------------------------------------------------------------------------------------------
type Loai = "dv" | "ld" | "cap" | "muc";
const LOAI: Record<Loai, { bang: string; view: string; khoa: string; goc: string; cotGoc: string }> = {
  dv: { bang: "ctl_service_trash", view: "v_ctl_service_trash", khoa: "catalog_code", goc: "catalog_item", cotGoc: "code" },
  ld: { bang: "pty_role_type_trash", view: "v_pty_role_type_trash", khoa: "role_type_code", goc: "pty_role_type", cotGoc: "code" },
  cap: { bang: "prc_rate_tier_trash", view: "v_prc_rate_tier_trash", khoa: "tier_code", goc: "prc_rate_tier", cotGoc: "code" },
  muc: { bang: "prc_commission_rule_trash", view: "v_prc_commission_rule_trash", khoa: "rule_id", goc: "prc_commission_rule", cotGoc: "id" },
};
const LOAIS = Object.keys(LOAI) as Loai[];

/** Bản ghi vào Thùng rác (dòng mở, lý do NULL — hộp «Xoá» không bắt lý do). Trả id dòng. */
const xoa = (db: Db, loai: Loai, khoa: string, lyDo: string | null = null): string => {
  const id = nid(`tr-${loai}`);
  const L = LOAI[loai];
  run(db, `INSERT INTO ${L.bang} (id, ${L.khoa}, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, ?, 'nguoi-xoa', ?, ?, 'nguoi-xoa', ?, 'nguoi-xoa')`, id, khoa, XOA, lyDo, XOA, XOA);
  return id;
};
const khoiPhuc = (db: Db, loai: Loai, id: string) =>
  run(db, `UPDATE ${LOAI[loai].bang} SET restored_at = ?, restored_by = 'toan-quyen', restore_reason = 'Xoá nhầm, lấy lại', updated_at = ?, updated_by = 'toan-quyen'
    WHERE id = ? AND restored_at IS NULL`, KP, KP, id);

// ---- gieo -----------------------------------------------------------------------------------------------------------------------------------------------------
const dichVu = (db: Db, ma: string, an = false): string => {
  run(db, `INSERT INTO catalog_item (code, name, unit, price_adult, in_sheet, first_seen_at, updated_at) VALUES (?, 'Tour thử', 'perPax', 500000, 1, ?, ?)`, ma, T, T);
  if (an) run(db, "INSERT INTO catalog_override (code, hidden, prices_json, base_json, updated_by, updated_at) VALUES (?, 1, '{}', '{}', NULL, ?)", ma, T);
  return ma;
};
/** Loại đối tác (nhóm OTHER, cờ nhãn) kèm dòng «được hưởng»; `bat` = cả hai cờ cùng bật / cùng tắt (khuôn lô doiTrangThaiLoai). */
const loaiDoiTac = (db: Db, ma: string, bat: boolean, coHuong = true): string => {
  run(db, `INSERT INTO pty_role_type (code, name, sort_order, active, role_group, is_partner_label, created_at, created_by, updated_at, updated_by)
    VALUES (?, ?, 150, ?, 'OTHER', 1, ?, 's', ?, 's')`, ma, `Loại ${ma}`, bat ? 1 : 0, T, T);
  if (coHuong) run(db, "INSERT INTO prc_beneficiary_role (role_type_code, active, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 's', ?, 's')", ma, bat ? 1 : 0, T, T);
  return ma;
};
const capDaiLy = (db: Db, ma: string, bat: boolean): string => {
  run(db, "INSERT INTO prc_rate_tier (code, name, name_key, active, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, ?, 's', ?, 's')", ma, `Cấp ${ma}`, ma.toLowerCase(), bat ? 1 : 0, T, T);
  return ma;
};
/**
 * Dòng mức hoa hồng cho «Đại lý lữ hành» (vai bên ngoài có sẵn, đang hưởng), mọi dịch vụ, mỗi dòng một tháng riêng, ngày 01–20 (trigger chồng ngày). Mặc định năm 2030+ (sắp áp — «sống»);
 * `daHet: true` ⇒ năm 2020+ (ngày kết thúc đã qua): chỉ mức đã ngừng hoặc đã huỷ mới vào được Thùng rác (ruling 11, trigger xoa_muc_trash_chua_tat).
 */
let thang = 0;
let thangCu = 0;
const KHOANG = new Map<string, { tu: string; den: string }>();
const mucHoaHong = (db: Db, x: { kind?: "RATE" | "PER_PAX"; daHet?: boolean } = {}): string => {
  const id = nid("muc");
  const so = x.daHet ? ++thangCu : ++thang;
  const nam = (x.daHet ? 2020 : 2030) + Math.floor(so / 12);
  const tu = `${nam}-${String((so % 12) + 1).padStart(2, "0")}-01`;
  const den = `${tu.slice(0, 8)}20`;
  KHOANG.set(id, { tu, den });
  const pp = x.kind === "PER_PAX";
  run(db, `INSERT INTO prc_commission_rule (id, target_role_code, scope, kind, rate_bp, per_pax_amount, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
    VALUES (?, 'TRAVEL_AGENCY', 'ALL', ?, ?, ?, ?, ?, ?, 's', ?, 's')`, id, pp ? "PER_PAX" : "RATE", pp ? null : 500, pp ? 50000 : null, tu, den, T, T);
  return id;
};
function hoSo(db: Db): string {
  const id = nid("p");
  run(db, "INSERT INTO pty_party (id, party_kind, display_name, active, created_at, updated_at) VALUES (?, 'PERSON', 'Người Thử', 1, ?, ?)", id, T, T);
  run(db, "INSERT INTO pty_person (party_id, given_name, created_at, updated_at) VALUES (?, 'Thử', ?, ?)", id, T, T);
  return id;
}
const congTyChu = (db: Db) => one<{ party_id: string }>(db, "SELECT party_id FROM v_pty_owner_company").party_id;

// =========================================================================================================================================================
test("đúng MỘT tệp *_thung_rac_cau_hinh.sql, số 0199; bốn bảng, chỉ mục duy nhất một phần, bốn view, hai trigger mỗi bảng Thùng rác; không CASE trong trigger; tên xoa_dv_/xoa_ld_/xoa_cap_/xoa_muc_", () => {
  assert.deepEqual(MATCHES, ["0199_thung_rac_cau_hinh.sql"]);
  const { d } = moi();
  const ten = (type: string) => (d.prepare("SELECT name FROM sqlite_master WHERE type = ? ORDER BY name").all(type) as { name: string }[]).map((r) => r.name);
  for (const loai of LOAIS) {
    const L = LOAI[loai];
    assert.ok(ten("table").includes(L.bang), `thiếu bảng ${L.bang}`);
    const ix = one<{ sql: string } | undefined>(d, "SELECT sql FROM sqlite_master WHERE type = 'index' AND tbl_name = ? AND sql LIKE '%UNIQUE%'", L.bang);
    assert.ok(ix, `${L.bang}: thiếu chỉ mục duy nhất`);
    assert.match(ix.sql, new RegExp(`\\(\\s*${L.khoa}\\s*\\)\\s*WHERE\\s+restored_at\\s+IS\\s+NULL`, "i"), `${L.bang}: chỉ mục duy nhất phải là chỉ mục một phần trên ${L.khoa} của dòng mở`);
    const fk = (d.prepare(`PRAGMA foreign_key_list(${L.bang})`).all() as { table: string; from: string; to: string }[]).map((f) => `${f.from}>${f.table}.${f.to}`);
    assert.deepEqual(fk, [`${L.khoa}>${L.goc}.${L.cotGoc}`], `${L.bang}: khoá trỏ đúng bản ghi gốc`);
    assert.ok(ten("view").includes(L.view), `thiếu view ${L.view}`);
    assert.deepEqual(all(d, `PRAGMA table_info(${L.view})`).map((c) => c.name), [L.khoa, "deleted_at"], `${L.view}: chỉ khoá + mốc xoá`);
    for (const t of [`xoa_${loai}_trash_no_delete`, `xoa_${loai}_trash_restore_once`]) assert.ok(ten("trigger").includes(t), `thiếu trigger ${t}`);
  }
  const sql = readFileSync(new URL(MATCHES[0]!, DIR), "utf8").replace(/--.*$/gm, "");
  for (const m of sql.matchAll(/CREATE TRIGGER[\s\S]*?\bEND;/gi)) assert.doesNotMatch(m[0], /\bCASE\b/i, `trigger có CASE (bộ tách câu của D1): ${m[0].slice(0, 80)}`);
  assert.doesNotMatch(sql, /\b(DROP|ALTER)\b/i, "chỉ thêm: không DROP, không ALTER (không tạo lại view bị ghim như v_pty_role_type)");
  const moiTao = [...sql.matchAll(/CREATE TRIGGER\s+(\w+)/gi)].map((m) => m[1]!);
  assert.ok(moiTao.length >= 40, `chống bài rỗng: ${moiTao.length} trigger`);
  assert.deepEqual(moiTao.filter((t) => !/^xoa_(dv|ld|cap|muc)_/.test(t)), [], "trigger Phần 3 mang tiền tố xoa_dv_ / xoa_ld_ / xoa_cap_ / xoa_muc_ (không staff_ / stf_ — src/migrations-n1.test.ts)");
  assert.deepEqual(all(d, "PRAGMA table_info(v_pty_role_type)").map((c) => c.name), ["code", "role_group", "is_partner_label", "active"], "v_pty_role_type giữ nguyên bốn cột (src/migrations-loai-doi-tac.test.ts)");
});

// ---- Quét lược đồ: cột trỏ bốn loại --------------------------------------------------------------------------------------------------------------------------
/** Bản ghi gốc của từng loại. prc_beneficiary_role là phần mở rộng 1–1 của loại đối tác (khoá chính = mã loại) — mức, gắn cấp, luật bán trỏ NÓ chứ không trỏ pty_role_type. */
const GOC: Record<string, Loai> = { catalog_item: "dv", pty_role_type: "ld", prc_beneficiary_role: "ld", prc_rate_tier: "cap", prc_commission_rule: "muc" };
/** Cột khoá chữ không khoá ngoại, bắt theo tên (bản kiểm kê mục 2). */
const TEN_COT: Record<Loai, RegExp> = { dv: /^(catalog_code|service_code)$/, ld: /(^|_)role(_type)?_codes?$/, cap: /(^|_)tier(_code)?$/, muc: /(^|_)rule_id$/ };
/**
 * Cột đa hình (mã theo cột phân loại) hoặc tên trần `code`: không mẫu tên nào bắt được ⇒ liệt kê TAY; mục không còn bảng.cột thật ⇒ đỏ. `dk` = điều kiện phân loại mà thân
 * trigger phải có (hàng phân loại khác — nhóm, khu vực… — trùng chữ với mã đã xoá vẫn phải qua). ĐIỂM YẾU: cột đa hình MỚI không vào danh sách này thì bài không thấy.
 */
const DA_HINH: Record<string, RegExp | null> = {
  "dv:ctl_service_ticket_flag.code": /NEW\.scope\s*=\s*'SERVICE'/,
  "dv:ord_service_confirm_flag.code": /NEW\.scope\s*=\s*'SERVICE'/,
  "dv:ord_checkin_service_rule.target_code": /NEW\.target_kind\s*=\s*'SERVICE'/,
  "dv:bil_service_credit_rule.target_code": null,
  "dv:prc_transfer_fee_condition.value": /NEW\.key_code\s*=\s*'SERVICE'/,
  "cap:prc_transfer_fee_condition.value": /NEW\.key_code\s*=\s*'TIER'/,
  "dv:ctl_service_ticket_source.code": null,
  "dv:ctl_service_detail.code": null,
  "dv:ctl_service_support_phone.code": null,
};
/** Cột chỉ được ĐẶT bằng câu sửa (hoặc dòng có thể «mở lại»): ngoài trigger chặn chèn còn phải có trigger `xoa_<loại>_sua_<bảng>` xét NEW.<cột>. */
const DAT_BANG_SUA = ["ld:pty_party_role.role_type_code", "ld:dk_registration.role_code", "ld:dk_registration.org_role_code", "dv:vdt_batch.catalog_code", "dv:catalog_override.code"];

/**
 * Cột đã được trigger «đang bật» CÓ SẴN phủ (bản kiểm kê mục 2, «rút gọn được»): chèn đòi cấp / loại được hưởng `active = 1`, mà cấp / loại ở Thùng rác bị khoá ở trạng thái
 * tắt (trigger xoa_cap_sua_prc_rate_tier, xoa_ld_sua_prc_beneficiary_role — bật lại ⇒ da_xoa). Chuỗi này dựa vào ĐIỀU KIỆN XOÁ «đã tắt» (Task 3 kiểm, bất biến Task 5 soát):
 * CSDL không đòi bản ghi phải tắt lúc vào Thùng rác. Lỗi trả về là mã cũ của trigger có sẵn (prc_tier_inactive…), không phải da_xoa — 410 do cổng máy chủ (ruling 1).
 */
const PHU_BOI_DANG_BAT: Record<string, string> = {
  "ld:prc_role_tier.role_type_code": "prc_role_tier_role_ok",
  "ld:prc_signup_tier_policy.role_type_code": "prc_signup_tier_policy_role_ok",
  "ld:prc_sales_block.role_type_code": "prc_sales_block_role_ok",
  "ld:prc_commission_rule.target_role_code": "prc_commission_rule_target_role",
  "cap:prc_role_tier.tier_code": "prc_role_tier_tier_ok",
  "cap:prc_party_tier.tier_code": "prc_party_tier_tier_ok",
  "cap:prc_commission_rule.target_tier_code": "prc_commission_rule_target_tier",
  "cap:prc_signup_tier_policy.tier_code": "prc_signup_tier_policy_tier_ok",
  "cap:prc_transfer_fee_tier_discount.tier_code": "prc_transfer_fee_tier_discount_tier_ok",
};

const LY_CHINH_BANG = "chính bảng Thùng rác: dòng mở thứ hai cho cùng bản ghi bị chỉ mục duy nhất một phần chặn; khôi phục rồi xoá lại thì thêm dòng mới (lịch sử giữ mãi)";
const LY_DONG_BO = "đồng bộ Google Sheet 15 phút một lần vẫn chạy với dịch vụ đã xoá (ADR-0238 Đ7, P3-1: khôi phục mang giá đang có trên Sheet): câu chèn giá gốc phí đưa đón đi CÙNG lô với dấu «đồng bộ thành công» — chặn thì đổ cả lô của mọi dịch vụ (bài «đồng bộ … chạy trọn» bên dưới)";
const LY_NHAP = "bản chụp dịch vụ của đơn: sửa nháp xoá–chèn lại giữ dịch vụ cũ (Q11, ADR-0047) — đúng hành vi của dịch vụ đã ngừng bán; đơn mới không chọn được dịch vụ đã xoá nhờ lọc danh mục + cổng máy chủ (Task 2); số tiền đơn cũ không đổi (ADR-0165 Đ3)";
const LY_BILLING = "billing không có cạnh tới catalog / pricing (ALLOWED_EDGES — không nới) nên trigger không đọc được view Thùng rác: cổng máy chủ ở Task 2, 3 và bất biến ở Task 5";
/** Cột trỏ bốn loại KHÔNG có trigger — mỗi mục một lý do. Mục không còn bảng.cột thật ⇒ đỏ. */
const MIEN: Record<string, string> = {
  "dv:ctl_service_trash.catalog_code": LY_CHINH_BANG,
  "ld:pty_role_type_trash.role_type_code": LY_CHINH_BANG,
  "cap:prc_rate_tier_trash.tier_code": LY_CHINH_BANG,
  "muc:prc_commission_rule_trash.rule_id": LY_CHINH_BANG,
  "dv:ctl_service_transfer_price.catalog_code": LY_DONG_BO,
  "dv:order_service.catalog_code": LY_NHAP,
  "dv:order_item.catalog_code": LY_NHAP,
  "cap:order_item.fee_tier_code": "bản chụp cấp của dòng phí đưa đón lúc lưu đơn (cùng lẽ với order_service / order_item.catalog_code): sửa nháp chép lại bản chụp cũ; số tiền đơn cũ không đổi (ADR-0165 Đ3)",
  "muc:ord_service_terms.commission_rule_id": "bản chụp điều khoản của đơn lúc xác nhận / chụp bù — ruling 4 (miễn có tên: số tiền của đơn cũ không được đổi, ADR-0165 Đ3); mức đã xoá vốn đã hết hạn hoặc đã huỷ nên không áp cho ngày mới, điều kiện Xoá mức đòi không còn đơn chờ chụp bù (ruling 6)",
  "dv:bil_service_credit_rule.target_code": LY_BILLING,
  "cap:bil_credit_tier_default.tier_code": LY_BILLING,
};
/** Cột khớp mẫu tên mà KHÔNG trỏ bốn loại — mỗi mục một lý do (không lọc lặng lẽ). */
const KHONG_TRO: Record<string, string> = {
  "ld:bil_payment_receipt.collector_role_code": "khoá ngoại tới bil_collector_role — vai của người thu tiền trong sổ tiền, không phải loại đối tác",
  "cap:vc_transfer_rule.tier": "bậc của luật chuyển khách giữa xe (van-chuyen), không phải cấp đại lý",
  "cap:vc_transfer_check.rule_tier": "bậc của luật chuyển khách chép vào lượt kiểm (van-chuyen), không phải cấp đại lý",
  "muc:order_item.fee_rule_id": "dòng mức PHÍ ĐƯA ĐÓN (prc_transfer_fee_rule) chụp vào đơn, không phải mức hoa hồng",
  "muc:order_item.seasonal_rule_id": "quy tắc GIÁ MÙA VỤ (ctl_seasonal_price) chụp vào đơn, không phải mức hoa hồng",
  "muc:prc_transfer_fee_condition.rule_id": "khoá ngoại tới prc_transfer_fee_rule (mức phí đưa đón), không phải mức hoa hồng",
  "muc:vc_trip_departure_check_item.rule_id": "khoá ngoại tới vc_departure_rule (luật giấy tờ xuất bến), không phải mức hoa hồng",
};

const tatCaBang = (d: Db) => (d.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\' ORDER BY name").all() as { name: string }[]).map((r) => r.name);
/** Mọi cột trỏ một trong bốn loại, dạng `loại:bảng.cột`: khoá ngoại tới bản ghi gốc + cột khớp mẫu tên + danh sách đa hình. */
function cotTro(d: Db): string[] {
  const out = new Set<string>(Object.keys(DA_HINH));
  for (const b of tatCaBang(d)) {
    for (const f of d.prepare(`PRAGMA foreign_key_list("${b}")`).all() as { table: string; from: string }[]) if (f.table in GOC) out.add(`${GOC[f.table]}:${b}.${f.from}`);
    for (const c of d.prepare(`PRAGMA table_info("${b}")`).all() as { name: string }[]) for (const l of LOAIS) if (TEN_COT[l].test(c.name)) out.add(`${l}:${b}.${c.name}`);
  }
  return [...out].sort();
}
const tach = (k: string): { loai: Loai; bang: string; cot: string } => {
  const [loai, rest] = k.split(":") as [Loai, string];
  const [bang, cot] = rest.split(".") as [string, string];
  return { loai, bang, cot };
};
const triggerMap = (d: Db) => new Map((d.prepare("SELECT name, tbl_name, sql FROM sqlite_master WHERE type = 'trigger'").all() as { name: string; tbl_name: string; sql: string }[]).map((t) => [t.name, t]));
const thanTrigger = (sql: string) => sql.replace(/'[^']*'/g, "''");

test("quét lược đồ: mỗi cột trỏ dịch vụ / loại / cấp / mức ở ĐÚNG MỘT nhóm — có trigger chặn (đọc view Thùng rác), phủ bởi trigger «đang bật» có sẵn, miễn có lý do, hoặc không trỏ; danh sách thừa ⇒ đỏ", () => {
  const { d } = moi();
  const ds = cotTro(d);
  assert.ok(ds.length >= 50, `chống bài rỗng: ${ds.length} cột`);
  const trig = triggerMap(d);
  const loi: string[] = [];
  const xet = (k: string, ten: string, kieu: "INSERT" | "UPDATE") => {
    const { loai, bang, cot } = tach(k);
    const t = trig.get(ten);
    if (!t) return loi.push(`${k}: thiếu trigger ${ten}`);
    if (!new RegExp(`BEFORE\\s+${kieu}\\b[\\s\\S]*?\\bON\\s+${bang}\\b`, "i").test(t.sql)) loi.push(`${k}: ${ten} phải là BEFORE ${kieu} … ON ${bang}`);
    const than = thanTrigger(t.sql);
    if (!new RegExp(`\\bNEW\\.${cot}\\b`).test(than)) loi.push(`${k}: ${ten} không xét NEW.${cot}`);
    if (!new RegExp(`\\b${LOAI[loai].view}\\b`).test(than)) loi.push(`${k}: ${ten} phải đọc ${LOAI[loai].view}`);
    if (!/RAISE\s*\(\s*ABORT\s*,\s*'da_xoa: /.test(t.sql)) loi.push(`${k}: ${ten} — lời báo phải mở đầu 'da_xoa: '`);
    const dk = DA_HINH[k];
    if (dk && !dk.test(t.sql)) loi.push(`${k}: ${ten} thiếu điều kiện phân loại ${dk}`);
    return 0;
  };
  for (const k of ds) {
    const nhom = [k in MIEN, k in KHONG_TRO, k in PHU_BOI_DANG_BAT].filter(Boolean).length;
    if (nhom > 1) loi.push(`${k}: ở hơn một nhóm`);
    if (nhom) continue;
    const { loai, bang } = tach(k);
    xet(k, `xoa_${loai}_${bang}`, "INSERT");
    if (DAT_BANG_SUA.includes(k)) xet(k, `xoa_${loai}_sua_${bang}`, "UPDATE");
  }
  for (const [k, ten] of Object.entries(PHU_BOI_DANG_BAT)) {
    const { loai, bang, cot } = tach(k);
    const t = trig.get(ten);
    if (!t) {
      loi.push(`${k}: trigger «đang bật» ${ten} không còn — phải đặt trigger xoa_${loai}_${bang}`);
      continue;
    }
    if (!new RegExp(`BEFORE\\s+INSERT\\s+ON\\s+${bang}\\b`, "i").test(t.sql)) loi.push(`${k}: ${ten} phải là BEFORE INSERT ON ${bang}`);
    const than = thanTrigger(t.sql);
    const bangDangBat = loai === "cap" ? "prc_rate_tier" : "prc_beneficiary_role";
    if (!new RegExp(`\\bNEW\\.${cot}\\b`).test(than) || !new RegExp(`\\b${bangDangBat}\\b`).test(than) || !/\bactive\s*=\s*1\b/.test(than)) loi.push(`${k}: ${ten} phải đòi ${bangDangBat}.active = 1 cho NEW.${cot}`);
  }
  assert.deepEqual(loi, [], "cột trỏ bốn loại phải có trigger xoa_<loại>_<bảng> (ADR-0164 Đ4) hoặc vào PHU_BOI_DANG_BAT / MIEN / KHONG_TRO kèm lý do");
  const thua = [...Object.keys(MIEN), ...Object.keys(KHONG_TRO), ...Object.keys(PHU_BOI_DANG_BAT), ...DAT_BANG_SUA].filter((k) => !ds.includes(k));
  assert.deepEqual(thua, [], "danh sách thừa — mục không còn bảng.cột thật");
  for (const k of Object.keys(DA_HINH)) {
    const { bang, cot } = tach(k);
    assert.ok((d.prepare(`PRAGMA table_info("${bang}")`).all() as { name: string }[]).some((c) => c.name === cot), `DA_HINH: ${k} không còn cột thật`);
  }
  for (const [k, ly] of Object.entries({ ...MIEN, ...KHONG_TRO })) assert.ok(ly.trim().length >= 40, `${k}: lý do quá ngắn`);
});

/** Khoá trạng thái đã tắt của BẢN GHI GỐC (ADR-0164 Đ4 «mọi lệnh sửa»; kế hoạch «Đã tắt … bị khoá khi ở Thùng rác»). `cot` = điều kiện thân trigger phải xét. */
const KHOA_GOC: { ten: string; kieu: "INSERT" | "UPDATE" | "DELETE"; bang: string; loai: Loai; cot: string[] }[] = [
  { ten: "xoa_dv_catalog_override", kieu: "INSERT", bang: "catalog_override", loai: "dv", cot: ["NEW.code"] },
  { ten: "xoa_dv_sua_catalog_override", kieu: "UPDATE", bang: "catalog_override", loai: "dv", cot: ["OLD.code", "NEW.code"] },
  { ten: "xoa_dv_bo_catalog_override", kieu: "DELETE", bang: "catalog_override", loai: "dv", cot: ["OLD.code"] },
  { ten: "xoa_ld_sua_pty_role_type", kieu: "UPDATE", bang: "pty_role_type", loai: "ld", cot: ["OLD.code", "NEW.code", "NEW.active", "NEW.name", "NEW.note"] },
  { ten: "xoa_ld_sua_prc_beneficiary_role", kieu: "UPDATE", bang: "prc_beneficiary_role", loai: "ld", cot: ["OLD.role_type_code", "NEW.role_type_code", "NEW.active"] },
  { ten: "xoa_cap_sua_prc_rate_tier", kieu: "UPDATE", bang: "prc_rate_tier", loai: "cap", cot: ["OLD.code", "NEW.code", "NEW.active", "NEW.name", "NEW.name_key", "NEW.note"] },
  { ten: "xoa_muc_sua_prc_commission_rule", kieu: "UPDATE", bang: "prc_commission_rule", loai: "muc", cot: ["OLD.id"] },
];
test("quét lược đồ: trigger khoá bản ghi gốc đúng bảng, đúng cột, đọc view Thùng rác; catalog_item KHÔNG có trigger nào đọc Thùng rác (đồng bộ Sheet — Đ7, P3-1)", () => {
  const { d } = moi();
  const trig = triggerMap(d);
  const loi: string[] = [];
  for (const k of KHOA_GOC) {
    const t = trig.get(k.ten);
    if (!t) {
      loi.push(`thiếu trigger ${k.ten}`);
      continue;
    }
    if (!new RegExp(`BEFORE\\s+${k.kieu}\\s+ON\\s+${k.bang}\\b`, "i").test(t.sql)) loi.push(`${k.ten}: phải là BEFORE ${k.kieu} ON ${k.bang} (mọi cột — không UPDATE OF)`);
    const than = thanTrigger(t.sql);
    for (const c of k.cot) if (!new RegExp(`\\b${c.replace(".", "\\.")}\\b`).test(than)) loi.push(`${k.ten}: thân không xét ${c}`);
    if (!new RegExp(`\\b${LOAI[k.loai].view}\\b`).test(than)) loi.push(`${k.ten}: phải đọc ${LOAI[k.loai].view}`);
    if (!/RAISE\s*\(\s*ABORT\s*,\s*'da_xoa: /.test(t.sql)) loi.push(`${k.ten}: lời báo phải mở đầu 'da_xoa: '`);
  }
  assert.deepEqual(loi, []);
  // Từ migration 0202 catalog_item có đúng hai trigger «tiền là số nguyên» (chỉ soi kiểu của bốn cột giá). Ý của bài giữ nguyên: không trigger nào của bảng này đọc Thùng rác hay báo `da_xoa`.
  const cuaDanhMuc = [...trig.values()].filter((t) => t.tbl_name === "catalog_item" && !t.name.startsWith("catalog_item_xoa_han_")); // trừ ba cửa «Xoá hẳn» (ADR-0291): chỉ xét cột purged_at
  assert.deepEqual(cuaDanhMuc.map((t) => t.name).sort(), ["catalog_item_money_integer_insert", "catalog_item_money_integer_update"], "catalog_item: ngoài hai trigger tiền nguyên của 0202 không được có trigger nào khác");
  assert.deepEqual(cuaDanhMuc.filter((t) => /trash|da_xoa/i.test(t.sql)).map((t) => t.name), [], "catalog_item: không trigger nào đọc Thùng rác — đồng bộ Sheet sửa dòng của dịch vụ đã xoá (P3-1)");
});

// ---- Khảo sát câu ghi (Bước 3) ----------------------------------------------------------------------------------------------------------------------------------
/**
 * Mọi câu INSERT / UPDATE / DELETE trên bản ghi gốc và trên bảng có trigger Phần 3 (hoặc phủ bởi trigger «đang bật») trong mã máy chủ, đếm theo tệp (sau khi bỏ chú thích).
 * Câu mới ⇒ đỏ ⇒ rà «câu này có chạy trên cấu hình đã xoá không, có chạy theo lô nhiều bản ghi / theo giờ không» rồi ghi vào đầu migration (khuôn CAU_SUA_HO_SO_TAI_KHOAN).
 * Không gồm bốn bảng Thùng rác (Task 2, 3 thêm câu ghi của lệnh Xoá / Khôi phục).
 */
const CAU_GHI_CAU_HINH: Record<string, Record<string, number>> = {
  // ADR-0242 Đ2: +1 INSERT ctl_service_detail (lô «Thêm / Sửa dịch vụ», một dịch vụ do người bấm — route chặn 410 trước, trigger xoa_dv_ctl_service_detail là lưới).
  "modules/catalog/chi-tiet-repo.ts": { "INSERT ctl_service_detail": 2 },
  "modules/catalog/co-ve-repo.ts": { "INSERT ctl_service_ticket_flag": 1 },
  "modules/catalog/dac-diem-repo.ts": { "INSERT ctl_attribute_assignment": 2, "UPDATE ctl_attribute_assignment": 2 },
  "modules/catalog/gia-mua-vu-repo.ts": { "INSERT ctl_seasonal_price": 1, "UPDATE ctl_seasonal_price": 2 },
  // ADR-0266 Đ1: dòng giá của «Chính sách giá» — chèn trong lô đặt (route chặn 410 trước, trigger xoa_dv_ctl_price_policy_line là lưới); bảng cha theo NHÓM nên không tính.
  "modules/catalog/chinh-sach-gia-repo.ts": { "INSERT ctl_price_policy_line": 1 },
  "modules/catalog/ngung-ban-ngay-repo.ts": { "INSERT ctl_sales_pause": 1, "UPDATE ctl_sales_pause": 1 },
  "modules/catalog/nguon-ve-repo.ts": { "INSERT ctl_service_ticket_source": 1 },
  "modules/catalog/nhom-repo.ts": { "INSERT ctl_service_group": 1, "INSERT ctl_service_transfer_rule": 1, "UPDATE ctl_service_transfer_rule": 1 },
  "modules/catalog/repository.ts": { "DELETE catalog_override": 1, "INSERT catalog_item": 1, "INSERT catalog_override": 1, "UPDATE catalog_item": 1 },
  "modules/catalog/so-ho-tro-repo.ts": { "INSERT ctl_service_support_phone": 1 },
  // ADR-0242 Đ2: Thêm / Sửa MỘT dịch vụ do người bấm. Thêm: mã mới, chưa thể ở Thùng rác. Sửa: route chặn 410 (chanGhiCauHinhDaXoa) trước lô; catalog_item không trigger (MIỄN như cũ).
  "modules/catalog/sua-dich-vu-repo.ts": { "INSERT catalog_item": 1, "UPDATE catalog_item": 1, "UPDATE catalog_override": 1 }, // + dọn giá ghi đè còn sót (Đ2.3), cùng lô Sửa, trigger 0199 là lưới
  // ADR-0242 Đ3.2: câu Ngừng bán của CHÍNH lô Xoá (một dịch vụ do người bấm), đứng trước câu chèn Thùng rác; route trả 409 «đã xoá» trước nếu đã ở Thùng rác, trigger xoa_dv_catalog_override là lưới.
  "modules/catalog/thung-rac-repo.ts": { "INSERT catalog_override": 1 },
  // ADR-0255: «INSERT dk_role_slot» chỉ chèn dòng «mọi vai» (role_code rỗng) — không mang mã vai nào nên trigger vai trò đã xoá (xoa_ld_*) không liên quan; theo lô của lệnh đổi chính sách.
  // ADR-0264 Đ2: + 2 «UPDATE dk_registration» là CÂU GÁC đầu lô Xoá / Khôi phục phiếu (registration_trash_guard_status, registration_trash_guard_open: đặt status = NULL khi điều kiện SAI ⇒ cả lô lui;
  // điều kiện đúng ⇒ không chạm dòng nào) — không ghi mã vai trò hay cấu hình nào, theo lô của người bấm.
  "modules/dang-ky/repository.ts": { "INSERT dk_policy": 1, "INSERT dk_registration": 1, "UPDATE dk_registration": 19, "INSERT dk_role_slot": 1 }, // + 1 (ADR-0264 Đ1): registration_office_edit_advance — chỉ tăng số bản của phiếu Chờ xác minh, không ghi mã vai trò
  "modules/dispatch/repository.ts": { "INSERT dsp_assignment": 3, "UPDATE dsp_assignment": 3 },
  "modules/orders/chang-hanh-khach-repo.ts": { "INSERT ord_checkin_service_rule": 2, "UPDATE ord_checkin_service_rule": 1 },
  "modules/orders/xac-nhan-repo.ts": { "INSERT ord_service_confirm_flag": 1 },
  // ADR-0250 Đ2 (bản 3 Task 3): + câu mở loại «Khách lẻ» trong lô lưu đơn (`add_new_buyer_type`) — mã loại cố định LD_MUA_MOI, loại này không vào Thùng rác được (Đ1).
  "modules/parties/repository.ts": { "INSERT pty_party_role": 4, "INSERT pty_role_type": 1, "UPDATE pty_party_role": 3, "UPDATE pty_role_type": 2 },
  "modules/pricing/chuong-trinh-phi-don-repo.ts": { "INSERT prc_transfer_fee_program_scope": 1 },
  "modules/pricing/giam-phi-don-repo.ts": { "INSERT prc_transfer_fee_tier_discount": 1, "UPDATE prc_transfer_fee_tier_discount": 1 },
  "modules/pricing/luat-ban-repo.ts": { "INSERT prc_sales_block": 1, "UPDATE prc_sales_block": 1 },
  "modules/pricing/phi-don-repo.ts": { "INSERT prc_transfer_fee_condition": 1 },
  "modules/pricing/repository.ts": { "INSERT prc_beneficiary_role": 1, "INSERT prc_commission_rule": 3, "INSERT prc_commission_rule_pax": 2, "INSERT prc_party_tier": 4, "INSERT prc_rate_tier": 1, "INSERT prc_role_tier": 3, "INSERT prc_signup_tier_policy": 1, "INSERT prc_supply_term": 1, "UPDATE prc_beneficiary_role": 1, "UPDATE prc_commission_rule": 2, "UPDATE prc_party_tier": 2, "UPDATE prc_rate_tier": 2, "UPDATE prc_role_tier": 2, "UPDATE prc_supply_term": 1 },
  "modules/ve-dien-tu/repository.ts": { "INSERT vdt_batch": 1, "UPDATE vdt_batch": 4 },
};
/** Câu ghi dựng tên bảng động (bộ đếm không thấy) — đã rà: không chạm bảng cấu hình nào ở trên. */
const TEN_BANG_DONG: Record<string, string> = {
  "modules/orders/repository.ts": "insertRow: kiểu WriteTable chỉ nhận order_service | order_item (bản chụp của đơn — miễn LY_NHAP)",
  "shared/xoa-han-sql.ts": "ADR-0288: DELETE theo danh sách bảng khai sẵn của từng module, luôn kèm điều kiện vé xoá của ĐƠN; không bảng cấu hình nào (bài architecture «Xoá hẳn» đọc từng câu đã dựng)",
  "shared/ban-dung-thu.ts": "bảng dấu dt_dau_dung_thu của bản dùng thử (CAU_DAT_CHO_NAP), không phải bảng nghiệp vụ",
};
const boChuThichMa = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/(^|[\s;,(){}])\/\/.*$/gm, "$1");
const maMayChu = (): string[] => {
  const ds = (thuMuc: string): string[] => readdirSync(thuMuc).flatMap((f) => {
    const p = join(thuMuc, f);
    return statSync(p).isDirectory() ? ds(p) : p.endsWith(".ts") && !p.endsWith(".test.ts") ? [p] : [];
  });
  return ds(SRC);
};
const bangKhaoSat = (d: Db): string[] => {
  const coTrigger = cotTro(d).filter((k) => !(k in MIEN) && !(k in KHONG_TRO)).map((k) => tach(k).bang);
  return [...new Set([...Object.keys(GOC), "catalog_override", ...coTrigger])].sort();
};
test("khảo sát câu ghi cấu hình: đúng danh sách CAU_GHI_CAU_HINH — câu mới phải được rà «chạy trên cấu hình đã xoá? theo lô / theo giờ?» trước khi thêm", () => {
  const { d } = moi();
  const bang = bangKhaoSat(d);
  assert.ok(bang.length >= 25, `chống bài rỗng: ${bang.length} bảng`);
  const re = new RegExp(`\\b(INSERT\\s+(?:OR\\s+\\w+\\s+)?INTO|UPDATE(?:\\s+OR\\s+\\w+)?|DELETE\\s+FROM)\\s+(${bang.join("|")})\\b`, "gi");
  const thay: Record<string, Record<string, number>> = {};
  for (const f of maMayChu().filter((x) => !x.endsWith("/xoa-han-loai-repo.ts"))) { // ADR-0291: chính lệnh xoá hẳn, máy sinh, chỉ chạy khi có vé; bài riêng canh
    for (const m of boChuThichMa(readFileSync(f, "utf8")).matchAll(re)) {
      const k = f.slice(SRC.length);
      const loaiCau = m[1]!.toUpperCase().startsWith("INSERT") ? "INSERT" : m[1]!.toUpperCase().startsWith("UPDATE") ? "UPDATE" : "DELETE";
      const khoa = `${loaiCau} ${m[2]!}`;
      (thay[k] ??= {})[khoa] = (thay[k]?.[khoa] ?? 0) + 1;
    }
  }
  assert.deepEqual(thay, CAU_GHI_CAU_HINH);
  assert.deepEqual(maMayChu().filter((f) => /\b(INSERT\s+(?:OR\s+\w+\s+)?INTO|UPDATE(?:\s+OR\s+\w+)?|DELETE\s+FROM)\s+\$\{/i.test(boChuThichMa(readFileSync(f, "utf8")))).map((f) => f.slice(SRC.length)).sort(),
    Object.keys(TEN_BANG_DONG).sort(), "câu ghi dựng tên bảng động mà bộ đếm trên không thấy được — chỉ đúng các tệp đã rà trong TEN_BANG_DONG");
});

// ---- View và dòng Thùng rác -------------------------------------------------------------------------------------------------------------------------------------
test("bốn view = dòng mở; khôi phục ⇒ rỗng; bản ghi gốc không đổi byte nào khi vào Thùng rác", () => {
  const { d } = moi();
  const goc = { dv: dichVu(d, "ZV1", true), ld: loaiDoiTac(d, "LD_V1", false), cap: capDaiLy(d, "CAP_V1", false), muc: mucHoaHong(d, { daHet: true }) };
  const truoc = (l: Loai) => all(d, `SELECT * FROM ${LOAI[l].goc} WHERE ${LOAI[l].cotGoc} = ?`, goc[l]);
  for (const l of LOAIS) {
    const anh = truoc(l);
    const tr = xoa(d, l, goc[l]);
    assert.deepEqual(all(d, `SELECT * FROM ${LOAI[l].view}`), [{ [LOAI[l].khoa]: goc[l], deleted_at: XOA }], `${LOAI[l].view}: dòng mở`);
    assert.deepEqual(truoc(l), anh, `${LOAI[l].goc}: xoá không sửa bản ghi gốc (tiêu chí 7)`);
    assert.equal(khoiPhuc(d, l, tr).changes, 1);
    assert.deepEqual(all(d, `SELECT * FROM ${LOAI[l].view}`), [], `${LOAI[l].view}: khôi phục ⇒ rỗng`);
  }
});

test("dòng Thùng rác (bốn bảng): dòng mở thứ hai ⇒ UNIQUE; xoá dòng, sửa dòng mở, khôi phục hai lần ⇒ thung_rac (không da_xoa); lý do NULL được, chữ trắng thì không", () => {
  const { d } = moi();
  const goc = { dv: dichVu(d, "ZR1", true), ld: loaiDoiTac(d, "LD_R1", false), cap: capDaiLy(d, "CAP_R1", false), muc: mucHoaHong(d, { daHet: true }) };
  const chanDong = (fn: () => unknown, msg: string) => assert.throws(fn, THUNG_RAC_LOI, msg);
  for (const l of LOAIS) {
    const { bang, khoa } = LOAI[l];
    for (const t of [`xoa_${l}_trash_no_delete`, `xoa_${l}_trash_restore_once`]) {
      const sql = one<{ sql: string }>(d, "SELECT sql FROM sqlite_master WHERE type = 'trigger' AND name = ?", t).sql;
      assert.match(sql, new RegExp(`ON\\s+${bang}\\b`), t);
      assert.match(sql, /RAISE\(ABORT, 'thung_rac: /, `${t}: lời báo mở đầu «thung_rac: »`);
      assert.doesNotMatch(sql, /da_xoa:/, `${t}: không dùng tiền tố router dịch thành 410`);
    }
    assert.throws(() => xoa(d, l, goc[l], "   "), /CHECK/, `${bang}: lý do chỉ có khoảng trắng`);
    const tr = xoa(d, l, goc[l]);
    assert.equal(one<{ r: string | null }>(d, `SELECT reason AS r FROM ${bang} WHERE id = ?`, tr).r, null, "lý do xoá không bắt buộc");
    assert.throws(() => xoa(d, l, goc[l], "Lý do"), new RegExp(`UNIQUE constraint failed: ${bang}\\.${khoa}`));
    chanDong(() => run(d, `DELETE FROM ${bang}`), `${bang}: không xoá dòng`);
    chanDong(() => run(d, `UPDATE ${bang} SET reason = 'Sửa lý do', updated_at = ? WHERE id = ?`, KP, tr), `${bang}: dòng mở không sửa được`);
    assert.throws(() => run(d, `UPDATE ${bang} SET restored_at = ?, restored_by = 'tq', restore_reason = NULL, updated_at = ? WHERE id = ?`, KP, KP, tr), /thung_rac:|CHECK/, "khôi phục thiếu lý do");
    assert.equal(khoiPhuc(d, l, tr).changes, 1);
    chanDong(() => run(d, `UPDATE ${bang} SET restored_at = ?, restored_by = 'khac', restore_reason = 'Lần hai', updated_at = ? WHERE id = ?`, KP, KP, tr), "khôi phục lần hai");
    chanDong(() => run(d, `UPDATE ${bang} SET restored_at = NULL, restored_by = NULL, restore_reason = NULL WHERE id = ?`, tr), "mở lại dòng đã khôi phục");
    const tr2 = xoa(d, l, goc[l], "Nhập trùng");
    assert.notEqual(tr2, tr);
    assert.equal(one<{ n: number }>(d, `SELECT count(*) AS n FROM ${bang} WHERE ${khoa} = ?`, goc[l]).n, 2, "lịch sử xoá / khôi phục giữ đủ");
  }
});

// ---- «Đã tắt mới vào được Thùng rác» ở CSDL (ruling 11 của sổ điều phối; Task 2 phần dịch vụ, Task 3 ba phần còn lại) ---------------------------------------------
const CHUA_TAT = /chua_tat:/;
test("ruling 11 — dịch vụ: dòng MỞ của ctl_service_trash chỉ chèn được khi có dòng catalog_override hidden = 1 (đã Ngừng bán); không ghi đè, ghi đè giá mà hidden = 0, chỉ rời Sheet ⇒ chua_tat (không da_xoa); khôi phục rồi xoá lại ⇒ được", async () => {
  const { d, D } = moi();
  assert.ok(triggerMap(d).has("xoa_dv_trash_chua_tat"), "thiếu trigger xoa_dv_trash_chua_tat");
  const an = dichVu(d, "ZC1", true);
  const khongGhiDe = dichVu(d, "ZC2");
  const giaRieng = dichVu(d, "ZC3");
  run(d, "INSERT INTO catalog_override (code, hidden, prices_json, base_json, updated_by, updated_at) VALUES (?, 0, '{\"adult\":450000}', '{\"adult\":500000}', NULL, ?)", giaRieng, T);
  const roiSheet = dichVu(d, "ZC4");
  run(d, "UPDATE catalog_item SET in_sheet = 0 WHERE code = ?", roiSheet);
  for (const [ma, vi] of [[khongGhiDe, "không có dòng ghi đè"], [giaRieng, "ghi đè giá, vẫn đang bán (hidden = 0)"], [roiSheet, "chỉ rời Sheet, hidden = 0 — khôi phục xong dòng quay lại Sheet là bán ngay"]] as const) {
    const loi = (() => { try { xoa(d, "dv", ma); return null; } catch (e) { return (e as Error).message; } })();
    assert.match(String(loi), CHUA_TAT, `${vi}: phải bị chặn với lời báo chua_tat:`);
    assert.doesNotMatch(String(loi), DA_XOA, `${vi}: không giả «đã xoá»`);
  }
  // Trong lô của D1 (đúng đường lô Xoá): câu chèn vấp ⇒ cả lô lui, câu trước nó không ghi.
  await assert.rejects(lo(D, [
    D.prepare("UPDATE catalog_item SET updated_at = ? WHERE code = ?").bind(KP, khongGhiDe),
    D.prepare(`INSERT INTO ctl_service_trash (id, catalog_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
      VALUES ('tr-lo-chua-tat', ?, ?, 'nguoi-xoa', NULL, ?, 'nguoi-xoa', ?, 'nguoi-xoa')`).bind(khongGhiDe, XOA, XOA, XOA),
  ]), CHUA_TAT, "lô Xoá trên dịch vụ đang bán");
  assert.equal(one<{ u: string }>(d, "SELECT updated_at AS u FROM catalog_item WHERE code = ?", khongGhiDe).u, T, "cả lô lui");
  assert.deepEqual(all(d, "SELECT catalog_code FROM ctl_service_trash"), [], "không dòng Thùng rác nào cho dịch vụ đang bán");
  const tr = xoa(d, "dv", an);
  assert.equal(khoiPhuc(d, "dv", tr).changes, 1);
  assert.notEqual(xoa(d, "dv", an), tr, "khôi phục (vẫn ngừng bán) rồi xoá lại ⇒ được");
});

/** Ngày Việt Nam hôm nay ± `n` ngày — CÙNG mốc với `date('now', '+7 hours')` của trigger (tiền lệ migration 0030) và `vnToday` của máy chủ. */
const ngayVn = (n = 0): string => new Date(Date.now() + 7 * 3600_000 + n * 86_400_000).toISOString().slice(0, 10);
const loiCua = (fn: () => unknown): string | null => { try { fn(); return null; } catch (e) { return (e as Error).message; } };
const chanChuaTat = (fn: () => unknown, vi: string) => {
  const loi = loiCua(fn);
  assert.match(String(loi), CHUA_TAT, `${vi}: phải bị chặn với lời báo chua_tat:`);
  assert.doesNotMatch(String(loi), DA_XOA, `${vi}: không giả «đã xoá»`);
};
test("ruling 11 — loại, cấp, mức: dòng MỞ chỉ chèn được khi loại đã tắt (và là loại do người dùng thêm), cấp đã khoá, mức đã huỷ hoặc ngày kết thúc đã qua (giờ Việt Nam); không thì chua_tat (không da_xoa), cả lô lui; khôi phục rồi xoá lại ⇒ được", async () => {
  const { d, D } = moi();
  const m = triggerMap(d);
  for (const t of ["xoa_ld_trash_chua_tat", "xoa_cap_trash_chua_tat", "xoa_muc_trash_chua_tat"]) assert.ok(m.has(t), `thiếu trigger ${t}`);
  // Loại: đang bật; vai có sẵn đã ngưng nhưng không phải loại do người dùng thêm (OWNER_COMPANY gieo active = 0 — kế hoạch «năm loại có sẵn không xoá được»).
  chanChuaTat(() => xoa(d, "ld", loaiDoiTac(d, "LD_DANG_BAT", true)), "loại đang bật");
  assert.equal(one<{ a: number; n: number }>(d, "SELECT active AS a, is_partner_label AS n FROM pty_role_type WHERE code = 'OWNER_COMPANY'").a, 0, "tiền đề: vai công ty chủ gieo đã ngưng");
  chanChuaTat(() => xoa(d, "ld", "OWNER_COMPANY"), "vai có sẵn đã ngưng (không cờ loại đối tác)");
  const ldTat = loaiDoiTac(d, "LD_DA_TAT", false);
  // Cấp: đang mở.
  chanChuaTat(() => xoa(d, "cap", capDaiLy(d, "CAP_DANG_MO", true)), "cấp đang mở");
  const capKhoa = capDaiLy(d, "CAP_DA_KHOA", false);
  // Mức: theo vị từ hết hạn của pricing (`hieuLuc` — ngày kết thúc tính cả ngày đó; `conApHoacSap` — «Đã ngừng» là ngày kết thúc < hôm nay; «Đã huỷ» trước mọi ca).
  // Mỗi dòng một dịch vụ riêng (trigger chồng ngày xét cùng đích + cùng phạm vi).
  const mucNgay = (tu: string, den: string | null, huy = false): string => {
    const id = nid("mn");
    const dv = dichVu(d, `ZMN${n}`);
    run(d, `INSERT INTO prc_commission_rule (id, target_role_code, scope, catalog_code, kind, rate_bp, valid_from_date, valid_to_date, created_at, created_by, updated_at, updated_by)
      VALUES (?, 'TRAVEL_AGENCY', 'SERVICE', ?, 'RATE', 300, ?, ?, ?, 's', ?, 's')`, id, dv, tu, den, T, T);
    if (huy) run(d, "UPDATE prc_commission_rule SET voided_at = ?, voided_by = 's', updated_at = ? WHERE id = ?", T, T, id);
    return id;
  };
  chanChuaTat(() => xoa(d, "muc", mucNgay(ngayVn(-30), null)), "mức đang áp, chưa có ngày kết thúc");
  chanChuaTat(() => xoa(d, "muc", mucNgay(ngayVn(-60), ngayVn(0))), "mức kết thúc HÔM NAY (hôm nay vẫn áp)");
  chanChuaTat(() => xoa(d, "muc", mucNgay(ngayVn(400), ngayVn(430))), "mức sắp áp");
  const daNgung = mucNgay(ngayVn(-90), ngayVn(-1));
  const daHuy = mucNgay(ngayVn(500), null, true);
  // Trong lô của D1 (đúng đường lô Xoá): câu chèn vấp ⇒ cả lô lui.
  const conAp = mucNgay(ngayVn(-120), ngayVn(5));
  await assert.rejects(lo(D, [
    D.prepare("UPDATE prc_rate_tier SET note = 'đổi tạm' WHERE code = ?").bind(capKhoa),
    D.prepare(`INSERT INTO prc_commission_rule_trash (id, rule_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
      VALUES ('tr-lo-muc', ?, ?, 'nguoi-xoa', NULL, ?, 'nguoi-xoa', ?, 'nguoi-xoa')`).bind(conAp, XOA, XOA, XOA),
  ]), CHUA_TAT, "lô Xoá trên mức còn áp");
  assert.equal(one<{ n: string | null }>(d, "SELECT note AS n FROM prc_rate_tier WHERE code = ?", capKhoa).n, null, "cả lô lui");
  for (const l of ["ld", "cap", "muc"] as const) assert.deepEqual(all(d, `SELECT ${LOAI[l].khoa} FROM ${LOAI[l].bang}`), [], `${LOAI[l].bang}: không dòng nào cho bản ghi chưa tắt`);
  // Được: loại do người dùng thêm đã tắt, cấp đã khoá, mức đã ngừng (kết thúc hôm qua), mức đã huỷ (dù ngày còn ở tương lai).
  const goc: [Loai, string][] = [["ld", ldTat], ["cap", capKhoa], ["muc", daNgung], ["muc", daHuy]];
  for (const [l, k] of goc) {
    const tr = xoa(d, l, k);
    assert.equal(khoiPhuc(d, l, tr).changes, 1);
    assert.notEqual(xoa(d, l, k), tr, `${l}: khôi phục (vẫn tắt / vẫn hết hạn) rồi xoá lại ⇒ được`);
  }
  // Dòng chèn sẵn trạng thái đã khôi phục (không phải dòng mở) không bị trigger xét — như phần dịch vụ.
  run(d, `INSERT INTO prc_rate_tier_trash (id, tier_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by, restored_at, restored_by, restore_reason)
    VALUES ('tr-da-kp', 'CAP_DANG_MO', ?, 'x', NULL, ?, 'x', ?, 'x', ?, 'x', 'nhập lịch sử')`, XOA, XOA, XOA, KP);
});

test("bốn trigger khôi phục-một-lần phủ MỌI cột ngoài nhóm khôi phục (đổi kèm câu khôi phục ⇒ thung_rac); tự kiểm: cột thêm tạm ⇒ lọt", () => {
  const { d } = moi();
  const goc = { dv: dichVu(d, "ZK1", true), ld: loaiDoiTac(d, "LD_K1", false), cap: capDaiLy(d, "CAP_K1", false), muc: mucHoaHong(d, { daHet: true }) };
  d.exec("PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON");
  for (const l of LOAIS) {
    const { bang } = LOAI[l];
    const tr = xoa(d, l, goc[l]);
    const lot = (): string[] => {
      const cols = (d.prepare(`PRAGMA table_info(${bang})`).all() as { name: string }[]).map((c) => c.name);
      const out: string[] = [];
      for (const c of cols.filter((x) => !["restored_at", "restored_by", "restore_reason", "updated_at", "updated_by"].includes(x))) {
        d.exec("SAVEPOINT thu");
        try {
          run(d, `UPDATE ${bang} SET restored_at = ?, restored_by = 'tq', restore_reason = 'Khôi phục thử', updated_at = ?, updated_by = 'tq',
            ${c} = CASE WHEN ${c} IS NULL THEN 'z' ELSE NULL END WHERE id = ?`, KP, KP, tr);
          out.push(c);
        } catch (e) {
          if (!THUNG_RAC_LOI.test(String(e))) out.push(`${c} (lỗi khác: ${String(e).slice(0, 80)})`);
        } finally {
          d.exec("ROLLBACK TO thu");
          d.exec("RELEASE thu");
        }
      }
      return out;
    };
    assert.deepEqual(lot(), [], `${bang}: cột lọt — thêm cột thì PHẢI tạo lại trigger restore_once liệt kê cột đó`);
    d.exec(`ALTER TABLE ${bang} ADD COLUMN cot_them_sau TEXT`);
    assert.deepEqual(lot(), ["cot_them_sau"], `${bang}: tự kiểm bộ bắt`);
  }
});

// ---- Dịch vụ: chặn chèn dòng cấu hình con ----------------------------------------------------------------------------------------------------------------------
/** Gieo phần phụ cho các câu chèn (đặc điểm, chương trình phí, dòng mức phí). */
function gieoPhu(d: Db): { ct: string } {
  run(d, "INSERT INTO ctl_attribute (code, name, sort_order, active, created_at, updated_at) VALUES ('DD_THU', 'Đặc điểm thử', 1, 1, ?, ?)", T, T);
  run(d, "INSERT INTO ctl_attribute_value (code, attribute_code, name, sort_order, active, created_at, updated_at) VALUES ('GT_THU', 'DD_THU', 'Giá trị thử', 1, 1, ?, ?)", T, T);
  run(d, "INSERT INTO prc_transfer_fee_program (id, name, scope, trip_from, trip_to, include_private, created_at, updated_at) VALUES ('ct-thu', 'Chương trình thử', 'SERVICES', '2030-01-01', '2030-12-31', 0, ?, ?)", T, T);
  return { ct: "ct-thu" };
}
const dongMucPhi = (d: Db): string => {
  const id = nid("mp");
  run(d, "INSERT INTO prc_transfer_fee_rule (id, kind, amount, valid_from_date, condition_sig, created_at, updated_at) VALUES (?, 'PER_PAX', 50000, '2030-01-01', ?, ?, ?)", id, `sig-${id}`, T, T);
  return id;
};
/** Câu chèn dòng cấu hình con trỏ dịch vụ `ma` — mỗi câu một bảng có trigger xoa_dv_<bảng>. */
const CHEN_DV: [string, (d: Db, ma: string) => unknown][] = [
  ["ctl_service_group", (d, ma) => run(d, "INSERT INTO ctl_service_group (id, service_code, group_code, seq, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'TDA', ?, ?, ?, 's', ?, 's')", nid("g"), ma, ++n, KP, KP, KP)],
  ["ctl_service_transfer_rule", (d, ma) => run(d, "INSERT INTO ctl_service_transfer_rule (id, service_code, mode, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'ALWAYS', ?, ?, 's', ?, 's')", nid("q"), ma, KP, KP, KP)],
  ["ctl_attribute_assignment", (d, ma) => run(d, "INSERT INTO ctl_attribute_assignment (id, service_code, group_code, attribute_code, value_code, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, NULL, 'DD_THU', 'GT_THU', ?, ?, 's', ?, 's')", nid("a"), ma, KP, KP, KP)],
  ["ctl_sales_pause", (d, ma) => run(d, "INSERT INTO ctl_sales_pause (id, scope, catalog_code, group_code, from_date, to_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, NULL, '2030-01-01', '2030-01-05', ?, 's', ?, 's')", nid("np"), ma, KP, KP)],
  ["ctl_price_policy_line", (d, ma) => {
    const cs = nid("cs");
    run(d, "INSERT INTO ctl_price_policy (id, group_code, from_date, to_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'TDA', '2030-02-01', '2030-02-05', ?, 's', ?, 's')", cs, KP, KP);
    return run(d, "INSERT INTO ctl_price_policy_line (id, policy_id, catalog_code, price_adult, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, 100000, ?, 's', ?, 's')", nid("csd"), cs, ma, KP, KP);
  }],
  ["ctl_seasonal_price", (d, ma) => run(d, "INSERT INTO ctl_seasonal_price (id, scope, catalog_code, group_code, from_date, to_date, pct, amount, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, NULL, '2030-02-01', '2030-02-05', 10, 0, ?, 's', ?, 's')", nid("mv"), ma, KP, KP)],
  ["ctl_service_ticket_flag", (d, ma) => run(d, "INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, 1, ?, ?, 's', ?, 's')", nid("cv"), ma, KP, KP, KP)],
  ["ctl_service_ticket_source", (d, ma) => run(d, "INSERT INTO ctl_service_ticket_source (id, code, source, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'TOUR_DAO', ?, ?, 's', ?, 's')", nid("nv"), ma, KP, KP, KP)],
  ["ctl_service_detail", (d, ma) => run(d, "INSERT INTO ctl_service_detail (id, code, display_name, description, image_key, sheet_name_at, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, 'Tên hiện', NULL, NULL, 'Tour thử', ?, ?, 's', ?, 's')", nid("ct"), ma, KP, KP, KP)],
  ["ctl_service_support_phone", (d, ma) => run(d, "INSERT INTO ctl_service_support_phone (id, code, phone, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, ?, '02580000000', ?, ?, 's', ?, 's')", nid("ht"), ma, KP, KP, KP)],
  ["prc_commission_rule", (d, ma) => run(d, "INSERT INTO prc_commission_rule (id, target_role_code, scope, catalog_code, kind, rate_bp, valid_from_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'TRAVEL_AGENCY', 'SERVICE', ?, 'RATE', 500, '2030-03-01', ?, 's', ?, 's')", nid("mh"), ma, KP, KP)],
  ["prc_supply_term", (d, ma) => run(d, "INSERT INTO prc_supply_term (id, scope, catalog_code, seller_party_id, valid_from_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, ?, '2030-03-01', ?, 's', ?, 's')", nid("cu"), ma, congTyChu(d), KP, KP)],
  ["prc_sales_block", (d, ma) => run(d, "INSERT INTO prc_sales_block (id, role_type_code, scope, catalog_code, valid_from_date, created_at, created_by, updated_at, updated_by) VALUES (?, 'TRAVEL_AGENCY', 'SERVICE', ?, '2030-03-01', ?, 's', ?, 's')", nid("lb"), ma, KP, KP)],
  ["prc_transfer_fee_program_scope", (d, ma) => run(d, "INSERT INTO prc_transfer_fee_program_scope (program_id, catalog_code, party_id, created_at, created_by, updated_at, updated_by) VALUES ('ct-thu', ?, NULL, ?, 's', ?, 's')", ma, KP, KP)],
  ["prc_transfer_fee_condition", (d, ma) => run(d, "INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, ?, 's', ?, 's')", dongMucPhi(d), ma, KP, KP)],
  ["ord_service_confirm_flag", (d, ma) => run(d, "INSERT INTO ord_service_confirm_flag (id, scope, code, required, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, 1, ?, ?, 's', ?, 's')", nid("xn"), ma, KP, KP, KP)],
  ["ord_checkin_service_rule", (d, ma) => run(d, "INSERT INTO ord_checkin_service_rule (id, target_kind, target_code, allowed, valid_from, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', ?, 1, ?, ?, 's', ?, 's')", nid("ck"), ma, KP, KP, KP)],
  ["vdt_batch", (d, ma) => run(d, "INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, created_at, created_by, updated_at, updated_by, source) VALUES (?, ?, 'ADULT', 'Vé thử', 'PENDING', ?, 's', ?, 's', 'HANG_NGOAI')", nid("lo"), ma, KP, KP)],
];

test("dịch vụ ở Thùng rác: chèn mọi dòng cấu hình con (nhóm, đưa đón, đặc điểm, ngừng bán theo ngày, giá mùa vụ, có vé, nguồn vé, chi tiết, số hỗ trợ, mức, điều khoản, luật bán, chương trình phí, điều kiện phí, cần xác nhận, Trả lúc check-in, lô vé) ⇒ da_xoa; dịch vụ sống / sau khôi phục ⇒ được", () => {
  const { d } = moi();
  gieoPhu(d);
  const song = dichVu(d, "ZS1", true);
  const x = dichVu(d, "ZX1", true);
  const tr = xoa(d, "dv", x);
  const phu = new Set(CHEN_DV.map(([b]) => b));
  const coTrigger = cotTro(d).filter((k) => k.startsWith("dv:") && !(k in MIEN) && !(k in KHONG_TRO)).map((k) => tach(k).bang).filter((b) => b !== "catalog_override");
  assert.deepEqual([...new Set(coTrigger)].filter((b) => !phu.has(b)), [], "mỗi bảng có trigger xoa_dv_ phải có một câu chèn trong CHEN_DV");
  for (const [b, chen] of CHEN_DV) {
    chen(d, song);
    chan(() => chen(d, x), `${b}: dòng mới trỏ dịch vụ đã xoá`);
  }
  khoiPhuc(d, "dv", tr);
  for (const [b, chen] of CHEN_DV) assert.doesNotThrow(() => chen(d, x), `${b}: khôi phục rồi thì chèn lại được`);
});

test("cột đa hình: hàng NHÓM / khoá khác trùng chữ với mã dịch vụ đã xoá ⇒ được (trigger xét cột phân loại); hàng DỊCH VỤ ⇒ da_xoa", () => {
  const { d } = moi();
  const x = dichVu(d, "TDA", true); // trùng chữ với mã nhóm có sẵn TDA
  xoa(d, "dv", x);
  run(d, "INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, 'GROUP', 'TDA', 1, ?, ?, 's', ?, 's')", nid("cv"), KP, KP, KP);
  run(d, "INSERT INTO ord_service_confirm_flag (id, scope, code, required, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, 'GROUP', 'TDA', 1, ?, ?, 's', ?, 's')", nid("xn"), KP, KP, KP);
  run(d, "INSERT INTO ord_checkin_service_rule (id, target_kind, target_code, allowed, valid_from, created_at, created_by, updated_at, updated_by) VALUES (?, 'GROUP', 'TDA', 1, ?, ?, 's', ?, 's')", nid("ck"), KP, KP, KP);
  run(d, "INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE_GROUP', 'TDA', ?, 's', ?, 's')", dongMucPhi(d), KP, KP);
  chan(() => run(d, "INSERT INTO ctl_service_ticket_flag (id, scope, code, has_ticket, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', 'TDA', 1, ?, ?, 's', ?, 's')", nid("cv"), KP, KP, KP), "có vé theo dịch vụ");
  chan(() => run(d, "INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, created_by, updated_at, updated_by) VALUES (?, 'SERVICE', 'TDA', ?, 's', ?, 's')", dongMucPhi(d), KP, KP), "điều kiện phí theo dịch vụ");
});

test("lô vé: đổi mã tour của lô SANG dịch vụ đã xoá ⇒ da_xoa; lô cũ của dịch vụ đã xoá vẫn thu hồi được và đổi mã sang dịch vụ sống được (vé thuộc sổ vé — ADR-0164 Đ2)", () => {
  const { d } = moi();
  const song = dichVu(d, "ZS2", true);
  const x = dichVu(d, "ZX2", true);
  const loSong = nid("lo");
  const loCu = nid("lo");
  for (const [id, ma] of [[loSong, song], [loCu, x]] as const) {
    run(d, "INSERT INTO vdt_batch (id, catalog_code, pax_group, printed_name, status, created_at, created_by, updated_at, updated_by, source) VALUES (?, ?, 'ADULT', 'Vé thử', 'PENDING', ?, 's', ?, 's', 'HANG_NGOAI')", id, ma, T, T);
  }
  xoa(d, "dv", x);
  const suaMa = (id: string, ma: string) => run(d, "UPDATE vdt_batch SET catalog_code = ?2, updated_at = ?3, updated_by = ?4 WHERE id = ?1 AND status <> 'VOID'", id, ma, KP, "s");
  chan(() => suaMa(loSong, x), "đổi mã tour sang dịch vụ đã xoá (câu sua_ma_tour)");
  assert.equal(suaMa(loCu, song).changes, 1, "lô cũ đổi sang dịch vụ sống");
  assert.equal(run(d, "UPDATE vdt_batch SET status = 'VOID', updated_at = ? WHERE id = ?", KP, loSong).changes, 1);
});

test("catalog_override của dịch vụ ở Thùng rác: câu lưu ghi đè THẬT (upsert của saveOverride), câu xoá ghi đè, sửa thẳng ⇒ da_xoa; dịch vụ sống ⇒ được; khôi phục ⇒ vẫn ngừng bán, lưu được", async () => {
  const { d, D } = moi();
  const song = dichVu(d, "ZS3", true);
  const x = dichVu(d, "ZX3", true);
  // Chép NGUYÊN VĂN câu của saveOverride (src/modules/catalog/repository.ts — tệp import `../audit` không đuôi nên node --test không nạp được); bài khảo sát câu ghi ghim số câu.
  const luu = (ma: string, an: boolean) => D.prepare(`INSERT INTO catalog_override (code, hidden, prices_json, base_json, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?)
           ON CONFLICT(code) DO UPDATE SET hidden = excluded.hidden, prices_json = excluded.prices_json, base_json = excluded.base_json,
             updated_by = excluded.updated_by, updated_at = excluded.updated_at`).bind(ma, an ? 1 : 0, JSON.stringify({}), JSON.stringify({}), null, KP);
  const bo = (ma: string) => D.prepare("DELETE FROM catalog_override WHERE code = ?").bind(ma);
  const tr = xoa(d, "dv", x);
  const truoc = all(d, "SELECT * FROM catalog_override WHERE code = ?", x);
  await chanLo(lo(D, [luu(x, false)]), "bán lại dịch vụ đã xoá (upsert hidden = 0)");
  await chanLo(lo(D, [luu(x, true)]), "lưu ghi đè giá của dịch vụ đã xoá");
  await chanLo(lo(D, [bo(x)]), "xoá ghi đè (= bỏ ngừng bán) của dịch vụ đã xoá");
  chan(() => run(d, "UPDATE catalog_override SET hidden = 0 WHERE code = ?", x), "sửa thẳng");
  assert.deepEqual(all(d, "SELECT * FROM catalog_override WHERE code = ?", x), truoc, "ghi đè còn nguyên");
  assert.deepEqual(await lo(D, [luu(song, false)]), [1]);
  assert.deepEqual(await lo(D, [bo(song)]), [1]);
  // Dịch vụ CHƯA có dòng ghi đè (đang bán) không vào được Thùng rác (ruling 11 — trigger xoa_dv_trash_chua_tat, bài riêng ở trên): trạng thái «đã xoá mà không có ghi đè» không dựng
  // được nữa, nên nhánh chèn của xoa_dv_catalog_override chỉ còn chạy qua upsert (BEFORE INSERT chạy trước ON CONFLICT) — các ca `luu(x, …)` ở trên.
  const y = dichVu(d, "ZY3");
  assert.throws(() => xoa(d, "dv", y), CHUA_TAT, "dịch vụ đang bán không vào được Thùng rác");
  khoiPhuc(d, "dv", tr);
  assert.equal(one<{ h: number }>(d, "SELECT hidden AS h FROM catalog_override WHERE code = ?", x).h, 1, "khôi phục ⇒ vẫn ngừng bán");
  assert.deepEqual(await lo(D, [luu(x, true)]), [1], "khôi phục rồi thì lưu ghi đè được");
});

// ---- Loại đối tác ---------------------------------------------------------------------------------------------------------------------------------------------
test("loại đối tác ở Thùng rác: bật lại (đúng lô doiTrangThaiLoai), đổi tên, bật dòng «được hưởng» ⇒ da_xoa; tắt lại (đã tắt) ⇒ 0 dòng, không lỗi; loại sống ⇒ được; khôi phục ⇒ vẫn tắt, bật được", async () => {
  const { d, D } = moi();
  const song = loaiDoiTac(d, "LD_SONG", false);
  const x = loaiDoiTac(d, "LD_XOA", false);
  const tr = xoa(d, "ld", x);
  const bat = (ma: string) => lo(D, [datHoatDongLoaiDoiTacStatement(D, ma, true, KP, "s"), setBeneficiaryActiveStatement(D, ma, true, KP, "s")]);
  const doiTen = (ma: string) => lo(D, [suaLoaiDoiTacStatement(D, { code: ma, ten: "Tên mới", ghiChu: "Ghi chú mới", at: KP, staffId: "s", truocLuc: T })]);
  await chanLo(bat(x), "bật lại loại đã xoá");
  await chanLo(doiTen(x), "đổi tên loại đã xoá");
  chan(() => run(d, "UPDATE prc_beneficiary_role SET active = 1, updated_at = ? WHERE role_type_code = ?", KP, x), "bật dòng được hưởng");
  chan(() => run(d, "UPDATE pty_role_type SET note = 'Ghi chú khác', updated_at = ? WHERE code = ?", KP, x), "đổi ghi chú");
  assert.deepEqual(await lo(D, [datHoatDongLoaiDoiTacStatement(D, x, false, KP, "s")]), [0], "tắt loại đã tắt: 0 dòng (route trả 409 stale), không lỗi");
  assert.deepEqual(await doiTen(song), [1]);
  assert.deepEqual(await bat(song), [1, 1]);
  khoiPhuc(d, "ld", tr);
  assert.deepEqual({ ...one<object>(d, "SELECT active FROM pty_role_type WHERE code = ?", x) }, { active: 0 }, "khôi phục ⇒ vẫn tắt");
  assert.deepEqual(await bat(x), [1, 1], "khôi phục rồi thì bật được");
});

test("loại đối tác ở Thùng rác: gắn vai cho hồ sơ (chèn, mở lại vai đã đóng, chuyển dòng vai sang loại đã xoá) ⇒ da_xoa; rút ngắn dòng vai còn hạn ⇒ được; loại sống / sau khôi phục ⇒ được", async () => {
  const { d, D } = moi();
  const song = loaiDoiTac(d, "LD_SONG2", true);
  const x = loaiDoiTac(d, "LD_XOA2", false);
  const [p1, p2, p3, p4] = [hoSo(d), hoSo(d), hoSo(d), hoSo(d)];
  const vai = (p: string, ma: string, den: string | null = null) => {
    const id = nid("v");
    run(d, "INSERT INTO pty_party_role (id, party_id, role_type_code, location_id, valid_from_date, valid_to_date, created_at, updated_at) VALUES (?, ?, ?, NULL, '2026-01-01', ?, ?, ?)", id, p, ma, den, T, T);
    return id;
  };
  const daDong = vai(p1, x, "2026-06-30");
  const conHan = vai(p2, x, "2031-12-31");
  const dongSong = vai(p3, song);
  const tr = xoa(d, "ld", x);
  chan(() => vai(p4, x), "chèn vai loại đã xoá");
  await chanLo(lo(D, [reopenRoleStatement(D, p1, daDong, "s", KP)]), "mở lại vai đã đóng (câu reopen_role)");
  chan(() => run(d, "UPDATE pty_party_role SET valid_to_date = '2032-12-31', updated_at = ? WHERE id = ?", KP, conHan), "kéo dài vai");
  chan(() => run(d, "UPDATE pty_party_role SET role_type_code = ?, updated_at = ? WHERE id = ?", x, KP, dongSong), "chuyển dòng vai sang loại đã xoá");
  assert.equal(run(d, "UPDATE pty_party_role SET valid_to_date = '2030-12-31', updated_at = ? WHERE id = ?", KP, conHan).changes, 1, "rút ngắn được (đóng không phải mở)");
  vai(p4, song);
  khoiPhuc(d, "ld", tr);
  assert.deepEqual(await lo(D, [reopenRoleStatement(D, p1, daDong, "s", KP)]), [1], "khôi phục rồi thì mở lại được");
});

test("loại đối tác ở Thùng rác: dòng «được hưởng» mới, người phụ trách mang loại, phiếu đăng ký (chèn và đặt loại), ô tệp theo vai, chính sách mở loại ⇒ da_xoa; loại sống / chữ gần giống / sau khôi phục ⇒ được", () => {
  const { d } = moi();
  const song = loaiDoiTac(d, "LD_SONG3", true);
  const x = loaiDoiTac(d, "LD_A1", false, false); // mã có dấu gạch dưới: ký tự đại diện của LIKE
  const tr = xoa(d, "ld", x);
  const p = hoSo(d);
  const huong = (ma: string) => run(d, "INSERT INTO prc_beneficiary_role (role_type_code, active, created_at, created_by, updated_at, updated_by) VALUES (?, 0, ?, 's', ?, 's')", ma, KP, KP);
  const nv = nid("s");
  run(d, "INSERT INTO staff (id, full_name, phone, pin_hash, role, active, created_at, party_id) VALUES (?, '', '0900000123', 'x', 'sales', 1, ?, NULL)", nv, T);
  const don = nid("o");
  run(d, "INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at) VALUES (?, ?, ?, 'draft', 'Khách Giả', '0900000009', ?, ?)", don, `TD-${don}`, nv, T, T);
  const phuTrach = (ma: string) => run(d, `INSERT INTO dsp_assignment (id, order_id, order_service_id, task_kind_code, party_id, role_type_code, status_code, valid_from_at, created_at, updated_at)
    VALUES (?, ?, NULL, 'PICKUP', ?, ?, 'PENDING', ?, ?, ?)`, nid("pt"), don, p, ma, KP, KP, KP);
  const maPhieu = () => `DK_${String(++n).padStart(8, "0").replace(/\d/g, (c) => "ABCDEFGHIJ"[Number(c)]!)}`; // CHECK: DK_ + tám chữ hoa
  const phieu = (ma: string) => run(d, "INSERT INTO dk_registration (id, kind, status, role_code, expires_at, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', ?, '2030-01-01T00:00:00.000Z', ?, ?)", maPhieu(), ma, KP, KP);
  const phieuTrong = maPhieu();
  run(d, "INSERT INTO dk_registration (id, kind, status, role_code, expires_at, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', '', '2030-01-01T00:00:00.000Z', ?, ?)", phieuTrong, KP, KP);
  const datLoai = (ma: string, org: string | null = null) => run(d, "UPDATE dk_registration SET role_code = ?2, org_role_code = ?3, updated_at = ?4 WHERE id = ?1", phieuTrong, ma, org, KP);
  const oTep = (ma: string) => run(d, "INSERT INTO dk_role_slot (id, part, role_code, slot, mode, sort_order, valid_from_at, created_at, updated_at) VALUES (?, 'CA_NHAN', ?, 'ANH_THU', 'TUY_CHON', 0, ?, ?, ?)", nid("ot"), ma, `${KP}-${n}`, KP, KP);
  const cols = (d.prepare("PRAGMA table_info(dk_policy)").all() as { name: string }[]).map((c) => c.name);
  const chinhSach = (moLoai: string) => run(d, `INSERT INTO dk_policy (${cols.join(", ")}) SELECT ${cols.map((c) => (c === "id" ? "?1" : c === "open_role_codes" ? "?2" : c === "valid_from_at" ? "?3" : c)).join(", ")}
    FROM dk_policy ORDER BY valid_from_at DESC LIMIT 1`, nid("cs"), moLoai, `2030-01-01T00:00:00.${String(n).padStart(3, "0")}Z`);
  chan(() => huong(x), "dòng được hưởng mới");
  chan(() => phuTrach(x), "người phụ trách mang loại đã xoá");
  chan(() => phieu(x), "phiếu đăng ký mới mang loại đã xoá");
  chan(() => datLoai(x), "đặt loại cho phiếu đang điền");
  chan(() => datLoai(song, x), "đặt loại TỔ CHỨC của phiếu");
  chan(() => oTep(x), "ô tệp theo vai");
  chan(() => chinhSach(`TRAVEL_AGENCY,${x}`), "chính sách mở loại đã xoá");
  chan(() => chinhSach(x), "chính sách chỉ mở loại đã xoá");
  phuTrach(song);
  phieu(song);
  assert.equal(datLoai(song).changes, 1);
  oTep(song);
  oTep("");
  chinhSach(`TRAVEL_AGENCY,${song}`);
  chinhSach("TRAVEL_AGENCY,LDXA1,LD_A12,XLD_A1"); // gần giống nhưng KHÁC mã (LIKE sẽ bắt nhầm LDXA1)
  khoiPhuc(d, "ld", tr);
  huong(x);
  phuTrach(x);
  oTep(x);
  chinhSach(`TRAVEL_AGENCY,${x}`);
});

test("phủ bởi trigger «đang bật»: loại ở Thùng rác (đã tắt) không bật lại được ⇒ mức / gắn cấp / luật bán / cấp khi đăng ký theo loại đó bị từ chối bằng mã cũ; cấp ở Thùng rác tương tự", () => {
  const { d } = moi();
  const x = loaiDoiTac(d, "LD_PB", false);
  const c = capDaiLy(d, "CAP_PB", false);
  const cSong = capDaiLy(d, "CAP_SONG", true);
  xoa(d, "ld", x);
  xoa(d, "cap", c);
  chan(() => run(d, "UPDATE prc_beneficiary_role SET active = 1, updated_at = ? WHERE role_type_code = ?", KP, x), "bật lại dòng được hưởng");
  chan(() => run(d, "UPDATE prc_rate_tier SET active = 1, updated_at = ? WHERE code = ?", KP, c), "bật lại cấp");
  assert.throws(() => run(d, "INSERT INTO prc_role_tier (id, role_type_code, tier_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, '2030-01-01', ?, ?)", nid("gc"), x, cSong, KP, KP), /prc_tier_target/);
  assert.throws(() => run(d, "INSERT INTO prc_commission_rule (id, target_role_code, scope, kind, rate_bp, valid_from_date, created_at, updated_at) VALUES (?, ?, 'ALL', 'RATE', 100, '2030-01-01', ?, ?)", nid("m"), x, KP, KP), /prc_role_not_beneficiary/);
  assert.throws(() => run(d, "INSERT INTO prc_party_tier (id, party_id, tier_code, valid_from_date, created_at, updated_at) VALUES (?, ?, ?, '2030-01-01', ?, ?)", nid("pc"), hoSo(d), c, KP, KP), /prc_tier_inactive/);
  assert.throws(() => run(d, "INSERT INTO prc_commission_rule (id, target_tier_code, scope, kind, rate_bp, valid_from_date, created_at, updated_at) VALUES (?, ?, 'ALL', 'RATE', 100, '2030-01-01', ?, ?)", nid("m"), c, KP, KP), /prc_tier_inactive/);
  assert.throws(() => run(d, "INSERT INTO prc_transfer_fee_tier_discount (id, tier_code, amount, valid_from_date, created_at, updated_at) VALUES (?, ?, 10000, '2030-01-01', ?, ?)", nid("gp"), c, KP, KP), /prc_tier_inactive/);
});

// ---- Cấp ---------------------------------------------------------------------------------------------------------------------------------------------------------
test("cấp ở Thùng rác: bật lại, đổi tên (đúng câu của pricing), điều kiện phí theo cấp ⇒ da_xoa; điều kiện khoá khác trùng chữ ⇒ được; cấp sống ⇒ được; khôi phục ⇒ vẫn tắt, bật được", async () => {
  const { d, D } = moi();
  const song = capDaiLy(d, "CAP_S", false);
  const x = capDaiLy(d, "CAP_X", false);
  const tr = xoa(d, "cap", x);
  const doiTen = (ma: string) => lo(D, [suaMucTaStatement(D, { code: ma, ten: "Cấp mới", khoa: "cap moi", ghiChu: null, at: KP, staffId: "s", truocLuc: T })]);
  const dieuKien = (key: string, v: string) => run(d, "INSERT INTO prc_transfer_fee_condition (rule_id, key_code, value, created_at, created_by, updated_at, updated_by) VALUES (?, ?, ?, ?, 's', ?, 's')", dongMucPhi(d), key, v, KP, KP);
  await chanLo(lo(D, [setRateTierActiveStatement(D, x, true, KP, "s")]), "bật lại cấp đã xoá");
  await chanLo(doiTen(x), "đổi tên cấp đã xoá");
  chan(() => dieuKien("TIER", x), "điều kiện phí theo cấp đã xoá");
  dieuKien("ZONE", x);
  assert.deepEqual(await lo(D, [setRateTierActiveStatement(D, x, false, KP, "s")]), [0], "tắt cấp đã tắt: 0 dòng, không lỗi");
  assert.deepEqual(await lo(D, [setRateTierActiveStatement(D, song, true, KP, "s")]), [1]);
  dieuKien("TIER", song);
  khoiPhuc(d, "cap", tr);
  assert.equal(one<{ a: number }>(d, "SELECT active AS a FROM prc_rate_tier WHERE code = ?", x).a, 0, "khôi phục ⇒ vẫn tắt");
  assert.deepEqual(await lo(D, [setRateTierActiveStatement(D, x, true, KP, "s")]), [1]);
  dieuKien("TIER", x);
});

// ---- Mức hoa hồng -------------------------------------------------------------------------------------------------------------------------------------------------
test("mức ở Thùng rác: rút ngắn (đúng câu rule_close), huỷ, dòng thay thế trỏ nó, số theo loại khách mới ⇒ da_xoa; mức sống ⇒ được; khôi phục ⇒ rút ngắn được", async () => {
  const { d, D } = moi();
  const song = mucHoaHong(d);
  const x = mucHoaHong(d, { daHet: true });
  const pp = mucHoaHong(d, { kind: "PER_PAX", daHet: true });
  const ppSong = mucHoaHong(d, { kind: "PER_PAX" });
  const huy = mucHoaHong(d);
  const huySong = mucHoaHong(d);
  for (const id of [huy, huySong]) run(d, "UPDATE prc_commission_rule SET voided_at = ?, voided_by = 's', updated_at = ? WHERE id = ?", T, T, id);
  const tr = xoa(d, "muc", x);
  xoa(d, "muc", pp);
  xoa(d, "muc", huy);
  const rutNgan = (id: string) => closeRuleStatement(D, id, `${KHOANG.get(id)!.tu.slice(0, 8)}10`, KHOANG.get(id)!.den, KP, "s");
  await chanLo(lo(D, [rutNgan(x)]), "rút ngắn mức đã xoá (câu rule_close)");
  chan(() => run(d, "UPDATE prc_commission_rule SET voided_at = ?, voided_by = 's', updated_at = ? WHERE id = ?", KP, KP, x), "huỷ mức đã xoá");
  chan(() => run(d, "UPDATE prc_commission_rule SET updated_at = ? WHERE id = ?", KP, pp), "chỉ đẩy giờ sửa của mức đã xoá");
  const thayThe = (cu: string) => run(d, `INSERT INTO prc_commission_rule (id, target_role_code, scope, kind, rate_bp, valid_from_date, created_at, updated_at, replaces_id, change_reason)
    VALUES (?, 'TRAVEL_AGENCY', 'ALL', 'RATE', 600, '2035-01-01', ?, ?, ?, 'Nhập sai tỷ lệ, thay dòng')`, nid("m"), KP, KP, cu);
  chan(() => thayThe(huy), "dòng thay thế trỏ mức đã xoá");
  thayThe(huySong);
  await chanLo(lo(D, [insertRulePaxStatement(D, pp, { adult: 50000, child: 30000, senior: 40000 }, KP, "s")]), "số theo loại khách mới cho mức đã xoá");
  assert.deepEqual(await lo(D, [insertRulePaxStatement(D, ppSong, { adult: 50000, child: 30000, senior: 40000 }, KP, "s")]), [1]);
  assert.deepEqual(await lo(D, [rutNgan(song)]), [1]);
  khoiPhuc(d, "muc", tr);
  assert.deepEqual(await lo(D, [rutNgan(x)]), [1], "khôi phục rồi thì rút ngắn được");
  // Đối chứng: câu chèn mức THẬT (insertRuleStatement) cho dịch vụ sống, đích loại còn hưởng ⇒ được (trigger dịch vụ không vướng câu đúng).
  const song2 = dichVu(d, "ZM1", true);
  assert.deepEqual(await lo(D, [insertRuleStatement(D, nid("m"), { targetPartyId: null, targetRoleCode: "TRAVEL_AGENCY", scope: "SERVICE", catalogCode: song2, groupCode: null, kind: "RATE", rateBp: 300, perPaxAmount: null, validFrom: "2036-01-01", validTo: null, note: null }, KP, "s")]), [1]);
});

test("dòng «được hưởng» mới cho loại vừa thêm (đúng câu của pricing) ⇒ được khi loại không ở Thùng rác", async () => {
  const { d, D } = moi();
  const ma = loaiDoiTac(d, "LD_MOI", true, false);
  assert.deepEqual(await lo(D, [insertBeneficiaryStatement(D, ma, KP, "s")]), [1]);
});

// ---- Đồng bộ Google Sheet với dịch vụ đã xoá (Trọng tâm soát 1; P3-1) ----------------------------------------------------------------------------------------
const SHEET = "1XPx1g0JVTdevdX35MeCpt6Cc6Dgxdmfer6okEWleD3s"; // dạng id hợp lệ; không gọi mạng — fetch bị thay bằng Sheet giả
const HEADER = "Mã tour,Tên tour,Đơn vị,Giá người lớn,Giá trẻ em,Ghi chú trẻ em,Giá người cao tuổi,Ghi chú người cao tuổi,Giá em bé,Ghi chú em bé,Phí đưa đón";
const SO_DV = 45;
const MA_DV = Array.from({ length: SO_DV }, (_, i) => `ZT${String(i + 1).padStart(2, "0")}`);
const MA_XOA = "ZT03"; // nằm trong lô 40 câu đầu
/** Sheet giả: mỗi dịch vụ một dòng; `boQua` = mã vắng khỏi Sheet. */
const sheet = (gia: number, ten: string, phiXoa: number, boQua: string[] = []) =>
  [HEADER, ...MA_DV.filter((m) => !boQua.includes(m)).map((m) => `${m},${ten} ${m},perPax,${gia},${gia - 100000},,${gia - 50000},,0,,${m === MA_XOA ? phiXoa : 100000}`)].join("\n");
async function dongBo(w: { env: { SERVICES_SHEET_ID: string } }, noiDung: string): Promise<{ ok: boolean; added?: number; changed?: number; hidden?: number }> {
  const goc = globalThis.fetch;
  globalThis.fetch = (async (url: RequestInfo | URL) => {
    assert.match(String(url), /^https:\/\/docs\.google\.com\/spreadsheets\/d\//, "chỉ được gọi Google Sheet");
    return new Response(noiDung, { status: 200, headers: { "content-type": "text/csv; charset=utf-8" } });
  }) as typeof fetch;
  try {
    return await app.syncCatalog(w.env, tacNhan("DONG_BO_DANH_MUC"));
  } finally {
    globalThis.fetch = goc;
  }
}

test("đồng bộ Google Sheet (hàm thật, 45 dịch vụ, lô 40 câu) với một dịch vụ đã xoá còn trên Sheet: đổi giá / tên / phí đưa đón, biến mất, quay lại ⇒ chạy TRỌN mỗi lượt; vẫn đã xoá, vẫn ngừng bán; mang giá Sheet (P3-1)", async () => {
  const w = world();
  w.env.SERVICES_SHEET_ID = SHEET;
  const q = (sql: string, ...a: (string | number)[]) => w.q(sql, ...a) as Record<string, unknown>[];
  const r0 = await dongBo(w, sheet(500000, "Tour", 100000));
  assert.deepEqual([r0.ok, r0.added], [true, SO_DV], "lượt đầu nạp đủ danh mục");
  // Dịch vụ ZT03: ngừng bán rồi vào Thùng rác (điều kiện Xoá: hidden = 1).
  w.sqlite.prepare("INSERT INTO catalog_override (code, hidden, prices_json, base_json, updated_by, updated_at) VALUES (?, 1, '{}', '{}', NULL, ?)").run(MA_XOA, T);
  w.sqlite.prepare(`INSERT INTO ctl_service_trash (id, catalog_code, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by)
    VALUES ('tr-dong-bo', ?, ?, 'nguoi-xoa', NULL, ?, 'nguoi-xoa', ?, 'nguoi-xoa')`).run(MA_XOA, XOA, XOA, XOA);
  const ghiDe = () => q("SELECT * FROM catalog_override WHERE code = ?", MA_XOA);
  const anhGhiDe = ghiDe();
  const vanXoa = (luot: string) => assert.equal(q("SELECT count(*) AS n FROM v_ctl_service_trash WHERE catalog_code = ?", MA_XOA)[0]!.n, 1, `${luot}: dịch vụ vẫn ở Thùng rác`);
  const soNhatKy = () => Number(q("SELECT count(*) AS n FROM audit_log WHERE action = 'catalog_synced'")[0]!.n);

  // Lượt 1: mọi dịch vụ đổi giá + tên (45 câu ⇒ hai lô), ZT03 đổi phí đưa đón.
  const nk1 = soNhatKy();
  const r1 = await dongBo(w, sheet(600000, "Tên mới", 150000));
  assert.deepEqual([r1.ok, r1.changed, r1.added], [true, SO_DV, 0], "lượt 1 chạy trọn");
  assert.equal(q("SELECT count(*) AS n FROM catalog_item WHERE price_adult = 600000 AND name LIKE 'Tên mới %'")[0]!.n, SO_DV, "mọi dịch vụ, kể cả dịch vụ đã xoá, mang giá và tên Sheet");
  assert.equal(q("SELECT per_pax_price AS p FROM v_ctl_service_transfer_price WHERE catalog_code = ?", MA_XOA)[0]!.p, 150000, "giá gốc phí đưa đón của dịch vụ đã xoá vẫn theo Sheet");
  assert.equal(soNhatKy(), nk1 + 1, "một dòng nhật ký đồng bộ");
  vanXoa("lượt 1");
  assert.deepEqual(ghiDe(), anhGhiDe, "lượt 1: ghi đè (ngừng bán) không đổi byte nào");

  // Lượt 2: ZT03 biến khỏi Sheet.
  const r2 = await dongBo(w, sheet(600000, "Tên mới", 150000, [MA_XOA]));
  assert.deepEqual([r2.ok, r2.hidden], [true, 1], "lượt 2 chạy trọn");
  assert.equal(q("SELECT in_sheet AS s FROM catalog_item WHERE code = ?", MA_XOA)[0]!.s, 0);
  vanXoa("lượt 2");
  assert.deepEqual(ghiDe(), anhGhiDe, "lượt 2: ghi đè không đổi");

  // Lượt 3: ZT03 quay lại với giá khác — là «đổi», không phải «thêm mới».
  const r3 = await dongBo(w, sheet(600000, "Tên mới", 150000).replace(`${MA_XOA},Tên mới ${MA_XOA},perPax,600000`, `${MA_XOA},Tên mới ${MA_XOA},perPax,650000`));
  assert.deepEqual([r3.ok, r3.added, r3.changed], [true, 0, 1], "lượt 3 chạy trọn, dịch vụ quay lại là «đổi»");
  assert.deepEqual({ ...q("SELECT in_sheet, price_adult FROM catalog_item WHERE code = ?", MA_XOA)[0] }, { in_sheet: 1, price_adult: 650000 });
  vanXoa("lượt 3");
  assert.deepEqual(ghiDe(), anhGhiDe, "lượt 3: ghi đè không đổi — vẫn ngừng bán");
});
