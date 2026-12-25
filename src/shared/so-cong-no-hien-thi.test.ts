import { test } from "node:test";
import assert from "node:assert/strict";
import { cauSoDu, khopTen, nhanDonTrongSo, qua, xepBen } from "./so-cong-no-hien-thi.ts";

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
  assert.deepEqual(Object.entries(m.NHAN_LOC), [["tat_ca", "Tất cả"], ["dang_giu", "Đang giữ"], ["cong_ty_no", "Công ty nợ"], ["nop_truoc", "Nộp trước"]]);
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
