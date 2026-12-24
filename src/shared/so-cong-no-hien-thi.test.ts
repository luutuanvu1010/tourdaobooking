import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CAU_DAN_THE, CAU_KHONG_AI_NO, NHAN_LOC_NO, NUT_MO_PHIEU, O_TONG_NO, TEN_THE, cauChoXacNhan, cauHangNo, cauSoDu, conLaiCuaDonNo, khopTen, nhanDonTrongSo, qua, quaLocNo, xepBen,
} from "./so-cong-no-hien-thi.ts";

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

// ---- Thẻ «Đối tác nợ» (đặc tả docs/superpowers/specs/2026-12-24-man-tong-no-doi-tac.md, chủ duyệt 24/12/2026 — chữ theo cột khuyến nghị của câu hỏi 2) ----
const hangNo = (them: Partial<{ soDon: number; no: number; canTraLai: number; traSau: number; thanhToanNgay: number; quaHan: number; choXacNhan: number }> = {}) =>
  ({ soDon: 1, no: 0, canTraLai: 0, traSau: 0, thanhToanNgay: 0, quaHan: 0, choXacNhan: 0, ...them });
const vndVn = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;

test("thẻ «Đối tác nợ»: tên hai thẻ, hai câu dẫn, bốn tên ô tổng, bảy nút lọc đúng chữ chủ đã duyệt", () => {
  assert.deepEqual(TEN_THE, { giu: "Tiền đang giữ", no: "Đối tác nợ" });
  assert.deepEqual(CAU_DAN_THE, { giu: "Theo sổ: ai đang cầm tiền của Công ty.", no: "Theo Phiếu công nợ: đối tác còn phải trả Tour Đảo." });
  assert.deepEqual(O_TONG_NO, { quaHan: "Quá hạn", traSauTrongHan: "Trả sau trong hạn", thanhToanNgay: "Thanh toán ngay chưa trả", canTraLai: "Tour Đảo cần trả lại đối tác" });
  assert.deepEqual(Object.values(NHAN_LOC_NO), ["Tất cả", "Quá hạn", "Trả sau", "Thanh toán ngay", "Cần trả lại", "Có khoản chờ", "Khách lẻ"]);
  assert.equal(CAU_KHONG_AI_NO, "Không đối tác nào đang nợ Tour Đảo.");
  assert.equal(NUT_MO_PHIEU, "Mở Phiếu");
});

test("thẻ «Đối tác nợ»: câu của một hàng đúng ba ví dụ của đặc tả (ví dụ 1, 3, 4)", () => {
  assert.equal(cauHangNo(hangNo({ soDon: 2, no: 1_447_500, traSau: 450_000, thanhToanNgay: 997_500 }), vndVn), "2 đơn · 1.447.500 ₫ · trong đó trả sau 450.000 ₫", "ví dụ 1");
  assert.equal(cauHangNo(hangNo({ canTraLai: 50_000 }), vndVn), "Tour Đảo cần trả lại đối tác 50.000 ₫", "ví dụ 3");
  assert.equal(cauHangNo(hangNo({ soDon: 2, no: 300_000, thanhToanNgay: 300_000, canTraLai: 50_000 }), vndVn), "Đối tác nợ Tour Đảo 300.000 ₫ · Tour Đảo cần trả lại đối tác 50.000 ₫", "ví dụ 4");
  assert.equal(cauHangNo(hangNo({ soDon: 1, no: 997_500, thanhToanNgay: 997_500 }), vndVn), "1 đơn · 997.500 ₫", "không có đơn trả sau thì không có vế «trong đó trả sau»");
  assert.equal(cauHangNo(hangNo({ soDon: 3, no: 300_000, traSau: 100_000, canTraLai: 50_000 }), vndVn), "Đối tác nợ Tour Đảo 300.000 ₫ · trong đó trả sau 100.000 ₫ · Tour Đảo cần trả lại đối tác 50.000 ₫");
});

test("thẻ «Đối tác nợ»: câu khoản chờ (ví dụ 6) và số còn lại của một đơn nói bằng lời khi Tour Đảo cần trả lại", () => {
  assert.equal(cauChoXacNhan(vndVn(997_500)), "trong đó 997.500 ₫ chờ Kế toán xác nhận");
  assert.deepEqual(conLaiCuaDonNo(997_500), { nhan: "Công nợ còn lại", soTien: 997_500 });
  assert.deepEqual(conLaiCuaDonNo(-50_000), { nhan: "Tour Đảo cần trả lại đối tác", soTien: 50_000 });
});

test("thẻ «Đối tác nợ»: nút lọc chọn đúng hàng", () => {
  const a = hangNo({ no: 1_447_500, traSau: 450_000, thanhToanNgay: 997_500, choXacNhan: 997_500 });
  const b = hangNo({ no: 300_000, thanhToanNgay: 300_000, canTraLai: 50_000 });
  const x = hangNo({ no: 300_000, traSau: 300_000, quaHan: 300_000 });
  const ma = (loc: Parameters<typeof quaLocNo>[0]) => [a, b, x].map((h) => quaLocNo(loc, h));
  assert.deepEqual(ma("tat_ca"), [true, true, true]);
  assert.deepEqual(ma("qua_han"), [false, false, true]);
  assert.deepEqual(ma("tra_sau"), [true, false, true]);
  assert.deepEqual(ma("thanh_toan_ngay"), [true, true, false]);
  assert.deepEqual(ma("can_tra_lai"), [false, true, false]);
  assert.deepEqual(ma("co_khoan_cho"), [true, false, false]);
});
