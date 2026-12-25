// Quyết định A «Cửa mở vé và hạn mức trả sau chỉ xét số nợ với Tour Đảo» (đề xuất docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/A-cua-mo-ve-va-han-muc.md, chủ duyệt
// 25/12/2026 «ok theo khuyến nghị») — phần HẠN MỨC (Đ4, Đ5): bảng «xong khi» mục 3, các dòng 13–16, 18, 19, cột «A»; và hai tiêu chí thêm của bản giao thi công:
//  (i) số đo hạn mức lúc xác nhận = Tổng công nợ của Phiếu ngay sau xác nhận; (ii) sửa tăng đo theo phần tăng của Tổng công nợ (đóng kẽ của dòng 18).
// «Số tiền của đơn này» ở cổng hạn mức là «Đối tác trả Công ty» = tổng giá đại lý + phí đưa đón (dòng thiếu mức tính giá bán lẻ), ở cả bốn nơi: lưu đơn, xác nhận, sửa tăng, và phép
// thử «Trả sau dùng được» của ADR-0224. Công thức «Đang nợ», «Hạn mức khả dụng» không đổi. Chạy qua ứng dụng thật trên SQLite tạm. Tên người, SĐT là GIẢ.
// Cột «Nay» (hành vi trước quyết định A, người soạn đã chạy 24/12) ghi ở tên từng bài.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import { BEN, DT, GIA_DAI_LY, KT, ORG, QL, SALES, capHanMuc, dichVuDau, donA, donB, dung, dvBaLoai, dvCoPhi, loi, manHanMuc, phieu, suaSoKhach, than } from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { CAU_VUOT_HAN_MUC_DOI_TAC, lyDoKhongTraSau } from "./shared/tra-sau.ts";
import { CAU_TRA_SAU_BAT_BUOC_DOI_TAC } from "./shared/han-muc-tra-sau-hien-thi.ts";

type W = Awaited<ReturnType<typeof dung>>;
const ok = (r: { status: number; text: string }, ma: number, ten: string) => assert.equal(r.status, ma, `${ten}: ${r.text}`);
const hanMuc = async (w: W, ben: string, so: number) => ok(await capHanMuc(w, ben, so), 201, `cấp hạn mức ${so}`);
/** Văn phòng lưu một đơn Trả sau cho bên đặt `ben`. */
const vpLuu = (w: W, them: Record<string, unknown> = {}, dichVu?: unknown[]) => w.call("POST", "/api/orders", { as: SALES, body: than({ bookerPartyId: BEN, paymentTerm: "CREDIT", ...them }, dichVu) });
const xacNhan = (w: W, id: string, as: string = SALES) => w.call("POST", `/api/orders/${id}/status`, { as, body: { status: "confirmed" } });
/** Câu vượt hạn mức của văn phòng theo khuôn đã chốt (mục 6 câu 2, phương án a). Số có dấu chấm hàng nghìn và ký hiệu ₫. */
const dong = (n: number) => `${n.toLocaleString("vi-VN")} ₫`;
const cauVuot = (doiTacTra: number, khaDung: number, hanMucSo: number, dangNo: number) =>
  `Đơn trả sau này đối tác trả Công ty ${dong(doiTacTra)}, vượt hạn mức khả dụng của bên đặt là ${dong(khaDung)} (hạn mức ${dong(hanMucSo)}, đang nợ ${dong(dangNo)}).`;

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Dòng 13, 14, 15, 16: đơn mới.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("dòng 13: hạn mức 1.000.000 ₫, chưa nợ — văn phòng lưu đơn mẫu Trả sau (bán lẻ 1.050.000 ₫, đối tác trả 997.500 ₫): đo 997.500 ₫ ⇒ QUA (Nay: từ chối vì đo 1.050.000 ₫)", async () => {
  const w = await dung();
  await hanMuc(w, BEN, 1_000_000);
  const r = await vpLuu(w);
  ok(r, 201, "văn phòng lưu");
  ok(await xacNhan(w, r.json.order.id), 200, "xác nhận");
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 1_000_000, dangNo: GIA_DAI_LY, conDuocDung: 2_500 });
  // Biên: hạn mức thiếu đúng 1 đồng so với số đối tác trả ⇒ từ chối, câu nêu số đối tác trả (không phải giá bán lẻ).
  const w2 = await dung();
  await hanMuc(w2, BEN, GIA_DAI_LY - 1);
  const thieu = await vpLuu(w2);
  assert.deepEqual(loi(thieu), { status: 409, ma: "vuot_han_muc", cau: cauVuot(GIA_DAI_LY, GIA_DAI_LY - 1, GIA_DAI_LY - 1, 0) });
  // Đối tác tự lưu: câu không số, giữ nguyên.
  const dt = await w2.call("POST", "/api/orders", { as: DT, body: than({ paymentTerm: "CREDIT" }) });
  assert.deepEqual(loi(dt), { status: 409, ma: "vuot_han_muc", cau: CAU_VUOT_HAN_MUC_DOI_TAC });
});

