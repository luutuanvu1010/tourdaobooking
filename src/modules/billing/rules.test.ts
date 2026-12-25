// Luật thuần của sổ công nợ lượt 1 (src/modules/billing/rules.ts — kế hoạch Task 5; NT-S1, NT-S4, NT-S8, NT-F1 phần lý do, NT-R9 phần "một hàm").
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import {
  HAN_YEU_CAU_NGAY, mocGhiGoc, phiaDoiTacDangGiu, coLienKetHieuLuc, LOAI_DONG_GIU_HO, VAI_DOI_CHIEU, benDatHuong, canDoiChieu, cauLoiCsdlThuongMai, conLai, cumDoiChieu, dong, laLoiKhaiBenKia, nhaCungCapCuaDon, phanChuaThuNhaCungCap, soDuGiuHo, dongThuongMaiTu, hetHanYeuCau, hieuLuc, khoanChoXacNhan, khoanMoiDoiChieu, soChuaVeCongTy, kiemDieuChinh, lyDoChuaGiaoDuoc, lyDoChuaHoanThanh, lyDoGiuThuongMai,
  tienMatTheoThuCho, ngayPhatSinh, sinhDongDao, sinhDongHoanKhach, sinhDongLanThu, sinhDongQuyetToan, sinhDongXacNhanCongTy, sinhPhieuDaGiao, soDuTheoBen, tinhTrangThuongMai, type DongThuongMai, type LineDraft, type LineRow,
  type ReceiptRow, type TinhTrangThuongMai,
} from "./rules.ts";
import type { BanChup } from "../../shared/hoa-hong-dong.ts";

const CT = "cong-ty";
const HDV = "hdv-nam";
const HDV_B = "hdv-binh";
let n = 0;
const rc = (p: Partial<ReceiptRow> & { amount: number }): ReceiptRow => ({ id: `r${++n}`, kind: "CUSTOMER_PAYMENT", collectorRole: "STAFF", collectorPartyId: HDV, reversesId: null, ...p });
const ghi = (ds: LineDraft[], rows: LineRow[] = []): LineRow[] => [...rows, ...ds.map((d) => ({ ...d, id: `l${++n}`, orderId: "o1", receiptId: null }))];

test("conLai: đủ, thiếu, dư; hoàn khách trừ đã thu; cặp gốc/đảo bỏ; lần thu chưa rõ đếm riêng", () => {
  assert.deepEqual(conLai([], 1_000_000, "confirmed"), { daThu: 0, conLai: 1_000_000, du: 0, chuaRo: 0 });
  const a = rc({ amount: 600_000 });
  assert.deepEqual(conLai([a], 1_000_000, "confirmed"), { daThu: 600_000, conLai: 400_000, du: 0, chuaRo: 0 });
  const u = rc({ amount: 400_000, collectorRole: "UNKNOWN", collectorPartyId: null });
  assert.deepEqual(conLai([a, u], 1_000_000, "confirmed"), { daThu: 1_000_000, conLai: 0, du: 0, chuaRo: 1 });
  const ud = rc({ amount: 400_000, collectorRole: "UNKNOWN", collectorPartyId: null, reversesId: u.id });
  assert.deepEqual(conLai([a, u, ud], 1_000_000, "confirmed"), { daThu: 600_000, conLai: 400_000, du: 0, chuaRo: 0 }, "đảo lần thu chưa rõ: cặp bỏ khỏi đã thu");
  assert.deepEqual(conLai([a, rc({ amount: 500_000 })], 1_000_000, "confirmed"), { daThu: 1_100_000, conLai: 0, du: 100_000, chuaRo: 0 }, "khách trả dư (M2)");
  assert.deepEqual(conLai([a, rc({ amount: 500_000 }), rc({ amount: 100_000, kind: "CUSTOMER_REFUND" })], 1_000_000, "confirmed"), { daThu: 1_000_000, conLai: 0, du: 0, chuaRo: 0 });
  assert.deepEqual(hieuLuc([a, u, ud]).map((r) => r.id), [a.id]);
});

test("NT-S1 (luật thuần, ADR-0120): HDV thu 1.000.000 tiền mặt → giữ 1.000.000; khai 'Công ty thu – CK' 500.000 → KHÔNG giữ thêm (đang đối chiếu); Kế toán ghi đã nộp → về 0", () => {
  let lines = ghi(sinhDongLanThu({ kind: "CUSTOMER_PAYMENT", amount: 1_000_000, collectorRole: "STAFF", collectorPartyId: HDV, nguoiGhiPartyId: HDV, nguoiGhiLaKeToan: false, congTyId: CT }));
  assert.equal(soDuTheoBen(lines, CT).get(HDV), 1_000_000);
  const ck = { kind: "CUSTOMER_PAYMENT", amount: 500_000, collectorRole: "COMPANY", collectorPartyId: CT, method: "BANK_TRANSFER", nguoiGhiPartyId: HDV, nguoiGhiLaKeToan: false, congTyId: CT } as const;
  assert.deepEqual(sinhDongLanThu(ck), [], "khoản công ty thu do HDV khai không sinh dòng giữ hộ");
  assert.equal(canDoiChieu(ck), true, "mà là khoản đang đối chiếu");
  assert.equal(canDoiChieu({ ...ck, nguoiGhiLaKeToan: true }), false, "Kế toán tự ghi: đã về công ty, không đối chiếu");
  assert.equal(canDoiChieu({ ...ck, nguoiGhiPartyId: CT }), false);
  assert.equal(canDoiChieu({ ...ck, collectorRole: "STAFF" }), false, "người thu là nhân viên: đi đường giữ hộ");
  // Chủ chốt 2026-10-15: CHỈ chuyển khoản. Tiền mặt "Công ty thu" do người khác khai giữ luật H3 cũ: dòng giữ hộ trên người khai, không đối chiếu.
  const mat = { ...ck, method: "CASH" } as const;
  assert.equal(canDoiChieu(mat), false);
  assert.equal(canDoiChieu({ ...ck, method: "OTHER" }), false);
  assert.deepEqual(sinhDongLanThu(mat), [{ debtorPartyId: HDV, creditorPartyId: CT, amount: 500_000, kind: "HELD", reversesLineId: null }]);
  assert.deepEqual(sinhDongLanThu({ ...mat, nguoiGhiLaKeToan: true }), [], "Kế toán tự ghi tiền mặt Công ty thu: không dòng");
  assert.equal(canDoiChieu({ ...ck, kind: "CUSTOMER_REFUND" }), false);
  assert.equal(soDuTheoBen(lines, CT).get(HDV), 1_000_000, "nợ HDV không tăng");
  lines = ghi(sinhDongQuyetToan({ nguoiNopPartyId: HDV, congTyId: CT, phanBo: [{ orderId: "o1", amount: 1_000_000 }] }), lines);
  assert.equal(soDuTheoBen(lines, CT).get(HDV), 0);
});

test("khoanChoXacNhan (ADR-0120): khoản MỚI = DECLARED chưa CONFIRMED, lần thu chưa bị đảo; khoản CŨ vẫn theo dòng giữ hộ", () => {
  const rc = [{ id: "m", collectorRole: "COMPANY" as const }, { id: "c", collectorRole: "COMPANY" as const }, { id: "x", collectorRole: "STAFF" as const }];
  const held = [{ id: "l1", kind: "HELD" as const, receiptId: "c", reversesLineId: null, debtorPartyId: HDV, creditorPartyId: CT, amount: 100 }];
  assert.deepEqual([...khoanChoXacNhan(rc, held, [{ receiptId: "m", kind: "DECLARED" }])].sort(), ["c", "m"]);
  assert.deepEqual([...khoanChoXacNhan(rc, held, [{ receiptId: "m", kind: "DECLARED" }, { receiptId: "m", kind: "CONFIRMED" }])], ["c"], "đã xác nhận thì hết chờ");
  assert.deepEqual([...khoanChoXacNhan([...rc, { id: "d", collectorRole: "COMPANY", reversesId: "m" }], [], [{ receiptId: "m", kind: "DECLARED" }])], [], "lần thu đã bị đảo thì hết chờ");
  // ĐẢO CÓ CHỦ ĐÍCH (sổ đại lý đợt 2 Task 5, ADR-0132 điều 1): «đang đối chiếu» nay gồm lần thu vai Công ty, bên đặt, quầy nhà cung cấp (VAI_DOI_CHIEU) —
  // trước đây chỉ vai Công ty. ĐẢO CÓ CHỦ ĐÍCH lần hai (ADR-0287, chủ duyệt 25/12/2026): nhân viên (STAFF) CÓ dấu chờ thì đang đối chiếu — dấu đó chỉ sinh ở tiền mặt của đơn theo luật
  // sổ mới; ở đơn cũ không nơi nào ghi (`canDoiChieu`, trigger `bil_receipt_recon_declared`).
  assert.deepEqual([...khoanMoiDoiChieu(rc, [{ receiptId: "x", kind: "DECLARED" }])], ["x"], "vai nhân viên có dấu chờ");
  assert.deepEqual([...khoanMoiDoiChieu(rc, [])], [], "không dấu thì không chờ");
  const benKia = [{ id: "b", collectorRole: "BOOKER" as const }, { id: "s", collectorRole: "SUPPLIER" as const }];
  assert.deepEqual([...khoanMoiDoiChieu(benKia, [{ receiptId: "b", kind: "DECLARED" }, { receiptId: "s", kind: "DECLARED" }])].sort(), ["b", "s"], "vai bên đặt / quầy nhà cung cấp đang đối chiếu");
  assert.deepEqual([...khoanMoiDoiChieu(rc, [{ receiptId: "m", kind: "DECLARED" }])], ["m"], "khoản cũ không nằm trong 'mới'");
});

test("sinhDongLanThu: Kế toán tự ghi 'Công ty thu' → không dòng; chưa rõ → không dòng; trả lại khách không đi đường này", () => {
  assert.deepEqual(sinhDongLanThu({ kind: "CUSTOMER_PAYMENT", amount: 5, collectorRole: "COMPANY", collectorPartyId: CT, nguoiGhiPartyId: "ke-toan", nguoiGhiLaKeToan: true, congTyId: CT }), []);
  assert.deepEqual(sinhDongLanThu({ kind: "CUSTOMER_PAYMENT", amount: 5, collectorRole: "UNKNOWN", collectorPartyId: null, nguoiGhiPartyId: "he-thong", nguoiGhiLaKeToan: false, congTyId: CT }), []);
  assert.deepEqual(sinhDongLanThu({ kind: "CUSTOMER_REFUND", amount: 5, collectorRole: "STAFF", collectorPartyId: HDV, nguoiGhiPartyId: HDV, nguoiGhiLaKeToan: false, congTyId: CT }), []);
  // Kế toán ghi thay: người thu là HDV B (không phải người ghi) → nợ trên HDV B.
  assert.deepEqual(sinhDongLanThu({ kind: "CUSTOMER_PAYMENT", amount: 7, collectorRole: "STAFF", collectorPartyId: HDV_B, nguoiGhiPartyId: "ke-toan", nguoiGhiLaKeToan: true, congTyId: CT }),
    [{ debtorPartyId: HDV_B, creditorPartyId: CT, amount: 7, kind: "HELD", reversesLineId: null }]);
});

test("NT-S4 (luật thuần): dòng đảo cùng số, đổi chỗ hai bên, trỏ gốc; số dư về 0", () => {
  const goc = ghi(sinhDongLanThu({ kind: "CUSTOMER_PAYMENT", amount: 250_000, collectorRole: "STAFF", collectorPartyId: HDV, nguoiGhiPartyId: HDV, nguoiGhiLaKeToan: false, congTyId: CT }));
  const dao = sinhDongDao(goc[0]!);
  assert.deepEqual(dao, { debtorPartyId: CT, creditorPartyId: HDV, amount: 250_000, kind: "HELD", reversesLineId: goc[0]!.id });
  assert.equal(soDuTheoBen(ghi([dao], goc), CT).get(HDV), 0);
});

test("hoàn khách: công ty tự trả → không dòng; HDV trả bằng tiền đang giữ → công ty nợ HDV đúng số đó (bù phần giữ hộ)", () => {
  assert.deepEqual(sinhDongHoanKhach({ nguoiTraPartyId: CT, congTyId: CT, so: 100_000 }), []);
  let lines = ghi(sinhDongLanThu({ kind: "CUSTOMER_PAYMENT", amount: 1_100_000, collectorRole: "STAFF", collectorPartyId: HDV, nguoiGhiPartyId: HDV, nguoiGhiLaKeToan: false, congTyId: CT }));
  lines = ghi(sinhDongHoanKhach({ nguoiTraPartyId: HDV, congTyId: CT, so: 100_000 }), lines);
  assert.equal(soDuTheoBen(lines, CT).get(HDV), 1_000_000);
});

// ĐẢO CÓ CHỦ ĐÍCH (sổ đại lý đợt 2, Task 3): bài cũ «phiếu Đã giao lượt 1 không có dòng thương mại — sinhPhieuDaGiao() == []» nay chỉ còn đúng cho đơn KHÔNG người
// hưởng, KHÔNG giá vốn (khách lẻ, Tour Đảo bán) — ADR-0079 điều 2 mở dòng thương mại cho đơn có người hưởng / dòng làm đại lý.
test("phiếu Đã giao: đơn không người hưởng, không giá vốn ⇒ không dòng thương mại; số dư: công ty còn nợ một bên = âm (không chặn Hoàn thành)", () => {
  const khachLe: DongThuongMai[] = [{ orderServiceId: "s1", tenDichVu: "Vé Hòn Tằm", thanhTien: 1_000_000, hoaHong: 0, giaVon: null, nhaCungCapPartyId: null }];
  assert.deepEqual(sinhPhieuDaGiao({ congTyId: CT, nguoiHuongPartyId: null, giamGiaBenDat: 50_000, dong: khachLe }), [], "giảm giá đơn khách lẻ do Tour Đảo chịu — không dòng");
  const lines = ghi(sinhDongHoanKhach({ nguoiTraPartyId: HDV, congTyId: CT, so: 20_000 }));
  assert.equal(soDuTheoBen(lines, CT).get(HDV), -20_000);
});

