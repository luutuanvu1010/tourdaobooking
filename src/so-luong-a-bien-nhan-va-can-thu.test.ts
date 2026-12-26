// ADR-0284 Đ5, Đ6, Đ7, Đ8 mục 2–3 và ADR-0287 (lát L4a): biên nhận, số cần thu của hướng dẫn viên, số của khách ở trang đơn, thông báo huỷ của đơn theo luật sổ mới. Đáp án: ví dụ 1–5 của ADR-0284 và bảng ADR-0287.
// Qua ứng dụng thật (SQLite tạm); giấy đọc bằng đúng hàm dựng ảnh gửi khách. Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { ADM, BEN, DT, HDV, KT, NCC, ORG, QL, SALES, SUP, TV, benKiaDaNhan, datMocSo, dichVuDau, donA, donB, donC, dung, dvCoPhi, dvMau, ghiThay, huyKhoanThu, khoanCuoi, loi, phieu, phuTrach, suaSoKhach, than, thu, xacNhanNop, xacNhanTienMat } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { CAU_KHONG_NHO_THU_HO, dongCanThu } from "./shared/can-thu-khach.ts";
import { DIEU_KHOAN_HUY, HANDLER_HIDDEN, buildConfirmation } from "./shared/order-confirmation.ts";
import { CHU_SO_MOI } from "./shared/so-luong-a-chu.ts";

type W = Awaited<ReturnType<typeof dung>>;
const vnd = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
const mo = async (tuyChon: object = { checkin: true }) => { const w = await dung(tuyChon); await datMocSo(w); return w; };
const CAU_NOI_BAN = "Số tiền đã trả cho nơi bán do nơi bán ghi nhận.";
/** Tờ giấy gửi khách: các dòng tiền «nhãn: số» (dòng nhấn mạnh có dấu *), chân trang, mẫu, DTO. */
const giay = async (w: W, id: string, as = SUP) => {
  const r = await w.call("GET", `/api/orders/${id}/receipt`, { as });
  assert.equal(r.status, 200, r.text);
  const m = buildConfirmation(r.json.receipt, HANDLER_HIDDEN);
  const tien = m.blocks.find((b) => b.kind === "summary") as { rows: { label: string; value: string; emphasis: boolean }[] };
  const chan = m.blocks.find((b) => b.kind === "footer") as { lines: string[] };
  return { tien: tien.rows.map((x) => `${x.emphasis ? "*" : ""}${x.label}: ${x.value}`), chan: chan.lines, mau: r.json.receipt.mau, dto: r.json.receipt };
};
const trang = async (w: W, id: string, as = SUP) => { const r = await w.call("GET", `/api/orders/${id}/tien-khach`, { as }); assert.equal(r.status, 200, r.text); return r.json.tienKhach; };
/** Dòng tiền ở «Việc của tôi» của hướng dẫn viên. */
const viec = async (w: W, id: string, as = HDV) => {
  const r = await w.call("POST", "/api/orders/can-thu", { as, body: { orderIds: [id] } });
  assert.equal(r.status, 200, r.text);
  return r.json.canThu[id] ? dongCanThu(r.json.canThu[id], vnd).filter((d) => d.loai !== "khong_thu_them").map((d) => d.chu) : null; // câu «Không cần thu thêm» có bài ở can-thu-khach.test.ts
};
const mauViDu3 = async (w: W) => { const id = await donB(w, { traLucCheckin: true, declaredDeposit: 500_000, nhoThuHo: 550_000 }); phuTrach(w, id); return id; };
const hdvThu = async (w: W, id: string, so: number) => { const r = await thu(w, id, HDV, so, "toi"); assert.equal(r.status, 201, r.text); return khoanCuoi(w, id); };
const sua = (w: W, id: string, body: object) => w.call("PUT", `/api/orders/${id}/tien-khach`, { as: SALES, body: { expectedUpdatedAt: String(w.q("SELECT updated_at AS u FROM orders WHERE id = ?", id)[0].u), ...body } });
const huy = async (w: W, id: string, lyDo = "KHACH_DOI_Y") => { const r = await w.call("POST", `/api/orders/${id}/status`, { as: ADM, body: { status: "cancelled", lyDo } }); assert.equal(r.status, 200, r.text); };

test("ví dụ 1, 2: khách đã trả đối tác 500.000 ⇒ Phải thu 550.000, có câu chân trang, bỏ câu về cọc; nâng lên 1.050.000 ⇒ Phải thu 0, nợ với Tour Đảo không đổi", async () => {
  const w = await mo();
  const id = await donA(w, { declaredDeposit: 500_000 });
  const g = await giay(w, id, DT);
  assert.deepEqual(g.tien, ["Tổng giá công bố: 1.050.000 ₫", "Đã trả cho nơi bán: 500.000 ₫", "*Phải thu: 550.000 ₫"]);
  assert.equal(g.mau, "doi_tac");
  assert.ok(g.chan.includes(CAU_NOI_BAN) && !g.chan.includes(DIEU_KHOAN_HUY) && !g.chan.some((c) => /cọc/.test(c)), JSON.stringify(g.chan));
  const r = await w.call("PUT", `/api/orders/${id}/tien-khach`, { as: DT, body: { expectedUpdatedAt: String(w.q("SELECT updated_at AS u FROM orders WHERE id = ?", id)[0].u), declaredDeposit: 1_050_000 } });
  assert.equal(r.status, 200, r.text);
  assert.deepEqual((await giay(w, id, DT)).tien, ["Tổng giá công bố: 1.050.000 ₫", "Đã trả cho nơi bán: 1.050.000 ₫", "*Phải thu: 0 ₫"]);
  assert.equal((await phieu(w, id))!.conLai, 997_500);
});