test("dòng 14: hạn mức 2.000.000 ₫, đã có một đơn («Đang nợ» 997.500 ₫, khả dụng 1.002.500 ₫) — lưu đơn thứ hai: QUA, nợ thành 1.995.000 ₫ (Nay: từ chối); hạn mức 1.994.999 ₫ thì từ chối", async () => {
  const w = await dung();
  await hanMuc(w, BEN, 2_000_000);
  await donA(w, { paymentTerm: "CREDIT" });
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 2_000_000, dangNo: GIA_DAI_LY, conDuocDung: 1_002_500 });
  const cuaToi = (await w.call("GET", "/api/tra-sau/cua-toi", { as: DT })).json;
  assert.deepEqual([cuaToi.hanMuc, cuaToi.dangNo, cuaToi.conDuocDung], [2_000_000, GIA_DAI_LY, 1_002_500], "màn «Trả sau của tôi» cùng số");
  const hai = await donA(w, { paymentTerm: "CREDIT" });
  assert.deepEqual(await phieu(w, hai), { tong: GIA_DAI_LY, daThu: 0, conLai: GIA_DAI_LY });
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 2_000_000, dangNo: 1_995_000, conDuocDung: 5_000 });

  const w2 = await dung();
  await hanMuc(w2, BEN, 1_994_999);
  await donA(w2, { paymentTerm: "CREDIT" });
  const vp = await vpLuu(w2);
  assert.deepEqual(loi(vp), { status: 409, ma: "vuot_han_muc", cau: cauVuot(GIA_DAI_LY, 997_499, 1_994_999, GIA_DAI_LY) });
  const dt = await w2.call("POST", "/api/orders", { as: DT, body: than({ paymentTerm: "CREDIT" }) });
  assert.deepEqual(loi(dt), { status: 409, ma: "vuot_han_muc", cau: CAU_VUOT_HAN_MUC_DOI_TAC });
});

test("dòng 15: đơn có phí đưa đón (giá đại lý 900.000 ₫ + phí 50.000 ₫, bán lẻ 1.000.000 ₫): đo 950.000 ₫, đúng bằng số thành nợ (Nay: đo 1.050.000 ₫, thành nợ 950.000 ₫)", async () => {
  const w = await dung({ tyLeBp: 1000, phi: true });
  await hanMuc(w, BEN, 949_999);
  const thieu = await vpLuu(w, {}, [dvCoPhi(25_000)]);
  assert.deepEqual(loi(thieu), { status: 409, ma: "vuot_han_muc", cau: cauVuot(950_000, 949_999, 949_999, 0) });
  await hanMuc(w, BEN, 950_000);
  const r = await vpLuu(w, {}, [dvCoPhi(25_000)]);
  ok(r, 201, "văn phòng lưu");
  ok(await xacNhan(w, r.json.order.id), 200, "xác nhận");
  assert.deepEqual(await phieu(w, r.json.order.id), { tong: 950_000, daThu: 0, conLai: 950_000 });
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 950_000, dangNo: 950_000, conDuocDung: 0 });
});