// ---- Sổ đại lý đợt 2 (ADR-0079 điều 1–4; đặc tả P1, P2; kế hoạch Task 3): dòng thương mại của phiếu «Đã giao», tình trạng bản chụp, lý do giữ mới ----
const DAI_LY = "dai-ly-a";
const HUONG = "le-tan-huong";
const IRESORT = "i-resort";
/** Bản chụp của một dòng (dạng `BanChup` của src/shared/hoa-hong-dong.ts). */
const chupSet = (serviceId: string, ben: string, muc: { rateBp?: number; perPax?: number }, nguoiBan: { ncc?: string; aBp?: number } = {}): BanChup => ({
  serviceId, beneficiaryPartyId: ben,
  hoaHong: muc.perPax !== undefined ? { status: "SET", kind: "PER_PAX", rateBp: null, perPax: muc.perPax, ruleId: "r" } : { status: "SET", kind: "RATE", rateBp: muc.rateBp!, perPax: null, ruleId: "r" },
  cungUng: nguoiBan.ncc
    ? { status: "SET", termId: "t", sellerPartyId: nguoiBan.ncc, supplierPartyId: nguoiBan.ncc, costRateBp: nguoiBan.aBp! }
    : { status: "SET", termId: "t", sellerPartyId: CT, supplierPartyId: null, costRateBp: null },
});
const chupNone = (serviceId: string, nguoiBan: { ncc?: string; aBp?: number } = {}): BanChup => ({ ...chupSet(serviceId, "x", { rateBp: 0 }, nguoiBan), beneficiaryPartyId: null, hoaHong: { status: "NONE" } });
const chupThieu = (serviceId: string, reason: "NO_RULE" | "RULE_CONFLICT" | "MANUAL_LINE" | "BOOKER_NOT_BENEFICIARY" | "NOT_CAPTURED", ben: string | null = DAI_LY): BanChup => ({
  serviceId, beneficiaryPartyId: reason === "NOT_CAPTURED" ? null : ben, hoaHong: { status: "MISSING", reason },
  cungUng: reason === "NOT_CAPTURED" || reason === "MANUAL_LINE" ? { status: "MISSING" } : { status: "SET", termId: "t", sellerPartyId: CT, supplierPartyId: null, costRateBp: null },
});
const dv = (id: string, name: string, thanhTien: number, soKhachTinh = 1) => ({ id, name, thanhTien, coSoHoaHong: thanhTien, soKhachTinh });

test("sinhPhieuDaGiao C-1 (ADR-0079): tour 5.000.000, hoa hồng 500.000, giảm giá bên đặt chịu 250.000 ⇒ ĐÚNG hai dòng; cùng dòng giữ hộ 3.000.000 ⇒ đại lý nợ 2.750.000", () => {
  const dongC1 = dongThuongMaiTu({ chup: [chupSet("s1", DAI_LY, { rateBp: 1000 })], dichVu: [dv("s1", "Tour đảo", 5_000_000)] });
  assert.deepEqual(dongC1, [{ orderServiceId: "s1", tenDichVu: "Tour đảo", thanhTien: 5_000_000, hoaHong: 500_000, giaVon: null, nhaCungCapPartyId: null }]);
  const ds = sinhPhieuDaGiao({ congTyId: CT, nguoiHuongPartyId: DAI_LY, giamGiaBenDat: 250_000, dong: dongC1 });
  assert.deepEqual(ds, [
    { debtorPartyId: CT, creditorPartyId: DAI_LY, amount: 500_000, kind: "HOA_HONG", reversesLineId: null, orderServiceId: "s1" },
    { debtorPartyId: DAI_LY, creditorPartyId: CT, amount: 250_000, kind: "GIAM_GIA_BEN_DAT", reversesLineId: null, orderServiceId: null },
  ]);
  const giu: LineDraft[] = [
    { debtorPartyId: DAI_LY, creditorPartyId: CT, amount: 3_000_000, kind: "HELD", reversesLineId: null },
    { debtorPartyId: HDV, creditorPartyId: CT, amount: 1_750_000, kind: "HELD", reversesLineId: null },
  ];
  const so = soDuTheoBen(ghi([...giu, ...ds]), CT);
  assert.deepEqual([so.get(DAI_LY), so.get(HDV)], [2_750_000, 1_750_000]);
});

test("sinhPhieuDaGiao C-4 (ADR-0079): vé Hòn Tằm 10% + 2 vé i-resort (50.000/khách, a = 80%) ⇒ HOA_HONG 100.000 × 2 (cty → Hương) và GIA_VON 480.000 (cty → i-resort)", () => {
  const chup = [chupSet("s1", HUONG, { rateBp: 1000 }), chupSet("s2", HUONG, { perPax: 50_000 }, { ncc: IRESORT, aBp: 8000 })];
  const dong = dongThuongMaiTu({ chup, dichVu: [dv("s1", "Vé Hòn Tằm", 1_000_000), dv("s2", "Vé i-resort", 600_000, 2)] });
  const tt = tinhTrangThuongMai({ chup, dong });
  assert.deepEqual(tt, { trangThai: "DU", nguoiHuongPartyId: HUONG });
  assert.deepEqual(sinhPhieuDaGiao({ congTyId: CT, nguoiHuongPartyId: HUONG, giamGiaBenDat: 0, dong }), [
    { debtorPartyId: CT, creditorPartyId: HUONG, amount: 100_000, kind: "HOA_HONG", reversesLineId: null, orderServiceId: "s1" },
    { debtorPartyId: CT, creditorPartyId: HUONG, amount: 100_000, kind: "HOA_HONG", reversesLineId: null, orderServiceId: "s2" },
    { debtorPartyId: CT, creditorPartyId: IRESORT, amount: 480_000, kind: "GIA_VON", reversesLineId: null, orderServiceId: "s2" },
  ]);
});

test("sinhPhieuDaGiao B-5 (ADR-0078): 600.000, hoa hồng 100.000, giá vốn 480.000, giảm giá bên đặt 20.000 ⇒ HOA_HONG 100.000, GIA_VON 480.000, GIAM_GIA_BEN_DAT 20.000", () => {
  const dong: DongThuongMai[] = [{ orderServiceId: "s1", tenDichVu: "Vé i-resort", thanhTien: 600_000, hoaHong: 100_000, giaVon: 480_000, nhaCungCapPartyId: IRESORT }];
  assert.deepEqual(sinhPhieuDaGiao({ congTyId: CT, nguoiHuongPartyId: HUONG, giamGiaBenDat: 20_000, dong }), [
    { debtorPartyId: CT, creditorPartyId: HUONG, amount: 100_000, kind: "HOA_HONG", reversesLineId: null, orderServiceId: "s1" },
    { debtorPartyId: CT, creditorPartyId: IRESORT, amount: 480_000, kind: "GIA_VON", reversesLineId: null, orderServiceId: "s1" },
    { debtorPartyId: HUONG, creditorPartyId: CT, amount: 20_000, kind: "GIAM_GIA_BEN_DAT", reversesLineId: null, orderServiceId: null },
  ]);
});

test("sinhPhieuDaGiao: hoa hồng 0 ⇒ không dòng; giảm giá 0 ⇒ không dòng giảm giá; không người hưởng ⇒ chỉ GIA_VON (giảm giá Tour Đảo chịu)", () => {
  const dong: DongThuongMai[] = [
    { orderServiceId: "s1", tenDichVu: "A", thanhTien: 1_000_000, hoaHong: 0, giaVon: null, nhaCungCapPartyId: null },
    { orderServiceId: "s2", tenDichVu: "B", thanhTien: 600_000, hoaHong: 0, giaVon: 480_000, nhaCungCapPartyId: IRESORT },
  ];
  assert.deepEqual(sinhPhieuDaGiao({ congTyId: CT, nguoiHuongPartyId: DAI_LY, giamGiaBenDat: 0, dong }), [
    { debtorPartyId: CT, creditorPartyId: IRESORT, amount: 480_000, kind: "GIA_VON", reversesLineId: null, orderServiceId: "s2" },
  ], "hoa hồng 0 và giảm giá 0: không dòng nào ngoài giá vốn");
  assert.deepEqual(sinhPhieuDaGiao({ congTyId: CT, nguoiHuongPartyId: null, giamGiaBenDat: 100_000, dong }), [
    { debtorPartyId: CT, creditorPartyId: IRESORT, amount: 480_000, kind: "GIA_VON", reversesLineId: null, orderServiceId: "s2" },
  ], "khách lẻ: chỉ giá vốn, giảm giá không thành dòng");
});

test("sinhPhieuDaGiao KHÔNG BAO GIỜ tự lấy 0: có người hưởng mà một dòng thiếu hoa hồng (null) ⇒ ném lỗi; không người hưởng mà có hoa hồng > 0 ⇒ ném lỗi", () => {
  const thieu: DongThuongMai[] = [{ orderServiceId: "s1", tenDichVu: "A", thanhTien: 1_000_000, hoaHong: null, giaVon: null, nhaCungCapPartyId: null }];
  assert.throws(() => sinhPhieuDaGiao({ congTyId: CT, nguoiHuongPartyId: DAI_LY, giamGiaBenDat: 0, dong: thieu }), /thiếu mức/);
  const lech: DongThuongMai[] = [{ orderServiceId: "s1", tenDichVu: "A", thanhTien: 1_000_000, hoaHong: 100_000, giaVon: null, nhaCungCapPartyId: null }];
  assert.throws(() => sinhPhieuDaGiao({ congTyId: CT, nguoiHuongPartyId: null, giamGiaBenDat: 0, dong: lech }), /không có người hưởng/);
  const giaVonKhongNcc: DongThuongMai[] = [{ orderServiceId: "s1", tenDichVu: "A", thanhTien: 1_000_000, hoaHong: 0, giaVon: 500_000, nhaCungCapPartyId: null }];
  assert.throws(() => sinhPhieuDaGiao({ congTyId: CT, nguoiHuongPartyId: null, giamGiaBenDat: 0, dong: giaVonKhongNcc }), /nhà cung cấp/);
});

const thuongMaiCua = (chup: BanChup[], dichVu: ReturnType<typeof dv>[]): TinhTrangThuongMai => tinhTrangThuongMai({ chup, dong: dongThuongMaiTu({ chup, dichVu }) });

test("tinhTrangThuongMai: mọi dòng NOT_CAPTURED (đơn chưa có bản chụp nào) ⇒ THIEU / terms_missing / canChupBu; dòng VẮNG khỏi bản chụp cũng là chưa chụp", () => {
  const hai = [dv("s1", "Vé Hòn Tằm", 500_000), dv("s2", "Tour đảo", 700_000)];
  assert.deepEqual(thuongMaiCua([chupThieu("s1", "NOT_CAPTURED"), chupThieu("s2", "NOT_CAPTURED")], hai),
    { trangThai: "THIEU", ma: "terms_missing", dichVu: ["Vé Hòn Tằm", "Tour đảo"], canChupBu: true });
  assert.deepEqual(thuongMaiCua([], hai), { trangThai: "THIEU", ma: "terms_missing", dichVu: ["Vé Hòn Tằm", "Tour đảo"], canChupBu: true }, "không bản chụp nào (mảng rỗng)");
  // Ruling (sổ thi công): «Chụp bù» chỉ nhận đơn CHƯA có bản chụp nào ⇒ đơn trộn (một dòng đã chụp, một dòng chưa) KHÔNG chỉ sang «Chụp bù».
  assert.deepEqual(thuongMaiCua([chupNone("s1")], hai), { trangThai: "THIEU", ma: "terms_missing", dichVu: ["Tour đảo"], canChupBu: false }, "đơn trộn: dòng s2 vắng bản chụp");
});

test("tinhTrangThuongMai: một dòng NO_RULE / RULE_CONFLICT / MANUAL_LINE, hoặc người bán MISSING ⇒ THIEU / terms_missing / canChupBu = false, nêu đúng tên dòng", () => {
  const hai = [dv("s1", "Vé Hòn Tằm", 500_000), dv("s2", "Dịch vụ nhập tay", 700_000)];
  for (const reason of ["NO_RULE", "RULE_CONFLICT", "MANUAL_LINE"] as const) {
    assert.deepEqual(thuongMaiCua([chupSet("s1", DAI_LY, { rateBp: 1000 }), chupThieu("s2", reason)], hai),
      { trangThai: "THIEU", ma: "terms_missing", dichVu: ["Dịch vụ nhập tay"], canChupBu: false }, reason);
  }
  // Khách lẻ, dòng nhập tay chưa ai ghi tay người bán (A-14): hoa hồng NONE nhưng người bán MISSING.
  const nhapTayKhachLe: BanChup = { ...chupNone("s2"), cungUng: { status: "MISSING" } };
  assert.deepEqual(thuongMaiCua([chupNone("s1"), nhapTayKhachLe], hai), { trangThai: "THIEU", ma: "terms_missing", dichVu: ["Dịch vụ nhập tay"], canChupBu: false });
});

test("tinhTrangThuongMai: BOOKER_NOT_BENEFICIARY ⇒ THIEU / booker_not_beneficiary (đứng trước terms_missing khi đơn có cả hai)", () => {
  const hai = [dv("s1", "Vé Hòn Tằm", 500_000), dv("s2", "Dịch vụ nhập tay", 700_000)];
  assert.deepEqual(thuongMaiCua([chupThieu("s1", "BOOKER_NOT_BENEFICIARY"), chupThieu("s2", "BOOKER_NOT_BENEFICIARY")], hai),
    { trangThai: "THIEU", ma: "booker_not_beneficiary", dichVu: ["Vé Hòn Tằm", "Dịch vụ nhập tay"], canChupBu: false });
  assert.deepEqual(thuongMaiCua([chupThieu("s1", "BOOKER_NOT_BENEFICIARY"), chupThieu("s2", "MANUAL_LINE")], hai),
    { trangThai: "THIEU", ma: "booker_not_beneficiary", dichVu: ["Vé Hòn Tằm"], canChupBu: false }, "sửa bên đặt (chụp lại) trước, rồi mới tới mức tay");
});

