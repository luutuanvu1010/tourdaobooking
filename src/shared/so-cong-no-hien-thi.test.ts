import { test } from "node:test";
import assert from "node:assert/strict";
import { cauSoDu, khopTen, nhanDonTrongSo, qua, xepBen, cauSoDuRong, khoanSoDuCuaBen } from "./so-cong-no-hien-thi.ts";

const vnd = (n: number) => `${n} ₫`;

test("nhãn đơn trong sổ: huỷ + bên đang giữ ⇒ «Đã huỷ — cọc còn giữ»; huỷ + công ty nợ ⇒ «Đã huỷ»; không đơn ⇒ «Không gắn đơn»; mốc Đã giao / Hoàn thành theo trangThaiHienThi", () => {
  assert.equal(nhanDonTrongSo({ status: "cancelled", deliveredAt: null, completedAt: null }, true), "Đã huỷ — cọc còn giữ");
  assert.equal(nhanDonTrongSo({ status: "cancelled", deliveredAt: null, completedAt: null }, false), "Đã huỷ");
  assert.equal(nhanDonTrongSo(null, true), "Không gắn đơn");
  assert.equal(nhanDonTrongSo({ status: "confirmed", deliveredAt: "x", completedAt: null }, true), "Đối tác đã trả đủ");
  assert.equal(nhanDonTrongSo({ status: "confirmed", deliveredAt: "x", completedAt: "y" }, false), "Hoàn thành");
});

test("câu số dư nói bằng lời, không dấu âm", () => {
  assert.equal(cauSoDu(1_750_000, vnd), "Đang giữ 1750000 ₫");
  assert.equal(cauSoDu(-90_000, vnd), "Công ty nợ 90000 ₫");
  assert.equal(cauSoDu(0, vnd), "Không còn số dư");
});

test("lọc, xếp, tìm không dấu", () => {
  assert.deepEqual([qua("dang_giu", 1), qua("dang_giu", -1), qua("cong_ty_no", -1), qua("tat_ca", -1)], [true, false, true, true]);
  const ds = [{ ten: "Bình", dangGiu: 10 }, { ten: "An", dangGiu: -50 }, { ten: "Đại Lý A", dangGiu: 30 }];
  assert.deepEqual(xepBen(ds, "so_tien").map((b) => b.ten), ["An", "Đại Lý A", "Bình"]);
  assert.deepEqual(xepBen(ds, "ten").map((b) => b.ten)[0], "An");
  assert.ok(khopTen("Đại Lý A", "dai ly"));
  assert.ok(!khopTen("Nam HDV", "dai"));
});

// ADR-0281 Đ3 mục 2 (chủ duyệt 22/12/2026): tên khoản «Đối tác nộp trước», dạng ngắn «Nộp trước». Hàng danh sách và câu đầu trang chi tiết: số dư còn lại (nếu khác 0) trước, rồi «Nộp trước …».
test("ADR-0281: câu số dư kèm khoản nộp trước — ba ca của tiêu chí 9; nút lọc «Nộp trước»; tên ô và nhóm", async () => {
  const m = await import("./so-cong-no-hien-thi.ts");
  assert.equal(m.cauSoDu(0, vnd, 250_000), "Nộp trước 250000 ₫", "ca (i): không còn «Công ty nợ»");
  assert.equal(m.cauSoDu(-100_000, vnd, 250_000), "Công ty nợ 100000 ₫ · Nộp trước 250000 ₫", "ca (ii)");
  assert.equal(m.cauSoDu(100_000, vnd, 250_000), "Đang giữ 100000 ₫ · Nộp trước 250000 ₫", "ca (iii)");
  assert.equal(m.cauSoDu(-90_000, vnd, 0), "Công ty nợ 90000 ₫", "không có khoản nộp trước ⇒ như cũ");
  assert.equal(m.cauSoDu(0, vnd), "Không còn số dư");
  assert.deepEqual(Object.entries(m.NHAN_LOC), [["tat_ca", "Tất cả"], ["dang_giu", "Đang giữ"], ["cong_ty_no", "Công ty nợ"], ["no_theo_so", "Đối tác nợ theo sổ"], ["nop_truoc", "Nộp trước"]], "«Đối tác nợ theo sổ» (ADR-0283 Đ11) chỉ hiện trên màn khi có đơn luật sổ mới còn nợ");
  // Đối tác chỉ có khoản nộp trước nằm ở «Nộp trước», KHÔNG nằm ở «Công ty nợ»; có cả hai thì nằm ở cả hai.
  assert.deepEqual([m.qua("nop_truoc", 0, 250_000), m.qua("cong_ty_no", 0, 250_000), m.qua("dang_giu", 0, 250_000), m.qua("tat_ca", 0, 250_000)], [true, false, false, true]);
  assert.deepEqual([m.qua("nop_truoc", -100_000, 250_000), m.qua("cong_ty_no", -100_000, 250_000), m.qua("nop_truoc", -100_000, 0), m.qua("nop_truoc", 5)], [true, true, false, false]);
  assert.deepEqual([m.TEN_NOP_TRUOC, m.TEN_NOP_TRUOC_NGAN], ["Đối tác nộp trước", "Nộp trước"]);
});

