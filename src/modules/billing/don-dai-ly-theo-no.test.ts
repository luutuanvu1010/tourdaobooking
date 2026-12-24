// ADR-0279 Đ1 (chủ duyệt 21/12/2026), luật thuần: đơn ĐẠI LÝ qua bước «Đối tác đã trả đủ» theo Công nợ còn lại của đại lý với Tour Đảo, không theo giá bán lẻ.
// `lyDoChuaGiaoDuoc` nhận thêm `congNoDaiLy` (số của hàm «Công nợ đại lý», nơi gọi đọc). Có số: > 0 thì chặn bằng câu nói số công nợ; ≤ 0 thì không chặn vì tiền.
// Vắng / null (đơn thường, đơn không có bên đặt được hưởng, lệnh kèm khoản thu của người bấm): luật cũ, từng chữ. Mọi lý do khác giữ đúng thứ tự cũ (Đ1 mục 3).
import { test } from "node:test";
import assert from "node:assert/strict";
import { CAU_COC_CHUA_NOP, conLai, lyDoChuaGiaoDuoc, phanMayGhi, sinhDongLanThu, sinhDongMayGhi, theoCongNoDaiLy, type PhanChoNguoiThu } from "./rules.ts";
import { cauDoiTacConNo } from "../../shared/cong-no-dai-ly.ts";

const DAI_LY = "pty-dai-ly";
const DU = { trangThai: "DU", nguoiHuongPartyId: DAI_LY } as const;
const base = { status: "confirmed" as const, deliveredAt: null, homNay: "2026-10-10", ngayDi: ["2026-10-09", "2026-10-10"], dichVuThieuNgay: [], thuongMai: DU, soKhoanDoiChieu: 0, anGiaVon: false };
const so = (daThu: number, phaiThu: number, chuaRo = 0) => ({ ...conLai([], phaiThu, "confirmed"), daThu, conLai: Math.max(0, phaiThu - daThu), du: Math.max(0, daThu - phaiThu), chuaRo });

test("tiêu chí 1: đơn 2.000.000 ₫, hoa hồng 300.000 ₫, đại lý đã trả đủ 1.700.000 ₫ (Công nợ còn lại 0) ⇒ không còn lý do chặn, dù bán lẻ còn thiếu 300.000 ₫", () => {
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: so(1_700_000, 2_000_000), congNoDaiLy: 0 }), null);
  // Cả đơn Trả sau (chủ chọn 1a): 8 trong 9 đơn kẹt ngày 21/12 là đơn trả sau.
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: so(1_700_000, 2_000_000), congNoDaiLy: 0, traSau: true, cocConGiu: 0 }), null);
});

test("tiêu chí 2: đại lý mới trả 1.000.000 ₫ (Công nợ còn lại 700.000 ₫) ⇒ chặn, câu nói số công nợ, không nói số bán lẻ; Trả trước lẫn Trả sau cùng một câu", () => {
  for (const traSau of [false, true]) {
    const ly = lyDoChuaGiaoDuoc({ ...base, so: so(1_000_000, 2_000_000), congNoDaiLy: 700_000, traSau })!;
    // ĐỔI CÓ CHỦ ĐÍCH 22/12/2026 (ADR-0280 Đ1 mục 5, chủ duyệt theo cột «Khuyến nghị»): dòng «Ai xử lý» ghi cả Đối tác lẫn Kế toán (bản 3.115: chỉ «Kế toán»). Câu giữ nguyên chữ.
    assert.deepEqual([ly.ma, ly.aiXuLy], ["underpaid", "Đối tác, Kế toán"]);
    assert.equal(ly.cau, "Đối tác còn nợ Tour Đảo 700.000 ₫ — chờ đối tác thanh toán.");
    assert.equal(ly.cau, cauDoiTacConNo("700.000 ₫"));
    assert.doesNotMatch(ly.cau, /1\.000\.000/, "không nói số bán lẻ còn thiếu");
  }
});