test("tinhTrangThuongMai: hoa hồng + giá vốn của MỘT dòng > thành tiền dòng ⇒ VUOT kèm tên (BL-SDL-GIA-DAI-LY-AM ở bước Đã giao); bằng đúng thì qua", () => {
  const chup = [chupSet("s1", HUONG, { rateBp: 1000 }), chupSet("s2", HUONG, { perPax: 100_000 }, { ncc: IRESORT, aBp: 8000 })];
  assert.deepEqual(thuongMaiCua(chup, [dv("s1", "Vé Hòn Tằm", 1_000_000), dv("s2", "Vé i-resort", 600_000, 2)]),
    { trangThai: "VUOT", dichVu: ["Vé i-resort"] }, "200.000 + 480.000 > 600.000");
  assert.deepEqual(thuongMaiCua(chup, [dv("s1", "Vé Hòn Tằm", 1_000_000), dv("s2", "Vé i-resort", 1_200_000, 2)]).trangThai, "DU", "200.000 + 960.000 ≤ 1.200.000");
  const vua = [chupSet("s1", HUONG, { perPax: 120_000 }, { ncc: IRESORT, aBp: 8000 })];
  assert.equal(thuongMaiCua(vua, [dv("s1", "Vé", 600_000)]).trangThai, "DU", "120.000 + 480.000 = 600.000 đúng bằng ⇒ qua");
});

test("tinhTrangThuongMai: mọi bản NONE + người bán SET ⇒ KHONG_NGUOI_HUONG; có người hưởng đủ mức ⇒ DU; hai người hưởng khác nhau (không thể theo bản chụp) ⇒ giữ, không đoán", () => {
  assert.deepEqual(thuongMaiCua([chupNone("s1"), chupNone("s2", { ncc: IRESORT, aBp: 8000 })], [dv("s1", "A", 500_000), dv("s2", "B", 600_000)]), { trangThai: "KHONG_NGUOI_HUONG" });
  assert.deepEqual(thuongMaiCua([chupSet("s1", DAI_LY, { rateBp: 0 })], [dv("s1", "A", 500_000)]), { trangThai: "DU", nguoiHuongPartyId: DAI_LY }, "mức 0% vẫn là có người hưởng");
  assert.deepEqual(thuongMaiCua([chupSet("s1", DAI_LY, { rateBp: 1000 }), chupSet("s2", HUONG, { rateBp: 1000 })], [dv("s1", "A", 500_000), dv("s2", "B", 600_000)]),
    { trangThai: "THIEU", ma: "terms_missing", dichVu: ["A", "B"], canChupBu: false });
  assert.deepEqual(tinhTrangThuongMai({ chup: [chupSet("s1", DAI_LY, { rateBp: 1000 })], dong: [{ orderServiceId: "s1", tenDichVu: "A", thanhTien: 1, hoaHong: null, giaVon: null, nhaCungCapPartyId: null }] }),
    { trangThai: "THIEU", ma: "terms_missing", dichVu: ["A"], canChupBu: false }, "dòng mang hoa hồng null dù bản chụp SET ⇒ giữ (không bao giờ tự lấy 0)");
});

test("lyDoGiuThuongMai: bốn câu lời thường cố định (task-3-brief) + ai xử lý", () => {
  const c = (t: TinhTrangThuongMai) => { const l = lyDoGiuThuongMai(t)!; return [l.ma, l.cau, l.aiXuLy]; };
  assert.deepEqual(c({ trangThai: "THIEU", ma: "terms_missing", dichVu: ["Tour đảo"], canChupBu: true }),
    ["terms_missing", "Đơn xác nhận trước khi có bảng mức, chưa chụp mức — Kế toán cài mức rồi bấm «Lấy hoa hồng theo bảng mức».", "Kế toán"]);
  assert.deepEqual(c({ trangThai: "THIEU", ma: "terms_missing", dichVu: ["Dịch vụ nhập tay"], canChupBu: false }),
    ["terms_missing", "Thiếu mức hoa hồng / nhà cung cấp cho Dịch vụ nhập tay — cài mức mới không gỡ được đơn đã xác nhận; Kế toán bấm «Sửa hoa hồng, nhà cung cấp» ở dịch vụ này.", "Kế toán"]);
  assert.deepEqual(c({ trangThai: "THIEU", ma: "booker_not_beneficiary", dichVu: ["Tour đảo"], canChupBu: false }),
    ["booker_not_beneficiary", "Bên đặt của đơn không thuộc danh sách được hưởng hoa hồng — Văn phòng sửa bên đặt hoặc Kế toán bấm «Sửa hoa hồng, nhà cung cấp».", "Văn phòng hoặc Kế toán"]);
  assert.deepEqual(c({ trangThai: "VUOT", dichVu: ["Vé i-resort"] }), ["terms_exceed_price", "Mức hoa hồng / giá vốn cài cho Vé i-resort vượt giá bán — Kế toán xem lại.", "Kế toán"]);
  assert.equal(lyDoGiuThuongMai({ trangThai: "DU", nguoiHuongPartyId: DAI_LY }), null);
  assert.equal(lyDoGiuThuongMai({ trangThai: "KHONG_NGUOI_HUONG" }), null);
});

test("cauLoiCsdlThuongMai: dịch lỗi lớp CSDL (0112) ra lời thường — không lộ mã thô; lỗi khác ⇒ null", () => {
  assert.equal(cauLoiCsdlThuongMai(new Error("D1_ERROR: delivered_terms: đơn còn dịch vụ chưa chụp mức hoặc thiếu mức hoa hồng / người bán — Kế toán xử lý: SQLITE_CONSTRAINT")),
    "Thiếu mức hoa hồng / nhà cung cấp cho một dịch vụ của đơn — cài mức mới không gỡ được đơn đã xác nhận; Kế toán bấm «Sửa hoa hồng, nhà cung cấp» ở dịch vụ này.");
  assert.equal(cauLoiCsdlThuongMai(new Error("commercial_exceeds_gross: tổng hoa hồng và giá vốn vượt thành tiền trước giảm của đơn")),
    "Mức hoa hồng / giá vốn cài cho đơn này vượt giá bán — Kế toán xem lại.", "câu của ADR-0079 điều 6 («cho đơn này»)");
  const LOI_MA = "Số hoa hồng / giảm giá bên đặt chịu / giá vốn tính ra không khớp sổ — chưa ghi gì; báo người phụ trách hệ thống.";
  for (const m of [
    "commercial_service_required: dòng hoa hồng / giá vốn của phiếu Đã giao phải gắn một dòng dịch vụ",
    "commercial_wrong_direction: hoa hồng / giá vốn do Tour Đảo nợ, giảm giá bên đặt chịu là khoản nợ Tour Đảo",
    "commercial_discount_mismatch: giảm giá bên đặt chịu phải bằng thành tiền trước giảm trừ phải thu đã chụp",
    "UNIQUE constraint failed: bil_debt_line.posting_id, bil_debt_line.order_service_id, bil_debt_line.kind_code",
  ]) {
    const cau = cauLoiCsdlThuongMai(new Error(m))!;
    assert.equal(cau, LOI_MA, m);
    assert.doesNotMatch(cau, /commercial_|UNIQUE|bil_/, "không lộ mã thô");
  }
  assert.equal(cauLoiCsdlThuongMai(new Error("delivered_not_paid: …")), null);
  assert.equal(cauLoiCsdlThuongMai("chuỗi lạ"), null);
});

const KHONG_HUONG = { trangThai: "KHONG_NGUOI_HUONG" } as const;
const base = { status: "confirmed" as const, deliveredAt: null, homNay: "2026-10-10", ngayDi: ["2026-10-09", "2026-10-10"], dichVuThieuNgay: [], thuongMai: KHONG_HUONG as TinhTrangThuongMai, soKhoanDoiChieu: 0 };
const du = (daThu: number, phaiThu: number, chuaRo = 0) => ({ ...conLai([], phaiThu, "confirmed"), daThu, conLai: Math.max(0, phaiThu - daThu), du: Math.max(0, daThu - phaiThu), chuaRo });

test("lyDoChuaGiaoDuoc (đợt 2): lý do thương mại đứng SAU «chưa tới ngày đi», TRƯỚC «đang đối chiếu» và mọi lý do tiền; terms_missing ⇒ Kế toán", () => {
  const thieu: TinhTrangThuongMai = { trangThai: "THIEU", ma: "terms_missing", dichVu: ["Tour đảo"], canChupBu: false };
  assert.equal(lyDoChuaGiaoDuoc({ ...base, thuongMai: thieu, homNay: "2026-10-09", so: du(1, 1) })!.ma, "before_departure", "chưa tới ngày đi đứng trước");
  assert.equal(lyDoChuaGiaoDuoc({ ...base, thuongMai: thieu, ngayDi: ["2026-10-09", null], dichVuThieuNgay: ["Tour đảo"], so: du(1, 1) })!.ma, "missing_date");
  const t = lyDoChuaGiaoDuoc({ ...base, thuongMai: thieu, soKhoanDoiChieu: 1, so: du(0, 1_000_000, 1) })!;
  assert.deepEqual([t.ma, t.aiXuLy], ["terms_missing", "Kế toán"], "đứng trước reconciling / unknown_collector / underpaid");
  assert.equal(lyDoChuaGiaoDuoc({ ...base, thuongMai: { trangThai: "VUOT", dichVu: ["Vé"] }, soKhoanDoiChieu: 1, so: du(1, 1) })!.ma, "terms_exceed_price");
  assert.equal(lyDoChuaGiaoDuoc({ ...base, thuongMai: { trangThai: "THIEU", ma: "booker_not_beneficiary", dichVu: ["Vé"], canChupBu: false }, so: du(1, 1) })!.ma, "booker_not_beneficiary");
  assert.equal(lyDoChuaGiaoDuoc({ ...base, thuongMai: { trangThai: "DU", nguoiHuongPartyId: DAI_LY }, so: du(1_000_000, 1_000_000) }), null, "đơn có người hưởng đủ mức, đã thu đủ ⇒ Đã giao được");
  assert.equal(lyDoChuaGiaoDuoc({ ...base, thuongMai: { trangThai: "DU", nguoiHuongPartyId: DAI_LY }, soKhoanDoiChieu: 1, so: du(1, 1) })!.ma, "reconciling");
});

test("lyDoChuaGiaoDuoc (NT-F1, NT-F6c, M1 = A): thứ tự lý do cố định, câu tiếng Việt + ai xử lý; đủ điều kiện → null", () => {
  assert.equal(lyDoChuaGiaoDuoc({ ...base, so: du(1_000_000, 1_000_000) }), null);
  assert.equal(lyDoChuaGiaoDuoc({ ...base, status: "draft", so: du(0, 1) })!.ma, "not_confirmed");
  assert.equal(lyDoChuaGiaoDuoc({ ...base, status: "cancelled", so: du(0, 1) })!.ma, "cancelled");
  assert.equal(lyDoChuaGiaoDuoc({ ...base, deliveredAt: "x", so: du(0, 1) })!.ma, "already_delivered");
  const thieuNgay = lyDoChuaGiaoDuoc({ ...base, ngayDi: ["2026-10-09", null], dichVuThieuNgay: ["Vé Hòn Tằm"], so: du(1, 1) })!;
  assert.deepEqual([thieuNgay.ma, thieuNgay.cau, thieuNgay.aiXuLy], ["missing_date", "Dịch vụ Vé Hòn Tằm chưa có ngày đi — sửa đơn trước.", "Người lập đơn"]);
  const som = lyDoChuaGiaoDuoc({ ...base, homNay: "2026-10-09", so: du(1, 1) })!;
  assert.deepEqual([som.ma, som.cau], ["before_departure", "Chưa tới ngày đi (10/10/2026). Từ ngày đi trở đi mới bấm được «Xác nhận đối tác đã trả đủ»."], "ngày đi MUỘN NHẤT");
  // ĐẢO CÓ CHỦ ĐÍCH (sổ đại lý đợt 2, Task 3 — ADR-0079 điều 1): lý do `booker_partner` («đơn của đối tác — chưa bấm Đã giao được») BỎ; ở chỗ của nó là
  // lý do thương mại (`terms_missing` / `booker_not_beneficiary` / `terms_exceed_price`). Đơn có người hưởng đủ mức nay KHÔNG bị giữ.
  const doiTac = lyDoChuaGiaoDuoc({ ...base, thuongMai: { trangThai: "THIEU", ma: "terms_missing", dichVu: ["Tour đảo"], canChupBu: true }, so: du(1, 1) })!;
  assert.deepEqual([doiTac.ma, doiTac.cau, doiTac.aiXuLy], ["terms_missing", "Đơn xác nhận trước khi có bảng mức, chưa chụp mức — Kế toán cài mức rồi bấm «Lấy hoa hồng theo bảng mức».", "Kế toán"]);
  assert.equal(lyDoChuaGiaoDuoc({ ...base, thuongMai: { trangThai: "DU", nguoiHuongPartyId: DAI_LY }, so: du(1, 1) }), null, "đơn có người hưởng đủ mức: không còn lý do booker_partner");
  const doiChieu = lyDoChuaGiaoDuoc({ ...base, soKhoanDoiChieu: 1, so: du(1_000_000, 1_000_000) })!;
  assert.deepEqual([doiChieu.ma, doiChieu.aiXuLy], ["reconciling", "Kế toán"], "ADR-0120: còn khoản Công ty thu đang đối chiếu ⇒ chưa Đã giao");
  const chuaRo = lyDoChuaGiaoDuoc({ ...base, so: du(1_000_000, 1_000_000, 1) })!;
  assert.deepEqual([chuaRo.ma, chuaRo.aiXuLy], ["unknown_collector", "Kế toán"]);
  const thieu = lyDoChuaGiaoDuoc({ ...base, so: du(600_000, 1_000_000) })!;
  assert.deepEqual([thieu.ma, thieu.cau, thieu.aiXuLy], ["underpaid", "Còn thiếu 400.000 ₫ — ghi thêm khoản thu hoặc sửa đơn trước.", "Hướng dẫn viên"]);
  const thua = lyDoChuaGiaoDuoc({ ...base, so: du(1_050_000, 1_000_000) })!;
  assert.deepEqual([thua.ma, thua.cau, thua.aiXuLy], ["overpaid", "Khách đã trả dư 50.000 ₫ — chờ Kế toán hoàn.", "Kế toán"]);
  assert.equal(lyDoChuaGiaoDuoc({ ...base, ngayDi: [], so: du(0, 0) })!.ma, "missing_date", "đơn không dịch vụ nào");
});

