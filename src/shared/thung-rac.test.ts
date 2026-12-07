// ADR-0238 Đ1, Đ6 (kế hoạch 2026-12-01 Task 3): hằng chung của Thùng rác và luật kiểm lý do Xoá / Khôi phục — dùng CHUNG một hàm thuần với lý do huỷ vé của Kho vé.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CAU_DA_XOA, CAU_HOI_XOA, CAU_LY_DO_CO_SO, CAU_LY_DO_DO_DAI, CHU_DON_DA_XOA, CHU_KHONG_NEU_LY_DO, HTTP_DA_XOA, LY_DO_MAX, LY_DO_MIN, MA_DA_XOA, chuMaDon, kiemLyDoTuyChon, kiemLyDoXoa, lyDoXoaDeLuu, maHoacNhanDaXoa, veKhoiPhucTruoc } from "./thung-rac.ts";
import { chuaMaHoacSdt } from "./text-guards.ts";
import { cauConNoTraSau } from "./tra-sau.ts";

test("hằng chung: mã da_xoa, HTTP 410, câu đã chốt «Dữ liệu này đã bị xoá», lý do 3–300 ký tự", () => {
  assert.equal(MA_DA_XOA, "da_xoa");
  assert.equal(HTTP_DA_XOA, 410);
  assert.equal(CAU_DA_XOA, "Dữ liệu này đã bị xoá");
  assert.equal(LY_DO_MIN, 3);
  assert.equal(LY_DO_MAX, 300);
});

test("kiemLyDoXoa: 2 ký tự (sau khi cắt trắng) → câu lỗi độ dài; 3 và 300 ký tự → hợp lệ; 301 → lỗi; không phải chuỗi → lỗi", () => {
  assert.equal(kiemLyDoXoa("ab"), CAU_LY_DO_DO_DAI);
  assert.equal(kiemLyDoXoa("   ab   "), CAU_LY_DO_DO_DAI);
  assert.equal(kiemLyDoXoa("abc"), null);
  assert.equal(kiemLyDoXoa("x".repeat(300)), null);
  assert.equal(kiemLyDoXoa("x".repeat(301)), CAU_LY_DO_DO_DAI);
  for (const v of [undefined, null, 123, {}, ["Nhập trùng"]]) assert.equal(kiemLyDoXoa(v), CAU_LY_DO_DO_DAI, String(v));
});

test("kiemLyDoXoa: lý do chứa số điện thoại (kể cả tách bằng dấu cách, chấm, gạch) hay mã vé → câu lỗi số; lý do thường (có số ngắn) → null", () => {
  for (const v of ["Khách gọi 0905123456 huỷ", "Khách gọi 0905 123 456 huỷ", "SĐT 0905.123.456", "gọi 0905-123-456", `vé TD1${"A".repeat(26)}`]) {
    assert.equal(kiemLyDoXoa(v), CAU_LY_DO_CO_SO, v);
  }
  assert.equal(kiemLyDoXoa("Nhập trùng đơn của phòng 12"), null);
  assert.equal(kiemLyDoXoa("Lập nhầm ngày 05/12"), null);
});

test("MỘT hàm thuần với Kho vé: kiemLyDoXoa chặn ĐÚNG khi chuaMaHoacSdt đúng (cùng chuỗi đã cắt trắng, đủ dài)", () => {
  for (const v of ["Khách gọi 0905123456 huỷ", "Nhập trùng đơn", "mã 12345678", "mã 123456789", `TD1${"B".repeat(26)}`, "td1-" + "c".repeat(26)]) {
    assert.equal(kiemLyDoXoa(v) === CAU_LY_DO_CO_SO, chuaMaHoacSdt(v.trim()), v);
  }
});

test("kiemLyDoXoa (vòng sửa 1, m3): lý do chứa địa chỉ email → câu lỗi; chữ có «@» mà không phải email → hợp lệ; câu lỗi nói «chỉ ghi bằng lời» (m4)", () => {
  for (const v of ["Khách gửi an.nguyen@gmail.com xin huỷ", "email: khach+1@tourdao.vn", "x@y.co"]) assert.equal(kiemLyDoXoa(v), CAU_LY_DO_CO_SO, v);
  assert.equal(kiemLyDoXoa("Khách @ quầy xin huỷ"), null);
  assert.match(CAU_LY_DO_CO_SO, /email/);
  assert.match(CAU_LY_DO_CO_SO, /chỉ ghi bằng lời\.$/);
  assert.doesNotMatch(CAU_LY_DO_CO_SO, /chữ thường/);
  // Kho vé KHÔNG đổi: hàm dùng chung vẫn không coi email là mã / số điện thoại.
  assert.equal(chuaMaHoacSdt("Khách gửi an.nguyen@gmail.com xin huỷ"), false);
});