test("dòng 16: hạn mức 1.000.000 ₫ — đối tác lưu đơn mẫu «Thanh toán ngay»: TỪ CHỐI, chỉ còn «Trả sau» (Nay: nhận, vì phép thử ADR-0224 đo 1.050.000 ₫ > hạn mức)", async () => {
  const w = await dung();
  await hanMuc(w, BEN, 1_000_000);
  const ngay = await w.call("POST", "/api/orders", { as: DT, body: than({ paymentTerm: "PREPAID" }) });
  assert.deepEqual(loi(ngay), { status: 409, ma: "tra_sau_bat_buoc_doi_tac", cau: CAU_TRA_SAU_BAT_BUOC_DOI_TAC });
  ok(await w.call("POST", "/api/orders", { as: DT, body: than({ paymentTerm: "CREDIT" }) }), 201, "đối tác lưu Trả sau");
  // Lưu nháp lại cũng qua cùng phép thử: nháp Trả sau đổi sang Thanh toán ngay bị từ chối.
  const nhap = (await w.call("POST", "/api/orders", { as: DT, body: than({ paymentTerm: "CREDIT" }) })).json.order;
  const doi = await w.call("PUT", `/api/orders/${nhap.id}`, { as: DT, body: { ...than({ paymentTerm: "PREPAID" }), expectedUpdatedAt: nhap.updatedAt } });
  assert.deepEqual(loi(doi), { status: 409, ma: "tra_sau_bat_buoc_doi_tac", cau: CAU_TRA_SAU_BAT_BUOC_DOI_TAC });
  // Biên: hạn mức thiếu 1 đồng so với số đối tác trả ⇒ Trả sau không dùng được ⇒ «Thanh toán ngay» được nhận như trước.
  const w2 = await dung();
  await hanMuc(w2, BEN, GIA_DAI_LY - 1);
  ok(await w2.call("POST", "/api/orders", { as: DT, body: than({ paymentTerm: "PREPAID" }) }), 201, "đối tác lưu Thanh toán ngay khi hạn mức không đủ");
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Tiêu chí (i): số đo lúc xác nhận = Tổng công nợ của Phiếu ngay sau xác nhận.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
const CA_DO: readonly { ten: string; tuyChon: Record<string, unknown>; dichVu: () => unknown[] | undefined; tong: number }[] = [
  { ten: "đơn mẫu, hoa hồng 5 %", tuyChon: {}, dichVu: () => undefined, tong: GIA_DAI_LY },
  { ten: "đơn có phí đưa đón 50.000 ₫, hoa hồng 10 %", tuyChon: { tyLeBp: 1000, phi: true }, dichVu: () => [dvCoPhi(25_000)], tong: 950_000 },
  { ten: "đơn có phí 150.000 ₫ lớn hơn hoa hồng 100.000 ₫ (số đo LỚN hơn giá bán lẻ)", tuyChon: { tyLeBp: 1000, phi: true }, dichVu: () => [dvCoPhi(75_000)], tong: 1_050_000 },
  { ten: "hoa hồng theo loại khách (200.000 / 0 / 300.000 ₫ mỗi khách)", tuyChon: { moiKhach: 200_000, theoLoai: { treEm: 0, nguoiCaoTuoi: 300_000 } }, dichVu: () => [dvBaLoai({ adult: 2, child: 1, senior: 1 })], tong: 1_000_000 },
];
for (const c of CA_DO) {
  test(`(i) số đo lúc xác nhận = Tổng công nợ của Phiếu ngay sau xác nhận — ${c.ten}: hạn mức đúng bằng ${c.tong.toLocaleString("vi-VN")} ₫ thì xác nhận được, hạ 1 đồng thì cổng lúc xác nhận từ chối và nêu đúng số đó`, async () => {
    // Thế giới 1: lưu khi hạn mức còn rộng, hạ hạn mức xuống thiếu 1 đồng rồi xác nhận ⇒ chính cổng LÚC XÁC NHẬN từ chối.
    const w = await dung(c.tuyChon);
    await hanMuc(w, BEN, 5_000_000);
    const r = await vpLuu(w, {}, c.dichVu());
    ok(r, 201, "văn phòng lưu");
    await hanMuc(w, BEN, c.tong - 1);
    assert.deepEqual(loi(await xacNhan(w, r.json.order.id)), { status: 409, ma: "vuot_han_muc", cau: cauVuot(c.tong, c.tong - 1, c.tong - 1, 0) });
    assert.equal(w.q("SELECT status FROM orders WHERE id = ?", r.json.order.id)[0].status, "draft");
    // Nâng đúng 1 đồng ⇒ qua; Phiếu ngay sau xác nhận có Tổng công nợ đúng bằng số vừa đo, và hạn mức dùng hết.
    await hanMuc(w, BEN, c.tong);
    ok(await xacNhan(w, r.json.order.id), 200, "xác nhận");
    assert.deepEqual(await phieu(w, r.json.order.id), { tong: c.tong, daThu: 0, conLai: c.tong });
    assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: c.tong, dangNo: c.tong, conDuocDung: 0 });
  });
}