test("K = 0: giấy không có dòng nơi bán, không câu nơi bán, vẫn bỏ câu về cọc", async () => {
  const w = await mo();
  const g = await giay(w, await donB(w));
  assert.deepEqual(g.tien, ["Tổng giá công bố: 1.050.000 ₫", "*Phải thu: 1.050.000 ₫"]);
  assert.ok(!g.chan.includes(CAU_NOI_BAN) && !g.chan.includes(DIEU_KHOAN_HUY));
});

test("ví dụ 3: nhờ thu hộ 550.000 — trước khi thu, chờ Kế toán, đã xác nhận; giấy ghi khách đã trả NGAY khi thu, màn hướng dẫn viên chỉ gọi «đã thu hộ đủ» khi Kế toán xác nhận", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  assert.deepEqual(await viec(w, id), ["Cần thu của khách: 550.000 ₫ tiền mặt"]);
  assert.deepEqual((await giay(w, id)).tien, ["Tổng giá công bố: 1.050.000 ₫", "Đã trả cho nơi bán: 500.000 ₫", "*Phải thu: 550.000 ₫", "Trả tiền mặt cho hướng dẫn viên lúc check-in: 550.000 ₫"]);
  const rid = await hdvThu(w, id, 550_000);
  const SAU = ["Tổng giá công bố: 1.050.000 ₫", "Đã trả cho nơi bán: 500.000 ₫", "Đã trả cho Tour Đảo: 550.000 ₫", "*Phải thu: 0 ₫"];
  assert.deepEqual(await viec(w, id), ["Đã báo thu, chờ Kế toán xác nhận: 550.000 ₫"]);
  assert.deepEqual((await giay(w, id)).tien, SAU);
  const cho = (await trang(w, id)).nhomKhach;
  assert.deepEqual([cho.khachDaTraTourDao, cho.choKeToan, cho.conPhaiTra], [550_000, 550_000, 0]);
  const tt = (await w.call("GET", `/api/orders/${id}/payments`, { as: SALES })).json;
  assert.deepEqual([tt.daThu, tt.daThuChoKeToan], [550_000, 550_000], "trang đơn tách được phần chưa xác nhận khỏi «đã thu»");
  assert.equal((await xacNhanTienMat(w, rid)).status, 200);
  assert.deepEqual(await viec(w, id), ["Đã thu hộ đủ 550.000 ₫"]);
  assert.deepEqual((await giay(w, id)).tien, SAU);
  assert.deepEqual([(await trang(w, id)).nhomKhach.choKeToan, (await phieu(w, id))!.conLai], [0, 447_500]);
  assert.equal((await w.call("GET", `/api/orders/${id}/payments`, { as: SALES })).json.daThuChoKeToan, 0);
});

test("ADR-0287 dòng 3, 4: báo thu 300.000 ⇒ còn cần thu 250.000; Kế toán huỷ khoản báo sai ⇒ cần thu lại 550.000, giấy trở lại như chưa thu", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  const rid = await hdvThu(w, id, 300_000);
  assert.deepEqual(await viec(w, id), ["Cần thu của khách: 250.000 ₫ tiền mặt", "Đã báo thu, chờ Kế toán xác nhận: 300.000 ₫"]);
  assert.ok((await huyKhoanThu(w, rid)).status < 300);
  assert.deepEqual(await viec(w, id), ["Cần thu của khách: 550.000 ₫ tiền mặt"]);
  assert.ok(!(await giay(w, id)).tien.some((t) => t.includes("Tour Đảo:")));
});

test("ví dụ 3, thu quá 800.000: ghi được; giấy in 800.000, Phải thu 0, không dòng trả dư; trang đơn báo vượt 250.000", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  await hdvThu(w, id, 800_000);
  assert.deepEqual((await giay(w, id)).tien, ["Tổng giá công bố: 1.050.000 ₫", "Đã trả cho nơi bán: 500.000 ₫", "Đã trả cho Tour Đảo: 800.000 ₫", "*Phải thu: 0 ₫"]);
  assert.equal((await trang(w, id)).nhomKhach.vuot, 250_000);
});

