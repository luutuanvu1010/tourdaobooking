// TÀI KHOẢN GỐC và khối «Quản trị hệ thống» (ADR-0270) trên API THẬT (wrangler dev, D1 local tạm — workerd). Bài chi tiết ở src/migrations-tai-khoan-goc.test.ts (trigger trên
// SQLite) và src/modules/staff/rules.test.ts; kịch bản này giữ các ca PHẢI chạy trên D1 thật và qua route thật:
//   (a) cấp / gỡ quyền Quản trị hệ thống bằng MỘT lệnh `POST /api/staff/:id/quan-tri-he-thong` (máy chủ tự đi cửa quyền kiểu cũ hoặc cửa vai trò); người được cấp ngang mức: cấp tiếp, gỡ của người khác được;
//   (b) Quản trị hệ thống khác KHÔNG gỡ quyền, ngưng, xoá được tài khoản gốc (409 `tai_khoan_goc`, đúng câu); ghi thẳng SQL thì trigger goc_* chặn trên D1;
//   (c) chỉ chính tài khoản gốc chuyển được gốc; người nhận phải là Quản trị hệ thống đang hoạt động; chuyển xong gốc cũ gỡ được, gốc mới được giữ;
//   (d) Quản trị (không phải Quản trị hệ thống) không thấy mã tài khoản gốc, không gọi được lệnh chuyển.
// Dữ liệu riêng: ba tài khoản dùng một lần. Bảng gốc của D1 tạm vốn RỖNG; kịch bản chèn dòng gốc bằng SQL và ở `finally` GỠ dòng đó (tạm bỏ trigger cấm xoá dòng, xoá, dựng lại
// đúng trigger) rồi ngưng ba tài khoản — kịch bản sau cùng nhóm thấy bảng rỗng như trước. Tự chạy kiểm R-STF-GOC-1 khi dòng gốc còn.
import assert from "node:assert/strict";
import { ACCOUNTS, call, gieoTaiKhoanLai, session, sql, sqlRows } from "./lib.mjs";
import { CHECKS, demViPham } from "../../scripts/audit-checks.mjs";
import { CAU_TAI_KHOAN_GOC } from "../../src/modules/staff/rules.ts";

const SUPER = await session(ACCOUNTS.superAdmin);
const ADMIN = await session(ACCOUNTS.admin);
const tag = Date.now().toString(36);
const hinh = (r) => `${r.status} ${JSON.stringify(r.body)}`;
const dung = (r, ma, viec) => assert.equal(r.status, ma, `${viec}: ${hinh(r)}`);
const laGoc409 = (r, viec) => {
  dung(r, 409, viec);
  assert.deepEqual(r.body, { error: { code: "tai_khoan_goc", message: CAU_TAI_KHOAN_GOC } }, viec);
};
const loiSql = async (cau) => {
  try {
    await sql(cau);
    return null;
  } catch (e) {
    return e;
  }
};
const quyen = async (id) => (await sqlRows(`SELECT permission_type_code AS q FROM stf_permission WHERE staff_id = '${id}' AND valid_to_at IS NULL ORDER BY 1`)).map((x) => x.q);
const maGoc = async () => (await sqlRows("SELECT staff_id FROM v_stf_tai_khoan_goc"))[0]?.staff_id ?? null;
const LENH = (id) => `/api/staff/${id}/quan-tri-he-thong`; // ADR-0270 Đ2: MỘT lệnh cấp / gỡ

assert.equal(await maGoc(), null, "D1 tạm chưa có dòng gốc (migration chỉ gieo khi có tài khoản mang số của chủ dự án)");
let ds = await call(SUPER, "GET", "/api/staff");
dung(ds, 200, "Quản lý tài khoản");
assert.equal(ds.body.taiKhoanGoc, null);