// ĐỔI CÓ CHỦ ĐÍCH 22/12/2026 — ADR-0280 Đ1 mục 3 (chủ duyệt «Duyệt 0280»; lời chủ 22/12, nguyên văn: «hệ thống chỉ theo dõi công nợ giữa đại lý và công ty Tour đảo, không theo dõi
// công nợ giữa khách lẻ và đại lý»). Bài cũ «CHỜ CHỦ QUYẾT» ghim luật tạm của bản 3.115 (bán lẻ đủ thì qua dù đại lý còn nợ); nay chỉ xét Công nợ còn lại, sổ bán lẻ KHÔNG mở được bước.
test("ADR-0280 Đ1 mục 3: bán lẻ đã ghi đủ (đối tác đang giữ tiền khách) mà đối tác còn nợ Tour Đảo ⇒ CHẶN bằng câu công nợ, «Ai xử lý: Đối tác, Kế toán»; số bán lẻ không mở được bước", () => {
  for (const traSau of [false, true]) {
    const ly = lyDoChuaGiaoDuoc({ ...base, so: so(2_000_000, 2_000_000), congNoDaiLy: 1_700_000, traSau })!;
    assert.deepEqual([ly.ma, ly.aiXuLy, ly.cau], ["underpaid", "Đối tác, Kế toán", cauDoiTacConNo("1.700.000 ₫")]);
  }
  // Chiều ngược lại: đại lý hết nợ thì qua, dù sổ bán lẻ ghi bao nhiêu.
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: so(0, 2_000_000), congNoDaiLy: 0 }), null);
});

test("tiêu chí 4: Công nợ còn lại âm (Tour Đảo nợ lại đại lý 10.000 ₫) ⇒ không chặn (chủ chọn 2a)", () => {
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: so(1_710_000, 2_000_000), congNoDaiLy: -10_000 }), null);
});

test("tiêu chí 5: đơn không phải đơn đại lý (congNoDaiLy vắng hoặc null) ⇒ câu cũ từng chữ, người xử lý cũ", () => {
  for (const them of [{}, { congNoDaiLy: null }]) {
    const tt = lyDoChuaGiaoDuoc({ ...base, so: so(1_700_000, 2_000_000), ...them })!;
    assert.deepEqual([tt.ma, tt.aiXuLy, tt.cau], ["underpaid", "Hướng dẫn viên", "Còn thiếu 300.000 ₫ — ghi thêm khoản thu hoặc sửa đơn trước."]);
    const ts = lyDoChuaGiaoDuoc({ ...base, so: so(1_700_000, 2_000_000), traSau: true, ...them })!;
    assert.deepEqual([ts.ma, ts.aiXuLy, ts.cau], ["underpaid", "Kế toán", "Đơn trả sau còn nợ 300.000 ₫ — chờ đối tác thanh toán."]);
  }
});

test("Đ1 mục 3: mọi lý do khác giữ đúng thứ tự cũ — đứng TRƯỚC điều kiện tiền: chưa tới ngày đi, thiếu mức, đang đối chiếu, chưa rõ người thu", () => {
  const daTra = { so: so(1_700_000, 2_000_000), congNoDaiLy: 0 };
  assert.equal(lyDoChuaGiaoDuoc({ ...base, ...daTra, homNay: "2026-10-08" })!.ma, "before_departure");
  assert.equal(lyDoChuaGiaoDuoc({ ...base, ...daTra, thuongMai: { trangThai: "THIEU", ma: "terms_missing", dichVu: ["Tour đảo"], canChupBu: true } })!.ma, "terms_missing");
  assert.equal(lyDoChuaGiaoDuoc({ ...base, ...daTra, soKhoanDoiChieu: 1 })!.ma, "reconciling");
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: so(1_700_000, 2_000_000, 500_000), congNoDaiLy: 0 })!.ma, "unknown_collector");
  // Đại lý còn nợ nhưng còn lý do đứng trước ⇒ lý do đứng trước thắng (như luật cũ với «còn thiếu»).
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: so(1_000_000, 2_000_000), congNoDaiLy: 700_000, soKhoanDoiChieu: 1 })!.ma, "reconciling");
});

test("Đ1 mục 3: đứng SAU điều kiện tiền vẫn như cũ — cọc trả sau còn ở tay đại lý, khách trả dư", () => {
  const coc = lyDoChuaGiaoDuoc({ ...base, so: so(1_700_000, 2_000_000), congNoDaiLy: 0, traSau: true, cocConGiu: 200_000 })!;
  assert.deepEqual([coc.ma, coc.cau], ["deposit_held", CAU_COC_CHUA_NOP(200_000)]);
  // Còn nợ lẫn còn cọc ⇒ câu công nợ trước câu cọc (thứ tự cũ: «còn nợ» trước «cọc»).
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: so(1_000_000, 2_000_000), congNoDaiLy: 700_000, traSau: true, cocConGiu: 200_000 })!.ma, "underpaid");
  const du = lyDoChuaGiaoDuoc({ ...base, so: so(2_050_000, 2_000_000), congNoDaiLy: -350_000 })!;
  assert.deepEqual([du.ma, du.cau], ["overpaid", "Khách đã trả dư 50.000 ₫ — chờ Kế toán hoàn."]);
});

