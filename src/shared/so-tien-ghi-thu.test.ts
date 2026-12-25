import { test } from "node:test";
import assert from "node:assert/strict";
import { cauCanThuGhiThu, cauConLaiGhiThu, cauLechCanThu, cauLechConLai, soTienDienSan } from "./so-tien-ghi-thu.ts";

const vnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;

test("form Nhập khoản thu mở từ nút thường: điền sẵn số Còn lại (không bắt gõ lại)", () => {
  assert.equal(soTienDienSan(1_500_000, null), 1_500_000);
});

test("form mở từ bảng QR: giữ số của mã QR, không thay bằng Còn lại", () => {
  assert.equal(soTienDienSan(1_500_000, 500_000), 500_000);
});

test("Còn lại bằng 0 hoặc âm: để trống, không điền 0", () => {
  assert.equal(soTienDienSan(0, null), null);
  assert.equal(soTienDienSan(-10, null), null);
});

test("câu nhắc Còn lại chỉ hiện khi còn tiền phải thu", () => {
  assert.match(cauConLaiGhiThu(1_500_000, vnd) ?? "", /Còn lại 1\.500\.000 ₫/u);
  assert.equal(cauConLaiGhiThu(0, vnd), null);
});

test("số thu đúng bằng Còn lại: không có câu lệch", () => {
  assert.equal(cauLechConLai(1_500_000, 1_500_000, vnd), null);
});

test("số thu ít hơn Còn lại: báo khách còn thiếu bao nhiêu", () => {
  assert.equal(cauLechConLai(1_000_000, 1_500_000, vnd), "Ít hơn số Còn lại 500.000 ₫ — sau khi ghi, đơn vẫn còn phải thu 500.000 ₫.");
});

test("số thu nhiều hơn Còn lại: báo khách trả dư", () => {
  assert.equal(cauLechConLai(2_000_000, 1_500_000, vnd), "Nhiều hơn số Còn lại 500.000 ₫ — sau khi ghi, khách trả dư 500.000 ₫.");
});

test("ô trống (0) hoặc không có Còn lại: không báo lệch", () => {
  assert.equal(cauLechConLai(0, 1_500_000, vnd), null);
  assert.equal(cauLechConLai(500_000, 0, vnd), null);
});

test("đơn luật sổ mới (ADR-0284 ví dụ 3): điền sẵn số cần thu; gõ 800.000 khi cần thu 550.000 ⇒ báo nhiều hơn 250.000; cần thu 0 mà vẫn ghi ⇒ cũng báo", () => {
  assert.equal(soTienDienSan(550_000, null), 550_000);
  assert.equal(cauCanThuGhiThu(550_000, vnd), "Cần thu của khách 550.000 ₫. Ô số tiền đã điền sẵn số này; nếu khách thực trả khác thì sửa lại cho đúng số đã thu.");
  assert.equal(cauCanThuGhiThu(0, vnd), null);
  assert.equal(cauLechCanThu(800_000, 550_000, vnd), "Nhiều hơn số cần thu 250.000 ₫.");
  assert.equal(cauLechCanThu(300_000, 550_000, vnd), "Ít hơn số cần thu 250.000 ₫.");
  assert.equal(cauLechCanThu(100_000, 0, vnd), "Nhiều hơn số cần thu 100.000 ₫.");
  for (const [so, can] of [[550_000, 550_000], [0, 550_000]]) assert.equal(cauLechCanThu(so!, can!, vnd), null);
});
