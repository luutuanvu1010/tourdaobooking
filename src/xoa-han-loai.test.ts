// «XOÁ HẲN» TỪNG LOẠI (ADR-0291) qua ROUTE THẬT, cả 16 loại của khai.mjs: mỗi bảng khai «thuộc riêng» đều có dòng rồi mất sạch, dòng của bản ghi khác nguyên vẹn, dòng gốc chỉ còn mã, sổ xoá, nhật ký;
// mỗi cột khai «chặn» đều chặn thật. Dữ liệu dựng thẳng bằng SQL (bỏ trigger lúc CHÈN và CHECK lúc dựng); trigger lúc sửa, xoá và CHECK của dòng gốc giữ nguyên khi lệnh chạy.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { KHAI } from "../scripts/xoa-han/khai.mjs";
import { A, ACC, ADM, B, SUP, setup } from "../tests/audit/xac-nhan-khung.mjs";
import { anhMoiBang, lechKhai, tapDaKhai } from "../scripts/xoa-han/so-bang.mjs";
import { doNhatKyHang } from "../tests/audit/nhat-ky-hang.mjs";
import { CHECKS, demViPham } from "../scripts/audit-checks.mjs";
import { hashPin } from "./modules/staff/password.ts";
import { LOAI_XOA_HAN, cauConDung, XOA_HAN_NGUOI_CO_TAI_KHOAN } from "./shared/xoa-han-loai.ts";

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
/** Phần của hồ sơ người CÓ TÀI KHOẢN: chỉ có dòng khi hồ sơ có tài khoản — thử riêng ở cuối tệp (trạng thái mở). */
const cuaTaiKhoan = (dk: string): boolean => /v_stf_staff_label/.test(dk);
const riengCua = (loai: string, coTk = false): any[][] => (KHAI as any)[loai].rieng.filter((r: any[]) => coTk || !cuaTaiKhoan(r[2]));
function dung(loai: string, tuyChon = {}): W {
  const w = setup(tuyChon);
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
function dungRieng(w: W, loai: string, ma: string, coTk = false): void {
  const ds = [...riengCua(loai, coTk)].reverse();
  // Ảnh giấy tờ: điều kiện đếm đi qua bảng nối ⇒ chèn ảnh rồi mới chèn dòng nối.
  for (const [, bang, dk] of ds) {
    if (bang === "pty_attachment" && loai !== "ho_so") {
      const id = `anh-${ma}`;
      chen(w, "pty_attachment", { id, party_id: loai === "giay_to_nguoi" ? U(91) : U(92), storage_key: `ho-so/${ma}`, content_kind: "image/jpeg", byte_size: 1 });
      continue;
    }
    if (bang === "pty_attachment_link" && loai !== "ho_so") { chen(w, bang, { attachment_id: `anh-${ma}`, target_kind: loai === "giay_to_nguoi" ? "PERSON_DOCUMENT" : "ORG_DOCUMENT", target_id: ma, created_by: SUP }); continue; }
    chen(w, bang, { ...(bang === "dk_identity" ? { id: `id-${ma}` } : {}), ...(bang === "pty_attachment" || bang === "pty_registration_attachment" ? { storage_key: `ho-so/${ma}` } : {}), ...(bang === "pty_party_relationship" ? { valid_to_date: "2026-01-31" } : {}), ...(bang === "pty_party_role" ? { valid_to_date: "2026-01-31" } : {}), ...(bang === "stf_permission" ? { valid_to_at: AT } : {}), ...(bang === "catalog_override" ? { hidden: 1 } : {}), ...(bang === "prc_beneficiary_role" ? { active: 0 } : {}), ...(bang === "ctl_service_detail" ? { image_key: `dich-vu/${ma}` } : {}), ...(bang === "prc_commission_rule" ? { target_role_code: null, valid_to_date: "2026-01-31" } : {}), ...giaTri(w, dk, ma) });
  }
}
/** Số vi phạm của mọi kiểm dữ liệu (cả mức cảnh báo): sau khi xoá hẳn không kiểm nào được TĂNG — dòng rỗng không sinh cảnh báo giả (bài học 91 cảnh báo của 3.121). */
const soatHet = (w: W): Record<string, number> => Object.fromEntries((CHECKS as any[]).map((c) => [c.code + "|" + c.what, demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all())]));
const demRieng = (w: W, loai: string, ma: string, coTk = false): Record<string, number> =>
  Object.fromEntries(riengCua(loai, coTk).map(([, b, dk]: string[]) => [b, Number(w.sqlite.prepare(`SELECT count(*) AS n FROM ${b} WHERE ${dk!.replaceAll("{x}", "= ?1")}`).get(ma)!.n)]));