test("(i) đơn do đối tác tự gửi và đơn của tổ chức (người quản lý lập thay mặt): cổng lúc Gửi đơn cũng đo số đối tác trả — hạn mức đúng 997.500 ₫ thì xác nhận được", async () => {
  const w = await dung();
  await hanMuc(w, BEN, GIA_DAI_LY);
  const a = await donA(w, { paymentTerm: "CREDIT" });
  assert.deepEqual(await phieu(w, a), { tong: GIA_DAI_LY, daThu: 0, conLai: GIA_DAI_LY });
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: GIA_DAI_LY, dangNo: GIA_DAI_LY, conDuocDung: 0 });
  await hanMuc(w, ORG, GIA_DAI_LY);
  const lap = await w.call("POST", "/api/orders", { as: QL, body: than({ tuCach: ORG, paymentTerm: "CREDIT" }) });
  ok(lap, 201, "người quản lý lập thay mặt");
  ok(await w.call("POST", `/api/orders/${lap.json.order.id}/gui-don`, { as: QL, body: {} }), 200, "gửi đơn");
  assert.deepEqual(await manHanMuc(w, ORG), { hanMuc: GIA_DAI_LY, dangNo: GIA_DAI_LY, conDuocDung: 0 });
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Dòng 18, 19 và tiêu chí (ii): sửa số khách ở đơn Trả sau đã xác nhận — qua cổng khi TỔNG CÔNG NỢ tăng, đo đúng phần tăng đó, bất kể tổng bán lẻ.
// Đơn: 2 người lớn, 1 trẻ em, 1 người cao tuổi; giá 500.000 / 400.000 / 300.000 ₫; hoa hồng mỗi khách 200.000 / 0 / 300.000 ₫ ⇒ bán lẻ 1.700.000 ₫, Tổng công nợ 1.000.000 ₫.
// Hạn mức hạ còn 1.050.000 ₫ ⇒ khả dụng 50.000 ₫.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
async function donBaLoai(): Promise<{ w: W; id: string; sv: string }> {
  const w = await dung({ moiKhach: 200_000, theoLoai: { treEm: 0, nguoiCaoTuoi: 300_000 } });
  await hanMuc(w, BEN, 1_700_000);
  const id = await donB(w, { paymentTerm: "CREDIT" }, [dvBaLoai({ adult: 2, child: 1, senior: 1 })]);
  assert.equal(w.q("SELECT total FROM orders WHERE id = ?", id)[0].total, 1_700_000, "chống bài rỗng: tổng bán lẻ 1.700.000 ₫");
  assert.deepEqual(await phieu(w, id), { tong: 1_000_000, daThu: 0, conLai: 1_000_000 });
  await hanMuc(w, BEN, 1_050_000);
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 1_050_000, dangNo: 1_000_000, conDuocDung: 50_000 });
  return { w, id, sv: dichVuDau(w, id) };
}