test("lyDoChuaHoanThanh: chưa Đã giao; đã Hoàn thành; còn bên nợ công ty (tên, số — không SĐT); công ty còn nợ bên khác không chặn", () => {
  const ten = (id: string) => ({ [HDV]: "HDV Nam" } as Record<string, string>)[id] ?? id;
  assert.equal(lyDoChuaHoanThanh({ deliveredAt: null, completedAt: null, soDu: new Map(), tenBen: ten })!.ma, "not_delivered");
  assert.equal(lyDoChuaHoanThanh({ deliveredAt: "x", completedAt: "y", soDu: new Map(), tenBen: ten })!.ma, "already_completed");
  const r = lyDoChuaHoanThanh({ deliveredAt: "x", completedAt: null, soDu: new Map([[HDV, 400_000]]), tenBen: ten })!;
  assert.equal(r.cau, "Còn người chưa nộp tiền về công ty: HDV Nam còn 400.000 ₫ chưa nộp — ghi nộp tiền / xác nhận công ty đã nhận trước.");
  assert.equal(lyDoChuaHoanThanh({ deliveredAt: "x", completedAt: null, soDu: new Map([[HDV, -20_000]]), tenBen: ten }), null);
});

test("NT-S8: ngày phát sinh — mặc định hôm nay; Kế toán chọn ngày khác (không sau hôm nay); người khác chọn ngày khác → từ chối; sai dạng → từ chối", () => {
  assert.deepEqual(ngayPhatSinh({ chon: undefined, homNay: "2026-10-10", laKeToan: false, kyDaKhoa: () => false }), { ok: true, value: "2026-10-10" });
  assert.deepEqual(ngayPhatSinh({ chon: "2026-10-10", homNay: "2026-10-10", laKeToan: false, kyDaKhoa: () => false }), { ok: true, value: "2026-10-10" });
  assert.deepEqual(ngayPhatSinh({ chon: "2026-10-01", homNay: "2026-10-10", laKeToan: true, kyDaKhoa: () => false }), { ok: true, value: "2026-10-01" });
  assert.equal(ngayPhatSinh({ chon: "2026-10-01", homNay: "2026-10-10", laKeToan: false, kyDaKhoa: () => false }).ok, false);
  assert.equal(ngayPhatSinh({ chon: "2026-10-11", homNay: "2026-10-10", laKeToan: true, kyDaKhoa: () => false }).ok, false);
  assert.equal(ngayPhatSinh({ chon: "2026-02-30", homNay: "2026-10-10", laKeToan: true, kyDaKhoa: () => false }).ok, false);
  assert.equal(ngayPhatSinh({ chon: "10/10/2026", homNay: "2026-10-10", laKeToan: true, kyDaKhoa: () => false }).ok, false);
});

test("ngayPhatSinh: Kế toán chọn ngày thuộc tháng đã khoá ⇒ lỗi khoa với câu cauKyKhoa", () => {
  const kyDaKhoa = (n: string) => n.startsWith("2026-09");
  const r = ngayPhatSinh({ chon: "2026-09-30", homNay: "2026-10-08", laKeToan: true, kyDaKhoa });
  assert.deepEqual(r, { ok: false, message: "Tháng 09/2026 đã khoá sổ — ghi vào tháng đang mở (điều chỉnh, có lý do)", khoa: true });
  assert.deepEqual(ngayPhatSinh({ chon: "2026-10-01", homNay: "2026-10-08", laKeToan: true, kyDaKhoa }), { ok: true, value: "2026-10-01" });
  assert.deepEqual(ngayPhatSinh({ chon: undefined, homNay: "2026-10-08", laKeToan: false, kyDaKhoa }), { ok: true, value: "2026-10-08" });
});

test("dong(): định dạng tiền không phụ thuộc máy", () => {
  assert.equal(dong(0), "0 ₫");
  assert.equal(dong(1_350_000), "1.350.000 ₫");
  assert.equal(dong(999), "999 ₫");
});

// Đối chiếu HAI NƠI cùng định nghĩa "đã thu ròng / còn hiệu lực / chưa rõ": hàm `conLai` (mã) và view `v_bil_order_paid` + trigger `bil_posting_delivered_paid`
// (migration) trên CÙNG dữ liệu mẫu — lệch một bên là đỏ.
test("đối chiếu conLai ↔ v_bil_order_paid ↔ trigger bil_posting_delivered_paid trên cùng dữ liệu mẫu", () => {
  const dir = new URL("../../../migrations/", import.meta.url);
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = OFF"); // chỉ cần bảng bil_ và orders; không dựng hồ sơ/khách
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) db.exec(readFileSync(new URL(f, dir), "utf8"));
  const AT = "2026-09-30T00:00:00.000Z";
  db.exec(`INSERT INTO orders (id, order_code, staff_id, status, customer_name, customer_phone, created_at, updated_at) VALUES ('o1', 'TD-1', 's', 'confirmed', 'K', '0', '${AT}', '${AT}')`);
  const mau: ReceiptRow[] = [];
  const them = (r: ReceiptRow) => {
    mau.push(r);
    db.prepare(`INSERT INTO bil_payment_receipt (id, order_id, kind_code, amount, collector_party_id, collector_role_code, method_code, collected_for_party_id, stage_code,
      occurred_date, reverses_id, created_at, updated_at) VALUES (?, 'o1', ?, ?, ?, ?, 'CASH', 'ct', 'PREPAID', '2026-09-30', ?, ?, ?)`)
      .run(r.id, r.kind, r.amount, r.collectorPartyId, r.collectorRole, r.reversesId, AT, AT);
  };
  const u = rc({ amount: 300_000, collectorRole: "UNKNOWN", collectorPartyId: null });
  them(u);
  them(rc({ amount: 900_000 }));
  them(rc({ amount: 300_000, collectorRole: "UNKNOWN", collectorPartyId: null, reversesId: u.id }));
  them(rc({ amount: 300_000 }));
  // Hoàn do CÔNG TY trả (0082 Đ3: người khác trả phải đang giữ tiền trên đơn — dữ liệu mẫu này không có dòng nợ).
  them(rc({ amount: 200_000, kind: "CUSTOMER_REFUND", collectorRole: "COMPANY", collectorPartyId: String((db.prepare("SELECT party_id FROM v_pty_owner_company").get() as { party_id: string }).party_id) }));
  const ma = conLai(mau, 1_000_000, "confirmed");
  const view = db.prepare("SELECT paid_net, unknown_count FROM v_bil_order_paid WHERE order_id = 'o1'").get() as { paid_net: number; unknown_count: number };
  assert.deepEqual([view.paid_net, view.unknown_count], [ma.daThu, ma.chuaRo]);
  const phieu = (due: number) => db.prepare(`INSERT INTO bil_posting (id, kind_code, order_id, occurred_date, due_snapshot, created_at, updated_at) VALUES (?, 'DELIVERED', 'o1', '2026-09-30', ?, ?, ?)`)
    .run(`p${++n}`, due, AT, AT);
  assert.throws(() => phieu(ma.daThu + 1), /delivered_not_paid:/);
  assert.equal(ma.daThu, 1_000_000);
  phieu(ma.daThu); // khớp đúng số hàm tính → trigger cho qua
});

// ---- ADR-0115 đợt 1: điều chỉnh công nợ cần duyệt — trần cộng dồn (MỘT hàm), hết hạn 7 ngày ----
test("kiemDieuChinh: giảm nợ ≤ số đang nợ (Đ5a, không đổi dấu); vượt → adjustment_flips_sign; hướng = DECREASE", () => {
  const ok = kiemDieuChinh({ nguoc: 300_000, soTien: 300_000, phaiThu: 500_000, daThu: 0 });
  assert.deepEqual(ok.ok && ok.huong, "DECREASE");
  const bad = kiemDieuChinh({ nguoc: 300_000, soTien: 300_001, phaiThu: 500_000, daThu: 0 });
  assert.equal(bad.ok, false);
  assert.equal(!bad.ok && bad.ma, "adjustment_flips_sign");
});

test("kiemDieuChinh: tăng nợ ≤ trần = max(phải thu, đã thu ròng) một lệnh — như ADR-0092 Đ5b — và hướng = INCREASE", () => {
  const ok = kiemDieuChinh({ nguoc: 0, soTien: 500_000, phaiThu: 500_000, daThu: 300_000 });
  assert.equal(ok.ok && ok.huong, "INCREASE");
  assert.equal(ok.ok && ok.tran, 500_000);
  assert.equal(kiemDieuChinh({ nguoc: 0, soTien: 500_001, phaiThu: 500_000, daThu: 300_000 }).ok, false);
  assert.equal(kiemDieuChinh({ nguoc: -50_000, soTien: 700_000, phaiThu: 500_000, daThu: 800_000 }).ok, true, "đã thu lớn hơn phải thu: trần theo đã thu");
});

test("ADR-0115 điều 4 (C-2): trần tính CỘNG DỒN — điều chỉnh tăng nợ đã có + yêu cầu tăng nợ đang chờ + lệnh mới ≤ trần", () => {
  const dau = { nguoc: 0, phaiThu: 500_000, daThu: 300_000 };
  // Lệnh đầu 500.000 (trần 500.000) qua; lệnh hai 500.000 khi lệnh đầu đang CHỜ → chặn lúc tạo.
  assert.equal(kiemDieuChinh({ ...dau, soTien: 500_000, tangDaCo: 0, tangDangCho: 0 }).ok, true);
  const hai = kiemDieuChinh({ ...dau, soTien: 500_000, tangDaCo: 0, tangDangCho: 500_000 });
  assert.equal(hai.ok, false);
  assert.equal(!hai.ok && hai.ma, "adjustment_exceeds_cap");
  // Lệnh đầu đã duyệt (còn hiệu lực) thì lệnh hai bị chặn như nhau.
  assert.equal(kiemDieuChinh({ ...dau, soTien: 1, tangDaCo: 500_000, tangDangCho: 0 }).ok, false);
  // Vừa khít trần cộng dồn thì qua; thêm 1 đồng thì chặn.
  assert.equal(kiemDieuChinh({ ...dau, soTien: 200_000, tangDaCo: 200_000, tangDangCho: 100_000 }).ok, true);
  assert.equal(kiemDieuChinh({ ...dau, soTien: 200_001, tangDaCo: 200_000, tangDangCho: 100_000 }).ok, false);
  // Giảm nợ không đếm vào trần cộng dồn (kiểm theo số dư lúc duyệt).
  assert.equal(kiemDieuChinh({ nguoc: 300_000, soTien: 300_000, phaiThu: 500_000, daThu: 0, tangDaCo: 500_000, tangDangCho: 500_000 }).ok, true);
});

test("kiemDieuChinh trả sẵn số cho lính gác của lô duyệt (tangDaCoToiDa = trần − lệnh − yêu cầu đang chờ), cùng MỘT công thức", () => {
  const k = kiemDieuChinh({ nguoc: 0, soTien: 200_000, phaiThu: 500_000, daThu: 0, tangDaCo: 100_000, tangDangCho: 50_000 });
  assert.equal(k.ok && k.tangDaCoToiDa, 500_000 - 200_000 - 50_000);
});

test("hết hạn: quá 7 ngày kể từ lúc tạo thì hết (đúng 7 ngày còn duyệt được); tính lúc đọc, không Cron", () => {
  assert.equal(HAN_YEU_CAU_NGAY, 7);
  const tao = "2026-10-01T03:00:00.000Z";
  assert.equal(hetHanYeuCau(tao, "2026-10-08T03:00:00.000Z"), false);
  assert.equal(hetHanYeuCau(tao, "2026-10-08T03:00:00.001Z"), true);
  assert.equal(hetHanYeuCau(tao, "2026-10-02T00:00:00.000Z"), false);
});

test("hằng 7 ngày của rules.ts và trigger bil_adjustment_request_expired (migration 0094) cùng một số", () => {
  const dir = new URL("../../../migrations/", import.meta.url);
  const f = readdirSync(dir).find((x) => x.endsWith("_bil_dieu_chinh_duyet.sql"))!;
  assert.match(readFileSync(new URL(f, dir), "utf8"), new RegExp(`julianday\\(\\(SELECT g\\.created_at[^\\n]*\\) > ${HAN_YEU_CAU_NGAY}\\b`));
});

