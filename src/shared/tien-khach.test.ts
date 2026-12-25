// ADR-0284 Đ4 (lát L3): trần của hai số của khách. Đáp án lấy ở «Tiêu chí nghiệm thu» ví dụ 1, 2, 3, 5 của ADR.
import { test } from "node:test";
import assert from "node:assert/strict";
import { moTaSuaTienKhach, phanTourDao, thuHoDienSan, tranKhachDaTra, tranNhoThuHo, xetNhoThuHo, xetSuaTienKhach } from "./tien-khach.ts";

const DON = { phaiThu: 1_050_000, daThu: 0, phanTourDao: 1_050_000, checkin: true, kenhTat: false };
const sua = (k0: number, x0: number, k: number, x: number, them: object = {}) => xetSuaTienKhach({ ...DON, ...them, cu: { k: k0, x: x0 }, moi: { k, x } });
const chup = (serviceId: string, supplierPartyId: string | null) => ({ serviceId, cungUng: { status: "SET", supplierPartyId } }) as never;

test("ví dụ 2: nâng «khách đã trả» 500.000 → 1.050.000 được; thêm một đồng thì không", () => {
  assert.deepEqual(sua(500_000, 0, 1_050_000, 0), { ok: true });
  assert.deepEqual(sua(500_000, 0, 1_050_001, 0), { ok: false, ma: "khach_da_tra_vuot", tran: 1_050_000 });
});

test("ví dụ 3: Tour Đảo đã thu 550.000 rồi mà nâng «khách đã trả» lên 1.050.000 ⇒ từ chối, trần 500.000", () => {
  assert.deepEqual(sua(500_000, 550_000, 1_050_000, 550_000, { daThu: 550_000 }), { ok: false, ma: "khach_da_tra_vuot", tran: 500_000 });
});

test("ví dụ 3, bớt khách (tổng 525.000, đã thu 300.000, K 500.000 đang vượt): hạ X 550.000 → 300.000 được, K không bị xét; hạ K cũng được; nâng ô nào cũng bị chặn", () => {
  const sau = { phaiThu: 525_000, phanTourDao: 525_000, daThu: 300_000 };
  assert.deepEqual(sua(500_000, 550_000, 500_000, 300_000, sau), { ok: true });
  assert.deepEqual(sua(500_000, 550_000, 400_000, 550_000, sau), { ok: true }, "hạ K vẫn còn vượt trần 225.000: được");
  assert.deepEqual(sua(500_000, 300_000, 500_001, 300_000, sau), { ok: false, ma: "khach_da_tra_vuot", tran: 225_000 });
  assert.deepEqual(sua(500_000, 300_000, 500_000, 300_001, sau), { ok: false, ma: "thu_ho_vuot", tran: 25_000 });
});

test("ví dụ 5: phần Tour Đảo 1.000.000 trong đơn 2.000.000, K 500.000 ⇒ X tối đa 500.000; gõ 1.500.000 bị từ chối", () => {
  const phan = phanTourDao({ dong: [{ id: "a", thanhTien: 1_000_000 }, { id: "b", thanhTien: 1_000_000 }], chup: [chup("a", null), chup("b", "ncc")], giamGiaHieuLuc: 0, phiKhachTra: 0 });
  assert.equal(phan, 1_000_000);
  const co = { phaiThu: 2_000_000, phanTourDao: phan };
  assert.deepEqual(sua(500_000, 0, 500_000, 500_000, co), { ok: true });
  assert.deepEqual(sua(500_000, 0, 500_000, 1_500_000, co), { ok: false, ma: "thu_ho_vuot", tran: 500_000 });
});

test("phần Tour Đảo: giảm giá trừ vào phần Tour Đảo trước; phí khách trả vào phần Tour Đảo; đơn chỉ có quầy bán ⇒ 0; dòng chưa có bản chụp là phần Tour Đảo", () => {
  const dong = [{ id: "a", thanhTien: 1_000_000 }, { id: "b", thanhTien: 1_000_000 }];
  assert.equal(phanTourDao({ dong, chup: [chup("b", "ncc")], giamGiaHieuLuc: 200_000, phiKhachTra: 50_000 }), 850_000);
  assert.equal(phanTourDao({ dong: [dong[1]!], chup: [chup("b", "ncc")], giamGiaHieuLuc: 0, phiKhachTra: 0 }), 0);
});

test("đổi cả hai ô một lần: trần của X theo K MỚI", () => {
  assert.deepEqual(sua(500_000, 0, 200_000, 850_000), { ok: true });
  assert.deepEqual(sua(0, 0, 500_000, 1_050_000), { ok: false, ma: "thu_ho_vuot", tran: 550_000 });
  assert.deepEqual(sua(500_000, 550_000, 1_050_000, 0), { ok: true });
});

test("X > 0 chỉ ở đơn «Trả lúc check-in», kênh thu Tắt thì phải bằng 0; hạ về 0 luôn được", () => {
  assert.deepEqual(sua(0, 0, 0, 1, { checkin: false }), { ok: false, ma: "thu_ho_ngoai_check_in", tran: 0 });
  assert.deepEqual(sua(0, 0, 0, 1, { kenhTat: true }), { ok: false, ma: "thu_ho_kenh_tat", tran: 0 });
  assert.deepEqual(sua(0, 100, 0, 0, { checkin: false, kenhTat: true }), { ok: true });
  assert.deepEqual(xetNhoThuHo({ x: 0, k: 9_999_999, phanTourDao: 0, checkin: false, kenhTat: true }), { ok: true });
});

test("số điền sẵn: K 500.000 ⇒ 550.000; K vượt ⇒ 0, không âm; không check-in hoặc kênh Tắt ⇒ 0; đúng bằng trần nên lưu được ngay", () => {
  const g = { phanTourDao: 1_050_000, k: 500_000, checkin: true, kenhTat: false };
  assert.equal(thuHoDienSan(g), 550_000);
  assert.equal(thuHoDienSan({ ...g, k: 2_000_000 }), 0);
  assert.equal(thuHoDienSan({ ...g, checkin: false }), 0);
  assert.equal(thuHoDienSan({ ...g, kenhTat: true }), 0);
  assert.deepEqual(xetNhoThuHo({ ...g, x: thuHoDienSan(g) }), { ok: true });
  assert.equal(tranKhachDaTra({ phaiThu: 100, daThu: 300 }), 0);
  assert.equal(tranNhoThuHo({ phanTourDao: 100, k: 300 }), 0);
});

test("chữ nhật ký trước → sau: đúng câu ví dụ 2, chỉ nêu ô đã đổi", () => {
  assert.equal(moTaSuaTienKhach({ k: 500_000, x: 0 }, { k: 1_050_000, x: 0 }), "Đối tác đã thu của khách: 500.000 ₫ → 1.050.000 ₫");
  assert.equal(moTaSuaTienKhach({ k: 0, x: 550_000 }, { k: 500_000, x: 300_000 }), "Đối tác đã thu của khách: 0 ₫ → 500.000 ₫; Nhờ Tour Đảo thu hộ lúc check-in: 550.000 ₫ → 300.000 ₫");
  assert.equal(moTaSuaTienKhach({ k: 1, x: 2 }, { k: 1, x: 2 }), null);
});
