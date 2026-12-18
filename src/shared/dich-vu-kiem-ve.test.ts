// Luật màn «Dịch vụ cần kiểm vé» (ADR-0136 Đ1; ADR-0276 Đ1): dòng dịch vụ thắng dòng nhóm, không có dòng nào = CẦN theo mặc định (trước 18/12/2026: không cần), chỉ dịch vụ đang bán.
import { test } from "node:test";
import assert from "node:assert/strict";
import { caNhomCanKiem, cauHoiNgungBan, demKiemVe, kiemVeCua, locNhomKiemVe, moSanNhomKiemVe, nhanNguonKiemVe, xepNhomKiemVe } from "./dich-vu-kiem-ve.ts";

const dv = [
  { code: "VB350", ten: "Vé Vinwonders + buffet 350", dangBan: true, groupCode: "VIN" },
  { code: "VTC", ten: "Vé Vinwonders tiêu chuẩn", dangBan: true, groupCode: "VIN" },
  { code: "CU", ten: "Vé đã ngưng", dangBan: false, groupCode: "VIN" },
  { code: "SM1", ten: "Vé Hòn Tằm", dangBan: true, groupCode: "HTA" },
  { code: "LE", ten: "Vé lẻ", dangBan: true, groupCode: null },
];
const nhom = [{ code: "VIN", ten: "Vinwonders" }, { code: "HTA", ten: "Hòn Tằm" }, { code: "RONG", ten: "Nhóm rỗng" }];

test("không có cờ (ADR-0276 Đ1): mọi vé đang CẦN kiểm theo mặc định, cả nhóm hiện là cần; bỏ dịch vụ ngưng bán và nhóm rỗng; chưa phân loại đứng cuối, không đặt được cả nhóm", () => {
  const r = xepNhomKiemVe(dv, nhom, []);
  assert.deepEqual(r.map((n) => n.ma), ["VIN", "HTA", null]);
  assert.deepEqual(r[0]!.dichVu.map((d) => d.ma), ["VB350", "VTC"]);
  assert.ok(r.every((n) => n.soCan === n.dichVu.length && n.dichVu.every((d) => d.can && !d.rieng && !d.theoNhom)), "không dòng nào ⇒ mọi vé cần, không đặt riêng, không theo dòng nhóm");
  assert.deepEqual(r.map((n) => n.caNhomCan), [true, true, false], "nhóm không có dòng hiện là đang cần (gạt tắt mới ghi dòng «không cần»); chưa phân loại không có công tắc nhóm");
  assert.equal(demKiemVe(r[0]!), "2/2 vé cần kiểm", "câu đếm luôn nói tổng số vé của nhóm");
  assert.equal(nhanNguonKiemVe(r[0]!.dichVu[0]!), "Mặc định: cần kiểm", "vé trong nhóm KHÔNG có dòng nhóm: theo mặc định, không ghi «Theo nhóm»");
  assert.equal(nhanNguonKiemVe(r[2]!.dichVu[0]!), "Mặc định: cần kiểm", "vé chưa phân loại; chữ chủ duyệt 18/12 thay «Mặc định: không cần kiểm»");
  assert.equal(nhanNguonKiemVe({ rieng: false, theoNhom: false }), "Mặc định: cần kiểm", "màn đủ gọi bằng hai cờ, không cần dựng cả dòng");
});

test("dòng riêng «cần» cho một vé: vé đó là đặt riêng; vé kia vẫn cần theo mặc định", () => {
  const r = xepNhomKiemVe(dv, nhom, [{ pham: "SERVICE", ma: "VB350", canXacNhan: true }]);
  const [a, b] = r[0]!.dichVu;
  assert.deepEqual([a!.can, a!.rieng, b!.can, b!.rieng], [true, true, true, false]);
  assert.equal(nhanNguonKiemVe(a!), "Đặt riêng cho vé này");
  assert.equal(nhanNguonKiemVe(b!), "Mặc định: cần kiểm");
  assert.equal(demKiemVe(r[0]!), "2/2 vé cần kiểm");
});

test("đường miễn (ADR-0276 Đ1): dòng riêng «không cần» tắt đúng một vé; dòng nhóm «không cần» tắt cả nhóm, vé theo nhóm ghi «Theo nhóm», dòng riêng «cần» vẫn thắng", () => {
  const mot = xepNhomKiemVe(dv, nhom, [{ pham: "SERVICE", ma: "VTC", canXacNhan: false }]);
  assert.deepEqual(mot[0]!.dichVu.map((d) => [d.can, d.rieng]), [[true, false], [false, true]]);
  assert.equal(demKiemVe(mot[0]!), "1/2 vé cần kiểm");
  assert.equal(nhanNguonKiemVe(mot[0]!.dichVu[1]!), "Đặt riêng cho vé này");
  const nhomTat = xepNhomKiemVe(dv, nhom, [{ pham: "GROUP", ma: "VIN", canXacNhan: false }, { pham: "SERVICE", ma: "VTC", canXacNhan: true }]);
  assert.equal(nhomTat[0]!.caNhomCan, false);
  assert.deepEqual(nhomTat[0]!.dichVu.map((d) => [d.can, d.rieng, d.theoNhom]), [[false, false, true], [true, true, false]]);
  assert.equal(nhanNguonKiemVe(nhomTat[0]!.dichVu[0]!), "Theo nhóm");
  assert.equal(demKiemVe(nhomTat[0]!), "1/2 vé cần kiểm");
  assert.deepEqual([nhomTat[1]!.caNhomCan, nhomTat[1]!.soCan], [true, 1], "nhóm khác không đổi");
  const caNhom = xepNhomKiemVe(dv, nhom, [{ pham: "GROUP", ma: "VIN", canXacNhan: false }]);
  assert.equal(demKiemVe(caNhom[0]!), "Không có vé cần kiểm (2 vé)");
});

