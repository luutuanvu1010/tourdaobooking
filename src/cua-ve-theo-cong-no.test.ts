// Quyết định A «Cửa mở vé và hạn mức trả sau chỉ xét số nợ với Tour Đảo» (đề xuất docs/superpowers/specs/2026-12-24-tach-hai-luong-de-xuat/A-cua-mo-ve-va-han-muc.md, chủ duyệt
// 25/12/2026 «ok theo khuyến nghị») — phần CỬA MỞ VÉ (Đ1, Đ2, Đ5): bảng «xong khi» mục 3, các dòng 1–12, 17, 20, 21, cột «A».
// Đơn thuộc Đ1 (đã xác nhận, chưa huỷ, có Phiếu công nợ, bên đặt mang loại đối tác được hưởng khác «Khách lẻ»), Thanh toán ngay, kể cả «Trả lúc check-in»: vé mở khi và chỉ khi
// Công nợ còn lại của Phiếu ≤ 0 — cả ba nhóm (a) đối tác tự lập, (b) văn phòng lập hộ, (c) người của tổ chức lập thay mặt. Không nhánh nào so với phải thu bán lẻ.
// Mỗi bước đọc HAI số qua ứng dụng thật (SQLite tạm): Phiếu (`GET /api/orders/:id/cong-no-dai-ly`) và cờ mở vé của Nền tảng (`GET /api/ve/don/:id`, `thuDu`).
// Cột «Nay» của bảng (hành vi trước quyết định A, người soạn đã chạy 24/12) ghi ở chú thích từng dòng; ô IN ĐẬM của bảng là ô đổi. Tên người, SĐT là GIẢ.
import { test } from "node:test";
import assert from "node:assert/strict";
// tệp .mjs không có khai kiểu; typecheck không phủ *.test.ts
import {
  ADM, DT, GIA_DAI_LY, GIA_LE, HDV, KT, KT2, NCC, QL, SALES, TV, benKiaDaNhan, donA, donB, donC, dung, dvCoPhi, dvMau, ghiNop, ghiThay, khoiVe, lapDon, nopThang, nopVaXacNhan,
  phieu, phuTrach, thu, tienVe, tuChoiNop, xacNhanNop,
} from "../tests/audit/cua-ve-han-muc-khung.mjs";
import { seedStaff } from "../tests/audit/harness.mjs";
import { CAU_CHO_CONG_TY_XAC_NHAN, CAU_CHO_DOI_TAC_NOP, CAU_DOI_TAC_CHO_NOP } from "./shared/ve-cau-khoa.ts";
import { choDoiTacNop, cuaTheoCongNo, thuDu, vangDoDoiTacNo } from "./modules/ve-dien-tu/rules.ts";

type W = Awaited<ReturnType<typeof dung>>;
const ok = (r: { status: number; text: string }, ma: number, ten: string) => assert.equal(r.status, ma, `${ten}: ${r.text}`);

/**
 * Một bước của bảng: Phiếu còn `con` và vé `mo` (true = mở). Kèm bất biến của Đ2 cho mọi đơn Thanh toán ngay thuộc Đ1 có Tổng công nợ > 0: cờ mở vé ĐÚNG BẰNG «Phiếu còn ≤ 0»,
 * và câu khoá của văn phòng là câu đã chốt («Đang chờ đối tác nộp tiền về công ty…», cờ `choDoiTacNop`) — không còn «Đơn chưa thu đủ tiền…» của số bán lẻ.
 */
