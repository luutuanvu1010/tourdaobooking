// Bài kiểm phần thuần của khối «Quản trị hệ thống» (ADR-0270): ai được chọn để cấp, và lần cấp / gỡ đi qua cửa nào.
import { test } from "node:test";
import assert from "node:assert/strict";
import { LY_DO_CAP, capDuocCho, cuaCap, cuaGo, lyDoKhiCap } from "./cap-quan-tri-he-thong.ts";

const nv = (o: Partial<Parameters<typeof capDuocCho>[0]> = {}) => ({ permissions: ["SALES"] as const, roles: ["SALES_STAFF"] as const, active: true, ...o });

test("cấp được cho: nội bộ, đang hoạt động, chưa giữ quyền", () => {
  assert.equal(capDuocCho(nv()), true);
  assert.equal(capDuocCho(nv({ permissions: ["ADMIN", "SUPER_ADMIN"] })), false, "đã giữ quyền");
  assert.equal(capDuocCho(nv({ active: false })), false, "đang ngưng");
  assert.equal(capDuocCho(nv({ chuaKichHoat: true })), false);
  assert.equal(capDuocCho(nv({ permissions: ["PARTNER"] })), false, "Đối tác");
  assert.equal(capDuocCho(nv({ permissions: ["DRIVER_PARTNER"] })), false, "Tài xế đối tác");
  assert.equal(capDuocCho(nv({ lamChoToChuc: true })), false);
  assert.equal(capDuocCho(nv({ permissions: [] })), false, "tài khoản không quyền nào");
});

test("cấp: tài khoản đã gán vai trò đi cửa vai trò (thêm dòng Cộng thêm, giữ nguyên phần còn lại); kiểu cũ đi cửa quyền cũ", () => {
  assert.deepEqual(cuaCap(nv(), { roles: ["SALES_STAFF"], adds: [], removes: [], reason: null }), { cua: "vai_tro", body: { roles: ["SALES_STAFF"], adds: ["SUPER_ADMIN"], removes: [], reason: LY_DO_CAP } });
  assert.deepEqual(
    cuaCap(nv(), { roles: ["SALES_STAFF"], adds: ["ACCOUNTING"], removes: ["SUPER_ADMIN"], reason: "Làm thay kế toán" }),
    { cua: "vai_tro", body: { roles: ["SALES_STAFF"], adds: ["ACCOUNTING", "SUPER_ADMIN"], removes: [], reason: `Làm thay kế toán; ${LY_DO_CAP}` } },
    "giữ dòng cộng, nối lý do cấp vào lý do cũ; bỏ dòng «Bớt đi» đang chặn quyền",
  );
  assert.equal(lyDoKhiCap("x".repeat(190)), LY_DO_CAP, "nối vượt 200 ký tự ⇒ chỉ ghi lý do cấp");
  assert.equal(lyDoKhiCap(`Cũ; ${LY_DO_CAP}`), `Cũ; ${LY_DO_CAP}`, "không nối hai lần");
  assert.deepEqual(cuaCap(nv({ roles: [], permissions: ["ADMIN"] }), null), { cua: "quyen_cu", body: { permissions: ["ADMIN", "SUPER_ADMIN"] } });
});

test("gỡ: bỏ dòng Cộng thêm; quyền nhờ vai trò IT thì mở màn Sửa; kiểu cũ đi cửa quyền cũ", () => {
  const giu = nv({ permissions: ["SALES", "SUPER_ADMIN"] });
  assert.deepEqual(cuaGo(giu, { roles: ["SALES_STAFF"], adds: ["SUPER_ADMIN"], removes: [], reason: LY_DO_CAP }), { cua: "vai_tro", body: { roles: ["SALES_STAFF"], adds: [], removes: [], reason: "" } });
  assert.deepEqual(
    cuaGo(giu, { roles: ["SALES_STAFF"], adds: ["SUPER_ADMIN", "ACCOUNTING"], removes: [], reason: "Lý do cũ" }),
    { cua: "vai_tro", body: { roles: ["SALES_STAFF"], adds: ["ACCOUNTING"], removes: [], reason: "Lý do cũ" } },
  );
  assert.deepEqual(cuaGo(nv({ permissions: ["ADMIN", "SUPER_ADMIN"], roles: ["IT"] }), { roles: ["IT"], adds: [], removes: [], reason: null }), { cua: "mo_sua" });
  assert.deepEqual(cuaGo(nv({ permissions: ["ADMIN", "SUPER_ADMIN"], roles: [] }), null), { cua: "quyen_cu", body: { permissions: ["ADMIN"] } });
});