test("ví dụ 3, bớt khách sau khi đã thu 300.000: giấy 500.000 · 300.000 · Phải thu 0; vượt 275.000; số cần thu 0 kể cả trước khi hạ số nhờ thu", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  const rid = await hdvThu(w, id, 300_000);
  assert.equal((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status, 200);
  assert.equal((await xacNhanTienMat(w, rid)).status, 200);
  assert.deepEqual(await viec(w, id), [CHU_SO_MOI.khongCanThuNua, "Đã thu, Kế toán đã xác nhận: 300.000 ₫"], "nhờ thu 550.000, mới thu 300.000, nhưng khách không còn phải trả");
  assert.equal((await sua(w, id, { nhoThuHo: 300_000 })).status, 200);
  assert.deepEqual((await giay(w, id)).tien, ["Tổng giá công bố: 525.000 ₫", "Đã trả cho nơi bán: 500.000 ₫", "Đã trả cho Tour Đảo: 300.000 ₫", "*Phải thu: 0 ₫"]);
  const t = await trang(w, id);
  assert.deepEqual([t.nhomKhach.tongCong, t.nhomKhach.vuot, t.canThu], [525_000, 275_000, { trangThai: "da_thu_du", canThu: 0, choXacNhan: 0, daXacNhan: 300_000, daThuHo: 300_000 }]);
});

test("khách trả dư: phần Tour Đảo phải hoàn là phần khách trả riêng phía Tour Đảo quá phải thu, đúng số «khách trả dư» của sổ; phần kia không phải của Tour Đảo", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  await hdvThu(w, id, 800_000);
  const so = async () => { const n = (await trang(w, id)).nhomKhach; return [n.vuot, n.hoanDu, (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json.du]; };
  assert.deepEqual(await so(), [250_000, 0, 0]);
  assert.equal((await suaSoKhach(w, id, dichVuDau(w, id), { adult: 1 })).status, 200);
  assert.deepEqual(await so(), [775_000, 275_000, 275_000]);
});

test("khách trả đối tác rồi: người lập hạ số nhờ thu hoặc nâng số đã trả ⇒ hướng dẫn viên không thu nữa", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  assert.equal((await sua(w, id, { declaredDeposit: 1_050_000 })).status, 200);
  assert.deepEqual(await viec(w, id), [CHU_SO_MOI.khongCanThuNua]);
  assert.equal((await sua(w, id, { nhoThuHo: 0 })).status, 200);
  assert.deepEqual(await viec(w, id), [CAU_KHONG_NHO_THU_HO]);
});

test("ví dụ 5: đơn 2.000.000 có phần quầy 1.000.000 — Phải thu 1.500.000, Phần 1 còn 500.000, cần thu 500.000; khách trả quầy rồi vẫn cần thu 500.000; thu xong Phải thu 0", async () => {
  const w = await mo();
  assert.equal((await w.call("POST", "/api/tra-luc-checkin/dich-vu", { as: ADM, body: { targetKind: "SERVICE", targetCode: "ZQ1", allowed: true } })).status, 200);
  w.sqlite.exec("UPDATE catalog_item SET price_adult = 500000 WHERE code IN ('ZC1', 'ZQ1')");
  const dv = (ma: string) => ({ ...dvMau(ma), catalogPriceSeen: { adult: 500_000 } });
  const id = await donB(w, { traLucCheckin: true, declaredDeposit: 500_000, nhoThuHo: 500_000 }, [dv("ZC1"), dv("ZQ1")]);
  phuTrach(w, id);
  const g = await giay(w, id);
  assert.deepEqual(g.tien.slice(0, 4), ["Tổng giá công bố: 2.000.000 ₫", "Đã trả cho nơi bán: 500.000 ₫", "*Phải thu: 1.500.000 ₫", "Trả tiền mặt cho hướng dẫn viên lúc check-in: 500.000 ₫"]);
  assert.deepEqual(g.dto.phan.map((p: any) => [p.tong, p.daTra, p.conLai, p.traTaiQuay]), [[1_000_000, 500_000, 500_000, false], [1_000_000, 0, 1_000_000, true]]);
  assert.deepEqual(await viec(w, id), ["Cần thu của khách: 500.000 ₫ tiền mặt"]);
  assert.equal((await thu(w, id, SALES, 1_000_000, { nhaCungCapPartyId: NCC })).status, 201);
  assert.deepEqual(await viec(w, id), ["Cần thu của khách: 500.000 ₫ tiền mặt"], "tiền tại quầy, kể cả còn chờ, không tính là đã thu hộ");
  assert.equal((await benKiaDaNhan(w, id)).status, 200);
  assert.deepEqual(await viec(w, id), ["Cần thu của khách: 500.000 ₫ tiền mặt"]);
  await hdvThu(w, id, 500_000);
  assert.deepEqual((await giay(w, id)).tien.slice(0, 4), ["Tổng giá công bố: 2.000.000 ₫", "Đã trả cho nơi bán: 500.000 ₫", "Đã trả cho Tour Đảo và tại quầy: 1.500.000 ₫", "*Phải thu: 0 ₫"]);
  assert.deepEqual(await viec(w, id), ["Đã báo thu, chờ Kế toán xác nhận: 500.000 ₫"]);
  await huy(w, id);
  assert.ok((await giay(w, id)).tien.includes("*Đã trả cho Tour Đảo và tại quầy: 1.500.000 ₫"), "thông báo huỷ cũng không gọi tiền tại quầy là trả riêng cho Tour Đảo");
});

