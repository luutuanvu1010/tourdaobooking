import { test } from "node:test";
import assert from "node:assert/strict";
import { khoiPhucCanDanhTinhMoi, xoaPhieuDuocTheoTrangThai } from "./dang-ky-xoa.ts";

const XM = { xacMinh: true, duyet: false, toanQuyen: false };
const DUYET = { xacMinh: false, duyet: true, toanQuyen: false };
const TQ = { xacMinh: true, duyet: true, toanQuyen: true };

test("ADR-0264 Đ2 mục 2: bảng ai xoá được phiếu nào theo trạng thái", () => {
  for (const t of ["CHO_XAC_MINH", "CAN_BO_SUNG", "CHO_DUYET"]) assert.equal(xoaPhieuDuocTheoTrangThai(t, XM), true, `người xác minh: ${t}`);
  for (const t of ["DA_DUYET", "TU_CHOI"]) assert.equal(xoaPhieuDuocTheoTrangThai(t, XM), false, `người xác minh: ${t}`);
  for (const t of ["CHO_DUYET", "DA_DUYET"]) assert.equal(xoaPhieuDuocTheoTrangThai(t, DUYET), true, `người duyệt: ${t}`);
  for (const t of ["CHO_XAC_MINH", "CAN_BO_SUNG", "TU_CHOI"]) assert.equal(xoaPhieuDuocTheoTrangThai(t, DUYET), false, `người duyệt: ${t}`);
  for (const t of ["CHO_XAC_MINH", "CAN_BO_SUNG", "CHO_DUYET", "DA_DUYET", "TU_CHOI"]) assert.equal(xoaPhieuDuocTheoTrangThai(t, TQ), true, `Quản trị hệ thống: ${t}`);
});

test("ADR-0264 Đ2 mục 3: Đang điền, Đã rút, Hết hạn không có nút Xoá với bất kỳ ai", () => {
  for (const t of ["DANG_DIEN", "DA_RUT", "HET_HAN", "LA"]) for (const n of [XM, DUYET, TQ]) assert.equal(xoaPhieuDuocTheoTrangThai(t, n), false, t);
});

test("ADR-0264 Đ2 mục 6, 8: khôi phục chỉ chèn danh tính mới khi phiếu chưa kết thúc và email chưa bị ẩn danh", () => {
  assert.equal(khoiPhucCanDanhTinhMoi("CHO_XAC_MINH", { erased: false }), true);
  assert.equal(khoiPhucCanDanhTinhMoi("CAN_BO_SUNG", { erased: false }), true);
  assert.equal(khoiPhucCanDanhTinhMoi("HET_HAN", { erased: false }), false, "máy dọn đã cho hết hạn trong Thùng rác");
  assert.equal(khoiPhucCanDanhTinhMoi("CHO_XAC_MINH", { erased: true }), false, "đã ẩn danh: không chèn chuỗi che làm email");
  assert.equal(khoiPhucCanDanhTinhMoi("CHO_DUYET", null), false, "lô xoá không đóng danh tính nào");
  assert.equal(khoiPhucCanDanhTinhMoi("DA_DUYET", { erased: false }), false);
});
