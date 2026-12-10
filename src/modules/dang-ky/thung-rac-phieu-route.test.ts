// Nút «Xoá» và «Khôi phục» phiếu đăng ký qua route thật (ADR-0264 Đ2; bài kiểm 2, 3, 4, 6 của ADR). Khung thử: tests/audit/harness.mjs (SQLite thật). Mọi giá trị là GIẢ.
// Phiếu gieo bằng SQL tới CHỜ XÁC MINH (khuôn duyet-route.test.ts), rồi đi bước xác minh / duyệt bằng route thật khi bài cần phiếu ĐÃ DUYỆT có tài khoản.
import { test } from "node:test";
import assert from "node:assert/strict";
// @ts-ignore tệp .mjs không có khai kiểu
import { world, seedStaff, SECRET } from "../../../tests/audit/harness.mjs";
// @ts-ignore tệp .mjs không có khai kiểu
import { CHECKS, demViPham } from "../../../scripts/audit-checks.mjs";
import { DK_COOKIE, taoPhienDangKy } from "./phien.ts";

const XM = "44444444-4444-4444-8444-444444444441"; // Quản lý bán hàng — người xác minh, có «Quyền xoá»
const XM_KHONG = "44444444-4444-4444-8444-444444444442"; // Quản lý bán hàng KHÔNG có «Quyền xoá»
const ADM = "33333333-3333-4333-8333-333333333333"; // Quản trị có «Quyền xoá» — người duyệt
const HR = "99999999-9999-4999-8999-999999999999"; // Nhân sự có «Quyền xoá» (ADR-0264 Đ3) — người duyệt
const SUP = "77777777-7777-4777-8777-777777777777";
const BH = "11111111-1111-4111-8111-111111111111";
const AT = "2026-11-10T00:00:00.000Z";
const MUC = ["ROLE", "CALLED", "HO_TEN", "NGAY_SINH", "CCCD"];
let dem = 0;