// ---- Đ1 mục 1, 4–6: đơn nào đi luật mới, máy ghi bao nhiêu, dòng nào ----
const phan = (nguoiHuong: string | null): PhanChoNguoiThu => ({
  duKien: false, chuaChup: false, congTyChuId: "pty-cong-ty", giamGiaHieuLuc: 0, dichVu: [{ id: "dv1", thanhTien: 2_000_000 }],
  chup: [{ serviceId: "dv1", beneficiaryPartyId: nguoiHuong, hoaHong: nguoiHuong ? { status: "SET", kind: "PER_PAX", rateBp: null, perPax: 75_000 } : { status: "NONE" } } as unknown as PhanChoNguoiThu["chup"][number]],
});
const phieu = { conLai: 0, bookerPartyId: DAI_LY };

test("theoCongNoDaiLy: đơn đại lý có bên đặt được hưởng ⇒ luật mới; không phải đơn đại lý, không bên đặt được hưởng, bên hưởng khác bên đặt ⇒ null (luật cũ)", () => {
  assert.deepEqual(theoCongNoDaiLy({ phieu, phan: phan(DAI_LY), kenh: { dau: null, nguoiLap: "pty-van-phong" } }), { congNo: 0, benDat: DAI_LY });
  assert.deepEqual(theoCongNoDaiLy({ phieu: { conLai: -10_000, bookerPartyId: DAI_LY }, phan: phan(DAI_LY), kenh: undefined }), { congNo: -10_000, benDat: DAI_LY });
  assert.equal(theoCongNoDaiLy({ phieu: null, phan: phan(DAI_LY), kenh: undefined }), null, "không phải đơn đại lý");
  assert.equal(theoCongNoDaiLy({ phieu, phan: phan(null), kenh: undefined }), null, "đơn không có bên đặt được hưởng (Đ1 mục 4)");
  assert.equal(theoCongNoDaiLy({ phieu, phan: null, kenh: undefined }), null, "không đọc được bản chụp ⇒ đóng an toàn");
  assert.equal(theoCongNoDaiLy({ phieu: { conLai: 0, bookerPartyId: "pty-khac" }, phan: phan(DAI_LY), kenh: undefined }), null, "bên hưởng theo bản chụp khác bên đặt của đơn");
});

test("theoCongNoDaiLy + công tắc ADR-0178: dấu Bật / không dấu, hoặc dấu Tắt mà người lập là bên đặt ⇒ luật mới; dấu Tắt mà người lập KHÁC bên đặt ⇒ luật cũ (trigger 0144 chặn khoản máy ghi)", () => {
  for (const kenh of [{ dau: 1 as const, nguoiLap: "pty-ai-do" }, { dau: null, nguoiLap: null }, { dau: 0 as const, nguoiLap: DAI_LY }]) {
    assert.ok(theoCongNoDaiLy({ phieu, phan: phan(DAI_LY), kenh }), JSON.stringify(kenh));
  }
  assert.equal(theoCongNoDaiLy({ phieu, phan: phan(DAI_LY), kenh: { dau: 0, nguoiLap: "pty-thanh-vien" } }), null);
  assert.equal(theoCongNoDaiLy({ phieu, phan: phan(DAI_LY), kenh: { dau: 0, nguoiLap: null } }), null, "người lập chưa gắn hồ sơ: trigger chặn mọi khoản");
});

test("phanMayGhi: X = phải thu bán lẻ còn lại, chỉ khi đơn đi luật mới; luật cũ ⇒ 0", () => {
  assert.equal(phanMayGhi({ congNoDaiLy: 0, so: so(1_700_000, 2_000_000) }), 300_000);
  assert.equal(phanMayGhi({ congNoDaiLy: -10_000, so: so(1_710_000, 2_000_000) }), 290_000);
  assert.equal(phanMayGhi({ congNoDaiLy: 0, so: so(2_000_000, 2_000_000) }), 0, "bán lẻ đã ghi đủ ⇒ không ghi gì");
  assert.equal(phanMayGhi({ congNoDaiLy: null, so: so(1_700_000, 2_000_000) }), 0);
  assert.equal(phanMayGhi({ congNoDaiLy: undefined, so: so(1_700_000, 2_000_000) }), 0);
});

