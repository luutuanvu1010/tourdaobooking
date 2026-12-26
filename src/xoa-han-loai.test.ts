// «XOÁ HẲN» TỪNG LOẠI (ADR-0291) qua ROUTE THẬT, cả 16 loại của khai.mjs: mỗi bảng khai «thuộc riêng» đều có dòng rồi mất sạch, dòng của bản ghi khác nguyên vẹn, dòng gốc chỉ còn mã, sổ xoá, nhật ký;
// mỗi cột khai «chặn» đều chặn thật. Dữ liệu dựng thẳng bằng SQL (bỏ trigger lúc CHÈN và CHECK lúc dựng); trigger lúc sửa, xoá và CHECK của dòng gốc giữ nguyên khi lệnh chạy.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { KHAI } from "../scripts/xoa-han/khai.mjs";
import { A, ACC, ADM, B, SUP, setup } from "../tests/audit/xac-nhan-khung.mjs";
import { hashPin } from "./modules/staff/password.ts";
import { LOAI_XOA_HAN } from "./shared/xoa-han-loai.ts";

type W = ReturnType<typeof setup>;
const PIN = "246810", BAM = await hashPin(PIN), AT = "2026-01-02T03:04:05.000Z";
const U = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
/** Hai bản ghi mỗi loại: `a` bị xoá hẳn, `b` là hàng xóm. */
const MA: Record<string, [string, string]> = {
  dich_vu: ["XHDV1", "XHDV2"], nhom_dich_vu: ["XH_NHOM_A", "XH_NHOM_B"], dac_diem: ["XH_DD_A", "XH_DD_B"], muc: [U(1), U(2)], cap: ["XH_CAP_A", "XH_CAP_B"], loai_doi_tac: ["XH_VAI_A", "XH_VAI_B"],
  ho_so: [U(11), U(12)], giay_to_nguoi: [U(21), U(22)], giay_to_to_chuc: [U(31), U(32)], phieu_dang_ky: ["DK_AAAAAAAA", "DK_BBBBBBBB"], xe: [U(41), U(42)], giay_to_xe: [U(51), U(52)], dia_diem: [U(61), U(62)],
  khu_vuc: ["XH_KV_A", "XH_KV_B"], diem_den: ["DD_XHAAAAAA", "DD_XHBBBBBB"], chuyen_xe: [U(71), U(72)],
};
const GOC_GIA_TRI: Record<string, (ma: string, i: number) => Record<string, unknown>> = {
  dich_vu: (code) => ({ code, name: "Tên bí mật", unit: "Khách", price_adult: 100000, first_seen_at: AT }),
  nhom_dich_vu: (code) => ({ code, name: "Tên bí mật", sort_order: 1, active: 0 }),
  dac_diem: (code) => ({ code, name: "Tên bí mật", sort_order: 1, active: 0 }),
  muc: (id) => ({ id, target_role_code: "TRAVEL_AGENCY", scope: "ALL", kind: "RATE", rate_bp: 1234, valid_from_date: "2026-01-01", valid_to_date: "2026-01-31", note: "Tên bí mật" }),
  cap: (code) => ({ code, name: "Tên bí mật", name_key: `ten-${code}`, active: 0 }),
  loai_doi_tac: (code) => ({ code, name: "Tên bí mật", active: 0, role_group: "OTHER", is_partner_label: 1 }),
  ho_so: (id) => ({ id, party_kind: "PERSON", display_name: "Tên bí mật", active: 0 }),
  giay_to_nguoi: (id, i) => ({ id, party_id: U(91), document_type_code: "CCCD", document_number: `07920000000${i}`, number_key: `07920000000${i}`, issued_place: "Tên bí mật", voided_at: AT }),
  giay_to_to_chuc: (id, i) => ({ id, party_id: U(92), document_type_code: "GPKD", document_number: `420000000${i}`, number_key: `420000000${i}`, issued_place: "Tên bí mật", voided_at: AT }),
  phieu_dang_ky: (id) => ({ id, kind: "DOI_TAC", status: "TU_CHOI", role_code: "TRAVEL_AGENCY", current_version: 1, reason_code: "KHAC" }),
  xe: (id, i) => ({ id, plate_number: `79A-0000${i}`, plate_key: `79A0000${i}`, name: "Tên bí mật", passenger_capacity: 16, owner_party_id: U(93), status: "retired", valid_from_date: "2026-01-01", valid_to_date: "2026-01-02" }),
  giay_to_xe: (id) => ({ id, vehicle_id: U(94), document_type_code: "DANG_KIEM", document_number: "Tên bí mật", voided_at: AT }),
  dia_diem: (id, i) => ({ id, code: `XH_DIA_DIEM_${i}`, name: "Tên bí mật", location_type_code: "HOTEL", address: "Tên bí mật", active: 0 }),
  khu_vuc: (code) => ({ code, name: "Tên bí mật", active: 0 }),
  diem_den: (code) => ({ code, name: "Tên bí mật", active: 0 }),
  chuyen_xe: (id, i) => ({ id, code: `CX-${i}`, vehicle_id: U(94), carrier_party_id: U(93), service_date: "2026-01-02", planned_start_ms: 1767315600000, planned_end_ms: 1767319200000, earliest_start_ms: 1767315600000, rest_minutes_snapshot: 0, status: "CANCELLED", cancel_reason_code: "HUY_KHAC", last_cmd_id: U(99) }),
};

