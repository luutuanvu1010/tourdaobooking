// Thẻ «Đối tác nợ» trên nền cách ghi sổ mới (bản 3.123; ADR-0282, ADR-0283, ADR-0287): số trên thẻ phải là số của Phiếu công nợ ở mọi loại đơn — đơn cũ, đơn theo cách ghi sổ mới
// trước và sau bước «Đối tác đã trả đủ», một đối tác lẫn hai loại. Qua ứng dụng thật (SQLite tạm). `theKhopPhieu` so từng đơn, từng hàng, bốn ô tổng; số cứng trong bài là đáp án tính tay.
// Đơn mẫu: 2 khách × 525.000 = 1.050.000 ₫, hoa hồng 5 % ⇒ đối tác phải trả 997.500 ₫. Tên là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import {
  ADM, BEN, DT, HDV, KT, KT2, ORG, QL, SUP, capHanMuc, datMocSo, dauSo, dichVuDau, donA, donB, donC, dongSo, dung, dvCoPhi, dvMau, ghiNop, ghiThay, huyKhoanThu, khoanCuoi, manHanMuc, ngayVN, nopThang, nopVaXacNhan, phuTrach, TV,
  suaSoKhach, thu, xacNhanNop, xacNhanTienMat,
} from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { docThe, hangCua, theKhopPhieu } from "../tests/audit/the-doi-tac-no-khop-phieu.mjs";
import { donTinhCongNo } from "./modules/billing/doi-tac-no-repo.ts";
import { benLaNhaCungCap, ghiTayMuc } from "../tests/audit/so-luong-a-chot-tay.mjs";

