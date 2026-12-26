// KHAI «XOÁ HẲN» TỪNG LOẠI (ADR-0291): tệp máy sinh khớp nguồn; MỌI cột của lược đồ thật trỏ tới một loại (khoá ngoại, hoặc tên cột nói vậy) đã được phân loại ⇒ bảng mới mà quên thì đỏ.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { KHAI } from "../scripts/xoa-han/khai.mjs";
import { duongDan, tepModule } from "../scripts/xoa-han/sinh.mjs";

const GOC = new URL("../", import.meta.url);
const db = new DatabaseSync(":memory:");
db.exec("PRAGMA foreign_keys = OFF");
for (const f of readdirSync(new URL("migrations/", GOC)).filter((f) => f.endsWith(".sql")).sort()) db.exec(readFileSync(new URL(`migrations/${f}`, GOC), "utf8"));
const bang = (db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]).map((r) => r.name);

test("tệp xoa-han-loai-repo.ts của mọi module đúng bằng kết quả máy sinh (sửa khai.mjs thì chạy `node scripts/xoa-han/sinh.mjs`)", () => {
  let n = 0;
  for (const m of readdirSync(new URL("src/modules/", GOC))) {
    const can = tepModule(m), u = new URL(duongDan(m), GOC);
    assert.equal(existsSync(u) ? readFileSync(u, "utf8") : null, can, m);
    if (can) n++;
  }
  assert.ok(n >= 10);
});