// ---------------------------------------------------------------------------------------------------------------------------------------------------
// Sổ đại lý đợt 2 Task 5 — người thu bên đặt / quầy nhà cung cấp (ADR-0132; đặc tả P4, P10)
// ---------------------------------------------------------------------------------------------------------------------------------------------------
test("laLoiKhaiBenKia / canDoiChieu / sinhDongLanThu (ADR-0132 điều 1, 3): người khác khai ⇒ không dòng, có dấu; người thu tự ghi hoặc Kế toán ghi ⇒ giữ hộ ngay", () => {
  const khai = { kind: "CUSTOMER_PAYMENT", amount: 300_000, collectorRole: "BOOKER", collectorPartyId: DAI_LY, method: "CASH", nguoiGhiPartyId: HDV, nguoiGhiLaKeToan: false, congTyId: CT } as const;
  for (const vai of ["BOOKER", "SUPPLIER"] as const) {
    const x = { ...khai, collectorRole: vai };
    assert.equal(laLoiKhaiBenKia(x), true, vai);
    assert.equal(canDoiChieu(x), true, `${vai}: phải ghi dấu DECLARED`);
    assert.deepEqual(sinhDongLanThu(x), [], `${vai}: người khai không cầm đồng nào`);
    assert.equal(canDoiChieu({ ...x, method: "BANK_TRANSFER" }), true, `${vai}: mọi hình thức`);
    const tuGhi = { ...x, nguoiGhiPartyId: DAI_LY };
    assert.equal(canDoiChieu(tuGhi), false, `${vai}: người thu tự ghi chính mình ⇒ không lời khai`);
    assert.deepEqual(sinhDongLanThu(tuGhi), [{ debtorPartyId: DAI_LY, creditorPartyId: CT, amount: 300_000, kind: "HELD", reversesLineId: null }]);
    const keToan = { ...x, nguoiGhiPartyId: "ke-toan", nguoiGhiLaKeToan: true };
    assert.equal(canDoiChieu(keToan), false, `${vai}: Kế toán ghi thẳng`);
    assert.deepEqual(sinhDongLanThu(keToan), [{ debtorPartyId: DAI_LY, creditorPartyId: CT, amount: 300_000, kind: "HELD", reversesLineId: null }]);
    assert.equal(canDoiChieu({ ...x, nguoiGhiPartyId: CT }), false, "hồ sơ công ty ghi ⇒ không lời khai");
    assert.equal(canDoiChieu({ ...x, kind: "CUSTOMER_REFUND" }), false);
  }
  assert.equal(laLoiKhaiBenKia({ ...khai, collectorRole: "STAFF" }), false, "nhân viên không bao giờ là lời khai");
  assert.equal(laLoiKhaiBenKia({ ...khai, collectorRole: "COMPANY" }), false, "Công ty thu đi đường ADR-0120 riêng");
});

test("soDuGiuHo (P10): chỉ cộng HELD / SETTLEMENT / REFUND — dòng thương mại không làm khoản cũ «Công ty thu» hết chờ; KT04 (đã nộp) vẫn hết chờ", () => {
  assert.deepEqual([...LOAI_DONG_GIU_HO].sort(), ["HELD", "REFUND", "SETTLEMENT"]);
  assert.deepEqual([...VAI_DOI_CHIEU].sort(), ["BOOKER", "COMPANY", "STAFF", "SUPPLIER"]);
  const rcCt = [{ id: "c", collectorRole: "COMPANY" as const }];
  const held = { id: "h", kind: "HELD" as const, receiptId: "c", reversesLineId: null, debtorPartyId: DAI_LY, creditorPartyId: CT, amount: 3_000_000 };
  const tm = [
    { id: "t1", kind: "HOA_HONG" as const, receiptId: null, reversesLineId: null, debtorPartyId: CT, creditorPartyId: DAI_LY, amount: 500_000 },
    { id: "t2", kind: "GIAM_GIA_BEN_DAT" as const, receiptId: null, reversesLineId: null, debtorPartyId: DAI_LY, creditorPartyId: CT, amount: 250_000 },
  ];
  assert.equal(soDuGiuHo([held, ...tm], DAI_LY, CT), 3_000_000);
  assert.deepEqual([...khoanChoXacNhan(rcCt, [held, ...tm])], ["c"], "đại lý còn giữ đủ 3.000.000 tiền mặt ⇒ vẫn chờ «Công ty đã nhận»");
  const nop = { id: "s", kind: "SETTLEMENT" as const, receiptId: null, reversesLineId: null, debtorPartyId: CT, creditorPartyId: DAI_LY, amount: 2_750_000 };
  assert.deepEqual([...khoanChoXacNhan(rcCt, [held, ...tm, nop])], [], "đã nộp phần ròng ⇒ còn dưới số dòng giữ hộ ⇒ hết chờ (KT04)");
});

const chup = (serviceId: string, o: { huong?: string | null; lyDo?: "BOOKER_NOT_BENEFICIARY" | "NO_RULE"; ncc?: string | null } = {}): BanChup => ({
  serviceId, beneficiaryPartyId: o.huong === undefined ? DAI_LY : o.huong,
  hoaHong: o.lyDo ? { status: "MISSING", reason: o.lyDo } : o.huong === null ? { status: "NONE" } : { status: "SET", kind: "RATE", rateBp: 1000, perPax: null, ruleId: "m1" },
  cungUng: o.ncc ? { status: "SET", termId: "t", sellerPartyId: o.ncc, supplierPartyId: o.ncc, costRateBp: 8000 } : { status: "MISSING" },
} as BanChup);
const phan = (cs: BanChup[], o: { duKien?: boolean; chuaChup?: boolean; giamGiaHieuLuc?: number } = {}) => ({ duKien: false, chuaChup: false, congTyChuId: CT, giamGiaHieuLuc: 0, ...o, chup: cs, dichVu: cs.map((c, i) => ({ id: c.serviceId, thanhTien: (i + 1) * 100_000, coSoHoaHong: (i + 1) * 100_000 })) });

test("benDatHuong / nhaCungCapCuaDon (đặc tả P4): đọc từ bản chụp; nháp, chưa chụp, khách lẻ, «không thuộc loại được hưởng», hai bên khác nhau ⇒ không có", () => {
  assert.equal(benDatHuong(phan([chup("a"), chup("b", { lyDo: "NO_RULE" })])), DAI_LY, "thiếu mức vẫn là bên đặt được hưởng");
  assert.equal(benDatHuong(null), null);
  assert.equal(benDatHuong(phan([chup("a")], { duKien: true })), null, "đơn nháp: chưa chốt");
  assert.equal(benDatHuong(phan([chup("a")], { chuaChup: true })), null);
  assert.equal(benDatHuong(phan([chup("a", { huong: null })])), null, "khách lẻ");
  assert.equal(benDatHuong(phan([chup("a", { lyDo: "BOOKER_NOT_BENEFICIARY" })])), null);
  assert.equal(benDatHuong(phan([chup("a"), chup("b", { huong: "khac" })])), null, "hai bên khác nhau: không đoán");
  assert.deepEqual([...nhaCungCapCuaDon(phan([chup("a", { ncc: "ncc" }), chup("b"), chup("c", { ncc: "ncc" })]))], [["ncc", 400_000]], "Σ thành tiền các dòng họ bán");
  assert.deepEqual([...nhaCungCapCuaDon(phan([chup("a", { ncc: "ncc" })], { duKien: true }))], []);
  const tuBan = { ...chup("a"), cungUng: { status: "SET", termId: null, sellerPartyId: CT, supplierPartyId: null, costRateBp: null } } as BanChup;
  assert.deepEqual([...nhaCungCapCuaDon(phan([tuBan]))], [], "Tour Đảo tự bán: không phải nhà cung cấp");
  // Ruling R-154 (B-5): phần của quầy SAU giảm giá — trừ phần Tour Đảo trước (dòng b 200.000), vượt mới trừ quầy; giảm ăn hết phần quầy ⇒ vẫn có mặt với số 0.
  const ba = [chup("a", { ncc: "ncc" }), chup("b"), chup("c", { ncc: "ncc" })];
  assert.deepEqual([...nhaCungCapCuaDon(phan(ba, { giamGiaHieuLuc: 150_000 }))], [["ncc", 400_000]], "giảm nằm gọn trong phần Tour Đảo");
  assert.deepEqual([...nhaCungCapCuaDon(phan(ba, { giamGiaHieuLuc: 250_000 }))], [["ncc", 350_000]], "phần dư 50.000 trừ vào quầy");
  assert.deepEqual([...nhaCungCapCuaDon(phan(ba, { giamGiaHieuLuc: 900_000 }))], [["ncc", 0]]);
  // Việc 15 (2026-11-23): phần quầy đọc nhà cung cấp mua lại TRONG bản chụp (`nguoiBanCuaDong`), không so với công ty chủ hôm nay ⇒ không cần đọc công ty chủ; vẫn khớp biên nhận
  // (cùng hàm). Trước đây «không đọc được công ty chủ ⇒ mọi dòng vào phần Tour Đảo».
  assert.deepEqual([...nhaCungCapCuaDon({ ...phan(ba), congTyChuId: null })], [["ncc", 400_000]], "không đọc được công ty chủ: phần quầy vẫn theo bản chụp, như biên nhận");
});

test("phanChuaThuNhaCungCap (đặc tả P4): trừ lần thu còn hiệu lực «thu cho» nhà cung cấp, kể cả lời khai đang chờ; bỏ lần thu đang bị thay", () => {
  const a = rc({ amount: 200_000, collectedForPartyId: "ncc" });
  const b = rc({ amount: 100_000, collectedForPartyId: CT });
  const c = rc({ amount: 50_000, collectedForPartyId: "ncc" });
  const cd = rc({ amount: 50_000, collectedForPartyId: "ncc", reversesId: c.id });
  const tra = rc({ amount: 30_000, collectedForPartyId: "ncc", kind: "CUSTOMER_REFUND" });
  assert.equal(phanChuaThuNhaCungCap({ tong: 600_000, ncc: "ncc", receipts: [a, b, c, cd, tra] }), 400_000);
  assert.equal(phanChuaThuNhaCungCap({ tong: 600_000, ncc: "ncc", receipts: [a, b], boQua: new Set([a.id]) }), 600_000, "lần thu đang bị thay không tính");
});

test("cumDoiChieu + lyDoChuaGiaoDuoc (ADR-0132 Hệ quả): câu nói khoản bên kia, có tên cho nội bộ, cụm chung cho Đối tác; chỉ «Công ty thu» ⇒ câu cũ", () => {
  assert.equal(cumDoiChieu({ collectorRole: "BOOKER", ten: "Đại Lý A", anTen: false }), "khách trả cho Đại Lý A");
  assert.equal(cumDoiChieu({ collectorRole: "SUPPLIER", ten: "i-resort", anTen: false }), "khách trả tại quầy i-resort");
  assert.equal(cumDoiChieu({ collectorRole: "BOOKER", ten: "Đại Lý A", anTen: true }), "khách trả cho bên đặt");
  assert.equal(cumDoiChieu({ collectorRole: "SUPPLIER", ten: "i-resort", anTen: true }), "khách trả tại quầy nhà cung cấp");
  const ct = cumDoiChieu({ collectorRole: "COMPANY", ten: null, anTen: false });
  const cu = lyDoChuaGiaoDuoc({ ...base, soKhoanDoiChieu: 1, so: du(1, 1) })!;
  assert.equal(lyDoChuaGiaoDuoc({ ...base, soKhoanDoiChieu: 1, cumDoiChieu: [ct], so: du(1, 1) })!.cau, cu.cau, "chỉ Công ty thu: giữ nguyên câu ADR-0120");
  const moi = lyDoChuaGiaoDuoc({ ...base, soKhoanDoiChieu: 2, cumDoiChieu: ["khách trả cho Đại Lý A", ct], so: du(1, 1) })!;
  assert.deepEqual([moi.ma, moi.aiXuLy], ["reconciling", "Kế toán"]);
  assert.equal(moi.cau, "Còn khoản khách trả cho Đại Lý A, chuyển khoản “Công ty thu” đang chờ Kế toán xác nhận — Kế toán xác nhận xong mới bấm Xác nhận đối tác đã trả đủ được.");
});

