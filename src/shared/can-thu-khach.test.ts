// ADR-0284 Đ5, Đ6, Đ7 và ADR-0287 (lát L4a): Phải thu của khách, số hướng dẫn viên cần thu, số vượt tổng — luật thuần. Đáp án lấy ở ví dụ 1–5 của ADR-0284 và bảng của ADR-0287.
import { test } from "node:test";
import assert from "node:assert/strict";
import { CAU_KHONG_NHO_THU_HO, canThuKhach, cauVuotTong, dongCanThu, phaiThuKhach, soCanThu, soVuotTong, type CanThuKhachDto } from "./can-thu-khach.ts";
import { CHU_TAM } from "./so-luong-a-chu-tam.ts";

const vnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
const chu = (c: CanThuKhachDto) => dongCanThu(c, vnd).map((d) => d.chu);

test("Phải thu = max(0, còn lại − K): ví dụ 1, 2, 5 và ca vượt", () => {
  assert.equal(phaiThuKhach({ conLai: 1_050_000, k: 500_000 }), 550_000);
  assert.equal(phaiThuKhach({ conLai: 1_050_000, k: 1_050_000 }), 0);
  assert.equal(phaiThuKhach({ conLai: 2_000_000, k: 500_000 }), 1_500_000);
  assert.equal(phaiThuKhach({ conLai: 225_000, k: 500_000 }), 0);
});

test("số cần thu = min(phần Tour Đảo còn phải trả, max(0, X − M))", () => {
  assert.equal(soCanThu({ phanConLai: 550_000, x: 550_000, m: 0 }), 550_000);
  assert.equal(soCanThu({ phanConLai: 250_000, x: 550_000, m: 300_000 }), 250_000);
  assert.equal(soCanThu({ phanConLai: 1_050_000, x: 550_000, m: 0 }), 550_000, "nhờ ít hơn số khách còn phải trả");
  assert.equal(soCanThu({ phanConLai: 100_000, x: 550_000, m: 0 }), 100_000, "khách đã trả thêm cho đối tác");
  assert.equal(soCanThu({ phanConLai: 0, x: 550_000, m: 300_000 }), 0, "bớt khách sau khi đã thu một phần");
  assert.equal(soCanThu({ phanConLai: 550_000, x: 550_000, m: 800_000 }), 0, "thu quá");
  assert.equal(soCanThu({ phanConLai: 1_050_000, x: 0, m: 0 }), 0, "không nhờ thu hộ");
});

test("số vượt tổng: thu 800.000 ⇒ 250.000; bớt khách ⇒ 275.000; không vượt ⇒ 0; câu cảnh báo đúng chữ ADR", () => {
  assert.equal(soVuotTong({ phaiThu: 1_050_000, k: 500_000, t: 800_000 }), 250_000);
  assert.equal(soVuotTong({ phaiThu: 525_000, k: 500_000, t: 300_000 }), 275_000);
  assert.equal(soVuotTong({ phaiThu: 1_050_000, k: 500_000, t: 550_000 }), 0);
  assert.equal(cauVuotTong(250_000, vnd), "Hai số đã trả cộng lại vượt tổng 250.000 ₫");
  assert.equal(cauVuotTong(0, vnd), null);
});

test("trạng thái của hướng dẫn viên theo bảng ADR-0287: cần thu, chờ Kế toán, đã thu hộ đủ, còn thiếu, huỷ khoản báo sai", () => {
  const c = (phanConLai: number, m: number, mCho: number) => canThuKhach({ phanConLai, x: 550_000, m, mCho });
  assert.deepEqual(chu(c(550_000, 0, 0)), ["Cần thu của khách: 550.000 ₫ tiền mặt"], "trước khi thu; cũng là dòng 4, khoản báo sai đã huỷ");
  assert.deepEqual(c(0, 550_000, 550_000), { trangThai: "cho_xac_nhan", canThu: 0, choXacNhan: 550_000, daThuHo: null });
  assert.deepEqual(chu(c(0, 550_000, 550_000)), ["Đã báo thu, chờ Kế toán xác nhận: 550.000 ₫"], "dòng 1: chưa gọi là đã thu hộ đủ");
  assert.deepEqual(c(0, 550_000, 0), { trangThai: "da_thu_du", canThu: 0, choXacNhan: 0, daThuHo: 550_000 });
  assert.deepEqual(chu(c(0, 550_000, 0)), ["Đã thu hộ đủ 550.000 ₫"], "dòng 2");
  assert.deepEqual(chu(c(250_000, 300_000, 300_000)), ["Cần thu của khách: 250.000 ₫ tiền mặt", "Đã báo thu, chờ Kế toán xác nhận: 300.000 ₫"], "dòng 3");
  assert.deepEqual(chu(c(0, 800_000, 0)), ["Đã thu hộ đủ 550.000 ₫"], "thu quá: nói số được nhờ");
});

test("không nhờ thu hộ; khách đã trả đủ mà chưa thu hộ đồng nào thì KHÔNG nói «đã thu hộ đủ», cũng không lộ X", () => {
  assert.deepEqual(chu(canThuKhach({ phanConLai: 550_000, x: 0, m: 0, mCho: 0 })), [CAU_KHONG_NHO_THU_HO]);
  assert.equal(CAU_KHONG_NHO_THU_HO, "Đối tác không nhờ thu hộ ở đơn này");
  const c = canThuKhach({ phanConLai: 0, x: 550_000, m: 0, mCho: 0 });
  assert.deepEqual(c, { trangThai: "khong_can_thu", canThu: 0, choXacNhan: 0, daThuHo: null });
  assert.deepEqual(chu(c), [CHU_TAM.khongCanThuNua]);
  const thieu = canThuKhach({ phanConLai: 100_000, x: 550_000, m: 0, mCho: 0 });
  assert.ok(!JSON.stringify(thieu).includes("550000"), "số nhờ thu hộ thô không ra khi khác số cần thu");
  assert.deepEqual(chu(canThuKhach({ phanConLai: 550_000, x: 0, m: 100_000, mCho: 100_000 })), ["Đã báo thu, chờ Kế toán xác nhận: 100.000 ₫"], "thu dù không được nhờ: vẫn báo khoản chờ");
});