const goi = (w: W, loai: string, ma: string[], as = SUP, them: Record<string, unknown> = {}) => w.call("POST", "/api/xoa-han", { as, body: { loai, ma, lyDo: "Dọn thử", pin: PIN, xacNhanChungTu: true, ...them } });

test("khai.mjs có đủ mọi loại của giao diện, và ngược lại", () => assert.deepEqual(Object.keys(KHAI).sort(), [...LOAI_XOA_HAN].sort()));

for (const loai of LOAI_XOA_HAN) {
  test(`${loai}: xoá hẳn — mọi dòng thuộc riêng mất, hàng xóm nguyên, dòng gốc chỉ còn mã, sổ xoá, nhật ký, không còn vé`, async () => {
    const w = dung(loai), k = (KHAI as any)[loai], [a, b] = MA[loai]!;
    dungRieng(w, loai, a); dungRieng(w, loai, b);
    if (/^giay_to_(nguoi|to_chuc)$/.test(loai)) {
      // Mồi cùng hồ sơ: ảnh đang tải lên chưa nối, và ảnh nối cả giấy tờ này lẫn giấy tờ khác ⇒ đều phải ở lại.
      const chu = loai === "giay_to_nguoi" ? U(91) : U(92), kieu = loai === "giay_to_nguoi" ? "PERSON_DOCUMENT" : "ORG_DOCUMENT";
      for (const id of ["anh-chua-noi", "anh-noi-hai"]) chen(w, "pty_attachment", { id, party_id: chu, storage_key: `ho-so/${id}`, content_kind: "image/jpeg" });
      for (const t of [a, U(29)]) chen(w, "pty_attachment_link", { attachment_id: "anh-noi-hai", target_kind: kieu, target_id: t, created_by: SUP });
    }
    xong(w);
    await w.call("POST", "/api/xoa-han/xem-truoc", { as: SUP, body: { loai, ma: [a] } }); // đăng nhập trước để phiên của người bấm có sẵn trong ảnh
    const khaiA = tapDaKhai(w.sqlite, loai, a), anhTruoc = anhMoiBang(w.sqlite);
    for (const [bang, n] of Object.entries(demRieng(w, loai, a))) assert.ok(n > 0, `chống bài rỗng: ${bang} chưa có dòng của ${a}`);
    const hangXom = demRieng(w, loai, b), gocB = w.q(`SELECT * FROM ${k.goc} WHERE ${k.khoa} = ?`, b);
    const nk = w.q("SELECT * FROM audit_log ORDER BY rowid");
    const truoc = soatHet(w);
    if (process.env.XEM) console.log(loai, JSON.stringify(Object.entries(truoc).filter(([, n]) => n > 0).map(([c, n]) => `${c.split("|")[0]}:${n}`)));
    const r = await goi(w, loai, [a]);
    assert.equal(r.status, 200, r.text);
    assert.deepEqual(r.json, { daXoa: [a], boQua: [] });
    assert.deepEqual(lechKhai(anhTruoc, anhMoiBang(w.sqlite), khaiA), [], "tập dòng mất thật phải đúng bằng tập đã khai, ở MỌI bảng");
    const mat = [...khaiA.mat.values()].reduce((n, x) => n + x.size, 0);
    assert.equal(Object.values(JSON.parse(w.q("SELECT row_counts FROM aud_purge_log")[0].row_counts) as Record<string, number>).reduce((n, x) => n + x, 0), mat, "sổ xoá đếm đúng số dòng đã mất");
    assert.deepEqual(Object.entries(demRieng(w, loai, a)).filter(([, n]) => n > 0), []);
    assert.deepEqual(demRieng(w, loai, b), hangXom);
    assert.deepEqual(w.q(`SELECT * FROM ${k.goc} WHERE ${k.khoa} = ?`, b), gocB);
    const goc = w.q(`SELECT * FROM ${k.goc} WHERE ${k.khoa} = ?`, a)[0];
    assert.ok(goc.purged_at);
    assert.doesNotMatch(JSON.stringify(goc), /bí mật|0792|4200|79A|1234/);
    if (loai === "ho_so") assert.doesNotMatch(JSON.stringify(w.q("SELECT * FROM pty_person WHERE party_id = ?", a)), /bí mật|1990/);
    assert.deepEqual(Object.entries(soatHet(w)).filter(([c, n]) => n > truoc[c]!).map(([c, n]) => `${c}: ${truoc[c]} → ${n}`), [], "kiểm dữ liệu không được xấu đi");
    assert.equal(w.q("SELECT count(*) AS n FROM aud_purge_ticket")[0].n, 0);
    const so = w.q("SELECT kind, code, purged_by, reason, row_counts FROM aud_purge_log");
    assert.equal(so.length, 1);
    assert.deepEqual([so[0].kind, so[0].code, so[0].purged_by, so[0].reason], [loai, a, SUP, "Dọn thử"]);
    assert.deepEqual(w.q("SELECT * FROM audit_log ORDER BY rowid").slice(0, nk.length), nk);
    assert.equal(w.q("SELECT count(*) AS n FROM audit_log WHERE action = 'data_purged'")[0].n, 1);
    if (k.rieng.some((x: any[]) => x[3]?.tep)) assert.equal(w.q("SELECT count(*) AS n FROM aud_purge_file")[0].n, 1, "ảnh vào hàng chờ gỡ");
    if (k.rieng.some((x: any[]) => x[3]?.tep)) assert.deepEqual(doNhatKyHang(w.sqlite, ["aud_purge_file.storage_key"]).lo, [], "khoá tệp không vào nhật ký");
    // Xoá hẳn lần hai, khôi phục, sửa: đều bị chặn.
    assert.match((await goi(w, loai, [a])).json.boQua[0].lyDo, /không còn trong dữ liệu đã xoá/);
    assert.throws(() => w.sqlite.exec(`UPDATE ${k.dau} SET restored_at = 'x', restored_by = 'x', restore_reason = 'x' WHERE ${k.cotDau} = '${a}'`), /xoa_han_khong_khoi_phuc|thung_rac/);
    assert.throws(() => w.sqlite.exec(`UPDATE ${k.goc} SET purged_at = NULL WHERE ${k.khoa} = '${a}'`), /da_xoa|xoa_han|lc06|voided|close|append_only/);
  });
  for (const [mod, bang, khoa, dk] of (KHAI as any)[loai].chan as string[][]) {
    if (cuaTaiKhoan(dk!) || /\bstaff\b/.test(`${bang} ${dk}`)) continue; // cần tài khoản: thử ở cuối tệp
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
      assert.match(String(xem.json.muc[0].vuong), /chưa xoá hẳn được/i, `${mod}.${bang}`);
      const r = await goi(w, loai, [a]);
      assert.deepEqual([r.json.daXoa, r.json.boQua.length], [[], 1], r.text);
      assert.equal(w.q(`SELECT purged_at FROM ${k.goc} WHERE ${k.khoa} = ?`, a)[0].purged_at, null);
      assert.equal(w.q("SELECT count(*) AS n FROM aud_purge_log")[0].n, 0);
    });
  }
}