// ADR-0170 Đ2: tiền CHƯA về công ty của đơn do tài khoản giữ quyền Đối tác lập — tiêu chí là tình trạng của tiền, không phải ai ghi khoản.
test("soChuaVeCongTy (ADR-0170 Đ2): giữ hộ trên người lập, chờ xác nhận (tiền mặt, chuyển khoản, lời khai bên kia), tiền đã về, tiền của người khác", () => {
  const LAP = "doi-tac-lap";
  const KHAC = "nhan-vien-khac";
  const khoan = (id: string, role: ReceiptRow["collectorRole"], thu: string | null, amount = 600_000, them: Partial<ReceiptRow> = {}): ReceiptRow => ({ id, kind: "CUSTOMER_PAYMENT", amount, collectorRole: role, collectorPartyId: thu, reversesId: null, ...them });
  const giuHo = (id: string, receiptId: string, ben: string, amount = 600_000, them: Partial<LineRow> = {}): LineRow => ({ id, debtorPartyId: ben, creditorPartyId: CT, amount, kind: "HELD", orderId: "o1", receiptId, reversesLineId: null, ...them });
  const tinh = (receipts: ReceiptRow[], lines: LineRow[], doiChieu: { receiptId: string; kind: "DECLARED" | "CONFIRMED" }[] = []) =>
    soChuaVeCongTy({ receipts, lines, doiChieu, nguoiLapPartyId: LAP, phiaDoiTac: () => false, congTyId: CT });
  // «Tôi thu»: dòng giữ hộ trên người lập, chưa nộp.
  assert.deepEqual(tinh([khoan("a", "STAFF", LAP)], [giuHo("la", "a", LAP)]), { nguoiLapGiu: 600_000, choXacNhan: 0 });
  // Đã nộp đủ (dòng quyết toán trả nợ): về công ty.
  const nop = { id: "n1", debtorPartyId: CT, creditorPartyId: LAP, amount: 600_000, kind: "SETTLEMENT" as const, orderId: "o1", receiptId: null, reversesLineId: null };
  assert.deepEqual(tinh([khoan("a", "STAFF", LAP)], [giuHo("la", "a", LAP), nop]), { nguoiLapGiu: 0, choXacNhan: 0 });
  // «Công ty thu» tiền mặt: dòng giữ hộ trên người khai ⇒ chờ xác nhận, không đếm lần nữa ở phần giữ.
  assert.deepEqual(tinh([khoan("a", "COMPANY", CT)], [giuHo("la", "a", LAP)]), { nguoiLapGiu: 0, choXacNhan: 600_000 });
  // «Công ty thu» chuyển khoản: dấu DECLARED chưa CONFIRMED; có CONFIRMED thì về.
  assert.deepEqual(tinh([khoan("a", "COMPANY", CT)], [], [{ receiptId: "a", kind: "DECLARED" }]), { nguoiLapGiu: 0, choXacNhan: 600_000 });
  assert.deepEqual(tinh([khoan("a", "COMPANY", CT)], [], [{ receiptId: "a", kind: "DECLARED" }, { receiptId: "a", kind: "CONFIRMED" }]), { nguoiLapGiu: 0, choXacNhan: 0 });
  // Lời khai bên đặt, không dòng nợ.
  assert.deepEqual(tinh([khoan("a", "BOOKER", "dai-ly")], [], [{ receiptId: "a", kind: "DECLARED" }]), { nguoiLapGiu: 0, choXacNhan: 600_000 });
  // 250.000 «Tôi thu» + 350.000 «Công ty thu» tiền mặt: cả hai còn nợ ⇒ 250.000 giữ + 350.000 chờ, không cộng trùng.
  const hai = [khoan("t", "STAFF", LAP, 250_000), khoan("c", "COMPANY", CT, 350_000)];
  assert.deepEqual(tinh(hai, [giuHo("lt", "t", LAP, 250_000), giuHo("lc", "c", LAP, 350_000)]), { nguoiLapGiu: 250_000, choXacNhan: 350_000 });
  // Dòng giữ hộ 350.000 bị đảo: còn đúng 250.000.
  const dao = { ...giuHo("ld", "c", LAP, 350_000), id: "ld", reversesLineId: "lc" };
  const kq = tinh(hai, [giuHo("lt", "t", LAP, 250_000), giuHo("lc", "c", LAP, 350_000), { ...dao, debtorPartyId: CT, creditorPartyId: LAP }]);
  assert.equal(kq.nguoiLapGiu + kq.choXacNhan, 250_000);
  // Nợ còn lại chỉ đủ một khoản: không đếm hai lần (nộp 250.000 của tổng 600.000, còn 350.000 do khoản «Công ty thu» chiếm).
  const nopMotPhan = { ...nop, amount: 250_000 };
  const chung = tinh(hai, [giuHo("lt", "t", LAP, 250_000), giuHo("lc", "c", LAP, 350_000), nopMotPhan]);
  assert.equal(chung.nguoiLapGiu + chung.choXacNhan, 350_000, "tổng hai phần không vượt số nợ thật");
  // Kế toán ghi «Công ty thu»: không dòng, không dấu ⇒ đã về.
  assert.deepEqual(tinh([khoan("a", "COMPANY", CT)], []), { nguoiLapGiu: 0, choXacNhan: 0 });
  // «Tôi thu» của nhân viên khác (người thu khác người lập): tin nhân viên, tính là đã về.
  assert.deepEqual(tinh([khoan("a", "STAFF", KHAC)], [giuHo("la", "a", KHAC)]), { nguoiLapGiu: 0, choXacNhan: 0 });
  // Khoản đã bị đảo thì không tính.
  assert.deepEqual(tinh([khoan("a", "STAFF", LAP), khoan("b", "STAFF", LAP, 600_000, { reversesId: "a" })], [giuHo("la", "a", LAP)]), { nguoiLapGiu: 0, choXacNhan: 0 });
  // Vòng sửa 1: hai khoản do HAI người khác nhau cầm không bị lẫn: khai 100.000 do X cầm + «Tôi thu» 200.000 do người lập giữ ⇒ chưa về thật là 300.000.
  const X = "nguoi-khac";
  const haiNguoi = [khoan("k", "STAFF", X, 100_000), khoan("t", "STAFF", LAP, 200_000)];
  const noHaiNguoi = [giuHo("lk", "k", X, 100_000), giuHo("lt", "t", LAP, 200_000)];
  const khaiX = [{ receiptId: "k", collectorPartyId: X, soTien: 100_000 }];
  assert.deepEqual(soChuaVeCongTy({ receipts: haiNguoi, lines: noHaiNguoi, doiChieu: [], nguoiLapPartyId: LAP, phiaDoiTac: () => false, congTyId: CT, khaiThem: khaiX }), { nguoiLapGiu: 300_000, choXacNhan: 0 });
  // Cùng một người: khai 100.000 + «Tôi thu» 200.000, nợ 300.000 ⇒ 300.000, không thành 400.000 (khoản khai đã nằm trong danh sách khoản của người lập).
  const mot = [khoan("k", "STAFF", LAP, 100_000), khoan("t", "STAFF", LAP, 200_000)];
  const noMot = [giuHo("lk", "k", LAP, 100_000), giuHo("lt", "t", LAP, 200_000)];
  assert.deepEqual(soChuaVeCongTy({ receipts: mot, lines: noMot, doiChieu: [], nguoiLapPartyId: LAP, phiaDoiTac: () => false, congTyId: CT, khaiThem: [{ receiptId: "k", collectorPartyId: LAP, soTien: 100_000 }] }), { nguoiLapGiu: 300_000, choXacNhan: 0 });
  // Ca 250.000 «Tôi thu» + 350.000 «Công ty thu» vẫn đúng khi có khoản khai kèm theo.
  assert.deepEqual(soChuaVeCongTy({ receipts: hai, lines: [giuHo("lt", "t", LAP, 250_000), giuHo("lc", "c", LAP, 350_000)], doiChieu: [], nguoiLapPartyId: LAP, phiaDoiTac: () => false, congTyId: CT, khaiThem: [{ receiptId: "t", collectorPartyId: LAP, soTien: 100_000 }] }), { nguoiLapGiu: 250_000, choXacNhan: 350_000 });
});

// Bản vá L1 (24/12/2026): người của tổ chức đối tác ghi «Tôi thu» ⇒ khoản vai STAFF, người cầm khác «người lập» (= bên đặt là hồ sơ tổ chức). Trước bản vá hàm miễn khoản đó
// như tiền nhân viên Tour Đảo cầm hộ ⇒ tổ chức tự xoá nợ (trái ADR-0182 Đ1 mục 6, ADR-0170 Đ2 mục 2). Nay nơi gọi đưa `phiaDoiTac`: người trong tập không được miễn.
test("soChuaVeCongTy (bản vá L1): tiền người PHÍA ĐỐI TÁC cầm vai nhân viên không được miễn — chỉ về Công ty theo số họ đã nộp; nhân viên Tour Đảo vẫn được tin như cũ", () => {
  const TO_CHUC = "to-chuc-ben-dat";
  const QUAN_LY = "nguoi-quan-ly";
  const HDV = "huong-dan-vien";
  const khoan = (id: string, role: ReceiptRow["collectorRole"], thu: string | null, amount: number): ReceiptRow => ({ id, kind: "CUSTOMER_PAYMENT", amount, collectorRole: role, collectorPartyId: thu, reversesId: null });
  const giuHo = (id: string, receiptId: string, ben: string, amount: number): LineRow => ({ id, debtorPartyId: ben, creditorPartyId: CT, amount, kind: "HELD", orderId: "o1", receiptId, reversesLineId: null });
  const nop = (id: string, ben: string, amount: number): LineRow => ({ id, debtorPartyId: CT, creditorPartyId: ben, amount, kind: "SETTLEMENT", orderId: "o1", receiptId: null, reversesLineId: null });
  const tinh = (receipts: ReceiptRow[], lines: LineRow[], phia: string[]) => soChuaVeCongTy({ receipts, lines, doiChieu: [], nguoiLapPartyId: TO_CHUC, phiaDoiTac: (p) => phia.includes(p), congTyId: CT });
  const toiThu = [khoan("a", "STAFF", QUAN_LY, 1_050_000)];
  // Người quản lý của tổ chức tự ghi «Tôi thu» 1.050.000, chưa nộp gì: cả khoản CHƯA về Công ty.
  assert.deepEqual(tinh(toiThu, [giuHo("la", "a", QUAN_LY, 1_050_000)], [QUAN_LY]), { nguoiLapGiu: 1_050_000, choXacNhan: 0 });
  // Nộp dần: phần chưa về giảm đúng theo số đã nộp (số dư thật trên sổ của CHÍNH người cầm).
  assert.deepEqual(tinh(toiThu, [giuHo("la", "a", QUAN_LY, 1_050_000), nop("n", QUAN_LY, 997_500)], [QUAN_LY]), { nguoiLapGiu: 52_500, choXacNhan: 0 });
  assert.deepEqual(tinh(toiThu, [giuHo("la", "a", QUAN_LY, 1_050_000), nop("n", QUAN_LY, 1_050_000)], [QUAN_LY]), { nguoiLapGiu: 0, choXacNhan: 0 });
  // Khoản không có dòng giữ hộ (dữ liệu lạ): người cầm = người thu của khoản, vẫn không được miễn; sổ không nói họ nợ ⇒ 0 (theo số dư thật, như luật cũ với người lập).
  assert.deepEqual(tinh(toiThu, [], [QUAN_LY]), { nguoiLapGiu: 0, choXacNhan: 0 });
  // CÙNG khoản, CÙNG dòng, nhưng người cầm KHÔNG thuộc phía đối tác (hướng dẫn viên Tour Đảo): tin nhân viên, đã về — luật cũ giữ nguyên.
  assert.deepEqual(tinh([khoan("a", "STAFF", HDV, 1_050_000)], [giuHo("la", "a", HDV, 1_050_000)], [QUAN_LY]), { nguoiLapGiu: 0, choXacNhan: 0 });
  assert.deepEqual(tinh(toiThu, [giuHo("la", "a", QUAN_LY, 1_050_000)], []), { nguoiLapGiu: 0, choXacNhan: 0 }); // không ai phía đối tác = hành vi trước bản vá
  // Vị từ xét theo TỪNG khoản thu (vế liên kết tổ chức tính theo ngày ghi khoản đó): cùng một người, khoản «q1» ghi lúc còn là người của tổ chức, khoản «q2» ghi sau khi đã rời.
  const haiKhoan = [khoan("q1", "STAFF", QUAN_LY, 600_000), khoan("q2", "STAFF", QUAN_LY, 450_000)];
  const dongHaiKhoan = [giuHo("l1", "q1", QUAN_LY, 600_000), giuHo("l2", "q2", QUAN_LY, 450_000)];
  assert.deepEqual(soChuaVeCongTy({ receipts: haiKhoan, lines: dongHaiKhoan, doiChieu: [], nguoiLapPartyId: TO_CHUC, phiaDoiTac: (p, id) => p === QUAN_LY && id === "q1", congTyId: CT }), { nguoiLapGiu: 600_000, choXacNhan: 0 });
  // Hai người cầm trên một đơn: hướng dẫn viên 400.000 (đã về) + người quản lý 650.000 (chưa về) ⇒ đúng 650.000.
  const hai = [khoan("h", "STAFF", HDV, 400_000), khoan("q", "STAFF", QUAN_LY, 650_000)];
  assert.deepEqual(tinh(hai, [giuHo("lh", "h", HDV, 400_000), giuHo("lq", "q", QUAN_LY, 650_000)], [QUAN_LY]), { nguoiLapGiu: 650_000, choXacNhan: 0 });
  // Kế toán ghi «Công ty thu» trên cùng đơn: không dòng, không dấu ⇒ đã về, tập phía đối tác không đụng tới.
  assert.deepEqual(tinh([khoan("c", "COMPANY", CT, 1_050_000)], [], [QUAN_LY]), { nguoiLapGiu: 0, choXacNhan: 0 });
});