function setup() {
  const w = world();
  seedStaff(w.sqlite, { id: XM, phone: "0900000005", name: "Quản Lý Bán Hàng", perms: ["SALES_MANAGER", "SALES", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: XM_KHONG, phone: "0900000006", name: "Quản Lý Không Xoá", perms: ["SALES_MANAGER", "SALES"] });
  seedStaff(w.sqlite, { id: ADM, phone: "0900000003", name: "Quản Trị", perms: ["ADMIN", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: HR, phone: "0900000013", name: "Nhân Sự", perms: ["HR", "DATA_TRASH"] });
  seedStaff(w.sqlite, { id: SUP, phone: "0900000007", name: "Chủ", perms: ["SUPER_ADMIN"] });
  seedStaff(w.sqlite, { id: BH, phone: "0900000001", name: "An", perms: ["SALES"] });
  if (w.q("SELECT 1 FROM pty_privacy_policy LIMIT 1").length === 0) {
    w.sqlite.exec(`INSERT INTO pty_privacy_policy (id, version, purposes, body, valid_from_at, created_at, created_by, updated_at, updated_by) VALUES ('pol', 1, 'thử', 'thử', '${AT}', '${AT}', '${SUP}', '${AT}', '${SUP}')`);
  }
  return w;
}

/** Gieo phiếu cá nhân; `trangThai` = DANG_DIEN hoặc CHO_XAC_MINH (đã gửi bản khai 1). Email đăng ký riêng cho mỗi phiếu. */
function phieu(w: any, trangThai: "DANG_DIEN" | "CHO_XAC_MINH" = "CHO_XAC_MINH", dt = "0912 345 678"): string {
  const id = `DK_${"ABCDEFGHIJKLMNOPQRSTUVWXYZ".slice(dem % 18, (dem % 18) + 8)}`;
  dem++;
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES (?, 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', ?, ?)").run(id, AT, AT);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES (?, ?, 'EMAIL', ?, ?, ?, ?)").run(`ident-${id}`, id, emailCua(id), emailCua(id), AT, AT);
  if (trangThai === "DANG_DIEN") return id;
  w.sqlite.prepare(`INSERT INTO dk_submission (id, registration_id, version, family_name, given_name, birth_date, address_value, phone_value, phone_key, document_type_code, document_number, number_key, issued_date, issued_place,
      expiry_date, policy_id, consented_at, created_at, updated_at) VALUES (?, ?, 1, 'Phạm', 'Thử Nghiệm', '1990-05-06', '12 Đường Thử, Nha Trang', ?, ?, 'CCCD', '079 000 000 111', '079000000111', '2021-01-02', 'Cục thử', '2040-01-02', 'pol', ?, ?, ?)`)
    .run(`sub-${id}`, id, dt, dt.replace(/\s/g, ""), AT, AT, AT);
  w.sqlite.prepare("UPDATE dk_registration SET current_version = 1, submitted_at = ? WHERE id = ?").run(AT, id);
  w.sqlite.prepare("UPDATE dk_registration SET status = 'CHO_XAC_MINH' WHERE id = ?").run(id);
  return id;
}
const emailCua = (id: string) => `khach-${id.toLowerCase()}@example.com`;
const reg = (w: any, id: string) => w.q("SELECT * FROM dk_registration WHERE id = ?", id)[0];
const n = (w: any, sql: string, ...a: unknown[]): number => Number(w.q(sql, ...a)[0].n);
const xoa = (w: any, as: string, id: string, body: any = {}) => w.call("POST", `/api/dang-ky/phieu/${id}/xoa`, { as, body });
const khoiPhuc = (w: any, as: string, id: string, lyDo = "khôi phục thử nghiệm") => w.call("POST", `/api/dang-ky/phieu/${id}/khoi-phuc`, { as, body: { lyDo } });
const hangCho = async (w: any, as: string): Promise<string[]> => (await w.call("GET", "/api/dang-ky/hang-cho", { as })).json.phieu.map((p: any) => p.id);
const viPham = (w: any, code: string): number => {
  const c = CHECKS.find((x: any) => x.code === code)!;
  return demViPham(c, w.sqlite.prepare(c.sql.replace(/\s+/g, " ").trim()).all());
};
async function xacMinh(w: any, id: string) {
  for (const m of MUC) {
    const k = await w.call("POST", `/api/dang-ky/phieu/${id}/ket-luan`, { as: XM, body: { phienBan: 1, muc: m, dat: true } });
    assert.equal(k.status, 200, `${m}: ${k.text}`);
  }
  const r = await w.call("POST", `/api/dang-ky/phieu/${id}/dat`, { as: XM, body: { phienBan: 1, hoSo: { kieu: "MOI" } } });
  assert.equal(r.status, 200, r.text);
}
async function duyet(w: any, id: string) {
  const r = await w.call("POST", `/api/dang-ky/phieu/${id}/duyet`, { as: ADM, body: { phienBan: 1, roleCode: "GUIDE_FREELANCE" } });
  assert.equal(r.status, 200, r.text);
}

test("bài 2 (403): không giữ «Quyền xoá» ⇒ 403 trước mọi câu đọc; không dòng nào đổi", async () => {
  const w = setup();
  const id = phieu(w);
  for (const as of [XM_KHONG, BH]) assert.equal((await xoa(w, as, id)).status, 403, as);
  assert.equal(n(w, "SELECT count(*) n FROM dk_registration_trash"), 0);
});

test("bài 2 (404): phiếu ngoài hàng chờ của người gọi — Quản trị, Nhân sự xoá phiếu Chờ xác minh; ai cũng không xoá được phiếu Đang điền; mã lạ", async () => {
  const w = setup();
  const cho = phieu(w);
  const nhap = phieu(w, "DANG_DIEN");
  for (const as of [ADM, HR]) assert.equal((await xoa(w, as, cho)).status, 404, `${as} xoá phiếu Chờ xác minh`);
  for (const as of [XM, ADM, HR, SUP]) assert.equal((await xoa(w, as, nhap)).status, 404, `${as} xoá phiếu Đang điền`);
  assert.equal((await xoa(w, XM, "DK_KHONGCO")).status, 404);
  assert.equal(n(w, "SELECT count(*) n FROM dk_registration_trash"), 0);
});

test("bài 2 + 4: xoá phiếu Chờ xác minh ⇒ rời hàng chờ và màn phiếu, email đăng ký lại được ngay; người đăng ký cầm cookie cũ ⇒ 401; nhật ký không mang email", async () => {
  const w = setup();
  const id = phieu(w);
  const cookie = `${DK_COOKIE}=${await taoPhienDangKy(SECRET, id, `ident-${id}`, Date.now())}`;
  assert.equal((await w.call("GET", "/api/dang-ky/phieu", { headers: { cookie } })).status, 200, "chống bài rỗng: cookie đang dùng được");
  assert.ok((await hangCho(w, XM)).includes(id));
  const r = await xoa(w, XM, id, { lyDo: "phiếu thử trùng" });
  assert.equal(r.status, 200, r.text);
  assert.equal(reg(w, id).status, "CHO_XAC_MINH", "xoá không đổi trạng thái");
  assert.ok(!(await hangCho(w, XM)).includes(id), "rời hàng chờ");
  assert.equal((await w.call("GET", `/api/dang-ky/phieu/${id}`, { as: XM })).status, 404, "rời màn phiếu");
  assert.equal(n(w, "SELECT count(*) n FROM dk_identity WHERE registration_id = ? AND is_open = 1", id), 0, "email đã nhả");
  // Email đăng ký lại được: chỉ mục «một danh tính mở mỗi email» không còn vướng.
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES ('DK_MOIMOIMO', 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', ?, ?)").run(AT, AT);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES ('ident-moi', 'DK_MOIMOIMO', 'EMAIL', ?, ?, ?, ?)").run(emailCua(id), emailCua(id), AT, AT);
  assert.equal((await w.call("GET", "/api/dang-ky/phieu", { headers: { cookie } })).status, 401, "bài 4: cookie của phiếu đã xoá như phiếu không có");
  const [nk] = w.q("SELECT detail, staff_id FROM audit_log WHERE action = 'registration_trashed'");
  assert.equal(nk.staff_id, XM);
  assert.ok(nk.detail.includes(id) && !nk.detail.includes("@"), nk.detail);
  assert.equal(n(w, "SELECT count(*) n FROM dk_event WHERE registration_id = ? AND command = 'XOA' AND actor_ref = ?", id, XM), 1);
  assert.equal((await xoa(w, XM, id)).status, 404, "xoá lần hai: đã rời hàng chờ");
  // Phiếu đứng yên ở Thùng rác: lệnh của văn phòng vấp cả ở cơ sở dữ liệu (lớp chặn tại nguồn).
  assert.throws(() => w.sqlite.prepare("UPDATE dk_registration SET status = 'CAN_BO_SUNG' WHERE id = ?").run(id), /dk_registration_da_xoa/);
});

test("bài 3: khôi phục chỉ Quản trị hệ thống; về đúng trạng thái cũ với một danh tính MỚI cùng email; lý do bắt buộc", async () => {
  const w = setup();
  const id = phieu(w);
  assert.equal((await xoa(w, XM, id)).status, 200);
  for (const as of [XM, ADM, HR]) assert.equal((await khoiPhuc(w, as, id)).status, 403, as);
  assert.equal((await w.call("POST", `/api/dang-ky/phieu/${id}/khoi-phuc`, { as: SUP, body: {} })).status, 400, "thiếu lý do");
  const r = await khoiPhuc(w, SUP, id);
  assert.equal(r.status, 200, r.text);
  assert.equal(reg(w, id).status, "CHO_XAC_MINH");
  const mo = w.q("SELECT id, subject FROM dk_identity WHERE registration_id = ? AND is_open = 1", id);
  assert.equal(mo.length, 1);
  assert.notEqual(mo[0].id, `ident-${id}`, "danh tính mới, không mở lại danh tính cũ");
  assert.equal(mo[0].subject, emailCua(id));
  assert.ok((await hangCho(w, XM)).includes(id), "về hàng chờ");
  assert.equal((await khoiPhuc(w, SUP, id)).status, 409, "khôi phục lần hai: không còn ở Thùng rác");
});

test("bài 3: email đã có phiếu mới đang mở ⇒ 409 và không dòng nào đổi", async () => {
  const w = setup();
  const id = phieu(w);
  assert.equal((await xoa(w, XM, id)).status, 200);
  w.sqlite.prepare("INSERT INTO dk_registration (id, kind, status, role_code, created_at, updated_at) VALUES ('DK_MOIMOIMO', 'PERSON', 'DANG_DIEN', 'GUIDE_FREELANCE', ?, ?)").run(AT, AT);
  w.sqlite.prepare("INSERT INTO dk_identity (id, registration_id, provider, subject, contact_email, created_at, updated_at) VALUES ('ident-moi', 'DK_MOIMOIMO', 'EMAIL', ?, ?, ?, ?)").run(emailCua(id), emailCua(id), AT, AT);
  const r = await khoiPhuc(w, SUP, id);
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "email_da_co_phieu_moi");
  assert.equal(n(w, "SELECT count(*) n FROM dk_registration_trash WHERE registration_id = ? AND restored_at IS NULL", id), 1, "vẫn ở Thùng rác");
});

test("bài 3: hồ sơ phiếu trỏ tới đã bị xoá ⇒ 409", async () => {
  const w = setup();
  const id = phieu(w);
  w.sqlite.prepare("UPDATE dk_registration SET referrer_party_id = ? WHERE id = ?").run(`pty-${BH}`, id);
  assert.equal((await xoa(w, XM, id)).status, 200);
  w.sqlite.prepare("INSERT INTO pty_party_trash (id, party_id, nguon, deleted_at, deleted_by, created_at, updated_at) VALUES ('t1', ?, 'HO_SO', ?, ?, ?, ?)").run(`pty-${BH}`, AT, SUP, AT, AT);
  const r = await khoiPhuc(w, SUP, id);
  assert.equal(r.status, 409, r.text);
  assert.equal(r.json.error.code, "ho_so_da_xoa");
});

test("bài 2 + 3 + 6: phiếu ĐÃ DUYỆT chưa đặt PIN — Nhân sự có «Quyền xoá» xoá được cả tài khoản (một lô); khôi phục tài khoản riêng ⇒ 409; khôi phục phiếu kéo tài khoản về (vẫn ngưng)", async () => {
  const w = setup();
  const id = phieu(w);
  await xacMinh(w, id);
  await duyet(w, id);
  const tk = reg(w, id).staff_id as string;
  assert.ok(tk, "chống bài rỗng: lô duyệt sinh tài khoản");
  assert.equal((await xoa(w, XM, id)).status, 404, "người xác minh không thấy phiếu Đã duyệt ở hàng chờ");
  const r = await xoa(w, HR, id, { lyDo: "ứng viên xin huỷ" });
  assert.equal(r.status, 200, r.text);
  assert.equal(n(w, "SELECT count(*) n FROM v_stf_staff_trash WHERE staff_id = ?", tk), 1, "tài khoản vào Thùng rác cùng lô");
  assert.equal(w.q("SELECT active FROM staff WHERE id = ?", tk)[0].active, 0, "tài khoản không đăng nhập được");
  assert.equal(viPham(w, "R-DK-XOA-1"), 0);
  assert.equal(viPham(w, "R-DK-XOA-2"), 0);
  const rieng = await w.call("POST", `/api/staff/${tk}/khoi-phuc`, { as: SUP, body: { lyDo: "khôi phục riêng" } });
  assert.equal(rieng.status, 409, rieng.text);
  assert.equal(rieng.json.error.code, "khoi_phuc_qua_phieu");
  const kp = await khoiPhuc(w, SUP, id);
  assert.equal(kp.status, 200, kp.text);
  assert.equal(n(w, "SELECT count(*) n FROM v_stf_staff_trash WHERE staff_id = ?", tk), 0, "tài khoản về cùng phiếu");
  assert.equal(w.q("SELECT active FROM staff WHERE id = ?", tk)[0].active, 0, "tài khoản về vẫn ngưng");
  assert.equal(viPham(w, "R-DK-XOA-2"), 0);
});

test("bài 6: bộ soát bắt dữ liệu lệch — hai dòng xoá mở cho một phiếu (sửa tay) và tài khoản của phiếu đã xoá không ở Thùng rác", async () => {
  const w = setup();
  const id = phieu(w);
  await xacMinh(w, id);
  await duyet(w, id);
  // Phiếu vào Thùng rác bằng tay, KHÔNG kèm tài khoản ⇒ R-DK-XOA-2.
  w.sqlite.prepare("INSERT INTO dk_registration_trash (id, registration_id, identity_id, deleted_at, deleted_by, created_at, updated_at) VALUES ('tr1', ?, NULL, ?, ?, ?, ?)").run(id, AT, SUP, AT, AT);
  assert.equal(viPham(w, "R-DK-XOA-2"), 1);
  assert.equal(viPham(w, "R-DK-XOA-1"), 0, "chỉ mục một phần giữ R-DK-XOA-1 ở 0");
  assert.throws(() => w.sqlite.prepare("INSERT INTO dk_registration_trash (id, registration_id, identity_id, deleted_at, deleted_by, created_at, updated_at) VALUES ('tr2', ?, NULL, ?, ?, ?, ?)").run(id, AT, SUP, AT, AT));
});