test("đơn huỷ theo luật sổ mới (ADR-0284 Đ8 mục 1): bên đặt không bao giờ mang nhãn «cọc còn giữ»; nhân viên cầm tiền mặt thì vẫn mang", () => {
  const huy = { status: "cancelled" as const, deliveredAt: null, completedAt: null };
  assert.equal(nhanDonTrongSo(huy, true, true), "Đã huỷ");
  assert.equal(nhanDonTrongSo(huy, true, false), "Đã huỷ — cọc còn giữ");
});

// ADR-0283 Đ11 (lát L6): bên có đơn theo luật sổ mới — từng phía một số, không bù nhau; bên chỉ có đơn luật cũ giữ đúng câu cũ.
test("câu số dư, lọc, xếp, dòng bảng kiểm khoá tháng của bên có đơn luật sổ mới; đơn luật cũ không đổi", async () => {
  const m = await import("./so-cong-no-hien-thi.ts");
  const soMoi = { dangGiu: 200_000, congTyNo: 50_000, noTheoSo: 70_000 };
  assert.equal(m.cauSoDuCuaBen({ soDu: 200_000, nopTruoc: 9, soMoi }, vnd), "Đang giữ 200000 ₫ · Công ty nợ 50000 ₫ · Đối tác nợ theo sổ 70000 ₫ · Nộp trước 9 ₫");
  for (const [soDu, nopTruoc] of [[5, 0], [-5, 0], [0, 0], [0, 7], [-5, 7], [5, undefined]] as const) assert.equal(m.cauSoDuCuaBen({ soDu, nopTruoc }, vnd), cauSoDu(soDu, vnd, nopTruoc));
  assert.deepEqual((["tat_ca", "dang_giu", "cong_ty_no", "no_theo_so", "nop_truoc"] as const).map((k) => m.qua(k, 0, 0, { dangGiu: 0, congTyNo: 0, noTheoSo: 1 })), [true, false, false, true, false]);
  assert.deepEqual([m.qua("no_theo_so", 5), m.qua("cong_ty_no", -5), m.qua("cong_ty_no", 5, 0, soMoi)], [false, true, true]);
  assert.deepEqual(m.xepBen([{ ten: "A", dangGiu: 60_000 }, { ten: "B", dangGiu: 0, soMoi: { dangGiu: 0, congTyNo: 0, noTheoSo: 70_000 } }], "so_tien").map((b) => b.ten), ["B", "A"]);
  assert.deepEqual(m.dongKiemThang({ soDu: 0 }), [{ nhan: "Số dư", so: 0 }]);
  assert.deepEqual(m.dongKiemThang({ soDu: -3 }), [{ nhan: "Số dư", so: -3 }]);
  assert.deepEqual(m.dongKiemThang({ soDu: 0, nopTruoc: 1, noTheoSo: 2, congTyNo: 3 }).map((d) => [d.nhan, d.so]), [["Đối tác nợ theo sổ", 2], ["Công ty nợ", 3], ["Nộp trước", 1]]);
  assert.deepEqual(m.dongKiemThang({ soDu: 4, nopTruoc: 1 }).map((d) => d.nhan), ["Số dư", "Nộp trước"]);
  assert.deepEqual([m.chungTuHopLe("PC-12/26"), m.chungTuHopLe(""), m.chungTuHopLe("0912 345 678"), m.chungTuHopLe("x".repeat(41))], [true, true, false, false]);
  assert.deepEqual([m.ghiChuChungTu("  "), m.ghiChuChungTu(" PC 7 ")], [null, "Số chứng từ: PC 7"]);
});

test("số dư ròng của bên có đơn cách mới: nói rõ ai nợ ai; từng khoản của câu số dư bỏ số 0; bên chỉ có đơn cũ thì không có khoản nào", () => {
  const v = (n: number) => `${n}đ`;
  assert.equal(cauSoDuRong("Đại Lý Một", 745_000, true, v), "Bù trừ các số trên, không tính nộp trước: Đại Lý Một nợ Công ty 745000đ. ✓ Khớp với sổ");
  assert.equal(cauSoDuRong("Đại Lý Một", -10, false, v), "Bù trừ các số trên: Công ty nợ Đại Lý Một 10đ. ✓ Khớp với sổ");
  assert.equal(cauSoDuRong("Đại Lý Một", 0, false, v), "Bù trừ các số trên: không bên nào nợ bên nào. ✓ Khớp với sổ");
  assert.deepEqual(khoanSoDuCuaBen({ nopTruoc: 5, soMoi: { dangGiu: 0, congTyNo: 3, noTheoSo: 0 } }), [{ nhan: "Công ty nợ", so: 3 }, { nhan: "Nộp trước", so: 5 }]);
  assert.deepEqual(khoanSoDuCuaBen({ nopTruoc: 5 }), []);
});