const hoan = (w: W, id: string, soTien: number, hinhThuc: string, nguoiTra: unknown = "cong_ty") => w.call("POST", "/api/ledger/refunds", { as: KT, body: { orderId: id, soTien, hinhThuc, nguoiTra } });

test("Kế toán hoàn lại khách số đã thu hộ, bằng hình thức nào cũng vậy: cần thu lại đúng số đó, khớp «Phải thu» trên giấy; không còn «đã thu hộ đủ»", async () => {
  for (const hinhThuc of ["CASH", "BANK_TRANSFER", "OTHER"]) {
    const w = await mo();
    const id = await mauViDu3(w);
    assert.equal((await xacNhanTienMat(w, await hdvThu(w, id, 550_000))).status, 200);
    const r = await hoan(w, id, 550_000, hinhThuc);
    assert.equal(r.status, 201, r.text);
    assert.ok((await giay(w, id)).tien.includes("*Phải thu: 550.000 ₫"), hinhThuc);
    assert.deepEqual(await viec(w, id), ["Cần thu của khách: 550.000 ₫ tiền mặt"], hinhThuc);
  }
});

test("chuyển cọc 500.000 từ đơn huỷ sang (không phải tiền mặt) rồi hoàn khách 500.000: số tiền mặt đã thu hộ 300.000 giữ nguyên, không bắt thu lại", async () => {
  const w = await mo();
  const cu = await mauViDu3(w);
  assert.equal((await xacNhanTienMat(w, await hdvThu(w, cu, 500_000))).status, 200);
  await huy(w, cu, "THOI_TIET");
  const id = await donB(w, { traLucCheckin: true, nhoThuHo: 300_000 });
  phuTrach(w, id);
  const ma = w.q("SELECT order_code AS m FROM orders WHERE id = ?", id)[0].m;
  const d = await w.call("POST", `/api/orders/${cu}/coc/duyet`, { as: SUP, body: { loai: "chuyen", soTien: 500_000, lyDo: "Dời lịch do thời tiết", donNhan: ma } });
  assert.ok(d.status < 300, d.text);
  const c = await w.call("POST", `/api/orders/${cu}/coc/chuyen`, { as: KT, body: { duyetId: d.json.duyetId, soTien: 500_000, nguoiGiu: { partyId: `pty-${HDV}` } } });
  assert.ok(c.status < 300, c.text);
  assert.equal((await xacNhanTienMat(w, await hdvThu(w, id, 300_000))).status, 200);
  assert.deepEqual(await viec(w, id), ["Đã thu hộ đủ 300.000 ₫"]);
  assert.equal((await hoan(w, id, 500_000, "BANK_TRANSFER")).status, 201);
  assert.deepEqual(await viec(w, id), ["Đã thu hộ đủ 300.000 ₫"]);
});

test("quầy trả lại khách tiền khách trả tại quầy: số đã thu hộ không giảm", async () => {
  const w = await mo();
  assert.equal((await w.call("POST", "/api/tra-luc-checkin/dich-vu", { as: ADM, body: { targetKind: "SERVICE", targetCode: "ZQ1", allowed: true } })).status, 200);
  const id = await donB(w, { traLucCheckin: true, nhoThuHo: 1_050_000 }, [dvMau("ZC1"), dvMau("ZQ1")]);
  phuTrach(w, id);
  assert.equal((await thu(w, id, SALES, 1_000_000, { nhaCungCapPartyId: NCC })).status, 201);
  assert.equal((await benKiaDaNhan(w, id)).status, 200);
  assert.equal((await xacNhanTienMat(w, await hdvThu(w, id, 1_050_000))).status, 200);
  assert.deepEqual(await viec(w, id), ["Đã thu hộ đủ 1.050.000 ₫"]);
  const r = await hoan(w, id, 200_000, "CASH", { partyId: NCC });
  assert.equal(r.status, 201, r.text);
  assert.deepEqual(await viec(w, id), ["Đã thu hộ đủ 1.050.000 ₫"]);
});

test("tiền mặt nhân viên thu hộ PHẦN nhà cung cấp không tính vào số đã thu hộ của phần Tour Đảo", async () => {
  const w = await mo();
  assert.equal((await w.call("POST", "/api/tra-luc-checkin/dich-vu", { as: ADM, body: { targetKind: "SERVICE", targetCode: "ZQ1", allowed: true } })).status, 200);
  const id = await donB(w, { traLucCheckin: true, nhoThuHo: 1_050_000 }, [dvMau("ZC1"), dvMau("ZQ1")]);
  phuTrach(w, id);
  const r = await w.call("POST", `/api/orders/${id}/payments`, { as: HDV, body: { soTien: 1_050_000, hinhThuc: "CASH", nguoiThu: "toi", thuChoNhaCungCapPartyId: NCC } });
  assert.equal(r.status, 201, r.text);
  assert.deepEqual(await viec(w, id), ["Cần thu của khách: 1.050.000 ₫ tiền mặt"]);
});