test("Xoá không bắt buộc lý do (chủ 3/12): để trống hợp lệ; có chữ thì ngắn mấy cũng được nhưng vẫn chặn số điện thoại, email, mã vé và quá 300 ký tự; không phải chuỗi → lỗi", () => {
  for (const v of [undefined, null, "", "   ", "ab", "Nhập trùng", "x".repeat(300)]) assert.equal(kiemLyDoTuyChon(v), null, String(v));
  for (const v of ["Khách gọi 0905123456", "gửi an.nguyen@gmail.com", `vé TD1${"A".repeat(26)}`]) assert.equal(kiemLyDoTuyChon(v), CAU_LY_DO_CO_SO, v);
  assert.equal(kiemLyDoTuyChon("x".repeat(301)), CAU_LY_DO_DO_DAI);
  for (const v of [123, {}, ["Nhập trùng"], false]) assert.equal(kiemLyDoTuyChon(v), CAU_LY_DO_DO_DAI, String(v));
});

test("lyDoXoaDeLuu: có chữ ⇒ bản cắt trắng; để trống ⇒ «Không nêu lý do» (cột reason của CSDL không nhận chữ rỗng)", () => {
  assert.equal(lyDoXoaDeLuu("  Nhập trùng  "), "Nhập trùng");
  for (const v of [undefined, null, "", "   "]) assert.equal(lyDoXoaDeLuu(v), CHU_KHONG_NEU_LY_DO, String(v));
  assert.equal(CHU_KHONG_NEU_LY_DO, "Không nêu lý do");
});

test("CAU_HOI_XOA: một câu hỏi chung cho mọi thao tác xoá (lời chủ 3/12)", () => {
  assert.equal(CAU_HOI_XOA, "Bạn có chắc chắn muốn xoá hay không? Dữ liệu đã xoá vẫn khôi phục được ở mục Dữ liệu đã xoá.");
});

test("veKhoiPhucTruoc: danh sách có «Đơn đã xoá» ⇒ thêm câu chỉ cách gỡ (chủ chọn 3/12); chỉ đơn còn sống hoặc rỗng ⇒ không thêm gì", () => {
  assert.equal(veKhoiPhucTruoc(["TD-1", CHU_DON_DA_XOA]), " Đơn đã xoá thì nhờ Quản trị hệ thống «Khôi phục» trước.");
  for (const ds of [[], ["TD-1"]]) assert.equal(veKhoiPhucTruoc(ds), "");
});

test("cauConNoTraSau (ngừng hồ sơ đại lý): có «Đơn đã xoá» ⇒ cùng câu chỉ cách gỡ, kể cả khi nhãn nằm ngoài năm mã đầu; chỉ đơn còn sống ⇒ câu cũ", () => {
  const cu = "Hồ sơ này còn đơn trả sau chưa trả (TD-1) nên chưa ngừng được. Thu đủ các đơn đó trước.";
  assert.equal(cauConNoTraSau(["TD-1"]), cu);
  assert.equal(cauConNoTraSau(["TD-1", CHU_DON_DA_XOA]), "Hồ sơ này còn đơn trả sau chưa trả (TD-1, Đơn đã xoá) nên chưa ngừng được. Thu đủ các đơn đó trước. Đơn đã xoá thì nhờ Quản trị hệ thống «Khôi phục» trước.");
  assert.match(cauConNoTraSau(["1", "2", "3", "4", "5", CHU_DON_DA_XOA]), /và 1 đơn khác\) nên chưa ngừng được\. Thu đủ các đơn đó trước\. Đơn đã xoá thì nhờ Quản trị hệ thống «Khôi phục» trước\.$/);
});

test("chuMaDon (Task 7): đơn ở Thùng rác ⇒ «mã · Đơn đã xoá» khi có mã, chỉ «Đơn đã xoá» khi mã rỗng / null; đơn còn sống ⇒ mã, thiếu mã ⇒ «—» — không bao giờ chuỗi rỗng", () => {
  assert.equal(chuMaDon({ maDon: "TD-2612-0001", nhanDon: CHU_DON_DA_XOA }), "TD-2612-0001 · Đơn đã xoá");
  for (const maDon of ["", null, undefined]) assert.equal(chuMaDon({ maDon, nhanDon: CHU_DON_DA_XOA }), "Đơn đã xoá", String(maDon));
  assert.equal(chuMaDon({ maDon: "TD-2612-0001" }), "TD-2612-0001");
  for (const maDon of ["", null, undefined]) assert.equal(chuMaDon({ maDon }), "—", String(maDon));
});

test("maHoacNhanDaXoa (A4 đợt sửa cuối): đơn ở Thùng rác thay mã bằng «Đơn đã xoá» (một lần), giữ thứ tự; đơn còn sống giữ mã; rỗng ⇒ rỗng", () => {
  assert.deepEqual(maHoacNhanDaXoa([]), []);
  assert.deepEqual(maHoacNhanDaXoa([{ ma: "TD-1", daXoa: false }, { ma: "TD-2", daXoa: true }, { ma: "TD-3", daXoa: false }, { ma: "TD-4", daXoa: true }]), ["TD-1", CHU_DON_DA_XOA, "TD-3"]);
  assert.deepEqual(maHoacNhanDaXoa([{ ma: "TD-2", daXoa: true }]), [CHU_DON_DA_XOA], "chỉ đơn đã xoá: danh sách vẫn không rỗng (việc chặn giữ nguyên)");
});