type W = Awaited<ReturnType<typeof dung>>;
const dvHomNay = () => ({ ...dvMau(), departDate: ngayVN(0) });
const ok = (r: any, st?: number) => { assert.ok(st ? r.status === st : r.status < 300, r.text); return r; };
const buoc = (w: W, id: string, ten: "delivered" | "completed") => w.call("POST", `/api/orders/${id}/${ten}`, { as: KT, body: {} });
const tra = (w: W, id: string, so: number) => w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "tra", partyId: BEN, phanBo: [{ orderId: id, soTien: so }] } });
const congTy = (w: W) => String(w.q("SELECT party_id AS p FROM v_pty_owner_company LIMIT 1")[0].p);
const dieuChinh = async (w: W, id: string, so: number, loaiDong: string) => {
  const y = ok(await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dieu_chinh", orderId: id, benNo: BEN, benDuocNo: congTy(w), soTien: so, loaiDong, lyDo: "Điều chỉnh theo biên bản đối soát" } }), 201);
  ok(await w.call("POST", `/api/ledger/adjustment-requests/${y.json.yeuCauId}/approve`, { as: KT2 }), 201);
};
/** Số của Sổ công nợ (thẻ «Tiền đang giữ») cho bên đặt: từng nhóm, tổng các đơn. */
const soSach = async (w: W) => {
  const r = (await w.call("GET", `/api/ledger/ben/${BEN}`, { as: KT })).json;
  return Object.fromEntries((["dangGiu", "congTyNo", "noTheoSo", "nopTruoc"] as const).map((k) => [k, r[k]?.tong ?? 0]).filter(([, v]) => v !== 0));
};
const tom = (h: any) => h && { soDon: h.soDon, no: h.no, canTraLai: h.canTraLai, choXacNhan: h.choXacNhan };
const moi = async () => { const w = await dung(); await datMocSo(w); return w; };
/** Đơn theo cách ghi sổ mới, văn phòng lập hộ, đi hôm nay, đã có hướng dẫn viên. */
const donMoi = async (w: W, them = {}) => { const id = await donB(w, them, [dvHomNay()]); phuTrach(w, id); assert.equal(dauSo(w, id), 1, "chống bài rỗng: đơn mang dấu 1"); return id; };

test("đơn theo cách mới, trước bước chốt: khách đã trả đối tác không làm giảm nợ; khoản nộp chờ thì vẫn nợ đủ kèm số chờ; xác nhận một phần rồi đủ", async () => {
  const w = await moi();
  const id = await donMoi(w, { declaredDeposit: 500_000 });
  assert.deepEqual(tom(hangCua(await theKhopPhieu(w), BEN)), { soDon: 1, no: 997_500, canTraLai: 0, choXacNhan: 0 });
  ok(await ghiThay(w, id, 400_000, 0), 201);
  assert.deepEqual(tom(hangCua(await theKhopPhieu(w), BEN)), { soDon: 1, no: 997_500, canTraLai: 0, choXacNhan: 400_000 });
  ok(await xacNhanNop(w, id));
  assert.deepEqual(tom(hangCua(await theKhopPhieu(w), BEN)), { soDon: 1, no: 597_500, canTraLai: 0, choXacNhan: 0 });
  await nopVaXacNhan(w, id, "b", 597_500);
  assert.equal(hangCua(await theKhopPhieu(w), BEN), undefined, "trả đủ thì rời thẻ");
});

test("tiền mặt nhân viên thu, chờ Kế toán (ADR-0287): nợ chưa giảm, hàng ghi phần đang chờ để không ai gọi đòi; xác nhận thì giảm; huỷ vì báo sai thì nợ đủ, hết chờ", async () => {
  const w = await moi();
  const id = await donMoi(w);
  ok(await thu(w, id, HDV, 550_000, "toi"), 201);
  assert.deepEqual(tom(hangCua(await theKhopPhieu(w), BEN)), { soDon: 1, no: 997_500, canTraLai: 0, choXacNhan: 550_000 });
  ok(await huyKhoanThu(w, khoanCuoi(w, id)));
  assert.deepEqual(tom(hangCua(await theKhopPhieu(w), BEN)), { soDon: 1, no: 997_500, canTraLai: 0, choXacNhan: 0 });
  ok(await thu(w, id, HDV, 300_000, "toi"), 201);
  ok(await ghiThay(w, id, 200_000, 0), 201);
  assert.equal(hangCua(await theKhopPhieu(w), BEN)!.choXacNhan, 500_000, "khoản nộp chờ và tiền mặt chờ cộng lại");
  ok(await xacNhanTienMat(w, khoanCuoi(w, id)));
  assert.deepEqual(tom(hangCua(await theKhopPhieu(w), BEN)), { soDon: 1, no: 697_500, canTraLai: 0, choXacNhan: 200_000 });
});

test("đơn CŨ: tiền mặt nhân viên thu làm nợ giảm ngay như trước, không có «chờ»", async () => {
  const w = await dung();
  const id = await donB(w, {}, [dvHomNay()]);
  phuTrach(w, id);
  ok(await thu(w, id, HDV, 550_000, "toi"), 201);
  assert.deepEqual(tom(hangCua(await theKhopPhieu(w), BEN)), { soDon: 1, no: 447_500, canTraLai: 0, choXacNhan: 0 });
});

test("thu hộ nhiều hơn số đối tác phải trả, cách mới: thẻ ghi cần trả lại 50.000 trước và sau bước chốt; Công ty trả một phần thì thẻ có «đã trả lại» và các số vẫn cộng đúng; trả hết thì rời thẻ", async () => {
  const w = await dung({ phi: true, tyLeBp: 1000 });
  await datMocSo(w);
  const id = await donB(w, {}, [dvCoPhi(25_000)]);
  w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(ngayVN(0), id);
  phuTrach(w, id);
  assert.equal(hangCua(await theKhopPhieu(w), BEN)!.no, 950_000, "giá đại lý 900.000 + phí đưa đón 50.000");
  ok(await thu(w, id, HDV, 1_000_000, "toi"), 201);
  assert.equal(hangCua(await theKhopPhieu(w), BEN)!.choXacNhan, 950_000, "phần chờ không vượt số còn nợ");
  ok(await xacNhanTienMat(w, khoanCuoi(w, id)));
  const am = { soDon: 1, no: 0, canTraLai: 50_000, choXacNhan: 0 };
  assert.deepEqual(tom(hangCua(await theKhopPhieu(w), BEN)), am);
  ok(await buoc(w, id, "delivered"));
  const the = await theKhopPhieu(w);
  assert.deepEqual(tom(hangCua(the, BEN)), am, "số không nhảy ở bước chốt");
  assert.deepEqual(await soSach(w), { congTyNo: 50_000 }, "sau chốt hai thẻ cùng chiều, cùng số");
  assert.equal(the.tong.canTraLai, 50_000);
  ok(await tra(w, id, 20_000), 201);
  const d = hangCua(await theKhopPhieu(w), BEN)!.don[0];
  assert.deepEqual([d.tong, d.daThu, d.daTraLai, d.conLai], [950_000, 1_000_000, 20_000, -30_000]);
  ok(await tra(w, id, 30_000), 201);
  assert.equal(hangCua(await theKhopPhieu(w), BEN), undefined);
});

test("một đối tác lẫn đơn cũ và đơn mới, có đơn nợ, có đơn Tour Đảo nợ lại: cộng riêng từng chiều, không tự trừ; đơn của tổ chức khác không lẫn vào", async () => {
  const w = await dung();
  const cu = await donB(w, {}, [dvHomNay()]);
  const cuNop = await donA(w);
  await nopVaXacNhan(w, cuNop, "a", 397_500);
  await datMocSo(w);
  const moi1 = await donMoi(w);
  const moiThua = await donMoi(w);
  const khac = await donB(w, {}, [dvHomNay()], ORG);
  assert.deepEqual([cu, cuNop].map((id) => dauSo(w, id) === 1), [false, false], "chống bài rỗng: hai đơn đầu theo cách cũ");
  await nopVaXacNhan(w, moiThua, "b", 997_500);
  ok(await suaSoKhach(w, moiThua, dichVuDau(w, moiThua), { adult: 1 })); // trả thừa: bớt một khách ⇒ Tour Đảo nợ lại 498.750
  await nopVaXacNhan(w, moi1, "b", 100_000);
  const the = await theKhopPhieu(w);
  assert.deepEqual(tom(hangCua(the, BEN)), { soDon: 4, no: 997_500 + 600_000 + 897_500, canTraLai: 498_750, choXacNhan: 0 });
  assert.deepEqual(tom(hangCua(the, ORG)), { soDon: 1, no: 997_500, canTraLai: 0, choXacNhan: 0 });
  assert.deepEqual(the.tong, { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 2_495_000 + 997_500, canTraLai: 498_750, cho: { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 0 } });
  // Huỷ đơn mới, đơn cũ; xoá đơn của tổ chức: rời thẻ, các đơn khác không đổi số.
  for (const id of [cu, moi1]) ok(await w.call("POST", `/api/orders/${id}/status`, { as: ADM, body: { status: "cancelled", lyDo: "KHACH_DOI_Y" } }));
  ok(await w.call("POST", `/api/orders/${khac}/xoa`, { as: SUP, body: { lyDo: "Xoá thử để kiểm thẻ Đối tác nợ" } }));
  const sau = await theKhopPhieu(w);
  assert.deepEqual([tom(hangCua(sau, BEN)), hangCua(sau, ORG)], [{ soDon: 2, no: 600_000, canTraLai: 498_750, choXacNhan: 0 }, undefined]);
});

test("Công ty hoàn tiền cho khách ở đơn mới: nợ của đối tác tăng đúng số hoàn trên cả Phiếu lẫn thẻ, kể cả khi «Đã thu» thành số âm", async () => {
  const w = await moi();
  const id = await donMoi(w);
  const hoan = (so: number) => w.call("POST", "/api/ledger/refunds", { as: KT, body: { orderId: id, soTien: so, hinhThuc: "BANK_TRANSFER", nguoiTra: "cong_ty" } });
  ok(await thu(w, id, HDV, 500_000, "toi"), 201);
  ok(await hoan(100_000));
  const cho = hangCua(await theKhopPhieu(w), BEN)!;
  assert.deepEqual([cho.no, cho.don[0].daThu], [1_097_500, -100_000]);
  ok(await xacNhanTienMat(w, khoanThu(w, id)));
  assert.equal(hangCua(await theKhopPhieu(w), BEN)!.no, 597_500);
});
const khoanThu = (w: W, id: string) => String(w.q("SELECT id FROM bil_payment_receipt WHERE order_id = ? AND kind_code = 'CUSTOMER_PAYMENT' ORDER BY rowid DESC LIMIT 1", id)[0].id);

test("đơn trả sau theo cách mới: «trong đó trả sau» của thẻ bằng «Đang nợ» ở Hạn mức trả sau, cùng một hàm", async () => {
  const w = await moi();
  ok(await capHanMuc(w, BEN, 5_000_000), 201);
  const id = await donA(w, { paymentTerm: "CREDIT" });
  assert.equal(dauSo(w, id), 1);
  await nopVaXacNhan(w, id, "a", 300_000);
  const the = await theKhopPhieu(w);
  assert.deepEqual([hangCua(the, BEN)!.traSau, (await manHanMuc(w, BEN))!.dangNo, the.tong.traSauTrongHan], [697_500, 697_500, 697_500]);
  ok(await ghiNop(w, id, 97_500), 201);
  const h = hangCua(await theKhopPhieu(w), BEN)!;
  assert.deepEqual([h.traSau, h.choXacNhan, (await manHanMuc(w, BEN))!.dangNo], [697_500, 97_500, 697_500], "khoản chờ không làm giảm nợ ở nơi nào");
});

// Hai thẻ ra hai con số cho cùng một đối tác: bốn trường hợp có lý do, ghim lại để ai đổi thì biết (docs/SYSTEM-DESIGN.md, mục Sổ công nợ).
test("hai thẻ khác số, đơn mới TRƯỚC bước chốt: sổ chưa ghi giá đại lý nên chỉ có phần đã nộp; SAU bước chốt thì bằng nhau", async () => {
  const w = await moi();
  const id = await donMoi(w);
  await nopVaXacNhan(w, id, "b", 400_000);
  assert.deepEqual([hangCua(await theKhopPhieu(w), BEN)!.no, await soSach(w)], [597_500, { nopTruoc: 400_000 }]);
  await nopVaXacNhan(w, id, "b", 597_500);
  ok(await buoc(w, id, "delivered"));
  await dieuChinh(w, id, 100_000, "MUA_GIA_DAI_LY");
  assert.deepEqual([hangCua(await theKhopPhieu(w), BEN)!.no, await soSach(w)], [100_000, { noTheoSo: 100_000 }]);
});

test("hai thẻ khác số, đối tác cũng là nhà cung cấp của đơn: sổ ghi cả giá vốn Công ty nợ họ, thẻ thì không", async () => {
  const w = await dung();
  await benLaNhaCungCap(w);
  await datMocSo(w);
  const id = await donMoi(w);
  await ghiTayMuc(w, id, 500);
  await nopVaXacNhan(w, id, "b", 997_500);
  ok(await buoc(w, id, "delivered"));
  assert.equal(hangCua(await theKhopPhieu(w), BEN), undefined);
  assert.deepEqual(await soSach(w), { congTyNo: 840_000 });
});

// ĐỔI LUẬT có lời chủ 26/12/2026 («đồng ý»): bài này trước đây khoá «thẻ không tính đơn đã Hoàn thành» (đặc tả mục 3). Nay đơn «Hoàn thành» còn nợ được tính ở thẻ và ở mục của đối tác.
for (const cachMoi of [true, false]) test(`đơn đã «Hoàn thành» rồi mới có điều chỉnh (${cachMoi ? "cách ghi sổ mới" : "cách cũ"}): thẻ, mục của đối tác, Phiếu cùng ghi 100.000; đối tác chuyển tiền được, trả hết thì rời`, async () => {
  const w = cachMoi ? await moi() : await dung();
  const id = cachMoi ? await donMoi(w) : await donB(w, {}, [dvHomNay()]);
  await nopVaXacNhan(w, id, "b", 997_500);
  ok(await buoc(w, id, "delivered"));
  ok(await buoc(w, id, "completed"));
  assert.equal(hangCua(await theKhopPhieu(w), BEN), undefined, "đã hết nợ: không hiện");
  assert.deepEqual((await donTinhCongNo(w.env.DB)).map((d) => d.id), cachMoi ? [] : [id], "đơn cách mới đã hết nợ bị bỏ ngay ở câu đọc (khỏi tính lại mỗi lần mở); đơn cách cũ thì phải tính mới biết");
  await dieuChinh(w, id, 100_000, cachMoi ? "MUA_GIA_DAI_LY" : "HOA_HONG");
  assert.deepEqual(tom(hangCua(await theKhopPhieu(w), BEN)), { soDon: 1, no: 100_000, canTraLai: 0, choXacNhan: 0 });
  if (cachMoi) assert.deepEqual(await soSach(w), { noTheoSo: 100_000 }, "bằng thẻ «Tiền đang giữ»");
  await nopVaXacNhan(w, id, "b", 100_000);
  assert.equal(hangCua(await theKhopPhieu(w), BEN), undefined, "trả hết thì rời thẻ và mục");
});

test("đơn «Hoàn thành» của đối tác kiêm nhà cung cấp: số dư sổ âm vì giá vốn mà Phiếu vẫn nợ 100.000 ⇒ phép bỏ đơn hết nợ không được bỏ sót", async () => {
  const w = await dung();
  await benLaNhaCungCap(w);
  await datMocSo(w);
  const id = await donMoi(w);
  await ghiTayMuc(w, id, 500);
  await nopVaXacNhan(w, id, "b", 997_500);
  ok(await buoc(w, id, "delivered"));
  ok(await buoc(w, id, "completed"));
  assert.equal(hangCua(await theKhopPhieu(w), BEN), undefined);
  await dieuChinh(w, id, 100_000, "MUA_GIA_DAI_LY");
  assert.deepEqual(await soSach(w), { congTyNo: 740_000 }, "chống bài rỗng: số dư sổ âm");
  assert.equal(hangCua(await theKhopPhieu(w), BEN)!.no, 100_000);
});

for (const cachMoi of [true, false]) test(`đơn «Hoàn thành» mà Tour Đảo cần trả lại (${cachMoi ? "cách ghi sổ mới" : "cách cũ"}): KHÔNG tính (chủ chưa được hỏi chiều này, giữ như trước 26/12)`, async () => {
  const w = cachMoi ? await moi() : await dung();
  const id = await donB(w, {}, [dvHomNay()]);
  phuTrach(w, id);
  ok(await thu(w, id, HDV, 1_050_000, "toi"));
  if (cachMoi) ok(await xacNhanTienMat(w, khoanCuoi(w, id)));
  ok(await buoc(w, id, "delivered"));
  ok(await w.call("POST", "/api/ledger/settlements", { as: KT, body: { chieu: "nop", partyId: `pty-${HDV}`, phanBo: [{ orderId: id, soTien: 1_050_000 }] } }));
  assert.equal(hangCua(await theKhopPhieu(w), BEN)!.canTraLai, 52_500, "chống bài rỗng: trước «Hoàn thành» thì có");
  ok(await buoc(w, id, "completed"));
  assert.equal(hangCua(await theKhopPhieu(w), BEN), undefined);
});

test("đơn trả sau của tổ chức, thành viên lập, đã «Hoàn thành» rồi nợ thêm 100.000: thẻ, mục của người quản lý, mục của thành viên và «Đang nợ» ở Hạn mức cùng một số", async () => {
  const w = await moi();
  ok(await capHanMuc(w, ORG, 5_000_000));
  const id = await donC(w, TV, { paymentTerm: "CREDIT" });
  w.sqlite.prepare("UPDATE order_service SET depart_date = ? WHERE order_id = ?").run(ngayVN(0), id); // bước chốt chỉ bấm được từ ngày đi
  ok(await ghiThay(w, id, 997_500, 0, KT));
  ok(await xacNhanNop(w, id, KT2));
  ok(await buoc(w, id, "delivered"));
  ok(await buoc(w, id, "completed"));
  const y = ok(await w.call("POST", "/api/ledger/adjustments", { as: KT, body: { loai: "dieu_chinh", orderId: id, benNo: ORG, benDuocNo: congTy(w), soTien: 100_000, loaiDong: "MUA_GIA_DAI_LY", lyDo: "Điều chỉnh theo biên bản đối soát" } }), 201);
  ok(await w.call("POST", `/api/ledger/adjustment-requests/${y.json.yeuCauId}/approve`, { as: KT2 }), 201);
  const h = hangCua(await theKhopPhieu(w), ORG)!; // `theKhopPhieu` so luôn mục của người quản lý và của thành viên với thẻ
  assert.deepEqual([h.no, h.traSau, (await manHanMuc(w, ORG))!.dangNo], [100_000, 100_000, 100_000]);
  for (const as of [QL, TV]) assert.equal((await w.call("GET", "/api/cong-no/cua-toi", { as })).json.nhom[0].phaiTra, 100_000);
});

test("đơn CŨ thu dư: trước bước chốt hai thẻ trái chiều (đặc tả ví dụ 3), số trên thẻ là số của Phiếu", async () => {
  const w = await dung();
  const id = await donB(w, {}, [dvHomNay()]);
  ok(await thu(w, id, KT, 1_050_000, "ben_dat"), 201);
  assert.deepEqual([tom(hangCua(await theKhopPhieu(w), BEN)), await soSach(w), dongSo(w, id).length > 0], [{ soDon: 1, no: 997_500, canTraLai: 0, choXacNhan: 0 }, { dangGiu: 1_050_000 }, true]);
  ok(await nopThang(w, id, 1_050_000));
  const h = hangCua(await theKhopPhieu(w), BEN)!;
  assert.deepEqual([h.no, h.canTraLai], [0, 52_500], "đối tác nộp trọn tiền khách, chưa trừ hoa hồng");
});

test("«Công ty thu» do đối tác khai, chờ đối chiếu: nợ vẫn đủ, phần chờ ghi trên đơn, trên hàng và ở ô tổng; cộng với khoản nộp chờ không đếm trùng, không vượt số còn nợ; Kế toán xác nhận thì hết chờ", async () => {
  const w = await dung();
  const id = await donA(w);
  ok(await thu(w, id, DT, 300_000, "cong_ty"), 201);
  let the = await theKhopPhieu(w);
  assert.deepEqual(tom(hangCua(the, BEN)), { soDon: 1, no: 997_500, canTraLai: 0, choXacNhan: 300_000 });
  assert.deepEqual([the.tong.thanhToanNgay, the.tong.cho], [997_500, { quaHan: 0, traSauTrongHan: 0, thanhToanNgay: 300_000 }]);
  ok(await ghiNop(w, id, 200_000), 201);
  the = await theKhopPhieu(w);
  assert.equal(hangCua(the, BEN)!.choXacNhan, 500_000, "300.000 Công ty thu + 200.000 khoản nộp, mỗi khoản một lần");
  const khac = await donA(w);
  ok(await thu(w, khac, DT, 1_050_000, "cong_ty"), 201);
  the = await theKhopPhieu(w);
  assert.equal(hangCua(the, BEN)!.don.find((d: any) => d.orderId === khac).choXacNhan, 997_500, "khai 1.050.000 nhưng đơn chỉ còn nợ 997.500");
  assert.equal(the.tong.cho.thanhToanNgay, 1_497_500);
  ok(await w.call("POST", `/api/ledger/company-receipts/${khoanThu(w, khac)}/confirm`, { as: KT, body: {} }));
  const sau = hangCua(await theKhopPhieu(w), BEN)!.don.find((d: any) => d.orderId === khac);
  assert.deepEqual([sau.conLai, sau.choXacNhan], [-52_500, 0], "xác nhận xong: vào «Đã thu», hết chờ");
});

test("người của tổ chức khai «Công ty thu» còn chờ: chỉ tính là chờ, không tính thêm là đang giữ (không đếm hai lần)", async () => {
  const w = await dung();
  const id = await donC(w);
  ok(await thu(w, id, QL, 400_000, "cong_ty"), 201);
  const h = hangCua(await theKhopPhieu(w), ORG)!;
  assert.deepEqual([h.no, h.choXacNhan, h.nguoiDoiTacGiu], [997_500, 400_000, 0]);
});

test("người của tổ chức đối tác đang giữ tiền khách: tổ chức vẫn nợ đủ, đơn và hàng ghi số tiền đang ở người của đối tác, không tên không mã người đó; họ nộp về Công ty thì ghi chú hết", async () => {
  const w = await dung();
  const id = await donC(w);
  ok(await thu(w, id, QL, 500_000, "toi"), 201);
  const r = await w.call("GET", "/api/ledger/doi-tac-no", { as: KT });
  let h = hangCua(await theKhopPhieu(w), ORG)!;
  assert.deepEqual([h.no, h.choXacNhan, h.nguoiDoiTacGiu, h.don[0].nguoiDoiTacGiu], [997_500, 0, 500_000, 500_000]);
  assert.ok(!r.text.includes(QL) && !r.text.includes("Quang Quản Lý"), "thân không mang mã hay tên người đang giữ tiền");
  ok(await nopThang(w, id, 500_000, `pty-${QL}`), 201);
  h = hangCua(await theKhopPhieu(w), ORG)!;
  assert.deepEqual([h.no, h.nguoiDoiTacGiu, "nguoiDoiTacGiu" in h.don[0]], [497_500, 0, false]);
});

test("đơn không có ai phía đối tác giữ tiền thì không có ghi chú đó, kể cả khi hướng dẫn viên của Tour Đảo đang giữ tiền mặt", async () => {
  const w = await dung();
  const id = await donB(w, {}, [dvHomNay()]);
  phuTrach(w, id);
  ok(await thu(w, id, HDV, 100_000, "toi"), 201);
  assert.equal(hangCua(await theKhopPhieu(w), BEN)!.nguoiDoiTacGiu, 0);
});