test("sinhDongMayGhi (ngoại lệ có tên của ADR-0132): giữ hộ NGAY trên bên đặt — trong khi cùng khoản đó do người không phải Kế toán khai thì không sinh dòng nào (lời khai chờ)", () => {
  assert.deepEqual(sinhDongMayGhi({ amount: 300_000, benDatPartyId: DAI_LY, congTyId: "pty-cong-ty" }), [{ debtorPartyId: DAI_LY, creditorPartyId: "pty-cong-ty", amount: 300_000, kind: "HELD", reversesLineId: null }]);
  assert.deepEqual(sinhDongLanThu({ kind: "CUSTOMER_PAYMENT", amount: 300_000, collectorRole: "BOOKER", collectorPartyId: DAI_LY, method: "OTHER", nguoiGhiPartyId: "pty-quan-tri", nguoiGhiLaKeToan: false, congTyId: "pty-cong-ty" }), [],
    "đường người dùng nhập không đổi");
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// ADR-0280 (chủ duyệt 22/12/2026) việc 1 — công thức «Đã thu» của hàm «Công nợ đại lý» thêm hai loại:
//   (d) Đ2 mục 1: tiền khách trả tại quầy nhà cung cấp ĐÃ được Kế toán xác nhận;
//   (e) Đ3 mục 2: phần khoản nộp của bên đặt VƯỢT số tiền khách họ đang giữ, theo khuôn `phiDaNop` (trừ tiền đang giữ trước, rồi phí, phần dư mới vào (e)).
// Một đồng không tính hai lần. Số của các tiêu chí 3, 4, 5 của ADR-0280.
// ---------------------------------------------------------------------------------------------------------------------------------------------------
const R280 = await import("./rules.ts");
const CT = "pty-cong-ty";
const QUAY = "pty-quay";
type Rc = import("./rules.ts").ReceiptRow;
type Ln = import("./rules.ts").LineRow;
const khoan = (id: string, role: Rc["collectorRole"], thu: string | null, amount: number): Rc => ({ id, kind: "CUSTOMER_PAYMENT", amount, collectorRole: role, collectorPartyId: thu, reversesId: null });
const giuHo = (id: string, receiptId: string, ben: string, amount: number): Ln => ({ id, debtorPartyId: ben, creditorPartyId: CT, amount, kind: "HELD", orderId: "o1", receiptId, reversesLineId: null });
const nopVe = (id: string, ben: string, amount: number): Ln => ({ id, debtorPartyId: CT, creditorPartyId: ben, amount, kind: "SETTLEMENT", orderId: "o1", receiptId: null, reversesLineId: null });
/** Lắp đúng như `congNoNhieuDon`: phần còn giữ theo `soChuaVeCongTy` (người lập = bên đặt), (d) = `tienQuayDaXacNhan`, (e) = `nopVuotGiu`. */
function tinh(v: { tong: number; receipts: Rc[]; lines: Ln[]; doiChieu?: { receiptId: string; kind: "DECLARED" | "CONFIRMED" }[]; phi?: number }) {
  const vao = { receipts: v.receipts, lines: v.lines, doiChieu: v.doiChieu ?? [], nguoiLapPartyId: DAI_LY, phiaDoiTac: new Set<string>(), congTyId: CT }; // bản vá L1: tham số bắt buộc mới; các ca ở đây không có người phía đối tác nào khác bên đặt
  const ve = R280.soChuaVeCongTy(vao);
  const giu = R280.soDuCap(v.lines.filter((l) => l.kind === "HELD"), DAI_LY, CT);
  const daNop = -R280.soDuCap(v.lines.filter((l) => l.kind === "SETTLEMENT"), DAI_LY, CT);
  const phi = v.phi ?? 0;
  return R280.tinhConLai({
    tong: v.tong, daThuRong: v.receipts.reduce((s, r) => s + r.amount, 0), dangDoiChieu: ve.choXacNhan, conGiu: ve.nguoiLapGiu,
    phiDaNop: R280.phiDaNop({ giuHo: giu, daNop, phiTrenSo: phi }),
    quayDaXacNhan: (R280 as any).tienQuayDaXacNhan(vao),
    nopVuot: (R280 as any).nopVuotGiu({ giuHo: giu, daNop, phiTrenSo: phi }),
  } as any);
}

test("ADR-0280 tiêu chí 3 (Đ2 mục 1, 2): đơn 600.000 ₫, hoa hồng 60.000 ₫, khách trả đủ 600.000 ₫ tại quầy — đã xác nhận ⇒ Công nợ còn lại −60.000 ₫; còn chờ xác nhận ⇒ vẫn 540.000 ₫", () => {
  const quay = [khoan("q", "SUPPLIER", QUAY, 600_000)];
  // Còn chờ «Bên kia đã nhận»: lời khai, không dòng nợ ⇒ chưa tính.
  assert.deepEqual(tinh({ tong: 540_000, receipts: quay, lines: [], doiChieu: [{ receiptId: "q", kind: "DECLARED" }] }), { daThu: 0, conLai: 540_000 });
  // Kế toán đã xác nhận: dòng giữ hộ quầy → công ty ⇒ tính đủ 600.000, kể cả phần vượt giá đại lý (số âm = Tour Đảo cần trả lại đối tác).
  const daNhan = [{ receiptId: "q", kind: "DECLARED" as const }, { receiptId: "q", kind: "CONFIRMED" as const }];
  assert.deepEqual(tinh({ tong: 540_000, receipts: quay, lines: [giuHo("lq", "q", QUAY, 600_000)], doiChieu: daNhan }), { daThu: 600_000, conLai: -60_000 });
  // Kế toán ghi thẳng khoản quầy (giữ hộ ngay, không dấu): cũng là đã xác nhận.
  assert.deepEqual(tinh({ tong: 540_000, receipts: quay, lines: [giuHo("lq", "q", QUAY, 600_000)] }), { daThu: 600_000, conLai: -60_000 });
  // Quầy đã nộp tiền đó về Công ty: «Đã thu» vẫn đúng 600.000, không thành 1.200.000 (phần đã nộp nằm ở vế gốc, (d) chỉ là phần quầy CÒN giữ).
  assert.deepEqual(tinh({ tong: 540_000, receipts: quay, lines: [giuHo("lq", "q", QUAY, 600_000), nopVe("nq", QUAY, 600_000)] }), { daThu: 600_000, conLai: -60_000 });
  assert.deepEqual(tinh({ tong: 540_000, receipts: quay, lines: [giuHo("lq", "q", QUAY, 600_000), nopVe("nq", QUAY, 250_000)] }), { daThu: 600_000, conLai: -60_000 });
});

test("ADR-0280 Đ2 mục 4: khoản đối tác tự khai «Tôi thu» vẫn KHÔNG tính vào «Đã thu» (tiền còn ở tay đối tác); khoản bên đặt nhận đã xác nhận cũng không", () => {
  assert.deepEqual(tinh({ tong: 540_000, receipts: [khoan("t", "STAFF", DAI_LY, 600_000)], lines: [giuHo("lt", "t", DAI_LY, 600_000)] }), { daThu: 0, conLai: 540_000 });
  assert.deepEqual(tinh({ tong: 540_000, receipts: [khoan("b", "BOOKER", DAI_LY, 600_000)], lines: [giuHo("lb", "b", DAI_LY, 600_000)] }), { daThu: 0, conLai: 540_000 });
});

test("ADR-0280 tiêu chí 5: đơn 1.000.000 ₫, hoa hồng 100.000 ₫; khách trả đối tác 300.000 ₫ và 700.000 ₫ tại quầy (đã xác nhận) ⇒ nợ 200.000 ₫; đối tác nộp 200.000 ₫ ⇒ nợ 0 ₫, «Đã thu» 900.000 ₫, không đồng nào hai lần", () => {
  const receipts = [khoan("b", "BOOKER", DAI_LY, 300_000), khoan("q", "SUPPLIER", QUAY, 700_000)];
  const lines = [giuHo("lb", "b", DAI_LY, 300_000), giuHo("lq", "q", QUAY, 700_000)];
  assert.deepEqual(tinh({ tong: 900_000, receipts, lines }), { daThu: 700_000, conLai: 200_000 });
  assert.deepEqual(tinh({ tong: 900_000, receipts, lines: [...lines, nopVe("n", DAI_LY, 200_000)] }), { daThu: 900_000, conLai: 0 });
  // Mỗi đồng nộp chỉ rơi vào MỘT chỗ: nộp tới hết số đang giữ thì «Đã thu» tăng đúng số nộp; phần vượt mới vào (e).
  assert.deepEqual(tinh({ tong: 900_000, receipts, lines: [...lines, nopVe("n", DAI_LY, 300_000)] }), { daThu: 1_000_000, conLai: -100_000 });
  assert.deepEqual(tinh({ tong: 900_000, receipts, lines: [...lines, nopVe("n", DAI_LY, 350_000)] }), { daThu: 1_050_000, conLai: -150_000 });
});

test("ADR-0280 tiêu chí 4 (Đ3 mục 2): đối tác nợ 250.000 ₫ và không giữ đồng nào ⇒ nộp 250.000 ₫ thì Công nợ còn lại về 0 ₫ (bản 3.115: nợ đứng yên)", () => {
  // Khách không phải trả đồng nào (giảm giá lớn hơn hoa hồng sau khi bớt khách); giá đại lý 250.000.
  assert.deepEqual(tinh({ tong: 250_000, receipts: [], lines: [] }), { daThu: 0, conLai: 250_000 });
  assert.deepEqual(tinh({ tong: 250_000, receipts: [], lines: [nopVe("n", DAI_LY, 250_000)] }), { daThu: 250_000, conLai: 0 });
  assert.deepEqual(tinh({ tong: 250_000, receipts: [], lines: [nopVe("n", DAI_LY, 100_000)] }), { daThu: 100_000, conLai: 150_000 });
});

test("ADR-0280 Đ3 mục 2 — khuôn `phiDaNop`: khoản nộp trừ vào tiền đang giữ trước, rồi phí, phần dư mới vào (e); ca phí đưa đón của tiêu chí 10 giữ nguyên số", () => {
  const f = (R280 as any).nopVuotGiu as (i: { giuHo: number; daNop: number; phiTrenSo: number }) => number;
  assert.equal(f({ giuHo: 1_000_000, daNop: 950_000, phiTrenSo: 50_000 }), 0, "ca 40 của sổ vàng phí đón: chưa hết tiền đang giữ");
  assert.equal(f({ giuHo: 1_000_000, daNop: 1_050_000, phiTrenSo: 50_000 }), 0, "ca 42: phần vượt số giữ vừa đủ phí");
  assert.equal(f({ giuHo: 0, daNop: 80_000, phiTrenSo: 50_000 }), 30_000, "nộp 80.000 không giữ gì, phí 50.000 ⇒ 30.000 vào (e)");
  assert.equal(f({ giuHo: 0, daNop: 30_000, phiTrenSo: -10_000 }), 30_000, "phí trên sổ âm không ăn vào khoản nộp");
  assert.equal(f({ giuHo: 300_000, daNop: 200_000, phiTrenSo: 0 }), 0);
  assert.equal(f({ giuHo: 0, daNop: 0, phiTrenSo: 0 }), 0);
  for (const [giuHo, daNop, phiTrenSo] of [[1_000_000, 950_000, 50_000], [1_000_000, 1_050_000, 50_000], [0, 80_000, 50_000], [200_000, 900_000, 100_000]] as const) {
    const phi = R280.phiDaNop({ giuHo, daNop, phiTrenSo });
    assert.equal(Math.min(giuHo, daNop) + phi + f({ giuHo, daNop, phiTrenSo }), daNop, "tiền đang giữ + phí + (e) = đúng số đã nộp");
  }
  // Ca 40, 42 qua công thức đầy đủ: số như bài hiện có (src/modules/billing/phi-don-so.test.ts).
  assert.deepEqual(R280.tinhConLai({ tong: 950_000, daThuRong: 1_000_000, dangDoiChieu: 0, conGiu: 50_000, phiDaNop: 0, quayDaXacNhan: 0, nopVuot: 0 } as any), { daThu: 950_000, conLai: 0 });
  assert.deepEqual(R280.tinhConLai({ tong: 1_050_000, daThuRong: 1_000_000, dangDoiChieu: 0, conGiu: 0, phiDaNop: 50_000, quayDaXacNhan: 0, nopVuot: 0 } as any), { daThu: 1_050_000, conLai: 0 });
  // Gọi kiểu cũ (không có hai số hạng mới) vẫn ra số cũ.
  assert.deepEqual(R280.tinhConLai({ tong: 950_000, daThuRong: 1_000_000, dangDoiChieu: 0, conGiu: 50_000, phiDaNop: 0 }), { daThu: 950_000, conLai: 0 });
});