test("phiaDoiTacDangGiu (bản vá L1, trần khoản nộp): tính TRỰC TIẾP số người phía đối tác (không phải bên đặt) còn giữ — «Tôi thu», cọc họ khai, «Công ty thu» tiền mặt họ khai đã rời diện chờ; không tính khoản còn chờ, không tính bên đặt, không tính nhân viên Tour Đảo", () => {
  const TO_CHUC = "to-chuc-ben-dat";
  const QUAN_LY = "nguoi-quan-ly";
  const HDV = "huong-dan-vien";
  const khoan = (id: string, role: ReceiptRow["collectorRole"], thu: string | null, amount: number): ReceiptRow => ({ id, kind: "CUSTOMER_PAYMENT", amount, collectorRole: role, collectorPartyId: thu, reversesId: null });
  const giuHo = (id: string, receiptId: string, ben: string, amount: number): LineRow => ({ id, debtorPartyId: ben, creditorPartyId: CT, amount, kind: "HELD", orderId: "o1", receiptId, reversesLineId: null });
  const nop = (id: string, ben: string, amount: number): LineRow => ({ id, debtorPartyId: CT, creditorPartyId: ben, amount, kind: "SETTLEMENT", orderId: "o1", receiptId: null, reversesLineId: null });
  const tinh = (receipts: ReceiptRow[], lines: LineRow[], khaiThem?: { receiptId: string; collectorPartyId: string | null; soTien: number }[]) =>
    phiaDoiTacDangGiu({ receipts, lines, doiChieu: [], nguoiLapPartyId: TO_CHUC, phiaDoiTac: (p) => p === QUAN_LY, congTyId: CT, khaiThem });
  // «Tôi thu» của người quản lý: còn giữ bao nhiêu tính bấy nhiêu.
  const toiThu = [khoan("a", "STAFF", QUAN_LY, 1_050_000)];
  assert.equal(tinh(toiThu, [giuHo("la", "a", QUAN_LY, 1_050_000)]), 1_050_000);
  assert.equal(tinh(toiThu, [giuHo("la", "a", QUAN_LY, 1_050_000), nop("n", QUAN_LY, 997_500)]), 52_500);
  assert.equal(tinh(toiThu, [giuHo("la", "a", QUAN_LY, 1_050_000), nop("n", QUAN_LY, 1_050_000)]), 0);
  // Cọc do người quản lý khai lúc lập đơn (khoản khai): hàm `soChuaVeCongTy` tính khoản này dù có vị từ hay không, nên lấy hiệu hai lượt thì ra 0 — ở đây phải ra đủ.
  const coc = [khoan("k", "STAFF", QUAN_LY, 1_050_000)];
  const khai = [{ receiptId: "k", collectorPartyId: QUAN_LY, soTien: 1_050_000 }];
  assert.equal(tinh(coc, [giuHo("lk", "k", QUAN_LY, 1_050_000)], khai), 1_050_000);
  const vao = { receipts: coc, lines: [giuHo("lk", "k", QUAN_LY, 1_050_000)], doiChieu: [], nguoiLapPartyId: TO_CHUC, congTyId: CT, khaiThem: khai };
  assert.equal(soChuaVeCongTy({ ...vao, phiaDoiTac: (p) => p === QUAN_LY }).nguoiLapGiu - soChuaVeCongTy({ ...vao, phiaDoiTac: () => false }).nguoiLapGiu, 0, "chống bài rỗng: hiệu hai lượt đúng là 0 ở ca này");
  // «Công ty thu» tiền mặt do người quản lý khai: còn chờ Kế toán ⇒ 0 (trần đã trừ riêng phần chờ, không trừ trùng); nộp một phần ⇒ khoản rời diện chờ, phần còn giữ phải hiện ra.
  const congTyThu = [khoan("c", "COMPANY", CT, 1_050_000)];
  assert.equal(tinh(congTyThu, [giuHo("lc", "c", QUAN_LY, 1_050_000)]), 0);
  assert.equal(soChuaVeCongTy({ receipts: congTyThu, lines: [giuHo("lc", "c", QUAN_LY, 1_050_000)], doiChieu: [], nguoiLapPartyId: TO_CHUC, phiaDoiTac: (p) => p === QUAN_LY, congTyId: CT }).choXacNhan, 1_050_000);
  assert.equal(tinh(congTyThu, [giuHo("lc", "c", QUAN_LY, 1_050_000), nop("n", QUAN_LY, 1_000)]), 1_049_000);
  // Bên đặt tự giữ (vai bên đặt): KHÔNG tính — khoản nộp của bên đặt tất toán được chính phần đó. Hướng dẫn viên Tour Đảo: không phải phía đối tác.
  assert.equal(tinh([khoan("b", "BOOKER", TO_CHUC, 1_050_000)], [giuHo("lb", "b", TO_CHUC, 1_050_000)]), 0);
  assert.equal(tinh([khoan("h", "STAFF", HDV, 1_050_000)], [giuHo("lh", "h", HDV, 1_050_000)]), 0);
  // Lẫn: bên đặt giữ 550.000, người quản lý giữ 500.000 ⇒ chỉ 500.000.
  assert.equal(tinh([khoan("b", "BOOKER", TO_CHUC, 550_000), khoan("q", "STAFF", QUAN_LY, 500_000)], [giuHo("lb", "b", TO_CHUC, 550_000), giuHo("lq", "q", QUAN_LY, 500_000)]), 500_000);
  // Đơn không có ai phía đối tác: luôn 0.
  assert.equal(phiaDoiTacDangGiu({ receipts: toiThu, lines: [giuHo("la", "a", QUAN_LY, 1_050_000)], doiChieu: [], nguoiLapPartyId: TO_CHUC, phiaDoiTac: () => false, congTyId: CT }), 0);
});

test("mocGhiGoc (bản vá L1): lần chuỗi «Sửa khoản thu đã ghi» và «chuyển tiền sang đơn mới» về khoản gốc — lấy mốc ghi sớm nhất; không có mắt xích thì giữ mốc của chính khoản", () => {
  const k = (id: string, createdAt: string, them: Partial<Parameters<typeof mocGhiGoc>[0][number]> = {}) =>
    ({ id, orderId: "A", kind: "CUSTOMER_PAYMENT" as const, collectorPartyId: "p", reversesId: null, replacementId: null, transferOfId: null, createdAt, ...them });
  const D = (n: number) => `2026-12-${String(n).padStart(2, "0")}T03:00:00.000Z`;
  // Không mắt xích nào.
  assert.deepEqual([...mocGhiGoc([k("a", D(1)), k("b", D(2))])], [["a", D(1)], ["b", D(2)]]);
  // Sửa một lần: «a» (ngày 1) bị đảo trong lô M1, «b» (ngày 5) là khoản mới của lô ⇒ b lấy mốc của a. Dòng đảo giữ mốc của chính nó.
  const mot = [k("a", D(1)), k("a-dao", D(5), { reversesId: "a", replacementId: "M1" }), k("b", D(5), { replacementId: "M1" })];
  assert.equal(mocGhiGoc(mot).get("b"), D(1));
  assert.equal(mocGhiGoc(mot).get("a"), D(1));
  // Sửa hai lần liên tiếp: c (ngày 9) thay b (ngày 5) thay a (ngày 1) ⇒ c lấy mốc ngày 1.
  const hai = [...mot, k("b-dao", D(9), { reversesId: "b", replacementId: "M2" }), k("c", D(9), { replacementId: "M2", collectorPartyId: "q" })];
  assert.equal(mocGhiGoc(hai).get("c"), D(1), "đổi người thu khi sửa vẫn lần về khoản gốc");
  // Một lô thay HAI khoản cũ (ngày 2 và ngày 4) bằng một khoản mới ⇒ mốc sớm nhất.
  const gop = [k("x", D(2)), k("y", D(4)), k("x-dao", D(7), { reversesId: "x", replacementId: "M" }), k("y-dao", D(7), { reversesId: "y", replacementId: "M" }), k("z", D(7), { replacementId: "M" })];
  assert.equal(mocGhiGoc(gop).get("z"), D(2));
  // Chuyển từ đơn huỷ A sang đơn B: khoản ở B trỏ «nửa chi» ở A; gốc = khoản khách trả của A do CHÍNH người đó thu (không lấy khoản của người khác).
  const chuyen = [
    k("a-nguoi-khac", D(1), { collectorPartyId: "nguoi-khac" }), k("a-goc", D(3)), k("a-chi", D(10), { kind: "CUSTOMER_REFUND" }),
    k("b-thu", D(10), { orderId: "B", transferOfId: "a-chi" }),
  ];
  assert.equal(mocGhiGoc(chuyen).get("b-thu"), D(3));
  // Chuyển hai lần (A → B → C) và có sửa ở đơn nguồn: lần qua mọi mắt.
  const xa = [...mot.map((r) => ({ ...r })), k("a-chi", D(10), { kind: "CUSTOMER_REFUND" }), k("b-thu", D(10), { orderId: "B", transferOfId: "a-chi" }),
    k("b-chi", D(12), { orderId: "B", kind: "CUSTOMER_REFUND" }), k("c-thu", D(12), { orderId: "C", transferOfId: "b-chi" })];
  assert.equal(mocGhiGoc(xa).get("c-thu"), D(1));
  // Không đọc được đơn nguồn (thiếu dòng «nửa chi») ⇒ giữ mốc của chính khoản; dữ liệu vòng (không có thật) không treo.
  assert.equal(mocGhiGoc([k("b-thu", D(10), { orderId: "B", transferOfId: "khong-co" })]).get("b-thu"), D(10));
  const vong = [k("v1", D(5), { replacementId: "V" }), k("v1-dao", D(5), { reversesId: "v1", replacementId: "V" })];
  assert.equal(mocGhiGoc(vong).get("v1"), D(5));
  // Lượt soát 3: khoản gốc tìm theo NGƯỜI CẦM. «Công ty thu» tiền mặt ở đơn huỷ ghi người thu là Công ty («cong-ty») nhưng dòng giữ hộ nằm trên người khai «p» ⇒ vẫn là khoản gốc của
  // lệnh chuyển do «p» cầm; khoản Công ty thật sự thu (không dòng giữ hộ, người cầm = người thu = Công ty) thì không.
  const congTyThu = (cam: string | null) => [
    k("a-cty", D(3), { collectorPartyId: "cong-ty", nguoiCamPartyId: cam }), k("a-chi", D(10), { kind: "CUSTOMER_REFUND" }), k("b-thu", D(10), { orderId: "B", transferOfId: "a-chi" }),
  ];
  assert.equal(mocGhiGoc(congTyThu("p")).get("b-thu"), D(3), "người cầm là người khai: lần được về khoản gốc");
  assert.equal(mocGhiGoc(congTyThu(null)).get("b-thu"), D(10), "không dòng giữ hộ ⇒ người cầm là người thu (Công ty): không phải khoản của người chuyển");
  // Chuỗi chuyển chín mắt (mười đơn): hàm thuần lần tới gốc, không có ngưỡng số mắt.
  const dai = [k("goc", D(1), { orderId: "D0" })];
  for (let i = 1; i <= 9; i++) dai.push(k(`chi-${i}`, D(10 + i), { orderId: `D${i - 1}`, kind: "CUSTOMER_REFUND" }), k(`thu-${i}`, D(10 + i), { orderId: `D${i}`, transferOfId: `chi-${i}` }));
  assert.equal(mocGhiGoc(dai).get("thu-9"), D(1));
});

test("coLienKetHieuLuc (bản vá L1, vế liên kết tổ chức): còn hiệu lực vào ngày ghi khoản thu — hai đầu đều tính; đóng trước ngày ghi hoặc bắt đầu sau ngày ghi thì không", () => {
  const lk = [{ personPartyId: "a", tuNgay: "2026-10-01", denNgay: "2026-10-31" }, { personPartyId: "a", tuNgay: "2026-12-01", denNgay: null }, { personPartyId: "b", tuNgay: "2026-11-15", denNgay: null }];
  const co = (nguoi: string, ngay: string) => coLienKetHieuLuc(lk, nguoi, ngay);
  assert.deepEqual(["2026-09-30", "2026-10-01", "2026-10-15", "2026-10-31", "2026-11-01", "2026-11-30", "2026-12-01", "2027-06-01"].map((n) => co("a", n)), [false, true, true, true, false, false, true, true]);
  assert.deepEqual(["2026-11-14", "2026-11-15"].map((n) => co("b", n)), [false, true]);
  assert.equal(co("c", "2026-12-01"), false, "người không có liên kết");
  assert.equal(coLienKetHieuLuc([], "a", "2026-12-01"), false);
});

// ADR-0170 Đ2, sửa sau người kiểm độc lập: vé chỉ mở khi phần tiền chưa về công ty thật bằng 0. Khoản «Công ty thu» có dòng giữ hộ rời diện chờ xác nhận ngay khi nộp MỘT PHẦN,
// và người thu của nó là Công ty (không phải người lập) nên từng rơi lọt cả hai phần: phải trừ theo số dư giữ hộ thực của người đang cầm.
test("soChuaVeCongTy: nộp một phần khoản «Công ty thu» có dòng giữ hộ vẫn còn chưa về công ty (không rơi lọt)", () => {
  const LAP = "doi-tac-lap";
  const khoan = (id: string, role: ReceiptRow["collectorRole"], thu: string | null, amount: number): ReceiptRow => ({ id, kind: "CUSTOMER_PAYMENT", amount, collectorRole: role, collectorPartyId: thu, reversesId: null });
  const giuHo = (id: string, receiptId: string, ben: string, amount: number): LineRow => ({ id, debtorPartyId: ben, creditorPartyId: CT, amount, kind: "HELD", orderId: "o1", receiptId, reversesLineId: null });
  const nop = (id: string, ben: string, amount: number): LineRow => ({ id, debtorPartyId: CT, creditorPartyId: ben, amount, kind: "SETTLEMENT", orderId: "o1", receiptId: null, reversesLineId: null });
  const tinh = (receipts: ReceiptRow[], lines: LineRow[]) => soChuaVeCongTy({ receipts, lines, doiChieu: [], nguoiLapPartyId: LAP, phiaDoiTac: () => false, congTyId: CT });
  const tong = (r: { nguoiLapGiu: number; choXacNhan: number }) => r.nguoiLapGiu + r.choXacNhan;
  const a = [khoan("a", "COMPANY", CT, 1_000_000)];
  assert.equal(tong(tinh(a, [giuHo("l1", "a", LAP, 1_000_000)])), 1_000_000, "chưa nộp: chờ xác nhận");
  for (const da of [1_000, 500_000, 999_999]) assert.equal(tong(tinh(a, [giuHo("l1", "a", LAP, 1_000_000), nop("n", LAP, da)])), 1_000_000 - da, `nộp ${da}`);
  assert.equal(tong(tinh(a, [giuHo("l1", "a", LAP, 1_000_000), nop("n", LAP, 1_000_000)])), 0, "nộp đủ");
  // Hai khoản 900.000 + 100.000: nộp 900.001 thì cả hai rời diện chờ nhưng vẫn còn 99.999.
  const hai = [khoan("a", "COMPANY", CT, 900_000), khoan("b", "COMPANY", CT, 100_000)];
  const dHai = [giuHo("l1", "a", LAP, 900_000), giuHo("l2", "b", LAP, 100_000)];
  assert.equal(tong(tinh(hai, [...dHai, nop("n", LAP, 900_001)])), 99_999);
  assert.equal(tong(tinh(hai, [...dHai, nop("n", LAP, 1_000_000)])), 0);
  // Nộp 500.000: khoản 100.000 còn chờ, khoản 900.000 rời diện chờ: tổng vẫn đúng 500.000, không cộng trùng.
  assert.equal(tong(tinh(hai, [...dHai, nop("n", LAP, 500_000)])), 500_000);
  // Người giữ là Quản trị (khoản «Công ty thu» tiền mặt do Quản trị ghi): nộp một phần cho Quản trị vẫn khoá.
  const ADMIN = "quan-tri";
  assert.equal(tong(tinh(a, [giuHo("l1", "a", ADMIN, 1_000_000), nop("n", ADMIN, 1_000)])), 999_000);
  assert.equal(tong(tinh(a, [giuHo("l1", "a", ADMIN, 1_000_000), nop("n", ADMIN, 1_000_000)])), 0);
  // Ca đại lý khác: «Bên kia đã nhận» chuyển nợ sang bên đặt KHÁC người lập ⇒ tiền ở đại lý đó, chưa về công ty tới khi họ nộp.
  const DL = "dai-ly-khac";
  const b = [khoan("a", "BOOKER", DL, 600_000)];
  assert.deepEqual(tinh(b, [giuHo("l1", "a", DL, 600_000)]), { nguoiLapGiu: 600_000, choXacNhan: 0 });
  assert.deepEqual(tinh(b, [giuHo("l1", "a", DL, 600_000), nop("n", DL, 600_000)]), { nguoiLapGiu: 0, choXacNhan: 0 });
  // Nhân viên cầm hộ (vai STAFF, khác người lập): vẫn tính là đã về, có chủ ý (ADR-0170 Đ2 mục 2).
  assert.deepEqual(tinh([khoan("a", "STAFF", "nhan-vien", 600_000)], [giuHo("l1", "a", "nhan-vien", 600_000)]), { nguoiLapGiu: 0, choXacNhan: 0 });
  // Số trả về không vượt tổng đã khai.
  const r = tinh(hai, [...dHai, nop("n", LAP, 1_000)]);
  assert.ok(tong(r) <= 1_000_000);
});