let soDong = 0;
function chen(w: W, bang: string, gt: Record<string, unknown>): void {
  const cot = w.q(`PRAGMA table_info("${bang}")`) as { name: string; notnull: number; dflt_value: unknown; type: string }[];
  const v: Record<string, unknown> = {};
  for (const c of cot) {
    if (c.name in gt) v[c.name] = gt[c.name];
    else if (["created_at", "updated_at"].includes(c.name)) v[c.name] = AT;
    else if (c.notnull && c.dflt_value === null) v[c.name] = c.type === "INTEGER" ? 1 : /_at$/.test(c.name) ? `2026-01-02T03:04:05.${String(soDong++).padStart(3, "0")}Z` : `x${soDong++}`;
  }
  if (cot.some((c) => c.name === "id") && !("id" in gt)) v.id = `d-${soDong++}`;
  w.sqlite.prepare(`INSERT INTO "${bang}" (${Object.keys(v).join(", ")}) VALUES (${Object.keys(v).map(() => "?").join(", ")})`).run(...(Object.values(v) as any[]));
}
/** Giá trị cột để một dòng thoả điều kiện khai cho mã `ma`: `cột {x}`, `cột = 'CHỮ'`, và `cột IN (SELECT id FROM bảng …)` lấy dòng cha đã chèn. */
function giaTri(w: W, dk: string, ma: string): Record<string, unknown> {
  const gt: Record<string, unknown> = {};
  let goc = dk;
  for (let m; (m = /(\w+(?:\.\w+)?) IN \(SELECT (\S+) FROM (\w+)(?: \w)?(?: WHERE ((?:[^()]|\([^()]*\))*))?\)/.exec(goc)); goc = goc.replace(m[0], "")) {
    const cot = m[1]!.split(".").at(-1)!, where = (m[4] ?? "1").replaceAll("{x}", "= ?1");
    const r = w.sqlite.prepare(`SELECT ${m[2]} AS v FROM ${m[3]}${/\w\.\w/.test(m[2]!) ? ` ${m[2]!.split(".")[0]}` : ""} WHERE ${where}`).get(...(where.includes("?1") ? [ma] : [])) as { v: string } | undefined;
    if (r) gt[cot] = r.v;
  }
  const truocNgoai = goc.split(" OR ")[0]!.split(" AND NOT EXISTS")[0]!;
  for (const m of truocNgoai.matchAll(/(\w+) \{x\}/g)) gt[m[1]!] ??= ma;
  for (const m of truocNgoai.matchAll(/(\w+) = '([A-Z_]+)'/g)) gt[m[1]!] = m[2];
  return gt;
}
function dung(loai: string): W {
  const w = setup();
  w.sqlite.prepare("UPDATE staff SET pin_hash = ?").run(BAM);
  for (const t of w.q("SELECT name, sql FROM sqlite_master WHERE type = 'trigger'") as { name: string; sql: string }[]) if (/\b(BEFORE|AFTER)\s+INSERT\b/.test(t.sql.split(/\bBEGIN\b/)[0]!) && !/^aud_|_xoa_han_/.test(t.name)) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.exec("PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON");
  if (!w.q("SELECT 1 FROM v_pty_owner_company").length) chen(w, "pty_party_role", { party_id: U(93), role_type_code: "OWNER_COMPANY", valid_from_date: "2026-01-01" });
  for (const [id, loaiHs] of [[U(91), "PERSON"], [U(92), "ORGANIZATION"], [U(93), "ORGANIZATION"]] as const) {
    chen(w, "pty_party", { id, party_kind: loaiHs, display_name: `Hàng xóm ${id.slice(-2)}` });
    chen(w, loaiHs === "PERSON" ? "pty_person" : "pty_organization", { party_id: id });
  }
  chen(w, "vc_vehicle", { id: U(94), plate_number: "79A-99999", plate_key: "79A99999", owner_party_id: U(93), status: "active", valid_from_date: "2026-01-01" });
  const k = (KHAI as any)[loai];
  MA[loai]!.forEach((ma, i) => {
    chen(w, k.goc, GOC_GIA_TRI[loai]!(ma, i + 1));
    if (loai === "ho_so") chen(w, "pty_person", { party_id: ma, given_name: "Tên bí mật", birth_date: "1990-01-01" });
    chen(w, k.dau, { [k.cotDau]: ma, deleted_at: AT, deleted_by: SUP, reason: "Thử", ...(loai === "ho_so" ? { nguon: "HO_SO" } : {}), ...(loai === "phieu_dang_ky" ? { identity_id: `id-${ma}` } : {}) });
  });
  return w;
}
const xong = (w: W) => w.sqlite.exec("PRAGMA ignore_check_constraints = OFF; PRAGMA foreign_keys = ON");
/** Chèn một dòng ở mọi bảng thuộc riêng, cha trước con. */
function dungRieng(w: W, loai: string, ma: string): void {
  const k = (KHAI as any)[loai];
  const ds = [...k.rieng].reverse();
  // Ảnh giấy tờ: điều kiện đếm đi qua bảng nối ⇒ chèn ảnh rồi mới chèn dòng nối.
  for (const [, bang, dk] of ds) {
    if (bang === "pty_attachment" && loai !== "ho_so") {
      const id = `anh-${ma}`;
      chen(w, "pty_attachment", { id, party_id: loai === "giay_to_nguoi" ? U(91) : U(92), storage_key: `ho-so/${ma}`, content_kind: "image/jpeg", byte_size: 1 });
      continue;
    }
    if (bang === "pty_attachment_link" && loai !== "ho_so") { chen(w, bang, { attachment_id: `anh-${ma}`, target_kind: loai === "giay_to_nguoi" ? "PERSON_DOCUMENT" : "ORG_DOCUMENT", target_id: ma, created_by: SUP }); continue; }
    chen(w, bang, { ...(bang === "dk_identity" ? { id: `id-${ma}` } : {}), ...(bang === "pty_attachment" || bang === "pty_registration_attachment" ? { storage_key: `ho-so/${ma}` } : {}), ...(bang === "pty_party_relationship" ? { valid_to_date: "2026-01-31" } : {}), ...(bang === "ctl_service_detail" ? { image_key: `dich-vu/${ma}` } : {}), ...(bang === "prc_commission_rule" ? { target_role_code: null, valid_to_date: "2026-01-31" } : {}), ...giaTri(w, dk, ma) });
  }
}
const demRieng = (w: W, loai: string, ma: string): Record<string, number> =>
  Object.fromEntries((KHAI as any)[loai].rieng.map(([, b, dk]: string[]) => [b, Number(w.sqlite.prepare(`SELECT count(*) AS n FROM ${b} WHERE ${dk!.replaceAll("{x}", "= ?1")}`).get(ma)!.n)]));