test("ví dụ 4: đơn huỷ — chưa thu gì: Tổng cộng, Đã trả cho nơi bán, câu nơi bán, không câu chính sách; không khối cọc nào có tiền; trang đơn giữ K, không cần thu", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  await huy(w, id);
  const g = await giay(w, id);
  assert.deepEqual(g.tien, ["Tổng cộng: 1.050.000 ₫", "*Đã trả cho nơi bán: 500.000 ₫"]);
  assert.ok(g.chan.includes(CAU_NOI_BAN) && !g.chan.some((c) => /cọc|hoàn lại|trả trước/.test(c)), JSON.stringify(g.chan));
  const t = await trang(w, id);
  assert.deepEqual([t.canThu, t.nhomKhach.khachDaTraDoiTac, t.nhomKhach.conPhaiTra, t.nhomKhach.vuot, t.nhomKhach.daHuy, t.nhomKhach.suaDuoc], [null, 500_000, 0, 0, true, { khachDaTraDoiTac: false, nhoThuHo: false }]);
  const coc = (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json.coc;
  assert.deepEqual([coc.daTra, coc.conGiu], [0, 0]);
  assert.deepEqual([coc.nhan, coc.nhanPhu, coc.chuaCoTien], ["Khách hàng đã trả trước", null, true], "chưa thu gì thì không nhãn «giữ lại – khách huỷ», không hạn hoàn (ADR-0284 Đ8 mục 1)");
  assert.equal(await viec(w, id), null);
});

test("ví dụ 4: hướng dẫn viên đã thu 300.000 rồi khách huỷ — thêm dòng Đã trả cho Tour Đảo 300.000 và câu chính sách nói rõ khoản đó, dù Kế toán chưa xác nhận; xác nhận xong giấy không đổi", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  const rid = await hdvThu(w, id, 300_000);
  await huy(w, id);
  const TIEN = ["Tổng cộng: 1.050.000 ₫", "Đã trả cho nơi bán: 500.000 ₫", "*Đã trả cho Tour Đảo: 300.000 ₫"];
  const g = await giay(w, id);
  assert.deepEqual(g.tien, TIEN);
  assert.ok(g.chan.includes(CHU_SO_MOI.huyKhongHoan) && g.chan.includes(CAU_NOI_BAN), JSON.stringify(g.chan));
  assert.equal((await xacNhanTienMat(w, rid)).status, 200);
  assert.deepEqual((await giay(w, id)).tien, TIEN);
  const coc = (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json.coc;
  assert.deepEqual([coc.nhan, "chuaCoTien" in coc], ["Thu trước giữ lại – khách huỷ", false], "đã thu thì theo ADR-0089 nguyên vẹn");
});

test("đơn huỷ mà khách chỉ trả tại quầy: giấy có dòng tiền nhưng không câu «khoản đã trả cho Tour Đảo không được hoàn lại»; có trả cho Tour Đảo nữa thì có câu", async () => {
  for (const [tourDao, co] of [[0, false], [300_000, true]] as const) {
    const w = await mo();
    assert.equal((await w.call("POST", "/api/tra-luc-checkin/dich-vu", { as: ADM, body: { targetKind: "SERVICE", targetCode: "ZQ1", allowed: true } })).status, 200);
    const id = await donB(w, { traLucCheckin: true, nhoThuHo: 1_050_000 }, [dvMau("ZC1"), dvMau("ZQ1")]);
    phuTrach(w, id);
    assert.equal((await thu(w, id, SALES, 1_000_000, { nhaCungCapPartyId: NCC })).status, 201);
    assert.equal((await benKiaDaNhan(w, id)).status, 200);
    if (tourDao > 0) await hdvThu(w, id, tourDao);
    await huy(w, id);
    const g = await giay(w, id);
    assert.ok(g.tien.includes(`*Đã trả cho Tour Đảo và tại quầy: ${vnd(1_000_000 + tourDao)}`), JSON.stringify(g.tien));
    assert.equal(g.chan.includes(CHU_SO_MOI.huyKhongHoan), co, JSON.stringify(g.chan));
  }
});

test("đơn huỷ chưa kết luận lý do: câu chỉ nói về khoản đã trả Tour Đảo, chưa trả gì thì không câu nào", async () => {
  const w = await mo();
  const [a, b] = [await mauViDu3(w), await mauViDu3(w)];
  await hdvThu(w, b, 300_000);
  for (const id of [a, b]) { const r = await w.call("POST", `/api/orders/${id}/status`, { as: ADM, body: { status: "cancelled", lyDo: "OTHER", ghiChu: "thử" } }); assert.equal(r.status, 200, r.text); }
  assert.ok(!(await giay(w, a)).chan.some((c) => /liên hệ quý khách/.test(c)));
  assert.ok((await giay(w, b)).chan.includes(CHU_SO_MOI.huyChuaKetLuan));
});

