// ADR-0250 lát B: tự điền hai ô khách theo đối tác đã chọn (luật thuần dùng ở màn Tạo đơn và bảng «Đổi khách»).
import { test } from "node:test";
import assert from "node:assert/strict";
import { dienLaiKhach, tuDienKhach } from "./o-doi-tac.ts";

const trong = { ten: { giaTri: "", tuDien: false }, so: { giaTri: "", tuDien: false } };

test("ô trống ⇒ nhận tên và số của đối tác, không hiện «Điền lại theo đối tác»", () => {
  const r = tuDienKhach(trong, { ten: "Khách sạn Biển Xanh", so: "0905000111" });
  assert.deepEqual(r, { ten: { giaTri: "Khách sạn Biển Xanh", tuDien: true }, so: { giaTri: "0905000111", tuDien: true }, hienDienLai: false });
});

test("ô tên đã sửa tay thành «Anh Nam», đổi đối tác ⇒ tên giữ, số nhận số mới (ô số còn mang giá trị tự điền), hiện «Điền lại theo đối tác»", () => {
  const sau = tuDienKhach(trong, { ten: "Khách sạn Biển Xanh", so: "0905000111" });
  const sua = { ...sau, ten: { giaTri: "Anh Nam", tuDien: false } };
  const r = tuDienKhach(sua, { ten: "Chị Lan", so: "0905222333" });
  assert.deepEqual(r, { ten: { giaTri: "Anh Nam", tuDien: false }, so: { giaTri: "0905222333", tuDien: true }, hienDienLai: true });
});

test("đối tác không có số (so: null) ⇒ chỉ tên đổi, ô số giữ nguyên", () => {
  const truoc = { ten: { giaTri: "", tuDien: false }, so: { giaTri: "0912345678", tuDien: false } };
  const r = tuDienKhach(truoc, { ten: "Chị Lan", so: null });
  assert.deepEqual(r.ten, { giaTri: "Chị Lan", tuDien: true });
  assert.deepEqual(r.so, { giaTri: "0912345678", tuDien: false });
  // ô số đang mang số tự điền lần trước, đối tác mới không có số ⇒ cũng giữ (không xoá ô đang có)
  const r2 = tuDienKhach({ ten: { giaTri: "A", tuDien: true }, so: { giaTri: "0905000111", tuDien: true } }, { ten: "B", so: null });
  assert.deepEqual(r2.so, { giaTri: "0905000111", tuDien: true });
  assert.equal(r2.hienDienLai, false);
});

test("dienLaiKhach ghi đè cả hai ô kể cả ô đã sửa tay; đối tác không có số ⇒ ô số giữ nguyên", () => {
  const truoc = { ten: { giaTri: "Anh Nam", tuDien: false }, so: { giaTri: "0912345678", tuDien: false } };
  assert.deepEqual(dienLaiKhach(truoc, { ten: "Chị Lan", so: "0905222333" }), { ten: { giaTri: "Chị Lan", tuDien: true }, so: { giaTri: "0905222333", tuDien: true } });
  assert.deepEqual(dienLaiKhach(truoc, { ten: "Chị Lan", so: null }), { ten: { giaTri: "Chị Lan", tuDien: true }, so: { giaTri: "0912345678", tuDien: false } });
});