// ADR-0281 Đ1 (chủ duyệt 22/12/2026 «Duyệt 0281») — «khoản nộp trước chờ chốt» của MỘT cặp (đơn, đối tác): min(tổng dòng nộp mang dấu của bên đã nộp, số công ty đang nợ bên đó
// ở đơn theo sổ); chỉ khi đơn chưa huỷ và chưa qua bước «Đối tác đã trả đủ». Không trừ phần đã huỷ bằng điều chỉnh, tính theo bên đã nộp chứ không theo bên đặt hiện tại (cố ý).
test("ADR-0281 Đ1: khoản nộp trước chờ chốt — bảng ca của tiêu chí 1, 3, 4, 5, 8, đã qua bước, Thùng rác, không dòng mang dấu", async () => {
  const { nopTruocChoChot } = await import("./rules.ts");
  const CT = "pty-cong-ty", DL = "pty-dai-ly", DL2 = "pty-dai-ly-moi", HDV = "pty-hdv";
  const nop = (ben: string, amount: number, dau = true) => ({ debtorPartyId: CT, creditorPartyId: ben, amount, agentDebtBasis: dau }); // dòng nộp: công ty → bên nộp
  const giu = (ben: string, amount: number) => ({ debtorPartyId: ben, creditorPartyId: CT, amount }); // bên đó đang giữ tiền khách
  const ctNo = (ben: string, amount: number) => ({ debtorPartyId: CT, creditorPartyId: ben, amount }); // công ty nợ thật (vd hoàn khách bên đó trả)
  const tinh = (lines: Parameters<typeof nopTruocChoChot>[0]["lines"], ben = DL, tt: { daHuy?: boolean; daQuaBuoc?: boolean } = {}) =>
    nopTruocChoChot({ lines, ben, congTyId: CT, daHuy: tt.daHuy ?? false, daQuaBuoc: tt.daQuaBuoc ?? false });
  // Tiêu chí 1: nợ 250.000, không giữ tiền khách, nộp 250.000 mang dấu, chưa qua bước ⇒ cả 250.000 là nộp trước.
  assert.equal(tinh([nop(DL, 250_000)]), 250_000);
  // Tiêu chí 3: đơn đã huỷ ⇒ 0 (công ty nợ thật, trả được).
  assert.equal(tinh([nop(DL, 250_000)], DL, { daHuy: true }), 0);
  // Đã qua bước ⇒ 0 (phần công ty còn nợ lúc đó là nợ thật).
  assert.equal(tinh([nop(DL, 250_000)], DL, { daQuaBuoc: true }), 0);
  // Tiêu chí 4: thêm 100.000 công ty nợ thật (sổ ghi công ty nợ 350.000) ⇒ nộp trước vẫn 250.000 (trần trả còn 100.000).
  assert.equal(tinh([nop(DL, 250_000), ctNo(DL, 100_000)]), 250_000);
  // Tiêu chí 5: đang giữ 100.000 tiền khách ở chính đơn, nộp 250.000 mang dấu (sổ ghi công ty nợ 150.000) ⇒ 150.000.
  assert.equal(tinh([giu(DL, 100_000), nop(DL, 250_000)]), 150_000);
  // Giữ nhiều hơn số đã nộp ⇒ sổ không ghi công ty nợ ⇒ 0.
  assert.equal(tinh([giu(DL, 300_000), nop(DL, 250_000)]), 0);
  // Tiêu chí 8: đổi bên đặt sau khi bên cũ đã nộp — tính theo BÊN ĐÃ NỘP: bên cũ vẫn 250.000, bên mới (không dòng mang dấu) 0.
  assert.equal(tinh([nop(DL, 250_000), giu(DL2, 500_000)], DL), 250_000);
  assert.equal(tinh([nop(DL, 250_000), giu(DL2, 500_000)], DL2), 0);
  // Không trừ phần đã huỷ bằng điều chỉnh: dòng «trả» chiều ngược 250.000 làm sổ về 0 ⇒ min(250.000, 0) = 0; huỷ một phần 100.000 ⇒ min(250.000, 150.000).
  assert.equal(tinh([nop(DL, 250_000), giu(DL, 250_000)]), 0);
  assert.equal(tinh([nop(DL, 250_000), { debtorPartyId: DL, creditorPartyId: CT, amount: 100_000 }]), 150_000);
  // Không có dòng mang dấu ⇒ 0, dù sổ ghi công ty nợ (hướng dẫn viên, hai nhóm Đ1 mục 9 của ADR-0280, đơn không phải của đối tác).
  assert.equal(tinh([nop(HDV, 250_000, false)], HDV), 0);
  assert.equal(tinh([ctNo(DL, 250_000)]), 0);
  assert.equal(tinh([]), 0);
  // Dòng mang dấu của bên KHÁC và dòng không chạm công ty không lẫn vào.
  assert.equal(tinh([nop(DL2, 250_000), { debtorPartyId: DL, creditorPartyId: HDV, amount: 999 }]), 0);
  // Đơn trong Thùng rác không có luật riêng: hàm không nhận cờ «đã xoá», tính như đơn thường (đơn chưa huỷ, chưa qua bước).
  assert.equal(nopTruocChoChot.length, 1);
});

// Bổ sung sau kiểm độc lập (22/12/2026, phát hiện Nhẹ 3): khoản phân định và phí đưa đón CÙNG đơn với khoản nộp trước — hàm Đ1 và phép cộng của trang chi tiết phải khớp nhau.
test("ADR-0281 Đ1, Đ3: khoản phân định 100.000 ₫ và phí đưa đón công ty nợ 30.000 ₫ cùng đơn với khoản nộp mang dấu 250.000 ₫ ⇒ nộp trước 180.000 ₫, các nhóm cộng ra đúng số dư sổ, lệnh «trả» 1 ₫ bị chặn", async () => {
  const { nopTruocTheoDon, nhomDonCuaBen, kiemQuyetToan, soDuCap, MA_TRA_KHOAN_NOP_TRUOC } = await import("./rules.ts");
  const CT = "pty-cong-ty", DL = "pty-dai-ly", DON = "don-1";
  const dong = [
    { orderId: DON, maDon: "TD-1", ngay: "2026-12-22", debtorPartyId: DL, creditorPartyId: CT, amount: 100_000, kind: "ATTRIBUTION" as const },
    { orderId: DON, maDon: "TD-1", ngay: "2026-12-22", debtorPartyId: CT, creditorPartyId: DL, amount: 250_000, kind: "SETTLEMENT" as const, agentDebtBasis: true },
    { orderId: DON, maDon: "TD-1", ngay: "2026-12-22", debtorPartyId: CT, creditorPartyId: DL, amount: 30_000, kind: "PHI_DUA_DON" as const },
  ];
  const soDu = soDuCap(dong, DL, CT);
  assert.equal(soDu, -180_000, "sổ ghi công ty nợ 180.000 ₫ ở đơn");
  const theoDon = nopTruocTheoDon(dong, DL, CT, () => ({ daHuy: false, daQuaBuoc: false }));
  assert.deepEqual([...theoDon], [[DON, 180_000]], "min(250.000 mang dấu, 180.000 công ty nợ theo sổ) — cả phần phí cũng bị giữ lại (sai về phía giữ, ADR-0281 «Hệ quả»)");
  const n = nhomDonCuaBen(dong, DL, CT, theoDon);
  assert.deepEqual([n.x, n.y, n.z, n.w, n.x - n.y + n.z - n.w], [0, 0, 0, 180_000, soDu], "cộng các nhóm = số dư sổ ⇒ cờ «lệch» bằng 0");
  assert.deepEqual(kiemQuyetToan({ chieu: "tra", soDu, soTien: 1, maDon: "TD-1", nopTruoc: 180_000 }), { ok: false, ma: MA_TRA_KHOAN_NOP_TRUOC, cau: "Đơn TD-1: 180.000 ₫ là tiền đối tác nộp trước, chưa phải tiền công ty nợ. Muốn trả lại trước khi đơn qua bước «Đối tác đã trả đủ» thì tạo yêu cầu điều chỉnh." });
  // Đơn đã qua bước ⇒ không còn khoản nộp trước, cả 180.000 ₫ là công ty nợ thật.
  assert.equal(nopTruocTheoDon(dong, DL, CT, () => ({ daHuy: false, daQuaBuoc: true })).size, 0);
  assert.deepEqual(nhomDonCuaBen(dong, DL, CT).y, 180_000);
});

test("tienMatTheoThuCho (ADR-0284 Đ5, số «M»): chỉ TIỀN MẶT do Công ty, nhân viên thu; gồm khoản chờ; kèm phần trả đường khác và phần đã trả lại khách; bỏ khoản đã huỷ, chuyển khoản, tiền tại quầy, tiền bên đặt; tách theo «thu cho ai»", () => {
  const m = (p: Partial<ReceiptRow> & { amount: number }, method = "CASH") => ({ ...rc(p), collectedForPartyId: CT, ...p, method });
  const [a, cho, huy] = [m({ amount: 300_000 }), m({ amount: 50_000 }), m({ amount: 7_000 })];
  const ds = [
    a, cho, huy, m({ amount: 7_000, reversesId: huy.id }),
    m({ amount: 20_000, collectorRole: "COMPANY", collectorPartyId: CT }), m({ amount: 100_000, kind: "CUSTOMER_REFUND" }),
    m({ amount: 11_000 }, "BANK_TRANSFER"), m({ amount: 13_000, collectorRole: "SUPPLIER", collectorPartyId: "ncc" }), m({ amount: 17_000, collectorRole: "BOOKER" }),
    m({ amount: 40_000, collectedForPartyId: "ncc" }), m({ amount: 1_000, collectedForPartyId: null }),
  ];
  assert.deepEqual([...tienMatTheoThuCho(ds, new Set([cho.id]))], [[CT, { mat: 370_000, cho: 50_000, khac: 11_000, hoan: 100_000 }], ["ncc", { mat: 40_000, cho: 0, khac: 0, hoan: 0 }], ["", { mat: 1_000, cho: 0, khac: 0, hoan: 0 }]]);
});

test("tienMatTheoThuCho: trả lại khách bằng hình thức nào cũng trừ, vì khách không còn đưa số đó cho Tour Đảo nữa; người trả là quầy (có khoản khách trả tại quầy ở đơn) thì không trừ", () => {
  const m = (p: Partial<ReceiptRow> & { amount: number }, method = "CASH") => ({ ...rc(p), collectedForPartyId: CT, ...p, method });
  for (const hinhThuc of ["CASH", "BANK_TRANSFER", "OTHER"]) {
    const hoan = m({ amount: 550_000, kind: "CUSTOMER_REFUND", collectorRole: "COMPANY", collectorPartyId: CT }, hinhThuc);
    assert.deepEqual(tienMatTheoThuCho([m({ amount: 550_000 }), hoan], new Set()).get(CT), { mat: 550_000, cho: 0, khac: 0, hoan: 550_000 }, hinhThuc);
  }
  const quay = m({ amount: 1_000_000, collectorRole: "SUPPLIER", collectorPartyId: "ncc", collectedForPartyId: "ncc" }, "OTHER");
  // Người trả không phải Công ty thì sổ ghi vai «nhân viên», kể cả quầy: nhận ra quầy bằng khoản khách trả tại quầy, còn hiệu lực hay không.
  const hoanQuay = m({ amount: 200_000, kind: "CUSTOMER_REFUND", collectorRole: "STAFF", collectorPartyId: "ncc" });
  assert.deepEqual(tienMatTheoThuCho([m({ amount: 500_000 }), quay, hoanQuay], new Set()).get(CT), { mat: 500_000, cho: 0, khac: 0, hoan: 0 });
  assert.deepEqual(tienMatTheoThuCho([m({ amount: 500_000 }), quay, m({ amount: 1_000_000, collectorRole: "SUPPLIER", collectorPartyId: "ncc", collectedForPartyId: "ncc", reversesId: quay.id }), hoanQuay], new Set()).get(CT), { mat: 500_000, cho: 0, khac: 0, hoan: 0 });
});