test("Sổ công nợ: đơn huỷ luật mới — hướng dẫn viên cầm tiền mặt vẫn «cọc còn giữ», bên đặt thì không bao giờ", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  assert.equal((await xacNhanTienMat(w, await hdvThu(w, id, 300_000))).status, 200);
  await huy(w, id);
  const r = (await w.call("GET", `/api/ledger/ben/pty-${HDV}`, { as: KT }));
  assert.equal(r.status, 200, r.text);
  assert.equal(r.json.dangGiu.don[0].trangThai, "Đã huỷ — cọc còn giữ");
  // Dòng của chính bên đặt ở đơn huỷ luật mới (dữ liệu ghi ngoài đường của mã: trigger không cho sinh): chỉ «Đã huỷ».
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'bil_debt_line'")) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.prepare("UPDATE bil_debt_line SET debtor_party_id = ? WHERE order_id = ? AND kind_code = 'HELD'").run(BEN, id);
  const b = await w.call("GET", `/api/ledger/ben/${BEN}`, { as: KT });
  assert.deepEqual([b.status, b.json.dangGiu.don, b.json.noTheoSo.don[0].trangThai], [200, [], "Đã huỷ"], "từ lát L6 đơn luật mới không nằm ở nhóm «đang giữ» (ADR-0283 Đ11)");
});

test("nháp sẽ theo luật mới: giấy đã trừ số khách trả đối tác; chưa có mốc thì giấy như cũ", async () => {
  const w = await dung({ checkin: true });
  const lap = async (them: object) => (await w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN, declaredDeposit: 500_000, ...them }) })).json.order.id as string;
  const cu = await lap({});
  const g0 = await giay(w, cu, SALES);
  assert.deepEqual([g0.tien, "tienKhach" in g0.dto], [["Tổng giá công bố: 1.050.000 ₫", "*Phải thu: 1.050.000 ₫"], false]);
  await datMocSo(w);
  const id = await lap({ traLucCheckin: true, nhoThuHo: 550_000 });
  assert.deepEqual((await giay(w, id, SALES)).tien, ["Tổng giá công bố: 1.050.000 ₫", "Đã trả cho nơi bán: 500.000 ₫", "*Phải thu: 550.000 ₫", "Trả tiền mặt cho hướng dẫn viên lúc check-in: 550.000 ₫"]);
  assert.equal(await trang(w, id, SALES), null);
});

test("danh sách trắng: khoá của biên nhận luật mới = khoá cũ + `tienKhach` với đúng bốn trường; không giá đại lý, hoa hồng, số đối tác nợ trên giấy, ở số của khách và ở số cần thu", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  const cu = await dung({ checkin: true });
  const idCu = await donB(cu, { traLucCheckin: true });
  const [moi, cuDto] = [(await giay(w, id)).dto, (await giay(cu, idCu)).dto];
  assert.deepEqual(Object.keys(moi).filter((k) => !(k in cuDto)), ["tienKhach"]);
  assert.deepEqual(moi.tienKhach, { daTraNoiBan: 500_000, canThuCheckin: 550_000, coQuay: false, coTraTourDao: false });
  const thoHdv = JSON.stringify([await trang(w, id, HDV), (await w.call("POST", "/api/orders/can-thu", { as: HDV, body: { orderIds: [id] } })).json]);
  for (const s of [JSON.stringify(moi), JSON.stringify(await trang(w, id)), thoHdv]) for (const la of [/\b997500\b/, /\b52500\b/, /997\.500/, /hoa.?hong|giaDaiLy|congNo/i]) assert.doesNotMatch(s, la);
});

test("hướng dẫn viên không nhận số nhờ thu hộ thô ở đâu: trang đơn, chi tiết đơn; không nhận tổng, còn lại theo giá bán ở «Việc của tôi»; văn phòng và đối tác vẫn nhận", async () => {
  const w = await mo();
  const id = await donB(w, { traLucCheckin: true, declaredDeposit: 700_000, nhoThuHo: 333_300 });
  phuTrach(w, id);
  await hdvThu(w, id, 100_000); // cần thu 233.300, khác số nhờ thu
  const h = await trang(w, id, HDV);
  assert.deepEqual(h, { canThu: { trangThai: "can_thu", canThu: 233_300, choXacNhan: 100_000, daXacNhan: 0, daThuHo: null }, nhomKhach: null });
  const ct = (await w.call("GET", `/api/orders/${id}`, { as: HDV })).json;
  assert.equal(ct.order.nhoThuHo, null);
  assert.ok(!JSON.stringify(ct.order).includes("333300"));
  const bal = (await w.call("POST", "/api/ledger/balances", { as: HDV, body: { orderIds: [id], banLe: true } })).json;
  assert.deepEqual(bal.balances, {});
  for (const as of [SALES, KT, SUP, DT]) {
    assert.equal((await trang(w, id, as)).nhomKhach.nhoThuHo, 333_300, as);
    assert.equal((await w.call("GET", `/api/orders/${id}`, { as })).json.order.nhoThuHo, 333_300, as);
  }
});

