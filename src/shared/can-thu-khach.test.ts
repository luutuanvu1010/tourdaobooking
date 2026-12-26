// ADR-0284 Đ5, Đ6, Đ7 và ADR-0287 (lát L4a): Phải thu của khách, số hướng dẫn viên cần thu, số vượt tổng — luật thuần. Đáp án lấy ở ví dụ 1–5 của ADR-0284 và bảng của ADR-0287.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CAU_KHONG_NHO_THU_HO, canThuKhach, cauKhongThuThem, cauVuotTong, chiThaySoCanThu, dongCanThu, phaiThuKhach, soCanThu, soVuotTong, tienMatDaThuHo, type CanThuKhachDto, cauSauHoanKhach } from "./can-thu-khach.ts";
import { CHU_SO_MOI } from "./so-luong-a-chu.ts";

const THOI = "Không cần thu thêm của khách.";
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

test("tiền mặt đã thu hộ, ròng: hoàn trừ vào khoản không phải tiền mặt trước, quá phần đó mới trừ tiền mặt", () => {
  const m = (mat: number, khac: number, hoan: number, cho = 0) => tienMatDaThuHo([{ mat, cho, khac, hoan }]).m;
  assert.equal(m(300_000, 500_000, 500_000), 300_000, "chuyển cọc sang 500.000 rồi hoàn 500.000: vẫn đã thu hộ 300.000");
  assert.equal(m(300_000, 500_000, 600_000), 200_000, "hoàn quá khoản chuyển sang: phần quá là tiền mặt");
  assert.equal(m(550_000, 0, 550_000), 0, "thu tiền mặt rồi hoàn: khách phải đưa lại");
  assert.equal(m(100_000, 0, 200_000), 0, "không âm");
  assert.deepEqual(tienMatDaThuHo([{ mat: 300_000, cho: 100_000, khac: 0, hoan: 0 }, { mat: 0, cho: 0, khac: 500_000, hoan: 0 }, { mat: 0, cho: 0, khac: 0, hoan: 500_000 }]), { m: 300_000, mCho: 100_000 }, "ba khoản ghi «thu cho ai» khác cách vẫn bù nhau");
});

test("số vượt tổng: thu 800.000 ⇒ 250.000; bớt khách ⇒ 275.000; không vượt ⇒ 0; câu cảnh báo đúng chữ ADR", () => {
  assert.equal(soVuotTong({ phaiThu: 1_050_000, k: 500_000, t: 800_000 }), 250_000);
  assert.equal(soVuotTong({ phaiThu: 525_000, k: 500_000, t: 300_000 }), 275_000);
  assert.equal(soVuotTong({ phaiThu: 1_050_000, k: 500_000, t: 550_000 }), 0);
  assert.equal(cauVuotTong({ vuot: 0, hoan: 0 }, vnd), null);
});

test("khách trả dư: MỘT câu nói Tour Đảo phải hoàn bao nhiêu, phần còn lại do đối tác và khách tự thu xếp", () => {
  const dau = "Hai số đã trả cộng lại vượt tổng 250.000 ₫: ";
  assert.equal(cauVuotTong({ vuot: 250_000, hoan: 0 }, vnd), `${dau}Tour Đảo không phải hoàn cho khách, đối tác và khách tự thu xếp.`);
  assert.equal(cauVuotTong({ vuot: 250_000, hoan: 100_000 }, vnd), `${dau}Tour Đảo phải hoàn cho khách 100.000 ₫ (chờ Kế toán hoàn), 150.000 ₫ còn lại đối tác và khách tự thu xếp.`);
  assert.equal(cauVuotTong({ vuot: 250_000, hoan: 250_000 }, vnd), `${dau}Tour Đảo phải hoàn cho khách 250.000 ₫, chờ Kế toán hoàn.`);
});

test("ai chỉ thấy số cần thu: đúng người chỉ xem đơn được giao, ở đơn theo luật sổ mới đã rời nháp", () => {
  const moi = { soLuongA: true, status: "confirmed" };
  assert.equal(chiThaySoCanThu(moi, true), true);
  assert.equal(chiThaySoCanThu({ ...moi, status: "cancelled" }, true), true);
  assert.equal(chiThaySoCanThu(moi, false), false, "người khác thấy đủ");
  for (const don of [{ soLuongA: false, status: "confirmed" }, { soLuongA: null, status: "confirmed" }, { soLuongA: true, status: "draft" }]) assert.equal(chiThaySoCanThu(don, true), false, JSON.stringify(don));
});