// G: sẽ là tài khoản gốc. K: Quản trị, sẽ được cấp quyền. N: Quản trị hệ thống đang NGƯNG (người nhận không hợp lệ).
const G = await gieoTaiKhoanLai(`Gốc Thử ${tag}`, ["ADMIN", "SUPER_ADMIN"]);
const K = await gieoTaiKhoanLai(`Được Cấp Thử ${tag}`, ["ADMIN"]);
const N = await gieoTaiKhoanLai(`Ngưng Thử ${tag}`, ["ADMIN", "SUPER_ADMIN"]);
const at = new Date().toISOString();
let coDong = false;
try {
  dung(await call(SUPER, "PATCH", `/api/staff/${N.id}`, { active: false }), 200, "ngưng N");
  await sql(`INSERT INTO stf_tai_khoan_goc (id, staff_id, valid_from_at, created_at, updated_at) VALUES ('goc-e2e-${tag}', '${G.id}', '${at}', '${at}', '${at}')`);
  coDong = true;

  // (d) Quản trị không biết ai là gốc, không chuyển được.
  ds = await call(ADMIN, "GET", "/api/staff");
  dung(ds, 200, "Quản trị đọc danh sách");
  assert.equal(ds.body.taiKhoanGoc, null, "Quản trị không nhận mã tài khoản gốc");
  dung(await call(ADMIN, "POST", "/api/staff/tai-khoan-goc", { staffId: K.id }), 403, "Quản trị chuyển gốc");
  ds = await call(SUPER, "GET", "/api/staff");
  assert.equal(ds.body.taiKhoanGoc, G.id, "Quản trị hệ thống thấy mã tài khoản gốc");

  // (a) Cấp cho K bằng MỘT lệnh (K chưa gán vai trò ⇒ máy chủ tự đi cửa quyền kiểu cũ). Quản trị thường không gọi được; gọi lần hai là «đã ở trạng thái đó» ⇒ 200, không ghi.
  dung(await call(ADMIN, "POST", LENH(K.id), { giu: true }), 403, "Quản trị cấp quyền Quản trị hệ thống");
  dung(await call(G.cookie, "POST", LENH(K.id), {}), 400, "thiếu lựa chọn cấp hay gỡ");
  dung(await call(G.cookie, "POST", LENH(K.id), { giu: true }), 200, "gốc cấp quyền cho K");
  assert.deepEqual(await quyen(K.id), ["ADMIN", "SUPER_ADMIN"]);
  const soNk = async () => (await sqlRows(`SELECT count(*) AS n FROM audit_log WHERE target_id = '${K.id}' AND action = 'permission_changed'`))[0].n;
  const truoc = await soNk();
  dung(await call(G.cookie, "POST", LENH(K.id), { giu: true }), 200, "cấp lần hai: không đổi");
  assert.equal(await soNk(), truoc, "cấp lần hai không ghi nhật ký");
  dung(await call(G.cookie, "POST", LENH(N.id), { giu: false }), 200, "gỡ của N (đang ngưng) được");
  dung(await call(G.cookie, "POST", LENH(N.id), { giu: true }), 409, "không cấp cho tài khoản đang ngưng");
  // Tài khoản bên ngoài (Đối tác): không bao giờ được cấp — 409, quyền giữ nguyên.
  const DT = await gieoTaiKhoanLai(`Đối Tác Thử ${tag}`, ["PARTNER"]);
  dung(await call(G.cookie, "POST", LENH(DT.id), { giu: true }), 409, "không cấp cho tài khoản Đối tác");
  assert.deepEqual(await quyen(DT.id), ["PARTNER"]);
  dung(await call(SUPER, "PATCH", `/api/staff/${DT.id}`, { active: false }), 200, "ngưng tài khoản Đối tác thử");
  const Kc = await session({ phone: K.phone, pin: K.pin });
  laGoc409(await call(Kc, "POST", LENH(G.id), { giu: false }), "K gỡ quyền của gốc bằng lệnh");
  dung(await call(Kc, "POST", LENH(K.id), { giu: false }), 409, "K tự gỡ quyền của mình (luật cũ: không tự đổi quyền)");

  // (b) K (Quản trị hệ thống mới) không gỡ quyền, ngưng, xoá được tài khoản gốc.
  laGoc409(await call(Kc, "PUT", `/api/staff/${G.id}/permissions`, { permissions: ["ADMIN"] }), "K gỡ quyền của gốc");
  laGoc409(await call(Kc, "PATCH", `/api/staff/${G.id}`, { active: false }), "K ngưng gốc");
  laGoc409(await call(G.cookie, "PUT", `/api/staff/${G.id}/permissions`, { permissions: ["ADMIN"] }), "gốc tự gỡ quyền của mình");
  // Cửa VAI TRÒ (PUT …/roles): V đã gán vai trò; cấp bằng dòng «Cộng thêm» (đúng thân mà khối giao diện gửi — cuaCap), rồi V thành gốc tạm? Không — thử trên gốc thật:
  // gán vai trò IT cho G (quyền không đổi), rồi K thử bỏ vai trò IT của G ⇒ 409 tai_khoan_goc TRƯỚC lô (không dựa trigger).
  dung(await call(Kc, "PUT", `/api/staff/${G.id}/roles`, { roles: ["IT"] }), 200, "K gán vai trò IT cho gốc (quyền giữ nguyên)");
  laGoc409(await call(Kc, "PUT", `/api/staff/${G.id}/roles`, { roles: ["SALES_STAFF"] }), "K đổi vai trò làm gốc mất quyền");
  laGoc409(await call(Kc, "PUT", `/api/staff/${G.id}/roles`, { roles: ["IT"], removes: ["SUPER_ADMIN"], reason: "thử bớt quyền của gốc" }), "K bớt tay quyền của gốc");
  // Cấp và gỡ cho tài khoản ĐÃ GÁN VAI TRÒ: máy chủ tự đi cửa vai trò (dòng «Cộng thêm»), giữ nguyên vai trò.
  const V = await gieoTaiKhoanLai(`Vai Trò Thử ${tag}`, ["SALES"]);
  dung(await call(G.cookie, "PUT", `/api/staff/${V.id}/roles`, { roles: ["SALES_STAFF"] }), 200, "gán vai trò Bán hàng cho V");
  dung(await call(G.cookie, "POST", LENH(V.id), { giu: true }), 200, "cấp cho V");
  let vaiV = (await call(G.cookie, "GET", `/api/staff/${V.id}/roles`)).body;
  assert.deepEqual([vaiV.roles, vaiV.adds], [["SALES_STAFF"], ["SUPER_ADMIN"]], "V: vai trò giữ nguyên, thêm một dòng Cộng thêm");
  assert.ok((await quyen(V.id)).includes("SUPER_ADMIN"), "V giữ Quản trị hệ thống");
  dung(await call(G.cookie, "POST", LENH(V.id), { giu: false }), 200, "gỡ của V");
  vaiV = (await call(G.cookie, "GET", `/api/staff/${V.id}/roles`)).body;
  assert.deepEqual([vaiV.roles, vaiV.adds], [["SALES_STAFF"], []]);
  assert.ok(!(await quyen(V.id)).includes("SUPER_ADMIN"), "V hết Quản trị hệ thống");
  dung(await call(SUPER, "PATCH", `/api/staff/${V.id}`, { active: false }), 200, "ngưng V");
  dung(await call(Kc, "PUT", `/api/staff/${K.id}/permissions`, { permissions: ["ADMIN", "SUPER_ADMIN", "DATA_TRASH"] }), 409, "K tự cấp Quyền xoá cho mình (luật cũ: không tự đổi quyền)");
  dung(await call(G.cookie, "PUT", `/api/staff/${K.id}/permissions`, { permissions: ["ADMIN", "SUPER_ADMIN", "DATA_TRASH"] }), 200, "gốc cấp Quyền xoá cho K");
  const KcXoa = await session({ phone: K.phone, pin: K.pin });
  laGoc409(await call(KcXoa, "POST", `/api/staff/${G.id}/xoa`, {}), "K xoá tài khoản gốc");
  assert.ok((await quyen(G.id)).includes("SUPER_ADMIN"), "tài khoản gốc giữ nguyên quyền");
  // Trigger trên D1 thật: ghi thẳng cũng bị chặn, lời báo mang dấu `goc:`.
  for (const cau of [
    `UPDATE stf_permission SET valid_to_at = '${at}' WHERE staff_id = '${G.id}' AND permission_type_code = 'SUPER_ADMIN' AND valid_to_at IS NULL`,
    `UPDATE staff SET active = 0 WHERE id = '${G.id}'`,
    `UPDATE stf_tai_khoan_goc SET staff_id = '${K.id}'`,
    `INSERT INTO stf_tai_khoan_goc (id, staff_id, valid_from_at, created_at, created_by, updated_at) VALUES ('chen-tay', '${K.id}', '9999-01-01T00:00:00.000Z', '${at}', '${K.id}', '${at}')`,
    "DELETE FROM stf_tai_khoan_goc",
  ]) assert.match(String((await loiSql(cau))?.message ?? "không lỗi"), /goc: /, cau);
  const kiem = CHECKS.find((c) => c.code === "R-STF-GOC-1");
  assert.equal(demViPham(kiem, await sqlRows(kiem.sql.replace(/\s+/g, " "))), 0, "R-STF-GOC-1 khi dòng gốc còn");

  // (c) Chuyển gốc.
  dung(await call(Kc, "POST", "/api/staff/tai-khoan-goc", { staffId: K.id }), 403, "K (không phải gốc) chuyển gốc");
  dung(await call(G.cookie, "POST", "/api/staff/tai-khoan-goc", { staffId: G.id }), 409, "chuyển cho chính mình");
  dung(await call(G.cookie, "POST", "/api/staff/tai-khoan-goc", { staffId: N.id }), 409, "chuyển cho Quản trị hệ thống đang ngưng");
  dung(await call(G.cookie, "POST", "/api/staff/tai-khoan-goc", { staffId: "00000000-0000-4000-8000-000000000000" }), 404, "chuyển cho tài khoản không có");
  assert.equal(await maGoc(), G.id);
  let r = await call(G.cookie, "POST", "/api/staff/tai-khoan-goc", { staffId: K.id });
  dung(r, 200, "gốc chuyển cho K");
  assert.deepEqual(r.body, { taiKhoanGoc: K.id });
  assert.equal(await maGoc(), K.id);
  assert.equal((await sqlRows("SELECT count(*) AS n FROM stf_tai_khoan_goc"))[0].n, 2, "bảng chỉ-thêm: dòng gốc cũ còn nguyên");
  const [nk] = await sqlRows(`SELECT staff_id, target_id, detail FROM audit_log WHERE action = 'root_account_changed' ORDER BY created_at DESC LIMIT 1`);
  assert.deepEqual(nk, { staff_id: G.id, target_id: K.id, detail: null }, "nhật ký: người làm = gốc cũ, đối tượng = gốc mới, không chi tiết");
  dung(await call(G.cookie, "POST", "/api/staff/tai-khoan-goc", { staffId: K.id }), 403, "gốc cũ không chuyển được nữa");
  // Gốc mới được giữ; gốc cũ nay gỡ được.
  laGoc409(await call(G.cookie, "PUT", `/api/staff/${K.id}/permissions`, { permissions: ["ADMIN"] }), "gốc cũ gỡ quyền của gốc mới");
  dung(await call(KcXoa, "POST", LENH(G.id), { giu: false }), 409, "gốc cũ có quyền nhờ vai trò IT: lệnh chỉ sang màn sửa tài khoản");
  dung(await call(KcXoa, "PUT", `/api/staff/${G.id}/roles`, { roles: ["IT"], removes: ["SUPER_ADMIN"], reason: "gốc cũ thôi giữ quyền" }), 200, "gốc mới gỡ quyền của gốc cũ");
  assert.ok(!(await quyen(G.id)).includes("SUPER_ADMIN"), "gốc cũ hết Quản trị hệ thống");
} finally {
  // Trả D1 tạm về như trước: gỡ dòng gốc (trigger cấm xoá dòng ⇒ tạm bỏ rồi dựng lại ĐÚNG trigger của migration), ngưng ba tài khoản.
  if (coDong) {
    await sql("DROP TRIGGER goc_khong_xoa_dong");
    await sql(`DELETE FROM stf_tai_khoan_goc WHERE id = 'goc-e2e-${tag}' OR created_by IN ('${G.id}', '${K.id}')`);
    await sql("CREATE TRIGGER goc_khong_xoa_dong BEFORE DELETE ON stf_tai_khoan_goc\nBEGIN SELECT RAISE(ABORT, 'goc: khong_xoa_dong'); END"); // đúng từng chữ của migration 0238
  }
  for (const t of [G, K]) await call(SUPER, "PATCH", `/api/staff/${t.id}`, { active: false });
}
assert.equal(await maGoc(), null, "dọn xong: bảng gốc rỗng");
console.log("E2E tai-khoan-goc OK");