test("có đơn vừa trỏ tới SAU lúc xét, TRƯỚC lúc ghi ⇒ câu gác trong lô làm cả lô lui; dòng thuộc riêng thêm vào lúc đó cũng vậy", async () => {
  for (const chenVao of ["order_service", "ctl_sales_pause"]) {
    const w = dung("dich_vu"), a = MA.dich_vu![0];
    dungRieng(w, "dich_vu", a);
    xong(w);
    const goc = w.env.DB.batch.bind(w.env.DB);
    let chua = true;
    w.env.DB.batch = async (ds: any[]) => {
      if (chua && ds.some((d) => /aud_purge_ticket/.test(d.sql))) {
        chua = false;
        w.sqlite.exec("PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON");
        chen(w, chenVao, { catalog_code: a, ...(chenVao === "ctl_sales_pause" ? { scope: "SERVICE" } : {}) });
        xong(w);
      }
      return goc(ds);
    };
    const r = await goi(w, "dich_vu", [a]);
    assert.equal(chua, false, "chống bài rỗng: đã chen");
    assert.deepEqual([r.json.daXoa, r.json.boQua.length], [[], 1], `${chenVao}: ${r.text}`);
    assert.equal(w.q("SELECT purged_at FROM catalog_item WHERE code = ?", a)[0].purged_at, null);
    assert.equal(w.q("SELECT count(*) AS n FROM aud_purge_ticket")[0].n, 0);
  }
});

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

