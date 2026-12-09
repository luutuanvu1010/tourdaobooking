// Luật thuần của danh sách Điểm đến (ADR-0253 Đ1): kiểm thân thêm / sửa và chữ nhật ký trước → sau.
import { test } from "node:test";
import assert from "node:assert/strict";
import { kiemThanDiemDenSua, kiemThanDiemDenTao, moTaSuaDiemDen } from "./diem-den-rules.ts";

test("thêm: tên bắt buộc (cắt khoảng trắng), thứ tự mặc định 0, hai dòng chữ mặc định rỗng", () => {
  assert.deepEqual(kiemThanDiemDenTao({ ten: "  Phú   Quốc " }), { ok: true, value: { ten: "Phú Quốc", thuTu: 0, dongThuongHieu: "", khauHieu: "" } });
  assert.equal(kiemThanDiemDenTao({ ten: "" }).ok, false);
  assert.equal(kiemThanDiemDenTao({}).ok, false);
  assert.equal(kiemThanDiemDenTao(null).ok, false);
  assert.equal(kiemThanDiemDenTao({ ten: "x".repeat(61) }).ok, false);
  assert.equal(kiemThanDiemDenTao({ ten: "Đà Lạt", thuTu: -1 }).ok, false);
  assert.equal(kiemThanDiemDenTao({ ten: "Đà Lạt", khauHieu: 5 }).ok, false);
  const r = kiemThanDiemDenTao({ ten: "Đà Lạt", thuTu: 3, dongThuongHieu: "Tour Đảo Đà Lạt", khauHieu: "Thành phố ngàn hoa" });
  assert.deepEqual(r, { ok: true, value: { ten: "Đà Lạt", thuTu: 3, dongThuongHieu: "Tour Đảo Đà Lạt", khauHieu: "Thành phố ngàn hoa" } });
});

test("thêm: lỗi viết tiếng Việt có dấu", () => {
  const r = kiemThanDiemDenTao({ ten: "" });
  assert.ok(!r.ok && /Tên điểm đến/.test(r.message));
});

test("sửa: bắt buộc mốc expectedUpdatedAt và dangBat true/false", () => {
  assert.equal(kiemThanDiemDenSua({ ten: "Phú Quốc", dangBat: true }).ok, false);
  assert.equal(kiemThanDiemDenSua({ ten: "Phú Quốc", expectedUpdatedAt: "x" }).ok, false);
  const r = kiemThanDiemDenSua({ ten: "Phú Quốc", dangBat: true, expectedUpdatedAt: "2026-12-09T00:00:00.000Z", thuTu: 2 });
  assert.deepEqual(r, { ok: true, value: { ten: "Phú Quốc", thuTu: 2, dongThuongHieu: "", khauHieu: "", dangBat: true, expectedUpdatedAt: "2026-12-09T00:00:00.000Z" } });
});

test("chữ nhật ký sửa: nêu từng trường đổi trước → sau; không đổi gì ⇒ rỗng", () => {
  const truoc = { ten: "Phú Quốc", thuTu: 1, dongThuongHieu: "", khauHieu: "", dangBat: false };
  assert.equal(moTaSuaDiemDen(truoc, truoc), "");
  const sau = { ...truoc, ten: "Đảo Phú Quốc", dangBat: true, thuTu: 2 };
  const s = moTaSuaDiemDen(truoc, sau);
  assert.match(s, /tên Phú Quốc → Đảo Phú Quốc/);
  assert.match(s, /thứ tự 1 → 2/);
  assert.match(s, /đang tắt → đang bật/);
  assert.match(moTaSuaDiemDen(truoc, { ...truoc, khauHieu: "Biển xanh" }), /khẩu hiệu «» → «Biển xanh»/);
});
