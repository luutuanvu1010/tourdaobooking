// ADR-0250 Đ1 (kế hoạch bản 3, Task 8): loại đối tác «Khách lẻ» (`LD_MUA_MOI`, gieo ở migration 0208) đổi tên được; KHÔNG tắt được, KHÔNG đưa vào Thùng rác được (máy chủ 409,
// vì tắt nó thì mọi đơn của người mua mới bị giữ); không vào danh sách vai mở đăng ký công khai. Màn Cấp độ đại lý (`GET /api/pricing/muc-ta`) trả `nhacNguoiMuaMoi` khi loại này
// chưa gán cấp, hoặc cấp của nó chưa có mức «mọi dịch vụ» đang hiệu lực (cùng điều kiện với luật kiểm dữ liệu R-PRC-MM1). Route thật qua khung thử.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";
import { LOAI_NGUOI_MUA_MOI } from "../../shared/roles.ts";

const KT = "44444444-4444-4444-8444-444444444444";
const SA = "33333333-3333-4333-8333-333333333333";
type W = ReturnType<typeof world>;

function setup(): W {
  const w = world();
  seedStaff(w.sqlite, { id: KT, phone: "0900000005", name: "Lan Kế Toán", perms: ["ACCOUNTING"] });
  seedStaff(w.sqlite, { id: SA, phone: "0900000003", name: "Chủ", perms: ["SUPER_ADMIN", "DATA_TRASH"] });
  return w;
}
const dangBat = (w: W) => w.q("SELECT t.active AS t, b.active AS b FROM pty_role_type t JOIN prc_beneficiary_role b ON b.role_type_code = t.code WHERE t.code = ?", LOAI_NGUOI_MUA_MOI)[0];

test("tắt loại «Khách lẻ» ⇒ 409, loại và dòng được hưởng vẫn bật, không nhật ký", async () => {
  const w = setup();
  const r = await w.call("POST", `/api/pricing/loai-doi-tac/${LOAI_NGUOI_MUA_MOI}/tat`, { as: KT });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "loai_co_san");
  assert.deepEqual({ ...dangBat(w) }, { t: 1, b: 1 });
  assert.equal(Number(w.q("SELECT count(*) AS c FROM audit_log WHERE action = 'prc_partner_type_off'")[0].c), 0);
});

test("đưa loại «Khách lẻ» vào Thùng rác ⇒ 409 (kể cả khi loại đã bị tắt bằng SQL), không dòng Thùng rác nào", async () => {
  const w = setup();
  w.sqlite.prepare("UPDATE pty_role_type SET active = 0 WHERE code = ?").run(LOAI_NGUOI_MUA_MOI);
  w.sqlite.prepare("UPDATE prc_beneficiary_role SET active = 0 WHERE role_type_code = ?").run(LOAI_NGUOI_MUA_MOI);
  const r = await w.call("POST", `/api/pricing/loai-doi-tac/${LOAI_NGUOI_MUA_MOI}/xoa`, { as: SA, body: {} });
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "loai_co_san");
  assert.equal(Number(w.q("SELECT count(*) AS c FROM audit_log WHERE action = 'prc_partner_type_trashed'")[0].c), 0);
});

test("đổi tên loại «Khách lẻ» ⇒ 200, tên mới; đối chứng: loại tự thêm vẫn tắt được (luật chỉ trúng đúng mã này)", async () => {
  const w = setup();
  const ds = (await w.call("GET", "/api/pricing/loai-doi-tac", { as: KT })).json.loai as { code: string; updatedAt: string | null }[];
  const hienTai = ds.find((l) => l.code === LOAI_NGUOI_MUA_MOI)!;
  const r = await w.call("PATCH", `/api/pricing/loai-doi-tac/${LOAI_NGUOI_MUA_MOI}`, { as: KT, body: { ten: "Khách mua trực tiếp", updatedAt: hienTai.updatedAt } });
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.loai.ten, "Khách mua trực tiếp");
  const them = await w.call("POST", "/api/pricing/loai-doi-tac", { as: KT, body: { ten: "Nhân viên spa" } });
  assert.equal(them.status, 201, them.text);
  assert.equal((await w.call("POST", `/api/pricing/loai-doi-tac/${them.json.loai.code}/tat`, { as: KT })).status, 200);
});

test("màn Cấp độ đại lý: nhacNguoiMuaMoi true khi «Khách lẻ» chưa gán cấp; false sau khi gán cấp có mức «mọi dịch vụ»", async () => {
  const w = setup();
  const truoc = await w.call("GET", "/api/pricing/muc-ta", { as: KT });
  assert.equal(truoc.status, 200, truoc.text);
  assert.equal(truoc.json.nhacNguoiMuaMoi, true);
  // Cùng ba ca với bài R-PRC-MM1 (src/audit-invariants.test.ts): có cấp mà chỉ có mức theo một dịch vụ ⇒ vẫn nhắc.
  const AT = "2020-01-01T00:00:00.000Z";
  w.sqlite.prepare("INSERT INTO prc_rate_tier (code, name, name_key, created_at, updated_at) VALUES ('MT_THU', 'Cấp thử', 'cap thu', ?, ?)").run(AT, AT);
  w.sqlite.prepare("INSERT INTO prc_role_tier (id, role_type_code, tier_code, valid_from_date, created_at, updated_at) VALUES ('g-thu', ?, 'MT_THU', '2020-01-01', ?, ?)").run(LOAI_NGUOI_MUA_MOI, AT, AT);
  w.sqlite.prepare("INSERT INTO prc_commission_rule (id, target_tier_code, scope, catalog_code, kind, rate_bp, valid_from_date, created_at, updated_at) VALUES ('m-dv', 'MT_THU', 'SERVICE', 'ZH1', 'RATE', 500, '2020-01-01', ?, ?)").run(AT, AT);
  assert.equal((await w.call("GET", "/api/pricing/muc-ta", { as: KT })).json.nhacNguoiMuaMoi, true, "mức theo một dịch vụ không đủ");
  w.sqlite.prepare("INSERT INTO prc_commission_rule (id, target_tier_code, scope, kind, rate_bp, valid_from_date, created_at, updated_at) VALUES ('m-all', 'MT_THU', 'ALL', 'RATE', 0, '2020-01-01', ?, ?)").run(AT, AT);
  const sau = await w.call("GET", "/api/pricing/muc-ta", { as: KT });
  assert.equal(sau.json.nhacNguoiMuaMoi, false);
});