const goi = (w: W, loai: string, ma: string[], as = SUP, them: Record<string, unknown> = {}) => w.call("POST", "/api/xoa-han", { as, body: { loai, ma, lyDo: "Dọn thử", pin: PIN, xacNhanChungTu: true, ...them } });

test("khai.mjs có đủ mọi loại của giao diện, và ngược lại", () => assert.deepEqual(Object.keys(KHAI).sort(), [...LOAI_XOA_HAN].sort()));

for (const loai of LOAI_XOA_HAN) {
  test(`${loai}: xoá hẳn — mọi dòng thuộc riêng mất, hàng xóm nguyên, dòng gốc chỉ còn mã, sổ xoá, nhật ký, không còn vé`, async () => {
    const w = dung(loai), k = (KHAI as any)[loai], [a, b] = MA[loai]!;
    dungRieng(w, loai, a); dungRieng(w, loai, b);
    xong(w);
    for (const [bang, n] of Object.entries(demRieng(w, loai, a))) assert.ok(n > 0, `chống bài rỗng: ${bang} chưa có dòng của ${a}`);
    const hangXom = demRieng(w, loai, b), gocB = w.q(`SELECT * FROM ${k.goc} WHERE ${k.khoa} = ?`, b);
    const nk = w.q("SELECT * FROM audit_log ORDER BY rowid");
    const r = await goi(w, loai, [a]);
    assert.equal(r.status, 200, r.text);
    assert.deepEqual(r.json, { daXoa: [a], boQua: [] });
    assert.deepEqual(Object.entries(demRieng(w, loai, a)).filter(([, n]) => n > 0), []);
    assert.deepEqual(demRieng(w, loai, b), hangXom);
    assert.deepEqual(w.q(`SELECT * FROM ${k.goc} WHERE ${k.khoa} = ?`, b), gocB);
    const goc = w.q(`SELECT * FROM ${k.goc} WHERE ${k.khoa} = ?`, a)[0];
    assert.ok(goc.purged_at);
    assert.doesNotMatch(JSON.stringify(goc), /bí mật|0792|4200|79A|1234/);
    if (loai === "ho_so") assert.doesNotMatch(JSON.stringify(w.q("SELECT * FROM pty_person WHERE party_id = ?", a)), /bí mật|1990/);
    assert.equal(w.q("SELECT count(*) AS n FROM aud_purge_ticket")[0].n, 0);
    const so = w.q("SELECT kind, code, purged_by, reason, row_counts FROM aud_purge_log");
    assert.equal(so.length, 1);
    assert.deepEqual([so[0].kind, so[0].code, so[0].purged_by, so[0].reason], [loai, a, SUP, "Dọn thử"]);
    assert.deepEqual(w.q("SELECT * FROM audit_log ORDER BY rowid").slice(0, nk.length), nk);
    assert.equal(w.q("SELECT count(*) AS n FROM audit_log WHERE action = 'data_purged'")[0].n, 1);
    if (k.rieng.some((x: any[]) => x[3]?.tep)) assert.equal(w.q("SELECT count(*) AS n FROM aud_purge_file")[0].n, 1, "ảnh vào hàng chờ gỡ");
    // Xoá hẳn lần hai, khôi phục, sửa: đều bị chặn.
    assert.match((await goi(w, loai, [a])).json.boQua[0].lyDo, /không còn trong dữ liệu đã xoá/);
    assert.throws(() => w.sqlite.exec(`UPDATE ${k.dau} SET restored_at = 'x', restored_by = 'x', restore_reason = 'x' WHERE ${k.cotDau} = '${a}'`), /xoa_han_khong_khoi_phuc|thung_rac/);
    assert.throws(() => w.sqlite.exec(`UPDATE ${k.goc} SET purged_at = NULL WHERE ${k.khoa} = '${a}'`), /da_xoa|xoa_han|lc06|voided|close|append_only/);
  });
  for (const [mod, bang, khoa, dk] of (KHAI as any)[loai].chan as string[][]) {
    test(`${loai}: còn ${bang} (${khoa}) thì từ chối, không dòng nào mất`, async () => {
      const w = dung(loai), k = (KHAI as any)[loai], [a, b] = MA[loai]!;
      if (/prc_transfer_fee_rule/.test(dk!)) chen(w, "prc_transfer_fee_rule", { valid_from_date: "2026-01-01" });
      if (/v_prc_commission_rule/.test(dk!)) chen(w, "prc_commission_rule", { id: "muc-x", target_role_code: null, [/target_\w+/.exec(dk!)![0]]: a, valid_from_date: "2026-01-01" });
      if (/v_ord_leg_key/.test(dk!)) chen(w, "ord_transfer_leg", { order_id: "x" });
      if (bang === "dk_policy") w.sqlite.exec(`DROP TRIGGER IF EXISTS dk_policy_append_only`);
      if (bang === "dk_policy") chen(w, bang, { open_role_codes: `TRAVEL_AGENCY,${a}`, valid_from_at: "2999-01-01", phieu_required_items: "[]", form_required_fields: "[]" });
      else chen(w, bang!, { ...(bang === k.goc ? { ...GOC_GIA_TRI[loai]!(b, 9), id: "nguoi-khac" } : {}), ...giaTri(w, dk!, a) });
      xong(w);
      const xem = await w.call("POST", "/api/xoa-han/xem-truoc", { as: SUP, body: { loai, ma: [a] } });
      assert.equal(xem.status, 200, xem.text);
      assert.match(String(xem.json.muc[0].vuong), /^Chưa xoá hẳn được/, `${mod}.${bang}`);
      const r = await goi(w, loai, [a]);
      assert.deepEqual([r.json.daXoa, r.json.boQua.length], [[], 1], r.text);
      assert.equal(w.q(`SELECT purged_at FROM ${k.goc} WHERE ${k.khoa} = ?`, a)[0].purged_at, null);
      assert.equal(w.q("SELECT count(*) AS n FROM aud_purge_log")[0].n, 0);
    });
  }
}

test("quyền, PIN, lý do: chỉ Quản trị hệ thống và Quản trị; sai PIN hay thiếu lý do thì không dòng nào mất", async () => {
  const w = dung("dac_diem"), a = MA.dac_diem![0];
  xong(w);
  for (const as of [ACC, A, B]) { const r = await goi(w, "dac_diem", [a], as); assert.ok([401, 403].includes(r.status), `${as}: ${r.status}`); }
  assert.equal((await goi(w, "dac_diem", [a], SUP, { pin: "000000" })).status, 401);
  assert.equal((await goi(w, "dac_diem", [a], SUP, { lyDo: "" })).status, 400);
  assert.equal((await goi(w, "tai_khoan", [a])).status, 400, "tài khoản không có đường xoá hẳn");
  assert.equal(w.q("SELECT count(*) AS n FROM aud_purge_log")[0].n, 0);
  const r = await goi(w, "dac_diem", [a], ADM);
  assert.deepEqual(r.json?.daXoa, [a], r.text);
});
