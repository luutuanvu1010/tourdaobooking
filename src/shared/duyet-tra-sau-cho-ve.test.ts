// Luật thuần ADR-0278 Đ1 (chủ duyệt 2026-12-19): đơn còn thiếu vé thì miễn ở dịch vụ nào, từ chối mã nào; Đ2 mục 6: mốc gốc của hạn trả.
import { test } from "node:test";
import assert from "node:assert/strict";
import { mocGocHanChoVe, xetThieuVe } from "./duyet-tra-sau.ts";

const S = (...m: string[]) => new Set(m);

test("Đ1: không thiếu vé ⇒ đủ, như ADR-0273", () => {
  assert.equal(xetThieuVe({ maThieu: [], canLucDuyet: S(), canLucConVe: null }), "du");
});

test("Đ1: thiếu ở dịch vụ cần kiểm vé, có «Còn vé» và cờ bật ở cả hai lúc ⇒ duyệt lúc chờ vé", () => {
  assert.equal(xetThieuVe({ maThieu: ["VIN"], canLucDuyet: S("VIN"), canLucConVe: S("VIN") }), "cho_ve");
  assert.equal(xetThieuVe({ maThieu: ["VIN", "VIN2"], canLucDuyet: S("VIN", "VIN2"), canLucConVe: S("VIN", "VIN2") }), "cho_ve");
});

test("Đ1 mục 2: thiếu ở dịch vụ «Có vé» không cần kiểm vé ⇒ don_thieu_ve, kể cả khi dịch vụ khác được miễn", () => {
  assert.equal(xetThieuVe({ maThieu: ["THUONG"], canLucDuyet: S(), canLucConVe: S() }), "don_thieu_ve");
  assert.equal(xetThieuVe({ maThieu: ["VIN", "THUONG"], canLucDuyet: S("VIN"), canLucConVe: S("VIN") }), "don_thieu_ve");
  // Cờ bật lúc «Còn vé» nhưng đã tắt lúc duyệt ⇒ không còn là dịch vụ cần kiểm vé ⇒ thiếu vé như thường.
  assert.equal(xetThieuVe({ maThieu: ["VIN"], canLucDuyet: S(), canLucConVe: S("VIN") }), "don_thieu_ve");
});

test("Đ1 mục 1.a, 1.b: cần kiểm vé lúc duyệt nhưng không có «Còn vé», hoặc lúc «Còn vé» chưa gắn cờ ⇒ don_chua_con_ve", () => {
  assert.equal(xetThieuVe({ maThieu: ["VIN"], canLucDuyet: S("VIN"), canLucConVe: null }), "don_chua_con_ve");
  assert.equal(xetThieuVe({ maThieu: ["VIN"], canLucDuyet: S("VIN"), canLucConVe: S() }), "don_chua_con_ve");
});

test("Đ2 mục 6: mốc gốc = mốc muộn hơn của 00:00 ngày đi (giờ Việt Nam) và lúc duyệt", () => {
  const duyetSom = "2026-12-19T03:00:00.000Z";
  assert.equal(mocGocHanChoVe({ ngayDi: "2026-12-25", lucDuyet: duyetSom }), "2026-12-24T17:00:00.000Z"); // 25/12 00:00 giờ VN
  const duyetTrongNgay = "2026-12-25T03:00:00.000Z"; // 25/12 10:00 giờ VN
  assert.equal(mocGocHanChoVe({ ngayDi: "2026-12-25", lucDuyet: duyetTrongNgay }), duyetTrongNgay);
});
