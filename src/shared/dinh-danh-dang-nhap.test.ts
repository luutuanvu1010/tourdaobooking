// Ô định danh của màn Đăng nhập (ADR-0257 Đ6.2) — luật thuần dùng chung máy chủ ↔ giao diện.
import { test } from "node:test";
import assert from "node:assert/strict";
import { chuanHoaEmailDangNhap, dinhDanhCoVeDu, docDinhDanh, locODinhDanh } from "./dinh-danh-dang-nhap.ts";

test("có «@» ⇒ email đăng nhập, bỏ khoảng trắng đầu cuối, chữ thường; không «@» ⇒ số như normalizePhone", () => {
  assert.deepEqual(docDinhDanh("  Doi.Tac@Example.COM "), { kieu: "EMAIL", email: "doi.tac@example.com" });
  assert.deepEqual(docDinhDanh("0912 345 678"), { kieu: "SO", so: "0912345678" });
  assert.deepEqual(docDinhDanh("+84912345678"), { kieu: "SO", so: "0912345678" });
  assert.equal(docDinhDanh("0912"), null);
  assert.equal(docDinhDanh(""), null);
});

test("email sai dạng cột staff.login_email ⇒ null: «@» đầu, quá 200 ký tự, khoảng trắng bên trong, quá ngắn", () => {
  for (const sai of ["@example.com", "a b@example.com", `${"a".repeat(200)}@x.vn`, "@", "a@"]) assert.equal(chuanHoaEmailDangNhap(sai), null, sai);
  assert.equal(chuanHoaEmailDangNhap("a@b"), "a@b");
  assert.equal(docDinhDanh("@example.com"), null);
});

test("nút Đăng nhập: số từ 10 chữ số, hoặc email đúng dạng", () => {
  assert.equal(dinhDanhCoVeDu("0912 345 678"), true);
  assert.equal(dinhDanhCoVeDu("091234567"), false);
  assert.equal(dinhDanhCoVeDu("ten@example.com"), true);
  assert.equal(dinhDanhCoVeDu("@example.com"), false);
});

test("lọc ô định danh: số giữ luật ô số cũ (13 ký tự); email (chữ cái, «@») không bị lọc mất chữ, tối đa 200", () => {
  assert.equal(locODinhDanh("0912 345 678 999"), "0912 345 678 ");
  assert.equal(locODinhDanh("doi.tac@example.com"), "doi.tac@example.com");
  assert.equal(locODinhDanh("abc"), "abc");
  assert.equal(locODinhDanh("x".repeat(250)).length, 200);
});