test("đơn luật cũ: số của khách ở trang đơn là null, không có khoá ở «Việc của tôi», số bán lẻ của «Việc của tôi» như trước, giấy không có `tienKhach`", async () => {
  const w = await dung({ checkin: true });
  const id = await donB(w, { traLucCheckin: true });
  phuTrach(w, id);
  await datMocSo(w);
  assert.equal(await trang(w, id, HDV), null);
  assert.equal(await viec(w, id), null);
  const moi = await mauViDu3(w);
  const co = async () => { const x = (await w.call("POST", "/api/orders/can-thu", { as: HDV, body: { orderIds: [moi] } })).json.canThu[moi]; return [x.daChot, x.daXong]; };
  assert.deepEqual(await co(), [false, false]);
  for (const t of w.q("SELECT name FROM sqlite_master WHERE type = 'trigger' AND tbl_name = 'orders'")) w.sqlite.exec(`DROP TRIGGER "${t.name}"`);
  w.sqlite.prepare("UPDATE orders SET delivered_at = '2026-12-25T10:00:00.000Z' WHERE id = ?").run(moi); // bước chốt của đơn này là lát L5
  assert.deepEqual(await co(), [true, false]);
  assert.equal((await w.call("POST", "/api/ledger/balances", { as: HDV, body: { orderIds: [id], banLe: true } })).json.balances[id].conLai, 1_050_000);
  assert.ok(!("tienKhach" in (await giay(w, id)).dto));
  assert.ok(!("daThuChoKeToan" in (await w.call("GET", `/api/orders/${id}/payments`, { as: SALES })).json));
});

test("ai xem được: cùng khuôn chi tiết đơn — hướng dẫn viên không phụ trách 404 và vắng khoá; đối tác khác 403; người quản lý tổ chức xem được; đơn đã xoá 410; thân sai 400", async () => {
  const w = await mo();
  const id = await donB(w, { traLucCheckin: true, nhoThuHo: 550_000 });
  const xem = async (as: string, i = id) => (await w.call("GET", `/api/orders/${i}/tien-khach`, { as })).status;
  assert.equal(await xem(HDV), 404);
  assert.equal(await viec(w, id), null);
  assert.equal(await xem(QL), 403);
  assert.equal(await viec(w, id, QL), null);
  assert.deepEqual(await viec(w, id, DT), ["Cần thu của khách: 550.000 ₫ tiền mặt"], "bên đặt của đơn văn phòng lập: như số tiền theo danh sách đơn");
  const c = await donC(w, TV);
  assert.equal(await xem(QL, c), 200);
  assert.deepEqual(await viec(w, c, QL), [CAU_KHONG_NHO_THU_HO], "người quản lý tổ chức đặt đơn");
  assert.equal((await w.call("GET", "/api/orders/khong-phai-ma/tien-khach", { as: SUP })).status, 404);
  assert.equal((await w.call("POST", "/api/orders/can-thu", { as: SALES, body: { orderIds: ["x"] } })).status, 400);
  assert.equal((await w.call("POST", "/api/orders/can-thu", { as: SALES, body: {} })).status, 400);
  w.sqlite.prepare("INSERT INTO ord_order_trash (id, order_id, deleted_at, deleted_by, reason, created_at, created_by, updated_at, updated_by) VALUES ('tr', ?1, ?2, ?3, 'thử', ?2, ?3, ?2, ?3)").run(id, new Date().toISOString(), SUP);
  assert.equal(await xem(SALES), 410);
  assert.equal(await viec(w, id, SALES), null);
});

test("quyền sửa hai ô ở trang đơn: người lập, Quản trị được; Kế toán, bên đặt, hướng dẫn viên không; đơn thường thì ô nhờ thu hộ khoá", async () => {
  const w = await mo();
  const id = await mauViDu3(w);
  for (const [as, dung_] of [[SALES, true], [ADM, true], [KT, false], [DT, false]] as const) assert.deepEqual((await trang(w, id, as)).nhomKhach.suaDuoc, { khachDaTraDoiTac: dung_, nhoThuHo: dung_ }, as);
  assert.deepEqual((await trang(w, await donB(w), SALES)).nhomKhach.suaDuoc, { khachDaTraDoiTac: true, nhoThuHo: false });
});

test("công tắc «Ô khách đặt cọc cho đối tác» Tắt (ADR-0236 Đ1): tài khoản Đối tác chỉ còn ô khách đã trả ở form sửa khi đang có số để hạ (ADR-0284 Đ4 mục 5), văn phòng vẫn có", async () => {
  const w = await mo();
  const id = await donA(w, { traLucCheckin: true, declaredDeposit: 500_000, nhoThuHo: 550_000 });
  assert.deepEqual((await trang(w, id, DT)).nhomKhach.suaDuoc, { khachDaTraDoiTac: true, nhoThuHo: true });
  assert.ok((await w.call("POST", "/api/cai-dat/o-dat-coc-doi-tac", { as: SUP, body: { hien: false, truocDo: true } })).status < 300);
  assert.deepEqual((await trang(w, id, DT)).nhomKhach.suaDuoc, { khachDaTraDoiTac: true, nhoThuHo: true }, "đang ghi 500.000: hạ được");
  w.sqlite.prepare("UPDATE orders SET declared_deposit = 0 WHERE id = ?").run(id);
  assert.deepEqual((await trang(w, id, DT)).nhomKhach.suaDuoc, { khachDaTraDoiTac: false, nhoThuHo: true }, "đang 0: không có gì để hạ, không có ô");
  assert.deepEqual((await trang(w, id, SUP)).nhomKhach.suaDuoc, { khachDaTraDoiTac: true, nhoThuHo: true });
});