async function buoc(w: W, id: string, ten: string, con: number, mo: boolean) {
  const p = await phieu(w, id);
  assert.ok(p, `${ten}: đơn phải có Phiếu công nợ`);
  assert.equal(p.conLai, con, `${ten}: Công nợ còn lại của Phiếu`);
  const v = await khoiVe(w, id);
  assert.equal(v.thuDu, mo, `${ten}: vé ${mo ? "phải MỞ" : "phải KHOÁ"} (Phiếu còn ${con})`);
  assert.equal(v.thuDu, p.conLai <= 0, `${ten}: cờ mở vé phải đúng bằng «Phiếu còn ≤ 0»`);
  assert.equal(v.choDoiTacNop, !mo, `${ten}: khoá vì đối tác chưa trả đủ ⇒ câu «Đang chờ đối tác nộp tiền về công ty…»`);
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Nhóm (a): đối tác tự lập cho mình — dòng 1 đến 4.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("dòng 1 (a): nộp 997.500 ₫ kèm khai «Khách đã trả bạn 1.050.000 ₫» — chờ Kế toán / bị từ chối: khoá; Kế toán xác nhận: mở (Nay: khoá / mở — không đổi)", async () => {
  const w = await dung();
  const cho = await donA(w);
  await buoc(w, cho, "vừa xác nhận", GIA_DAI_LY, false);
  ok(await ghiNop(w, cho, GIA_DAI_LY, GIA_LE), 201, "ghi khoản nộp");
  await buoc(w, cho, "khoản nộp chờ Kế toán", GIA_DAI_LY, false);
  ok(await xacNhanNop(w, cho), 200, "Kế toán xác nhận");
  await buoc(w, cho, "Kế toán đã xác nhận", 0, true);

  const tuChoi = await donA(w);
  ok(await ghiNop(w, tuChoi, GIA_DAI_LY, GIA_LE), 201, "ghi khoản nộp");
  ok(await tuChoiNop(w, tuChoi), 200, "Kế toán từ chối");
  await buoc(w, tuChoi, "khoản nộp bị từ chối", GIA_DAI_LY, false);
});

test("dòng 2 (a): khách cọc đối tác 500.000 ₫, hướng dẫn viên thu 550.000 ₫: Phiếu còn 447.500 ₫, khoá; đối tác nộp 447.500 ₫, Kế toán xác nhận: mở (Nay: khoá / mở — không đổi)", async () => {
  const w = await dung();
  const id = await donA(w, { declaredDeposit: 500_000 });
  phuTrach(w, id);
  ok(await thu(w, id, HDV, 550_000, "toi"), 201, "hướng dẫn viên thu");
  await buoc(w, id, "hướng dẫn viên thu 550.000", 447_500, false);
  await nopVaXacNhan(w, id, "a", 447_500);
  await buoc(w, id, "đối tác nộp 447.500, đã xác nhận", 0, true);
});

test("dòng 3 (a): hướng dẫn viên «Tôi thu» hoặc Kế toán ghi «Công ty thu» 1.000.000 ₫ ⇒ Phiếu −2.500 ₫: vé MỞ dù khách còn thiếu 50.000 ₫ so với giá bán (Nay: khoá — NỚI)", async () => {
  const w = await dung();
  const hdv = await donA(w);
  phuTrach(w, hdv);
  ok(await thu(w, hdv, HDV, 1_000_000, "toi"), 201, "hướng dẫn viên thu");
  await buoc(w, hdv, "hướng dẫn viên «Tôi thu» 1.000.000", -2_500, true);

  const keToan = await donA(w);
  ok(await thu(w, keToan, KT, 1_000_000, "cong_ty"), 201, "Kế toán ghi Công ty thu");
  await buoc(w, keToan, "Kế toán ghi «Công ty thu» 1.000.000", -2_500, true);
});

test("dòng 4 (a): quầy nhà cung cấp thu 1.050.000 ₫ — chờ Kế toán: khoá; Kế toán xác nhận «Bên kia đã nhận»: Phiếu −52.500 ₫, mở (Nay: khoá / mở — không đổi)", async () => {
  const w = await dung();
  const id = await donA(w, {}, [dvMau("ZQ1")]);
  phuTrach(w, id);
  ok(await thu(w, id, HDV, GIA_LE, { nhaCungCapPartyId: NCC }), 201, "khai quầy thu");
  await buoc(w, id, "tiền tại quầy chờ Kế toán", GIA_DAI_LY, false);
  ok(await benKiaDaNhan(w, id), 200, "Bên kia đã nhận");
  await buoc(w, id, "Kế toán xác nhận tiền quầy", -52_500, true);
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Nhóm (b): Bán hàng lập hộ đối tác — dòng 5 đến 10. Ba ca SIẾT của câu 1 (dòng 6, 7, 10): chủ chọn phương án (a) «một luật: đối tác hết nợ thì mở».
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("dòng 5 (b): Bán hàng «Tôi thu» 997.500 ₫ (đúng giá đại lý) ⇒ Phiếu 0: vé MỞ (Nay: khoá, đòi đủ 1.050.000 ₫ — NỚI)", async () => {
  const w = await dung();
  const id = await donB(w);
  await buoc(w, id, "vừa xác nhận", GIA_DAI_LY, false);
  ok(await thu(w, id, SALES, GIA_DAI_LY, "toi"), 201, "Bán hàng thu");
  await buoc(w, id, "Bán hàng «Tôi thu» 997.500", 0, true);
});

test("dòng 6 (b): Bán hàng ghi «Công ty thu» tiền mặt 1.050.000 ₫ đang chờ Kế toán ⇒ Phiếu còn 997.500 ₫: vé KHOÁ (Nay: mở — SIẾT); Kế toán ghi nhận: Phiếu −52.500 ₫, mở", async () => {
  const w = await dung();
  const id = await donB(w);
  ok(await thu(w, id, SALES, GIA_LE, "cong_ty"), 201, "Bán hàng ghi Công ty thu (gọi thẳng máy chủ)");
  await buoc(w, id, "«Công ty thu» tiền mặt chờ Kế toán", GIA_DAI_LY, false);
  ok(await nopThang(w, id, GIA_LE, `pty-${SALES}`), 201, "Kế toán ghi Bán hàng nộp");
  await buoc(w, id, "Kế toán ghi nhận", -52_500, true);
});

test("dòng 7 (b): quầy nhà cung cấp thu 1.050.000 ₫ đang chờ Kế toán ⇒ Phiếu còn 997.500 ₫: vé KHOÁ (Nay: mở — SIẾT); Kế toán xác nhận: Phiếu −52.500 ₫, mở", async () => {
  const w = await dung();
  const id = await donB(w, {}, [dvMau("ZQ1")]);
  ok(await thu(w, id, SALES, GIA_LE, { nhaCungCapPartyId: NCC }), 201, "khai quầy thu");
  await buoc(w, id, "tiền tại quầy chờ Kế toán", GIA_DAI_LY, false);
  ok(await benKiaDaNhan(w, id), 200, "Bên kia đã nhận");
  await buoc(w, id, "Kế toán xác nhận tiền quầy", -52_500, true);
});

test("dòng 8 (b): «bên đặt nhận» 1.050.000 ₫: khoá; đối tác nộp 997.500 ₫ về Công ty (Kế toán ghi nộp, hoặc Bán hàng ghi thay rồi Kế toán xác nhận): mở (Nay: khoá / mở — không đổi)", async () => {
  const w = await dung();
  const nop = await donB(w);
  ok(await thu(w, nop, SALES, GIA_LE, "ben_dat"), 201, "khai bên đặt nhận");
  await buoc(w, nop, "«bên đặt nhận» chờ Kế toán", GIA_DAI_LY, false);
  ok(await benKiaDaNhan(w, nop), 200, "Bên kia đã nhận");
  await buoc(w, nop, "Kế toán xác nhận bên đặt đã nhận", GIA_DAI_LY, false);
  ok(await nopThang(w, nop, GIA_DAI_LY), 201, "Kế toán ghi đối tác nộp");
  await buoc(w, nop, "đối tác nộp 997.500", 0, true);

  const thay = await donB(w);
  ok(await ghiThay(w, thay, GIA_DAI_LY, GIA_LE), 201, "Bán hàng ghi thay");
  await buoc(w, thay, "ghi thay chờ Kế toán", GIA_DAI_LY, false);
  ok(await xacNhanNop(w, thay), 200, "Kế toán xác nhận");
  await buoc(w, thay, "ghi thay đã xác nhận", 0, true);
});

test("dòng 9 (b): giá đại lý 900.000 ₫ + phí đưa đón 50.000 ₫, bán lẻ 1.000.000 ₫ — «Tôi thu» 900.000 ₫: Phiếu còn 50.000 ₫, khoá; thu đủ 950.000 ₫: Phiếu 0, vé MỞ (Nay: khoá / khoá — NỚI)", async () => {
  const w = await dung({ tyLeBp: 1000, phi: true });
  const id = await donB(w, {}, [dvCoPhi(25_000)]);
  await buoc(w, id, "vừa xác nhận", 950_000, false);
  ok(await thu(w, id, SALES, 900_000, "toi"), 201, "thu 900.000");
  await buoc(w, id, "«Tôi thu» 900.000 (đủ giá đại lý, chưa đủ phí)", 50_000, false);
  ok(await thu(w, id, SALES, 50_000, "toi"), 201, "thu thêm 50.000");
  await buoc(w, id, "«Tôi thu» 950.000 (đủ giá đại lý + phí)", 0, true);
});

test("dòng 10 (b): phí đưa đón 150.000 ₫ lớn hơn hoa hồng 100.000 ₫ — «Tôi thu» đủ bán lẻ 1.000.000 ₫ mà Phiếu còn 50.000 ₫: vé KHOÁ (Nay: mở — SIẾT); thu nốt 50.000 ₫: mở", async () => {
  const w = await dung({ tyLeBp: 1000, phi: true });
  const id = await donB(w, {}, [dvCoPhi(75_000)]);
  await buoc(w, id, "vừa xác nhận", 1_050_000, false);
  ok(await thu(w, id, SALES, 1_000_000, "toi"), 201, "thu đủ bán lẻ");
  assert.equal((await tienVe(w, id)).daThu, (await tienVe(w, id)).phaiThu, "chống bài rỗng: theo sổ bán lẻ khách đã trả đủ 1.000.000 ₫");
  await buoc(w, id, "«Tôi thu» đủ bán lẻ, đối tác còn nợ phí", 50_000, false);
  ok(await thu(w, id, SALES, 50_000, "toi"), 201, "thu nốt phí");
  await buoc(w, id, "thu nốt 50.000", 0, true);
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Nhóm (c): người của tổ chức đối tác lập thay mặt tổ chức — dòng 11, 12.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("dòng 11 (c): Kế toán ghi thay khoản nộp 997.500 ₫ của tổ chức, Kế toán khác xác nhận ⇒ Phiếu 0: vé MỞ (Nay: khoá, đòi thêm 52.500 ₫ — NỚI)", async () => {
  for (const nguoiLap of [QL, TV]) {
    const w = await dung();
    const id = await donC(w, nguoiLap);
    await buoc(w, id, "vừa xác nhận", GIA_DAI_LY, false);
    ok(await ghiThay(w, id, GIA_DAI_LY, GIA_LE, KT), 201, "Kế toán ghi thay");
    await buoc(w, id, "ghi thay chờ xác nhận", GIA_DAI_LY, false);
    ok(await xacNhanNop(w, id, KT2), 200, "Kế toán khác xác nhận");
    await buoc(w, id, `đã xác nhận (người lập ${nguoiLap === QL ? "là người quản lý" : "là thành viên"})`, 0, true);
  }
});

test("dòng 12 (c): người lập thay mặt tự ghi «Tôi thu» 1.050.000 ₫, chưa đồng nào về Công ty ⇒ Phiếu vẫn còn 997.500 ₫ (bản vá L1): vé KHOÁ (Nay: khoá — không đổi)", async () => {
  for (const nguoiLap of [QL, TV]) {
    const w = await dung();
    const id = await donC(w, nguoiLap);
    ok(await thu(w, id, nguoiLap, GIA_LE, "toi"), 201, "người lập tự ghi Tôi thu");
    assert.equal((await tienVe(w, id)).choNop, GIA_LE, "chống bài rỗng: theo sổ bán lẻ khách đã trả đủ, tiền ở tay người phía đối tác");
    await buoc(w, id, "người phía đối tác đang cầm tiền", GIA_DAI_LY, false);
  }
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Đơn «Trả lúc check-in» — dòng 17, 20, 21: cửa vé không có nhánh riêng, Đ2 áp cả đơn này, nhóm (a) lẫn (b).
// ---------------------------------------------------------------------------------------------------------------------------------------------------
for (const nhom of ["a", "b"] as const) {
  test(`dòng 17 («Trả lúc check-in», nhóm ${nhom}): hướng dẫn viên thu tiền mặt 1.000.000 ₫ ⇒ Phiếu −2.500 ₫: vé MỞ (Nay: khoá — NỚI); thu nốt 50.000 ₫: Phiếu −52.500 ₫, mở`, async () => {
    const w = await dung({ checkin: true });
    const id = await lapDon[nhom](w, { traLucCheckin: true });
    phuTrach(w, id);
    assert.equal(w.q("SELECT count(*) AS n FROM ord_checkin_payment WHERE order_id = ?", id)[0].n, 1, "chống bài rỗng: đơn mang dấu «Trả lúc check-in»");
    await buoc(w, id, "vừa xác nhận", GIA_DAI_LY, false);
    ok(await thu(w, id, HDV, 1_000_000, "toi"), 201, "hướng dẫn viên thu 1.000.000");
    await buoc(w, id, "thu hộ đủ giá đại lý, thiếu so với bán lẻ", -2_500, true);
    ok(await thu(w, id, HDV, 50_000, "toi"), 201, "thu nốt 50.000");
    await buoc(w, id, "thu đủ bán lẻ", -52_500, true);
  });

  test(`dòng 20 («Trả lúc check-in», nhóm ${nhom}, khách đã đưa đối tác 500.000 ₫): đối tác nộp trước 447.500 ₫, Phiếu còn 550.000 ₫: khoá; hướng dẫn viên thu 550.000 ₫: Phiếu 0, mở (Nay: khoá / mở — không đổi)`, async () => {
    const w = await dung({ checkin: true });
    const id = await lapDon[nhom](w, { traLucCheckin: true, declaredDeposit: 500_000 });
    phuTrach(w, id);
    await nopVaXacNhan(w, id, nhom, 447_500);
    await buoc(w, id, "đối tác nộp trước 447.500", 550_000, false);
    ok(await thu(w, id, HDV, 550_000, "toi"), 201, "hướng dẫn viên thu 550.000");
    await buoc(w, id, "hướng dẫn viên thu hộ 550.000", 0, true);
  });

  test(`dòng 21 («Trả lúc check-in», nhóm ${nhom}, khách đã đưa đối tác 500.000 ₫): đối tác nộp đủ 997.500 ₫ trước: Phiếu 0, mở; hướng dẫn viên thu 550.000 ₫: Phiếu −550.000 ₫, vẫn mở (Nay: mở / mở — không đổi)`, async () => {
    const w = await dung({ checkin: true });
    const id = await lapDon[nhom](w, { traLucCheckin: true, declaredDeposit: 500_000 });
    phuTrach(w, id);
    await nopVaXacNhan(w, id, nhom, GIA_DAI_LY);
    await buoc(w, id, "đối tác nộp đủ 997.500 trước", 0, true);
    ok(await thu(w, id, HDV, 550_000, "toi"), 201, "hướng dẫn viên thu 550.000");
    await buoc(w, id, "Tour Đảo nợ lại đối tác 550.000", -550_000, true);
  });
}

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Tiêu chí (iv): cửa vé của đơn thuộc Đ1 CHỈ đọc hàm «Công nợ đại lý» — không so với phải thu bán lẻ ở nhánh nào.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("(iv) số tiêm cho kho vé mang Phiếu của đơn thuộc Đ1 (`congNoDoiTac`), ĐÚNG ba số của hàm «Công nợ đại lý»; cặp số bán lẻ giữ nguyên bên cạnh nhưng cửa không đọc", async () => {
  const w = await dung();
  for (const id of [await donA(w), await donB(w), await donC(w)]) {
    const p = await phieu(w, id);
    const t = await tienVe(w, id);
    assert.deepEqual(t.congNoDoiTac, p, "ba số của Phiếu");
    assert.deepEqual([t.daThu, t.phaiThu], [0, GIA_LE], "cặp số bán lẻ không đổi nghĩa (các màn khác, bài của bản vá L1 còn đọc)");
  }
});

test("(iv) luật thuần `thuDu`: đơn có Phiếu, Thanh toán ngay, Tổng công nợ > 0 ⇒ chỉ so «Công nợ còn lại ≤ 0», bỏ qua cặp số bán lẻ ở cả hai chiều", () => {
  const banLe = (daThu: number, phaiThu: number) => ({ daThu, phaiThu, choNop: 0, choXacNhan: 0, traSau: null });
  const phieuCon = (conLai: number) => ({ tong: GIA_DAI_LY, daThu: GIA_DAI_LY - conLai, conLai });
  // sổ bán lẻ không có đồng nào (đơn luật mới của đề xuất B) mà đối tác đã hết nợ ⇒ mở
  assert.equal(thuDu({ ...banLe(0, GIA_LE), congNoDoiTac: phieuCon(0) }), true);
  assert.equal(thuDu({ ...banLe(0, GIA_LE), congNoDoiTac: phieuCon(-52_500) }), true);
  // sổ bán lẻ đã thu đủ, thậm chí dư, mà đối tác còn nợ 1 đồng ⇒ khoá
  assert.equal(thuDu({ ...banLe(GIA_LE, GIA_LE), congNoDoiTac: phieuCon(1) }), false);
  assert.equal(thuDu({ ...banLe(GIA_LE * 2, GIA_LE), congNoDoiTac: phieuCon(GIA_DAI_LY) }), false);
  for (const con of [GIA_DAI_LY, 1, 0, -1]) {
    for (const [da, phai] of [[0, GIA_LE], [GIA_LE - 1, GIA_LE], [GIA_LE, GIA_LE], [GIA_LE + 1, GIA_LE], [0, 0]] as const) {
      const t = { ...banLe(da, phai), congNoDoiTac: phieuCon(con) };
      assert.equal(cuaTheoCongNo(t), true);
      assert.equal(thuDu(t), con <= 0, `còn ${con}, sổ bán lẻ ${da}/${phai}`);
      assert.equal(choDoiTacNop(t), con > 0, "khoá ⇒ luôn là ca chờ đối tác nộp");
    }
  }
});

test("(iv) luật thuần `thuDu`: Tổng công nợ ≤ 0 (Đ2 câu cuối), đơn Trả sau, đơn không có Phiếu ⇒ giữ đúng phép so hôm nay", () => {
  const cu = (t: { daThu: number; phaiThu: number }) => t.phaiThu > 0 && t.daThu >= t.phaiThu;
  const traSau = { hanTra: null, hetAnHan: null, no: 5 };
  for (const [da, phai] of [[0, GIA_LE], [GIA_LE, GIA_LE], [GIA_LE + 1, GIA_LE], [0, 0]] as const) {
    const goc = { daThu: da, phaiThu: phai, choNop: 0, choXacNhan: 0 };
    for (const t of [
      { ...goc, traSau: null },
      { ...goc, traSau: null, congNoDoiTac: null },
      { ...goc, traSau: null, congNoDoiTac: { tong: 0, daThu: 0, conLai: 0 } },
      { ...goc, traSau: null, congNoDoiTac: { tong: -10_000, daThu: 0, conLai: -10_000 } },
      { ...goc, traSau, congNoDoiTac: { tong: GIA_DAI_LY, daThu: GIA_DAI_LY, conLai: 0 } },
      { ...goc, traSau, congNoDoiTac: { tong: GIA_DAI_LY, daThu: 0, conLai: GIA_DAI_LY } },
    ]) {
      assert.equal(cuaTheoCongNo(t), false, JSON.stringify(t));
      assert.equal(thuDu(t), cu(t), JSON.stringify(t));
    }
  }
  assert.equal(thuDu(null), false);
  assert.equal(cuaTheoCongNo(null), false);
});

test("Đ9 luật thuần `vangDoDoiTacNo`: câu vàng của đơn đối tác chỉ áp khi cửa tiền là số nợ — đơn thuộc Đ1 Thanh toán ngay có Tổng công nợ > 0, hoặc đơn thuộc Đ1 Trả sau; còn lại giữ câu cũ", () => {
  const goc = { daThu: 0, phaiThu: GIA_LE, choNop: 0, choXacNhan: 0 };
  const phieuNo = { tong: GIA_DAI_LY, daThu: 0, conLai: GIA_DAI_LY };
  const traSau = { hanTra: null, hetAnHan: null, no: GIA_DAI_LY };
  assert.equal(vangDoDoiTacNo({ ...goc, traSau: null, congNoDoiTac: phieuNo }), true, "Đ1, Thanh toán ngay");
  assert.equal(vangDoDoiTacNo({ ...goc, traSau, congNoDoiTac: phieuNo }), true, "Đ1, Trả sau (vàng khi quá hạn còn nợ)");
  assert.equal(vangDoDoiTacNo({ ...goc, traSau: null, congNoDoiTac: { tong: 0, daThu: 0, conLai: 0 } }), false, "Đ1 mà Tổng công nợ ≤ 0: cửa cũ theo sổ bán lẻ ⇒ câu cũ");
  assert.equal(vangDoDoiTacNo({ ...goc, traSau: null }), false, "đơn «Khách lẻ», đơn không có Phiếu");
  assert.equal(vangDoDoiTacNo({ ...goc, traSau }), false, "đơn Trả sau ngoài Đ1");
  assert.equal(vangDoDoiTacNo({ ...goc, traSau: null, congNoDoiTac: null }), false);
  assert.equal(vangDoDoiTacNo(null), false, "không đọc được tiền");
});

test("Đ2 câu cuối: đơn thuộc Đ1 mà Tổng công nợ ≤ 0 (hoa hồng bằng cả giá bán) giữ cửa hôm nay — chưa thu thì khoá, khách trả đủ theo sổ thì mở", async () => {
  const w = await dung({ tyLeBp: 10_000 });
  const id = await donB(w);
  const p = await phieu(w, id);
  assert.deepEqual(p, { tong: 0, daThu: 0, conLai: 0 }, "chống bài rỗng: Tổng công nợ 0");
  assert.equal((await khoiVe(w, id)).thuDu, false, "Phiếu còn 0 nhưng cửa hôm nay đòi khách trả đủ theo sổ");
  ok(await thu(w, id, SALES, GIA_LE, "toi"), 201, "Bán hàng thu đủ bán lẻ");
  assert.equal((await khoiVe(w, id)).thuDu, true);
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Đ5 (câu 2, phương án a): câu khoá vé dùng lại hai câu đang có, không thêm chữ.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("Đ5: đơn thuộc Đ1 đang khoá — văn phòng nghe «Đang chờ đối tác nộp tiền về công ty…», đối tác là người lập nghe «Vé mở sau khi Công ty ghi nhận bạn đã nộp tiền.», kể cả khi sổ bán lẻ chưa có đồng nào", async () => {
  const w = await dung();
  const chan = (id: string, as: string) => w.call("POST", "/api/ve/duong-dan", { as, body: { orderId: id } });
  for (const [ten, id, nguoiLap] of [["(a)", await donA(w), DT], ["(c)", await donC(w), QL]] as const) {
    const vp = await chan(id, ADM);
    assert.equal(vp.status, 403, `${ten}: ${vp.text}`);
    assert.deepEqual(vp.json.error, { code: "chua_thu_du", message: CAU_CHO_DOI_TAC_NOP }, `${ten} văn phòng`);
    const dt = await chan(id, nguoiLap);
    assert.equal(dt.status, 403, `${ten}: ${dt.text}`);
    assert.deepEqual(dt.json.error, { code: "chua_thu_du", message: CAU_DOI_TAC_CHO_NOP }, `${ten} đối tác là người lập`);
    const v = await khoiVe(w, id, nguoiLap);
    assert.deepEqual([v.thuDu, v.choDoiTacNop, v.nguoiXemLaDoiTac, v.nguoiLapCamTien], [false, true, true, true], `${ten} cờ của khối vé cho người lập`);
  }
  // Người giữ quyền Đối tác xem đơn KHÔNG do mình lập (tài khoản vừa Bán hàng vừa giữ quyền Đối tác, đang phụ trách đơn của đối tác khác): không phải «bạn» của câu trên
  // ⇒ câu trung tính đang có, cờ `nguoiLapCamTien` tắt (bài cũ «Q-07: tài khoản lai…» của doi-tac-mo-ve.test.ts giữ cùng điều này).
  const LAI = "66666666-6666-4666-8666-666666666605";
  seedStaff(w.sqlite, { id: LAI, phone: "0900000025", name: "Lai Bán Hàng", perms: ["SALES", "PARTNER"] });
  const cuaNguoiKhac = await donA(w);
  w.sqlite.prepare("INSERT INTO dsp_assignment (id, order_id, task_kind_code, party_id, status_code, valid_from_at, created_at, updated_at) VALUES (?, ?, 'HANDLE', ?, 'PENDING', ?, ?, ?)")
    .run(crypto.randomUUID(), cuaNguoiKhac, `pty-${LAI}`, "2026-10-01T00:00:00.000Z", "2026-10-01T00:00:00.000Z", "2026-10-01T00:00:00.000Z");
  const lai = await chan(cuaNguoiKhac, LAI);
  assert.equal(lai.status, 403, lai.text);
  assert.deepEqual(lai.json.error, { code: "chua_thu_du", message: CAU_CHO_CONG_TY_XAC_NHAN });
  assert.equal((await khoiVe(w, cuaNguoiKhac, LAI)).nguoiLapCamTien, false);
  // Hết nợ thì không còn cờ nào của câu khoá.
  const mo = await donB(w);
  ok(await thu(w, mo, SALES, GIA_DAI_LY, "toi"), 201, "Bán hàng thu đủ giá đại lý");
  const v = await khoiVe(w, mo);
  assert.deepEqual([v.thuDu, v.choDoiTacNop, v.nguoiLapCamTien], [true, false, false]);
});
