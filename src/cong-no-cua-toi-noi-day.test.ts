// Dây nối giao diện của mục «Công nợ với Tour Đảo» ở trang Tôi (đặc tả docs/superpowers/specs/2026-12-24-doi-tac-xem-tong-phai-tra.md). Hành vi thật đo ở kịch bản Chrome
// docs/evidence/2026-12-26-cong-no-voi-tour-dao/kich-ban/cong-no-voi-tour-dao-smoke.mjs (không chạy trong CI); bài này giữ các điều dễ mất khi sửa trang.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { coMucCongNo } from "./shared/cong-no-dai-ly.ts";
import type { PermissionCode } from "./shared/permissions.ts";

const doc = (p: string): string => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

test("mục đứng ngay dưới phần tài khoản, vẽ sẵn ở trạng thái ẩn; trang Tôi khởi chạy nó", () => {
  const ma = [...doc("public/account.html").matchAll(/<section id="([a-z-]+)"/g)].map((m) => m[1]);
  assert.deepEqual(ma.slice(0, 2), ["me", "cong-no-cua-toi"]);
  assert.match(doc("public/account.html"), /<section id="cong-no-cua-toi"[^>]* hidden><\/section>/);
  assert.match(doc("web/account.ts"), /void initCongNoCuaToi\(staff, byId\("cong-no-cua-toi"\)\);/);
});

test("lỗi tải thì báo lỗi kèm «Thử lại», không ẩn mục; lùi về trang thì đọc lại số", () => {
  const ma = doc("web/cong-no-cua-toi.ts");
  assert.match(ma, /trangThaiHeThong\("loi-may-chu", \{ loi, thuLai:/);
  assert.equal([...ma.matchAll(/hidden = /g)].length, 1, "chỉ một chỗ đặt ẩn / hiện: lúc hiện mục");
  assert.match(ma, /el\.hidden = false;/);
  assert.match(ma, /if \(e\.persisted\) void tai\(false\);/);
});

test("ai có mục mới thì «Trả sau của tôi» chỉ còn hai câu; ai KHÔNG có mục mới (nhân viên kiêm Đối tác) thì giữ danh sách đơn như trước — MỘT vị từ quyết cả hai, và máy chủ hỏi cùng vị từ đó", () => {
  const nguoi = (...permissions: PermissionCode[]) => ({ id: "x", permissions });
  assert.equal(coMucCongNo(nguoi("PARTNER")), true);
  for (const p of ["SALES", "ADMIN", "FIELD", "ACCOUNTING"] as PermissionCode[]) assert.equal(coMucCongNo(nguoi(p, "PARTNER")), false, p);
  assert.equal(coMucCongNo(nguoi("SALES")), false);
  assert.match(doc("web/tra-sau-cua-toi.ts"), /!coMucCongNo\(staff\) && \(r\.don\.length === 0/);
  assert.match(doc("web/cong-no-cua-toi.ts"), /if \(!coMucCongNo\(staff\)\) return;/);
  assert.match(doc("src/modules/billing/index.ts"), /"\/api\/cong-no\/cua-toi"[^\n]*\n\s*if \(!coMucCongNo\(staff\) \|\| !can\(staff, "credit\.own\.view", \{ ownerId: staff\.id \}\)\) return FORBIDDEN_VIEW\(\);/);
});

test("mọi luật kiểu của mục đều khoanh trong #cong-no-cua-toi (26/12/2026: một luật chung của tiêu đề khối từng làm hỏng màn khác)", () => {
  const css = doc("public/app.css");
  const luat = css.split("\n").filter((d) => /\.cn-(nhom|tong|phu|mo)\b/.test(d));
  assert.ok(luat.length >= 6, "chống bài rỗng");
  for (const d of luat) for (const bo of d.slice(0, d.indexOf("{")).split(",")) assert.match(bo.trim(), /^#cong-no-cua-toi /, d);
});