test("bên đặt chỉ còn loại «Khách lẻ» sau xác nhận: giấy vẫn mẫu đối tác, vẫn trừ số đã trả nơi bán", async () => {
  const w = await mo();
  const id = await donB(w, { declaredDeposit: 500_000 });
  w.sqlite.prepare("UPDATE pty_party_role SET valid_from_date = '2026-01-01', valid_to_date = '2026-02-01' WHERE party_id = ?").run(BEN);
  w.sqlite.prepare("INSERT INTO pty_party_role (id, party_id, role_type_code, valid_from_date, created_at, updated_at) VALUES ('kl', ?, 'LD_MUA_MOI', '2026-02-02', '2026-02-02', '2026-02-02')").run(BEN);
  const g = await giay(w, id);
  assert.deepEqual([g.mau, g.tien], ["doi_tac", ["Tổng giá công bố: 1.050.000 ₫", "Đã trả cho nơi bán: 500.000 ₫", "*Phải thu: 550.000 ₫"]]);
});

test("đơn có phí đưa đón do bên đặt trả và có giảm giá: phí không vào phần khách trả, giảm giá trừ vào phần Tour Đảo", async () => {
  const w = await mo({ checkin: true, phi: true });
  assert.equal((await w.call("POST", "/api/tra-luc-checkin/dich-vu", { as: ADM, body: { targetKind: "SERVICE", targetCode: "ZD1", allowed: true } })).status, 200);
  const id = await donB(w, { traLucCheckin: true, discount: 40_000, nhoThuHo: 960_000 }, [dvCoPhi(25_000)]);
  phuTrach(w, id);
  assert.deepEqual(await viec(w, id), ["Cần thu của khách: 960.000 ₫ tiền mặt"]);
  assert.deepEqual((await giay(w, id)).tien, ["Tổng giá công bố: 1.000.000 ₫", "Giảm giá: -40.000 ₫", "*Phải thu: 960.000 ₫", "Trả tiền mặt cho hướng dẫn viên lúc check-in: 960.000 ₫"]);
  assert.equal((await trang(w, id)).nhomKhach.tongCong, 960_000);
  assert.equal((await sua(w, id, { declaredDeposit: 100_000 })).status, 200);
  assert.deepEqual(await viec(w, id), ["Cần thu của khách: 860.000 ₫ tiền mặt"], "phần khách còn phải trả đã trừ giảm giá");
});

test("tài khoản Đối tác không có lối vào «Nhập khoản thu» ở đơn luật mới (cờ của trang đơn); đơn luật cũ vẫn có", async () => {
  const w = await dung();
  const cu = await donA(w);
  await datMocSo(w);
  const id = await donA(w);
  const vp = await donB(w);
  const co = async (i: string, as: string) => (await w.call("GET", `/api/orders/${i}/payments`, { as })).json.coTheGhiThu;
  assert.deepEqual([await co(cu, DT), await co(id, DT), await co(vp, SALES)], [true, false, true]);
});

test("danh sách Đơn hàng: hướng dẫn viên nhận cờ «chỉ hiện số cần thu» ở đơn luật sổ mới (kể cả đã huỷ); đơn luật cũ, nháp và người khác thì không. Từ ADR-0295 C2 đơn mang cờ không còn kèm Tổng (giá bán)", async () => {
  const w = await dung({ checkin: true });
  const cu = await donB(w, { traLucCheckin: true });
  await datMocSo(w);
  const id = await mauViDu3(w);
  const daHuy = await mauViDu3(w);
  phuTrach(w, cu);
  await huy(w, daHuy);
  const ds = async (as: string) => { const r = await w.call("GET", "/api/orders?limit=30&offset=0", { as }); assert.equal(r.status, 200, r.text); return new Map<string, { chiCanThu?: true; total?: number }>(r.json.orders.map((o: { id: string }) => [o.id, o])); };
  const h = await ds(HDV);
  assert.deepEqual([cu, id].map((i) => [h.get(i)?.chiCanThu, h.get(i)?.total]), [[undefined, 1_050_000], [true, undefined]]);
  if (h.has(daHuy)) assert.equal(h.get(daHuy)!.chiCanThu, true);
  for (const as of [SUP, KT, SALES]) assert.deepEqual([...(await ds(as)).values()].filter((o) => o.chiCanThu), [], as);
});

test("đơn huỷ luật cũ chưa thu gì: giữ nhãn của ADR-0089, không mang cờ «chưa có tiền» của luật sổ mới", async () => {
  const w = await dung({ checkin: true });
  const id = await donB(w, { traLucCheckin: true });
  await datMocSo(w);
  await huy(w, id);
  const coc = (await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json.coc;
  assert.deepEqual([coc.nhan, "chuaCoTien" in coc], ["Thu trước giữ lại – khách huỷ", false]);
});