test("dòng 18: bớt 1 người lớn, thêm 1 trẻ em — bán lẻ GIẢM 100.000 ₫ nhưng Tổng công nợ TĂNG 100.000 ₫ > khả dụng 50.000 ₫ ⇒ TỪ CHỐI (Nay: lệnh qua, không qua cổng; «Đang nợ» 1.100.000 ₫ vượt hạn mức 1.050.000 ₫)", async () => {
  const { w, id, sv } = await donBaLoai();
  const r = await suaSoKhach(w, id, sv, { adult: 1, child: 2, senior: 1 });
  assert.deepEqual(loi(r), { status: 409, ma: "vuot_han_muc", cau: "Số tiền tăng thêm 100.000 ₫ vượt hạn mức khả dụng của bên đặt là 50.000 ₫ (hạn mức 1.050.000 ₫, đang nợ 1.000.000 ₫)." });
  assert.deepEqual(await phieu(w, id), { tong: 1_000_000, daThu: 0, conLai: 1_000_000 }, "không ghi gì");
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 1_050_000, dangNo: 1_000_000, conDuocDung: 50_000 });
  // (ii) đúng PHẦN TĂNG: nới hạn mức vừa đủ phần tăng 100.000 ₫ (khả dụng 100.000 ₫) thì qua; nợ không bao giờ vượt hạn mức.
  await hanMuc(w, BEN, 1_099_999);
  assert.equal(loi(await suaSoKhach(w, id, sv, { adult: 1, child: 2, senior: 1 })).ma, "vuot_han_muc", "khả dụng 99.999 ₫ < phần tăng 100.000 ₫");
  await hanMuc(w, BEN, 1_100_000);
  ok(await suaSoKhach(w, id, sv, { adult: 1, child: 2, senior: 1 }), 200, "sửa khi khả dụng đủ phần tăng");
  assert.deepEqual(await phieu(w, id), { tong: 1_100_000, daThu: 0, conLai: 1_100_000 });
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 1_100_000, dangNo: 1_100_000, conDuocDung: 0 });
});

test("dòng 19: thêm 1 người cao tuổi — bán lẻ TĂNG 300.000 ₫ nhưng Tổng công nợ không đổi (hoa hồng 300.000 ₫ nuốt hết) ⇒ QUA, không qua cổng (Nay: từ chối «Số tiền tăng thêm 300.000 ₫…»)", async () => {
  const { w, id, sv } = await donBaLoai();
  ok(await suaSoKhach(w, id, sv, { adult: 2, child: 1, senior: 2 }), 200, "thêm 1 người cao tuổi");
  assert.equal((await w.call("GET", `/api/orders/${id}/payments`, { as: KT })).json.phaiThu, 2_000_000, "chống bài rỗng: phải thu bán lẻ tăng 300.000 ₫");
  assert.deepEqual(await phieu(w, id), { tong: 1_000_000, daThu: 0, conLai: 1_000_000 });
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 1_050_000, dangNo: 1_000_000, conDuocDung: 50_000 });
});

