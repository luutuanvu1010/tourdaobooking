import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizePhone } from "./phone.ts";

test("chuẩn hoá về 0xxxxxxxxx", () => {
  assert.equal(normalizePhone("0901234567"), "0901234567");
  assert.equal(normalizePhone("0901 234 567"), "0901234567");
  assert.equal(normalizePhone("090.123.4567"), "0901234567");
  assert.equal(normalizePhone("(090) 123-4567"), "0901234567");
  assert.equal(normalizePhone("+84 901 234 567"), "0901234567");
  assert.equal(normalizePhone("84901234567"), "0901234567");
});

test("từ chối số sai", () => {
  for (const bad of ["", "123", "090123456", "09012345678", "+84901", "abc0901234567", "1901234567"]) assert.equal(normalizePhone(bad), null, bad);
});

// ---- ADR-0250 Đ5: số của HỒ SƠ nhận số nước ngoài; số đăng nhập (normalizePhone) giữ nguyên luật chỉ số Việt Nam ----
import { CAU_SO_HO_SO_SAI, chuanHoaSoHoSo } from "./phone.ts";

test("chuanHoaSoHoSo: số Việt Nam ⇒ 0xxxxxxxxx; số nước ngoài ⇒ +<mã nước><số> (8–15 chữ số, nhận + hoặc 00)", () => {
  assert.equal(chuanHoaSoHoSo("0905 000 111"), "0905000111");
  assert.equal(chuanHoaSoHoSo("+84905000111"), "0905000111");
  assert.equal(chuanHoaSoHoSo("84905000111"), "0905000111");
  assert.equal(chuanHoaSoHoSo("+61 412 345 678"), "+61412345678");
  assert.equal(chuanHoaSoHoSo("0061412345678"), "+61412345678");
  assert.equal(chuanHoaSoHoSo("+1 (415) 555-2671"), "+14155552671");
});

test("chuanHoaSoHoSo: từ chối số quá ngắn / quá dài / chữ / rỗng / mã 84 không phải số Việt Nam hợp lệ / mã nước bắt đầu bằng 0", () => {
  for (const bad of ["+61 41", "+1234567890123456", "abc", "", "+84 12", "+0123456789", "00", "+", "+61abc12345"]) assert.equal(chuanHoaSoHoSo(bad), null, bad);
  assert.equal(CAU_SO_HO_SO_SAI, "Số điện thoại không hợp lệ (số Việt Nam 10 số, hoặc số nước ngoài dạng +mã nước).");
});

test("số đăng nhập không đổi luật: normalizePhone vẫn từ chối số nước ngoài", () => {
  for (const so of ["+61412345678", "0061412345678", "+14155552671"]) assert.equal(normalizePhone(so), null, so);
});