// ---- Hồ sơ của người CÓ TÀI KHOẢN (Hiến chương 4.5, 5.5 mới; chủ duyệt câu chữ 26/12/2026): thử cả hai trạng thái của hằng số. ----
const TK = U(81);
function dungNguoi(mo: boolean | undefined, them: (w: W) => void = () => {}): W {
  const w = dung("ho_so", { moXoaHanNguoi: mo }), a = MA.ho_so![0];
  chen(w, "staff", { id: TK, full_name: "", phone: "0909999999", pin_hash: "bam-pin-cu", role: "sales", active: 0, party_id: a, login_email: "bimat@example.com" });
  chen(w, "stf_staff_trash", { staff_id: TK, deleted_at: AT, deleted_by: SUP });
  dungRieng(w, "ho_so", a, true);
  chen(w, "pty_party_role", { party_id: a, role_type_code: "STAFF", valid_from_date: "2026-01-01", valid_to_date: "2026-01-31" });
  // Hàng xóm cũng có tài khoản với đủ mọi loại dòng: không dòng nào của họ được mất.
  chen(w, "staff", { id: U(82), full_name: "", phone: "0909999998", pin_hash: "x", role: "sales", active: 0, party_id: MA.ho_so![1] });
  dungRieng(w, "ho_so", MA.ho_so![1], true); // người thật luôn có vai: xoá hẳn xong không được thành «nhân sự không có vai»
  w.sqlite.prepare("UPDATE aut_session SET ended_at = ?, end_reason = 'ngung' WHERE staff_id = ?").run(AT, TK);
  chen(w, "audit_log", { id: "nk-cu", staff_id: TK, action: "confirmed" });
  them(w);
  xong(w);
  return w;
}
test("người có tài khoản, trạng thái ĐÓNG: từ chối, không dòng nào mất, dù mọi thứ khác đã đủ", async () => {
  const w = dungNguoi(false), a = MA.ho_so![0], truoc = demRieng(w, "ho_so", a, true);
  const r = await goi(w, "ho_so", [a]);
  assert.match(r.json.boQua[0].lyDo, /đã có tài khoản, nhật ký còn cần/);
  assert.deepEqual(demRieng(w, "ho_so", a, true), truoc);
  assert.equal(w.q("SELECT phone FROM staff WHERE id = ?", TK)[0].phone, "0909999999");
});
test("mã chạy thật theo hằng số: chủ đã duyệt nên đang MỞ, không tiêm gì vẫn xoá hẳn được", async () => {
  assert.equal(XOA_HAN_NGUOI_CO_TAI_KHOAN, true);
  const w = dungNguoi(undefined), a = MA.ho_so![0];
  assert.deepEqual((await goi(w, "ho_so", [a])).json, { daXoa: [a], boQua: [] });
});
test("người có tài khoản, trạng thái MỞ: hồ sơ và tài khoản ghi rỗng cùng lô, mọi thông tin đăng nhập mất, nhật ký giữ mã và hiện nhãn chung, không khôi phục được", async () => {
  const w = dungNguoi(true), a = MA.ho_so![0];
  for (const [b, n] of Object.entries(demRieng(w, "ho_so", a, true))) assert.ok(n > 0, `chống bài rỗng: ${b}`);
  const xem = await w.call("POST", "/api/xoa-han/xem-truoc", { as: SUP, body: { loai: "ho_so", ma: [a] } });
  assert.deepEqual(xem.json.muc, [{ ma: a, coTien: false, vuong: null, matTenNhatKy: true }], "hộp xác nhận phải báo trước");
  const truoc = soatHet(w), khaiA = tapDaKhai(w.sqlite, "ho_so", a), anhTruoc = anhMoiBang(w.sqlite);
  const r = await goi(w, "ho_so", [a]);
  assert.deepEqual(r.json, { daXoa: [a], boQua: [] }, r.text);
  assert.deepEqual(lechKhai(anhTruoc, anhMoiBang(w.sqlite), khaiA), []);
  assert.deepEqual(Object.entries(demRieng(w, "ho_so", a, true)).filter(([, n]) => n > 0), []);
  const tk = w.q("SELECT * FROM staff WHERE id = ?", TK)[0];
  assert.ok(tk.purged_at && tk.active === 0);
  assert.doesNotMatch(JSON.stringify(tk), /0909999999|bam-pin-cu|bimat/);
  assert.equal(w.q("SELECT staff_id FROM audit_log WHERE id = 'nk-cu'")[0].staff_id, TK, "nhật ký giữ mã người");
  assert.equal(w.q("SELECT label FROM v_stf_staff_label WHERE id = ?", TK)[0].label, "Người dùng đã xoá");
  assert.deepEqual(Object.entries(soatHet(w)).filter(([c, n]) => n > truoc[c]!).map(([c]) => c), []);
  for (const s of [`UPDATE staff SET active = 1 WHERE id = '${TK}'`, `UPDATE staff SET phone = '0909999999' WHERE id = '${TK}'`]) assert.throws(() => w.sqlite.exec(s), /da_xoa/);
  assert.throws(() => w.sqlite.exec(`UPDATE stf_staff_trash SET restored_at = 'x', restored_by = 'x', restore_reason = 'x' WHERE staff_id = '${TK}'`), /xoa_han_khong_khoi_phuc|thung_rac/);
});
const CHO_TK: [string, RegExp, (w: W) => void][] = [
  ["tài khoản còn hoạt động", /tài khoản chưa ngưng/, (w) => w.sqlite.exec(`DROP TRIGGER xoa_tk_khong_mo_lai; UPDATE staff SET active = 1 WHERE id = '${TK}'`)],
  ["tài khoản ngưng mà chưa «Xoá»", /tài khoản chưa ngưng/, (w) => w.sqlite.exec(`DROP TRIGGER IF EXISTS xoa_tk_trash_no_delete; DELETE FROM stf_staff_trash WHERE staff_id = '${TK}'`)],
  ["còn phiên đăng nhập", /còn máy đang đăng nhập/, (w) => chen(w, "aut_session", { staff_id: TK, method: "PIN", single: 0 })],
  ["còn vai hồ sơ đang mở", /còn 1 vai trò đang mở/, (w) => chen(w, "pty_party_role", { party_id: MA.ho_so![0], role_type_code: "SALES", valid_from_date: "2026-01-01" })],
  ["còn quyền tài khoản đang mở", /còn 1 quyền đang mở/, (w) => chen(w, "stf_permission", { staff_id: TK, permission_type_code: "SALES" })],
  ["tài khoản gốc", /tài khoản gốc/, (w) => chen(w, "stf_tai_khoan_goc", { staff_id: TK, valid_from_at: "2999-01-01T00:00:00.000Z" })],
  ["Quản trị hệ thống cuối cùng", /Quản trị hệ thống cuối cùng/, (w) => w.sqlite.exec("UPDATE stf_permission SET valid_to_at = valid_from_at WHERE permission_type_code = 'SUPER_ADMIN'")],
  ["hồ sơ công ty chủ", /công ty chủ/, (w) => chen(w, "pty_party_role", { party_id: MA.ho_so![0], role_type_code: "OWNER_COMPANY", valid_from_date: "2026-01-01" })],
  ["người lập một đơn còn đó", /Còn 1 đơn đang đứng tên/, (w) => chen(w, "orders", { staff_id: TK })],
  ["người thu tiền ở lần thu còn sống", /sổ tiền/, (w) => chen(w, "bil_payment_receipt", { collector_party_id: MA.ho_so![0] })],
  ["phiếu đăng ký sinh ra tài khoản", /phiếu đăng ký/, (w) => chen(w, "dk_registration", { id: "DK_CCCCCCCC", staff_id: TK })],
  ["đơn thành viên gửi lên", /đơn/, (w) => chen(w, "ord_member_submit", { member_staff_id: TK })],
];
for (const [ten, cau, lam] of CHO_TK) test(`người có tài khoản, trạng thái MỞ: ${ten} ⇒ từ chối`, async () => {
  const w = dungNguoi(true, lam), a = MA.ho_so![0];
  const r = await goi(w, "ho_so", [a], ten.startsWith("Quản trị hệ thống") ? ADM : SUP);
  assert.equal(r.status, 200, r.text);
  assert.match(r.json.boQua[0]?.lyDo ?? "", cau);
  assert.equal(w.q("SELECT purged_at FROM pty_party WHERE id = ?", a)[0].purged_at, null);
});
test("người có tài khoản, trạng thái MỞ: không xoá được hồ sơ của chính mình; bản xoá thẳng ở CSDL cũng bị từ chối khi tài khoản còn hoạt động", async () => {
  const w = dung("ho_so", { moXoaHanNguoi: true });
  const cua = w.q("SELECT party_id FROM staff WHERE id = ?", ADM)[0].party_id;
  chen(w, "pty_party_trash", { party_id: cua, nguon: "TAI_KHOAN", deleted_at: AT, deleted_by: SUP });
  xong(w);
  assert.match((await goi(w, "ho_so", [cua], ADM)).json.boQua[0].lyDo, /hồ sơ của chính bạn/);
  w.sqlite.prepare("INSERT INTO aud_purge_ticket (kind, code, created_at, updated_at) VALUES ('ho_so', ?, 'x', 'x')").run(cua);
  assert.throws(() => w.sqlite.prepare("UPDATE staff SET purged_at = 'x' WHERE id = ?").run(ADM), /xoa_han_khong_o_da_xoa/);
});

