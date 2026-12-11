// ADR-0259 Task 3: hai hàm công bố của staff cho cột `staff.login_email` — `datEmailDangNhapStatements` (đặt, accounts gộp với nhật ký) và `goEmailDangNhapStatements`
// (đặt về rỗng, cho hai lô xoá — Đ6 câu 1 = a). Chạy trên SQLite thật dựng từ migration (khung thử chung): chỉ mục staff_login_email_uq là lưới chặn trùng cuối cùng.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { world, seedStaff } from "../../../tests/audit/harness.mjs";
// index.ts import thư mục (../parties) nên node --test không nạp thẳng được; hai hàm công bố chỉ bọc đúng hai câu này thành mảng.
import { datEmailDangNhapRow, goEmailDangNhapRow } from "./repository.ts";
const datEmailDangNhapStatements = (db: D1Database, id: string, e: string) => [datEmailDangNhapRow(db, id, e)];
const goEmailDangNhapStatements = (db: D1Database, id: string) => [goEmailDangNhapRow(db, id)];

const A = "0e590000-0000-4000-8000-000000000001";
const B = "0e590000-0000-4000-8000-000000000002";

function dung() {
  const w = world();
  seedStaff(w.sqlite, { id: A, phone: "0905900001", name: "Người A", perms: ["SALES"] });
  seedStaff(w.sqlite, { id: B, phone: "0905900002", name: "Người B", perms: ["PARTNER"] });
  return w;
}
const cot = (w: any, id: string): string | null => (w.q("SELECT login_email AS e FROM staff WHERE id = ?", id)[0] as { e: string | null }).e;

test("đặt: cột nhận email đã chuẩn hoá; đặt lại thì đổi; câu chỉ chạm đúng tài khoản", async () => {
  const w = dung();
  await w.env.DB.batch(datEmailDangNhapStatements(w.env.DB, A, "a@vidu.vn"));
  assert.equal(cot(w, A), "a@vidu.vn");
  assert.equal(cot(w, B), null);
  await w.env.DB.batch(datEmailDangNhapStatements(w.env.DB, A, "a2@vidu.vn"));
  assert.equal(cot(w, A), "a2@vidu.vn");
});

test("trùng email của tài khoản khác: chỉ mục staff_login_email_uq làm lô hỏng, hai cột không đổi", async () => {
  const w = dung();
  await w.env.DB.batch(datEmailDangNhapStatements(w.env.DB, A, "chung@vidu.vn"));
  await assert.rejects(() => w.env.DB.batch(datEmailDangNhapStatements(w.env.DB, B, "chung@vidu.vn")), /UNIQUE constraint failed: staff\.login_email/);
  assert.equal(cot(w, A), "chung@vidu.vn");
  assert.equal(cot(w, B), null);
});

test("gỡ: cột về rỗng; email đó thêm lại được ở tài khoản khác", async () => {
  const w = dung();
  await w.env.DB.batch(datEmailDangNhapStatements(w.env.DB, A, "x@vidu.vn"));
  await w.env.DB.batch(goEmailDangNhapStatements(w.env.DB, A));
  assert.equal(cot(w, A), null);
  await w.env.DB.batch(datEmailDangNhapStatements(w.env.DB, B, "x@vidu.vn"));
  assert.equal(cot(w, B), "x@vidu.vn");
});