/** Tên cột nói «trỏ tới loại này» dù không có khoá ngoại. */
const TEN_COT: Record<string, RegExp> = {
  dich_vu: /^(catalog|service)_code$/, nhom_dich_vu: /^group_code$/, dac_diem: /^attribute_code$/, muc: /(^|_)rule_id$/, cap: /tier_code$/, loai_doi_tac: /role_(type_)?codes?$/, ho_so: /party_id$/,
  giay_to_nguoi: /^person_document_id$/, giay_to_to_chuc: /^organization_document_id$/, phieu_dang_ky: /registration_id$/, xe: /^vehicle_id$/, giay_to_xe: /^vehicle_document_id$/, dia_diem: /location_id$/,
  khu_vuc: /zone_code$/, diem_den: /^destination_code$/, chuyen_xe: /trip_id$/,
};
/** Cột khớp tên mà không phải con trỏ tới loại đó, hoặc nằm ở bảng của chính lệnh. */
const KHONG_PHAI: Record<string, string> = {
  "vc_trip_departure_check_item.rule_id": "luật xuất bến", "prc_transfer_fee_condition.rule_id": "mức phí đưa đón", "ctl_service_group.group_code": "",
  "audit_log.acting_role": "", "stf_role_grant_policy.root_permission_code": "",
};
/** Mọi cột trỏ tới một loại (khoá ngoại, hoặc tên cột nói vậy) mà khai.mjs chưa xếp; hồ sơ gồm cả cột trỏ TÀI KHOẢN của người đó. */
function quetThieu(csdl: DatabaseSync): { thieu: string[]; xet: number } {
  const bang = (csdl.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%'").all() as { name: string }[]).map((r) => r.name);
  const thieu: string[] = [];
  let xet = 0;
  for (const [loai, k] of Object.entries(KHAI) as [string, any][]) {
    const khai = [...k.rieng.map((r: any[]) => [r[1], `${r[2]} ${r[3]?.xoaDk ?? ""}`]), ...(k.boTro ?? []).map((b: any[]) => [b[1], b[3]]), ...k.chan.map((c: any[]) => [c[1], c[3]]), ...(k.rongKem ?? []).map((r: any[]) => [r[0], `${r[1]} {x}`])] as [string, string][];
    for (const b of bang) {
      if (b === k.dau) continue;
      const fk = new Map((csdl.prepare(`PRAGMA foreign_key_list("${b}")`).all() as { from: string; table: string }[]).map((f) => [f.from, f.table]));
      for (const c of csdl.prepare(`PRAGMA table_info("${b}")`).all() as { name: string; type: string }[]) {
        const tro = fk.get(c.name);
        // Khoá ngoại tới bảng khác nói rõ cột trỏ đi đâu ⇒ không đoán theo tên (trừ hai bảng mở rộng một–một của hồ sơ và bảng vai trò được hưởng).
        const dich = tro === k.goc || (loai === "ho_so" && (tro === "pty_person" || tro === "pty_organization"))
          // Tài khoản của người: khoá ngoại tới staff, hoặc cột …staff_id không khoá ngoại. Cột «…_by» là vết ai bấm: nhật ký giữ mã, không xếp.
          || (loai === "ho_so" && !/_by$/.test(c.name) && (tro === "staff" || (tro === undefined && /(^|_)staff_id$/.test(c.name)))) || (loai === "loai_doi_tac" && tro === "prc_beneficiary_role") || (tro === undefined && TEN_COT[loai]!.test(c.name))
          || (tro === undefined && ["dich_vu", "nhom_dich_vu"].includes(loai) && (c.name === "target_code" || (c.name === "code" && (loai === "dich_vu" ? /^ctl_service_/ : /^ctl_service_ticket_flag$/).test(b))));
        if (!dich || (b === k.goc && c.name === k.khoa) || c.name.endsWith("_trash")) continue;
        xet++;
        const ten = `${b}.${c.name}`;
        if (ten in (k.giu ?? {}) || (KHONG_PHAI[ten] ?? "") !== "") continue;
        if (!khai.some(([kb, dk]) => kb === b && new RegExp(`\\b${c.name}\\b`).test(dk))) thieu.push(`${loai}: ${ten}`);
      }
    }
  }
  return { thieu, xet };
}
test("mọi cột trỏ tới một loại đã khai: thuộc riêng, bỏ con trỏ, chặn, hoặc giữ kèm lý do", () => {
  const { thieu, xet } = quetThieu(db);
  assert.ok(xet > 140, `chống bài rỗng: ${xet}`);
  assert.deepEqual(thieu, [], "thêm vào scripts/xoa-han/khai.mjs (rieng / boTro / chan / giu), sinh lại, rồi dựng lại trigger bằng migration MỚI");
});

test("bộ quét thấy bảng giả: khoá ngoại tới tài khoản, cột staff_id trần, cột mã dịch vụ trần; cột «…_by» thì không", () => {
  const gia = new DatabaseSync(":memory:");
  gia.exec("PRAGMA foreign_keys = OFF");
  for (const r of db.prepare("SELECT sql FROM sqlite_master WHERE type = 'table' AND sql IS NOT NULL AND name NOT LIKE 'sqlite_%'").all() as { sql: string }[]) gia.exec(r.sql);
  gia.exec("CREATE TABLE gia_mot (id TEXT PRIMARY KEY, nguoi TEXT REFERENCES staff(id), assigned_staff_id TEXT, catalog_code TEXT, approved_by TEXT REFERENCES staff(id))");
  assert.deepEqual(quetThieu(gia).thieu.sort(), ["dich_vu: gia_mot.catalog_code", "ho_so: gia_mot.assigned_staff_id", "ho_so: gia_mot.nguoi"]);
});
test("câu xoá khác điều kiện đếm (xoaDk) chỉ ở nhóm đã được bài «so mọi bảng» chứng minh, mỗi nhóm một lý do", () => {
  const LY_DO: Record<string, string> = {
    "giay_to_nguoi.pty_attachment": "dòng nối đã xoá trước nên không đếm lại được; khoá theo tệp vừa xếp hàng chờ", "giay_to_to_chuc.pty_attachment": "như trên",
  };
  const la: string[] = [];
  for (const [loai, k] of Object.entries(KHAI) as [string, any][]) for (const r of k.rieng) {
    if (!r[3]?.xoaDk || `${loai}.${r[1]}` in LY_DO) continue;
    if (loai === "ho_so" && r[2] === "staff_id IN (SELECT a.id FROM v_stf_staff_label a WHERE a.party_id {x})" && r[3].xoaDk === "staff_id IN (SELECT a.staff_id FROM v_stf_purge_account a)") continue; // cùng tập: tài khoản của hồ sơ có vé
    la.push(`${loai}.${r[1]}`);
  }
  assert.deepEqual(la, [], "thêm mồi vào src/xoa-han-loai.test.ts chứng minh tập mất = tập đếm rồi mới ghi vào LY_DO");
});
