// Khối «Email đăng nhập» ở trang Tôi (ADR-0259 Đ2.1, Đ7) — luật thuần của phần giao diện: lọc ô email trước khi gửi, dòng email đang dùng.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CHUA_CO_EMAIL_DANG_NHAP, dongEmailDangNhap, emailDangNhapTuO } from "./email-dang-nhap-hien-thi.ts";

test("ô email: khuôn chặt a@b.c, bỏ khoảng trắng đầu cuối, chữ thường (chuanHoaEmailDangNhap)", () => {
  assert.equal(emailDangNhapTuO("  Doi.Tac@Example.COM "), "doi.tac@example.com");
  assert.equal(emailDangNhapTuO("a@b.vn"), "a@b.vn");
});

test("ô email sai dạng ⇒ null: thiếu dấu chấm sau @, thiếu @, @ đầu, có dấu cách hay dấu phẩy bên trong, rỗng", () => {
  for (const sai of ["a@b", "ab.vn", "@b.vn", "a b@c.vn", "a@b.vn,c@d.vn", "a,b@c.vn", "", "   ", "a@@b.vn"]) assert.equal(emailDangNhapTuO(sai), null, sai);
});

test("ô email: quá 200 ký tự ⇒ null; đếm theo NFC (chữ có dấu tổ hợp không bị đếm thành hai)", () => {
  const vua = `${"a".repeat(195)}@b.vn`; // 200 ký tự
  assert.equal(emailDangNhapTuO(vua), vua);
  assert.equal(emailDangNhapTuO(`a${vua}`), null);
  const toHop = "é"; // «é» viết tổ hợp: 2 đơn vị mã, NFC còn 1
  const coDau = `${toHop.repeat(10)}${"a".repeat(185)}@b.vn`; // NFC: 200 ký tự (205 đơn vị mã trước NFC)
  assert.equal(emailDangNhapTuO(coDau), coDau.normalize("NFC"));
});

test("dòng email đang dùng: có thì hiện đúng địa chỉ (chỉ chính chủ xem), không có thì «Chưa có»", () => {
  assert.equal(dongEmailDangNhap("ten@vidu.com"), "ten@vidu.com");
  assert.equal(dongEmailDangNhap(undefined), CHUA_CO_EMAIL_DANG_NHAP);
  assert.equal(dongEmailDangNhap(null), CHUA_CO_EMAIL_DANG_NHAP);
  assert.equal(dongEmailDangNhap(""), CHUA_CO_EMAIL_DANG_NHAP);
  assert.equal(CHUA_CO_EMAIL_DANG_NHAP, "Chưa có");
});