test("trang đơn và route danh sách Đơn hàng hỏi đúng hàm đó; trang đơn không tự ghép điều kiện ẩn", () => {
  const doc = (tep: string) => readFileSync(new URL(tep, import.meta.url), "utf8");
  const trang = doc("../../web/order.ts");
  // ADR-0295 C1, F3 (chủ dự án 26/12 và 27/12/2026): ngoài `chiCanThuCua`, thẻ Thanh toán (ẩn số đối tác nợ ở cả đơn cách cũ) và nút «Biên lai khách lẻ» (ẩn ở mọi đơn) cũng cần biết
  // «người chỉ xem đơn được giao» — ở đơn cách cũ `chiThaySoCanThu` là sai nên không dùng nó được. Siết lại: trang hỏi vai ở ĐÚNG MỘT chỗ (`chiXemDonDuocGiao`), ba nơi kia gọi hàm đó.
  assert.equal([...trang.matchAll(/seesOnlyAssignedOrders\(/g)].length, 1, "hỏi vai ở một chỗ: `chiXemDonDuocGiao`");
  assert.match(trang, /const chiXemDonDuocGiao = \(\): boolean => seesOnlyAssignedOrders\(staff!\);/);
  assert.equal([...trang.matchAll(/chiXemDonDuocGiao\(\)/g)].length, 3, "ba nơi dùng: `chiCanThuCua`, thẻ Thanh toán, nút biên lai — thêm nơi thứ tư thì phải có lời chủ và sửa bài này");
  assert.match(trang, /const chiDuocGiao = chiXemDonDuocGiao\(\);\n\s*const noDoiTac = chiDuocGiao \? undefined : t\?\.noDoiTac;/);
  assert.match(trang, /chiThaySoCanThu\(order, chiXemDonDuocGiao\(\)\)/);
  // Nơi thứ ba cũ là nút «Biên lai khách lẻ»: từ Đ-F3 nút ẩn ở MỌI đơn của người đó (rộng hơn `chiCanThuCua`), nên nay nó gọi `chiXemDonDuocGiao()` (đã đếm ở trên), không còn gọi hàm này.
  assert.equal([...trang.matchAll(/chiCanThuCua\(order\)/g)].length, 2, "thẻ Thanh toán, dòng giá dịch vụ");
  assert.match(doc("../modules/orders/index.ts"), /chiThaySoCanThu\(\{ soLuongA: result\.soLuongA/);
});

test("trạng thái của hướng dẫn viên theo bảng ADR-0287: cần thu, chờ Kế toán, đã thu hộ đủ, còn thiếu, huỷ khoản báo sai", () => {
  const c = (phanConLai: number, m: number, mCho: number) => canThuKhach({ phanConLai, x: 550_000, m, mCho });
  assert.deepEqual(chu(c(550_000, 0, 0)), ["Cần thu của khách: 550.000 ₫ tiền mặt"], "trước khi thu; cũng là dòng 4, khoản báo sai đã huỷ");
  assert.deepEqual(c(0, 550_000, 550_000), { trangThai: "cho_xac_nhan", canThu: 0, choXacNhan: 550_000, daXacNhan: 0, daThuHo: null });
  assert.deepEqual(chu(c(0, 550_000, 550_000)), ["Đã báo thu, chờ Kế toán xác nhận: 550.000 ₫", THOI], "dòng 1: chưa gọi là đã thu hộ đủ");
  assert.deepEqual(c(0, 550_000, 0), { trangThai: "da_thu_du", canThu: 0, choXacNhan: 0, daXacNhan: 550_000, daThuHo: 550_000 });
  assert.deepEqual(chu(c(0, 550_000, 0)), ["Đã thu hộ đủ 550.000 ₫", THOI], "dòng 2");
  assert.deepEqual(chu(c(250_000, 300_000, 300_000)), ["Cần thu của khách: 250.000 ₫ tiền mặt", "Đã báo thu, chờ Kế toán xác nhận: 300.000 ₫"], "dòng 3");
  assert.deepEqual(chu(c(250_000, 300_000, 0)), ["Cần thu của khách: 250.000 ₫ tiền mặt", "Đã thu, Kế toán đã xác nhận: 300.000 ₫"], "đã xác nhận một phần: thấy cả số đã thu lẫn số còn phải thu");
  assert.deepEqual(chu(c(150_000, 400_000, 100_000)), ["Cần thu của khách: 150.000 ₫ tiền mặt", "Đã báo thu, chờ Kế toán xác nhận: 100.000 ₫", "Đã thu, Kế toán đã xác nhận: 300.000 ₫"]);
  assert.deepEqual(chu(c(0, 800_000, 0)), ["Đã thu hộ đủ 550.000 ₫", "Đã thu, Kế toán đã xác nhận: 800.000 ₫", THOI], "thu quá: nói số được nhờ và số đã thu thật");
});

test("không nhờ thu hộ; khách đã trả đủ mà chưa thu hộ đồng nào thì KHÔNG nói «đã thu hộ đủ», cũng không lộ X", () => {
  assert.deepEqual(chu(canThuKhach({ phanConLai: 550_000, x: 0, m: 0, mCho: 0 })), [CAU_KHONG_NHO_THU_HO], "một câu: «không nhờ thu hộ» đã là không phải thu (chủ dự án 26/12/2026, trước đó kèm «Không cần thu thêm của khách.»)");
  assert.equal(CAU_KHONG_NHO_THU_HO, "Đối tác không nhờ thu hộ ở đơn này");
  const c = canThuKhach({ phanConLai: 0, x: 550_000, m: 0, mCho: 0 });
  assert.deepEqual(c, { trangThai: "khong_can_thu", canThu: 0, choXacNhan: 0, daXacNhan: 0, daThuHo: null });
  assert.deepEqual(chu(c), [CHU_SO_MOI.khongCanThuNua]);
  const thieu = canThuKhach({ phanConLai: 100_000, x: 550_000, m: 0, mCho: 0 });
  assert.ok(!JSON.stringify(thieu).includes("550000"), "số nhờ thu hộ thô không ra khi khác số cần thu");
  assert.deepEqual(chu(canThuKhach({ phanConLai: 550_000, x: 0, m: 100_000, mCho: 100_000 })), ["Đã báo thu, chờ Kế toán xác nhận: 100.000 ₫", THOI], "thu dù không được nhờ: vẫn báo khoản chờ");
});

test("form «Nhập khoản thu»: hết phải thu thì nói rõ, kèm số đã báo; còn phải thu thì không có câu này", () => {
  const cho = canThuKhach({ phanConLai: 0, x: 550_000, m: 550_000, mCho: 550_000 });
  assert.equal(cauKhongThuThem(cho, vnd), "Đã báo thu, chờ Kế toán xác nhận: 550.000 ₫. Không cần thu thêm của khách. Chỉ ghi khi khách thật sự đưa thêm tiền mặt.");
  assert.equal(cauKhongThuThem(canThuKhach({ phanConLai: 100_000, x: 550_000, m: 0, mCho: 0 }), vnd), null);
});

test("khách trả dư ở phía Tour Đảo: số nợ lại đối tác đã gồm khoản phải hoàn khách; nói số còn lại sau khi hoàn; còn tiền chờ Kế toán thì không nói", () => {
  const v = (n: number) => `${n}đ`;
  assert.equal(cauSauHoanKhach({ no: -577_500, hoan: 500_000, cho: 0 }, v), "Số này gồm cả 500000đ phải hoàn cho khách. Hoàn cho khách xong thì Tour Đảo còn nợ lại đối tác 77500đ.");
  assert.equal(cauSauHoanKhach({ no: -500_000, hoan: 500_000, cho: 0 }, v), "Số này gồm cả 500000đ phải hoàn cho khách. Hoàn cho khách xong thì hai bên hết nợ.");
  assert.equal(cauSauHoanKhach({ no: -300_000, hoan: 500_000, cho: 0 }, v), "Số này gồm cả 300000đ phải hoàn cho khách. Hoàn cho khách xong thì đối tác nợ Tour Đảo 200000đ.");
  assert.equal(cauSauHoanKhach({ no: 100_000, hoan: 500_000, cho: 0 }, v), "Hoàn cho khách xong thì đối tác nợ Tour Đảo 600000đ.");
  for (const i of [{ no: -577_500, hoan: 0, cho: 0 }, { no: -577_500, hoan: 500_000, cho: 1 }]) assert.equal(cauSauHoanKhach(i, v), null);
});

test("đơn đã qua bước «Đối tác đã trả đủ» không còn lệnh hoàn cho khách: không bảo chờ Kế toán hoàn, không nói «hoàn xong»", () => {
  const v = (n: number) => `${n}đ`;
  assert.equal(cauVuotTong({ vuot: 250, hoan: 250, daChot: true }, v), "Hai số đã trả cộng lại vượt tổng 250đ: Tour Đảo trả lại thì trả cho đối tác, đối tác và khách tự thu xếp.");
  assert.equal(cauVuotTong({ vuot: 250, hoan: 0, daChot: true }, v), "Hai số đã trả cộng lại vượt tổng 250đ: Tour Đảo không phải hoàn cho khách, đối tác và khách tự thu xếp.");
  assert.equal(cauSauHoanKhach({ no: -577_500, hoan: 500_000, cho: 0, daChot: true }, v), null);
});