test("nhóm cần ghi rõ, dòng riêng không cần: dòng riêng thắng; vé còn lại ghi «Theo nhóm»", () => {
  const r = xepNhomKiemVe(dv, nhom, [{ pham: "GROUP", ma: "VIN", canXacNhan: true }, { pham: "SERVICE", ma: "VTC", canXacNhan: false }]);
  assert.equal(r[0]!.caNhomCan, true);
  assert.deepEqual(r[0]!.dichVu.map((d) => d.can), [true, false]);
  assert.equal(nhanNguonKiemVe(r[0]!.dichVu[0]!), "Theo nhóm");
});

test("màn đủ (ADR-0276 Đ1): kiemVeCua và caNhomCanKiem đọc cùng mặc định «cần» — không dòng nào thì cần; dòng nhóm «không cần» tắt; dòng riêng thắng", () => {
  assert.deepEqual(kiemVeCua("VB350", "VIN", []), { can: true, rieng: false, theoNhom: false });
  assert.deepEqual(kiemVeCua("LE", null, []), { can: true, rieng: false, theoNhom: false });
  const nhomTat = [{ pham: "GROUP" as const, ma: "VIN", canXacNhan: false }];
  assert.deepEqual(kiemVeCua("VB350", "VIN", nhomTat), { can: false, rieng: false, theoNhom: true });
  assert.deepEqual(kiemVeCua("VB350", "VIN", [...nhomTat, { pham: "SERVICE" as const, ma: "VB350", canXacNhan: true }]), { can: true, rieng: true, theoNhom: false });
  assert.deepEqual(kiemVeCua("LE", null, [{ pham: "SERVICE" as const, ma: "LE", canXacNhan: false }]), { can: false, rieng: true, theoNhom: false });
  assert.equal(caNhomCanKiem("VIN", []), true, "nhóm không có dòng: đang cần");
  assert.equal(caNhomCanKiem("VIN", nhomTat), false);
  assert.equal(caNhomCanKiem("HTA", nhomTat), true);
  assert.equal(caNhomCanKiem("VIN", [{ pham: "GROUP", ma: "VIN", canXacNhan: true }]), true);
});

test("tìm không phân biệt dấu; khớp tên nhóm thì giữ cả nhóm; để trống giữ nguyên", () => {
  const r = xepNhomKiemVe(dv, nhom, []);
  assert.deepEqual(locNhomKiemVe(r, "BUFFET").map((n) => n.dichVu.map((d) => d.ma)), [["VB350"]]);
  assert.deepEqual(locNhomKiemVe(r, "hon tam").map((n) => n.ma), ["HTA"]);
  assert.equal(locNhomKiemVe(r, "  ").length, 3);
});

test("nhóm nào mở sẵn (ADR-0276): chỉ còn một nhóm, đang tìm, hoặc nhóm có vé KHÔNG cần kiểm (ngoại lệ so với mặc định «cần»); nhóm mọi vé đều cần thì gập", () => {
  // Trước ADR-0276 ngoại lệ là «vé cần kiểm» nên nhóm có vé cần kiểm mở sẵn; nay mặc định là cần, ngoại lệ là vé được miễn — giữ luật cũ thì gần như mọi nhóm đều mở sẵn.
  const macDinh = xepNhomKiemVe(dv, nhom, []);
  assert.deepEqual(macDinh.map((n) => moSanNhomKiemVe(macDinh, n, false)), [false, false, false], "theo mặc định mọi vé đều cần kiểm: không nhóm nào có ngoại lệ, gập hết");
  assert.equal(moSanNhomKiemVe([macDinh[0]!], macDinh[0]!, false), true, "màn chỉ có một nhóm: mở sẵn");
  assert.equal(moSanNhomKiemVe(macDinh, macDinh[1]!, true), true, "đang tìm: mở hết");
  const motVeMien = xepNhomKiemVe(dv, nhom, [{ pham: "SERVICE", ma: "SM1", canXacNhan: false }]);
  assert.deepEqual(motVeMien.map((n) => moSanNhomKiemVe(motVeMien, n, false)), [false, true, false], "chỉ nhóm có vé được miễn mở sẵn");
  const nhomMien = xepNhomKiemVe(dv, nhom, [{ pham: "GROUP", ma: "VIN", canXacNhan: false }, { pham: "SERVICE", ma: "LE", canXacNhan: false }]);
  assert.deepEqual(nhomMien.map((n) => moSanNhomKiemVe(nhomMien, n, false)), [true, false, true], "cả nhóm được miễn, và vé chưa phân loại được miễn: mở sẵn");
  const ghiRoCan = xepNhomKiemVe(dv, nhom, [{ pham: "GROUP", ma: "VIN", canXacNhan: true }, { pham: "SERVICE", ma: "VB350", canXacNhan: true }]);
  assert.deepEqual(ghiRoCan.map((n) => moSanNhomKiemVe(ghiRoCan, n, false)), [false, false, false], "dòng «cần» ghi rõ không phải ngoại lệ: vẫn gập");
});

test("hỏi lại trước khi Ngừng bán: đúng chữ chủ chọn (B-5 (1), 9/11), có tên dịch vụ ở tiêu đề", () => {
  assert.deepEqual(cauHoiNgungBan("Vé Hòn Tằm"), {
    tieuDe: "Ngừng bán Vé Hòn Tằm?",
    hauQua: "Người lập đơn không chọn được dịch vụ này nữa, có hiệu lực ngay cho cả công ty. Đơn đã lập không đổi.",
    nhanNguyHiem: "Ngừng bán",
    nhanGiu: "Không ngừng",
  });
});