test("(ii) phần tăng đo theo Tổng công nợ ở cả ba chiều: nợ tăng ít hơn bán lẻ (thêm 1 người lớn: bán lẻ +500.000 ₫, nợ +300.000 ₫), nợ giảm, và y nguyên", async () => {
  const { w, id, sv } = await donBaLoai();
  // Thêm 1 người lớn: bán lẻ +500.000, hoa hồng +200.000 ⇒ Tổng công nợ +300.000 > khả dụng 50.000 ⇒ từ chối, câu nêu 300.000 (không phải 500.000).
  const r = await suaSoKhach(w, id, sv, { adult: 3, child: 1, senior: 1 });
  assert.deepEqual(loi(r), { status: 409, ma: "vuot_han_muc", cau: "Số tiền tăng thêm 300.000 ₫ vượt hạn mức khả dụng của bên đặt là 50.000 ₫ (hạn mức 1.050.000 ₫, đang nợ 1.000.000 ₫)." });
  await hanMuc(w, BEN, 1_300_000);
  ok(await suaSoKhach(w, id, sv, { adult: 3, child: 1, senior: 1 }), 200, "khả dụng 300.000 ₫ đủ phần tăng của nợ (không cần đủ 500.000 ₫ của bán lẻ)");
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 1_300_000, dangNo: 1_300_000, conDuocDung: 0 });
  // Bớt 1 trẻ em: bán lẻ −400.000, hoa hồng 0 ⇒ Tổng công nợ −400.000 ⇒ không qua cổng dù khả dụng đang 0.
  ok(await suaSoKhach(w, id, sv, { adult: 3, child: 0, senior: 1 }), 200, "nợ giảm");
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 1_300_000, dangNo: 900_000, conDuocDung: 400_000 });
});

test("(ii) đơn Trả sau thuộc Đ1 đã thu một phần: phần tăng của Tổng công nợ cộng vào nợ còn lại, không coi cả tổng mới là nợ", async () => {
  const { w, id, sv } = await donBaLoai();
  ok(await w.call("POST", `/api/orders/${id}/payments`, { as: KT, body: { soTien: 600_000, hinhThuc: "CASH", nguoiThu: "cong_ty" } }), 201, "Kế toán ghi Công ty thu 600.000");
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 1_050_000, dangNo: 400_000, conDuocDung: 650_000 });
  ok(await suaSoKhach(w, id, sv, { adult: 1, child: 2, senior: 1 }), 200, "Tổng công nợ +100.000 ≤ khả dụng 650.000");
  assert.deepEqual(await manHanMuc(w, BEN), { hanMuc: 1_050_000, dangNo: 500_000, conDuocDung: 550_000 });
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Đ5: câu vượt hạn mức — luật thuần.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("Đ5: câu vượt hạn mức — số đo là «Đối tác trả Công ty» thì dùng khuôn mới; số đo là tổng đơn (đơn ngoài Đ1) và câu «Số tiền tăng thêm…» giữ nguyên chữ", () => {
  const hm = { hanMuc: 1_000_000, gioTra: 168, gioAnHan: 0, tuNgay: "2026-01-01", denNgay: null };
  const goc = { hanMuc: hm, noHienTai: 0, coDonQuaHan: false };
  assert.equal(lyDoKhongTraSau({ ...goc, soTienDon: 1_000_001, doiTacTra: true })?.cau, "Đơn trả sau này đối tác trả Công ty 1.000.001 ₫, vượt hạn mức khả dụng của bên đặt là 1.000.000 ₫ (hạn mức 1.000.000 ₫, đang nợ 0 ₫).");
  assert.equal(lyDoKhongTraSau({ ...goc, soTienDon: 1_000_001 })?.cau, "Đơn trả sau 1.000.001 ₫ vượt hạn mức khả dụng của bên đặt là 1.000.000 ₫ (hạn mức 1.000.000 ₫, đang nợ 0 ₫).");
  for (const doiTacTra of [true, false]) {
    assert.equal(lyDoKhongTraSau({ ...goc, soTienDon: 1_000_001, loai: "sua_tang", doiTacTra })?.cau, "Số tiền tăng thêm 1.000.001 ₫ vượt hạn mức khả dụng của bên đặt là 1.000.000 ₫ (hạn mức 1.000.000 ₫, đang nợ 0 ₫).");
    assert.equal(lyDoKhongTraSau({ ...goc, soTienDon: 1_000_000, doiTacTra }), null, "bằng đúng phần khả dụng thì qua");
  }
});
