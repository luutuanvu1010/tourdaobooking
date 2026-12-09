// Luật hiện / ẩn ô «Điểm đến» (ADR-0253 Đ1.6): MỘT hàm thuần dùng chung máy chủ và giao diện.
import { test } from "node:test";
import assert from "node:assert/strict";
import { diemDenChonDuoc, hienBoLocDiemDen } from "./diem-den.ts";
import type { DiemDenDto } from "./contracts.ts";

const KH: DiemDenDto = { ma: "DD_AAAAAAAA", ten: "Khánh Hoà", dangBat: true, macDinh: true };
const PQ: DiemDenDto = { ma: "DD_BBBBBBBB", ten: "Phú Quốc", dangBat: true, macDinh: false };
const PQ_TAT: DiemDenDto = { ...PQ, dangBat: false };
const DN: DiemDenDto = { ma: "DD_CCCCCCCC", ten: "Đà Nẵng", dangBat: true, macDinh: false };

test("hienBoLocDiemDen: một điểm đến ⇒ ẩn; hai điểm đến mà một đang tắt ⇒ VẪN hiện (bộ lọc, nhãn của đơn cũ)", () => {
  assert.equal(hienBoLocDiemDen([]), false);
  assert.equal(hienBoLocDiemDen([KH]), false);
  assert.equal(hienBoLocDiemDen([KH, PQ_TAT]), true);
  assert.equal(hienBoLocDiemDen([KH, PQ]), true);
});

test("diemDenChonDuoc: hai điểm đến mà một tắt ⇒ không hiện ô chọn, chỉ chọn được điểm đến đang bật; mặc định tìm bằng cờ", () => {
  assert.deepEqual(diemDenChonDuoc([KH, PQ_TAT]), { hien: false, chon: [KH], macDinh: KH.ma });
});

test("diemDenChonDuoc: hai điểm đến đang bật ⇒ hiện; `chon` chỉ gồm điểm đến đang bật, giữ thứ tự", () => {
  const r = diemDenChonDuoc([PQ, KH, { ...DN, dangBat: false }]);
  assert.equal(r.hien, true);
  assert.deepEqual(r.chon.map((d) => d.ma), [PQ.ma, KH.ma]);
  assert.equal(r.macDinh, KH.ma);
});

test("diemDenChonDuoc: một điểm đến ⇒ không hiện; danh sách rỗng ⇒ không hiện, mặc định rỗng", () => {
  assert.deepEqual(diemDenChonDuoc([KH]), { hien: false, chon: [KH], macDinh: KH.ma });
  assert.deepEqual(diemDenChonDuoc([]), { hien: false, chon: [], macDinh: "" });
});
