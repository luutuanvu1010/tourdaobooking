// ADR-0242 Đ2: luật đầu vào của form «Thêm / Sửa dịch vụ» (src/shared/sua-dich-vu.ts).
import { test } from "node:test";
import assert from "node:assert/strict";
import { GHI_CHU_TOI_DA, kiemDichVu, TRAN_PHI_DON_MOI_KHACH, TRAN_PHI_DON_XE_RIENG } from "./sua-dich-vu.ts";
import { MO_TA_TOI_DA, TEN_TOI_DA } from "./chi-tiet-dich-vu.ts";
import { MAX_AMOUNT_VND } from "./order-lines.ts";

const hop = () => ({
  ten: "  Tour 4 đảo  ",
  donVi: "perPax",
  gia: { adult: 500000, child: 350000, senior: null, infant: 0 },
  ghiChu: { child: " Từ 1m đến 1m3 ", senior: "", infant: null },
  phiDon: { moiKhach: 50000, xeRieng: null },
  moTa: "  ",
});

test("thân hợp lệ: cắt khoảng trắng tên, chuỗi rỗng thành null, giá để trống thành null", () => {
  const k = kiemDichVu(hop());
  assert.deepEqual(k, {
    ok: true,
    giaTri: {
      ten: "Tour 4 đảo", donVi: "perPax", gia: { adult: 500000, child: 350000, senior: null, infant: 0 },
      ghiChu: { child: "Từ 1m đến 1m3", senior: null, infant: null }, phiDon: { moiKhach: 50000, xeRieng: null }, moTa: null,
    },
  });
});

test("ghiChu, phiDon, moTa vắng mặt = để trống; đơn vị theo nhóm per5Pax hợp lệ", () => {
  const k = kiemDichVu({ ten: "Cano riêng", donVi: "per5Pax", gia: { adult: 3000000 } });
  assert.ok(k.ok);
  if (k.ok) assert.deepEqual(k.giaTri, { ten: "Cano riêng", donVi: "per5Pax", gia: { adult: 3000000, child: null, senior: null, infant: null }, ghiChu: { child: null, senior: null, infant: null }, phiDon: { moiKhach: null, xeRieng: null }, moTa: null });
});

test("từ chối: tên trống / quá dài, đơn vị lạ, giá người lớn thiếu / âm / lẻ / chuỗi / vượt trần, giá khác sai, ghi chú dài, phí đưa đón vượt trần, mô tả dài", () => {
  const sai: [string, unknown][] = [
    ["không phải đối tượng", null],
    ["tên trống", { ...hop(), ten: "   " }],
    ["tên không phải chữ", { ...hop(), ten: 5 }],
    ["tên quá dài", { ...hop(), ten: "a".repeat(TEN_TOI_DA + 1) }],
    ["đơn vị lạ", { ...hop(), donVi: "perDay" }],
    ["đơn vị per1Pax", { ...hop(), donVi: "per1Pax" }],
    ["thiếu giá", { ...hop(), gia: undefined }],
    ["giá người lớn null", { ...hop(), gia: { adult: null } }],
    ["giá người lớn âm", { ...hop(), gia: { adult: -1 } }],
    ["giá người lớn lẻ", { ...hop(), gia: { adult: 1.5 } }],
    ["giá người lớn là chuỗi", { ...hop(), gia: { adult: "500000" } }],
    ["giá người lớn vượt trần", { ...hop(), gia: { adult: MAX_AMOUNT_VND + 1 } }],
    ["giá trẻ em âm", { ...hop(), gia: { adult: 1, child: -5 } }],
    ["ghi chú quá dài", { ...hop(), ghiChu: { child: "a".repeat(GHI_CHU_TOI_DA + 1) } }],
    ["ghi chú là số", { ...hop(), ghiChu: { infant: 3 } }],
    ["phí mỗi khách vượt trần", { ...hop(), phiDon: { moiKhach: TRAN_PHI_DON_MOI_KHACH + 1, xeRieng: null } }],
    ["phí xe riêng vượt trần", { ...hop(), phiDon: { moiKhach: null, xeRieng: TRAN_PHI_DON_XE_RIENG + 1 } }],
    ["phí âm", { ...hop(), phiDon: { moiKhach: -1, xeRieng: null } }],
    ["mô tả quá dài", { ...hop(), moTa: "a".repeat(MO_TA_TOI_DA + 1) }],
  ];
  for (const [ten, than] of sai) {
    const k = kiemDichVu(than);
    assert.equal(k.ok, false, ten);
    if (!k.ok) assert.match(k.cau, /[À-ỹ]/, `${ten}: câu báo tiếng Việt có dấu`);
  }
});

test("biên: giá 0 và đúng trần đều được", () => {
  assert.ok(kiemDichVu({ ...hop(), gia: { adult: 0 }, phiDon: { moiKhach: TRAN_PHI_DON_MOI_KHACH, xeRieng: TRAN_PHI_DON_XE_RIENG } }).ok);
  assert.ok(kiemDichVu({ ...hop(), gia: { adult: MAX_AMOUNT_VND } }).ok);
});