test("Quản trị đọc được MỌI khối của «Dữ liệu đã xoá» trừ Tài khoản, và không gọi được lệnh khôi phục nào; khối phiếu không mang tên hay liên hệ", async () => {
  const w = dung("phieu_dang_ky"), ma = MA.phieu_dang_ky![0];
  xong(w);
  const DOC = ["orders", "parties", "parties/documents", "catalog", "pricing", "van-chuyen", "locations", "dang-ky"];
  for (const d of DOC) {
    const r = await w.call("GET", `/api/${d}/thung-rac`, { as: ADM });
    assert.equal(r.status, 200, `${d}: ${r.text}`);
    assert.equal((await w.call("GET", `/api/${d}/thung-rac`, { as: A })).status, 403, `Bán hàng, ${d}`);
  }
  assert.equal((await w.call("GET", "/api/staff/thung-rac", { as: ADM })).status, 403);
  const phieu = (await w.call("GET", "/api/dang-ky/thung-rac", { as: ADM })).json.phieu.find((p: any) => p.id === ma);
  assert.deepEqual(Object.keys(phieu).sort(), ["coTaiKhoan", "guiLuc", "id", "lyDo", "nguoiXoa", "tenLoai", "trangThai", "xoaLuc"]);
  const KP = ["orders/x", "parties/x", `parties/${U(91)}/documents/${U(21)}`, "staff/x", "catalog/x", "catalog/groups/x", "catalog/dac-diem/x", "pricing/loai-doi-tac/x", "pricing/muc-ta/x", "pricing/hoa-hong/x", "van-chuyen/xe/x",
    `van-chuyen/xe/${U(94)}/giay-to/x`, "van-chuyen/chuyen/x", "locations/x", "diem-den/x", "location-zones/x", `dang-ky/phieu/${ma}`];
  for (const k of KP) assert.equal((await w.call("POST", `/api/${k}/khoi-phuc`, { as: ADM, body: { lyDo: "Lấy lại" } })).status, 403, k);
});
test("câu từ chối vì còn đơn chỉ nêu chỗ vướng, không xui xoá đơn; vướng cấu hình thì mới chỉ cách gỡ", () => {
  assert.equal(cauConDung("ho_so", { don: 2 }), "Còn 2 đơn đang đứng tên hồ sơ này nên chưa xoá hẳn được.");
  assert.equal(cauConDung("dich_vu", { don: 1, lo_ve: 3 }), "Còn 1 đơn đang dùng dịch vụ này nên chưa xoá hẳn được. Ngoài ra còn 3 lô vé.");
  assert.equal(cauConDung("khu_vuc", { dia_diem: 2 }), "Chưa xoá hẳn được khu vực này: còn 2 địa điểm. Hãy xoá hẳn những mục đó trước.");
  assert.doesNotMatch(cauConDung("chuyen_xe", { khach_cua_don: 1 })!, /Hãy xoá/);
  assert.doesNotMatch(cauConDung("ho_so", { so_tien: 1, phan_cong: 1 })!, /Hãy xoá/);
  assert.equal(cauConDung("xe", {}), null);
});

test("phiếu xoá dữ liệu cá nhân của người có một giấy tờ ĐÃ XOÁ HẲN: thực hiện trọn, dòng giấy tờ xoá hẳn giữ nguyên, số đếm xem trước không tính nó", async () => {
  const w = dung("giay_to_nguoi"), [a, b] = MA.giay_to_nguoi!;
  chen(w, "pty_erasure_request", { id: U(95), party_id: U(91), status: "CHO_XU_LY", created_by: ACC });
  xong(w);
  assert.deepEqual((await goi(w, "giay_to_nguoi", [a])).json.daXoa, [a]);
  const dongA = w.q("SELECT * FROM pty_person_document WHERE id = ?", a);
  const r = await w.call("POST", `/api/parties/phieu-xoa/${U(95)}/thuc-hien`, { as: SUP, body: { xacNhan: true } });
  assert.equal(r.status, 200, r.text);
  assert.equal(w.q("SELECT status FROM pty_erasure_request WHERE id = ?", U(95))[0].status, "DA_THUC_HIEN");
  assert.deepEqual(w.q("SELECT * FROM pty_person_document WHERE id = ?", a), dongA);
  assert.ok(w.q("SELECT erased_at FROM pty_person_document WHERE id = ?", b)[0].erased_at, "giấy tờ còn lại vẫn được ẩn danh");
  const c = (CHECKS as any[]).find((x) => x.code === "R-PTY-18");
  assert.equal(demViPham(c, w.sqlite.prepare(c.sql).all()), 0);
});
test("mục có tiền chen vào giữa lúc xét và lúc đếm ⇒ dừng, không xoá khi người bấm chưa xác nhận chứng từ", async () => {
  const w = dung("chuyen_xe"), a = MA.chuyen_xe![0];
  xong(w);
  const goc = w.env.DB.prepare.bind(w.env.DB);
  let chen1 = true;
  w.env.DB.prepare = (sql: string) => {
    if (chen1 && sql.includes("AS vc_trip_departure_check_item")) { // câu đếm dòng riêng: câu đầu tiên sau lúc xét
      chen1 = false;
      w.sqlite.exec("PRAGMA foreign_keys = OFF; PRAGMA ignore_check_constraints = ON");
      chen(w, "vc_trip_cost_line", { trip_id: a, carrier_party_id: U(93), amount: 700000 });
      xong(w);
    }
    return goc(sql);
  };
  const r = await goi(w, "chuyen_xe", [a], SUP, { xacNhanChungTu: false });
  assert.equal(chen1, false, "chống bài rỗng: đã chen");
  assert.deepEqual([r.json.daXoa, r.json.boQua.length], [[], 1], r.text);
  assert.match(r.json.boQua[0].lyDo, /vừa thay đổi/);
  assert.equal(w.q("SELECT count(*) AS n FROM vc_trip_cost_line WHERE trip_id = ?", a)[0].n, 1);
});
test("số câu gửi cơ sở dữ liệu ở ca xấu nhất (5 người có tài khoản, người sau chỉ xoá được khi người trước đã xoá, xếp ngược) dưới 1.000 mỗi lời gọi", async () => {
  const w = dung("ho_so", { moXoaHanNguoi: true });
  const ds = [1, 2, 3, 4, 5].map((i) => U(200 + i));
  for (const [i, id] of ds.entries()) {
    chen(w, "pty_party", { id, party_kind: "PERSON", display_name: "Người Thử", active: 0, merged_into_id: i < 4 ? ds[i + 1] : null, merged_at: i < 4 ? AT : null });
    chen(w, "pty_person", { party_id: id, given_name: "Người Thử" });
    chen(w, "pty_party_trash", { party_id: id, nguon: "TAI_KHOAN", deleted_at: AT, deleted_by: SUP });
    chen(w, "staff", { id: U(300 + i), full_name: "", phone: `09088888${i}0`, pin_hash: "x", role: "sales", active: 0, party_id: id });
    chen(w, "stf_staff_trash", { staff_id: U(300 + i), deleted_at: AT, deleted_by: SUP });
  }
  xong(w);
  let cau = 0;
  const D = w.env.DB, prep = D.prepare.bind(D), batch = D.batch.bind(D);
  const boc = (s: any): any => new Proxy(s, { get: (o, k) => (k === "bind" ? (...x: any[]) => boc(o.bind(...x)) : ["first", "all", "run", "raw"].includes(String(k)) ? (...x: any[]) => { cau++; return o[k](...x); } : k === "goc" ? o : o[k]) });
  D.prepare = (q: string) => boc(prep(q));
  D.batch = (xs: any[]) => { cau += xs.length; return batch(xs.map((x) => x.goc ?? x)); };
  const r = await goi(w, "ho_so", [...ds].reverse());
  assert.deepEqual([...r.json.daXoa].sort(), [...ds].sort(), r.text);
  console.log(`số câu: ${cau}`);
  assert.ok(cau < 1000, `${cau} câu`);
});
